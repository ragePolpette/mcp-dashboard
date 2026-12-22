"""Exodia as a managed service: admin proxy with the dashboard-generated key, log parser, alerts, start command."""

from __future__ import annotations

import json
import re
import socket
import sys
from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "backend" / "config"
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "tests"))

from app import main  # noqa: E402
from app.alert_engine import AlertEngine  # noqa: E402
from app.exodia_admin_client import ExodiaAdminClient, ExodiaAdminError  # noqa: E402
from app.log_parsers import parse_with_chain  # noqa: E402
from app.models import (  # noqa: E402
    ParsedLogEntry,
    ServiceControlDefinition,
    ServiceDefinition,
    ServiceOptionDefinition,
)
from app.process_manager import ServiceProcessManager  # noqa: E402
from app.services_registry import ServiceRegistry  # noqa: E402
from dashboard_client import dashboard_client  # noqa: E402
from fake_exodia import FakeExodia  # noqa: E402

KEY = "test-admin-key"
URL = "/api/services/exodia/exodia-admin"


@pytest.fixture
def fake():
    server = FakeExodia(token=KEY)
    yield server
    server.close()


def _service(port: int, capabilities=("exodia_admin",), **control) -> ServiceDefinition:
    return ServiceDefinition(
        service_id="exodia", name="Exodia", capabilities=list(capabilities), log_sources=[],
        control=ServiceControlDefinition(**{"workdir": Path("."), "start_command": ["node"], "port": port,
                                            "health_url": f"http://127.0.0.1:{port}/health", **control}),
    )


@pytest.fixture
def api(fake, monkeypatch):
    service = _service(fake.port)
    monkeypatch.setattr(main, "exodia_admin_client", ExodiaAdminClient(key=KEY))
    monkeypatch.setattr(main.registry, "get", lambda service_id: service if service_id == "exodia" else None)
    return dashboard_client(main.app)


# --- admin client --------------------------------------------------------------------------

def test_reads_send_the_dashboard_key_and_return_the_contract(fake):
    client, service = ExodiaAdminClient(key=KEY), _service(fake.port)
    status = client.get_status(service)
    assert status["state"] == "idle" and status["dryRun"] is True and status["queue"]["needsHuman"] == 1
    assert client.get_items(service)["items"][0]["ticketKey"] == "DEMO-142"
    assert len(client.get_runs(service, limit=2)["runs"]) == 2
    assert fake.requests == [("GET", "/admin/status", f"Bearer {KEY}"), ("GET", "/admin/items", f"Bearer {KEY}"),
                             ("GET", "/admin/runs?limit=2", f"Bearer {KEY}")]


@pytest.mark.parametrize("server_token", ["another-key", None])
def test_rejected_or_missing_key_tells_to_restart_the_service(fake, server_token):
    fake.token = server_token  # 401 from an older process, 403 when Exodia was started without the variable
    with pytest.raises(ExodiaAdminError) as info:
        ExodiaAdminClient(key=KEY).get_status(_service(fake.port))
    assert info.value.status_code == 409
    assert info.value.message == "Exodia rifiuta la chiave della dashboard: riavvia il servizio dalla dashboard."
    assert KEY not in info.value.message


def test_stopped_exodia_is_reported_as_unreachable(fake):
    fake.close()
    with pytest.raises(ExodiaAdminError) as info:
        ExodiaAdminClient(key=KEY).get_status(_service(fake.port))
    assert info.value.status_code == 502 and info.value.message.startswith("Exodia non raggiungibile")


@pytest.mark.parametrize("body", [b"<html>", b"[1]", b"\xff\xfe", {"items": "no"}])
def test_invalid_answers_are_refused(fake, body):
    fake.override["/admin/items"] = (200, body)
    with pytest.raises(ExodiaAdminError, match="Risposta non valida da Exodia"):
        ExodiaAdminClient(key=KEY).get_items(_service(fake.port))


def test_list_rows_that_are_not_objects_are_dropped(fake):
    fake.override["/admin/runs"] = (200, {"runs": [{"id": "a"}, "x", None]})
    assert ExodiaAdminClient(key=KEY).get_runs(_service(fake.port)) == {"runs": [{"id": "a"}]}


def test_the_key_never_leaves_loopback(fake, monkeypatch):
    client = ExodiaAdminClient(key=KEY)
    remote = _service(fake.port, health_url="http://exodia.example:8786/health")
    with pytest.raises(ExodiaAdminError, match="loopback") as info:
        client.get_status(remote)
    assert info.value.status_code == 400
    # A proxy in the environment and a redirect must not see it either.
    monkeypatch.setenv("http_proxy", "http://127.0.0.1:9")
    assert client.get_status(_service(fake.port))["state"] == "idle"
    fake.requests.clear()
    fake.override["/admin/status"] = (302, {})
    with pytest.raises(ExodiaAdminError, match="HTTP 302"):
        client.get_status(_service(fake.port))
    assert [path for _, path, _ in fake.requests] == ["/admin/status"]


def test_other_services_and_unknown_actions_are_refused(fake):
    client = ExodiaAdminClient(key=KEY)
    with pytest.raises(ExodiaAdminError) as info:
        client.get_status(_service(fake.port, capabilities=("logs",)))
    assert info.value.status_code == 400
    with pytest.raises(ExodiaAdminError) as info:
        client.run_action(_service(fake.port), "../status")
    assert info.value.status_code == 400 and fake.requests == []


# --- API -------------------------------------------------------------------------------------

def test_api_proxies_reads_and_actions(fake, api):
    assert api.get(f"{URL}/status").json()["runtime"]["provider"] == "claude-code"
    assert len(api.get(f"{URL}/items").json()["items"]) == 5
    assert len(api.get(f"{URL}/runs?limit=1").json()["runs"]) == 1
    paused = api.post(f"{URL}/pause")
    assert paused.status_code == 202 and paused.json() == {"ok": True, "state": "paused"}
    refused = api.post(f"{URL}/cycle")
    assert refused.status_code == 409 and "in pausa" in refused.json()["detail"]
    assert api.post(f"{URL}/resume").json()["state"] == "idle"
    fake.cycle_seconds = 30
    assert api.post(f"{URL}/cycle").json()["state"] == "running"


def test_api_actions_need_the_session_token_and_a_known_name(fake, api):
    anonymous = dashboard_client(main.app, authenticated=False)
    assert anonymous.post(f"{URL}/cycle").status_code == 403
    no_token = dashboard_client(main.app, authenticated=False, headers={"X-Requested-With": "mcp-dashboard"})
    assert no_token.post(f"{URL}/pause").status_code == 403
    assert api.post(f"{URL}/shutdown").status_code == 422
    assert api.get(f"{URL}/cycle").status_code == 405
    assert api.get(f"{URL}/runs?limit=0").status_code == 422
    assert fake.requests == [] and fake.state == "idle"


def test_api_errors_never_carry_the_key(fake, api):
    fake.token = "older-key"
    response = api.get(f"{URL}/status")
    assert response.status_code == 409 and "riavvia" in response.json()["detail"] and KEY not in response.text
    assert api.get("/api/services/unknown/exodia-admin/status").status_code == 404


def test_admin_key_is_generated_and_not_configurable(monkeypatch):
    first, second = ExodiaAdminClient(), ExodiaAdminClient()
    assert len(first.key) >= 40 and first.key != second.key
    monkeypatch.setattr(main, "exodia_admin_client", ExodiaAdminClient(key=KEY))
    monkeypatch.setattr(main.options_manager, "options_env",
                        lambda _service: {"EXODIA_ADMIN_TOKEN": "from-user-options", "EXODIA_CONFIG": "a.json"})
    assert main._runtime_env_overrides(_service(1)) == {"EXODIA_ADMIN_TOKEN": KEY, "EXODIA_CONFIG": "a.json"}
    assert main._runtime_env_overrides(_service(1, capabilities=("logs",)))["EXODIA_ADMIN_TOKEN"] != KEY


# --- log parser and alerts --------------------------------------------------------------------

def _parse(line) -> ParsedLogEntry:
    entry = ParsedLogEntry(service_id="exodia", source_path="x.log", channel="stdout", message="")
    text = line if isinstance(line, str) else json.dumps(line)
    return parse_with_chain(text, entry, ["exodia_event", "json", "node_deprecation"])


def test_events_become_readable_entries():
    entry = _parse({"ts": "2026-12-22T10:00:00.000Z", "level": "WARN", "event": "exodia.ticket.blocked",
                    "runId": "cycle-3", "ticketKey": "DEMO-1", "status": "blocked", "reasonCode": "worktree_claimed",
                    "durationMs": 1234, "costUsd": 0.5})
    assert (entry.event, entry.level, entry.timestamp) == ("exodia.ticket.blocked", "WARN", "2026-12-22T10:00:00.000Z")
    assert entry.message == "DEMO-1 · blocked · worktree_claimed · 1.2 s · 0.50 USD"
    assert entry.fields["runId"] == "cycle-3" and "event" not in entry.fields and "exodia" in entry.tags
    assert _parse({"ts": "x", "event": "exodia.started"}).message == "started"


def test_other_lines_fall_through():
    assert _parse('{"event":"something.else","message":"see exodia. docs","note":"exodia.x"}').event == "something.else"
    assert _parse('{"event": {"exodia.": 1}}').event != "exodia.started"
    assert _parse('{"event":"exodia.started"').event == "log.line"
    assert _parse("Error: boom").message == "Error: boom"


@pytest.mark.parametrize("event,status", [
    ("exodia.cycle.failed", "alert"), ("exodia.runtime.error", "alert"), ("exodia.budget.exhausted", "warn"),
    ("exodia.pr.needs_human", "warn"), ("exodia.memory.degraded", "warn"), ("exodia.cycle.completed", "ok"),
])
def test_alerts(event, status):
    now = datetime.now(UTC)
    recent = asdict(_parse({"ts": now.isoformat(), "level": "INFO", "event": event}))
    old = asdict(_parse({"ts": (now - timedelta(days=2)).isoformat(), "level": "INFO", "event": event}))
    engine = AlertEngine(CONFIG / "alerts.json")
    assert engine.evaluate(service_id="exodia", entries=[recent], metrics={})["status"] == status
    assert engine.evaluate(service_id="exodia", entries=[old], metrics={})["status"] == "ok"


# --- configuration and process -----------------------------------------------------------------

def test_configuration_matches_the_exodia_contract():
    service = ServiceRegistry(CONFIG / "services.json").get("exodia")
    control = service.control
    assert control.start_command == ["node", "src/cli.js", "serve", "--config", "${EXODIA_CONFIG}"]
    assert (control.port, control.health_url) == (8786, "http://127.0.0.1:8786/health")
    assert service.parser_chain[0] == "exodia_event" and "exodia_admin" in service.capabilities
    options = {option.env_var: option for option in control.options}
    assert options["EXODIA_CONFIG"].default == "config/local/harness.local.json"
    # Neither the generated admin key nor the AI runtime credentials are dashboard options.
    assert not [name for name in options if name.startswith("ANTHROPIC") or "ADMIN" in name]
    assert set(service.rule_sets) <= set(json.loads((CONFIG / "log_rules.json").read_text(encoding="utf-8"))["rule_sets"])
    ports = [s.control.port for s in ServiceRegistry(CONFIG / "services.json").list_services() if s.control]
    assert len(ports) == len(set(ports))
    example = ServiceRegistry(CONFIG / "services.example.json").get("exodia")
    assert example.control.start_command == control.start_command and example.capabilities == service.capabilities


def _free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def _process_service(tmp_path: Path, port: int, **control) -> ServiceDefinition:
    return _service(
        port, workdir=tmp_path, pid_file=tmp_path / "exodia.pid", stdout_log=tmp_path / "out.log",
        stderr_log=tmp_path / "err.log",
        start_command=[sys.executable, str(ROOT / "tests" / "fake_exodia.py"), "serve", "--config", "${EXODIA_CONFIG}"],
        **{"shutdown_timeout_sec": 10, "env": {"FAKE_EXODIA_PORT": str(port)}, **control},
    )


def test_real_process_gets_the_config_path_and_the_admin_key(tmp_path):
    client, manager = ExodiaAdminClient(), ServiceProcessManager()
    service = _process_service(tmp_path, _free_port())
    # One argument even with spaces: no shell is involved.
    env = {**client.runtime_env(), "EXODIA_CONFIG": "local config/harness & more.json"}
    try:
        started = manager.start(service, env_overrides=env)
        assert started["ok"] and started["status"]["health_details"]["state"] == "idle"
        assert client.get_status(service)["state"] == "idle"
        first = _parse((tmp_path / "out.log").read_text(encoding="utf-8").splitlines()[0])
        assert first.event == "exodia.started" and first.fields["config"] == "local config/harness & more.json"
        # A new dashboard process has a new key: refused until the service is restarted with it.
        newer = ExodiaAdminClient()
        with pytest.raises(ExodiaAdminError, match="riavvia"):
            newer.get_status(service)
        assert manager.restart(service, env_overrides={**env, **newer.runtime_env()})["ok"]
        assert newer.get_status(service)["state"] == "idle"
    finally:
        stopped = manager.stop(service)
    assert stopped["ok"] and not (tmp_path / "exodia.pid").exists()


@pytest.mark.skipif(sys.platform == "win32", reason="taskkill /F leaves no time to finish")
def test_stop_waits_for_a_service_that_closes_its_port_first(tmp_path):
    manager, port = ServiceProcessManager(), _free_port()
    env = {"EXODIA_CONFIG": "a.json"}
    service = _process_service(tmp_path, port, shutdown_timeout_sec=1,
                               env={"FAKE_EXODIA_PORT": str(port), "FAKE_EXODIA_DRAIN_SECONDS": "2.5"})
    manager.start(service, env_overrides=env)
    # Still finishing after the timeout: a restart must not start a second Exodia next to it.
    restarted = manager.restart(service, env_overrides=env)
    assert restarted["ok"] is False and restarted["result"] == "still_running" and restarted["start"] is None
    assert manager.status(service)["running"] is True
    service.control.shutdown_timeout_sec = 10
    assert manager.stop(service)["result"] == "stopped"
    assert "exodia.stopped" in (tmp_path / "out.log").read_text(encoding="utf-8")


def test_start_command_placeholder_without_a_value_is_a_clear_error(tmp_path):
    service = _process_service(tmp_path / "missing", _free_port())
    with pytest.raises(ValueError, match="EXODIA_CONFIG non è impostata"):
        ServiceProcessManager().start(service, env_overrides={"EXODIA_CONFIG": "  "})
    assert not (tmp_path / "missing").exists()


def test_empty_config_option_is_reported_with_its_label(monkeypatch):
    service = _service(1)
    service.control.options = [ServiceOptionDefinition(option_id="exodia_config", label="File di configurazione",
                                                       kind="string", env_var="EXODIA_CONFIG", default="", required=True)]
    monkeypatch.setattr(main.registry, "get", lambda _service_id: service)
    response = dashboard_client(main.app).post("/api/services/exodia/start")
    assert response.status_code == 400
    assert re.match(r"Opzioni obbligatorie mancanti per Exodia: File di configurazione", response.json()["detail"])
