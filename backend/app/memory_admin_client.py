"""Read-only client for the llm-memory v2 admin endpoints (/health, /admin/audit, /admin/projects).

llm-memory protects /admin/* with its own admin key (LLM_MEMORY_ADMIN_TOKEN); MCP clients
need no token. The key is generated once per dashboard process and passed to the service
at start (``runtime_env()``), like the Jenkins admin key; it is never persisted or
returned by the API. A service started by a previous dashboard process holds an old key
and answers 401/403 until it is restarted from the dashboard.
"""

from __future__ import annotations

import json
import secrets
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from .models import ServiceDefinition

ADMIN_TOKEN_ENV = "LLM_MEMORY_ADMIN_TOKEN"


class MemoryAdminProxyError(RuntimeError):
    """Raised when the llm-memory admin surface cannot be reached cleanly."""

    def __init__(self, message: str, *, status_code: int = 502):
        self.message = message
        self.status_code = status_code
        super().__init__(message)


class MemoryAdminClient:
    """Thin read-only client for llm-memory /admin/* endpoints."""

    def __init__(self, *, key: str | None = None, timeout_seconds: float = 5.0):
        self.key = key or secrets.token_urlsafe(32)
        self.timeout_seconds = timeout_seconds

    def runtime_env(self) -> dict[str, str]:
        return {ADMIN_TOKEN_ENV: self.key}

    def _base_url(self, service: ServiceDefinition) -> str:
        control = service.control
        if control is None or not control.health_url:
            raise MemoryAdminProxyError(
                f"Service {service.service_id} does not expose a health_url for admin proxying.",
                status_code=400,
            )
        if "memory_admin" not in service.capabilities:
            raise MemoryAdminProxyError(
                f"Service {service.service_id} does not expose the memory admin surface.",
                status_code=400,
            )
        base_url = control.health_url.rstrip("/")
        if base_url.endswith("/health"):
            base_url = base_url[: -len("/health")]
        return base_url.rstrip("/")

    def _build_url(self, service: ServiceDefinition, path: str, query: dict[str, Any] | None = None) -> str:
        endpoint = f"{self._base_url(service)}/{path.lstrip('/')}"
        params = {
            key: value
            for key, value in (query or {}).items()
            if value is not None and str(value).strip() != ""
        }
        if params:
            endpoint = f"{endpoint}?{urllib.parse.urlencode(params, doseq=True)}"
        return endpoint

    def _get_json(self, service: ServiceDefinition, path: str, query: dict[str, Any] | None = None) -> dict[str, Any]:
        request = urllib.request.Request(
            self._build_url(service, path, query),
            method="GET",
            headers={"Authorization": f"Bearer {self.key}", "Accept": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=self.timeout_seconds) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            message = ""
            try:
                body = json.loads(exc.read().decode("utf-8"))
                error = body.get("error") if isinstance(body, dict) else None
                message = (error.get("message") if isinstance(error, dict) else "") or body.get("detail") or ""
            except (UnicodeDecodeError, json.JSONDecodeError, AttributeError, OSError):
                message = ""
            if exc.code in (401, 403):
                raise MemoryAdminProxyError(
                    "LLM Memory rifiuta la chiave della dashboard: riavvia il servizio dalla dashboard.",
                    status_code=409,
                ) from exc
            raise MemoryAdminProxyError(message or f"LLM Memory ha risposto HTTP {exc.code}.",
                                        status_code=exc.code) from exc
        except (urllib.error.URLError, TimeoutError, OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise MemoryAdminProxyError(f"LLM Memory non raggiungibile: {exc}") from exc

        if not isinstance(payload, dict):
            raise MemoryAdminProxyError("Risposta non valida da LLM Memory.")
        return payload

    def get_audit(self, service: ServiceDefinition, **filters: Any) -> dict[str, Any]:
        return self._get_json(service, "/admin/audit", filters)

    def get_projects(self, service: ServiceDefinition, **filters: Any) -> dict[str, Any]:
        return self._get_json(service, "/admin/projects", filters)

    def get_summary(self, service: ServiceDefinition) -> dict[str, Any]:
        """Totals and runtime settings, from /health (with diagnostics) and /admin/projects."""

        health = self._get_json(service, "/health")
        projects = self._get_json(service, "/admin/projects", {"limit": 500}).get("projects") or {}
        items = projects.get("items") or []
        diagnostics = health.get("diagnostics") or {}
        embedding = diagnostics.get("embedding")

        def total(key: str) -> int:
            return sum(int(item.get(key) or 0) for item in items if isinstance(item, dict))

        return {
            "status": "ok",
            "summary": {
                "api": health.get("api"),
                "projects_total": len(items),
                "memories_active": total("memories_active"),
                "memories_closed": total("memories_closed"),
                "episodes": total("episodes"),
                "store_path": diagnostics.get("store_path"),
                "episode_ttl_days": diagnostics.get("episode_ttl_days"),
                "embedding": embedding if isinstance(embedding, dict) else None,
                "active_embedding_version": diagnostics.get("active_embedding_version"),
                "auth_enabled": ((diagnostics.get("transport") or {}).get("auth_enabled")),
            },
        }
