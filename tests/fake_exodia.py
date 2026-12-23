"""Fake `exodia serve`: the loopback HTTP contract and the JSON-lines log the dashboard depends on.

Used in-process by the tests and as a program (``python tests/fake_exodia.py serve --config X``)
wherever a real process is needed; as a program it reads EXODIA_ADMIN_TOKEN like Exodia does.
"""

from __future__ import annotations

import hmac
import json
import os
import signal
import sys
import threading
import time
from datetime import UTC, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit


def _ago(minutes: float) -> str:
    stamp = datetime.now(UTC) - timedelta(minutes=minutes)
    return stamp.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _item(key, summary, status, minutes, **extra):
    return {"ticketKey": key, "summary": summary, "repoTarget": "billing-api", "phase": "execution", "status": status,
            "reason": "", "branchName": None, "pullRequestUrl": None, "rounds": 0, "costUsd": 0,
            "memoryItems": 0, "updatedAt": _ago(minutes), **extra}


def sample_items() -> list[dict]:
    pr = "https://bitbucket.org/example-workspace/billing-api/pull-requests/{}"
    return [
        _item("DEMO-142", "La fattura duplicata non viene segnalata all'operatore", "pr_opened", 4,
              phase="follow_up", branchName="exodia/demo-142-duplicate-invoice", pullRequestUrl=pr.format(57),
              rounds=1, costUsd=1.84, memoryItems=3),
        _item("DEMO-139", "Arrotondamento IVA errato sulle note di credito", "needs_human", 95, phase="follow_up",
              reason="Raggiunto il numero massimo di giri di revisione (3).", rounds=3, costUsd=4.1, memoryItems=5,
              branchName="exodia/demo-139-vat-rounding", pullRequestUrl=pr.format(55)),
        _item("DEMO-137", "Esportare i pagamenti in formato CSV", "awaiting_input", 180, phase="analysis",
              repoTarget="payments-web", reason="Separatore decimale non specificato nel ticket.", costUsd=0.32,
              memoryItems=1),
        _item("DEMO-131", "Timeout sulla ricerca clienti", "merged", 1500, phase="follow_up",
              branchName="exodia/demo-131-search-timeout", pullRequestUrl=pr.format(51), rounds=1, costUsd=2.27,
              memoryItems=2),
        _item("DEMO-128", "Rinominare la colonna stato ordine", "deferred_budget", 1620, phase="analysis",
              reason="Limite di spesa del ciclo raggiunto.", costUsd=0.0),
    ]


def sample_runs() -> list[dict]:
    def run(number, minutes, length, status="completed", **extra):
        return {"id": f"cycle-{number}", "kind": "cycle", "startedAt": _ago(minutes), "endedAt": _ago(minutes - length),
                "status": status, "ticketCount": 0, "pullRequestsOpened": 0, "costUsd": 0, "error": None, **extra}

    return [
        run(18, 9, 5.4, ticketCount=1, pullRequestsOpened=1, costUsd=1.84),
        run(17, 24, 0.2),
        run(16, 95, 7.1, ticketCount=1, costUsd=1.3),
        run(15, 110, 1.6, status="failed", ticketCount=1, costUsd=0.12,
            error="Runtime AI non raggiungibile: timeout dopo 900 s."),
    ]


class FakeExodia:
    """The Exodia admin surface. ``scenario`` is "normal" or "empty".

    After ``POST /admin/shutdown`` the state is "stopping" and ``shutdown_requested`` is set: as in
    Exodia the server keeps answering until the caller (``main``) has finished and closes it.
    """

    def __init__(self, *, token: str | None = "test-admin-key", port: int = 0, scenario: str = "normal",
                 dry_run: bool = True, cycle_seconds: float = 0.0, emit=None):
        self.token = token
        self.dry_run = dry_run
        self.cycle_seconds = cycle_seconds
        self.emit = emit or (lambda _event, **_fields: None)
        self.stopping = self.running = self.paused = False
        self.started_at = _ago(300 if scenario == "normal" else 1)
        self.items = sample_items() if scenario == "normal" else []
        self.runs = sample_runs() if scenario == "normal" else []
        self.requests: list[tuple[str, str, str | None]] = []
        self.override: dict[str, tuple[int, object]] = {}  # path -> (status, body), to simulate faults
        self.shutdown_requested = threading.Event()
        self._lock = threading.Lock()
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):  # noqa: N802
                fake._handle(self, "GET")

            def do_POST(self):  # noqa: N802
                fake._handle(self, "POST")

            def log_message(self, *args):
                pass

        self.httpd = ThreadingHTTPServer(("127.0.0.1", port), Handler)
        self.port = self.httpd.server_address[1]
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()

    # --- payloads -----------------------------------------------------------------------------

    @property
    def state(self) -> str:
        """As in Exodia a running cycle hides the pause, which only ``paused`` shows until the cycle ends."""
        if self.stopping:
            return "stopping"
        if self.running:
            return "running"
        return "paused" if self.paused else "idle"

    def health(self) -> dict:
        return {"status": "ok", "server": "exodia", "version": "0.2.0", "state": self.state, "paused": self.paused,
                "dryRun": self.dry_run}

    def status(self) -> dict:
        def count(*names):
            return sum(1 for item in self.items if item["status"] in names)

        last = self.runs[0] if self.runs else None
        full = bool(self.items)
        return {
            "state": self.state, "paused": self.paused, "dryRun": self.dry_run,
            "trustLevel": "simulate" if self.dry_run else "execute",
            "runtime": {"provider": "claude-code", "model": "test-model"}, "startedAt": self.started_at,
            "lastCycle": {**{key: last[key] for key in ("id", "startedAt", "endedAt", "status", "error")},
                          "followUps": 1, "intake": last["ticketCount"]} if last else None,
            "nextCycleAt": None if self.state != "idle" else _ago(-11),
            "queue": {"openPullRequests": count("pr_opened", "needs_human"), "actionable": 0,
                      "waitingReview": count("pr_opened"), "needsHuman": count("needs_human")},
            "approvals": {"pending": count("awaiting_input")},
            "budget": {"maxUsdPerRun": 5 if full else 0, "spentTodayUsd": 3.26 if full else 0,
                       "spentTotalUsd": 41.9 if full else 0},
            "memory": {"recalls": 9, "itemsUsed": 11, "notes": 14, "saves": 2, "failures": 0, "degraded": False}
            if full else {"recalls": 0, "itemsUsed": 0, "notes": 0, "saves": 0, "failures": 0, "degraded": False},
            "counters": {"ticketsTriaged": len(self.items), "pullRequestsOpened": 6 if full else 0,
                         "merged": count("merged"), "declined": 0, "blocked": count("awaiting_input"), "failed": 0},
        }

    # --- requests -----------------------------------------------------------------------------

    def _handle(self, handler: BaseHTTPRequestHandler, method: str) -> None:
        url = urlsplit(handler.path)
        auth = handler.headers.get("Authorization")
        self.requests.append((method, handler.path, auth))
        code, body = self._route(method, url.path, parse_qs(url.query), auth, handler.headers.get("Host", ""))
        raw = body if isinstance(body, bytes) else json.dumps(body).encode()
        handler.send_response(code)
        if code == 302:
            handler.send_header("Location", "/health")
        handler.send_header("Content-Type", "application/json")
        handler.send_header("Content-Length", str(len(raw)))
        handler.end_headers()
        handler.wfile.write(raw)

    def _route(self, method, path, query, auth, host):
        if host.rsplit(":", 1)[0] not in {"127.0.0.1", "localhost"}:
            return 403, {"error": {"code": "invalid_host", "message": "Invalid host"}}
        if method == "GET" and path == "/health":
            return 200, self.health()
        if not path.startswith("/admin/"):
            return 404, {"error": {"code": "not_found", "message": "Not found"}}
        if not self.token:
            return 403, {"error": {"code": "admin_disabled", "message": "EXODIA_ADMIN_TOKEN is not set"}}
        if not hmac.compare_digest((auth or "").encode(), f"Bearer {self.token}".encode()):
            return 401, {"error": {"code": "unauthorized", "message": "Unauthorized"}}
        if path in self.override:
            return self.override[path]
        if method == "GET":
            if path == "/admin/status":
                return 200, self.status()
            if path == "/admin/items":
                return 200, {"items": self.items[:100]}
            if path == "/admin/runs":
                return 200, {"runs": self.runs[:int(query.get("limit", ["20"])[0])]}
        elif path in {"/admin/pause", "/admin/resume", "/admin/cycle"}:
            return self._act(path.removeprefix("/admin/"))
        elif path == "/admin/shutdown":
            return self._shut_down()
        return 404, {"error": {"code": "not_found", "message": "Not found"}}

    def _shut_down(self):
        with self._lock:  # every state is fine, asking again too
            self.stopping = True
            self.shutdown_requested.set()
        return 202, {"ok": True, "state": "stopping"}

    def _act(self, action: str):
        with self._lock:
            if self.stopping or (action == "cycle" and self.state != "idle"):
                return 409, {"error": {"code": "conflict", "message": f"Not possible while Exodia is {self.state}"}}
            if action == "cycle":
                self.running = True
                threading.Thread(target=self._cycle, daemon=True).start()
            elif self.paused != (action == "pause"):
                self.paused = action == "pause"
                self.emit(f"exodia.{action}d")
            return 202, {"ok": True, "state": self.state}

    def _cycle(self):
        started = time.monotonic()
        run = {"id": f"cycle-{len(self.runs) + 1}", "kind": "cycle", "startedAt": _ago(0), "endedAt": None,
               "status": "running", "ticketCount": 0, "pullRequestsOpened": 0, "costUsd": 0, "error": None}
        self.runs.insert(0, run)
        self.emit("exodia.cycle.started", runId=run["id"])
        status = "interrupted" if self.shutdown_requested.wait(self.cycle_seconds) else "completed"
        with self._lock:
            run.update(endedAt=_ago(0), status=status)
            self.running = False
        self.emit("exodia.cycle.completed", runId=run["id"], status=status, costUsd=0,
                  durationMs=round((time.monotonic() - started) * 1000))


def _print_event(event: str, level: str = "INFO", **fields) -> None:
    print(json.dumps({"ts": _ago(0), "level": level, "event": event, **fields}), flush=True)


def main(argv: list[str]) -> int:
    if len(argv) != 3 or argv[:2] != ["serve", "--config"]:
        print("usage: fake_exodia.py serve --config <file>", file=sys.stderr)
        return 2
    signalled = threading.Event()
    for name in ("SIGTERM", "SIGINT"):
        signal.signal(getattr(signal, name), lambda *_args: signalled.set())
    fake = FakeExodia(
        token=os.environ.get("EXODIA_ADMIN_TOKEN"),
        port=int(os.environ.get("FAKE_EXODIA_PORT", "8786")),
        scenario=os.environ.get("FAKE_EXODIA_SCENARIO", "normal"),
        dry_run=os.environ.get("FAKE_EXODIA_REAL") != "1",
        cycle_seconds=float(os.environ.get("FAKE_EXODIA_CYCLE_SECONDS", "4")),
        emit=_print_event,
    )
    _print_event("exodia.started", config=argv[2])
    # Polling: a signal delivered to another thread does not wake a wait without a timeout.
    while not (signalled.is_set() or fake.shutdown_requested.wait(0.1)):
        pass
    while os.environ.get("FAKE_EXODIA_HANG") == "1":
        time.sleep(1)  # accepted, but never ends: only a forced kill helps
    reason = "dashboard" if fake.shutdown_requested.is_set() else "signal"
    fake.stopping = True
    fake.shutdown_requested.set()  # ends a running cycle
    time.sleep(float(os.environ.get("FAKE_EXODIA_SHUTDOWN_SECONDS", "0")))  # still answering
    fake.close()  # the port closes first and the process ends a little later
    time.sleep(float(os.environ.get("FAKE_EXODIA_DRAIN_SECONDS", "0")))
    # Like Exodia, whose exit code is 1 when the running cycle did not end within its own limit.
    exit_code = int(os.environ.get("FAKE_EXODIA_EXIT_CODE", "0"))
    _print_event("exodia.stopped", reasonCode=reason, status="forced" if exit_code else "clean")
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
