"""llm-memory v2 integration: admin client with bearer token, log parser, activity, config."""

from __future__ import annotations

import json
import sys
import threading
from dataclasses import asdict
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app import main  # noqa: E402
from app.log_parsers import parse_with_chain  # noqa: E402
from app.memory_admin_client import MemoryAdminClient, MemoryAdminProxyError  # noqa: E402
from app.models import ParsedLogEntry, ServiceControlDefinition, ServiceDefinition, ServiceLogSource  # noqa: E402

TOKEN = "test-token-value"


class FakeMemory:
    """The three endpoints of llm-memory v2 the dashboard reads."""

    def __init__(self):
        self.requests: list[tuple[str, str | None]] = []
        server = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):  # noqa: N802
                auth = self.headers.get("Authorization")
                server.requests.append((self.path, auth))
                if auth != f"Bearer {TOKEN}":
                    return self._send(401, {"status": "error", "error": {"type": "unauthorized"}})
                if self.path == "/health":
                    return self._send(200, {"status": "ok", "api": "v2", "diagnostics": {
                        "store_path": "/data/memory-v2.db", "episode_ttl_days": 60,
                        "embedding": {"provider": "api.fireworks.ai", "model": "fireworks/qwen3-embedding-8b",
                                      "dim": 1024, "key_present": True},
                        "active_embedding_version": "abc123", "transport": {"auth_enabled": True}}})
                if self.path.startswith("/admin/projects"):
                    return self._send(200, {"status": "ok", "projects": {"count": 2, "items": [
                        {"project_id": "__global__", "memories_active": 1, "memories_closed": 0, "episodes": 0},
                        {"project_id": "demo", "memories_active": 4, "memories_closed": 2, "episodes": 7}]}})
                if self.path.startswith("/admin/audit"):
                    return self._send(200, {"status": "ok", "audit": {"count": 0, "items": []}})
                return self._send(404, {"status": "error"})

            def _send(self, code, payload):
                body = json.dumps(payload).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *args):
                pass

        self.httpd = HTTPServer(("127.0.0.1", 0), Handler)
        self.port = self.httpd.server_address[1]
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


@pytest.fixture
def fake():
    server = FakeMemory()
    yield server
    server.close()


def _service(port: int, capabilities=("memory_admin",)) -> ServiceDefinition:
    return ServiceDefinition(
        service_id="llm-memory",
        name="LLM Memory",
        capabilities=list(capabilities),
        log_sources=[ServiceLogSource(path=Path("mem.log"), channel="stderr")],
        control=ServiceControlDefinition(workdir=Path("."), start_command=["python"],
                                         health_url=f"http://127.0.0.1:{port}/health"),
    )


def test_admin_calls_need_the_token_the_service_was_started_with(fake):
    client = MemoryAdminClient()
    service = _service(fake.port)
    with pytest.raises(MemoryAdminProxyError) as info:
        client.get_audit(service)
    assert info.value.status_code == 409 and "Token" in info.value.message
    assert fake.requests == []  # nothing sent without a token

    client.remember_token("llm-memory", {"LLM_MEMORY_API_TOKEN": TOKEN})
    assert client.get_audit(service, limit=5, action=None)["audit"]["count"] == 0
    assert fake.requests[-1] == ("/admin/audit?limit=5", f"Bearer {TOKEN}")


def test_rejected_token_tells_to_restart_the_service(fake):
    client = MemoryAdminClient()
    client.remember_token("llm-memory", {"LLM_MEMORY_API_TOKEN": "stale"})
    with pytest.raises(MemoryAdminProxyError) as info:
        client.get_projects(_service(fake.port))
    assert info.value.status_code == 409 and "riavvia" in info.value.message


def test_summary_combines_health_and_projects(fake):
    client = MemoryAdminClient()
    client.remember_token("llm-memory", {"LLM_MEMORY_API_TOKEN": TOKEN})
    summary = client.get_summary(_service(fake.port))["summary"]
    assert summary["projects_total"] == 2
    assert (summary["memories_active"], summary["memories_closed"], summary["episodes"]) == (5, 2, 7)
    assert summary["embedding"]["model"] == "fireworks/qwen3-embedding-8b"
    assert summary["active_embedding_version"] == "abc123" and summary["auth_enabled"] is True


def test_token_is_remembered_only_for_memory_admin_services(fake, monkeypatch):
    client = MemoryAdminClient()
    monkeypatch.setattr(main, "memory_admin_client", client)
    main._remember_memory_admin_token(_service(fake.port, capabilities=("logs",)), {"LLM_MEMORY_API_TOKEN": TOKEN})
    assert client._tokens == {}
    main._remember_memory_admin_token(_service(fake.port), {"LLM_MEMORY_API_TOKEN": TOKEN})
    assert client._tokens == {"llm-memory": TOKEN}
    main._remember_memory_admin_token(_service(fake.port), {})  # started without a token
    assert client._tokens == {}


def _parse(line: str) -> ParsedLogEntry:
    entry = ParsedLogEntry(service_id="llm-memory", source_path="x.log", channel="stderr", message="")
    return parse_with_chain(line, entry, ["llm_memory_event", "json", "uvicorn_access", "python"])


@pytest.mark.parametrize("payload,event", [
    ({"tool": "memory.recall", "ok": True, "items": 3, "mode": "hybrid"}, "memory.retrieved"),
    ({"tool": "memory.save", "ok": True, "created": True}, "memory.saved"),
    ({"tool": "memory.note", "ok": True}, "memory.saved"),
    ({"tool": "memory.projects", "ok": True}, "memory.projects"),
    ({"tool": "memory.save", "ok": False, "error_code": "secret_rejected"}, "memory.secret_rejected"),
    ({"tool": "memory.recall", "ok": False, "error_code": "invalid_argument"}, "memory.tool_error"),
])
def test_tool_events_are_mapped(payload, event):
    line = json.dumps({"event": "memory.tool", "agent": "codex", "project_id": "demo", "duration_ms": 3.2,
                       "timestamp": "2026-12-09T10:00:00Z", "level": "info", **payload})
    entry = _parse(line)
    assert entry.event == event and entry.timestamp == "2026-12-09T10:00:00Z"
    assert "llm-memory-tool" in entry.tags and entry.fields["tool"] == payload["tool"]
    assert entry.message.startswith(payload["tool"])


def test_embedding_warnings_and_other_lines():
    warning = _parse(json.dumps({"event": "log", "logger": "src.store_v2.retrieval", "level": "warning",
                                 "message": "recall fell back to text: api.fireworks.ai embeddings failed: HTTP 503",
                                 "timestamp": "2026-12-09T10:00:00Z"}))
    assert warning.event == "memory.embedding_unavailable" and warning.level == "WARN"
    info = _parse(json.dumps({"event": "log", "logger": "src.store_v2.runtime", "level": "info",
                              "message": "expired 3 episodes"}))
    assert info.event == "log.python"
    access = _parse('INFO:     127.0.0.1:5000 - "POST /mcp HTTP/1.1" 200 OK')
    assert access.event == "http.request"


def test_activity_rows_for_tool_events():
    entries = [_parse(json.dumps({"event": "memory.tool", "tool": tool, "ok": ok, "agent": "claude-code",
                                  "project_id": "demo", "duration_ms": 5, "timestamp": f"2026-12-09T10:00:0{i}Z",
                                  **extra}))
               for i, (tool, ok, extra) in enumerate([
                   ("memory.recall", True, {"items": 2, "mode": "text", "degraded": True}),
                   ("memory.save", False, {"error_code": "secret_rejected"})])]
    rows = main._build_activity_records([asdict(entry) for entry in entries])
    by_tool = {row["tool"]: row for row in rows}
    assert by_tool["memory.recall"]["kind"] == "read" and "degraded=true" in by_tool["memory.recall"]["response_text"]
    assert by_tool["memory.save"]["kind"] == "write" and "error=secret_rejected" in by_tool["memory.save"]["response_text"]
    assert all(row["agent_id"] == "claude-code" and row["request_text"] == "" for row in rows)


def test_configuration_matches_the_v2_server():
    config = ROOT / "backend" / "config"
    service = next(s for s in json.loads((config / "services.json").read_text(encoding="utf-8"))["services"]
                   if s["id"] == "llm-memory")
    options = {o["env_var"]: o for o in service["control"]["options"]}
    assert options["LLM_MEMORY_API_TOKEN"]["secret"] and options["LLM_MEMORY_API_TOKEN"]["required"]
    assert options["FIREWORKS_API_KEY"]["secret"] and not options["FIREWORKS_API_KEY"]["required"]
    assert service["parser_chain"][0] == "llm_memory_event"
    assert service["control"]["env"]["MEMORY_LOG_FORMAT"] == "json"
    alerts = json.loads((config / "alerts.json").read_text(encoding="utf-8"))["services"]["llm-memory"]
    assert {a["event"] for a in alerts} == {"memory.secret_rejected", "memory.tool_error",
                                            "memory.embedding_unavailable"}


# --- client token kept in the vault, readable start errors --------------------------------

def _token_service() -> ServiceDefinition:
    from app.models import ServiceOptionDefinition

    service = _service(8767)
    service.control.options = [ServiceOptionDefinition(option_id="llm_memory_api_token", label="API token",
                                                       kind="string", env_var="LLM_MEMORY_API_TOKEN", secret=True,
                                                       required=True)]
    return service


def _client():
    from dashboard_client import dashboard_client

    return dashboard_client(main.app)


def test_token_generation_needs_the_vault_unlocked(monkeypatch):
    monkeypatch.setattr(main, "_memory_admin_service_or_400", lambda _sid: _token_service())
    monkeypatch.setattr(main.vault_manager, "is_unlocked", lambda: False)
    response = _client().post("/api/services/llm-memory/memory-admin/client-token", json={})
    assert response.status_code == 409 and response.json()["detail"].startswith("Vault bloccato")


def test_token_is_generated_in_the_vault_and_bound_never_returned(monkeypatch):
    stored, bound = {}, {}
    monkeypatch.setattr(main, "_memory_admin_service_or_400", lambda _sid: _token_service())
    monkeypatch.setattr(main.vault_manager, "is_unlocked", lambda: True)
    monkeypatch.setattr(main.vault_manager, "upsert_secret",
                        lambda ref, value: stored.update({ref: value}) or {"ref": ref})
    monkeypatch.setattr(main.options_manager, "list_options", lambda _service: [{"id": "llm_memory_api_token",
                                                                                 "is_set": False}])
    monkeypatch.setattr(main.options_manager, "update_options", lambda _service, values: bound.update(values) or [])
    monkeypatch.setattr(main, "_live_service_status", lambda _service: {"running": True})
    response = _client().post("/api/services/llm-memory/memory-admin/client-token", json={})
    assert response.status_code == 200
    body = response.json()
    assert body["ref"] == "vault://llm-memory.api_token" and body["restart_required"] is True
    token = stored["vault://llm-memory.api_token"]
    assert len(token) >= 40 and token not in response.text
    assert bound == {"llm_memory_api_token": {"source": "vault", "ref": "vault://llm-memory.api_token"}}


def test_existing_token_is_replaced_only_on_rotate(monkeypatch):
    monkeypatch.setattr(main, "_memory_admin_service_or_400", lambda _sid: _token_service())
    monkeypatch.setattr(main.vault_manager, "is_unlocked", lambda: True)
    monkeypatch.setattr(main.options_manager, "list_options", lambda _service: [{"id": "llm_memory_api_token",
                                                                                 "is_set": True}])
    response = _client().post("/api/services/llm-memory/memory-admin/client-token", json={"rotate": False})
    assert response.status_code == 409 and "Rigenera" in response.json()["detail"]


def test_reveal_returns_the_bound_token_uncached(monkeypatch):
    monkeypatch.setattr(main, "_memory_admin_service_or_400", lambda _sid: _token_service())
    monkeypatch.setattr(main.options_manager, "options_env", lambda _service: {"LLM_MEMORY_API_TOKEN": "tok-123"})
    response = _client().post("/api/services/llm-memory/memory-admin/client-token/reveal")
    assert response.status_code == 200 and response.json() == {"token": "tok-123"}
    assert response.headers["cache-control"] == "no-store"

    monkeypatch.setattr(main.options_manager, "options_env", lambda _service: {})
    assert _client().post("/api/services/llm-memory/memory-admin/client-token/reveal").status_code == 404


def test_start_with_vault_secrets_and_locked_vault_says_so(monkeypatch):
    service = _token_service()
    monkeypatch.setattr(main, "_service_or_404", lambda _sid: service)
    monkeypatch.setattr(main.vault_manager, "is_unlocked", lambda: False)
    monkeypatch.setattr(main.options_manager, "list_options",
                        lambda _service: [{"id": "llm_memory_api_token", "label": "API token", "secret_source": "vault"}])
    response = _client().post("/api/services/llm-memory/start")
    assert response.status_code == 400
    assert response.json()["detail"] == "Vault bloccato: sbloccalo per avviare LLM Memory (servono: API token)."


def test_missing_options_message_points_to_the_options(monkeypatch):
    service = _token_service()
    monkeypatch.setattr(main, "_service_or_404", lambda _sid: service)
    monkeypatch.setattr(main.options_manager, "list_options", lambda _service: [])
    monkeypatch.setattr(main, "_runtime_env_overrides", lambda _service: {})
    response = _client().post("/api/services/llm-memory/start")
    assert response.status_code == 400
    assert response.json()["detail"].startswith("Opzioni obbligatorie mancanti per LLM Memory: API token")
