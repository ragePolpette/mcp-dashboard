// --- Exodia admin panel -------------------------------------------------------------------------
// Reads Exodia through the dashboard backend (/api/services/{id}/exodia-admin/*), never directly:
// the browser does not see the admin key. Everything that comes from Exodia is written with
// textContent; the only links are the http(s) pull request URLs.

const exodiaByService = new Map();
let exodiaRendered = "";

const EXODIA_STATES = {
  idle: ["In attesa", "info"],
  running: ["Ciclo in corso", "ok"],
  paused: ["In pausa", "warn"],
  stopping: ["In arresto", "warn"]
};

const EXODIA_STATUS = {
  triaged: ["analizzato", "info"],
  triage_skipped: ["saltato", "neutral"],
  proposal_ready: ["proposta pronta", "info"],
  not_feasible: ["non fattibile", "neutral"],
  rejected: ["scartato", "neutral"],
  awaiting_input: ["attende risposta", "warn"],
  awaiting_response: ["attende risposta", "warn"],
  approved: ["approvato", "ok"],
  resolved: ["risolto", "ok"],
  blocked: ["bloccato", "warn"],
  deferred_budget: ["rimandato (budget)", "warn"],
  deferred_unavailable: ["rimandato (server non disponibile)", "warn"],
  needs_human: ["serve una persona", "warn"],
  pr_opened: ["PR aperta", "info"],
  in_review: ["in revisione", "info"],
  waiting_review: ["in revisione", "info"],
  merged: ["PR integrata", "ok"],
  declined: ["PR rifiutata", "error"],
  running: ["in corso", "info"],
  interrupted: ["interrotto", "warn"],
  completed: ["completato", "ok"],
  failed: ["fallito", "error"]
};

// The process, seen from the dashboard. EXODIA_STATES is what a running Exodia says about itself.
const EXODIA_POWER = {
  off: ["Spenta", "neutral"],
  starting: ["In accensione", "info"],
  stopping: ["In arresto", "warn"],
  restarting: ["In riavvio", "warn"]
};

const EXODIA_FORCED_REASONS = {
  key_rejected: "è stata avviata prima dell'ultimo riavvio della dashboard e non ne accetta la chiave",
  unreachable: "non rispondeva",
  refused: "non ha accettato la richiesta di spegnimento",
  timeout: "non si è chiusa entro il tempo previsto"
};

// How long a confirmation waits for a fresh answer from Exodia before it is shown.
const EXODIA_ASK_TIMEOUT_MS = 2000;

const EXODIA_PHASES = {
  triage: "triage",
  analysis: "analisi",
  audit: "verifica del piano",
  execution: "esecuzione",
  implementation: "implementazione",
  implementation_verification: "verifica del codice",
  follow_up: "revisione PR",
  followup: "revisione PR"
};

const exodiaMoney = new Intl.NumberFormat("it-IT", { style: "currency", currency: "USD" });

function exodiaElement(id) {
  return document.getElementById(id);
}

function getExodiaState(serviceId) {
  if (!exodiaByService.has(serviceId)) {
    exodiaByService.set(serviceId, {
      status: null, items: [], runs: [], error: "", itemsError: "", runsError: "",
      loaded: false, stopped: false, busy: false, asking: false, request: 0
    });
  }
  return exodiaByService.get(serviceId);
}

function exodiaLabel(map, value) {
  const key = String(value ?? "");
  return Object.hasOwn(map, key) ? map[key] : null;
}

function exodiaNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "n/d";
}

function exodiaCost(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "n/d";
  }
  return value > 0 && value < 0.01 ? `< ${exodiaMoney.format(0.01)}` : exodiaMoney.format(value);
}

function exodiaDuration(startedAt, endedAt) {
  const milliseconds = Date.parse(endedAt) - Date.parse(startedAt);
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    return "n/d";
  }
  const seconds = Math.round(milliseconds / 1000); // rounded first: 119.6 s are 2 min, not "1 min 60 s"
  if (seconds < 60) {
    return `${seconds} s`;
  }
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} min ${seconds % 60} s` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function exodiaSafeUrl(value) {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function exodiaMode(dryRun) {
  if (dryRun === true) {
    return { tone: "dry", label: "Dry-run", hint: "pianifica soltanto: nessuna scrittura su codice, pull request o Jira" };
  }
  if (dryRun === false) {
    return { tone: "real", label: "Reale", hint: "scrive davvero: branch, commit, pull request e commenti" };
  }
  return { tone: "unknown", label: "Modalità n/d", hint: "" };
}

function exodiaChip(text, tone = "neutral") {
  const chip = document.createElement("span");
  chip.className = `exodia-chip exodia-chip-${tone}`;
  chip.textContent = text;
  return chip;
}

function exodiaStatusChip(value) {
  const known = exodiaLabel(EXODIA_STATUS, value);
  return known ? exodiaChip(known[0], known[1]) : exodiaChip(value || "n/d");
}

// `source` is /health or /admin/status. A running cycle hides the pause in `state`; `paused` does not.
function exodiaPaused(source) {
  return source?.paused === true || source?.state === "paused";
}

function exodiaStateChips(source) {
  const known = exodiaLabel(EXODIA_STATES, source.state);
  return [
    exodiaChip(known ? known[0] : source.state || "stato n/d", known ? known[1] : "neutral"),
    source.state === "running" && exodiaPaused(source) ? exodiaChip("In pausa dopo questo ciclo", "warn") : null
  ].filter(Boolean);
}

// "on", or a key of EXODIA_POWER.
function exodiaPower(serviceId) {
  const runtime = getRuntimeStatus(serviceId);
  const state = effectiveRuntimeState(runtime, getServiceState(serviceId));
  if (state in EXODIA_POWER) {
    return state;
  }
  if (!runtime.running) {
    return "off";
  }
  return runtime.health_details?.state === "stopping" ? "stopping" : "on";
}

// One line for the service card, from the public /health payload.
function exodiaCardLine(serviceId) {
  const runtime = getRuntimeStatus(serviceId);
  const power = exodiaPower(serviceId);
  if (power !== "on" && runtime.control_available) {
    const line = document.createElement("div");
    line.className = "exodia-card-line";
    line.append(exodiaChip(...EXODIA_POWER[power]));
    return line;
  }
  const health = runtime.running ? runtime.health_details : null;
  if (!health) {
    return null;
  }
  const line = document.createElement("div");
  line.className = "exodia-card-line";
  const mode = exodiaMode(health.dryRun);
  line.append(exodiaChip(mode.label, mode.tone), ...exodiaStateChips(health));
  return line;
}

async function loadExodiaAdmin(serviceId) {
  const state = getExodiaState(serviceId);
  const request = ++state.request;
  const power = exodiaPower(serviceId);
  if (power === "stopping" || power === "restarting") {
    return; // the port is about to close: keep the last data instead of showing errors
  }
  if (!getRuntimeStatus(serviceId).running) {
    Object.assign(state, {
      status: null, items: [], runs: [], error: "", itemsError: "", runsError: "", loaded: true, stopped: true
    });
    return;
  }
  const base = `/api/services/${encodeURIComponent(serviceId)}/exodia-admin`;
  const [status, items, runs] = await Promise.allSettled([
    apiJson(`${base}/status`),
    apiJson(`${base}/items`),
    apiJson(`${base}/runs?limit=20`)
  ]);
  if (request !== state.request) {
    return; // a newer request (or an action) owns the state
  }
  const failure = result => (result.status === "rejected" ? result.reason.message : "");
  Object.assign(state, {
    loaded: true,
    stopped: false,
    status: status.value || null,
    error: failure(status),
    items: items.value?.items || [],
    itemsError: failure(items),
    runs: runs.value?.runs || [],
    runsError: failure(runs)
  });
}

async function refreshExodiaPanel(serviceId) {
  await loadExodiaAdmin(serviceId);
  if (advancedServiceId === serviceId) {
    renderExodiaForAdvanced(serviceId);
  }
}

function setExodiaFlash(message) {
  const flash = exodiaElement("exodiaFlash");
  flash.className = message ? "settings-flash settings-flash-error" : "settings-flash hidden";
  flash.textContent = message;
}

async function runExodiaAction(serviceId, action) {
  const state = getExodiaState(serviceId);
  if (state.busy) {
    return;
  }
  if (
    action === "cycle" &&
    state.status?.dryRun !== true &&
    !window.confirm("Exodia lavora in modalità reale: il ciclo può creare branch, commit, pull request e commenti. Eseguirlo adesso?")
  ) {
    return;
  }
  state.busy = true;
  setExodiaFlash("");
  renderExodiaForAdvanced(serviceId);
  try {
    const answer = await apiJson(`/api/services/${encodeURIComponent(serviceId)}/exodia-admin/${action}`, { method: "POST" });
    const paused = answer?.state === "running"
      ? "Pausa registrata: il ciclo in corso finisce, poi non ne parte un altro."
      : "Exodia in pausa: nessun nuovo ciclo parte.";
    const done = { pause: paused, resume: "Exodia ripresa.", cycle: "Ciclo di Exodia avviato." };
    showNotice(done[action], { kind: "success", timeoutMs: 4000 });
  } catch (error) {
    if (advancedServiceId === serviceId) {
      setExodiaFlash(error.message);
    }
  } finally {
    state.busy = false;
    await refreshServiceStatus(serviceId);
    await refreshExodiaPanel(serviceId);
    renderCards();
  }
}

function exodiaTile(label, value, detail = "", tone = "") {
  const tile = document.createElement("div");
  tile.className = `exodia-tile${tone ? ` exodia-tile-${tone}` : ""}`;
  for (const [name, text] of [["label", label], ["value", value], ["detail", detail]]) {
    if (!text) {
      continue;
    }
    const part = document.createElement("div");
    part.className = `exodia-tile-${name}`;
    part.textContent = text;
    tile.appendChild(part);
  }
  return tile;
}

function exodiaTiles(status) {
  const queue = status.queue || {};
  const budget = status.budget || {};
  const memory = status.memory || {};
  const counters = status.counters || {};
  const last = status.lastCycle || null;
  const pending = status.approvals?.pending;
  const limit = Number(budget.maxUsdPerRun) > 0 ? `limite per ciclo ${exodiaCost(budget.maxUsdPerRun)}` : "nessun limite per ciclo";
  const lastState = last ? exodiaLabel(EXODIA_STATUS, last.status)?.[0] || String(last.status || "n/d") : "";
  const lastWork = last && Number.isFinite(last.followUps) && Number.isFinite(last.intake)
    ? `PR riprese ${last.followUps} · ticket nuovi ${last.intake}`
    : "";
  const memoryFailures = Number(memory.failures) || 0;

  return [
    exodiaTile(
      "PR aperte in coda",
      exodiaNumber(queue.openPullRequests),
      `da lavorare ${exodiaNumber(queue.actionable)} · in attesa di revisione ${exodiaNumber(queue.waitingReview)}`
    ),
    exodiaTile(
      "Serve una persona",
      exodiaNumber(queue.needsHuman),
      Number(queue.needsHuman) > 0 ? "PR oltre i giri di revisione consentiti" : "nessuna PR ferma",
      Number(queue.needsHuman) > 0 ? "warn" : ""
    ),
    exodiaTile(
      "Approvazioni in attesa",
      exodiaNumber(pending),
      Number(pending) > 0 ? "rispondi sul ticket per sbloccarle" : "nessuna domanda aperta",
      Number(pending) > 0 ? "warn" : ""
    ),
    exodiaTile("Spesa di oggi", exodiaCost(budget.spentTodayUsd), `totale ${exodiaCost(budget.spentTotalUsd)} · ${limit}`),
    exodiaTile(
      "Ricordi usati (LLM Memory)",
      exodiaNumber(memory.itemsUsed),
      [
        memory.degraded ? "memoria degradata" : "",
        `ricerche ${exodiaNumber(memory.recalls)}`,
        `note ${exodiaNumber(memory.notes)}`,
        `lezioni salvate ${exodiaNumber(memory.saves)}`,
        memoryFailures ? `errori ${memoryFailures}` : ""
      ].filter(Boolean).join(" · "),
      memory.degraded || memoryFailures ? "warn" : ""
    ),
    exodiaTile(
      "PR integrate",
      exodiaNumber(counters.merged),
      `ticket analizzati ${exodiaNumber(counters.ticketsTriaged)} · PR create ${exodiaNumber(counters.pullRequestsOpened)} · ` +
        `rifiutate ${exodiaNumber(counters.declined)} · bloccati ${exodiaNumber(counters.blocked)} · falliti ${exodiaNumber(counters.failed)}`
    ),
    exodiaTile(
      "Ultimo ciclo",
      last ? formatTimestamp(last.startedAt) : "nessuno",
      last ? [lastState, last.endedAt ? exodiaDuration(last.startedAt, last.endedAt) : "", lastWork, last.error].filter(Boolean).join(" · ") : "",
      last?.error || last?.status === "failed" ? "error" : ""
    ),
    exodiaTile(
      "Prossimo ciclo",
      status.nextCycleAt ? formatTimestamp(status.nextCycleAt) : "non pianificato",
      exodiaPaused(status) ? "riprendi per ripianificare" : ""
    )
  ];
}

function exodiaCell(label, ...content) {
  const td = document.createElement("td");
  td.dataset.label = label;
  const body = document.createElement("div");
  body.className = "exodia-cell";
  for (const part of content.flat().filter(Boolean)) {
    if (typeof part === "string") {
      const text = document.createElement("div");
      text.textContent = part;
      body.appendChild(text);
    } else {
      body.appendChild(part);
    }
  }
  td.appendChild(body);
  return td;
}

function exodiaNote(text, className = "exodia-note") {
  if (!text) {
    return null;
  }
  const note = document.createElement("div");
  note.className = className;
  note.textContent = String(text);
  return note;
}

function exodiaPullRequestLink(value) {
  const href = exodiaSafeUrl(value);
  if (!href) {
    return null;
  }
  const number = /\/(?:pull-requests|pull|pullrequests?|merge_requests)\/(\d+)/i.exec(new URL(href).pathname)?.[1];
  const link = document.createElement("a");
  link.className = "exodia-link";
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.title = href;
  link.textContent = number ? `PR #${number}` : "Apri la PR";
  return link;
}

function exodiaItemRow(item) {
  const tr = document.createElement("tr");
  const phase = exodiaLabel(EXODIA_PHASES, item.phase) || item.phase;
  tr.append(
    exodiaCell("Ticket", exodiaNote(item.ticketKey || "n/d", "exodia-key"), exodiaNote(item.summary)),
    exodiaCell("Repository", String(item.repoTarget || "n/d")),
    exodiaCell("Stato", exodiaStatusChip(item.status), exodiaNote(phase ? `fase: ${phase}` : ""), exodiaNote(item.reason)),
    exodiaCell(
      "Pull request",
      exodiaPullRequestLink(item.pullRequestUrl) || (item.branchName ? "" : "nessuna"),
      exodiaNote(item.branchName, "exodia-note exodia-branch"),
      exodiaNote(item.rounds ? `${item.rounds} ${item.rounds === 1 ? "giro" : "giri"} di revisione` : "")
    ),
    exodiaCell("Costo", exodiaCost(item.costUsd)),
    exodiaCell("Ricordi", exodiaNumber(item.memoryItems)),
    exodiaCell("Aggiornato", formatTimestamp(item.updatedAt))
  );
  return tr;
}

function exodiaRunRow(run) {
  const tr = document.createElement("tr");
  tr.append(
    exodiaCell("Inizio", formatTimestamp(run.startedAt)),
    exodiaCell("Durata", run.endedAt ? exodiaDuration(run.startedAt, run.endedAt) : "in corso"),
    exodiaCell("Esito", exodiaStatusChip(run.status), exodiaNote(run.error, "exodia-note exodia-error")),
    exodiaCell("Ticket", exodiaNumber(run.ticketCount)),
    exodiaCell("PR aperte", exodiaNumber(run.pullRequestsOpened)),
    exodiaCell("Costo", exodiaCost(run.costUsd))
  );
  return tr;
}

function renderExodiaTable(tbody, columns, rows, buildRow, emptyText) {
  tbody.replaceChildren();
  if (!rows.length) {
    appendEmptyTableRow(tbody, columns, emptyText);
    return;
  }
  tbody.append(...rows.map(buildRow));
}

function exodiaEmptyText(state, power, error, emptyText) {
  if (power === "stopping" || power === "restarting") {
    return "Exodia si sta spegnendo.";
  }
  if (!state.loaded) {
    return "Caricamento…";
  }
  if (state.stopped) {
    return "Accendi Exodia per vedere i dati.";
  }
  return error ? `Dati non disponibili: ${error}` : emptyText;
}

function renderExodiaForAdvanced(serviceId) {
  if (!supportsExodiaAdmin(serviceId)) {
    return;
  }
  const state = getExodiaState(serviceId);
  const power = exodiaPower(serviceId);
  const controllable = Boolean(getRuntimeStatus(serviceId).control_available);
  const signature = JSON.stringify([serviceId, power, controllable, { ...state, request: 0 }]);
  if (exodiaRendered === signature) {
    return; // nothing new: keep focus and scroll position where they are
  }
  exodiaRendered = signature;

  const status = state.status;
  const mode = exodiaMode(status?.dryRun);
  const banner = exodiaElement("exodiaMode");
  banner.className = `exodia-mode exodia-mode-${mode.tone}${status ? "" : " hidden"}`;
  banner.replaceChildren();
  if (status) {
    const title = document.createElement("strong");
    title.textContent = mode.label;
    const hint = document.createElement("span");
    hint.textContent = mode.hint;
    banner.append(title, hint);
  }

  const summary = exodiaElement("exodiaSummary");
  summary.replaceChildren();
  const withPower = text => {
    const details = document.createElement("span");
    details.textContent = text;
    summary.append(exodiaChip(...EXODIA_POWER[power]), details);
  };
  if (power === "stopping") {
    withPower("Exodia interrompe il lavoro in modo ordinato, libera i blocchi e si chiude. Può richiedere qualche decina di secondi.");
  } else if (power === "restarting") {
    withPower("Exodia si chiude in modo ordinato e poi riparte.");
  } else if (power === "starting") {
    withPower("Exodia si sta avviando.");
  } else if (!state.loaded) {
    summary.textContent = "Caricamento…";
  } else if (state.stopped) {
    withPower("Resta spenta finché non la riaccendi, anche se riavvii la dashboard. Prima di accenderla controlla il file di configurazione in Opzioni.");
  } else if (!status) {
    summary.textContent = `Stato non disponibile. ${state.error}`;
  } else {
    const runtime = [status.runtime?.provider, status.runtime?.model].filter(Boolean).join(" · ") || "n/d";
    const details = document.createElement("span");
    details.textContent = [
      `runtime ${runtime}`,
      status.trustLevel ? `livello di fiducia ${status.trustLevel}` : "",
      `attivo dal ${formatTimestamp(status.startedAt)}`
    ].filter(Boolean).join(" | ");
    summary.append(...exodiaStateChips(status), details);
  }
  summary.classList.toggle("exodia-summary-error", Boolean(state.error) && power === "on");

  const can = name => !state.busy && power === "on" && Boolean(status) && name.includes(status.state);
  const paused = exodiaPaused(status);
  // An Exodia without `paused` cannot tell during a cycle: resuming is harmless, so it stays possible.
  const maybePaused = paused || (status?.state === "running" && status.paused === undefined);
  exodiaElement("exodiaPauseBtn").disabled = paused || !can(["idle", "running"]);
  exodiaElement("exodiaResumeBtn").disabled = !maybePaused || !can(["paused", "running"]);
  exodiaElement("exodiaCycleBtn").disabled = !can(["idle"]);
  // Switching off does not depend on what Exodia answers: it must work when it does not answer at all.
  exodiaElement("exodiaStopBtn").disabled = !controllable || power !== "on";
  exodiaElement("exodiaStopBtn").textContent = power === "stopping" ? "In arresto…" : "Spegni Exodia";
  exodiaElement("exodiaStartBtn").disabled = !controllable || power !== "off";

  const tiles = exodiaElement("exodiaTiles");
  tiles.replaceChildren(...(status ? exodiaTiles(status) : []));

  renderExodiaTable(exodiaElement("exodiaItemsBody"), 7, state.items, exodiaItemRow,
    exodiaEmptyText(state, power, state.itemsError, "Nessun ticket lavorato: compariranno qui dopo il primo ciclo."));
  renderExodiaTable(exodiaElement("exodiaRunsBody"), 6, state.runs, exodiaRunRow,
    exodiaEmptyText(state, power, state.runsError, "Nessun ciclo eseguito."));
}

// A confirmation must not repeat the last refresh, which is seconds old (or older, with the panel closed).
async function askExodiaNow(serviceId) {
  await refreshServiceStatus(serviceId);
  if (exodiaPower(serviceId) !== "on") {
    return;
  }
  const state = getExodiaState(serviceId);
  const request = ++state.request; // answers still on their way are older than this one
  let answer = { status: null, error: "Exodia non risponde." };
  try {
    const status = await apiJson(`/api/services/${encodeURIComponent(serviceId)}/exodia-admin/status`, {
      signal: AbortSignal.timeout(EXODIA_ASK_TIMEOUT_MS)
    });
    answer = { status, error: "" };
  } catch (error) {
    if (error.name !== "TimeoutError") {
      answer.error = error.message;
    }
  }
  if (request === state.request) {
    Object.assign(state, answer, { stopped: false });
  }
}

// What switching Exodia off would touch, or "" when nothing is at stake (or it is already off).
function exodiaInterruptionRisk(serviceId) {
  const power = exodiaPower(serviceId);
  if (power === "off") {
    return "";
  }
  const admin = getExodiaState(serviceId);
  const known = (power === "on" && admin.status) || getRuntimeStatus(serviceId).health_details;
  const paused = exodiaPaused(known);
  const forced = Boolean(admin.error) && !admin.stopped;
  const risks = [];
  if (known?.state === "running") {
    let next = forced ? "" : " Il ticket in corso viene ripreso alla prossima accensione.";
    if (paused) {
      next = " Exodia resta in pausa anche dopo la riaccensione: il ticket in corso riparte quando premi Riprendi.";
    }
    risks.push(`Exodia sta eseguendo un ciclo: verrà interrotto.${next}`);
  }
  if (!known) {
    risks.push("Exodia non risponde: stato e modalità non sono noti.");
  } else if (known.dryRun !== true) {
    risks.push("Exodia lavora in modalità reale: un push o una pull request già iniziati vengono completati prima dello spegnimento.");
  }
  if (risks.length && forced) {
    // After a forced end Exodia waits for the interval on purpose: a crash must not repeat itself at once.
    risks.push("La dashboard non riesce a parlarle, quindi la chiusura sarà probabilmente forzata: il lavoro a metà viene ripulito alla prossima accensione" +
      (paused ? "." : " e il ticket riparte al più tardi con il primo ciclo pianificato."));
  }
  return risks.join("\n\n");
}

async function confirmExodiaInterruption(serviceId, action) {
  if ((action !== "stop" && action !== "restart") || !supportsExodiaAdmin(serviceId)) {
    return true;
  }
  const state = getExodiaState(serviceId);
  if (state.asking) {
    return false; // pressed twice: the first question is about to appear
  }
  state.asking = true;
  try {
    await askExodiaNow(serviceId);
  } finally {
    state.asking = false;
  }
  const risk = exodiaInterruptionRisk(serviceId);
  if (!risk) {
    return true;
  }
  const question = action === "stop"
    ? "Per lasciarla accesa senza nuovi cicli usa Pausa.\n\nSpegnere Exodia?"
    : "Riavviare Exodia?";
  return window.confirm(`${risk}\n\n${question}`);
}

async function exodiaKillAllWarning() {
  const ids = services.filter(service => supportsExodiaAdmin(service)).map(service => service.id);
  await Promise.all(ids.map(askExodiaNow));
  const text = ids.map(exodiaInterruptionRisk).filter(Boolean).join("\n\n");
  return text ? `\n\n${text}\n\n` : "";
}

function exodiaControlFailure(payload) {
  return payload?.result === "still_running"
    ? "Exodia è ancora accesa: nemmeno la chiusura forzata è riuscita. Controlla il processo e i log."
    : "";
}

function exodiaControlNotice(action, payload) {
  const done = { start: "Exodia accesa", stop: "Exodia spenta", restart: "Exodia riavviata" }[action];
  const stop = action === "restart" ? payload?.stop : payload;
  if (action === "start" || stop?.graceful !== false) {
    return { message: `${done}.`, options: { kind: "success", timeoutMs: 4000 } };
  }
  const how = stop.graceful_reason === "incomplete"
    ? "ha lasciato del lavoro incompiuto: il ciclo in corso non si è interrotto in tempo"
    : `con una chiusura forzata: ${exodiaLabel(EXODIA_FORCED_REASONS, stop.graceful_reason) || "non si è chiusa da sola"}`;
  return {
    message: `${done}, ma ${how}.\nSe c'era un ticket in corso, Exodia ripulisce il lavoro a metà quando si riaccende e lo riprende al più tardi con il primo ciclo pianificato.`,
    options: { kind: "warn" }
  };
}

function bindExodiaPanel() {
  const actions = { exodiaPauseBtn: "pause", exodiaResumeBtn: "resume", exodiaCycleBtn: "cycle" };
  for (const [id, action] of Object.entries(actions)) {
    exodiaElement(id).addEventListener("click", () => runExodiaAction(advancedServiceId, action));
  }
  for (const [id, action] of Object.entries({ exodiaStartBtn: "start", exodiaStopBtn: "stop" })) {
    exodiaElement(id).addEventListener("click", () => {
      setExodiaFlash("");
      controlAction(advancedServiceId, action);
    });
  }
  exodiaElement("exodiaReloadBtn").addEventListener("click", async () => {
    setExodiaFlash("");
    await refreshServiceStatus(advancedServiceId);
    await refreshExodiaPanel(advancedServiceId);
  });
  tabExodiaBtn.addEventListener("click", () => {
    setAdvancedTab("exodia");
    refreshExodiaPanel(advancedServiceId);
  });
}

bindExodiaPanel();
