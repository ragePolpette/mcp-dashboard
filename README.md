# MCP Dashboard

[![CI](https://github.com/ragePolpette/mcp-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/ragePolpette/mcp-dashboard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Python 3.11+](https://img.shields.io/badge/python-3.11%2B-blue)

A local control plane for running and observing a workstation-scale MCP stack from one place.

## Overview

`mcp-dashboard` combines service lifecycle control, structured log inspection, secret-aware runtime options, a local vault, SQL target registry management, and a service-specific admin surface for `llm-memory`.

## Features

- Start, stop, and restart MCP services from the UI
- Runtime state per service, including pid, port, health, and recent events
- Normalized logs from multiple service-specific parsers, with filtering, alerts, and activity views
- Reusable local secrets stored through `vault://` references, without exposing cleartext values in the UI
- Runtime-editable SQL targets exported for `llm-sql-db-mcp`
- "Classifica schema" for SQL targets: runs the `llm-sql-db-mcp` schema classifier (metadata only, local model), shows progress and a "Valuta modello" precision check, and lets you accept or reject the proposed column verdicts
- `llm-memory` (v2) admin views: summary (projects, active and closed memories, notes, embedding provider), projects and audit trail, read with an admin key the dashboard generates at each start of the service (MCP clients need no token)
- Exodia panel: runs the [Exodia](https://github.com/ragePolpette/exodia) ticket agent (`exodia serve`) as a managed service and shows its mode (dry-run or real), pull request queue, pending approvals, spend, use of `llm-memory`, tickets and last cycles, with Pause, Resume and Run cycle, and switches it on and off (orderly shutdown first, forced kill only as a fallback)

## Architecture

- `backend/`: FastAPI control plane for service management, log ingestion, vault handling, the DB target registry, and service-specific proxy endpoints
- `frontend/`: browser UI for service cards, advanced panels, settings, and operator workflows
- `modules/local_secret_vault/`: local encrypted secret store used by the backend (scrypt key derivation, AES-GCM encryption)

The backend owns orchestration and filesystem state under `runtime/`. The frontend is a thin client of the backend API.

```text
mcp-dashboard/
├── backend/
│   ├── app/
│   └── config/
├── docs/
├── frontend/
├── modules/
├── runtime/        (created at run time, git-ignored)
├── tests/
└── start-dashboard.ps1
```

## Quick start

Requirements: Python 3.11 or newer.

```bash
python -m venv .venv
.venv/bin/pip install -r backend/requirements.txt    # Windows: .venv\Scripts\pip
cd backend
../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8790
```

On Windows, `start-dashboard.ps1` wraps the same uvicorn command. It uses `.venv\Scripts\python.exe` if present and otherwise the `python` on `PATH`:

```powershell
pwsh -ExecutionPolicy Bypass -File .\start-dashboard.ps1
pwsh -ExecutionPolicy Bypass -File .\start-dashboard.ps1 -Reload
```

Default endpoints:

- UI: `http://127.0.0.1:8790/`
- Health: `http://127.0.0.1:8790/health`

## Configuration

Service definitions live in `backend/config/services.json`. `backend/config/services.example.json` shows the expected shape: id, name, parser chain, rule sets, and a `control` block with working directory, start command, host, port, pid file, log files, environment, and runtime options. Options marked `secret` are resolved from the vault.

An argument of `start_command` that is exactly `${NAME}` is replaced with that variable of the service environment, so a runtime option can reach a program that reads it from the command line. `shutdown_timeout_sec` (default 5) is how long Stop waits for the process to end; on Linux and macOS a service still running after that gets SIGKILL together with its children (on Windows Stop is a forced kill from the start). A Restart that still finds the old process running fails instead of reporting it as the new one. For `exodia` (30) it is how long the dashboard waits for the orderly shutdown before killing the process.

Other files in `backend/config/`: `alerts.json`, `log_rules.json` (see `log_rules.example.json`), and `db_targets.bootstrap.json`. Runtime state, including the vault, is written under `runtime/`. State files are written atomically (temporary file plus rename), so an interrupted write never leaves a truncated JSON file behind.

Environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `MCP_DASHBOARD_ALLOWED_HOSTS` | `localhost,127.0.0.1,::1` | Comma-separated host names accepted in the `Host` header. `*` disables the check. |
| `MCP_DASHBOARD_STATUS_POLL_SECONDS` | `3` | Interval of the background poller that refreshes service status. |

Dashboard preferences (Control Center > Dashboard) include `vault_auto_lock_minutes` (default 30, `0` disables auto-lock).

## Usage

Main API endpoints:

- `GET /api/services`
- `GET /api/services/{service_id}/status`
- `POST /api/services/{service_id}/start`
- `POST /api/services/{service_id}/stop`
- `POST /api/services/{service_id}/restart`
- `GET /api/services/{service_id}/logs`
- `GET /api/vault`
- `GET /api/db-targets`
- `POST /api/sql-classifier/run`, `GET /api/sql-classifier/status`, `GET /api/sql-classifier/proposals`, `POST /api/sql-classifier/accept`, `POST /api/sql-classifier/reject`
- `GET /api/session` (returns the session token, see Security)
- `GET /api/services/{service_id}/memory-admin/summary`
- `GET /api/services/{service_id}/memory-admin/audit`
- `GET /api/services/{service_id}/memory-admin/projects`
- `GET /api/services/{service_id}/exodia-admin/status`, `.../items`, `.../runs?limit=20`
- `POST /api/services/{service_id}/exodia-admin/pause`, `.../resume`, `.../cycle`

State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) must send `X-Requested-With: mcp-dashboard` and `X-Dashboard-Token: <token>`. Scripts on the same machine can read the token from `runtime/dashboard_session.token`:

```bash
TOKEN=$(cat runtime/dashboard_session.token)
curl -X POST http://127.0.0.1:8790/api/services/llm-memory/restart \
  -H "X-Requested-With: mcp-dashboard" -H "X-Dashboard-Token: $TOKEN"
```

### Exodia

The `exodia` service expects the Exodia repository next to `mcp-dashboard` (`../Exodia`, change `workdir` in `services.json` otherwise) and starts `node src/cli.js serve --config <file>`. Its main option is the configuration file, `config/local/harness.local.json` by default, absolute or relative to the Exodia folder. Whether Exodia plans (dry-run) or writes, its budget and its AI runtime are decided in that file, not in the dashboard; AI credentials are not dashboard options.

- **Atlassian sign-in:** *Email Atlassian* and *Token API Atlassian* (Dettagli > Opzioni) reach Exodia as `ATLASSIAN_EMAIL` and `ATLASSIAN_API_TOKEN`, the variables its MCP registry names for the official Atlassian server. Give the token as a vault reference, for example `vault://atlassian.exodia`: only the reference is saved. The vault must be unlocked to start or restart Exodia, not to stop it. Leave both empty when Exodia signs in through the browser.
- **Dettagli > Exodia** opens by default when the service is running and follows the refresh interval of the dashboard. The service card also shows mode and state.
- **Esegui ciclo** asks for confirmation unless Exodia reports dry-run. **Pausa** stops new cycles; the one in progress ends normally, the panel shows "In pausa dopo questo ciclo" and **Riprendi** undoes it.
- **Spegni Exodia** (also **Spegni** on the card, Restart, kill-all and hiding the service in the settings) asks Exodia to close by itself with `POST /admin/shutdown`, waits up to `shutdown_timeout_sec` (30) for its process to end, and only then kills it. If Exodia rejects the key (it was started before the last restart of the dashboard) or does not answer, it is killed at once: on Windows with `taskkill /T /F`, elsewhere with SIGTERM and, if that is not enough, SIGKILL on the process and its children. The API answer has `graceful` (`true`, `false`, or `null` when it was already off) and `graceful_reason` (`key_rejected`, `unreachable`, `refused`, `timeout`, or `incomplete` when Exodia ended by itself but had to cut its cycle short); after a forced or incomplete stop the page says why.
- Off means off: no part of the dashboard starts Exodia by itself, not even after a dashboard restart; only **Accendi** and Restart do. A start or restart requested while it is stopping is refused. **Pausa** is different: Exodia stays on and starts no new cycle.
- Spegni, Restart and kill-all ask for confirmation when a cycle is running, when the mode is real and when Exodia does not answer. Kill-all switches Exodia off before the MCP servers, which it needs to finish.
- With `start-dashboard.ps1` on Windows, closing the dashboard window or pressing Ctrl+C ends the services started by it at once (kill-on-close Job Object), without an orderly shutdown: switch Exodia off, or use kill-all, first.
- Alerts: failed cycle, AI runtime error, pull request that needs a person, exhausted budget, degraded memory.

For the SQL target workflow, see [docs/sql-connections.md](docs/sql-connections.md). Validation notes for Max Result Bytes and multi-target handling are in [docs/ANY_BYTES_MULTI_TARGET_VALIDATION.md](docs/ANY_BYTES_MULTI_TARGET_VALIDATION.md).

## Security

The dashboard is meant for local operator workflows. It is not a cloud secret-management platform.

- Services consume `vault://` references instead of hardcoded secrets where possible
- The UI works with secret-aware runtime options and does not round-trip cleartext values
- Secret values are not returned in cleartext once stored through dashboard flows
- Service-specific admin actions go through explicit backend endpoints, not raw shell access
- The admin keys of `llm-memory`, Jenkins MCP and Exodia (`EXODIA_ADMIN_TOKEN`) are generated by each dashboard process and passed to the service at start: they are not options, not stored and not returned by the API. A service started by hand or by a previous dashboard process rejects the new key until it is restarted from the dashboard
- The backend does not implement user authentication, so bind it to `127.0.0.1` (the default)

### Request protection

- **Trusted hosts**: every request must carry a `Host` header listed in `MCP_DASHBOARD_ALLOWED_HOSTS` (loopback names by default). Requests for other host names get `400`, which also blocks DNS rebinding.
- **Origin check**: state-changing requests that send an `Origin` (or, without it, a `Referer`) must come from the dashboard itself (same scheme, host and port). Anything else, including `Origin: null`, gets `403`.
- **CSRF marker**: state-changing requests must send `X-Requested-With: mcp-dashboard`. A plain HTML form on another site cannot set it.
- **Session token**: the backend generates a random token at start-up and requires it as `X-Dashboard-Token` on every state-changing request, including `kill-all` and vault deletions. The bundled frontend reads it from `GET /api/session`; local scripts can read `runtime/dashboard_session.token`, written with mode `0600` and removed on shutdown. The token changes on every restart.

- **Response headers**: every response carries a strict `Content-Security-Policy` (`script-src 'self'`, no inline code, nothing from other origins), `frame-ancestors 'none'` and `X-Frame-Options: DENY`, so another site cannot frame the dashboard and trick clicks on start/stop or kill-all. The frontend must keep working without inline scripts, styles or event handlers; `tests/test_security.py` checks that.

If you expose the dashboard on a LAN by extending `MCP_DASHBOARD_ALLOWED_HOSTS`, anyone who can reach the port can still obtain the token and control the services. Put an authenticating reverse proxy in front of it in that case.

### Vault

- The vault holds credentials (connection strings, API keys, gateway keys). It is not where pseudonymized data lives: the mapping between placeholders and personal data belongs to the [Masach](https://github.com/ragePolpette/masach) gateway, which has its own encrypted store and must stay available while the dashboard vault is locked. The two meet through Masach's master key: run Masach as a managed service and bind its `MASACH_KEY` option to a vault reference (see the `masach` entry in `services.example.json`), so the key never sits on disk in clear. The same goes for the `MASACH_TOKEN` of the services that call it.
- Vault references use letters, digits, `_` and `-`, with single dots as separators (for example `vault://db.dev.main`). Slashes, colons and `..` are rejected for new references; references created earlier with slashes or colons keep working as long as they resolve inside the vault store.
- The vault locks itself after `vault_auto_lock_minutes` without vault activity (unlock, save, delete). Resolving secrets for services does not count as activity. Set it to `0` to disable auto-lock.
- While the vault is locked, `GET /api/vault` lists reference names only, without timestamps or usage. Deleting a secret requires an unlocked vault.

See [SECURITY.md](SECURITY.md) for the threat model and how to report vulnerabilities.

## Development

```bash
pip install -r requirements-dev.txt
ruff check .
python -m pytest -q
npm test            # same as: node --test tests/*.cjs
```

The Node tests need Node 22 and no npm dependencies. Ruff and pytest are configured in `pyproject.toml`. See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

## Project status

Usable as a local operations dashboard for MCP services, oriented toward workstation and small-team environments rather than public cloud deployment.

## Related projects

- `llm-memory`
- `llm-bitbucket-mcp`
- `llm-sql-db-mcp`
- [Exodia](https://github.com/ragePolpette/exodia)

## License

MIT. See [LICENSE](LICENSE).
