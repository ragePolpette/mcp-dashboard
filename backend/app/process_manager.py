"""Process control manager for MCP services in dashboard."""

from __future__ import annotations

import http.client
import json
import os
import re
import signal
import socket
import subprocess
import threading
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from contextlib import contextmanager
from dataclasses import asdict, dataclass
from pathlib import Path

from . import process_identity
from .models import ServiceControlDefinition, ServiceDefinition

PORT_LOOKUP_TIMEOUT_SECONDS = 5
FORCED_EXIT_SECONDS = 5
_ENV_ARGUMENT_RE = re.compile(r"\$\{([A-Za-z_][A-Za-z0-9_]*)\}")


@dataclass(slots=True)
class ServiceStatus:
    service_id: str
    control_available: bool
    running: bool
    pid: int | None
    host: str | None
    port: int | None
    health_ok: bool | None
    health_details: dict | None = None
    last_error: str | None = None
    stopping: bool = False


# Asks a service to end by itself. None when it accepted, otherwise why it did not
# ("key_rejected", "unreachable", "refused").
ShutdownRequest = Callable[[ServiceDefinition], str | None]


class ServiceProcessManager:
    """Starts/stops services using explicit per-service config.

    ``shutdown_request_for`` returns how to ask a service to end by itself, or None. Services that
    have it are asked first and killed only as a fallback; the others are stopped as always.
    """

    def __init__(self, shutdown_request_for: Callable[[ServiceDefinition], ShutdownRequest | None] | None = None) -> None:
        self._shutdown_request_for = shutdown_request_for or (lambda _service: None)
        self._locks: dict[str, threading.Lock] = {}
        self._locks_guard = threading.Lock()
        self._stopping: dict[str, int] = {}

    def _lock_for(self, service_id: str) -> threading.Lock:
        with self._locks_guard:
            lock = self._locks.get(service_id)
            if lock is None:
                lock = threading.Lock()
                self._locks[service_id] = lock
            return lock

    def status(
        self,
        service: ServiceDefinition,
        env_overrides: dict[str, str] | None = None,
    ) -> dict:
        control = service.control
        if control is None:
            return asdict(
                ServiceStatus(
                    service_id=service.service_id,
                    control_available=False,
                    running=False,
                    pid=None,
                    host=None,
                    port=None,
                    health_ok=None,
                    last_error="control_not_configured",
                )
            )

        pid_from_file = self._read_pid(control.pid_file)
        if self._shutdown_request_for(service) is None:
            pid_running = self._is_pid_running(pid_from_file) if pid_from_file else False
        else:
            pid_running = self._is_own_process(control, pid_from_file)
            if not pid_running:
                pid_from_file = None  # ended, or a number that now belongs to another program

        pid_from_port = self._pid_from_port(control.port) if control.port else None
        port_running = self._is_port_open(control.host, control.port) if control.port else False

        running = bool(pid_running or port_running or pid_from_port)
        pid = pid_from_port or pid_from_file
        health_state = self._probe_health(control.health_url, env_overrides=env_overrides)

        if control.pid_file and pid_from_file and not pid_running and not pid_from_port:
            try:
                control.pid_file.unlink(missing_ok=True)
            except OSError:
                pass

        return asdict(
            ServiceStatus(
                service_id=service.service_id,
                control_available=True,
                running=running,
                pid=pid,
                host=control.host,
                port=control.port,
                health_ok=health_state["ok"],
                health_details=health_state["payload"],
                last_error=None,
                stopping=self.is_stopping(service.service_id),
            )
        )

    def start(self, service: ServiceDefinition, env_overrides: dict[str, str] | None = None) -> dict:
        self._refuse_while_stopping(service)
        with self._lock_for(service.service_id):
            return self._start_unlocked(service, env_overrides=env_overrides)

    def stop(self, service: ServiceDefinition) -> dict:
        with self._mark_stopping(service), self._lock_for(service.service_id):
            return self._stop_unlocked(service)

    def is_stopping(self, service_id: str) -> bool:
        with self._locks_guard:
            return self._stopping.get(service_id, 0) > 0

    @contextmanager
    def _mark_stopping(self, service: ServiceDefinition):
        """An orderly stop can take a while: status shows it and starts are refused meanwhile."""
        if self._shutdown_request_for(service) is None:
            yield
            return
        with self._locks_guard:
            self._stopping[service.service_id] = self._stopping.get(service.service_id, 0) + 1
        try:
            yield
        finally:
            with self._locks_guard:
                self._stopping[service.service_id] -= 1

    def _refuse_while_stopping(self, service: ServiceDefinition) -> None:
        # Queued behind the stop, a start from another tab would switch the service on again.
        if self.is_stopping(service.service_id):
            raise ValueError(f"{service.name} si sta spegnendo: attendi la fine, poi riprova.")

    def restart(self, service: ServiceDefinition, env_overrides: dict[str, str] | None = None) -> dict:
        self._refuse_while_stopping(service)
        with self._lock_for(service.service_id):
            with self._mark_stopping(service):
                stop_res = self._stop_unlocked(service)
            if not stop_res["ok"]:
                # Starting now would find the old process and report it as the new one.
                return {
                    "ok": False,
                    "service_id": service.service_id,
                    "action": "restart",
                    "result": "still_running",
                    "stop": stop_res,
                    "start": None,
                    "status": stop_res["status"],
                }
            start_res = self._start_unlocked(service, env_overrides=env_overrides)
            return {
                "ok": bool(start_res.get("ok")),
                "service_id": service.service_id,
                "action": "restart",
                "stop": stop_res,
                "start": start_res,
                "status": start_res.get("status"),
            }

    def _start_unlocked(self, service: ServiceDefinition, env_overrides: dict[str, str] | None = None) -> dict:
        control = self._require_control(service)
        before = self.status(service, env_overrides=env_overrides)
        if before["running"]:
            return {
                "ok": True,
                "service_id": service.service_id,
                "action": "start",
                "result": "already_running",
                "status": before,
            }

        env = self._build_process_env(control, env_overrides=env_overrides)
        command = self._resolve_command(control.start_command, env)
        control.workdir.mkdir(parents=True, exist_ok=True)
        self._ensure_parent_dirs(control)

        stdout_handle = self._open_log_file(control.stdout_log)
        stderr_handle = self._open_log_file(control.stderr_log)

        creationflags = self._build_creationflags()

        try:
            proc = subprocess.Popen(
                command,
                cwd=str(control.workdir),
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=stdout_handle or subprocess.DEVNULL,
                stderr=stderr_handle or subprocess.DEVNULL,
                creationflags=creationflags,
            )
        finally:
            if stdout_handle:
                stdout_handle.close()
            if stderr_handle:
                stderr_handle.close()

        if control.pid_file:
            control.pid_file.write_text(str(proc.pid), encoding="utf-8")

        self._wait_startup(control)
        after = self.status(service, env_overrides=env_overrides)

        return {
            "ok": bool(after["running"]),
            "service_id": service.service_id,
            "action": "start",
            "result": "started" if after["running"] else "started_unverified",
            "pid": after["pid"] or proc.pid,
            "status": after,
        }

    def _stop_unlocked(self, service: ServiceDefinition) -> dict:
        shutdown_request = self._shutdown_request_for(service)
        if shutdown_request is not None:
            return self._stop_orderly(service, shutdown_request)
        control = self._require_control(service)
        before = self.status(service)
        pids = self._collect_candidate_pids(control, before)
        signalled = [pid for pid in pids if self._terminate_pid(pid)]

        # The pid file stays while the process does: a service may close its port and still be finishing.
        if self._wait_shutdown(control, signalled) and control.pid_file:
            try:
                control.pid_file.unlink(missing_ok=True)
            except OSError:
                pass
        after = self.status(service)

        return {
            "ok": not after["running"],
            "service_id": service.service_id,
            "action": "stop",
            "result": "stopped" if not after["running"] else "still_running",
            "killed_any": bool(signalled),
            "status_before": before,
            "status": after,
        }

    def _stop_orderly(self, service: ServiceDefinition, shutdown_request: ShutdownRequest) -> dict:
        """Ask the service to end, wait for its process, kill only what is left.

        ``graceful`` is True when it ended by itself, False when it had to be killed
        (``graceful_reason`` says why), None when it was already off.
        """
        control = self._require_control(service)
        before = self.status(service)
        killed_any = False
        graceful: bool | None = None
        reason: str | None = None
        if before["running"]:
            pids = self._own_pids(control)
            reason = shutdown_request(service)
            if reason is None and not self._wait_ended(control, pids, control.shutdown_timeout_sec):
                reason = "timeout"
            graceful = reason is None
            if not graceful:
                killed_any = self._kill(control, pids, already_asked=reason == "timeout")

        after = self.status(service)
        if not after["running"] and control.pid_file:
            try:
                control.pid_file.unlink(missing_ok=True)
            except OSError:
                pass
        ended = "stopped" if before["running"] else "already_stopped"
        return {
            "ok": not after["running"],
            "service_id": service.service_id,
            "action": "stop",
            "result": "still_running" if after["running"] else ended,
            "graceful": graceful,
            "graceful_reason": reason,
            "killed_any": killed_any,
            "status_before": before,
            "status": after,
        }

    def _own_pids(self, control: ServiceControlDefinition) -> list[int]:
        """The process that owns the port, and the one of the pid file if it really is the service."""
        pid_from_file = self._read_pid(control.pid_file)
        pids = {self._pid_from_port(control.port), pid_from_file if self._is_own_process(control, pid_from_file) else None}
        return sorted(pid for pid in pids if pid)

    def _is_own_process(self, control: ServiceControlDefinition, pid: int | None) -> bool:
        return bool(pid and control.pid_file and self._is_alive(pid)
                    and process_identity.matches_pid_file(pid, control.pid_file))

    def _is_alive(self, pid: int) -> bool:
        return process_identity.windows_is_alive(pid) if os.name == "nt" else self._is_pid_running(pid)

    def _wait_ended(self, control: ServiceControlDefinition, pids: list[int], timeout: float) -> bool:
        deadline = time.monotonic() + max(1, timeout)
        while True:
            if not self._is_port_open(control.host, control.port) and not any(self._is_alive(pid) for pid in pids):
                return True
            if time.monotonic() >= deadline:
                return False
            time.sleep(0.2)

    def _kill(self, control: ServiceControlDefinition, pids: list[int], *, already_asked: bool) -> bool:
        killed = [pid for pid in pids if self._terminate_pid(pid)]
        if os.name == "nt":  # taskkill /T /F: nothing left to wait for but the end of the process
            self._wait_ended(control, pids, FORCED_EXIT_SECONDS)
            return bool(killed)
        # SIGTERM is a request too: allow the full time, unless that time has already passed.
        if not self._wait_ended(control, pids, FORCED_EXIT_SECONDS if already_asked else control.shutdown_timeout_sec):
            left = [pid for pid in pids if self._is_alive(pid)]
            tree = [child for pid in left for child in process_identity.posix_descendants(pid)]
            for target in dict.fromkeys(left + tree):
                try:
                    os.kill(target, signal.SIGKILL)
                except OSError:
                    continue
            self._wait_ended(control, pids, FORCED_EXIT_SECONDS)
        return bool(killed)

    def _require_control(self, service: ServiceDefinition) -> ServiceControlDefinition:
        if service.control is None:
            raise ValueError(f"Control not configured for service {service.service_id}")
        return service.control

    def _ensure_parent_dirs(self, control: ServiceControlDefinition) -> None:
        for path in (control.pid_file, control.stdout_log, control.stderr_log):
            if path is not None:
                path.parent.mkdir(parents=True, exist_ok=True)

    def _open_log_file(self, path: Path | None):
        if path is None:
            return None
        return path.open("a", encoding="utf-8")

    def build_process_env(self, service: ServiceDefinition, env_overrides: dict[str, str] | None = None) -> dict[str, str]:
        """Environment a process of this service would get (used to run its CLIs with the same settings)."""
        return self._build_process_env(self._require_control(service), env_overrides=env_overrides)

    def _build_process_env(
        self,
        control: ServiceControlDefinition,
        env_overrides: dict[str, str] | None = None,
    ) -> dict[str, str]:
        env = os.environ.copy()
        env.update(control.env)
        if env_overrides:
            env.update(env_overrides)

        start_exe = str(control.start_command[0]).lower() if control.start_command else ""
        if "python" in start_exe:
            env.setdefault("PYTHONUNBUFFERED", "1")
            env.setdefault("PYTHONIOENCODING", "utf-8")

        return env

    @staticmethod
    def _resolve_command(command: list[str], env: dict[str, str]) -> list[str]:
        """Replace arguments that are exactly ``${NAME}`` with the service's own environment value.

        This is how a runtime option reaches a program that reads it from the command line.
        The value stays one argument (no shell, no splitting).
        """
        resolved: list[str] = []
        for argument in command:
            match = _ENV_ARGUMENT_RE.fullmatch(argument)
            if match is None:
                resolved.append(argument)
                continue
            value = str(env.get(match.group(1)) or "").strip()
            if not value:
                raise ValueError(f"Comando di avvio incompleto: {match.group(1)} non è impostata.")
            resolved.append(value)
        return resolved

    def _build_creationflags(self) -> int:
        if os.name != "nt":
            return 0

        create_new_process_group = getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
        create_no_window = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        return create_new_process_group | create_no_window

    def _wait_startup(self, control: ServiceControlDefinition) -> None:
        if control.port is None:
            return
        timeout = max(1, control.startup_timeout_sec)
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if self._is_port_open(control.host, control.port):
                return
            time.sleep(0.25)

    def _wait_shutdown(self, control: ServiceControlDefinition, pids: list[int]) -> bool:
        """Wait until the port is closed and the stopped processes are gone. False on timeout."""
        deadline = time.monotonic() + max(1, control.shutdown_timeout_sec)
        while True:
            port_open = self._is_port_open(control.host, control.port)
            if not port_open and not any(self._is_pid_running(pid) for pid in pids):
                return True
            if time.monotonic() >= deadline:
                return False
            time.sleep(0.2)

    def _read_pid(self, pid_file: Path | None) -> int | None:
        if pid_file is None or not pid_file.exists():
            return None
        try:
            raw = pid_file.read_text(encoding="utf-8").strip()
            return int(raw) if raw else None
        except (OSError, ValueError):
            return None

    def _collect_candidate_pids(self, control: ServiceControlDefinition, status: dict) -> list[int]:
        pids: set[int] = set()
        pid = status.get("pid")
        if isinstance(pid, int):
            pids.add(pid)

        pid_from_file = self._read_pid(control.pid_file)
        if pid_from_file:
            pids.add(pid_from_file)

        if control.port:
            pid_from_port = self._pid_from_port(control.port)
            if pid_from_port:
                pids.add(pid_from_port)

        return sorted(pids)

    def _is_pid_running(self, pid: int | None) -> bool:
        if not pid:
            return False
        if os.name != "nt":
            # kill(pid, 0) also succeeds for a child that has already exited.
            # Reap our children before reporting their state on POSIX.
            try:
                reaped_pid, _ = os.waitpid(pid, os.WNOHANG)
                if reaped_pid == pid:
                    return False
            except (ChildProcessError, OSError):
                pass
        try:
            os.kill(pid, 0)
        except ProcessLookupError:
            return False
        except PermissionError:
            return True
        except OSError:
            return False
        return True

    def _terminate_pid(self, pid: int) -> bool:
        if pid <= 0:
            return False
        if os.name == "nt":
            proc = subprocess.run(
                ["taskkill", "/PID", str(pid), "/T", "/F"],
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode == 0:
                return True
            merged = f"{proc.stdout}\n{proc.stderr}".lower()
            return "not found" in merged

        try:
            os.kill(pid, signal.SIGTERM)
            return True
        except OSError:
            return False

    def _is_port_open(self, host: str, port: int | None) -> bool:
        if port is None:
            return False
        try:
            with socket.create_connection((host, port), timeout=0.8):
                return True
        except OSError:
            return False

    @staticmethod
    def _run_port_lookup(command: list[str]) -> subprocess.CompletedProcess[str] | None:
        try:
            return subprocess.run(command, capture_output=True, text=True, check=False, timeout=PORT_LOOKUP_TIMEOUT_SECONDS)
        except (OSError, subprocess.TimeoutExpired):
            return None

    def _pid_from_port(self, port: int | None) -> int | None:
        if port is None:
            return None

        if os.name == "nt":
            proc = self._run_port_lookup(["netstat", "-ano", "-p", "tcp"])
            if proc is None or proc.returncode != 0:
                return None
            needle = f":{port}"
            for raw_line in proc.stdout.splitlines():
                line = raw_line.strip()
                if not line:
                    continue
                parts = line.split()
                if len(parts) < 5:
                    continue
                local_addr = parts[1]
                state = parts[3].upper()
                pid_raw = parts[4]
                if state != "LISTENING":
                    continue
                if not local_addr.endswith(needle):
                    continue
                try:
                    return int(pid_raw)
                except ValueError:
                    return None
            return None

        proc = self._run_port_lookup(["lsof", "-ti", f"tcp:{port}", "-sTCP:LISTEN"])
        if proc is None or proc.returncode != 0:
            return None
        for line in proc.stdout.splitlines():
            line = line.strip()
            if line.isdigit():
                return int(line)
        return None

    def _probe_health(
        self,
        url: str | None,
        env_overrides: dict[str, str] | None = None,
    ) -> dict[str, object | None]:
        if not url:
            return {"ok": None, "payload": None}
        headers: dict[str, str] = {}
        internal_api_key = ""
        if env_overrides:
            internal_api_key = str(env_overrides.get("MCP_BB_INTERNAL_API_KEY", "")).strip()
        if internal_api_key:
            headers["x-mcp-api-key"] = internal_api_key
            headers["Authorization"] = f"Bearer {internal_api_key}"

        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=1.5) as response:
                raw = response.read()
                payload = None
                if raw:
                    try:
                        payload = json.loads(raw.decode("utf-8"))
                    except (UnicodeDecodeError, json.JSONDecodeError):
                        payload = None
                return {
                    "ok": 200 <= response.status < 400,
                    "payload": payload if isinstance(payload, dict) else None,
                }
        except (urllib.error.URLError, TimeoutError, ValueError, OSError, http.client.HTTPException):
            return {"ok": False, "payload": None}
