"""Exodia as a managed service: admin proxy with the dashboard-generated key, log parser, alerts, start command."""

from __future__ import annotations

import json
import os
import re
import signal
import socket
import subprocess
import sys
import threading
import time
from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "backend" / "config"
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "tests"))

from app import main, process_identity  # noqa: E402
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
    # The pause is accepted during the cycle, which keeps running: only `paused` says so.
    assert api.post(f"{URL}/pause").json()["state"] == "running"
    assert api.get(f"{URL}/status").json()["paused"] is True
    assert api.post(f"{URL}/resume").status_code == 202 and api.get(f"{URL}/status").json()["paused"] is False


@pytest.mark.parametrize("change", [{"running": True}, {"paused": True}, {"stopping": True}])
def test_a_conflict_is_explained_in_italian(fake, change):
    vars(fake).update(change)
    with pytest.raises(ExodiaAdminError) as info:
        ExodiaAdminClient(key=KEY).run_action(_service(fake.port), "cycle")
    assert info.value.status_code == 409
    assert info.value.message == ("Operazione non possibile adesso: Exodia sta eseguendo un ciclo, è in pausa "
                                  "oppure si sta spegnendo.")


def test_other_errors_keep_the_detail_of_exodia_after_an_italian_text(fake):
    fake.override["/admin/status"] = (500, {"error": {"code": "internal_error", "message": "Internal error"}})
    with pytest.raises(ExodiaAdminError) as info:
        ExodiaAdminClient(key=KEY).get_status(_service(fake.port))
    assert info.value.message == "Exodia ha risposto HTTP 500: Internal error"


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
    ("exodia.pr.needs_human", "warn"), ("exodia.memory.degraded", "warn"), ("exodia.ticket.deferred", "warn"), ("exodia.cycle.completed", "ok"),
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
    assert options["ATLASSIAN_API_TOKEN"].secret and not options["ATLASSIAN_EMAIL"].secret
    assert not options["ATLASSIAN_API_TOKEN"].required and not options["ATLASSIAN_EMAIL"].required
    # Neither the generated admin key nor the AI runtime credentials are dashboard options.
    assert not [name for name in options if name.startswith("ANTHROPIC") or "ADMIN" in name]
    assert set(service.rule_sets) <= set(json.loads((CONFIG / "log_rules.json").read_text(encoding="utf-8"))["rule_sets"])
    ports = [s.control.port for s in ServiceRegistry(CONFIG / "services.json").list_services() if s.control]
    assert len(ports) == len(set(ports))
    example = ServiceRegistry(CONFIG / "services.example.json").get("exodia")
    assert example.control.start_command == control.start_command and example.capabilities == service.capabilities


def test_atlassian_token_comes_from_the_vault(monkeypatch, tmp_path):
    secret, reference = "ATATT-canary-value", "vault://atlassian.exodia"
    vault = main.DashboardSecretVault(tmp_path / "vault")
    state = tmp_path / "service_options.json"
    options = main.ServiceOptionsManager(state, vault=vault)
    monkeypatch.setattr(main, "vault_manager", vault)
    monkeypatch.setattr(main, "options_manager", options)
    calls = []
    monkeypatch.setattr(main.process_manager, "start", lambda *_args, **_kwargs: calls.append("start"))
    monkeypatch.setattr(main.process_manager, "restart", lambda *_args, **_kwargs: calls.append("restart"))
    monkeypatch.setattr(main.process_manager, "stop", lambda *_args, **_kwargs: calls.append("stop") or {"ok": True})
    vault.initialize("Passphrase-2026!")
    vault.upsert_secret(reference, secret)

    with dashboard_client(main.app) as client:
        values = {"atlassian_email": "bot@example.invalid", "atlassian_api_token": {"source": "vault", "ref": reference}}
        saved = client.post("/api/services/exodia/options", json={"values": values})
        assert saved.status_code == 200 and secret not in saved.text
        assert secret not in state.read_text(encoding="utf-8") and reference in state.read_text(encoding="utf-8")
        env = main._runtime_env_overrides(main.registry.get("exodia"))
        assert (env["ATLASSIAN_EMAIL"], env["ATLASSIAN_API_TOKEN"]) == ("bot@example.invalid", secret)

        # A locked vault refuses start and restart before anything is stopped, and never prevents a stop.
        vault.lock()
        for action in ("start", "restart"):
            refused = client.post(f"/api/services/exodia/{action}")
            assert refused.status_code == 400 and "Vault bloccato" in refused.json()["detail"]
        assert client.post("/api/services/exodia/stop").status_code == 200
        assert calls == ["stop"]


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


def _plain_process(tmp_path, *, shutdown_timeout_sec, **env) -> ServiceDefinition:
    """A service without an orderly shutdown."""
    port = _free_port()
    service = _process_service(tmp_path, port, shutdown_timeout_sec=shutdown_timeout_sec,
                               env={"FAKE_EXODIA_PORT": str(port), **env})
    service.capabilities = ["logs"]
    return service


@pytest.mark.skipif(sys.platform == "win32", reason="taskkill /F leaves no time to finish")
def test_a_service_that_closes_its_port_first_gets_the_time_to_finish(tmp_path):
    manager = ServiceProcessManager()
    service = _plain_process(tmp_path, shutdown_timeout_sec=10, FAKE_EXODIA_DRAIN_SECONDS="1")
    manager.start(service, env_overrides={"EXODIA_CONFIG": "a.json"})
    assert manager.stop(service)["result"] == "stopped"
    assert "exodia.stopped" in _log(service) and not service.control.pid_file.exists()


def test_restart_replaces_a_service_that_is_too_slow_to_end(tmp_path):
    manager, env = ServiceProcessManager(), {"EXODIA_CONFIG": "a.json"}
    service = _plain_process(tmp_path, shutdown_timeout_sec=1, FAKE_EXODIA_DRAIN_SECONDS="60")
    old = manager.start(service, env_overrides=env)["status"]["pid"]
    try:
        # Like a server that waits for its open connections: the port is closed, the process stays.
        restarted = manager.restart(service, env_overrides=env)
        assert restarted["ok"] and restarted["stop"]["killed_any"] is True
        assert restarted["status"]["pid"] != old and not manager._is_pid_running(old)  # never two of them
    finally:
        stopped = manager.stop(service)
    assert stopped["result"] == "stopped" and manager.status(service)["running"] is False


def test_restart_does_not_start_next_to_a_process_that_cannot_be_ended(tmp_path, monkeypatch):
    manager, env = ServiceProcessManager(), {"EXODIA_CONFIG": "a.json"}
    service = _plain_process(tmp_path, shutdown_timeout_sec=1)
    manager.start(service, env_overrides=env)
    try:
        with monkeypatch.context() as patch:
            patch.setattr(manager, "_kill", lambda *_args, **_kwargs: False)
            restarted = manager.restart(service, env_overrides=env)
        assert restarted["ok"] is False and restarted["result"] == "still_running" and restarted["start"] is None
        assert manager.status(service)["running"] is True and service.control.pid_file.exists()
    finally:
        assert manager.stop(service)["result"] == "stopped"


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


# --- switching Exodia off ------------------------------------------------------------------------

def _managed(client: ExodiaAdminClient) -> ServiceProcessManager:
    return ServiceProcessManager(lambda service: client.request_shutdown if "exodia_admin" in service.capabilities else None)


@pytest.fixture
def running(tmp_path):
    """Starts a real fake Exodia managed like the dashboard does; whatever is left is killed at the end."""
    client, pids = ExodiaAdminClient(), []
    manager = _managed(client)

    def start(*, shutdown_timeout_sec=10, **env):
        port = _free_port()
        service = _process_service(tmp_path, port, shutdown_timeout_sec=shutdown_timeout_sec,
                                   env={"FAKE_EXODIA_PORT": str(port), **env})
        started = manager.start(service, env_overrides=_exodia_env(client))
        assert started["ok"]
        pids.append(started["status"]["pid"])
        return service

    yield start, manager, client
    for pid in pids:
        try:
            os.kill(pid, getattr(signal, "SIGKILL", signal.SIGTERM))
        except OSError:
            pass


def _exodia_env(client):
    return {**client.runtime_env(), "EXODIA_CONFIG": "a.json"}


def _log(service) -> str:
    return service.control.stdout_log.read_text(encoding="utf-8")


def _eventually(condition, seconds=5.0):
    deadline = time.monotonic() + seconds
    while not condition():
        assert time.monotonic() < deadline, "condition not reached in time"
        time.sleep(0.02)


def test_stop_asks_exodia_to_end_by_itself_even_during_a_cycle(running, monkeypatch):
    start, manager, client = running
    service = start(FAKE_EXODIA_CYCLE_SECONDS="60", FAKE_EXODIA_SHUTDOWN_SECONDS="0.5", FAKE_EXODIA_DRAIN_SECONDS="0.5")
    client.run_action(service, "cycle")
    monkeypatch.setattr(manager, "_terminate_pid", lambda pid: pytest.fail(f"killed {pid}"))
    stopped = manager.stop(service)
    assert (stopped["ok"], stopped["result"], stopped["graceful"]) == (True, "stopped", True)
    assert stopped["graceful_reason"] is None and stopped["killed_any"] is False
    # The process has ended, not only its port: its last line is there and so is the interrupted cycle.
    assert '"reasonCode": "dashboard"' in _log(service) and '"status": "interrupted"' in _log(service)
    assert not service.control.pid_file.exists() and manager.status(service)["running"] is False
    again = manager.stop(service)
    assert (again["ok"], again["result"], again["graceful"]) == (True, "already_stopped", None)


def test_a_shutdown_exodia_gave_up_on_is_not_graceful(running):
    start, manager, _client = running
    # Exodia ends by itself within its own limit, but leaves the cycle to recover: exit code 1.
    service = start(FAKE_EXODIA_EXIT_CODE="1", FAKE_EXODIA_DRAIN_SECONDS="0.5")
    stopped = manager.stop(service)
    assert (stopped["ok"], stopped["graceful"], stopped["graceful_reason"]) == (True, False, "incomplete")
    assert stopped["killed_any"] is False and '"status": "forced"' in _log(service)


def test_the_exit_code_survives_the_status_poller(running):
    start, manager, _client = running
    service, done = start(FAKE_EXODIA_EXIT_CODE="1", FAKE_EXODIA_DRAIN_SECONDS="0.5"), threading.Event()

    def poll():
        while not done.is_set():
            manager.status(service)  # reaps the process on POSIX

    poller = threading.Thread(target=poll)
    poller.start()
    try:
        assert manager.stop(service)["graceful_reason"] == "incomplete"
    finally:
        done.set()
        poller.join()


def test_restart_ends_the_old_process_in_order_and_starts_a_new_one(running):
    start, manager, client = running
    service = start()
    old_pid = manager.status(service)["pid"]
    restarted = manager.restart(service, env_overrides=_exodia_env(client))
    assert restarted["ok"] and restarted["stop"]["graceful"] is True
    assert restarted["status"]["pid"] != old_pid and restarted["status"]["stopping"] is False
    assert manager.stop(service)["graceful"] is True


@pytest.mark.parametrize("key,reason", [("newer-dashboard-key", "key_rejected"), (None, "refused")])
def test_a_refusal_goes_straight_to_the_kill(running, monkeypatch, key, reason):
    start, manager, client = running
    service = start(shutdown_timeout_sec=30)
    if key:
        client.key = key  # the dashboard was restarted since Exodia was started
    else:  # an Exodia without the endpoint
        monkeypatch.setattr(client, "_request", _raise(ExodiaAdminError("HTTP 404")))
    before = time.monotonic()
    stopped = manager.stop(service)
    assert (stopped["ok"], stopped["graceful"], stopped["graceful_reason"]) == (True, False, reason)
    assert stopped["killed_any"] is True and time.monotonic() - before < 10


def _raise(error):
    def call(*_args, **_kwargs):
        raise error
    return call


def test_a_silent_port_goes_straight_to_the_kill(running):
    start, manager, _client = running
    service = start()
    service.control.port = service_port = _free_port()  # nobody answers there, the process is alive
    service.control.health_url = f"http://127.0.0.1:{service_port}/health"
    stopped = manager.stop(service)
    assert (stopped["ok"], stopped["graceful"], stopped["graceful_reason"]) == (True, False, "unreachable")


def test_exodia_slower_than_the_timeout_is_killed(running, monkeypatch):
    monkeypatch.setattr("app.process_manager.FORCED_EXIT_SECONDS", 1)
    start, manager, _client = running
    service = start(shutdown_timeout_sec=1, FAKE_EXODIA_HANG="1")  # ignores SIGTERM too
    pid = manager.status(service)["pid"]
    stopped = manager.stop(service)
    assert (stopped["ok"], stopped["graceful"], stopped["graceful_reason"]) == (True, False, "timeout")
    assert stopped["killed_any"] is True and not manager._is_pid_running(pid)


def test_unreadable_answer_still_waits_for_the_process(fake):
    client, service = ExodiaAdminClient(key=KEY), _service(fake.port)
    assert client.request_shutdown(service) is None and client.request_shutdown(service) is None
    assert client.get_status(service)["state"] == "stopping"
    fake.override["/admin/shutdown"] = (202, b"")
    assert client.request_shutdown(service) is None
    fake.override["/admin/shutdown"] = (500, {"error": "x"})
    assert client.request_shutdown(service) == "refused"
    fake.token = None
    assert client.request_shutdown(service) == "key_rejected"
    fake.close()
    assert client.request_shutdown(service) == "unreachable"


def test_stop_pressed_twice_and_a_start_in_the_middle(running):
    start, manager, client = running
    service = start(FAKE_EXODIA_SHUTDOWN_SECONDS="3")
    results = []
    presses = [threading.Thread(target=lambda: results.append(manager.stop(service))) for _ in range(2)]
    presses[0].start()
    _eventually(lambda: manager.status(service)["health_details"]["state"] == "stopping")
    presses[1].start()
    assert manager.status(service)["stopping"] is True and manager.status(service)["running"] is True
    # Off means off: a start from another tab is refused, not queued behind the stop.
    for action in (manager.start, manager.restart):
        with pytest.raises(ValueError, match="Exodia si sta spegnendo"):
            action(service, env_overrides=_exodia_env(client))
    for press in presses:
        press.join(15)
    assert sorted(result["result"] for result in results) == ["already_stopped", "stopped"]
    assert all(result["ok"] for result in results)
    after = manager.status(service)
    assert after["running"] is False and after["stopping"] is False


def _bystander():
    return subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])


@pytest.mark.parametrize("capabilities", [["exodia_admin"], ["logs"]])
def test_a_wrong_pid_file_never_kills_another_program(running, capabilities):
    start, manager, client = running
    service, other = start(), _bystander()
    service.capabilities, orderly = capabilities, capabilities == ["exodia_admin"]
    try:
        pid_file = service.control.pid_file
        pid_file.write_text(str(other.pid), encoding="utf-8")
        long_ago = time.time() - 3600  # written long before the other program got this number
        os.utime(pid_file, (long_ago, long_ago))
        client.key = "rejected"  # the forced path, the one that kills
        assert manager.status(service)["pid"] != other.pid
        stopped = manager.stop(service)
        assert stopped["ok"] and stopped.get("graceful") is (False if orderly else None)
        assert other.poll() is None and not pid_file.exists()

        # Same after a reboot: Exodia is off although the number in its pid file is alive.
        pid_file.write_text(str(other.pid), encoding="utf-8")
        os.utime(pid_file, (long_ago, long_ago))
        status = manager.status(service)
        assert (status["running"], status["pid"]) == (False, None)
        assert manager.stop(service)["result"] == ("already_stopped" if orderly else "stopped")
        assert other.poll() is None
    finally:
        other.kill()
        other.wait()


@pytest.mark.skipif(sys.platform == "win32", reason="taskkill /T does it there")
def test_a_forced_kill_takes_the_children_along(tmp_path, monkeypatch):
    monkeypatch.setattr("app.process_manager.FORCED_EXIT_SECONDS", 1)
    child_file = tmp_path / "child.pid"
    script = ("import signal,subprocess,sys,time;signal.signal(signal.SIGTERM,signal.SIG_IGN);"
              f"open({str(child_file)!r},'w').write(str(subprocess.Popen([sys.executable,'-c','import time;time.sleep(60)']).pid));"
              "time.sleep(60)")
    parent = subprocess.Popen([sys.executable, "-c", script])
    _eventually(lambda: child_file.exists() and child_file.read_text())
    child = int(child_file.read_text())
    control = _service(_free_port(), shutdown_timeout_sec=1).control
    assert ServiceProcessManager()._kill(control, [parent.pid], already_asked=True) is True
    assert parent.wait(5) is not None
    _eventually(lambda: not ServiceProcessManager()._is_pid_running(child) or _is_zombie(child))


def _is_zombie(pid):
    try:
        return ") Z " in Path(f"/proc/{pid}/stat").read_text(encoding="utf-8")
    except OSError:
        return False


def test_a_clock_change_does_not_disown_a_process_started_here(running):
    start, manager, _client = running
    service = start()
    os.utime(service.control.pid_file, (time.time() - 3600,) * 2)
    pid = manager.status(service)["pid"]
    assert manager._is_own_process(service, pid) and not ServiceProcessManager()._is_own_process(service, pid)


def test_windows_liveness_never_sends_a_signal(monkeypatch):
    # os.kill(pid, 0) is CTRL_C_EVENT there.
    monkeypatch.setattr(process_identity, "windows_is_alive", lambda pid: pid == 42)
    manager = ServiceProcessManager()
    with monkeypatch.context() as patch:
        patch.setattr(os, "kill", lambda *_args: pytest.fail("signal sent"))
        patch.setattr(os, "name", "nt")
        alive = manager._is_pid_running(42), manager._is_pid_running(43)
    assert alive == (True, False)


def test_windows_process_checks_use_the_documented_calls(monkeypatch):
    created = 1_700_000_000.5
    calls = []

    class Call:
        def __init__(self, result):
            self.result = result

        def __call__(self, *args):
            calls.append(args)
            return self.result(*args) if callable(self.result) else self.result

    def times(_handle, start, *_others):
        ticks = int((created + 11_644_473_600) * 10_000_000)
        start._obj.dwLowDateTime, start._obj.dwHighDateTime = ticks & 0xFFFFFFFF, ticks >> 32
        return 1

    def use(**overrides):
        names = {"OpenProcess": 7, "WaitForSingleObject": 0x102, "GetProcessTimes": times, "CloseHandle": 1, **overrides}
        api = type("Kernel32", (), {name: Call(result) for name, result in names.items()})()
        monkeypatch.setattr("ctypes.WinDLL", lambda *_args, **_kwargs: api, raising=False)

    use()
    assert process_identity.windows_is_alive(42) is True
    assert process_identity._windows_started_at(42) == pytest.approx(created)
    assert calls[-1] == (7,)  # the handle is closed
    use(WaitForSingleObject=0)
    assert process_identity.windows_is_alive(42) is False
    use(OpenProcess=0)
    monkeypatch.setattr("ctypes.get_last_error", lambda: 87, raising=False)
    assert process_identity.windows_is_alive(42) is False and process_identity._windows_started_at(42) is None
    monkeypatch.setattr("ctypes.get_last_error", lambda: 5, raising=False)
    assert process_identity.windows_is_alive(42) is True


def test_other_services_are_stopped_as_before(tmp_path, monkeypatch):
    client, port = ExodiaAdminClient(), _free_port()
    manager = _managed(client)
    monkeypatch.setattr(client, "request_shutdown", _raise(AssertionError("not for this service")))
    service = _process_service(tmp_path, port)
    service.capabilities = ["logs"]
    manager.start(service, env_overrides=_exodia_env(client))
    stopped = manager.stop(service)
    assert stopped["result"] == "stopped" and stopped["killed_any"] is True and "graceful" not in stopped


def _plain_service(tmp_path) -> ServiceDefinition:
    return ServiceDefinition(service_id="other", name="Other", log_sources=[], control=ServiceControlDefinition(
        workdir=tmp_path, start_command=["node"], pid_file=tmp_path / "other.pid"))


def test_kill_all_switches_exodia_off_first_and_other_controls_stay_free(running, tmp_path, monkeypatch):
    start, manager, _client = running
    service, other = start(FAKE_EXODIA_SHUTDOWN_SECONDS="3"), _plain_service(tmp_path)
    services = {item.service_id: item for item in (other, service)}
    monkeypatch.setattr(main, "process_manager", manager)
    monkeypatch.setattr(main.registry, "list_services", lambda: list(services.values()))
    monkeypatch.setattr(main.registry, "get", services.get)
    scheduled = []
    monkeypatch.setattr(main, "_schedule_dashboard_shutdown", lambda: scheduled.append(manager.status(service)["running"]))
    api, answers = dashboard_client(main.app), []
    call = threading.Thread(target=lambda: answers.append(api.post("/api/control/kill-all").json()))
    call.start()
    _eventually(lambda: manager.is_stopping("exodia"))
    before = time.monotonic()
    assert api.get("/health").status_code == 200
    assert api.post("/api/services/other/stop").json()["ok"] is True
    assert api.post("/api/services/exodia/start").status_code == 400
    assert time.monotonic() - before < 2.5 and call.is_alive()
    call.join(15)
    assert [(item["service_id"], item["ok"], item.get("graceful")) for item in answers[0]["stopped"]] == [
        ("exodia", True, True), ("other", True, None)]
    assert scheduled == [False]  # the dashboard ends after Exodia


def test_nothing_starts_exodia_when_the_dashboard_starts(monkeypatch, tmp_path):
    started = []
    monkeypatch.setattr(main.process_manager, "_start_unlocked", lambda *args, **_kwargs: started.append(args))
    monkeypatch.setattr(main, "SESSION_TOKEN_FILE", tmp_path / "token")
    monkeypatch.setattr(main.pipeline, "prune_old_logs", lambda *_args, **_kwargs: [])
    monkeypatch.setattr(main.registry, "list_services", lambda: [_service(_free_port())])
    ticks = []
    monkeypatch.setattr(main.status_monitor, "run_tick_hooks", lambda: ticks.append(1))
    with dashboard_client(main.app) as api:
        _eventually(lambda: ticks)
        assert api.get("/api/dashboard/overview").json()["services"][0]["runtime"]["running"] is False
    assert started == []
