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
  needs_human: ["serve una persona", "warn"],
  pr_opened: ["PR aperta", "info"],
  in_review: ["in revisione", "info"],
  waiting_review: ["in revisione", "info"],
  merged: ["PR integrata", "ok"],
  declined: ["PR rifiutata", "error"],
  running: ["in corso", "info"],
  completed: ["completato", "ok"],
  failed: ["fallito", "error"]
};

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
      loaded: false, stopped: false, busy: false, request: 0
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
  const seconds = (Date.parse(endedAt) - Date.parse(startedAt)) / 1000;
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "n/d";
  }
  if (seconds < 60) {
    return `${Math.round(seconds)} s`;
  }
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} min ${Math.round(seconds % 60)} s` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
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

// One line for the service card, from the public /health payload.
function exodiaCardLine(runtime) {
  const health = runtime?.running ? runtime.health_details : null;
  if (!health) {
    return null;
  }
  const line = document.createElement("div");
  line.className = "exodia-card-line";
  const mode = exodiaMode(health.dryRun);
  const state = exodiaLabel(EXODIA_STATES, health.state);
  line.append(
    exodiaChip(mode.label, mode.tone),
    exodiaChip(state ? state[0] : health.state || "stato n/d", state ? state[1] : "neutral")
  );
  return line;
}

async function loadExodiaAdmin(serviceId) {
  const state = getExodiaState(serviceId);
  const request = ++state.request;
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
    await apiJson(`/api/services/${encodeURIComponent(serviceId)}/exodia-admin/${action}`, { method: "POST" });
    const done = { pause: "Exodia in pausa: nessun nuovo ciclo parte.", resume: "Exodia ripreso.", cycle: "Ciclo di Exodia avviato." };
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
      status.state === "paused" ? "riprendi per ripianificare" : ""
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

function exodiaEmptyText(state, error, emptyText) {
  if (!state.loaded) {
    return "Caricamento…";
  }
  if (state.stopped) {
    return "Avvia Exodia per vedere i dati.";
  }
  return error ? `Dati non disponibili: ${error}` : emptyText;
}

function renderExodiaForAdvanced(serviceId) {
  if (!supportsExodiaAdmin(serviceId)) {
    return;
  }
  const state = getExodiaState(serviceId);
  const signature = JSON.stringify([serviceId, { ...state, request: 0 }]);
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
  if (!state.loaded) {
    summary.textContent = "Caricamento…";
  } else if (state.stopped) {
    summary.textContent = "Exodia è fermo: avvialo con Start nella sua scheda, dopo aver controllato il file di configurazione in Opzioni.";
  } else if (!status) {
    summary.textContent = `Stato non disponibile. ${state.error}`;
  } else {
    const known = exodiaLabel(EXODIA_STATES, status.state);
    const runtime = [status.runtime?.provider, status.runtime?.model].filter(Boolean).join(" · ") || "n/d";
    const details = document.createElement("span");
    details.textContent = [
      `runtime ${runtime}`,
      status.trustLevel ? `livello di fiducia ${status.trustLevel}` : "",
      `attivo dal ${formatTimestamp(status.startedAt)}`
    ].filter(Boolean).join(" | ");
    summary.append(exodiaChip(known ? known[0] : status.state || "stato n/d", known ? known[1] : "neutral"), details);
  }
  summary.classList.toggle("exodia-summary-error", Boolean(state.error));

  const can = name => !state.busy && Boolean(status) && name.includes(status.state);
  exodiaElement("exodiaPauseBtn").disabled = !can(["idle", "running"]);
  exodiaElement("exodiaResumeBtn").disabled = !can(["paused"]);
  exodiaElement("exodiaCycleBtn").disabled = !can(["idle"]);

  const tiles = exodiaElement("exodiaTiles");
  tiles.replaceChildren(...(status ? exodiaTiles(status) : []));

  renderExodiaTable(exodiaElement("exodiaItemsBody"), 7, state.items, exodiaItemRow,
    exodiaEmptyText(state, state.itemsError, "Nessun ticket lavorato: compariranno qui dopo il primo ciclo."));
  renderExodiaTable(exodiaElement("exodiaRunsBody"), 6, state.runs, exodiaRunRow,
    exodiaEmptyText(state, state.runsError, "Nessun ciclo eseguito."));
}

// Stop and Restart end the process: say so when a cycle is in progress.
function confirmExodiaInterruption(serviceId, action) {
  if ((action !== "stop" && action !== "restart") || !supportsExodiaAdmin(serviceId)) {
    return true;
  }
  if (getRuntimeStatus(serviceId).health_details?.state !== "running") {
    return true;
  }
  return window.confirm("Exodia sta eseguendo un ciclo e verrebbe interrotto. Per fermarlo senza perdere lavoro usa Pausa e attendi la fine del ciclo. Continuare comunque?");
}

function bindExodiaPanel() {
  const actions = { exodiaPauseBtn: "pause", exodiaResumeBtn: "resume", exodiaCycleBtn: "cycle" };
  for (const [id, action] of Object.entries(actions)) {
    exodiaElement(id).addEventListener("click", () => runExodiaAction(advancedServiceId, action));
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
