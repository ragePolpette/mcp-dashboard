"""Client for the Exodia admin endpoints (/admin/status, /admin/items, /admin/runs, pause, resume, cycle, shutdown).

Exodia (``node src/cli.js serve``) protects /admin/* with its own admin key (EXODIA_ADMIN_TOKEN).
The key is generated once per dashboard process and passed to the service at start
(``runtime_env()``), like the llm-memory and Jenkins admin keys; it is never persisted or
returned by the API. An Exodia started by hand or by a previous dashboard process does not
know it and answers 401/403 until it is restarted from the dashboard.

Shutdown is not a proxy action: the process manager asks for it when the service is stopped, so
there is one way to switch Exodia off and it always checks that the process has ended.
"""

from __future__ import annotations

import http.client
import json
import secrets
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from .models import ServiceDefinition

ADMIN_TOKEN_ENV = "EXODIA_ADMIN_TOKEN"
CAPABILITY = "exodia_admin"
ACTIONS = ("pause", "resume", "cycle")
MAX_RESPONSE_BYTES = 2 * 1024 * 1024
_LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}


class ExodiaAdminError(RuntimeError):
    """Raised when the Exodia admin surface cannot be used."""

    def __init__(self, message: str, *, status_code: int = 502, code: str = "refused"):
        self.message = message
        self.code = code
        self.status_code = status_code
        super().__init__(message)


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: D102 - stdlib signature
        return None


# The admin key goes to the loopback service only: no environment proxy, no redirects.
_opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect)


class ExodiaAdminClient:
    """Thin client for Exodia /admin/* endpoints (loopback only)."""

    def __init__(self, *, key: str | None = None, timeout_seconds: float = 5.0):
        self.key = key or secrets.token_urlsafe(32)
        self.timeout_seconds = timeout_seconds

    def runtime_env(self) -> dict[str, str]:
        return {ADMIN_TOKEN_ENV: self.key}

    def _base_url(self, service: ServiceDefinition) -> str:
        control = service.control
        if CAPABILITY not in service.capabilities:
            raise ExodiaAdminError(
                f"Service {service.service_id} does not expose the Exodia admin surface.", status_code=400
            )
        if control is None or not control.health_url:
            raise ExodiaAdminError(
                f"Service {service.service_id} does not expose a health_url for admin proxying.", status_code=400
            )
        base_url = control.health_url.rstrip("/").removesuffix("/health").rstrip("/")
        if (urllib.parse.urlsplit(base_url).hostname or "") not in _LOOPBACK_HOSTS:
            raise ExodiaAdminError("L'endpoint admin di Exodia deve essere su loopback.", status_code=400)
        return base_url

    @staticmethod
    def _error_detail(exc: urllib.error.HTTPError) -> str:
        try:
            body = json.loads(exc.read(MAX_RESPONSE_BYTES).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError, OSError):
            return ""
        if not isinstance(body, dict):
            return ""
        error = body.get("error")
        detail = error.get("message") if isinstance(error, dict) else error or body.get("detail")
        return detail[:300] if isinstance(detail, str) else ""

    def _request(self, service: ServiceDefinition, path: str, *, method: str = "GET") -> dict[str, Any]:
        request = urllib.request.Request(
            f"{self._base_url(service)}{path}",
            data=b"" if method == "POST" else None,
            method=method,
            headers={"Authorization": f"Bearer {self.key}", "Accept": "application/json"},
        )
        try:
            with _opener.open(request, timeout=self.timeout_seconds) as response:
                raw = response.read(MAX_RESPONSE_BYTES + 1)
        except urllib.error.HTTPError as exc:
            detail = self._error_detail(exc)
            if exc.code in (401, 403):
                raise ExodiaAdminError(
                    "Exodia rifiuta la chiave della dashboard: riavvia il servizio dalla dashboard.", status_code=409,
                    code="key_rejected",
                ) from exc
            if exc.code == 409:  # Exodia explains it too, in English
                raise ExodiaAdminError(
                    "Operazione non possibile adesso: Exodia sta eseguendo un ciclo, è in pausa oppure si sta spegnendo.",
                    status_code=409,
                ) from exc
            raise ExodiaAdminError(f"Exodia ha risposto HTTP {exc.code}{f': {detail}' if detail else '.'}") from exc
        except (urllib.error.URLError, TimeoutError, OSError, http.client.HTTPException) as exc:
            raise ExodiaAdminError(
                "Exodia non raggiungibile: avvia il servizio o controlla i log.", code="unreachable"
            ) from exc

        try:
            if len(raw) > MAX_RESPONSE_BYTES:
                raise ValueError("response too large")
            payload = json.loads(raw.decode("utf-8"))
        except ValueError as exc:  # includes UnicodeDecodeError and JSONDecodeError
            raise ExodiaAdminError("Risposta non valida da Exodia.", code="invalid_answer") from exc
        if not isinstance(payload, dict):
            raise ExodiaAdminError("Risposta non valida da Exodia.", code="invalid_answer")
        return payload

    def _get_list(self, service: ServiceDefinition, path: str, key: str) -> dict[str, Any]:
        rows = self._request(service, path).get(key)
        if not isinstance(rows, list):
            raise ExodiaAdminError("Risposta non valida da Exodia.")
        return {key: [row for row in rows if isinstance(row, dict)]}

    def get_status(self, service: ServiceDefinition) -> dict[str, Any]:
        return self._request(service, "/admin/status")

    def get_items(self, service: ServiceDefinition) -> dict[str, Any]:
        return self._get_list(service, "/admin/items", "items")

    def get_runs(self, service: ServiceDefinition, *, limit: int = 20) -> dict[str, Any]:
        return self._get_list(service, f"/admin/runs?limit={int(limit)}", "runs")

    def run_action(self, service: ServiceDefinition, action: str) -> dict[str, Any]:
        if action not in ACTIONS:
            raise ExodiaAdminError("Azione Exodia non prevista.", status_code=400)
        return self._request(service, f"/admin/{action}", method="POST")

    def request_shutdown(self, service: ServiceDefinition) -> str | None:
        """Ask Exodia to end by itself. None when it accepted, otherwise the reason it did not."""
        try:
            self._request(service, "/admin/shutdown", method="POST")
        except ExodiaAdminError as exc:
            # Accepted, but the answer was cut or unreadable: the caller waits for the process anyway.
            return None if exc.code == "invalid_answer" else exc.code
        return None
