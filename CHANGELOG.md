# Changelog

## Unreleased

### Tests

- CI runs the Python and frontend tests on Windows too.

### Added

- Exodia as a managed service (`exodia`, port 8786, `node src/cli.js serve --config <file>`), with its configuration file as the main option. The Atlassian email and API token are optional; the token comes from a `vault://` reference and is passed only to the Exodia process. Its admin key is generated per dashboard process and passed as `EXODIA_ADMIN_TOKEN` after the user options, like the LLM Memory and Jenkins ones; it is sent only to loopback, without environment proxies or redirects.
- Exodia panel: mode (dry-run or real), state, pull request queue, approvals waiting, spend, memory use, tickets with pull request links (http and https only) and last cycles; **Pausa**, **Riprendi**, **Esegui ciclo** (with confirmation outside dry-run). The service card shows mode and state. API: `GET /api/services/{id}/exodia-admin/{status,items,runs}`, `POST /api/services/{id}/exodia-admin/{pause,resume,cycle}`.
- Exodia can be switched off from the dashboard without leaving work behind: **Spegni Exodia** / **Accendi** in the panel and on the card, with the states "in arresto" and "spenta" and a confirmation when a cycle is running or the mode is real. Stop, Restart, kill-all and hiding the service first call `POST /admin/shutdown` and wait for the process to end (30 s); the kill is the fallback, at once when the key is rejected or the port does not answer. The result has `graceful` and `graceful_reason` (`incomplete` when Exodia ended with an exit code other than 0, because the running cycle did not end within its own limit), the status has `stopping`. Starts are refused while it stops, kill-all stops Exodia before the MCP servers, and a pid file that points to another program is ignored instead of killing that program.
- `exodia_event` log parser and alerts for failed cycles, AI runtime errors, pull requests that need a person, exhausted budget, degraded memory and tickets put off because a server is not available.
- `services.json`: `${NAME}` arguments in `start_command` take the value of a service environment variable; `shutdown_timeout_sec` (default 5) sets how long Stop waits.

### Fixed

- Stop waits for the process to end, not only for its port to close, and keeps the pid file until then. On Linux and macOS a service that has not ended after `shutdown_timeout_sec` (for example a server that waits for its open connections) gets SIGKILL together with its children, so Stop ends it and Restart starts the new one; on Windows `taskkill /F` already did this. Restart fails with `still_running` only when the old process cannot be ended; before, it could report the old process as restarted.
- A pid file whose number now belongs to another program is ignored for every service: Stop no longer kills that program and the service is not shown as running.
- On Windows the check that a service process is alive no longer uses `os.kill(pid, 0)`, which is a Ctrl+C event there.
- Exodia panel: **Pausa** during a cycle shows "In pausa dopo questo ciclo" and can be undone with **Riprendi** before the cycle ends (needs an Exodia that reports `paused` in `/health` and `/admin/status`; with an older one **Riprendi** stays available during the cycle). The confirmation of **Spegni**, Restart and kill-all asks Exodia for its state at that moment instead of using the last refresh, and says when the ticket in progress is taken up again: at the next start, after **Riprendi** if Exodia is paused, or with the first planned cycle after a forced end.
- Exodia errors are in Italian: a refused action no longer shows the English message of Exodia.
- Exodia durations no longer read "1 min 60 s".
- Cards showed every service as stopped for the first refresh interval after a page load.
- Log table: long event names no longer run over the channel column.

### Removed

- LLM Context, deprecated: its service entry, log rules, the `rag` service kind, the retrieval counters and trend (`context_retrieved_today`, `context_retrieval_series`) and the Write/Ingest health label. Options saved for it in `runtime/service_options.json` are ignored; a `vault://` secret created for its DSN stays in the vault until you delete it.

### Security

- Every response carries a strict Content-Security-Policy (`script-src 'self'`, no inline code, no other origins), `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and same-origin COOP/CORP. Before, another site could frame the dashboard: inside the frame the page is same-origin, so a tricked click on start/stop or kill-all passed every request check.
- `services.example.json` has a `masach` entry (pseudonymization gateway): its master key is a secret option meant to be bound to a vault reference and passed as `MASACH_KEY`, so the key never sits on disk in clear.

### Changed

- LLM Memory follows llm-memory v2 (seven tools: note, save, supersede, recall, get, list, projects). Options: `FIREWORKS_API_KEY` (vault secret, optional: without it recall is full-text), embedding on/off, base URL, model, dimension, note lifetime. The admin view shows a summary (projects, active and closed memories, notes, embedding provider and key, active embedding version), the projects and the audit trail with a project filter; the v1 candidate queue and distillation workflow are removed, with their API routes.
- LLM Memory admin key: the dashboard generates it (once per dashboard process, never persisted or returned by the API) and passes it to the service at every start as `LLM_MEMORY_ADMIN_TOKEN`, added after the user options so configuration cannot override it, exactly like the Jenkins MCP admin key. The admin views send it as bearer token on `/admin/*`. MCP clients need no token: the `LLM_MEMORY_API_TOKEN` option, the vault token generation and its buttons (**Genera nel vault**, **Rigenera token**, **Copia per i client**) and the routes `POST /api/services/{id}/memory-admin/client-token` and `.../client-token/reveal` are removed. A service started by a previous dashboard process holds an old key and answers 401: the view says to restart it from the dashboard. Requires an llm-memory with `LLM_MEMORY_ADMIN_TOKEN` (with an older one the admin views answer 403 while MCP keeps working). If `LLM_MEMORY_API_TOKEN` is set in the environment the dashboard runs in, the service inherits it and MCP clients must send it: unset it to run without a client token.
- The embedding provider, model and dimension of LLM Memory are fixed in the service environment (Fireworks `qwen3-embedding-8b`, 1024) and shown, no longer editable options; only on/off and the note lifetime remain.
- Errors of Start/Stop/Restart and of option saves appear on the page as notices, with the action that fixes them (Sblocca vault, Apri opzioni); before, they were written in the settings modal and seen only by opening it. Starting a service whose secrets are in a locked vault now says so; missing required options are named in Italian with where to set them.
- Vault status in the top bar (locked, unlocked with minutes to auto-lock, to initialize); it is refreshed without resetting the auto-lock timer and opens the vault.
- Secret options: the vault is the default source; **Nuovo segreto nel vault** saves a secret and selects it from the option row, without going through the settings.
- Cards: one Start/Stop button, Restart, Dettagli, Pulisci log (per-card refresh removed: the page refreshes itself); no "status_not_loaded" error on stopped services; the last event shows time, level when not INFO, event and message, never a raw JSON line.
- Option groups: each option appears in one group only (an option matching two groups, such as `memory_embedding_model` through `mode`, was shown twice), with wording no longer tied to the SQL service.
- New `llm_memory_event` log parser: one `memory.tool` event per call becomes `memory.saved`, `memory.retrieved`, `memory.projects`, `memory.secret_rejected` or `memory.tool_error` (metrics and activity rows, without content); provider warnings become `memory.embedding_unavailable`. Alerts for rejected secrets, tool errors and unavailable embeddings replace the v1 compliance alerts.

### Added

- DB Targets > **Classifica schema**: runs the SQL MCP schema classifier (`anon-catalog classify`) for the selected target with the SQL service environment (connection from the vault, catalog path), one run at a time, with progress, a "Valuta modello" mode that measures precision against existing verdicts, and a proposals table to accept (as proposed, as safe, as sensitive with a kind) or reject. Proposals change nothing until accepted; accepted ones become human verdicts in the anonymization catalog. API: `POST /api/sql-classifier/run`, `GET /api/sql-classifier/status`, `GET /api/sql-classifier/proposals`, `POST /api/sql-classifier/accept`, `POST /api/sql-classifier/reject`. Column keys from the browser are validated and passed after `--`, so they cannot become CLI options.
- LLM SQL DB MCP option `ANON_CLASSIFIER_MODEL` (local model used only by the classifier).

### Changed

- SQL targets with anonymization mode `deterministic` no longer need a provider or model: the registry stores provider `none` and an empty model, and the target editor disables both fields with a hint. `hybrid` and `llm-strict` still require them. Closes #74.

### Added

- LLM Jenkins MCP > Destinazioni: registry of deploy destinations by exact name with an `allow`, `confirm` or `deny` policy, plus a default policy for unlisted destinations (`confirm` or `deny`, never `allow`). Stored in `runtime/jenkins_demo_policies.json` and passed to the service as `JENKINS_DEMO_POLICIES`.
- "Aggiorna da Jenkins" reads the job's `DESTINAZIONE` choices through the running MCP (`POST /api/jenkins-demos/discover`, read-only `/admin/destinations` on loopback) and lists the destinations still to classify. The dashboard has no Jenkins credentials; it authenticates to the MCP with a key generated per dashboard process (`JENKINS_MCP_ADMIN_KEY`), never persisted.
- "Applica" (`POST /api/jenkins-demos/runtime/apply`) restarts the Jenkins service only when its active registry (`/admin/policies`) differs from the saved one.
- Jenkins rule set and alerts for queued deploys, two-step confirmations (`confirm.requested/used/expired/invalid`), denied admin requests and configuration warnings.

### Security

- State-changing API requests (`POST`, `PUT`, `PATCH`, `DELETE`) now require the `X-Requested-With: mcp-dashboard` header and the per-process session token in `X-Dashboard-Token`. Requests whose `Origin` or `Referer` is not the dashboard itself are rejected with `403`. Scripts calling the API must add both headers; the token is available in `runtime/dashboard_session.token` (mode `0600`) and through `GET /api/session`.
- Requests with a `Host` header outside `localhost`, `127.0.0.1` and `::1` are rejected with `400`. Set `MCP_DASHBOARD_ALLOWED_HOSTS` to a comma-separated list to allow other names.
- Vault references are restricted to letters, digits, `_`, `-` and single dots. Slashes, colons and `..` are rejected for new references, and ciphertext paths are verified to stay inside the vault store. Existing references that already contain slashes or colons remain usable.
- Deleting a vault secret now requires an unlocked vault. The API answers `423` while it is locked.
- The vault locks itself after 30 minutes without vault activity. Configure it with the `vault_auto_lock_minutes` preference; `0` disables it.
- While the vault is locked, `GET /api/vault` returns reference names only, without timestamps, and an empty `ref_usage`.
- API error details, alert names and messages, vault references and service names are HTML-escaped in the UI.

### Fixed

- Vault usage for DB targets is shown as `DB target <id>` instead of `undefined.undefined`.
- Vault metadata, ciphertexts and the dashboard state files (`db_targets.json`, `bitbucket_repositories.json`, `service_options.json`, `dashboard_settings.json`) are written atomically. Concurrent vault updates no longer lose entries.
- Log pruning rewrites files in place line by line instead of loading them into memory, and clearing logs truncates them in place, so services that keep their log files open keep writing to them.
- Log text filters match field values instead of serialized JSON, so searching a key name no longer matches every entry and non-ASCII text is found.
- `Kill 'em All` now asks uvicorn for a graceful shutdown and only forces the exit after 10 seconds.
- Creating the per-service process lock is now thread-safe.

### Changed

- The `json` log parser also reads the .NET JSON console formatter keys (`Timestamp`, `LogLevel`, `Category`, `Message`), so .NET services get their own level and timestamp instead of the ingestion time.
- `JENKINS_ALLOWED_DEMOS` is no longer a Jenkins MCP option: destinations are managed in the registry.
- Service status is refreshed by a background poller (every 3 seconds, `MCP_DASHBOARD_STATUS_POLL_SECONDS`) and served from a cache. Start, stop and restart invalidate it.
- Live log streaming reads files in a worker thread and only emits complete lines.
- Added `pyproject.toml` with ruff and pytest configuration, `requirements-dev.txt`, and a `package.json` with `npm test`. CI now runs `ruff check`.
