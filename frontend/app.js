const widgetGrid = document.getElementById("widgetGrid");
const dashboardPidText = document.getElementById("dashboardPidText");
const servicesPill = document.getElementById("servicesPill");

const GROUP_TREND_COLORS = { database: "#ff4fd8", knowledge: "#b98cff", runtime: "#2be4ff" };
const KPI_LABELS = {
  "Req/min": "req/min",
  "Error": "errori",
  "Query": "query",
  "Avg rows": "righe medie",
  "Saved oggi": "salvate oggi",
  "Retrieved oggi": "recall oggi"
};

function kpiTilesHtml(summaryLine) {
  // "Req/min 24 | Error 0.1%" -> one tile per part: value big, label small
  return String(summaryLine || "")
    .split(" | ")
    .filter(Boolean)
    .map(part => {
      const cut = part.lastIndexOf(" ");
      const label = cut > 0 ? part.slice(0, cut) : part;
      const value = cut > 0 ? part.slice(cut + 1) : "";
      return `<div class="kpi-tile"><div class="kpi-value">${escapeHtml(value || label)}</div>` +
        `<div class="kpi-label">${escapeHtml(value ? (KPI_LABELS[label] || label.toLowerCase()) : "")}</div></div>`;
    })
    .join("");
}
const killAllBtn = document.getElementById("killAllBtn");
const refreshAllBtn = document.getElementById("refreshAllBtn");
const settingsFab = document.getElementById("settingsFab");
const settingsPanel = document.getElementById("settingsPanel");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const settingsFlash = document.getElementById("settingsFlash");
const globalNotices = document.getElementById("globalNotices");
const vaultPill = document.getElementById("vaultPill");
const settingsServicesTabBtn = document.getElementById("settingsServicesTabBtn");
const tabDbTargetsBtn = document.getElementById("tabDbTargetsBtn");
const tabRepositoriesBtn = document.getElementById("tabRepositoriesBtn");
const tabJenkinsDemosBtn = document.getElementById("tabJenkinsDemosBtn");
const settingsDashboardTabBtn = document.getElementById("settingsDashboardTabBtn");
const settingsVaultTabBtn = document.getElementById("settingsVaultTabBtn");
const settingsServicesView = document.getElementById("settingsServicesView");
const advancedDbTargetsView = document.getElementById("advancedDbTargetsView");
const advancedRepositoriesView = document.getElementById("advancedRepositoriesView");
const advancedJenkinsDemosView = document.getElementById("advancedJenkinsDemosView");
const jenkinsDemosSummary = document.getElementById("jenkinsDemosSummary");
const jenkinsDemosForm = document.getElementById("jenkinsDemosForm");
const jenkinsDemosFlash = document.getElementById("jenkinsDemosFlash");
const jenkinsDemosApplyBtn = document.getElementById("jenkinsDemosApplyBtn");
const jenkinsDemosDiscoverBtn = document.getElementById("jenkinsDemosDiscoverBtn");
const jenkinsDemosReloadBtn = document.getElementById("jenkinsDemosReloadBtn");
const settingsDashboardView = document.getElementById("settingsDashboardView");
const settingsVaultView = document.getElementById("settingsVaultView");
const settingsServicesList = document.getElementById("settingsServicesList");
const dbTargetsSummary = document.getElementById("dbTargetsSummary");
const dbTargetsList = document.getElementById("dbTargetsList");
const dbTargetEditorMeta = document.getElementById("dbTargetEditorMeta");
const dbTargetEditorForm = document.getElementById("dbTargetEditorForm");
const dbTargetsSyncBtn = document.getElementById("dbTargetsSyncBtn");
const dbTargetsReloadBtn = document.getElementById("dbTargetsReloadBtn");
const dbTargetNewBtn = document.getElementById("dbTargetNewBtn");
const repositoriesSummary = document.getElementById("repositoriesSummary");
const repositoriesList = document.getElementById("repositoriesList");
const repositoryEditorMeta = document.getElementById("repositoryEditorMeta");
const repositoryEditorForm = document.getElementById("repositoryEditorForm");
const repositoriesFlash = document.getElementById("repositoriesFlash");
const repositoriesApplyBtn = document.getElementById("repositoriesApplyBtn");
const repositoriesReloadBtn = document.getElementById("repositoriesReloadBtn");
const repositoryNewBtn = document.getElementById("repositoryNewBtn");
const settingsPreferencesForm = document.getElementById("settingsPreferencesForm");
const vaultStatusCard = document.getElementById("vaultStatusCard");
const vaultControls = document.getElementById("vaultControls");
const vaultEntries = document.getElementById("vaultEntries");

const advancedPanel = document.getElementById("advancedPanel");
const advancedTitle = document.getElementById("advancedTitle");
const advancedMeta = document.getElementById("advancedMeta");
const tabOptionsBtn = document.getElementById("tabOptionsBtn");
const tabLogsBtn = document.getElementById("tabLogsBtn");
const tabInspectorBtn = document.getElementById("tabInspectorBtn");
const tabMemoryBtn = document.getElementById("tabMemoryBtn");
const advancedOptionsView = document.getElementById("advancedOptionsView");
const advancedLogsView = document.getElementById("advancedLogsView");
const advancedInspectorView = document.getElementById("advancedInspectorView");
const advancedMemoryView = document.getElementById("advancedMemoryView");
const tailInput = document.getElementById("tailInput");
const filterLevel = document.getElementById("filterLevel");
const filterEvent = document.getElementById("filterEvent");
const filterChannel = document.getElementById("filterChannel");
const filterSource = document.getElementById("filterSource");
const filterText = document.getElementById("filterText");
const applyFilterBtn = document.getElementById("applyFilterBtn");
const clearFilterBtn = document.getElementById("clearFilterBtn");
const clearLogsBtn = document.getElementById("clearLogsBtn");
const loadBtn = document.getElementById("loadBtn");
const streamBtn = document.getElementById("streamBtn");
const stopBtn = document.getElementById("stopBtn");
const logBody = document.getElementById("logBody");
const queryPanel = document.getElementById("queryPanel");
const queryPanelTitle = document.getElementById("queryPanelTitle");
const queryBody = document.getElementById("queryBody");
const reloadQueriesBtn = document.getElementById("reloadQueriesBtn");
const activityPanel = document.getElementById("activityPanel");
const activityPanelTitle = document.getElementById("activityPanelTitle");
const activityBody = document.getElementById("activityBody");
const reloadActivityBtn = document.getElementById("reloadActivityBtn");
const alertPanel = document.getElementById("alertPanel");
const alertSummary = document.getElementById("alertSummary");
const alertList = document.getElementById("alertList");
const reloadAlertsBtn = document.getElementById("reloadAlertsBtn");
const memoryAdminStatus = document.getElementById("memoryAdminStatus");
const memoryAdminSummaryGrid = document.getElementById("memoryAdminSummaryGrid");
const reloadMemoryAdminBtn = document.getElementById("reloadMemoryAdminBtn");
const memoryAuditSummary = document.getElementById("memoryAuditSummary");
const memoryAuditLimitInput = document.getElementById("memoryAuditLimitInput");
const memoryAuditActionInput = document.getElementById("memoryAuditActionInput");
const memoryAuditActorInput = document.getElementById("memoryAuditActorInput");
const memoryAuditProjectInput = document.getElementById("memoryAuditProjectInput");
const memoryAuditReasonInput = document.getElementById("memoryAuditReasonInput");
const memoryAuditSinceInput = document.getElementById("memoryAuditSinceInput");
const applyMemoryAuditBtn = document.getElementById("applyMemoryAuditBtn");
const resetMemoryAuditBtn = document.getElementById("resetMemoryAuditBtn");
const memoryAuditBody = document.getElementById("memoryAuditBody");
const memoryProjectsSummary = document.getElementById("memoryProjectsSummary");
const memoryProjectsLimitInput = document.getElementById("memoryProjectsLimitInput");
const reloadMemoryProjectsBtn = document.getElementById("reloadMemoryProjectsBtn");
const resetMemoryProjectsBtn = document.getElementById("resetMemoryProjectsBtn");
const memoryProjectsBody = document.getElementById("memoryProjectsBody");

const optionsPanel = document.getElementById("optionsPanel");
const optionsForm = document.getElementById("optionsForm");
const saveOptionsBtn = document.getElementById("saveOptionsBtn");

let services = [];
let advancedServiceId = null;
let advancedEventSource = null;
let advancedActiveTab = "options";
let dashboardStatus = { pid: null };
let settingsActiveTab = "services";
let settingsFlashState = null;
let dbTargetsState = {
  loading: false,
  error: "",
  items: [],
  selectedId: "",
  draft: null,
  runtimeExportPath: "",
  runtime: null
};
let repositoriesState = { loading: false, error: "", items: [], selectedId: "", draft: null };
// draft: registro in modifica ({default_policy, demos:[{name, policy}]});
// discovery: ultimo esito di "Aggiorna da Jenkins" (choices lette tramite l'MCP).
let jenkinsDemosState = { loading: false, error: "", saved: null, draft: null, discovery: null, dirty: false };
let dashboardSettings = {
  preferences: {
    refresh_interval_sec: 5,
    show_stopped_services: true,
    default_advanced_tab: "automatic",
    service_order: "manual",
    show_alerts_in_home: true,
    log_retention_days: 15,
    recent_rows_limit: 30,
    vault_auto_lock_minutes: 30
  },
  service_visibility: {}
};
let vaultState = {
  initialized: false,
  unlocked: false,
  entry_count: 0,
  entries: []
};
let vaultEditingRef = "";
let refreshTimer = null;
let cardRenderTimer = null;
let advancedQueryRefreshTimer = null;
let advancedActivityRefreshTimer = null;
let advancedMetricsAlertsTimer = null;
const LOCAL_VAULT_REF_NAME_PATTERN = /^(?=.{1,128}$)[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*$/;
const DASHBOARD_REQUESTED_WITH = "mcp-dashboard";
const UNSAFE_HTTP_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
let dashboardSessionToken = "";
let dashboardSessionTokenRequest = null;
const stateByService = new Map();
const statusByService = new Map();
const optionsByService = new Map();
const metricsByService = new Map();
const queriesByService = new Map();
const activityByService = new Map();
const alertsByService = new Map();
const memoryAdminByService = new Map();
const advancedFilters = { level: "", event: "", channel: "", source: "", text: "" };

function clearTimer(timerId) {
  if (timerId) {
    window.clearTimeout(timerId);
  }
  return null;
}

function scheduleCardRender(delay = 120) {
  cardRenderTimer = clearTimer(cardRenderTimer);
  cardRenderTimer = window.setTimeout(() => {
    cardRenderTimer = null;
    renderCards();
  }, delay);
}

function scheduleAdvancedQueryRefresh(serviceId, tail = 2000, delay = 180) {
  advancedQueryRefreshTimer = clearTimer(advancedQueryRefreshTimer);
  advancedQueryRefreshTimer = window.setTimeout(async () => {
    advancedQueryRefreshTimer = null;
    if (!advancedServiceId || advancedServiceId !== serviceId || !supportsQueryInspector(serviceId)) {
      return;
    }
    await loadServiceQueries(serviceId, tail);
    if (advancedServiceId === serviceId) {
      renderQueriesForAdvanced(serviceId);
    }
  }, delay);
}

function scheduleAdvancedActivityRefresh(serviceId, tail = 2000, delay = 220) {
  advancedActivityRefreshTimer = clearTimer(advancedActivityRefreshTimer);
  advancedActivityRefreshTimer = window.setTimeout(async () => {
    advancedActivityRefreshTimer = null;
    if (!advancedServiceId || advancedServiceId !== serviceId || !supportsActivity(serviceId)) {
      return;
    }
    await loadServiceActivity(serviceId, tail);
    if (advancedServiceId === serviceId) {
      renderActivityForAdvanced(serviceId);
    }
  }, delay);
}

function scheduleAdvancedMetricsAlertsRefresh(serviceId, delay = 260) {
  advancedMetricsAlertsTimer = clearTimer(advancedMetricsAlertsTimer);
  advancedMetricsAlertsTimer = window.setTimeout(async () => {
    advancedMetricsAlertsTimer = null;
    if (!advancedServiceId || advancedServiceId !== serviceId) {
      return;
    }
    await Promise.all([refreshServiceMetrics(serviceId), refreshServiceAlerts(serviceId)]);
    if (advancedServiceId !== serviceId) {
      return;
    }
    const service = services.find(item => item.id === serviceId);
    if (service) {
      renderAdvancedMeta(service);
    }
    if (supportsAlerts(serviceId)) {
      renderAlertsForAdvanced(serviceId);
    }
    scheduleCardRender(80);
  }, delay);
}

function clearAdvancedRefreshTimers() {
  advancedQueryRefreshTimer = clearTimer(advancedQueryRefreshTimer);
  advancedActivityRefreshTimer = clearTimer(advancedActivityRefreshTimer);
  advancedMetricsAlertsTimer = clearTimer(advancedMetricsAlertsTimer);
}

function normalizeServiceDefinition(service) {
  return {
    ...service,
    kind: String(service?.kind || "custom").toLowerCase(),
    group: String(service?.group || "custom").toLowerCase(),
    capabilities: Array.isArray(service?.capabilities)
      ? [...new Set(service.capabilities.map(cap => String(cap).toLowerCase()).filter(Boolean))]
      : []
  };
}

function serviceKind(serviceOrId) {
  if (!serviceOrId) {
    return "custom";
  }
  if (typeof serviceOrId === "string") {
    return serviceKind(services.find(service => service.id === serviceOrId));
  }
  return String(serviceOrId.kind || "custom").toLowerCase();
}

function serviceGroup(serviceOrId) {
  if (!serviceOrId) {
    return "custom";
  }
  if (typeof serviceOrId === "string") {
    return serviceGroup(services.find(service => service.id === serviceOrId));
  }
  return String(serviceOrId.group || "custom").toLowerCase();
}

function hasCapability(serviceOrId, capability) {
  const requested = String(capability || "").toLowerCase();
  if (!requested) {
    return false;
  }
  if (typeof serviceOrId === "string") {
    return hasCapability(services.find(service => service.id === serviceOrId), requested);
  }
  return Array.isArray(serviceOrId?.capabilities) && serviceOrId.capabilities.includes(requested);
}

function supportsQueryInspector(serviceOrId) {
  return hasCapability(serviceOrId, "query_inspector");
}

function supportsActivity(serviceOrId) {
  return hasCapability(serviceOrId, "activity");
}

function supportsAlerts(serviceOrId) {
  return hasCapability(serviceOrId, "alerts");
}

function supportsRuntimeOptions(serviceOrId) {
  return hasCapability(serviceOrId, "runtime_options");
}

function supportsInspector(serviceOrId) {
  return supportsQueryInspector(serviceOrId) || supportsActivity(serviceOrId);
}

function supportsMemoryAdmin(serviceOrId) {
  return hasCapability(serviceOrId, "memory_admin");
}

function getServiceState(serviceId) {
  if (!stateByService.has(serviceId)) {
    stateByService.set(serviceId, {
      entries: [],
      loading: false,
      actionBusy: false,
      pendingAction: "",
      optionsBusy: false
    });
  }
  return stateByService.get(serviceId);
}

function getRuntimeStatus(serviceId) {
  if (!statusByService.has(serviceId)) {
    statusByService.set(serviceId, {
      control_available: false,
      running: false,
      pid: null,
      host: null,
      port: null,
      health_ok: null,
      health_details: null,
      last_error: "status_not_loaded"
    });
  }
  return statusByService.get(serviceId);
}

function getServiceMetrics(serviceId) {
  if (!metricsByService.has(serviceId)) {
    metricsByService.set(serviceId, {
      requests_per_minute: 0,
      error_rate: 0,
      db_avg_row_count: null,
      db_queries_count: 0,
      memory_saved_today: 0,
      memory_retrieved_today: 0,
      context_retrieved_today: 0,
      context_retrieval_series: []
    });
  }
  return metricsByService.get(serviceId);
}

function getServiceAlerts(serviceId) {
  if (!alertsByService.has(serviceId)) {
    alertsByService.set(serviceId, {
      service_id: serviceId,
      status: "ok",
      triggered_count: 0,
      triggered: [],
      evaluated_at: null
    });
  }
  return alertsByService.get(serviceId);
}

function defaultMemoryAdminState() {
  return {
    summary: null,
    summaryError: "",
    audit: {
      count: 0,
      limit: 50,
      filters: {
        action: "",
        actor: "",
        reason: "",
        since: "",
        project_id: ""
      },
      items: []
    },
    auditError: "",
    projects: {
      count: 0,
      limit: 200,
      items: []
    },
    projectsError: ""
  };
}

function getMemoryAdminState(serviceId) {
  if (!memoryAdminByService.has(serviceId)) {
    memoryAdminByService.set(serviceId, defaultMemoryAdminState());
  }
  return memoryAdminByService.get(serviceId);
}

function effectiveRuntimeState(runtime, uiState = null) {
  const pendingAction = String(uiState?.pendingAction || "");
  if (uiState?.actionBusy) {
    if (pendingAction === "start") {
      return "starting";
    }
    if (pendingAction === "stop") {
      return "stopping";
    }
    if (pendingAction === "restart") {
      return "restarting";
    }
  }
  if (!runtime.control_available) {
    return "unmanaged";
  }
  if (!runtime.running) {
    return "stopped";
  }
  if (runtime.health_ok === false) {
    return "unhealthy";
  }
  return "running";
}

function runtimeDotClass(runtime, uiState = null) {
  const state = effectiveRuntimeState(runtime, uiState);
  if (state === "running") {
    return "ok";
  }
  if (state === "unhealthy") {
    return "error";
  }
  if (state === "starting" || state === "restarting" || state === "unmanaged") {
    return "info";
  }
  return "warn";
}

function runtimeLabel(runtime, uiState = null) {
  const state = effectiveRuntimeState(runtime, uiState);
  if (state === "unmanaged") {
    return "Control non configurato";
  }
  if (state === "stopped") {
    return "Stopped";
  }
  if (state === "starting") {
    return "Starting";
  }
  if (state === "stopping") {
    return "Stopping";
  }
  if (state === "restarting") {
    return "Restarting";
  }
  if (state === "unhealthy") {
    return "Unhealthy";
  }
  return "Running";
}

function healthLabel(runtime) {
  if (!runtime.control_available) {
    return "n/d";
  }
  if (!runtime.running) {
    return "stopped";
  }
  if (runtime.health_ok === null || runtime.health_ok === undefined) {
    return "n/d";
  }
  return runtime.health_ok ? "ok" : "ko";
}

function llmContextModeLabel(runtime) {
  if (!runtime?.health_details || typeof runtime.health_details !== "object") {
    return "";
  }
  const writeEnabled = runtime.health_details.write_enabled;
  const ingestEnabled = runtime.health_details.ingest_enabled;
  if (writeEnabled === undefined && ingestEnabled === undefined) {
    return "";
  }
  return `Write ${writeEnabled ? "ON" : "OFF"} | Ingest ${ingestEnabled ? "ON" : "OFF"}`;
}

function sourceScopeLabel(source) {
  const tags = Array.isArray(source?.tags) ? source.tags.map(tag => String(tag).toLowerCase()) : [];
  if (tags.includes("dev")) {
    return "DEV";
  }
  if (tags.includes("runtime")) {
    return "RUNTIME";
  }
  if (tags.includes("service-log")) {
    return "SERVICE";
  }
  return "OTHER";
}

function levelTooltip(level) {
  const normalized = String(level || "INFO").toUpperCase();
  const labels = {
    DEBUG: "Debug: dettagli tecnici utili per diagnosi",
    INFO: "Info: evento operativo normale",
    WARN: "Warning: anomalia non bloccante",
    ERROR: "Error: errore applicativo o operativo",
    CRITICAL: "Critical: errore critico"
  };
  return labels[normalized] || normalized;
}

function channelTooltip(channel) {
  const normalized = String(channel || "stdout").toLowerCase();
  if (normalized === "stdout") {
    return "STDOUT: output standard del processo";
  }
  if (normalized === "stderr") {
    return "STDERR: error output del processo";
  }
  return normalized.toUpperCase();
}

function sourceScopeTooltip(scope) {
  const normalized = String(scope || "").toUpperCase();
  if (normalized === "DEV") {
    return "DEV: log letti dall'ambiente di sviluppo Yetzirah";
  }
  if (normalized === "RUNTIME") {
    return "RUNTIME: log letti dall'ambiente di deploy deploy-runtime";
  }
  if (normalized === "SERVICE") {
    return "SERVICE: log scritti direttamente dal servizio";
  }
  return normalized || "Origine log";
}

function sourceSummaryLabel(source) {
  const channel = String(source?.channel || "stdout").toUpperCase();
  const scope = sourceScopeLabel(source);
  const path = String(source?.path || "");
  const parts = path.split(/[\\/]/).filter(Boolean);
  const fileName = parts.length ? parts[parts.length - 1] : path || "n/d";
  return `${scope} ${channel} - ${fileName}`;
}

function serviceGroupLabel(service) {
  const labels = {
    database: "Database",
    knowledge: "Knowledge",
    runtime: "Runtime",
    custom: "Custom"
  };
  return labels[serviceGroup(service)] || "Custom";
}

function serviceLatestEventSummary(entry) {
  if (!entry) {
    return "Nessun evento recente.";
  }
  const level = String(entry.level || "INFO").toUpperCase();
  const eventName = entry.event || "log.line";
  let message = String(entryDisplayMessage(entry) || "").trim();
  if (message.startsWith("{") || message.startsWith("[")) {
    message = "";  // a raw JSON line says nothing at a glance: the event name does
  }
  const levelPart = level === "INFO" ? "" : `${level} · `;
  const text = [formatTimestamp(entry.timestamp), `${levelPart}${eventName}`, compactPreviewText(message, 110)]
    .filter(Boolean)
    .join(" · ");
  return text;
}

function serviceSummaryLine(service, metrics, runtime) {
  const reqMin = Number(metrics.requests_per_minute || 0);
  const errRate = Number(metrics.error_rate || 0) * 100;

  if (serviceKind(service) === "db") {
    return `Req/min ${reqMin} | Error ${errRate.toFixed(1)}% | Query ${metrics.db_queries_count || 0} | Avg rows ${formatNumber(metrics.db_avg_row_count)}`;
  }
  if (serviceKind(service) === "memory") {
    return `Req/min ${reqMin} | Error ${errRate.toFixed(1)}% | Saved oggi ${metrics.memory_saved_today || 0} | Retrieved oggi ${metrics.memory_retrieved_today || 0}`;
  }
  if (serviceKind(service) === "rag") {
    const contextMode = llmContextModeLabel(runtime);
    const retrievals = `Retrieved oggi ${metrics.context_retrieved_today || 0}`;
    return contextMode ? `${retrievals} | ${contextMode}` : retrievals;
  }
  return `Req/min ${reqMin} | Error ${errRate.toFixed(1)}%`;
}

function serviceOrderWeight(service) {
  const group = serviceGroup(service);
  const groupWeight = {
    knowledge: 10,
    database: 20,
    runtime: 30,
    custom: 40
  };
  return groupWeight[group] ?? 99;
}

function preferenceValue(key, fallback = null) {
  if (!dashboardSettings || !dashboardSettings.preferences) {
    return fallback;
  }
  return dashboardSettings.preferences[key] ?? fallback;
}

function isServiceVisible(service) {
  if (!service) {
    return false;
  }
  const visibilityMap = dashboardSettings?.service_visibility || {};
  if (Object.prototype.hasOwnProperty.call(visibilityMap, service.id)) {
    return Boolean(visibilityMap[service.id]);
  }
  return service.visible !== false;
}

function shouldRenderServiceCard(service) {
  if (!isServiceVisible(service)) {
    return false;
  }
  if (preferenceValue("show_stopped_services", true)) {
    return true;
  }
  const runtime = getRuntimeStatus(service.id);
  return Boolean(runtime.running);
}

function currentRecentRowsLimit() {
  return Number(preferenceValue("recent_rows_limit", 30) || 30);
}

function currentRefreshIntervalMs() {
  return Number(preferenceValue("refresh_interval_sec", 5) || 5) * 1000;
}

function compareServices(left, right) {
  const orderMode = String(preferenceValue("service_order", "manual") || "manual");

  if (orderMode === "status") {
    const stateWeight = service => {
      const runtime = getRuntimeStatus(service.id);
      const uiState = getServiceState(service.id);
      const state = effectiveRuntimeState(runtime, uiState);
      const weights = { running: 10, unhealthy: 20, starting: 30, restarting: 40, stopped: 50, stopping: 60, unmanaged: 70 };
      return weights[state] ?? 99;
    };
    const weightDiff = stateWeight(left) - stateWeight(right);
    if (weightDiff !== 0) {
      return weightDiff;
    }
  }

  if (orderMode === "group" || orderMode === "status") {
    const groupDiff = serviceOrderWeight(left) - serviceOrderWeight(right);
    if (groupDiff !== 0) {
      return groupDiff;
    }
    return String(left.name || left.id).localeCompare(String(right.name || right.id));
  }

  return Number(left.registryIndex || 0) - Number(right.registryIndex || 0);
}

function pickDefaultAdvancedTab(service, runtime) {
  const preference = String(preferenceValue("default_advanced_tab", "automatic") || "automatic");
  if (preference !== "automatic") {
    if (preference === "memory" && !supportsMemoryAdmin(service)) {
      return runtime?.running ? "logs" : "options";
    }
    if (preference === "inspector" && !supportsInspector(service)) {
      return runtime?.running ? "logs" : "options";
    }
    if (preference === "logs" && !runtime?.running) {
      return "options";
    }
    return preference;
  }
  if (!runtime?.running) {
    return "options";
  }
  if (supportsMemoryAdmin(service)) {
    return "memory";
  }
  return "logs";
}

function inspectorTabLabel(serviceOrId) {
  const hasQuery = supportsQueryInspector(serviceOrId);
  const hasAct = supportsActivity(serviceOrId);
  if (hasQuery && hasAct) {
    return "Inspector";
  }
  if (hasQuery) {
    return "Query";
  }
  if (hasAct) {
    return "Activity";
  }
  return "Inspector";
}

function activityPanelHeading(serviceOrId) {
  const kind = serviceKind(serviceOrId);
  if (kind === "ops" && String(serviceOrId?.id || serviceOrId) === "llm-bitbucket-mcp") {
    return "Bitbucket API Activity";
  }
  if (kind === "memory") {
    return "Memory Activity";
  }
  if (kind === "rag") {
    return "Tool Activity";
  }
  return "Activity";
}

function createSummaryCard(label, value) {
  const card = document.createElement("div");
  card.className = "advanced-summary-card";

  const cardLabel = document.createElement("div");
  cardLabel.className = "advanced-summary-label";
  cardLabel.textContent = label;

  const cardValue = document.createElement("div");
  cardValue.className = "advanced-summary-value";
  cardValue.textContent = value || "n/d";

  card.append(cardLabel, cardValue);
  return card;
}

function setAdvancedTab(tabName) {
  if (tabName === "db-targets" && advancedServiceId !== "llm-sql-db-mcp") tabName = "options";
  if (tabName === "repositories" && advancedServiceId !== "llm-bitbucket-mcp") tabName = "options";
  if (tabName === "jenkins-demos" && advancedServiceId !== "llm-jenkins-mcp") tabName = "options";
  if (tabName !== "db-targets") {
    const password = document.getElementById("sqlPassword");
    if (password) password.value = "";
  }
  advancedActiveTab = tabName;
  const tabs = [
    { name: "options", button: tabOptionsBtn, view: advancedOptionsView, enabled: true },
    { name: "db-targets", button: tabDbTargetsBtn, view: advancedDbTargetsView, enabled: advancedServiceId === "llm-sql-db-mcp" },
    { name: "repositories", button: tabRepositoriesBtn, view: advancedRepositoriesView, enabled: advancedServiceId === "llm-bitbucket-mcp" },
    { name: "jenkins-demos", button: tabJenkinsDemosBtn, view: advancedJenkinsDemosView, enabled: advancedServiceId === "llm-jenkins-mcp" },
    { name: "logs", button: tabLogsBtn, view: advancedLogsView, enabled: true },
    {
      name: "inspector",
      button: tabInspectorBtn,
      view: advancedInspectorView,
      enabled: supportsInspector(advancedServiceId)
    },
    {
      name: "memory",
      button: tabMemoryBtn,
      view: advancedMemoryView,
      enabled: supportsMemoryAdmin(advancedServiceId)
    }
  ];

  for (const tab of tabs) {
    if (!tab.button || !tab.view) {
      continue;
    }
    if (!tab.enabled) {
      tab.button.classList.add("hidden");
      tab.view.classList.add("hidden");
      tab.button.setAttribute("aria-selected", "false");
      tab.button.classList.remove("active");
      continue;
    }
    tab.button.classList.remove("hidden");
    const active = tab.name === tabName;
    tab.button.classList.toggle("active", active);
    tab.button.setAttribute("aria-selected", active ? "true" : "false");
    tab.view.classList.toggle("hidden", !active);
  }
}

function toDisplayText(value) {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value, null, 2);
}

function formatNumber(value, decimals = 1) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return "n/d";
  }
  return num.toFixed(decimals);
}

const dateTimeFormatter = new Intl.DateTimeFormat("it-IT", {
  dateStyle: "short",
  timeStyle: "medium"
});

function applyTooltip(element, text) {
  const tooltipText = String(text || "").trim();
  if (!element || !tooltipText) {
    return element;
  }
  element.title = tooltipText;
  element.setAttribute("data-tooltip", tooltipText);
  element.setAttribute("aria-label", tooltipText);
  element.classList.add("has-tooltip");
  if (!element.hasAttribute("tabindex")) {
    element.tabIndex = 0;
  }
  return element;
}

function formatTimestamp(value) {
  if (value === null || value === undefined) {
    return "n/d";
  }
  const text = String(value).trim();
  if (!text) {
    return "n/d";
  }
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return text;
  }
  return dateTimeFormatter.format(parsed);
}

function alertClass(status) {
  if (status === "alert") return "alert-alert";
  if (status === "warn") return "alert-warn";
  return "alert-ok";
}

function alertLabel(status) {
  if (status === "alert") return "ALERT";
  if (status === "warn") return "WARN";
  return "OK";
}

function sparklineSvg(points, color = "#73c2ff", width = 220, height = 44) {
  const values = (points || []).map(v => Number(v)).filter(v => Number.isFinite(v));
  if (!values.length) {
    return `<div class="sparkline-empty">trend n/d</div>`;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || 1;
  const padding = 3;
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;

  const coords = values.map((value, idx) => {
    const x = padding + (values.length === 1 ? innerW : (idx * innerW) / (values.length - 1));
    const y = padding + innerH - ((value - min) / spread) * innerH;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });

  return `
    <svg class="sparkline-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
      <polyline points="${coords.join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline>
    </svg>
  `;
}

function syncAdvancedFiltersFromInputs() {
  advancedFilters.level = (filterLevel?.value || "").trim().toUpperCase();
  advancedFilters.event = (filterEvent?.value || "").trim();
  advancedFilters.channel = (filterChannel?.value || "").trim().toLowerCase();
  advancedFilters.source = (filterSource?.value || "").trim();
  advancedFilters.text = (filterText?.value || "").trim().toLowerCase();
}

function entryMatchesAdvancedFilters(entry) {
  if (advancedFilters.level) {
    const entryLevel = String(entry?.level || "").toUpperCase();
    if (entryLevel !== advancedFilters.level) {
      return false;
    }
  }
  if (advancedFilters.event) {
    const entryEvent = String(entry?.event || "");
    if (entryEvent !== advancedFilters.event) {
      return false;
    }
  }
  if (advancedFilters.channel) {
    const entryChannel = String(entry?.channel || "").toLowerCase();
    if (entryChannel !== advancedFilters.channel) {
      return false;
    }
  }
  if (advancedFilters.source) {
    const sourcePath = String(entry?.source_path || "");
    if (sourcePath !== advancedFilters.source) {
      return false;
    }
  }
  if (advancedFilters.text) {
    const serialized = JSON.stringify(entry || {}).toLowerCase();
    if (!serialized.includes(advancedFilters.text)) {
      return false;
    }
  }
  return true;
}

function filteredEntries(entries) {
  return (entries || []).filter(entry => entryMatchesAdvancedFilters(entry));
}

function rebuildEventFilterOptions(entries) {
  if (!filterEvent) {
    return;
  }
  const current = filterEvent.value || "";
  const events = Array.from(new Set((entries || []).map(entry => String(entry?.event || "")).filter(Boolean))).sort();
  filterEvent.innerHTML = "";

  const all = document.createElement("option");
  all.value = "";
  all.textContent = "Tutti";
  filterEvent.appendChild(all);

  for (const eventName of events) {
    const opt = document.createElement("option");
    opt.value = eventName;
    opt.textContent = eventName;
    filterEvent.appendChild(opt);
  }

  if (events.includes(current)) {
    filterEvent.value = current;
  } else {
    filterEvent.value = "";
  }
}

function rebuildSourceFilterOptions(service) {
  if (!filterSource) {
    return;
  }
  const current = filterSource.value || "";
  filterSource.innerHTML = "";

  const all = document.createElement("option");
  all.value = "";
  all.textContent = "Tutte";
  filterSource.appendChild(all);

  const sources = Array.isArray(service?.log_sources) ? service.log_sources : [];
  for (const source of sources) {
    const option = document.createElement("option");
    option.value = String(source?.path || "");
    option.textContent = sourceSummaryLabel(source);
    filterSource.appendChild(option);
  }

  const available = sources.map(source => String(source?.path || ""));
  filterSource.value = available.includes(current) ? current : "";
}

function clearQueryRows() {
  while (queryBody.firstChild) {
    queryBody.removeChild(queryBody.firstChild);
  }
}

function clearActivityRows() {
  while (activityBody.firstChild) {
    activityBody.removeChild(activityBody.firstChild);
  }
}

function clearMemoryAuditRows() {
  while (memoryAuditBody.firstChild) {
    memoryAuditBody.removeChild(memoryAuditBody.firstChild);
  }
}

function clearMemoryProjectRows() {
  while (memoryProjectsBody.firstChild) {
    memoryProjectsBody.removeChild(memoryProjectsBody.firstChild);
  }
}

function appendEmptyTableRow(tbody, colSpan, text) {
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = colSpan;
  td.className = "memory-admin-empty";
  td.textContent = text;
  tr.appendChild(td);
  tbody.appendChild(tr);
}

function queryMatchesAdvancedFilters(query) {
  if (advancedFilters.level) {
    const level = String(query?.level || "").toUpperCase();
    if (level !== advancedFilters.level) {
      return false;
    }
  }
  if (advancedFilters.event && advancedFilters.event !== "db.query.executed") {
    return false;
  }
  if (advancedFilters.source) {
    const sourcePath = String(query?.source_path || "");
    if (sourcePath !== advancedFilters.source) {
      return false;
    }
  }
  if (advancedFilters.text) {
    const serialized = JSON.stringify(query || {}).toLowerCase();
    if (!serialized.includes(advancedFilters.text)) {
      return false;
    }
  }
  return true;
}

function truncateText(text, maxLength = 180) {
  const normalized = String(text || "");
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, maxLength - 1))}…`;
}

function compactPreviewText(text, maxLength = 120) {
  const singleLine = String(text || "").replace(/\s+/g, " ").trim();
  return truncateText(singleLine, maxLength);
}

function clampLimitValue(value, fallback = 50) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(1, Math.min(500, Math.trunc(parsed)));
}

function renderMemoryAdminSummaryCards(serviceId) {
  const state = getMemoryAdminState(serviceId);
  memoryAdminSummaryGrid.innerHTML = "";

  if (state.summaryError) {
    memoryAdminSummaryGrid.appendChild(createSummaryCard("Errore", state.summaryError));
    return;
  }

  const summary = state.summary;
  if (!summary) {
    memoryAdminSummaryGrid.appendChild(createSummaryCard("Riepilogo", "n/d"));
    return;
  }

  const embedding = summary.embedding || null;
  const cards = [
    ["Progetti", String(summary.projects_total ?? "n/d")],
    ["Memorie attive", String(summary.memories_active ?? "n/d")],
    ["Memorie chiuse", String(summary.memories_closed ?? "n/d")],
    ["Note (episodi)", String(summary.episodes ?? "n/d")],
    [
      "Embedding",
      embedding
        ? `${embedding.provider || "provider"} | ${embedding.model || "model"} | dim ${embedding.dim ?? "n/d"}`
        : "Spenti: ricerca solo testuale"
    ],
    ["Chiave provider", embedding ? (embedding.key_present ? "Presente" : "Mancante: ricerca solo testuale") : "n/d"],
    ["Versione embedding attiva", summary.active_embedding_version || "Nessuna (ancora da indicizzare)"],
    ["Durata note", summary.episode_ttl_days != null ? `${summary.episode_ttl_days} giorni` : "n/d"],
    ["Archivio", summary.store_path || "n/d"]
  ];

  for (const [label, value] of cards) {
    memoryAdminSummaryGrid.appendChild(createSummaryCard(label, value));
  }
}

function memoryAuditOutcome(item) {
  const payload = item.payload || {};
  if (payload.outcome) {
    return payload.reason_code ? `${payload.outcome} (${payload.reason_code})` : payload.outcome;
  }
  if (item.action === "supersede") {
    return "closed";
  }
  if (item.action === "expire_episodes") {
    return `${payload.count ?? 0} expired`;
  }
  return "";
}

function renderMemoryAuditTable(serviceId) {
  const state = getMemoryAdminState(serviceId);
  clearMemoryAuditRows();

  if (state.auditError) {
    memoryAuditSummary.textContent = `Errore audit: ${state.auditError}`;
    appendEmptyTableRow(memoryAuditBody, 7, "Impossibile caricare l'audit trail.");
    return;
  }

  const audit = state.audit || { count: 0, limit: 50, filters: {}, items: [] };
  const filters = audit.filters || {};
  const projectFilter = filters.project_id || "";
  const items = (Array.isArray(audit.items) ? audit.items : []).filter(
    (item) => !projectFilter || (item.payload || {}).project_id === projectFilter
  );
  const activeFilters = [filters.action, filters.actor, filters.reason, filters.since, projectFilter].filter(Boolean).length;
  memoryAuditSummary.textContent = `Eventi: ${items.length} | Limit ${audit.limit || 50} | Filtri attivi ${activeFilters}`;

  if (items.length === 0) {
    appendEmptyTableRow(memoryAuditBody, 7, "Nessun evento audit per i filtri correnti.");
    return;
  }

  const frag = document.createDocumentFragment();
  for (const item of items) {
    const payload = item.payload || {};
    const tr = document.createElement("tr");

    const timeTd = document.createElement("td");
    timeTd.textContent = formatTimestamp(item.created_at || item.timestamp);
    applyTooltip(timeTd, item.created_at || item.timestamp || "Timestamp non disponibile");

    const actionTd = document.createElement("td");
    actionTd.textContent = item.action || "n/d";

    const actorTd = document.createElement("td");
    actorTd.textContent = item.actor || "n/d";

    const projectTd = document.createElement("td");
    projectTd.textContent = payload.project_id || (Array.isArray(payload.projects) ? payload.projects.join(", ") : "n/d");

    const outcomeTd = document.createElement("td");
    outcomeTd.textContent = memoryAuditOutcome(item) || "n/d";

    const entryTd = document.createElement("td");
    entryTd.textContent = item.entry_id || "n/d";
    applyTooltip(entryTd, item.reason ? `Motivo: ${item.reason}` : (item.entry_id || ""));

    const previewTd = document.createElement("td");
    const previewPre = document.createElement("pre");
    previewPre.className = "message-preview";
    previewPre.textContent = [item.reason ? `reason: ${item.reason}` : "", item.payload_preview || ""].filter(Boolean).join("\n");
    previewTd.appendChild(previewPre);

    tr.append(timeTd, actionTd, actorTd, projectTd, outcomeTd, entryTd, previewTd);
    frag.appendChild(tr);
  }

  memoryAuditBody.appendChild(frag);
}

function renderMemoryProjectsTable(serviceId) {
  const state = getMemoryAdminState(serviceId);
  clearMemoryProjectRows();

  if (state.projectsError) {
    memoryProjectsSummary.textContent = `Errore progetti: ${state.projectsError}`;
    appendEmptyTableRow(memoryProjectsBody, 6, "Impossibile caricare i progetti.");
    return;
  }

  const projects = state.projects || { count: 0, limit: 200, items: [] };
  memoryProjectsSummary.textContent = `Progetti: ${projects.count || 0} | Limit ${projects.limit || 200}`;

  if (!Array.isArray(projects.items) || projects.items.length === 0) {
    appendEmptyTableRow(memoryProjectsBody, 6, "Nessun progetto: gli agenti li creano con memory.projects (action=create).");
    return;
  }

  const frag = document.createDocumentFragment();
  for (const item of projects.items) {
    const tr = document.createElement("tr");

    const projectTd = document.createElement("td");
    projectTd.textContent = item.project_id || "n/d";
    applyTooltip(projectTd, item.description || item.project_id || "");

    const nameTd = document.createElement("td");
    nameTd.textContent = item.display_name || "n/d";

    const activeTd = document.createElement("td");
    activeTd.textContent = String(item.memories_active ?? "n/d");

    const closedTd = document.createElement("td");
    closedTd.textContent = String(item.memories_closed ?? "n/d");

    const episodesTd = document.createElement("td");
    episodesTd.textContent = String(item.episodes ?? "n/d");

    const updatedTd = document.createElement("td");
    updatedTd.textContent = formatTimestamp(item.updated_at);
    applyTooltip(updatedTd, item.updated_at || "Timestamp non disponibile");

    tr.append(projectTd, nameTd, activeTd, closedTd, episodesTd, updatedTd);
    frag.appendChild(tr);
  }

  memoryProjectsBody.appendChild(frag);
}

function renderMemoryAdminForAdvanced(serviceId) {
  if (!supportsMemoryAdmin(serviceId)) {
    return;
  }

  const state = getMemoryAdminState(serviceId);
  const errors = [state.summaryError, state.auditError, state.projectsError].filter(Boolean);
  memoryAdminStatus.textContent = errors.length
    ? `Surface admin con errori: ${[...new Set(errors)].join(" | ")}`
    : "Surface admin raggiungibile.";

  renderMemoryAdminSummaryCards(serviceId);
  renderMemoryAuditTable(serviceId);
  renderMemoryProjectsTable(serviceId);
}

function isDbQueryEvent(entry) {
  const eventName = String(entry?.event || "");
  return eventName === "db.query.executed" || eventName === "query_in" || eventName === "query_out";
}

function entryDisplayMessage(entry) {
  const eventName = String(entry?.event || "");
  const fields = entry?.fields || {};

  if (eventName === "query_in") {
    return `${fields.tool || "db"} | query ricevuta`;
  }

  if (eventName === "query_out") {
    const response = fields.response || {};
    const tool = fields.tool || response.tool || "db";
    const rowCount = response.rowCount ?? "n/d";
    const suffix = response.truncated ? " | risultato troncato" : "";
    return `${tool} | ${rowCount} rows${suffix}`;
  }

  if (eventName === "db.query.executed") {
    const tool = fields.tool || "db";
    const rowCount = fields.row_count ?? "n/d";
    const suffix = fields.result_truncated ? " | risultato troncato" : "";
    return `${tool} | ${rowCount} rows${suffix}`;
  }

  return entry?.message || "";
}

function entryMetaPayload(entry) {
  const fields = entry?.fields || {};
  const tags = entry?.tags || [];
  const eventName = String(entry?.event || "");
  const base = {
    timestamp: entry?.timestamp || null,
    logger: entry?.logger || null,
    channel: entry?.channel || null,
    source_path: entry?.source_path || null,
    tags
  };

  if (eventName === "query_in") {
    const parameters = fields.parameters;
    return {
      ...base,
      tool: fields.tool || null,
      parameter_keys: parameters && typeof parameters === "object" ? Object.keys(parameters).sort() : []
    };
  }

  if (eventName === "query_out") {
    const response = fields.response || {};
    return {
      ...base,
      tool: fields.tool || response.tool || null,
      mode: response.mode || null,
      row_count: response.rowCount ?? null,
      result_truncated: response.truncated ?? null
    };
  }

  if (eventName === "db.query.executed") {
    return {
      ...base,
      tool: fields.tool || null,
      mode: fields.mode || null,
      row_count: fields.row_count ?? null,
      result_truncated: fields.result_truncated ?? null,
      parameter_keys: fields.parameter_keys ?? []
    };
  }

  const compactFields = Object.fromEntries(
    Object.entries(fields).filter(([key]) => !key.endsWith("_full"))
  );
  return {
    ...base,
    ...compactFields
  };
}

function renderQueriesForAdvanced(serviceId) {
  const allQueries = queriesByService.get(serviceId) || [];
  const rows = allQueries.filter(query => queryMatchesAdvancedFilters(query));
  clearQueryRows();

  const frag = document.createDocumentFragment();
  for (const query of rows.slice(0, 200)) {
    const tr = document.createElement("tr");

    const timeTd = document.createElement("td");
    timeTd.textContent = formatTimestamp(query.timestamp);
    applyTooltip(timeTd, query.timestamp || "Timestamp non disponibile");

    const toolTd = document.createElement("td");
    toolTd.textContent = `${query.tool || "n/d"}${query.mode ? ` (${query.mode})` : ""}`;

    const targetTd = document.createElement("td");
    targetTd.textContent = query.target_id || "n/d";

    const rowsTd = document.createElement("td");
    rowsTd.textContent = String(query.row_count ?? "n/d");

    const queryTd = document.createElement("td");
    const preview = document.createElement("pre");
    preview.className = "message-preview";
    preview.textContent = query.query_preview || "";
    queryTd.appendChild(preview);

    const full = String(query.query_full || "");
    if (full && full !== query.query_preview) {
      const details = document.createElement("details");
      details.className = "message-details";
      const summary = document.createElement("summary");
      summary.textContent = "Mostra query completa";
      details.appendChild(summary);
      const fullPre = document.createElement("pre");
      fullPre.className = "message-full";
      fullPre.textContent = full;
      details.appendChild(fullPre);
      queryTd.appendChild(details);
    }

    tr.appendChild(timeTd);
    tr.appendChild(toolTd);
    tr.appendChild(targetTd);
    tr.appendChild(rowsTd);
    tr.appendChild(queryTd);
    frag.appendChild(tr);
  }
  queryBody.appendChild(frag);
}

function renderActivityForAdvanced(serviceId) {
  const rows = activityByService.get(serviceId) || [];
  clearActivityRows();

  const frag = document.createDocumentFragment();
  for (const item of rows.slice(0, 200)) {
    const tr = document.createElement("tr");

    const timeTd = document.createElement("td");
    timeTd.textContent = formatTimestamp(item.timestamp);
    applyTooltip(timeTd, item.timestamp || "Timestamp non disponibile");

    const toolTd = document.createElement("td");
    toolTd.textContent = item.tool || "n/d";

    const modeTd = document.createElement("td");
    const chip = document.createElement("span");
    const kind = String(item.kind || "read").toLowerCase();
    chip.className = `mode-chip ${kind === "write" ? "mode-write" : "mode-read"}`;
    chip.textContent = kind;
    modeTd.appendChild(chip);

    const requestTd = document.createElement("td");
    const requestPre = document.createElement("pre");
    requestPre.className = "message-preview";
    requestPre.textContent = item.request_text || "";
    requestTd.appendChild(requestPre);

    const responseTd = document.createElement("td");
    const responsePre = document.createElement("pre");
    responsePre.className = "message-preview";
    responsePre.textContent = item.response_text || "";
    responseTd.appendChild(responsePre);

    tr.append(timeTd, toolTd, modeTd, requestTd, responseTd);
    frag.appendChild(tr);
  }

  activityBody.appendChild(frag);
}

function clearAlertList() {
  while (alertList.firstChild) {
    alertList.removeChild(alertList.firstChild);
  }
}

function renderAlertsForAdvanced(serviceId) {
  const payload = getServiceAlerts(serviceId);
  if (!payload || !payload.triggered_count) {
    alertSummary.textContent = "Nessun alert attivo.";
    clearAlertList();
    return;
  }
  alertSummary.textContent = `Stato: ${String(payload.status || "ok").toUpperCase()} | Trigger: ${payload.triggered_count}`;
  clearAlertList();

  const frag = document.createDocumentFragment();
  for (const item of payload.triggered || []) {
    const li = document.createElement("li");
    const sev = String(item.severity || "warn").toLowerCase();
    li.innerHTML = `
      <div><span class="alert-chip ${alertClass(sev)}">${alertLabel(sev)}</span> ${escapeHtml(item.name || item.id)}</div>
      <div class="muted">Valore: ${escapeHtml(item.current_value)} ${escapeHtml(item.op)} soglia ${escapeHtml(item.threshold)}</div>
      <div>${escapeHtml(item.message || "")}</div>
    `;
    frag.appendChild(li);
  }
  alertList.appendChild(frag);
}

function optionGroupDefinitions(serviceId) {
  const groups = [
    {
      id: "credentials",
      title: "Credenziali e segreti",
      description: "Token, chiavi e connessioni. Meglio dal vault: restano cifrati e sopravvivono ai riavvii.",
      match: opt => Boolean(opt.secret) || /(connection|secret|token|vault|password)/i.test(opt.id)
    }
  ];
  if (isSqlMcpService(serviceId)) {
    groups.push({
      id: "global-anon",
      title: "Anonimizzazione globale",
      description: "Impostazioni comuni a tutti i target del motore di anonimizzazione.",
      match: opt => ["anon_hash_salt", "anon_field_identification", "anon_fail_open"].includes(opt.id)
    });
  }
  groups.push(
    {
      id: "policy",
      title: "Comportamento e limiti",
      description: "Permessi, limiti e modalità di funzionamento del servizio.",
      match: opt => /(read|write|status|max_|limit|policy|anonym|allowed_tools)/i.test(opt.id) || /(^|_)mode(_|$)/i.test(opt.id)
    },
    {
      id: "provider-runtime",
      title: "Provider e modelli",
      description: "Endpoint e modelli dei provider usati dal servizio.",
      match: opt => /(provider|model|base_url|endpoint)/i.test(opt.id)
    }
  );
  return groups;
}

function isSqlMcpService(serviceId) {
  return String(serviceId || "") === "llm-sql-db-mcp";
}

function createOptionsInfoBanner(message) {
  const banner = document.createElement("div");
  banner.className = "option-inline-banner";
  banner.textContent = message;
  return banner;
}

function createOptionRow(opt) {
  const row = document.createElement("div");
  row.className = "option-row";

  const header = document.createElement("div");
  header.className = "option-header";

  const label = document.createElement("label");
  label.className = "option-label";
  label.textContent = opt.label || opt.id;
  label.htmlFor = `opt-${opt.id}`;

  const badges = document.createElement("div");
  badges.className = "option-badges";

  const persistenceBadge = document.createElement("span");
  const isVaultSource = opt.secret && opt.secret_source === "vault";
  persistenceBadge.className = `option-badge ${opt.secret && !isVaultSource ? "option-badge-runtime" : "option-badge-persisted"}`;
  persistenceBadge.textContent = opt.secret ? (isVaultSource ? "Ref persisted" : "Runtime only") : "Persisted";
  badges.appendChild(persistenceBadge);

  if (opt.secret) {
    const secretBadge = document.createElement("span");
    secretBadge.className = "option-badge option-badge-secret";
    secretBadge.textContent = "Secret";
    badges.appendChild(secretBadge);
  }

  const hint = document.createElement("div");
  hint.className = "option-hint";

  if (opt.secret) {
    row.dataset.secretOption = "true";
    row.dataset.secretOptionId = opt.id;
    row.dataset.secretDirty = "false";

    const sourceSelect = document.createElement("select");
    sourceSelect.dataset.optionSource = opt.id;
    sourceSelect.className = "secret-source-select";
    sourceSelect.innerHTML = `
      <option value="session">Sessione corrente</option>
      <option value="vault">Riferimento Local Vault</option>
    `;
    const sessionIsSet = opt.is_set && opt.secret_source === "session";
    sourceSelect.value = opt.secret_source === "vault" || (!sessionIsSet && vaultState?.initialized) ? "vault" : "session";

    const secretBody = document.createElement("div");
    secretBody.className = "secret-option-body";

    const sessionInput = document.createElement("input");
    sessionInput.type = "password";
    sessionInput.autocomplete = "new-password";
    sessionInput.spellcheck = false;
    sessionInput.dataset.optionSessionValue = opt.id;
    sessionInput.placeholder = opt.is_set && opt.secret_source === "session" ? "******** (già impostata)" : "inserisci valore";

    const vaultSelect = document.createElement("select");
    vaultSelect.dataset.optionVaultRef = opt.id;
    const currentRef = opt.vault_ref || "";
    const refs = [...new Set((vaultState.entries || []).map(entry => entry.ref).concat(currentRef ? [currentRef] : []))].sort();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = refs.length ? "seleziona riferimento Local Vault" : "nessun ref nel Local Vault";
    vaultSelect.appendChild(placeholder);
    for (const ref of refs) {
      const option = document.createElement("option");
      option.value = ref;
      option.textContent = ref;
      if (currentRef === ref) {
        option.selected = true;
      }
      vaultSelect.appendChild(option);
    }

    const updateSecretMode = () => {
      const useVault = sourceSelect.value === "vault";
      sessionInput.classList.toggle("hidden", useVault);
      vaultSelect.classList.toggle("hidden", !useVault);
    };
    sourceSelect.addEventListener("change", () => {
      row.dataset.secretDirty = "true";
      updateSecretMode();
    });
    sessionInput.addEventListener("input", () => {
      row.dataset.secretDirty = "true";
    });
    vaultSelect.addEventListener("change", () => {
      row.dataset.secretDirty = "true";
    });
    updateSecretMode();

    const sourceHint = document.createElement("div");
    sourceHint.className = "option-hint";
    sourceHint.textContent = opt.status_message || opt.description || "";

    hint.textContent = opt.description || "";
    header.append(label, badges);
    row.appendChild(header);
    row.appendChild(sourceSelect);
    secretBody.appendChild(sessionInput);
    secretBody.appendChild(vaultSelect);
    row.appendChild(secretBody);
    row.appendChild(createSecretRowActions(opt, vaultSelect, sourceSelect, row));
    if (sourceHint.textContent) {
      row.appendChild(sourceHint);
    }
    if (hint.textContent && hint.textContent !== sourceHint.textContent) {
      row.appendChild(hint);
    }
    return row;
  }

  let input;
  if (opt.type === "boolean") {
    input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(opt.value);
    hint.textContent = opt.description || "";
  } else if (opt.type === "integer") {
    input = document.createElement("input");
    input.type = "number";
    input.value = opt.value ?? "";
    hint.textContent = opt.description || "";
  } else if (opt.type === "select") {
    input = document.createElement("select");
    const allowed = opt.allowed_values || [];
    for (const val of allowed) {
      const option = document.createElement("option");
      option.value = val;
      option.textContent = val;
      if (String(opt.value ?? "") === val) {
        option.selected = true;
      }
      input.appendChild(option);
    }
    hint.textContent = opt.description || "";
  } else {
    input = document.createElement("input");
    input.type = opt.secret ? "password" : "text";
    input.value = opt.secret ? "" : (opt.value ?? "");
    if (opt.secret) {
      input.autocomplete = "new-password";
      input.spellcheck = false;
      input.placeholder = opt.is_set ? "******** (già impostata)" : "inserisci valore";
      hint.textContent = `${opt.description || ""} ${opt.is_set ? "Valore presente solo in memoria della dashboard corrente." : "Valore non impostato."} Non verra' salvato su disco.`.trim();
    } else {
      hint.textContent = opt.description || "";
    }
  }

  input.id = `opt-${opt.id}`;
  input.dataset.optionId = opt.id;
  input.dataset.optionType = opt.type;
  input.dataset.secret = opt.secret ? "true" : "false";

  header.append(label, badges);
  row.appendChild(header);
  row.appendChild(input);
  if (hint.textContent) {
    row.appendChild(hint);
  }
  return row;
}

const MEMORY_TOKEN_OPTION_ID = "llm_memory_api_token";

function createSecretRowActions(opt, vaultSelect, sourceSelect, row) {
  const wrap = document.createElement("div");
  const actions = document.createElement("div");
  actions.className = "secret-row-actions";
  wrap.appendChild(actions);
  const serviceId = advancedServiceId;

  if (opt.id === MEMORY_TOKEN_OPTION_ID && serviceId) {
    const generate = document.createElement("button");
    generate.type = "button";
    generate.className = opt.is_set ? "" : "btn-ok";
    generate.textContent = opt.is_set ? "Rigenera token" : "Genera nel vault";
    generate.addEventListener("click", async () => {
      if (opt.is_set && !window.confirm("Rigenerare il token? I client con il token attuale smetteranno di funzionare finché non li aggiorni.")) {
        return;
      }
      generate.disabled = true;
      try {
        const result = await apiJson(`/api/services/${serviceId}/memory-admin/client-token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rotate: Boolean(opt.is_set) })
        });
        await Promise.all([loadServiceOptions(serviceId), loadVaultState()]);
        renderOptionsForm(serviceId);
        const next = result.restart_required ? "Copialo per i client e riavvia il servizio." : "Copialo per i client, poi avvia il servizio.";
        showNotice(`Token salvato nel vault (${result.ref}) e associato. ${next}`, { kind: "success" });
      } catch (error) {
        showNotice(`Token non generato.\n${error.message}`, { kind: "error", actions: noticeActionsForError(error.message) });
      } finally {
        generate.disabled = false;
      }
    });
    actions.appendChild(generate);

    if (opt.is_set) {
      const copy = document.createElement("button");
      copy.type = "button";
      copy.textContent = "Copia per i client";
      copy.addEventListener("click", async () => {
        try {
          const result = await apiJson(`/api/services/${serviceId}/memory-admin/client-token/reveal`, { method: "POST" });
          await copyToClipboard(result.token);
          showNotice(
            "Token copiato negli appunti. In PowerShell, una volta:\n[Environment]::SetEnvironmentVariable('LLM_MEMORY_API_TOKEN', (Get-Clipboard), 'User')\nPoi riapri il terminale di Claude Code e Codex.",
            { kind: "success" }
          );
        } catch (error) {
          showNotice(`Token non copiato.\n${error.message}`, { kind: "error", actions: noticeActionsForError(error.message) });
        }
      });
      actions.appendChild(copy);
    }
  }

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.textContent = "Nuovo segreto nel vault";
  actions.appendChild(toggle);

  const form = document.createElement("div");
  form.className = "secret-inline-form hidden";
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = `nome, es. ${opt.id.replace(/_/g, ".")}`;
  nameInput.setAttribute("aria-label", "Nome del segreto nel vault");
  const valueInput = document.createElement("input");
  valueInput.type = "password";
  valueInput.autocomplete = "new-password";
  valueInput.placeholder = "valore";
  valueInput.setAttribute("aria-label", "Valore del segreto");
  const save = document.createElement("button");
  save.type = "button";
  save.className = "btn-ok";
  save.textContent = "Salva e usa";
  form.append(nameInput, valueInput, save);
  wrap.appendChild(form);

  toggle.addEventListener("click", () => {
    form.classList.toggle("hidden");
    if (!form.classList.contains("hidden")) {
      nameInput.focus();
    }
  });
  save.addEventListener("click", async () => {
    const name = nameInput.value.trim();
    const value = valueInput.value;
    if (!name || !value) {
      showNotice("Servono nome e valore del segreto.", { kind: "error" });
      return;
    }
    save.disabled = true;
    try {
      const ref = name.startsWith("vault://") ? name : `vault://${name}`;
      const result = await apiJson("/api/vault/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref, value })
      });
      valueInput.value = "";
      const savedRef = result?.entry?.ref || ref;
      await loadVaultState();
      const option = document.createElement("option");
      option.value = savedRef;
      option.textContent = savedRef;
      if (![...vaultSelect.options].some(item => item.value === savedRef)) {
        vaultSelect.appendChild(option);
      }
      vaultSelect.value = savedRef;
      sourceSelect.value = "vault";
      sourceSelect.dispatchEvent(new Event("change"));
      row.dataset.secretDirty = "true";
      form.classList.add("hidden");
      showNotice(`Segreto salvato nel vault (${savedRef}). Premi Salva Opzioni per usarlo.`, { kind: "success", timeoutMs: 6000 });
    } catch (error) {
      showNotice(`Segreto non salvato.\n${error.message}`, { kind: "error", actions: noticeActionsForError(error.message) });
    } finally {
      save.disabled = false;
    }
  });
  return wrap;
}

function renderOptionGroup(container, title, description, options) {
  if (!options.length) {
    return;
  }

  const section = document.createElement("section");
  section.className = "option-group";

  const heading = document.createElement("h4");
  heading.className = "option-group-title";
  heading.textContent = title;
  section.appendChild(heading);

  if (description) {
    const descriptionNode = document.createElement("p");
    descriptionNode.className = "option-group-description muted";
    descriptionNode.textContent = description;
    section.appendChild(descriptionNode);
  }

  const body = document.createElement("div");
  body.className = "option-group-body";
  for (const opt of options) {
    body.appendChild(createOptionRow(opt));
  }

  section.appendChild(body);
  container.appendChild(section);
}

function appendPreviewField(container, label, previewValue, fullValue) {
  const previewText = toDisplayText(previewValue);
  const fullText = toDisplayText(fullValue);
  if (!previewText && !fullText) {
    return;
  }

  const block = document.createElement("div");
  block.className = "message-block";

  const blockLabel = document.createElement("div");
  blockLabel.className = "message-label";
  blockLabel.textContent = label;
  block.appendChild(blockLabel);

  const previewPre = document.createElement("pre");
  previewPre.className = "message-preview";
  previewPre.textContent = previewText || fullText;
  block.appendChild(previewPre);

  if (fullText && fullText !== previewText) {
    const details = document.createElement("details");
    details.className = "message-details";
    const summary = document.createElement("summary");
    summary.textContent = "Mostra testo completo";
    details.appendChild(summary);

    const fullPre = document.createElement("pre");
    fullPre.className = "message-full";
    fullPre.textContent = fullText;
    details.appendChild(fullPre);
    block.appendChild(details);
  }

  container.appendChild(block);
}

function appendPreviewBlocks(container, fields) {
  if (!fields || typeof fields !== "object") {
    return;
  }

  const predefined = [
    { preview: "memory_preview", full: "memory_full", label: "Memoria" },
    { preview: "context_preview", full: "context_full", label: "Contesto" },
    { preview: "query_preview", full: "query_full", label: "Query" },
    { preview: "top_entry_preview", full: "top_entry_full", label: "Top risultato memoria" }
  ];
  const used = new Set();

  for (const item of predefined) {
    if (fields[item.preview] !== undefined || fields[item.full] !== undefined) {
      appendPreviewField(container, item.label, fields[item.preview], fields[item.full]);
      used.add(item.preview);
      used.add(item.full);
    }
  }

  for (const [key, value] of Object.entries(fields)) {
    if (!key.endsWith("_preview") || used.has(key)) {
      continue;
    }
    const fullKey = key.replace(/_preview$/, "_full");
    const label = key.replace(/_preview$/, "").replace(/_/g, " ");
    appendPreviewField(container, label, value, fields[fullKey]);
    used.add(key);
    used.add(fullKey);
  }
}

function rowFor(entry) {
  const tr = document.createElement("tr");
  const level = entry.level || "INFO";
  const fields = entry.fields || {};
  const tags = entry.tags || [];

  const timeTd = document.createElement("td");
  timeTd.textContent = formatTimestamp(entry.timestamp);
  applyTooltip(timeTd, entry.timestamp || "Timestamp stimato dalla dashboard");

  const levelTd = document.createElement("td");
  const levelBadge = document.createElement("span");
  levelBadge.className = `badge lvl-${level}`;
  levelBadge.textContent = level;
  applyTooltip(levelBadge, levelTooltip(level));
  levelTd.appendChild(levelBadge);

  const eventTd = document.createElement("td");
  eventTd.textContent = entry.event || "log.line";

  const channelTd = document.createElement("td");
  const channelWrap = document.createElement("div");
  channelWrap.className = "channel-cell";
  const channelValue = String(entry.channel || "stdout").toLowerCase();
  const channelChip = document.createElement("span");
  channelChip.className = `channel-chip ${channelValue}`;
  channelChip.textContent = channelValue.toUpperCase();
  applyTooltip(channelChip, channelTooltip(channelValue));
  channelWrap.appendChild(channelChip);
  const sourceChip = document.createElement("span");
  sourceChip.className = "source-chip";
  const sourceScope = sourceScopeLabel({ tags, channel: channelValue, path: entry.source_path });
  sourceChip.textContent = sourceScope;
  applyTooltip(sourceChip, sourceScopeTooltip(sourceScope));
  channelWrap.appendChild(sourceChip);
  channelTd.appendChild(channelWrap);

  const msgTd = document.createElement("td");
  const msgWrap = document.createElement("div");
  msgWrap.className = "message-cell";
  const msgText = document.createElement("div");
  msgText.className = "message-main";
  msgText.textContent = entryDisplayMessage(entry);
  msgWrap.appendChild(msgText);
  if (!isDbQueryEvent(entry)) {
    appendPreviewBlocks(msgWrap, fields);
  }
  msgTd.appendChild(msgWrap);

  const metaTd = document.createElement("td");
  const meta = entryMetaPayload(entry);
  const clean = Object.fromEntries(
    Object.entries(meta).filter(([, v]) => v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))
  );
  const pre = document.createElement("pre");
  pre.className = "meta-json";
  pre.textContent = JSON.stringify(clean, null, 2);
  metaTd.appendChild(pre);

  tr.appendChild(timeTd);
  tr.appendChild(levelTd);
  tr.appendChild(eventTd);
  tr.appendChild(channelTd);
  tr.appendChild(msgTd);
  tr.appendChild(metaTd);
  return tr;
}

function clearAdvancedLogs() {
  while (logBody.firstChild) {
    logBody.removeChild(logBody.firstChild);
  }
}

function appendAdvancedEntries(entries, { prepend = false } = {}) {
  const frag = document.createDocumentFragment();
  for (const entry of entries) {
    frag.appendChild(rowFor(entry));
  }
  if (prepend) {
    logBody.prepend(frag);
    return;
  }
  logBody.appendChild(frag);
}

function renderAdvancedEntriesForService(serviceId) {
  const state = getServiceState(serviceId);
  const entries = filteredEntries(state.entries || []);
  clearAdvancedLogs();
  appendAdvancedEntries(entries);
}

async function fetchDashboardSessionToken(force = false) {
  if (dashboardSessionToken && !force) {
    return dashboardSessionToken;
  }
  if (!dashboardSessionTokenRequest || force) {
    dashboardSessionTokenRequest = fetch("/api/session", {
      headers: { "X-Requested-With": DASHBOARD_REQUESTED_WITH },
      credentials: "same-origin",
      cache: "no-store"
    })
      .then(async response => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload.token) {
          throw new Error(payload?.detail || `HTTP ${response.status}`);
        }
        dashboardSessionToken = String(payload.token);
        return dashboardSessionToken;
      })
      .finally(() => {
        dashboardSessionTokenRequest = null;
      });
  }
  return dashboardSessionTokenRequest;
}

async function dashboardRequestOptions(options = undefined, forceToken = false) {
  const merged = { ...(options || {}) };
  const headers = new Headers(merged.headers || {});
  headers.set("X-Requested-With", DASHBOARD_REQUESTED_WITH);
  const method = String(merged.method || "GET").toUpperCase();
  if (UNSAFE_HTTP_METHODS.has(method)) {
    headers.set("X-Dashboard-Token", await fetchDashboardSessionToken(forceToken));
  }
  merged.headers = headers;
  merged.credentials = "same-origin";
  return merged;
}

async function apiJson(url, options = undefined) {
  let response = await fetch(url, await dashboardRequestOptions(options));
  let payload = await response.json().catch(() => ({}));
  if (response.status === 403 && payload?.code === "csrf_token_invalid") {
    // The dashboard restarted and issued a new session token: refresh it once.
    response = await fetch(url, await dashboardRequestOptions(options, true));
    payload = await response.json().catch(() => ({}));
  }
  if (!response.ok) {
    const detail = payload?.detail || payload?.message || `HTTP ${response.status}`;
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  return payload;
}

async function loadMemoryAdminSummary(serviceId) {
  if (!supportsMemoryAdmin(serviceId)) {
    return;
  }
  const state = getMemoryAdminState(serviceId);
  try {
    const payload = await apiJson(`/api/services/${serviceId}/memory-admin/summary`);
    state.summary = payload.summary || null;
    state.summaryError = "";
  } catch (error) {
    state.summary = null;
    state.summaryError = error.message;
  }
}

async function loadMemoryAdminAudit(serviceId) {
  if (!supportsMemoryAdmin(serviceId)) {
    return;
  }
  const state = getMemoryAdminState(serviceId);
  const filters = state.audit?.filters || {};
  const params = new URLSearchParams();
  params.set("limit", String(clampLimitValue(state.audit?.limit, 50)));
  if (filters.action) params.set("action", filters.action);
  if (filters.actor) params.set("actor", filters.actor);
  if (filters.reason) params.set("reason", filters.reason);
  if (filters.since) params.set("since", filters.since);

  try {
    const payload = await apiJson(`/api/services/${serviceId}/memory-admin/audit?${params.toString()}`);
    state.audit = payload.audit || { count: 0, limit: 50, filters: {}, items: [] };
    state.auditError = "";
  } catch (error) {
    state.audit = {
      ...(state.audit || {}),
      count: 0,
      items: []
    };
    state.auditError = error.message;
  }
}

async function loadMemoryAdminProjects(serviceId) {
  if (!supportsMemoryAdmin(serviceId)) {
    return;
  }
  const state = getMemoryAdminState(serviceId);
  const params = new URLSearchParams();
  params.set("limit", String(clampLimitValue(state.projects?.limit, 200)));

  try {
    const payload = await apiJson(`/api/services/${serviceId}/memory-admin/projects?${params.toString()}`);
    state.projects = { ...(payload.projects || { count: 0, items: [] }), limit: clampLimitValue(state.projects?.limit, 200) };
    state.projectsError = "";
  } catch (error) {
    state.projects = {
      ...(state.projects || {}),
      count: 0,
      items: []
    };
    state.projectsError = error.message;
  }
}

async function loadMemoryAdminAll(serviceId) {
  if (!supportsMemoryAdmin(serviceId)) {
    return;
  }
  await Promise.all([
    loadMemoryAdminSummary(serviceId),
    loadMemoryAdminAudit(serviceId),
    loadMemoryAdminProjects(serviceId)
  ]);
}

async function loadDashboardStatus() {
  const payload = await apiJson("/api/dashboard/status");
  dashboardStatus = payload || { pid: null };
  dashboardPidText.textContent = `stack local-mcp · dashboard PID ${dashboardStatus.pid || "n/d"}`;
}

function applyDashboardOverview(payload) {
  dashboardStatus = {
    pid: payload?.pid || null,
    service_count: payload?.service_count || services.length,
    evaluated_at: payload?.evaluated_at || null
  };
  dashboardPidText.textContent = `stack local-mcp · dashboard PID ${dashboardStatus.pid || "n/d"}`;
  if (payload?.service_visibility) {
    dashboardSettings = {
      ...dashboardSettings,
      service_visibility: { ...dashboardSettings.service_visibility, ...payload.service_visibility }
    };
  }

  const overviewById = new Map((payload?.services || []).map(item => [item.service_id, item]));
  services = services
    .map(service => {
      const overview = overviewById.get(service.id);
      if (!overview) {
        return {
          ...service,
          visible: dashboardSettings.service_visibility[service.id] ?? service.visible ?? true
        };
      }
      statusByService.set(service.id, overview.runtime || getRuntimeStatus(service.id));
      metricsByService.set(service.id, overview.metrics || getServiceMetrics(service.id));
      alertsByService.set(service.id, overview.alerts || getServiceAlerts(service.id));
      const state = getServiceState(service.id);
      state.entries = Array.isArray(overview.entries) ? overview.entries : [];
      return {
        ...service,
        visible: dashboardSettings.service_visibility[service.id] ?? service.visible ?? true
      };
    })
    .sort(compareServices);
}

async function refreshDashboardOverview({ tail = 2000, recentCount = 1 } = {}) {
  const payload = await apiJson(`/api/dashboard/overview?tail=${tail}&recent_count=${recentCount}`);
  applyDashboardOverview(payload);
}

async function loadDashboardSettings() {
  const payload = await apiJson("/api/settings");
  dashboardSettings = {
    preferences: { ...dashboardSettings.preferences, ...(payload.preferences || {}) },
    service_visibility: { ...(payload.service_visibility || {}) }
  };
  services = services.map(service => ({
    ...service,
    visible: dashboardSettings.service_visibility[service.id] ?? service.visible ?? true
  }));
  tailInput.value = String(currentRecentRowsLimit());
}

async function loadVaultState() {
  const payload = await apiJson("/api/vault");
  vaultState = {
    initialized: Boolean(payload.initialized),
    unlocked: Boolean(payload.unlocked),
    entry_count: Number(payload.entry_count || 0),
    auto_lock_seconds: Number(payload.auto_lock_seconds || 0),
    auto_lock_in_seconds: payload.auto_lock_in_seconds == null ? null : Number(payload.auto_lock_in_seconds),
    entries: Array.isArray(payload.entries) ? payload.entries : [],
    ref_usage: payload.ref_usage && typeof payload.ref_usage === "object" ? payload.ref_usage : {}
  };
  renderDbTargetsPanel();
  renderVaultPill();
}

function showNotice(message, { kind = "error", actions = [], timeoutMs = 0 } = {}) {
  const text = String(message || "");
  if (!globalNotices || !text) {
    return;
  }
  for (const existing of [...globalNotices.children]) {
    if (existing.dataset.message === text) {
      existing.remove();
    }
  }
  const box = document.createElement("div");
  box.className = `global-notice global-notice-${kind}`;
  box.setAttribute("role", kind === "error" ? "alert" : "status");
  box.dataset.message = text;
  const body = document.createElement("div");
  body.className = "global-notice-text";
  body.textContent = text;
  const actionsWrap = document.createElement("div");
  actionsWrap.className = "global-notice-actions";
  for (const action of actions) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", async () => {
      box.remove();
      await action.run();
    });
    actionsWrap.appendChild(button);
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "global-notice-close";
  close.setAttribute("aria-label", "Chiudi avviso");
  close.textContent = "×";
  close.addEventListener("click", () => box.remove());
  actionsWrap.appendChild(close);
  box.append(body, actionsWrap);
  globalNotices.prepend(box);
  while (globalNotices.children.length > 4) {
    globalNotices.lastElementChild.remove();
  }
  if (timeoutMs) {
    window.setTimeout(() => box.remove(), timeoutMs);
  }
}

async function openVaultSettings() {
  await toggleSettingsPanel(true);
  setSettingsTab("vault");
}

async function openAdvancedOptions(serviceId) {
  await openAdvanced(serviceId);
  setAdvancedTab("options");
  advancedPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function noticeActionsForError(message, serviceId = "") {
  const text = String(message || "");
  if (/vault bloccato|vault is locked/i.test(text)) {
    return [{ label: "Sblocca vault", run: openVaultSettings }];
  }
  if (/vault non inizializzato|not initialized/i.test(text)) {
    return [{ label: "Apri vault", run: openVaultSettings }];
  }
  if (serviceId && /opzioni obbligatorie mancanti|missing required option/i.test(text)) {
    return [{ label: "Apri opzioni", run: () => openAdvancedOptions(serviceId) }];
  }
  return [];
}

function renderVaultPill() {
  if (!vaultPill) {
    return;
  }
  const state = vaultState || {};
  let label = "Vault bloccato · sblocca";
  let tone = "vault-pill-locked";
  if (!state.initialized) {
    label = "Vault da inizializzare";
    tone = "vault-pill-warn";
  } else if (state.unlocked) {
    const minutes = state.auto_lock_in_seconds ? Math.max(1, Math.ceil(state.auto_lock_in_seconds / 60)) : null;
    label = minutes ? `Vault sbloccato · si blocca fra ${minutes} min` : "Vault sbloccato";
    tone = "vault-pill-ok";
  }
  vaultPill.textContent = label;
  vaultPill.className = `vault-pill ${tone}`;
  vaultPill.title = "Apri il vault";
}

async function refreshVaultPill() {
  // Status only: it does not touch the vault's auto-lock timer, nor re-render other panels.
  try {
    const payload = await apiJson("/api/vault");
    vaultState = {
      ...(vaultState || {}),
      initialized: Boolean(payload.initialized),
      unlocked: Boolean(payload.unlocked),
      entry_count: Number(payload.entry_count || 0),
      auto_lock_in_seconds: payload.auto_lock_in_seconds == null ? null : Number(payload.auto_lock_in_seconds)
    };
  } catch {
    return;
  }
  renderVaultPill();
}

function setSettingsFlash(message, kind = "info", ref = "") {
  settingsFlashState = {
    message: String(message || ""),
    kind: String(kind || "info"),
    ref: String(ref || "")
  };
  renderSettingsFlash();
}

function clearSettingsFlash() {
  settingsFlashState = null;
  renderSettingsFlash();
}

function renderSettingsFlash() {
  if (!settingsFlash) {
    return;
  }
  if (!settingsFlashState || !settingsFlashState.message) {
    settingsFlash.className = "settings-flash hidden";
    settingsFlash.innerHTML = "";
    return;
  }
  const tone = settingsFlashState.kind || "info";
  settingsFlash.className = `settings-flash settings-flash-${tone}`;
  const refBlock = settingsFlashState.ref
    ? `<div class="settings-flash-ref"><code>${escapeHtml(settingsFlashState.ref)}</code><button type="button" data-settings-copy-ref="${escapeHtml(settingsFlashState.ref)}">Copia ref</button></div>`
    : "";
  settingsFlash.innerHTML = `
    <div class="settings-flash-message">${escapeHtml(settingsFlashState.message)}</div>
    ${refBlock}
  `;
  const copyBtn = settingsFlash.querySelector("[data-settings-copy-ref]");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      await copyToClipboard(settingsFlashState.ref);
      setSettingsFlash("Ref copiato negli appunti.", "success", settingsFlashState.ref);
    });
  }
}

function setSettingsTab(tabId) {
  settingsActiveTab = ["services", "dashboard", "vault"].includes(tabId) ? tabId : "services";
  const isServices = settingsActiveTab === "services";
  const isDashboard = settingsActiveTab === "dashboard";
  const isVault = settingsActiveTab === "vault";

  settingsServicesTabBtn.classList.toggle("active", isServices);
  settingsServicesTabBtn.setAttribute("aria-selected", String(isServices));
  settingsDashboardTabBtn.classList.toggle("active", isDashboard);
  settingsDashboardTabBtn.setAttribute("aria-selected", String(isDashboard));
  settingsVaultTabBtn.classList.toggle("active", isVault);
  settingsVaultTabBtn.setAttribute("aria-selected", String(isVault));

  settingsServicesView.classList.toggle("hidden", !isServices);
  settingsDashboardView.classList.toggle("hidden", !isDashboard);
  settingsVaultView.classList.toggle("hidden", !isVault);
}

async function copyToClipboard(text) {
  const value = String(text || "");
  if (!value) {
    return;
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const input = document.createElement("textarea");
  input.value = value;
  document.body.appendChild(input);
  input.select();
  document.execCommand("copy");
  document.body.removeChild(input);
}

function formatVaultRefUsage(item) {
  if (item?.target_id) {
    const field = item.field_id && item.field_id !== "connection" ? `.${item.field_id}` : "";
    return `DB target ${item.target_id}${field}`;
  }
  if (item?.service_id && item?.option_id) {
    return `${item.service_id}.${item.option_id}`;
  }
  return String(item?.service_id || item?.option_id || "n/d");
}

function renderVaultPanel() {
  vaultStatusCard.innerHTML = "";
  vaultControls.innerHTML = "";
  vaultEntries.innerHTML = "";

  const statusBits = [
    `Stato: ${vaultState.initialized ? (vaultState.unlocked ? "Unlocked" : "Locked") : "Non inizializzato"}`,
    `Secret salvati: ${vaultState.entry_count || 0}`,
    `Auto-lock: ${vaultState.auto_lock_seconds ? `${Math.round(vaultState.auto_lock_seconds / 60)} min` : "off"}`
  ];
  vaultStatusCard.innerHTML = `
    <div class="vault-status-title">Local Vault</div>
    <div class="vault-status-meta">${escapeHtml(statusBits.join(" | "))}</div>
    <div class="vault-status-hint">I secret restano cifrati su disco. Dopo un restart dashboard non devi reinserirli: basta sbloccare il vault e i riferimenti ${"`vault://...`"} tornano utilizzabili nelle opzioni MCP.</div>
  `;

  if (!vaultState.initialized) {
    const row = document.createElement("div");
    row.className = "vault-inline-form";
    row.innerHTML = `
      <input id="vaultInitPassphrase" type="password" placeholder="passphrase Local Vault (min 12 caratteri)" autocomplete="new-password">
      <button id="vaultInitBtn" class="btn-ok">Inizializza Local Vault</button>
    `;
    vaultControls.appendChild(row);
    row.querySelector("#vaultInitBtn").addEventListener("click", initializeVault);
    return;
  }

  if (!vaultState.unlocked) {
    const row = document.createElement("div");
    row.className = "vault-inline-form";
    row.innerHTML = `
      <input id="vaultUnlockPassphrase" type="password" placeholder="passphrase Local Vault" autocomplete="current-password">
      <button id="vaultUnlockBtn" class="btn-ok">Unlock Local Vault</button>
    `;
    vaultControls.appendChild(row);
    row.querySelector("#vaultUnlockBtn").addEventListener("click", unlockVault);
  } else {
    const editing = Boolean(vaultEditingRef);
    const tools = document.createElement("div");
    tools.className = "vault-tool-stack";
    tools.innerHTML = `
      <div class="vault-inline-form vault-inline-form-wide">
        <input id="vaultEntryRef" type="text" placeholder="es. db.prod.connection_string" value="${escapeHtml(vaultEditingRef)}" ${editing ? "readonly" : ""}>
        <input id="vaultEntryValue" type="password" placeholder="${editing ? "nuovo valore secret" : "valore secret"}" autocomplete="new-password">
        <button id="vaultSaveEntryBtn" class="btn-ok">${editing ? "Aggiorna secret" : "Salva nel Local Vault"}</button>
        ${editing ? '<button id="vaultCancelEditBtn" type="button">Annulla modifica</button>' : ""}
        <button id="vaultLockBtn">Lock Local Vault</button>
      </div>
      <div class="option-hint">Stai salvando nel Local Vault della dashboard. Inserisci un nome logico, salva la chiave e usa poi il ref mostrato sotto o nella lista. Il valore non verra' mai mostrato di nuovo in chiaro.</div>
    `;
    vaultControls.appendChild(tools);
    tools.querySelector("#vaultSaveEntryBtn").addEventListener("click", saveVaultEntry);
    tools.querySelector("#vaultCancelEditBtn")?.addEventListener("click", () => {
      vaultEditingRef = "";
      renderVaultPanel();
    });
    tools.querySelector("#vaultLockBtn").addEventListener("click", lockVault);
  }

  const list = document.createElement("div");
  list.className = "vault-entry-list";

  if (!vaultState.entries.length) {
    const empty = document.createElement("div");
    empty.className = "muted vault-empty-state";
    empty.textContent = vaultState.unlocked ? "Nessun secret salvato nel Local Vault." : "Sblocca il Local Vault per gestire e usare i riferimenti salvati.";
    list.appendChild(empty);
  } else {
    for (const entry of vaultState.entries) {
      const usage = Array.isArray(vaultState.ref_usage?.[entry.ref]) ? vaultState.ref_usage[entry.ref] : [];
      const usageText = usage.length
        ? `Usato da: ${usage.map(formatVaultRefUsage).join(", ")}`
        : "Non ancora referenziato da nessun servizio.";
      const row = document.createElement("div");
      row.className = "vault-entry-row";
      row.innerHTML = vaultState.unlocked
        ? `
        <div class="vault-entry-main">
          <div class="vault-entry-ref">${escapeHtml(entry.ref)}</div>
          <div class="vault-entry-meta">Aggiornato ${escapeHtml(formatTimestamp(entry.updated_at) || "n/d")}</div>
          <div class="vault-entry-usage">${escapeHtml(usageText)}</div>
        </div>
        <div class="vault-entry-actions">
          <button type="button" data-vault-copy="${escapeHtml(entry.ref)}">Copia ref</button>
          <button type="button" data-vault-edit="${escapeHtml(entry.ref)}">Modifica</button>
          <button type="button" class="btn-warn" data-vault-delete="${escapeHtml(entry.ref)}">Elimina</button>
        </div>
      `
        : `
        <div class="vault-entry-main">
          <div class="vault-entry-ref">${escapeHtml(entry.ref)}</div>
        </div>
        <div class="vault-entry-actions">
          <button type="button" data-vault-copy="${escapeHtml(entry.ref)}">Copia ref</button>
        </div>
      `;
      row.querySelector("[data-vault-copy]").addEventListener("click", async () => {
        await copyToClipboard(entry.ref);
        setSettingsFlash("Ref copiato negli appunti.", "success", entry.ref);
      });
      row.querySelector("[data-vault-edit]")?.addEventListener("click", () => {
        vaultEditingRef = entry.ref;
        renderVaultPanel();
        document.getElementById("vaultEntryValue")?.focus();
      });
      row.querySelector("[data-vault-delete]")?.addEventListener("click", () => deleteVaultEntry(entry.ref));
      list.appendChild(row);
    }
  }

  vaultEntries.appendChild(list);
}

async function initializeVault() {
  const input = document.getElementById("vaultInitPassphrase");
  const passphrase = String(input?.value || "");
  if (passphrase.length < 12) {
    window.alert("La passphrase del vault deve avere almeno 12 caratteri.");
    return;
  }
  try {
    await apiJson("/api/vault/init", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passphrase })
    });
    await loadVaultState();
    renderVaultPanel();
    renderDbTargetsPanel();
    setSettingsFlash("Local Vault inizializzato e sbloccato.", "success");
    if (advancedServiceId) {
      await loadServiceOptions(advancedServiceId);
      renderOptionsForm(advancedServiceId);
    }
  } catch (error) {
    setSettingsFlash(`Errore inizializzazione Local Vault: ${error.message}`, "error");
  }
}

async function unlockVault() {
  const input = document.getElementById("vaultUnlockPassphrase");
  const passphrase = String(input?.value || "");
  if (!passphrase) {
    window.alert("Inserisci la passphrase del vault.");
    return;
  }
  try {
    await apiJson("/api/vault/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passphrase })
    });
    await loadVaultState();
    renderVaultPanel();
    renderDbTargetsPanel();
    setSettingsFlash("Local Vault sbloccato. I riferimenti salvati sono di nuovo utilizzabili.", "success");
    if (advancedServiceId) {
      await loadServiceOptions(advancedServiceId);
      renderOptionsForm(advancedServiceId);
    }
  } catch (error) {
    setSettingsFlash(`Errore sblocco Local Vault: ${error.message}`, "error");
  }
}

async function lockVault() {
  try {
    await apiJson("/api/vault/lock", { method: "POST" });
    await loadVaultState();
    renderVaultPanel();
    renderDbTargetsPanel();
    setSettingsFlash("Local Vault bloccato.", "info");
    if (advancedServiceId) {
      await loadServiceOptions(advancedServiceId);
      renderOptionsForm(advancedServiceId);
    }
  } catch (error) {
    setSettingsFlash(`Errore lock Local Vault: ${error.message}`, "error");
  }
}

async function saveVaultEntry() {
  const refInput = document.getElementById("vaultEntryRef");
  const valueInput = document.getElementById("vaultEntryValue");
  const ref = String(refInput?.value || "");
  const value = String(valueInput?.value || "");
  if (!ref.trim() || !value) {
    window.alert("Inserisci sia il riferimento sia il valore del secret.");
    return;
  }
  const normalizedCandidate = ref.trim().startsWith("vault://") ? ref.trim().slice("vault://".length).trim() : ref.trim();
  const isExistingRef = vaultState.entries.some(entry => entry.ref === `vault://${normalizedCandidate}`);
  if (!isExistingRef && !LOCAL_VAULT_REF_NAME_PATTERN.test(normalizedCandidate)) {
    setSettingsFlash(
      "Invalid vault reference name. Use letters, digits, underscore or hyphen, with single dots as separators; no spaces, slashes or colons. Example: db.prod.connection_string",
      "error"
    );
    return;
  }
  try {
    const payload = await apiJson("/api/vault/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref, value })
    });
    vaultState = {
      initialized: Boolean(payload.vault?.initialized),
      unlocked: Boolean(payload.vault?.unlocked),
      entry_count: Number(payload.vault?.entry_count || 0),
      auto_lock_seconds: Number(payload.vault?.auto_lock_seconds || 0),
      entries: Array.isArray(payload.vault?.entries) ? payload.vault.entries : vaultState.entries,
      ref_usage: payload.vault?.ref_usage && typeof payload.vault.ref_usage === "object" ? payload.vault.ref_usage : {}
    };
    const normalizedRef = String(payload.entry?.ref || ref).trim();
    vaultEditingRef = "";
    if (refInput) {
      refInput.value = normalizedRef;
    }
    if (valueInput) {
      valueInput.value = "";
    }
    renderVaultPanel();
    renderDbTargetsPanel();
    setSettingsFlash("Secret salvato nel Local Vault.", "success", normalizedRef);
    if (advancedServiceId) {
      await loadServiceOptions(advancedServiceId);
      renderOptionsForm(advancedServiceId);
    }
  } catch (error) {
    setSettingsFlash(`Errore salvataggio Local Vault: ${error.message}`, "error");
  }
}

async function deleteVaultEntry(ref) {
  const usage = Array.isArray(vaultState.ref_usage?.[ref]) ? vaultState.ref_usage[ref] : [];
  const suffix = usage.length ? `\n\nAttenzione: il ref e' usato da ${usage.map(formatVaultRefUsage).join(", ")}` : "";
  if (!window.confirm(`Eliminare ${ref} dal Local Vault?${suffix}`)) {
    return;
  }
  try {
    const payload = await apiJson(`/api/vault/entries?ref=${encodeURIComponent(ref)}`, { method: "DELETE" });
    vaultState = {
      initialized: Boolean(payload.vault?.initialized),
      unlocked: Boolean(payload.vault?.unlocked),
      entry_count: Number(payload.vault?.entry_count || 0),
      auto_lock_seconds: Number(payload.vault?.auto_lock_seconds || 0),
      entries: Array.isArray(payload.vault?.entries) ? payload.vault.entries : [],
      ref_usage: payload.vault?.ref_usage && typeof payload.vault.ref_usage === "object" ? payload.vault.ref_usage : {}
    };
    renderVaultPanel();
    renderDbTargetsPanel();
    setSettingsFlash("Secret eliminato dal Local Vault.", "success");
    if (advancedServiceId) {
      await loadServiceOptions(advancedServiceId);
      renderOptionsForm(advancedServiceId);
    }
  } catch (error) {
    setSettingsFlash(`Errore eliminazione Local Vault: ${error.message}`, "error");
  }
}

function renderSettingsPanel() {
  settingsServicesList.innerHTML = "";
  settingsPreferencesForm.innerHTML = "";

  const sortedServices = [...services].sort((left, right) =>
    String(left.name || left.id).localeCompare(String(right.name || right.id))
  );
  for (const service of sortedServices) {
    const row = document.createElement("div");
    row.className = "settings-row";
    row.innerHTML = `
      <div class="settings-row-head">
        <div>
          <div class="settings-row-title">${escapeHtml(service.name)}</div>
          <div class="settings-row-meta">${escapeHtml(serviceGroupLabel(service))} | ${service.control?.port ? `Port ${escapeHtml(service.control.port)}` : "Port n/d"}</div>
        </div>
      </div>
    `;

    const toggle = document.createElement("label");
    toggle.className = "settings-toggle";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.serviceVisibility = service.id;
    input.checked = isServiceVisible(service);
    const text = document.createElement("span");
    text.textContent = "Visibile in dashboard";
    toggle.appendChild(input);
    toggle.appendChild(text);
    row.appendChild(toggle);
    settingsServicesList.appendChild(row);
  }

  const preferenceDefinitions = [
    {
      id: "refresh_interval_sec",
      label: "Intervallo refresh",
      type: "select",
      options: [
        { value: "0", label: "Manuale" },
        { value: "5", label: "5s" },
        { value: "10", label: "10s" },
        { value: "30", label: "30s" }
      ],
      hint: "Aggiornamento automatico della dashboard."
    },
    {
      id: "show_stopped_services",
      label: "Mostra servizi spenti",
      type: "boolean",
      hint: "Se OFF, in home restano visibili solo i servizi attivi."
    },
    {
      id: "default_advanced_tab",
      label: "Tab iniziale pannello avanzato",
      type: "select",
      options: [
        { value: "automatic", label: "Automatico" },
        { value: "options", label: "Opzioni" },
        { value: "logs", label: "Log" },
        { value: "inspector", label: "Inspector" }
      ],
      hint: "Tab aperta di default quando entri nel pannello avanzato."
    },
    {
      id: "service_order",
      label: "Ordine servizi",
      type: "select",
      options: [
        { value: "manual", label: "Manuale" },
        { value: "group", label: "Per gruppo" },
        { value: "status", label: "Per stato" }
      ],
      hint: "Ordine delle card in home."
    },
    {
      id: "show_alerts_in_home",
      label: "Mostra alert in home",
      type: "boolean",
      hint: "Mostra badge alert sulle card solo se attivo."
    },
    {
      id: "log_retention_days",
      label: "Retention log dashboard (giorni)",
      type: "integer",
      hint: "Pruning automatico dei log più vecchi."
    },
    {
      id: "recent_rows_limit",
      label: "Massimo righe recenti in UI",
      type: "integer",
      hint: "Numero di righe recenti caricate nella home e nello stream live."
    },
    {
      id: "vault_auto_lock_minutes",
      label: "Vault auto-lock",
      type: "select",
      options: [
        { value: "0", label: "Off" },
        { value: "5", label: "5 min" },
        { value: "15", label: "15 min" },
        { value: "30", label: "30 min" },
        { value: "60", label: "60 min" },
        { value: "120", label: "120 min" }
      ],
      hint: "Locks the Local Vault after this many minutes without vault activity."
    }
  ];

  for (const definition of preferenceDefinitions) {
    const row = document.createElement("div");
    row.className = "settings-row";

    const label = document.createElement("label");
    label.className = "option-label";
    label.htmlFor = `setting-${definition.id}`;
    label.textContent = definition.label;
    row.appendChild(label);

    let input;
    const current = preferenceValue(definition.id, null);
    if (definition.type === "boolean") {
      input = document.createElement("input");
      input.type = "checkbox";
      input.checked = Boolean(current);
    } else if (definition.type === "integer") {
      input = document.createElement("input");
      input.type = "number";
      input.value = String(current ?? "");
      input.min = definition.id === "recent_rows_limit" ? "10" : "1";
      input.max = definition.id === "log_retention_days" ? "365" : "500";
    } else {
      input = document.createElement("select");
      for (const optionDef of definition.options) {
        const option = document.createElement("option");
        option.value = optionDef.value;
        option.textContent = optionDef.label;
        if (String(current ?? "") === optionDef.value) {
          option.selected = true;
        }
        input.appendChild(option);
      }
      if (current !== null && current !== undefined && !definition.options.some(optionDef => optionDef.value === String(current))) {
        const option = document.createElement("option");
        option.value = String(current);
        option.textContent = String(current);
        option.selected = true;
        input.appendChild(option);
      }
    }
    input.id = `setting-${definition.id}`;
    input.dataset.preferenceId = definition.id;
    input.dataset.preferenceType = definition.type;
    row.appendChild(input);

    const hint = document.createElement("div");
    hint.className = "option-hint";
    hint.textContent = definition.hint;
    row.appendChild(hint);

    settingsPreferencesForm.appendChild(row);
  }

  renderSettingsFlash();
  renderDbTargetsPanel();
  renderVaultPanel();
  setSettingsTab(settingsActiveTab);
}

function collectDashboardSettingsPayload() {
  const preferences = {};
  const visibility = {};

  for (const input of settingsPreferencesForm.querySelectorAll("[data-preference-id]")) {
    const key = input.dataset.preferenceId;
    const type = input.dataset.preferenceType;
    if (!key || !type) {
      continue;
    }
    if (type === "boolean") {
      preferences[key] = Boolean(input.checked);
    } else if (type === "integer") {
      preferences[key] = Number(input.value);
    } else {
      preferences[key] = String(input.value || "");
    }
  }

  for (const input of settingsServicesList.querySelectorAll("[data-service-visibility]")) {
    visibility[input.dataset.serviceVisibility] = Boolean(input.checked);
  }

  return { preferences, service_visibility: visibility };
}

function applyDashboardSettingsPayload(payload) {
  dashboardSettings = {
    preferences: { ...dashboardSettings.preferences, ...(payload.preferences || {}) },
    service_visibility: { ...(payload.service_visibility || {}) }
  };
  services = services
    .map(service => ({
      ...service,
      visible: dashboardSettings.service_visibility[service.id] ?? true
    }))
    .sort(compareServices);
  tailInput.value = String(currentRecentRowsLimit());
  scheduleAutoRefresh();
}

async function saveDashboardSettings() {
  saveSettingsBtn.disabled = true;
  try {
    const payload = collectDashboardSettingsPayload();
    const result = await apiJson("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    applyDashboardSettingsPayload(result);
    if (advancedServiceId && !isServiceVisible(services.find(service => service.id === advancedServiceId))) {
      stopAdvancedStream();
      advancedServiceId = null;
      advancedPanel.classList.add("hidden");
    }
    await loadServices();
    await refreshDashboardOverview({ tail: 2000, recentCount: 1 });
    renderSettingsPanel();
    setSettingsFlash("Impostazioni dashboard salvate.", "success");
    renderCards();
  } catch (error) {
    window.alert(`Errore salvataggio impostazioni: ${error.message}`);
  } finally {
    saveSettingsBtn.disabled = false;
  }
}

async function toggleSettingsPanel(forceOpen = null) {
  const shouldOpen = forceOpen === null ? settingsPanel.classList.contains("hidden") : Boolean(forceOpen);
  settingsPanel.classList.toggle("hidden", !shouldOpen);
  if (shouldOpen) {
    try {
      await Promise.all([loadVaultState(), loadDbTargets()]);
    } catch (error) {
      console.error("Settings bootstrap failed", error);
    }
    renderSettingsPanel();
  } else {
    const password = document.getElementById("sqlPassword");
    if (password) password.value = "";
    clearSettingsFlash();
  }
}

function scheduleAutoRefresh() {
  if (refreshTimer) {
    window.clearInterval(refreshTimer);
    refreshTimer = null;
  }
  const interval = currentRefreshIntervalMs();
  if (!interval) {
    return;
  }
  refreshTimer = window.setInterval(() => {
    refreshVaultPill();
    refreshDashboardOverview({ tail: 2000, recentCount: 1 }).then(() => {
      renderCards();
      if (advancedServiceId) {
        const service = services.find(s => s.id === advancedServiceId);
        if (service && isServiceVisible(service)) {
          renderAdvancedMeta(service);
          if (supportsAlerts(service)) {
            renderAlertsForAdvanced(service.id);
          }
        } else {
          stopAdvancedStream();
          advancedServiceId = null;
          advancedPanel.classList.add("hidden");
        }
      }
    });
  }, interval);
}

async function killEmAll() {
  if (!window.confirm("Questo fermerà tutti gli MCP e la dashboard. Continuare?")) {
    return;
  }
  killAllBtn.disabled = true;
  refreshAllBtn.disabled = true;
  stopAdvancedStream();
  try {
    await apiJson("/api/control/kill-all", { method: "POST" });
    dashboardPidText.textContent = `PID: ${dashboardStatus.pid || "n/d"} | arresto in corso`;
    widgetGrid.innerHTML = `<article class="widget-card"><div class="widget-title">Shutdown</div><div class="widget-meta">Kill 'em All eseguito. La dashboard si sta arrestando.</div></article>`;
    advancedPanel.classList.add("hidden");
  } catch (error) {
    killAllBtn.disabled = false;
    refreshAllBtn.disabled = false;
    window.alert(`Kill 'em All fallito: ${error.message}`);
  }
}

function renderCards() {
  widgetGrid.innerHTML = "";
  const visibleServices = [...services].sort(compareServices).filter(service => shouldRenderServiceCard(service));
  if (servicesPill) {
    const runningCount = visibleServices.filter(service => getRuntimeStatus(service.id).running).length;
    servicesPill.textContent = `${runningCount} di ${visibleServices.length} servizi attivi`;
  }

  if (!visibleServices.length) {
    widgetGrid.innerHTML = `<article class="widget-card"><div class="widget-title">Nessun servizio visibile</div><div class="widget-meta">Usa l'icona impostazioni per mostrare servizi o riattivare quelli nascosti.</div></article>`;
    return;
  }

  for (const service of visibleServices) {
    const state = getServiceState(service.id);
    const runtime = getRuntimeStatus(service.id);
    const entries = state.entries || [];
    const last = entries.length > 0 ? entries[0] : null;

    const card = document.createElement("article");
    card.className = "widget-card";
    card.dataset.group = serviceGroup(service);
    if (!runtime.running && runtime.last_error && runtime.last_error !== "status_not_loaded") {
      card.dataset.attention = "true";
    }

    const head = document.createElement("div");
    head.className = "widget-head";
    const alertPayload = getServiceAlerts(service.id);
    const alertStatus = String(alertPayload.status || "ok").toLowerCase();
    const hasVisibleAlert =
      Boolean(preferenceValue("show_alerts_in_home", true)) &&
      supportsAlerts(service) &&
      Number(alertPayload.triggered_count || 0) > 0;
    head.innerHTML = `
      <div>
        <div class="widget-eyebrow">${escapeHtml(serviceGroupLabel(service))}</div>
        <div class="widget-title">${escapeHtml(service.name)}</div>
      </div>
      <div class="status">
        <span class="dot ${runtimeDotClass(runtime, state)}"></span><span>${runtimeLabel(runtime, state)}</span>
        ${hasVisibleAlert ? `<span class="alert-chip ${alertClass(alertStatus)}">${alertLabel(alertStatus)} ${alertPayload.triggered_count || 0}</span>` : ""}
      </div>
    `;

    const meta = document.createElement("div");
    meta.className = "widget-meta widget-meta-stack";
    const endpoint = runtime.port ? `${runtime.host || "127.0.0.1"}:${runtime.port}` : "n/d";
    const pidLabel = runtime.pid ? `PID ${runtime.pid}` : "PID n/d";
    const lastEvent = serviceLatestEventSummary(last);
    const optsCount = service.control?.options_count || 0;
    const lineOne = document.createElement("div");
    lineOne.textContent = `${endpoint} | ${pidLabel}`;
    const lineTwo = document.createElement("div");
    lineTwo.textContent = `Health: ${healthLabel(runtime)} | Opzioni: ${optsCount}`;
    meta.appendChild(lineOne);
    meta.appendChild(lineTwo);
    if (runtime.last_error && runtime.last_error !== "status_not_loaded") {
      const lineThree = document.createElement("div");
      lineThree.className = "widget-error";
      lineThree.textContent = `Errore: ${runtime.last_error}`;
      meta.appendChild(lineThree);
    }

    const metrics = getServiceMetrics(service.id);
    const kpi = document.createElement("div");
    kpi.className = "widget-kpi kpi-tiles";
    kpi.innerHTML = kpiTilesHtml(serviceSummaryLine(service, metrics, runtime));

    const trend = document.createElement("div");
    trend.className = "widget-trend";
    let trendData = metrics.activity_series || [];
    const trendColor = GROUP_TREND_COLORS[serviceGroup(service)] || "#2be4ff";
    if (serviceKind(service) === "db") {
      trendData = metrics.db_row_count_series || [];
    } else if (serviceKind(service) === "rag") {
      trendData = metrics.context_retrieval_series || [];
    }
    trend.innerHTML = sparklineSvg(trendData, trendColor);

    const lastLog = document.createElement("div");
    lastLog.className = "widget-last-log";
    lastLog.textContent = lastEvent;

    const controls = document.createElement("div");
    controls.className = "widget-actions";

    const isRunning = Boolean(runtime.running);
    const toggleBtn = document.createElement("button");
    toggleBtn.textContent = isRunning ? "Stop" : "Start";
    toggleBtn.className = isRunning ? "btn-warn" : "btn-ok";
    toggleBtn.disabled = state.actionBusy || !runtime.control_available;
    toggleBtn.addEventListener("click", () => controlAction(service.id, isRunning ? "stop" : "start"));

    const restartBtn = document.createElement("button");
    restartBtn.textContent = "Restart";
    restartBtn.disabled = state.actionBusy || !runtime.control_available || !isRunning;
    restartBtn.addEventListener("click", () => controlAction(service.id, "restart"));

    const advancedBtn = document.createElement("button");
    advancedBtn.textContent = "Dettagli";
    advancedBtn.addEventListener("click", () => openAdvanced(service.id));

    const clearBtn = document.createElement("button");
    clearBtn.textContent = "Pulisci log";
    clearBtn.disabled = state.actionBusy;
    clearBtn.addEventListener("click", () => clearServiceLogs(service.id));

    controls.appendChild(toggleBtn);
    controls.appendChild(restartBtn);
    controls.appendChild(advancedBtn);
    controls.appendChild(clearBtn);

    card.appendChild(head);
    card.appendChild(meta);
    card.appendChild(kpi);
    card.appendChild(trend);
    card.appendChild(lastLog);
    card.appendChild(controls);
    widgetGrid.appendChild(card);
  }
}

function renderOptionsForm(serviceId) {
  const options = optionsByService.get(serviceId) || [];
  optionsForm.innerHTML = "";

  optionsPanel.classList.remove("hidden");

  if (isSqlMcpService(serviceId)) {
    optionsForm.appendChild(
      createOptionsInfoBanner(
        "Per llm-sql-db-mcp le connessioni DB e le policy per-target si gestiscono solo in DB Targets. Qui restano solo opzioni globali del processo e dell'engine di anonimizzazione."
      )
    );
  }

  if (supportsMemoryAdmin(serviceId)) {
    optionsForm.appendChild(
      createOptionsInfoBanner(
        "Ricerca per significato con Fireworks fireworks/qwen3-embedding-8b (1024 dimensioni): il modello è fissato nel deploy. Il token per i client si genera nel vault con il pulsante qui sotto."
      )
    );
  }

  if (!options.length) {
    const empty = document.createElement("div");
    empty.className = "option-empty muted";
    empty.textContent = "Nessuna opzione configurabile per questo servizio.";
    optionsForm.appendChild(empty);
    return;
  }
  const groups = optionGroupDefinitions(serviceId);
  if (!groups) {
    for (const opt of options) {
      optionsForm.appendChild(createOptionRow(opt));
    }
    return;
  }

  const matched = new Set();
  for (const group of groups) {
    const groupOptions = options.filter(opt => !matched.has(opt.id) && group.match(opt));
    for (const opt of groupOptions) {
      matched.add(opt.id);
    }
    renderOptionGroup(optionsForm, group.title, group.description, groupOptions);
  }

  const remaining = options.filter(opt => !matched.has(opt.id));
  renderOptionGroup(
    optionsForm,
    "Altre opzioni",
    "Altre impostazioni del servizio.",
    remaining
  );
}

function collectOptionsFromForm() {
  const values = {};
  for (const row of optionsForm.querySelectorAll("[data-secret-option='true']")) {
    const optionId = row.dataset.secretOptionId;
    if (!optionId) {
      continue;
    }
    const secretDirty = row.dataset.secretDirty === "true";
    const source = row.querySelector(`[data-option-source="${optionId}"]`)?.value || "session";
    if (source === "vault") {
      const ref = row.querySelector(`[data-option-vault-ref="${optionId}"]`)?.value || "";
      if (String(ref).trim()) {
        values[optionId] = { source: "vault", ref };
      } else if (secretDirty) {
        values[optionId] = { source: "clear" };
      }
      continue;
    }
    const value = row.querySelector(`[data-option-session-value="${optionId}"]`)?.value ?? "";
    if (String(value).trim()) {
      values[optionId] = { source: "session", value };
    } else if (secretDirty) {
      values[optionId] = { source: "clear" };
    }
  }

  const inputs = optionsForm.querySelectorAll("input[data-option-id], select[data-option-id], textarea[data-option-id]");
  for (const el of inputs) {
    const optionId = el.dataset.optionId;
    const type = el.dataset.optionType;
    const isSecret = el.dataset.secret === "true";
    if (!optionId || !type) {
      continue;
    }

    if (type === "boolean") {
      values[optionId] = Boolean(el.checked);
      continue;
    }

    if (type === "integer") {
      if (el.value === "") {
        continue;
      }
      values[optionId] = Number(el.value);
      continue;
    }

    const text = el.value ?? "";

    // Secret string/select: empty means keep current value.
    if (isSecret && !String(text).trim()) {
      continue;
    }

    values[optionId] = text;
  }
  return values;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}

function cloneValue(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function normalizeDbTargetText(value, fallback = "") {
  const text = value === undefined || value === null ? fallback : String(value);
  return text.trim();
}

function normalizeDbTargetEnvironment(value) {
  return normalizeDbTargetText(value, "dev").toLowerCase() || "dev";
}

function normalizeDbTargetStatus(value) {
  const status = normalizeDbTargetText(value, "active").toLowerCase();
  return status === "disabled" ? "disabled" : "active";
}

function buildDbTargetConnectionEnvVar(targetId) {
  const normalized = Array.from(new TextEncoder().encode(normalizeDbTargetText(targetId)),
    byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  return normalized ? `DB_ID_${normalized}_CONNECTION_STRING` : "";
}

function normalizeDbTargetMaxBytes(value = 131072) {
  return value === null || String(value).trim().toLowerCase() === "any" ? null : Number(value);
}

function normalizeDbTargetAllowedTools(value) {
  if (Array.isArray(value)) {
    return [...new Set(value.map(item => normalizeDbTargetText(item)).filter(Boolean))];
  }
  if (typeof value === "string") {
    return [...new Set(value.split(",").map(item => normalizeDbTargetText(item)).filter(Boolean))];
  }
  return [];
}

const DB_TARGET_TOOL_OPTIONS = ["db_target_info", "db_policy_info", "db_read", "db_write"];

function normalizeDbTargetBinding(binding = {}, connectionVaultRef = "") {
  const vaultRef = normalizeDbTargetText(
    binding.vault_ref ?? binding.connection_vault_ref ?? binding.ref ?? connectionVaultRef
  );
  const status = normalizeDbTargetText(binding.status ?? binding.state ?? "");
  const message = normalizeDbTargetText(binding.status_message ?? binding.message ?? "");
  const ready = binding.is_ready ?? binding.ready ?? binding.env_ready ?? binding.vault_ready;
  return {
    source: normalizeDbTargetText(binding.source ?? "", "none").toLowerCase() || "none",
    vault_ref: vaultRef,
    env_var: normalizeDbTargetText(binding.env_var ?? binding.connection_env_var ?? ""),
    is_ready: typeof ready === "boolean" ? ready : Boolean(vaultRef && status !== "blocked"),
    env_ready: Boolean(binding.env_ready ?? binding.runtime_ready ?? false),
    vault_ready: Boolean(binding.vault_ready ?? Boolean(vaultRef)),
    status,
    status_message: message
  };
}

function normalizeDbTargetRecord(raw = {}) {
  const targetId = normalizeDbTargetText(raw.target_id ?? raw.id ?? raw.targetId);
  const environment = normalizeDbTargetEnvironment(raw.environment);
  const policy = raw.policy && typeof raw.policy === "object" ? raw.policy : {};
  const anonymization = raw.anonymization && typeof raw.anonymization === "object" ? raw.anonymization : {};
  const limits = raw.limits && typeof raw.limits === "object" ? raw.limits : {};
  const binding = normalizeDbTargetBinding(
    raw.binding ?? raw.connection_binding ?? raw.connection ?? raw.secret_binding ?? {},
    raw.connection_vault_ref ?? raw.vault_ref ?? raw.connection_ref ?? ""
  );

  return {
    target_id: targetId,
    display_name: normalizeDbTargetText(raw.display_name ?? raw.name ?? targetId),
    environment,
    db_kind: normalizeDbTargetText(raw.db_kind ?? raw.kind ?? "sqlserver", "sqlserver").toLowerCase(),
    status: normalizeDbTargetStatus(raw.status ?? (raw.enabled === false ? "disabled" : "active")),
    connection_vault_ref: normalizeDbTargetText(
      raw.connection_vault_ref ?? raw.vault_ref ?? raw.connection_ref ?? binding.vault_ref
    ),
    connection_env_var: normalizeDbTargetText(
      raw.connection_env_var ?? raw.connection_env ?? binding.env_var ?? buildDbTargetConnectionEnvVar(targetId)
    ),
    read_enabled: Boolean(raw.read_enabled ?? policy.read_enabled ?? raw.readAllowed ?? true),
    write_policy: normalizeDbTargetText(
      raw.write_policy ?? policy.write_policy ?? (raw.write_enabled ?? policy.write_enabled ?? raw.writeAllowed ? "allow" : "deny"),
      "deny"
    ).toLowerCase(),
    write_enabled: Boolean(
      raw.write_enabled ?? policy.effective_write_enabled ?? policy.write_enabled ?? raw.writeAllowed ?? false
    ),
    anonymization_enabled: Boolean(
      raw.anonymization_enabled ?? anonymization.enabled ?? raw.anonymizationEnabled ?? environment === "prod"
    ),
    anonymization_mode: normalizeDbTargetText(
      raw.anonymization_mode ?? anonymization.mode ?? raw.anonymizationMode ?? "off"
    ).toLowerCase(),
    llm_provider: normalizeDbTargetText(
      raw.llm_provider ?? anonymization.provider ?? raw.llmProvider ?? "none"
    ).toLowerCase() || "none",
    llm_model: normalizeDbTargetText(raw.llm_model ?? anonymization.model ?? raw.llmModel ?? ""),
    max_rows: Number.isFinite(Number(raw.max_rows ?? limits.max_rows)) ? Number(raw.max_rows ?? limits.max_rows) : 100,
    max_result_bytes: normalizeDbTargetMaxBytes(Object.hasOwn(raw, "max_result_bytes")
      ? raw.max_result_bytes : limits.max_result_bytes),
    allowed_tools: normalizeDbTargetAllowedTools(raw.allowed_tools ?? raw.allowedTools ?? []),
    binding,
    raw
  };
}

function defaultDbTargetDraft() {
  return normalizeDbTargetRecord({
    target_id: "",
    display_name: "",
    environment: "dev",
    db_kind: "sqlserver",
    status: "disabled",
    connection_vault_ref: "",
    read_enabled: true,
    write_policy: "deny",
    write_enabled: false,
    anonymization_enabled: false,
    anonymization_mode: "off",
    llm_provider: "none",
    llm_model: "",
    max_rows: 100,
    max_result_bytes: 131072,
    allowed_tools: ["db_target_info", "db_policy_info", "db_read", "db_write"]
  });
}

function isDbTargetProd(target) {
  return normalizeDbTargetEnvironment(target?.environment) === "prod";
}

function isDbTargetHardFencedField(fieldId, target) {
  if (!isDbTargetProd(target)) {
    return false;
  }
  return ["write_enabled"].includes(fieldId);
}

function normalizeDbTargetDraft(target) {
  const draft = normalizeDbTargetRecord(target ?? defaultDbTargetDraft());
  if (!draft.target_id) {
    draft.target_id = "";
  }
  draft.display_name = normalizeDbTargetText(draft.display_name, draft.target_id);
  draft.connection_env_var = normalizeDbTargetText(
    draft.connection_env_var || buildDbTargetConnectionEnvVar(draft.target_id)
  );
  draft.allowed_tools = normalizeDbTargetAllowedTools(draft.allowed_tools);
  if (!["allow", "approval_required", "deny"].includes(draft.write_policy)) {
    draft.write_policy = draft.write_enabled ? "allow" : "deny";
  }
  if (isDbTargetProd(draft)) {
    draft.write_policy = "deny";
    draft.write_enabled = false;
  }
  if (!draft.anonymization_enabled) {
    draft.anonymization_mode = "off";
    draft.llm_provider = "none";
    draft.llm_model = "";
  } else if (draft.anonymization_mode === "deterministic") {
    // Deterministic anonymization never calls a provider: nothing to configure.
    draft.llm_provider = "none";
    draft.llm_model = "";
  }
  draft.write_enabled = draft.write_policy === "allow";
  return draft;
}

function summarizeDbTargetBinding(target) {
  const vaultReady =
    Boolean(
      target.connection_vault_ref &&
        vaultState.unlocked &&
        Array.isArray(vaultState.entries) &&
        vaultState.entries.some(entry => entry.ref === target.connection_vault_ref)
    ) || Boolean(target.binding?.vault_ready);
  const envReady = Boolean(target.binding?.env_ready ?? target.binding?.runtime_ready ?? target.connection_env_var);
  const statusMessage =
    target.binding?.status_message ||
    (target.connection_vault_ref
      ? vaultReady
        ? "Riferimento Local Vault pronto."
        : "Riferimento Local Vault presente ma non ancora pronto."
      : "Nessun ref Local Vault configurato.");
  return { vaultReady, envReady, statusMessage };
}

function summarizeDbTargetPolicy(target) {
  return [
    target.read_enabled ? "read ON" : "read OFF",
    `write ${target.write_policy || (target.write_enabled ? "allow" : "deny")}`,
    target.anonymization_enabled ? `anon ${target.anonymization_mode || "on"}` : "anon OFF"
  ].join(" | ");
}

function summarizeDbTargetLimits(target) {
  return `max_rows ${formatNumber(target.max_rows, 0)} | max_bytes ${target.max_result_bytes === null ? "Any" : formatNumber(target.max_result_bytes, 0)}`;
}

function summarizeRuntimeApplyStatus(runtime) {
  const applyStatus = String(runtime?.apply_status || "").trim();
  if (applyStatus === "restart_required") {
    return "Runtime pubblicato: restart richiesto per applicarlo al servizio in esecuzione.";
  }
  if (applyStatus === "applied_on_next_start") {
    return "Runtime pubblicato: verra applicato al prossimo start del servizio.";
  }
  return "Runtime publish status non disponibile.";
}

function getDbTargetDraft() {
  if (dbTargetsState.draft) {
    return dbTargetsState.draft;
  }
  dbTargetsState.draft = defaultDbTargetDraft();
  dbTargetsState.selectedId = "__new__";
  return dbTargetsState.draft;
}

function setDbTargetDraft(draft, selectedId = null) {
  dbTargetsState.draft = normalizeDbTargetDraft(draft);
  if (selectedId !== null) {
    dbTargetsState.selectedId = selectedId;
  }
}

function selectDbTarget(targetId) {
  const target = dbTargetsState.items.find(item => item.target_id === targetId);
  if (!target) {
    return;
  }
  dbTargetsState.selectedId = target.target_id;
  dbTargetsState.draft = normalizeDbTargetDraft(cloneValue(target));
  renderDbTargetsPanel();
}

function startNewDbTarget() {
  dbTargetsState.selectedId = "__new__";
  dbTargetsState.draft = defaultDbTargetDraft();
  renderDbTargetsPanel();
}

function collectDbTargetPayload() {
  const draft = normalizeDbTargetDraft(cloneValue(getDbTargetDraft()));
  draft.target_id = normalizeDbTargetText(draft.target_id);
  draft.display_name = normalizeDbTargetText(draft.display_name, draft.target_id);
  draft.environment = normalizeDbTargetEnvironment(draft.environment);
  draft.status = normalizeDbTargetStatus(draft.status);
  draft.connection_vault_ref = normalizeDbTargetText(draft.connection_vault_ref);
  draft.connection_env_var = normalizeDbTargetText(
    draft.connection_env_var || buildDbTargetConnectionEnvVar(draft.target_id)
  );
  draft.allowed_tools = normalizeDbTargetAllowedTools(draft.allowed_tools);
  draft.max_rows = Number.isFinite(Number(draft.max_rows)) ? Number(draft.max_rows) : 100;
  draft.max_result_bytes = normalizeDbTargetMaxBytes(draft.max_result_bytes);
  if (draft.max_result_bytes !== null && (!Number.isSafeInteger(draft.max_result_bytes) || draft.max_result_bytes < 1)) {
    throw new Error("Max Result Bytes: inserisci un intero positivo oppure Any.");
  }
  draft.write_policy = normalizeDbTargetText(draft.write_policy, draft.write_enabled ? "allow" : "deny").toLowerCase();
  return normalizeDbTargetDraft(draft);
}

async function loadDbTargets() {
  const selectedAtRequest = dbTargetsState.selectedId;
  const draftAtRequest = dbTargetsState.draft;
  const request = (dbTargetsState.loadRequest || 0) + 1;
  dbTargetsState.loadRequest = request;
  dbTargetsState.loading = true;
  dbTargetsState.error = "";
  try {
    const payload = await apiJson("/api/db-targets");
    if (request !== dbTargetsState.loadRequest) return;
    dbTargetsState.items = Array.isArray(payload.targets)
      ? payload.targets.map(item => normalizeDbTargetRecord(item))
      : [];
    dbTargetsState.runtimeExportPath = String(payload.runtime_export_path || "");
    dbTargetsState.runtime = payload.runtime && typeof payload.runtime === "object" ? cloneValue(payload.runtime) : null;

    if (dbTargetsState.selectedId !== selectedAtRequest || dbTargetsState.draft !== draftAtRequest) {
      return; // Preserve target selection and edits made while the request was pending.
    }
    if (dbTargetsState.selectedId && dbTargetsState.selectedId !== "__new__") {
      const selected = dbTargetsState.items.find(item => item.target_id === dbTargetsState.selectedId);
      if (selected) {
        dbTargetsState.draft = normalizeDbTargetDraft(cloneValue(selected));
      } else {
        startNewDbTarget();
      }
    } else if (!dbTargetsState.draft) {
      if (dbTargetsState.items.length) {
        selectDbTarget(dbTargetsState.items[0].target_id);
      } else {
        startNewDbTarget();
      }
    }
  } catch (error) {
    if (request !== dbTargetsState.loadRequest) return;
    dbTargetsState.error = error.message;
    dbTargetsState.items = [];
    dbTargetsState.runtimeExportPath = "";
    dbTargetsState.runtime = null;
  } finally {
    if (request === dbTargetsState.loadRequest) dbTargetsState.loading = false;
    renderDbTargetsPanel();
  }
}

async function syncDbTargetsRuntime() {
  try {
    const payload = await apiJson("/api/db-targets/runtime/sync", { method: "POST" });
    dbTargetsState.runtime = payload && typeof payload === "object" ? cloneValue(payload) : dbTargetsState.runtime;
    if (payload?.runtime_export_path) {
      dbTargetsState.runtimeExportPath = String(payload.runtime_export_path);
    }
    setDbTargetsFlash("Runtime export DB Targets sincronizzato.", "success");
    await loadDbTargets();
  } catch (error) {
    setDbTargetsFlash(`Errore sync runtime DB Targets: ${error.message}`, "error");
  }
}

function renderDbTargetsPanel() {
  if (!dbTargetsSummary || !dbTargetsList || !dbTargetEditorForm || !dbTargetEditorMeta) {
    return;
  }

  const count = dbTargetsState.items.length;
  const exportText = dbTargetsState.runtimeExportPath
    ? ` | export runtime: ${dbTargetsState.runtimeExportPath}`
    : "";
  const runtimeSummary = dbTargetsState.runtime
    ? ` | ${summarizeRuntimeApplyStatus(dbTargetsState.runtime)}`
    : "";
  dbTargetsSummary.textContent = dbTargetsState.error
    ? `Errore registry: ${dbTargetsState.error}`
    : `${count} target registrati${exportText}${runtimeSummary}`;

  dbTargetsList.innerHTML = "";
  if (dbTargetsState.loading) {
    dbTargetsList.innerHTML = `<div class="vault-empty-state">Caricamento registry DB in corso...</div>`;
  } else if (!count) {
    dbTargetsList.innerHTML = `<div class="vault-empty-state">Nessun target DB registrato.</div>`;
  } else {
    for (const target of dbTargetsState.items) {
      const selected = dbTargetsState.selectedId === target.target_id;
      const binding = summarizeDbTargetBinding(target);
      const runtimeStatus = normalizeDbTargetText(target?.raw?.state?.runtime_status ?? target?.state?.runtime_status ?? "");
      const row = document.createElement("button");
      row.type = "button";
      row.className = `db-target-card ${selected ? "active-card" : ""}`;
      row.innerHTML = `
        <div class="db-target-card-header">
          <div>
            <div class="db-target-card-title">${escapeHtml(target.display_name || target.target_id)}</div>
            <div class="db-target-card-meta">${escapeHtml(target.target_id)}</div>
          </div>
          <div class="db-target-badge-row">
            <span class="db-target-badge ${isDbTargetProd(target) ? "env-prod" : "env-nonprod"}">${escapeHtml(target.environment)}</span>
            <span class="db-target-badge ${target.status === "active" ? "status-active" : "status-disabled"}">${escapeHtml(target.status)}</span>
            ${runtimeStatus ? `<span class="db-target-badge status-runtime">${escapeHtml(runtimeStatus)}</span>` : ""}
          </div>
        </div>
        <div class="db-target-card-meta">${escapeHtml(summarizeDbTargetPolicy(target))}</div>
        <div class="db-target-card-meta">${escapeHtml(summarizeDbTargetLimits(target))}</div>
        <div class="db-target-card-hint">${escapeHtml(binding.statusMessage)}</div>
      `;
      row.addEventListener("click", () => selectDbTarget(target.target_id));
      dbTargetsList.appendChild(row);
    }
  }

  const draft = getDbTargetDraft();
  const selected = dbTargetsState.selectedId && dbTargetsState.selectedId !== "__new__";
  const binding = summarizeDbTargetBinding(draft);
  const prod = isDbTargetProd(draft);
  const runtimeStatus = normalizeDbTargetText(draft?.raw?.state?.runtime_status ?? draft?.state?.runtime_status ?? "");
  dbTargetEditorMeta.textContent = selected
    ? `${draft.target_id} | ${runtimeStatus || "runtime status n/d"} | ${binding.statusMessage}`
    : "Nuovo target DB. DB Targets e la source of truth per connessioni e policy per-target; i target prod mantengono la scrittura disabilitata.";

  dbTargetEditorForm.innerHTML = `
    <div class="db-target-editor-section">
      <h4>Identità</h4>
      <div class="db-target-field-grid">
        <div class="db-target-field">
          <label for="dbTargetIdInput">Target ID</label>
          <input id="dbTargetIdInput" data-db-target-field="target_id" type="text" value="${escapeHtml(draft.target_id)}" ${selected ? "disabled" : ""}>
        </div>
        <div class="db-target-field">
          <label for="dbTargetNameInput">Display Name</label>
          <input id="dbTargetNameInput" data-db-target-field="display_name" type="text" value="${escapeHtml(draft.display_name)}">
        </div>
        <div class="db-target-field">
          <label for="dbTargetEnvironmentInput">Environment</label>
          <input id="dbTargetEnvironmentInput" data-db-target-field="environment" type="text" value="${escapeHtml(draft.environment)}">
        </div>
        <div class="db-target-field">
          <label for="dbTargetStatusInput">Status</label>
          <select id="dbTargetStatusInput" data-db-target-field="status">
            <option value="active" ${draft.status === "active" ? "selected" : ""}>active</option>
            <option value="disabled" ${draft.status === "disabled" ? "selected" : ""}>disabled</option>
          </select>
        </div>
      </div>
    </div>
    <div class="db-target-editor-section">
      <h4>Policy</h4>
      <div class="db-target-field-grid">
        <label class="settings-toggle"><input data-db-target-field="read_enabled" type="checkbox" ${draft.read_enabled ? "checked" : ""}>Read enabled</label>
        <label class="settings-toggle"><input data-db-target-field="anonymization_enabled" type="checkbox" ${draft.anonymization_enabled ? "checked" : ""}>Anonymization enabled</label>
      </div>
      <div class="db-target-field-grid">
        <div class="db-target-field">
          <label for="dbTargetWritePolicyInput">Write Policy</label>
          <select id="dbTargetWritePolicyInput" data-db-target-field="write_policy" ${prod ? "disabled" : ""}>
            ${["allow", "approval_required", "deny"].map(value => `<option value="${value}" ${draft.write_policy === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </div>
        <div class="db-target-field">
          <label for="dbTargetAnonModeInput">Anonymization Mode</label>
          <select id="dbTargetAnonModeInput" data-db-target-field="anonymization_mode">
            ${["off", "deterministic", "hybrid", "llm-strict"].map(value => `<option value="${value}" ${draft.anonymization_mode === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </div>
        <div class="db-target-field">
          <label for="dbTargetProviderInput">Provider</label>
          <select id="dbTargetProviderInput" data-db-target-field="llm_provider" ${draft.anonymization_mode === "deterministic" ? "disabled" : ""}>
            ${["none", "lmstudio", "ollama"].map(value => `<option value="${value}" ${draft.llm_provider === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </div>
        <div class="db-target-field">
          <label for="dbTargetModelInput">Model</label>
          <input id="dbTargetModelInput" data-db-target-field="llm_model" type="text" value="${escapeHtml(draft.llm_model)}" ${draft.anonymization_mode === "deterministic" ? "disabled" : ""}>
        </div>
      </div>
      ${draft.anonymization_enabled && draft.anonymization_mode === "deterministic" ? `<div class="db-target-inline-hint">Modo deterministic: solo regole, catalogo e floor sui valori; nessun provider LLM viene chiamato.</div>` : ""}
      ${prod ? `<div class="db-target-inline-hint">Target prod: scrittura disabilitata. Se disattivi l’anonimizzazione, le letture restituiscono i dati originali.</div>` : ""}
    </div>
    <div class="db-target-editor-section">
      <h4>Limiti e Tool</h4>
      <div class="db-target-field-grid">
        <div class="db-target-field">
          <label for="dbTargetMaxRowsInput">Max Rows</label>
          <input id="dbTargetMaxRowsInput" data-db-target-field="max_rows" type="number" min="1" value="${escapeHtml(draft.max_rows)}">
        </div>
        <div class="db-target-field">
          <label for="dbTargetMaxBytesInput">Max Result Bytes</label>
          <input id="dbTargetMaxBytesInput" data-db-target-field="max_result_bytes" type="text" pattern="[Aa][Nn][Yy]|[1-9][0-9]*" title="Intero positivo oppure Any (senza limite byte)" value="${escapeHtml(draft.max_result_bytes === null ? "Any" : draft.max_result_bytes)}">
          <small>Any = senza limite byte; Max Rows resta applicato.</small>
        </div>
        <div class="db-target-field">
          <label>Allowed Tools</label>
          <div class="db-target-inline-hint">Seleziona gli strumenti che questo target può esporre. db_write è attivo solo con Write Policy = allow.</div>
          ${DB_TARGET_TOOL_OPTIONS.map(tool => `<label class="settings-toggle"><input data-db-target-tool="${tool}" type="checkbox" ${draft.allowed_tools.includes(tool) ? "checked" : ""}>${tool}${tool === "db_write" && draft.write_policy !== "allow" ? " (inattivo: policy non allow)" : ""}</label>`).join("")}
        </div>
      </div>
    </div>
    <div class="db-target-editor-section">
      <h4>Connection string</h4>
      <div class="db-target-inline-hint">La stringa viene gestita solo nel Local Vault. Seleziona qui il suo riferimento.</div>
      <div class="db-target-field-grid">
        <div class="db-target-field">
          <label for="dbTargetVaultRefInput">Connection string dal Local Vault</label>
          <select id="dbTargetVaultRefInput" data-db-target-field="connection_vault_ref">
            <option value="">Seleziona una connection string dal Vault</option>
            ${(() => {
              const refs = [...new Set((vaultState.entries || []).map(entry => normalizeDbTargetText(entry?.ref)).filter(Boolean))];
              if (draft.connection_vault_ref && !refs.includes(draft.connection_vault_ref)) refs.unshift(draft.connection_vault_ref);
              return refs.map(ref => `<option value="${escapeHtml(ref)}" ${draft.connection_vault_ref === ref ? "selected" : ""}>${escapeHtml(ref)}</option>`).join("");
            })()}
          </select>
          <div class="db-target-inline-hint">${escapeHtml(binding.statusMessage || "Scegli un ref che contiene una SQL Server connection string.")}</div>
        </div>
      </div>
    </div>
    <div class="db-target-editor-actions">
      <button type="submit" class="btn-ok">${selected ? "Salva Target" : "Crea Target"}</button>
      ${selected && draft.status === "active" ? '<button type="button" id="dbTargetDisableBtn" class="btn-warn">Disabilita</button>' : ""}
      ${selected && draft.status === "disabled" ? '<button type="button" id="dbTargetEnableBtn">Riattiva</button>' : ""}
    </div>
  `;

  dbTargetEditorForm.querySelectorAll("[data-db-target-field]").forEach(input => {
    input.addEventListener("input", handleDbTargetDraftChange);
    input.addEventListener("change", handleDbTargetDraftChange);
  });
  dbTargetEditorForm.querySelectorAll("[data-db-target-tool]").forEach(input => {
    input.addEventListener("change", handleDbTargetToolChange);
  });
  dbTargetEditorForm.addEventListener("submit", saveDbTargetFromEditor);
  dbTargetEditorForm.querySelector("#dbTargetDisableBtn")?.addEventListener("click", disableSelectedDbTarget);
  dbTargetEditorForm.querySelector("#dbTargetEnableBtn")?.addEventListener("click", enableSelectedDbTarget);
  if (typeof renderSqlConnectionPanel === "function") renderSqlConnectionPanel();
  if (typeof renderSqlClassifierPanel === "function") renderSqlClassifierPanel();
}

function handleDbTargetToolChange(event) {
  const tool = normalizeDbTargetText(event.target?.dataset?.dbTargetTool);
  if (!tool) return;
  const draft = cloneValue(getDbTargetDraft());
  const selected = new Set(normalizeDbTargetAllowedTools(draft.allowed_tools));
  if (event.target.checked) selected.add(tool);
  else selected.delete(tool);
  draft.allowed_tools = [...selected];
  setDbTargetDraft(draft);
  renderDbTargetsPanel();
}

function handleDbTargetDraftChange(event) {
  const field = event.target?.dataset?.dbTargetField;
  if (!field) {
    return;
  }

  const draft = cloneValue(getDbTargetDraft());
  if (field === "max_result_bytes") {
    dbTargetsState.draft = {...draft, max_result_bytes: event.target.value};
    return; // Keep partial text editable until submit (e.g. typing "Any").
  }
  if (event.target.type === "checkbox") {
    draft[field] = Boolean(event.target.checked);
  } else {
    draft[field] = event.target.value;
  }

  if (field === "target_id" && (!draft.connection_env_var || draft.connection_env_var === buildDbTargetConnectionEnvVar(getDbTargetDraft().target_id))) {
    draft.connection_env_var = buildDbTargetConnectionEnvVar(event.target.value);
  }

  if (field === "write_policy") {
    draft.write_enabled = String(event.target.value || "").trim().toLowerCase() === "allow";
    if (draft.write_enabled && !normalizeDbTargetAllowedTools(draft.allowed_tools).includes("db_write")) {
      draft.allowed_tools = [...normalizeDbTargetAllowedTools(draft.allowed_tools), "db_write"];
    }
  }

  setDbTargetDraft(draft);
  // Preserve focus and selection when policy changes require rebuilding fields.
  const inputId = event.target.id;
  const selection = typeof event.target.selectionStart === "number"
    ? [event.target.selectionStart, event.target.selectionEnd] : null;
  renderDbTargetsPanel();
  const replacement = document.getElementById(inputId);
  replacement?.focus();
  if (replacement && selection) replacement.setSelectionRange(...selection);

}

async function saveDbTargetFromEditor(event) {
  event.preventDefault();
  const selectedAtSave = dbTargetsState.selectedId;
  const draftAtSave = dbTargetsState.draft;
  let payload;
  try {
    payload = collectDbTargetPayload();
  } catch (error) {
    setDbTargetsFlash(error.message, "error");
    return;
  }
  if (!payload.target_id) {
    window.alert("Il target_id è obbligatorio.");
    return;
  }

  const method = dbTargetsState.selectedId && dbTargetsState.selectedId !== "__new__" ? "PUT" : "POST";
  const url =
    method === "PUT"
      ? `/api/db-targets/${encodeURIComponent(dbTargetsState.selectedId)}`
      : "/api/db-targets";

  try {
    const response = await apiJson(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values: payload })
    });
    setDbTargetsFlash(`Target ${payload.target_id} salvato.`, "success");
    if (dbTargetsState.selectedId !== selectedAtSave || dbTargetsState.draft !== draftAtSave) {
      if (response?.target) {
        const index = dbTargetsState.items.findIndex(item => item.target_id === response.target.target_id);
        const record = normalizeDbTargetRecord(response.target);
        if (index >= 0) dbTargetsState.items[index] = record;
        else dbTargetsState.items.push(record);
      }
      return;
    }
    if (response?.target) {
      setDbTargetDraft(response.target, response.target.target_id);
    }
    await loadDbTargets();
  } catch (error) {
    setDbTargetsFlash(`Errore salvataggio target: ${error.message}`, "error");
  }
}

async function disableSelectedDbTarget() {
  if (!dbTargetsState.selectedId || dbTargetsState.selectedId === "__new__") {
    return;
  }
  try {
    await apiJson(`/api/db-targets/${encodeURIComponent(dbTargetsState.selectedId)}/disable`, { method: "POST" });
    setDbTargetsFlash(`Target ${dbTargetsState.selectedId} disabilitato.`, "success");
    await loadDbTargets();
  } catch (error) {
    setDbTargetsFlash(`Errore disabilitazione target: ${error.message}`, "error");
  }
}

async function enableSelectedDbTarget() {
  if (!dbTargetsState.selectedId || dbTargetsState.selectedId === "__new__") {
    return;
  }
  try {
    await apiJson(`/api/db-targets/${encodeURIComponent(dbTargetsState.selectedId)}/enable`, { method: "POST" });
    setDbTargetsFlash(`Target ${dbTargetsState.selectedId} riattivato.`, "success");
    await loadDbTargets();
  } catch (error) {
    setDbTargetsFlash(`Errore riattivazione target: ${error.message}`, "error");
  }
}

function defaultRepositoryDraft() {
  return { id: "", display_name: "", workspace: "", repo_slug: "", default_destination_branch: "", status: "active", allow_merge: false, is_default: false };
}

function setRepositoriesFlash(message, kind = "info") {
  repositoriesFlash.className = `settings-flash ${kind}`;
  repositoriesFlash.textContent = message;
}

function selectRepository(repositoryId) {
  const repository = repositoriesState.items.find(item => item.id === repositoryId);
  if (!repository) return;
  repositoriesState.selectedId = repositoryId;
  repositoriesState.draft = { ...defaultRepositoryDraft(), ...cloneValue(repository), allow_merge: repository.allow_merge === true };
  renderRepositoriesPanel();
}

function startNewRepository() {
  repositoriesState.selectedId = "__new__";
  repositoriesState.draft = defaultRepositoryDraft();
  renderRepositoriesPanel();
}

async function loadRepositories() {
  repositoriesState.loading = true;
  repositoriesState.error = "";
  try {
    const payload = await apiJson("/api/bitbucket-repositories");
    repositoriesState.items = Array.isArray(payload.repositories) ? payload.repositories : [];
    if (repositoriesState.selectedId && repositoriesState.selectedId !== "__new__") {
      const selected = repositoriesState.items.find(item => item.id === repositoriesState.selectedId);
      repositoriesState.draft = selected ? cloneValue(selected) : null;
    }
    if (!repositoriesState.draft) {
      if (repositoriesState.items.length) selectRepository(repositoriesState.items[0].id);
      else startNewRepository();
    }
  } catch (error) {
    repositoriesState.error = error.message;
  } finally {
    repositoriesState.loading = false;
    renderRepositoriesPanel();
  }
}

function renderRepositoriesPanel() {
  if (!repositoriesSummary || !repositoriesList || !repositoryEditorForm) return;
  repositoriesSummary.textContent = repositoriesState.error || `${repositoriesState.items.length} repository configurati`;
  repositoriesList.innerHTML = "";
  for (const repository of repositoriesState.items) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = `db-target-card ${repositoriesState.selectedId === repository.id ? "active-card" : ""}`;
    row.innerHTML = `<div class="db-target-card-header"><div><div class="db-target-card-title">${escapeHtml(repository.display_name || repository.id)}</div><div class="db-target-card-meta">${escapeHtml(repository.workspace)}/${escapeHtml(repository.repo_slug)}</div></div><div class="db-target-badge-row"><span class="db-target-badge ${repository.status === "active" ? "status-active" : "status-disabled"}">${escapeHtml(repository.status)}</span>${repository.is_default ? '<span class="db-target-badge status-runtime">default</span>' : ""}<span class="db-target-badge ${repository.allow_merge ? "status-active" : "status-disabled"}">merge: ${repository.allow_merge ? "on" : "off"}</span></div></div>`;
    row.addEventListener("click", () => selectRepository(repository.id));
    repositoriesList.appendChild(row);
  }
  const draft = repositoriesState.draft || defaultRepositoryDraft();
  const selected = repositoriesState.selectedId && repositoriesState.selectedId !== "__new__";
  repositoryEditorMeta.textContent = selected ? `Repository ${draft.id}` : "Nuovo repository Bitbucket";
  repositoryEditorForm.innerHTML = `<div class="db-target-editor-section"><h4>Identità</h4><div class="db-target-field-grid">
    <div class="db-target-field"><label>Repository ID</label><input data-repository-field="id" value="${escapeHtml(draft.id)}" ${selected ? "disabled" : ""} required></div>
    <div class="db-target-field"><label>Display Name</label><input data-repository-field="display_name" value="${escapeHtml(draft.display_name)}"></div>
    <div class="db-target-field"><label>Workspace</label><input data-repository-field="workspace" value="${escapeHtml(draft.workspace)}" required></div>
    <div class="db-target-field"><label>Repository Slug</label><input data-repository-field="repo_slug" value="${escapeHtml(draft.repo_slug)}" required></div>
    <div class="db-target-field"><label>Default Destination Branch</label><input data-repository-field="default_destination_branch" value="${escapeHtml(draft.default_destination_branch)}"></div>
    <div class="db-target-field"><label>Status</label><select data-repository-field="status"><option value="active" ${draft.status === "active" ? "selected" : ""}>active</option><option value="disabled" ${draft.status === "disabled" ? "selected" : ""}>disabled</option></select></div>
    <label class="settings-toggle"><input data-repository-field="is_default" type="checkbox" ${draft.is_default ? "checked" : ""}>Repository predefinito</label>
    <label class="settings-toggle"><input data-repository-field="allow_merge" type="checkbox" ${draft.allow_merge ? "checked" : ""}>Consenti merge PR dall'agente (richiede conferma esplicita in chat)</label>
  </div></div><div class="db-target-editor-actions"><button type="submit" class="btn-ok">${selected ? "Salva Repository" : "Crea Repository"}</button></div>`;
  repositoryEditorForm.querySelectorAll("[data-repository-field]").forEach(input => input.addEventListener("change", event => {
    const field = event.target.dataset.repositoryField;
    repositoriesState.draft[field] = event.target.type === "checkbox" ? event.target.checked : event.target.value;
  }));
  repositoryEditorForm.onsubmit = saveRepository;
}

async function saveRepository(event) {
  event.preventDefault();
  const draft = cloneValue(repositoriesState.draft || defaultRepositoryDraft());
  draft.allow_merge = draft.allow_merge === true;
  const selected = repositoriesState.selectedId && repositoriesState.selectedId !== "__new__";
  try {
    const response = await apiJson(selected ? `/api/bitbucket-repositories/${encodeURIComponent(repositoriesState.selectedId)}` : "/api/bitbucket-repositories", {
      method: selected ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values: draft })
    });
    repositoriesState.selectedId = response.repository.id;
    repositoriesState.draft = cloneValue(response.repository);
    setRepositoriesFlash(`Repository ${response.repository.id} salvato.`, "success");
    await loadRepositories();
  } catch (error) {
    setRepositoriesFlash(error.message, "error");
  }
}

async function applyRepositories() {
  try {
    const response = await apiJson("/api/bitbucket-repositories/runtime/apply", { method: "POST" });
    setRepositoriesFlash(response.message, "success");
  } catch (error) {
    setRepositoriesFlash(error.message, "error");
  }
}

const JENKINS_POLICIES = ["allow", "confirm", "deny"];
const JENKINS_DEMO_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

function setJenkinsDemosFlash(message, kind = "info") {
  jenkinsDemosFlash.className = `settings-flash ${kind}`;
  jenkinsDemosFlash.textContent = message;
}

function jenkinsPolicyOptions(selected, policies = JENKINS_POLICIES) {
  return policies.map(policy => `<option value="${policy}" ${policy === selected ? "selected" : ""}>${policy}</option>`).join("");
}

async function loadJenkinsDemos() {
  jenkinsDemosState.loading = true;
  jenkinsDemosState.error = "";
  try {
    const payload = await apiJson("/api/jenkins-demos");
    jenkinsDemosState.saved = cloneValue(payload.registry);
    jenkinsDemosState.draft = cloneValue(payload.registry);
    jenkinsDemosState.dirty = false;
  } catch (error) {
    jenkinsDemosState.error = error.message;
  } finally {
    jenkinsDemosState.loading = false;
    renderJenkinsDemosPanel();
  }
}

async function discoverJenkinsDemos() {
  setJenkinsDemosFlash("Lettura delle destinazioni da Jenkins...", "info");
  try {
    const payload = await apiJson("/api/jenkins-demos/discover", { method: "POST" });
    jenkinsDemosState.discovery = payload;
    const fresh = jenkinsUnclassified();
    setJenkinsDemosFlash(fresh.length
      ? `${payload.choices.length} destinazioni in Jenkins, ${fresh.length} da classificare: ${fresh.join(", ")}.`
      : `${payload.choices.length} destinazioni in Jenkins, tutte nel registro.`, fresh.length ? "info" : "success");
  } catch (error) {
    setJenkinsDemosFlash(error.message, "error");
  }
  renderJenkinsDemosPanel();
}

// Destinazioni lette da Jenkins che non sono (ancora) nella bozza del registro.
function jenkinsUnclassified() {
  const known = new Set((jenkinsDemosState.draft?.demos || []).map(item => item.name));
  return (jenkinsDemosState.discovery?.choices || []).filter(name => !known.has(name));
}

function setJenkinsDemoPolicy(name, policy) {
  const draft = jenkinsDemosState.draft;
  const existing = draft.demos.find(item => item.name === name);
  if (existing) existing.policy = policy;
  else draft.demos.push({ name, policy });
  jenkinsDemosState.dirty = true;
  renderJenkinsDemosPanel();
}

function removeJenkinsDemo(name) {
  jenkinsDemosState.draft.demos = jenkinsDemosState.draft.demos.filter(item => item.name !== name);
  jenkinsDemosState.dirty = true;
  renderJenkinsDemosPanel();
}

function renderJenkinsDemosPanel() {
  if (!jenkinsDemosSummary || !jenkinsDemosForm) return;
  const draft = jenkinsDemosState.draft;
  if (!draft) {
    jenkinsDemosSummary.textContent = jenkinsDemosState.error || "Registro destinazioni non caricato.";
    jenkinsDemosForm.innerHTML = "";
    return;
  }
  const discovery = jenkinsDemosState.discovery;
  const inJenkins = discovery ? new Set(discovery.choices) : null;
  const unclassified = jenkinsUnclassified();
  jenkinsDemosSummary.textContent = jenkinsDemosState.error ||
    `${draft.demos.length} destinazioni nel registro, default ${draft.default_policy}` +
    (discovery ? `, ${discovery.choices.length} in Jenkins, ${unclassified.length} da classificare` : ", Jenkins non ancora letto") +
    (jenkinsDemosState.dirty ? " (modifiche non salvate)" : "");

  const badge = name => {
    if (!inJenkins) return "";
    return inJenkins.has(name)
      ? '<span class="db-target-badge status-active">in Jenkins</span>'
      : '<span class="db-target-badge status-disabled">non presente in Jenkins</span>';
  };
  const rows = draft.demos.map(item => `<tr>
      <td><code>${escapeHtml(item.name)}</code></td>
      <td><select data-jenkins-policy="${escapeHtml(item.name)}">${jenkinsPolicyOptions(item.policy)}</select></td>
      <td>${badge(item.name)}</td>
      <td><button type="button" data-jenkins-remove="${escapeHtml(item.name)}">Rimuovi</button></td>
    </tr>`);
  const freshRows = unclassified.map(name => `<tr>
      <td><code>${escapeHtml(name)}</code></td>
      <td><select data-jenkins-classify="${escapeHtml(name)}"><option value="" selected>da classificare (default ${escapeHtml(draft.default_policy)})</option>${jenkinsPolicyOptions("")}</select></td>
      <td><span class="db-target-badge status-runtime">nuova in Jenkins</span></td>
      <td></td>
    </tr>`);

  jenkinsDemosForm.innerHTML = `<div class="db-target-editor-section"><h4>Policy di default</h4><div class="db-target-field-grid">
      <div class="db-target-field"><label>Destinazioni non elencate</label><select data-jenkins-default>${jenkinsPolicyOptions(draft.default_policy, ["confirm", "deny"])}</select></div>
    </div></div>
    <div class="db-target-editor-section"><h4>Registro</h4>
      <table class="jenkins-demos-table"><thead><tr><th>Destinazione</th><th>Policy</th><th>Jenkins</th><th></th></tr></thead>
      <tbody>${[...rows, ...freshRows].join("") || '<tr><td colspan="4" class="muted">Nessuna destinazione nel registro: tutte usano la policy di default.</td></tr>'}</tbody></table>
    </div>
    <div class="db-target-editor-section"><h4>Aggiungi a mano</h4><div class="db-target-field-grid">
      <div class="db-target-field"><label>Nome esatto in Jenkins</label><input data-jenkins-new-name value="" autocomplete="off"></div>
      <div class="db-target-field"><label>Policy</label><select data-jenkins-new-policy>${jenkinsPolicyOptions("confirm")}</select></div>
      <div class="db-target-field"><label>&nbsp;</label><button type="button" data-jenkins-add>Aggiungi</button></div>
    </div></div>
    <div class="db-target-editor-actions"><button type="submit" class="btn-ok">Salva registro</button></div>`;

  jenkinsDemosForm.querySelector("[data-jenkins-default]").addEventListener("change", event => {
    jenkinsDemosState.draft.default_policy = event.target.value;
    jenkinsDemosState.dirty = true;
    renderJenkinsDemosPanel();
  });
  jenkinsDemosForm.querySelectorAll("[data-jenkins-policy]").forEach(select => select.addEventListener("change", event => {
    setJenkinsDemoPolicy(event.target.dataset.jenkinsPolicy, event.target.value);
  }));
  jenkinsDemosForm.querySelectorAll("[data-jenkins-classify]").forEach(select => select.addEventListener("change", event => {
    if (event.target.value) setJenkinsDemoPolicy(event.target.dataset.jenkinsClassify, event.target.value);
  }));
  jenkinsDemosForm.querySelectorAll("[data-jenkins-remove]").forEach(button => button.addEventListener("click", event => {
    removeJenkinsDemo(event.target.dataset.jenkinsRemove);
  }));
  jenkinsDemosForm.querySelector("[data-jenkins-add]").addEventListener("click", () => {
    const name = jenkinsDemosForm.querySelector("[data-jenkins-new-name]").value.trim();
    const policy = jenkinsDemosForm.querySelector("[data-jenkins-new-policy]").value;
    if (!JENKINS_DEMO_NAME_RE.test(name)) {
      setJenkinsDemosFlash("Nome non valido: usa il valore esatto di Jenkins (lettere, cifre, _ - .).", "error");
      return;
    }
    if (jenkinsDemosState.draft.demos.some(item => item.name === name)) {
      setJenkinsDemosFlash(`${name} è già nel registro.`, "error");
      return;
    }
    setJenkinsDemoPolicy(name, policy);
  });
  jenkinsDemosForm.onsubmit = saveJenkinsDemos;
}

async function saveJenkinsDemos(event) {
  event?.preventDefault();
  try {
    const response = await apiJson("/api/jenkins-demos", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values: jenkinsDemosState.draft })
    });
    jenkinsDemosState.saved = cloneValue(response.registry);
    jenkinsDemosState.draft = cloneValue(response.registry);
    jenkinsDemosState.dirty = false;
    setJenkinsDemosFlash("Registro salvato. Premi Applica per usarlo nel servizio Jenkins.", "success");
  } catch (error) {
    setJenkinsDemosFlash(error.message, "error");
  }
  renderJenkinsDemosPanel();
}

async function applyJenkinsDemos() {
  if (jenkinsDemosState.dirty) {
    setJenkinsDemosFlash("Ci sono modifiche non salvate: salva il registro prima di applicarlo.", "error");
    return;
  }
  try {
    const response = await apiJson("/api/jenkins-demos/runtime/apply", { method: "POST" });
    setJenkinsDemosFlash(response.message, "success");
  } catch (error) {
    setJenkinsDemosFlash(error.message, "error");
  }
}

async function loadServices() {
  services = (await apiJson("/api/services"))
    .map((service, index) => ({
      ...normalizeServiceDefinition(service),
      registryIndex: index
    }))
    .sort(compareServices);
  for (const service of services) {
    getServiceState(service.id);
    const runtime = getRuntimeStatus(service.id);
    if (service.control && service.control.enabled) {
      runtime.control_available = true;
      runtime.host = service.control.host || "127.0.0.1";
      runtime.port = service.control.port || null;
    }
  }
}

async function loadServiceTail(serviceId, tail = currentRecentRowsLimit()) {
  const state = getServiceState(serviceId);
  state.loading = true;
  try {
    const payload = await apiJson(`/api/services/${serviceId}/logs?tail=${tail}`);
    state.entries = payload.entries || [];
  } catch {
    state.entries = state.entries || [];
  } finally {
    state.loading = false;
  }
}

async function loadServiceQueries(serviceId, tail = 2000) {
  if (!supportsQueryInspector(serviceId)) {
    queriesByService.set(serviceId, []);
    return;
  }
  try {
    const textParam = advancedFilters.text ? `&text=${encodeURIComponent(advancedFilters.text)}` : "";
    const payload = await apiJson(`/api/services/${serviceId}/queries?tail=${tail}${textParam}`);
    queriesByService.set(serviceId, payload.queries || []);
  } catch {
    queriesByService.set(serviceId, queriesByService.get(serviceId) || []);
  }
}

async function refreshServiceMetrics(serviceId) {
  try {
    const payload = await apiJson(`/api/services/${serviceId}/metrics?tail=2000`);
    metricsByService.set(serviceId, payload);
  } catch {
    metricsByService.set(serviceId, getServiceMetrics(serviceId));
  }
}

async function refreshServiceAlerts(serviceId) {
  try {
    const payload = await apiJson(`/api/services/${serviceId}/alerts?tail=2000`);
    alertsByService.set(serviceId, payload);
  } catch {
    alertsByService.set(serviceId, getServiceAlerts(serviceId));
  }
}

async function loadServiceOptions(serviceId) {
  try {
    const payload = await apiJson(`/api/services/${serviceId}/options`);
    optionsByService.set(serviceId, payload.options || []);
  } catch {
    optionsByService.set(serviceId, []);
  }
}

async function saveServiceOptions(serviceId) {
  const state = getServiceState(serviceId);
  state.optionsBusy = true;
  saveOptionsBtn.disabled = true;

  try {
    const values = collectOptionsFromForm();
    const payload = await apiJson(`/api/services/${serviceId}/options`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values })
    });
    optionsByService.set(serviceId, payload.options || []);
    renderOptionsForm(serviceId);
    showNotice("Opzioni salvate: valgono dal prossimo avvio o riavvio.", { kind: "success", timeoutMs: 4000 });
  } catch (error) {
    console.error("Save options failed", error);
    showNotice(`Opzioni non salvate.\n${error.message}`, { kind: "error", actions: noticeActionsForError(error.message) });
  } finally {
    state.optionsBusy = false;
    saveOptionsBtn.disabled = false;
  }
}

async function refreshServiceStatus(serviceId) {
  try {
    const status = await apiJson(`/api/services/${serviceId}/status`);
    statusByService.set(serviceId, status);
  } catch (error) {
    const runtime = getRuntimeStatus(serviceId);
    runtime.last_error = error.message;
    statusByService.set(serviceId, runtime);
  }
}

async function refreshAllStatuses() {
  await Promise.all(services.map(service => refreshServiceStatus(service.id)));
}

async function refreshAllMetrics() {
  await Promise.all(services.map(service => refreshServiceMetrics(service.id)));
}

async function refreshAllAlerts() {
  await Promise.all(services.map(service => refreshServiceAlerts(service.id)));
}

async function refreshAllLogs(tail = currentRecentRowsLimit()) {
  await Promise.all(services.map(service => loadServiceTail(service.id, tail)));
}

async function refreshAll(tail = currentRecentRowsLimit()) {
  await refreshDashboardOverview({ tail: Math.max(tail * 8, 2000), recentCount: 1 });
  renderCards();
}

function controlActionLabel(action) {
  if (action === "start") return "avvio";
  if (action === "stop") return "stop";
  if (action === "restart") return "restart";
  return action;
}

async function controlAction(serviceId, action) {
  const state = getServiceState(serviceId);
  const service = services.find(item => item.id === serviceId);
  const serviceName = service?.name || serviceId;
  const actionLabel = controlActionLabel(action);
  state.actionBusy = true;
  state.pendingAction = action;
  renderCards();
  try {
    const payload = await apiJson(`/api/services/${serviceId}/${action}`, { method: "POST" });
    if (payload && payload.ok === false) {
      const detail =
        payload?.status?.last_error ||
        payload?.start?.status?.last_error ||
        payload?.result ||
        `Operazione ${actionLabel} non confermata.`;
      throw new Error(detail);
    }
    const done = { start: "avviato", stop: "fermato", restart: "riavviato" }[action] || "aggiornato";
    showNotice(`${serviceName} ${done}.`, { kind: "success", timeoutMs: 4000 });
  } catch (error) {
    console.error(`Control action failed (${serviceId}:${action})`, error);
    const runtime = getRuntimeStatus(serviceId);
    runtime.last_error = error.message;
    statusByService.set(serviceId, runtime);
    showNotice(`${serviceName}: ${actionLabel} non riuscito.\n${error.message}`, {
      kind: "error",
      actions: noticeActionsForError(error.message, serviceId)
    });
  } finally {
    state.actionBusy = false;
    state.pendingAction = "";
    await Promise.all([
      refreshServiceStatus(serviceId),
      loadServiceTail(serviceId, currentRecentRowsLimit()),
      refreshServiceMetrics(serviceId),
      refreshServiceAlerts(serviceId)
    ]);
    renderCards();

    if (advancedServiceId === serviceId) {
      await reloadAdvanced();
    }
  }
}

async function loadServiceActivity(serviceId, tail = 2000) {
  if (!supportsActivity(serviceId)) {
    activityByService.set(serviceId, []);
    return;
  }
  try {
    const textParam = advancedFilters.text ? `&text=${encodeURIComponent(advancedFilters.text)}` : "";
    const payload = await apiJson(`/api/services/${serviceId}/activity?tail=${tail}${textParam}`);
    activityByService.set(serviceId, payload.activity || []);
  } catch {
    activityByService.set(serviceId, activityByService.get(serviceId) || []);
  }
}

async function clearServiceLogs(serviceId) {
  await apiJson(`/api/services/${serviceId}/logs/clear`, { method: "POST" });
  const state = getServiceState(serviceId);
  state.entries = [];
  queriesByService.set(serviceId, []);
  renderCards();

  if (advancedServiceId === serviceId) {
    clearAdvancedLogs();
    clearQueryRows();
    await reloadAdvanced();
  }
}

function stopAdvancedStream() {
  if (advancedEventSource) {
    advancedEventSource.close();
    advancedEventSource = null;
  }
  clearAdvancedRefreshTimers();
  if (advancedServiceId) {
    const service = services.find(item => item.id === advancedServiceId);
    if (service) {
      renderAdvancedMeta(service);
    }
  }
}

function renderAdvancedMeta(service) {
  const runtime = getRuntimeStatus(service.id);
  const uiState = getServiceState(service.id);
  const alertPayload = getServiceAlerts(service.id);
  const runtimeText = runtime.control_available
    ? `${runtimeLabel(runtime, uiState)} @ ${runtime.host || "127.0.0.1"}:${runtime.port || "n/d"}`
    : "control not configured";
  const streamState = advancedEventSource ? "active" : "stopped";
  const sourceSummary = (service.log_sources || []).map(source => sourceSummaryLabel(source)).join("; ") || "n/d";
  const contextMode = serviceKind(service) === "rag" ? llmContextModeLabel(runtime) : "";
  const alertText = supportsAlerts(service)
    ? `${String(alertPayload.status || "ok").toUpperCase()} (${alertPayload.triggered_count || 0})`
    : "n/d";

  advancedMeta.innerHTML = "";
  advancedMeta.appendChild(createSummaryCard("Status", runtimeText));
  advancedMeta.appendChild(createSummaryCard("Health", `${healthLabel(runtime)}${contextMode ? ` | ${contextMode}` : ""}`));
  advancedMeta.appendChild(createSummaryCard("Stream", streamState));
  if (supportsAlerts(service)) {
    advancedMeta.appendChild(createSummaryCard("Alert", alertText));
  }
  advancedMeta.appendChild(createSummaryCard("Sources", sourceSummary));
}

function renderAdvancedInspectorTitles(service) {
  tabInspectorBtn.textContent = inspectorTabLabel(service);
  if (queryPanelTitle) {
    queryPanelTitle.textContent = "Query Inspector";
  }
  if (activityPanelTitle) {
    activityPanelTitle.textContent = activityPanelHeading(service);
  }
}

function syncMemoryAdminInputsFromState(serviceId) {
  if (!supportsMemoryAdmin(serviceId)) {
    return;
  }
  const state = getMemoryAdminState(serviceId);
  const auditFilters = state.audit?.filters || {};

  memoryAuditLimitInput.value = String(clampLimitValue(state.audit?.limit, 50));
  memoryAuditActionInput.value = auditFilters.action || "";
  memoryAuditActorInput.value = auditFilters.actor || "";
  memoryAuditProjectInput.value = auditFilters.project_id || "";
  memoryAuditReasonInput.value = auditFilters.reason || "";
  memoryAuditSinceInput.value = auditFilters.since || "";
  memoryProjectsLimitInput.value = String(clampLimitValue(state.projects?.limit, 200));
}

function syncMemoryAuditStateFromInputs(serviceId) {
  const state = getMemoryAdminState(serviceId);
  state.audit = {
    ...(state.audit || {}),
    limit: clampLimitValue(memoryAuditLimitInput.value, 50),
    filters: {
      action: String(memoryAuditActionInput.value || "").trim(),
      actor: String(memoryAuditActorInput.value || "").trim(),
      project_id: String(memoryAuditProjectInput.value || "").trim(),
      reason: String(memoryAuditReasonInput.value || "").trim(),
      since: String(memoryAuditSinceInput.value || "").trim()
    }
  };
}

function syncMemoryProjectsStateFromInputs(serviceId) {
  const state = getMemoryAdminState(serviceId);
  state.projects = {
    ...(state.projects || {}),
    limit: clampLimitValue(memoryProjectsLimitInput.value, 200)
  };
}

async function applyMemoryAuditFilters() {
  if (!advancedServiceId || !supportsMemoryAdmin(advancedServiceId)) {
    return;
  }
  syncMemoryAuditStateFromInputs(advancedServiceId);
  await loadMemoryAdminAudit(advancedServiceId);
  renderMemoryAdminForAdvanced(advancedServiceId);
}

async function resetMemoryAuditFilters() {
  if (!advancedServiceId || !supportsMemoryAdmin(advancedServiceId)) {
    return;
  }
  const state = getMemoryAdminState(advancedServiceId);
  state.audit = {
    ...(state.audit || {}),
    limit: 50,
    filters: {
      action: "",
      actor: "",
      reason: "",
      since: "",
      project_id: ""
    }
  };
  syncMemoryAdminInputsFromState(advancedServiceId);
  await loadMemoryAdminAudit(advancedServiceId);
  renderMemoryAdminForAdvanced(advancedServiceId);
}

async function reloadMemoryProjects() {
  if (!advancedServiceId || !supportsMemoryAdmin(advancedServiceId)) {
    return;
  }
  syncMemoryProjectsStateFromInputs(advancedServiceId);
  await loadMemoryAdminProjects(advancedServiceId);
  renderMemoryAdminForAdvanced(advancedServiceId);
}

async function resetMemoryProjectsFilters() {
  if (!advancedServiceId || !supportsMemoryAdmin(advancedServiceId)) {
    return;
  }
  const state = getMemoryAdminState(advancedServiceId);
  state.projects = {
    ...(state.projects || {}),
    limit: 200
  };
  syncMemoryAdminInputsFromState(advancedServiceId);
  await loadMemoryAdminProjects(advancedServiceId);
  renderMemoryAdminForAdvanced(advancedServiceId);
}

async function openAdvanced(serviceId) {
  advancedServiceId = serviceId;
  stopAdvancedStream();

  const service = services.find(s => s.id === serviceId);
  if (!service) {
    return;
  }

  await Promise.all([
    refreshServiceStatus(serviceId),
    loadServiceOptions(serviceId),
    refreshServiceMetrics(serviceId),
    refreshServiceAlerts(serviceId),
    loadMemoryAdminAll(serviceId)
  ]);

  if (serviceId === "llm-sql-db-mcp") await loadDbTargets();
  advancedTitle.textContent = `Dettaglio: ${service.name}`;
  renderAdvancedMeta(service);
  renderAdvancedInspectorTitles(service);
  renderOptionsForm(serviceId);
  syncMemoryAdminInputsFromState(serviceId);
  renderMemoryAdminForAdvanced(serviceId);
  advancedPanel.classList.remove("hidden");
  setAdvancedTab(serviceId === "llm-sql-db-mcp" ? "db-targets" : pickDefaultAdvancedTab(service, getRuntimeStatus(serviceId)));
  if (serviceId === "llm-sql-db-mcp") renderSqlConnectionPanel(true);

  filterLevel.value = advancedFilters.level || "";
  filterChannel.value = advancedFilters.channel || "";
  filterText.value = advancedFilters.text || "";
  rebuildSourceFilterOptions(service);
  if (advancedFilters.source) {
    filterSource.value = advancedFilters.source;
  }
  syncAdvancedFiltersFromInputs();

  const tail = Number(tailInput.value || 200);
  await Promise.all([
    loadServiceTail(serviceId, tail),
    loadServiceQueries(serviceId, Math.max(tail * 8, 500)),
    loadServiceActivity(serviceId, Math.max(tail * 8, 500))
  ]);

  const state = getServiceState(serviceId);
  rebuildEventFilterOptions(state.entries || []);
  if (advancedFilters.event) {
    filterEvent.value = advancedFilters.event;
  }
  syncAdvancedFiltersFromInputs();
  renderAdvancedEntriesForService(serviceId);

  if (supportsQueryInspector(service)) {
    queryPanel.classList.remove("hidden");
    renderQueriesForAdvanced(serviceId);
  } else {
    queryPanel.classList.add("hidden");
    clearQueryRows();
  }
  if (supportsActivity(service)) {
    activityPanel.classList.remove("hidden");
    renderActivityForAdvanced(serviceId);
  } else {
    activityPanel.classList.add("hidden");
    clearActivityRows();
  }
  if (supportsAlerts(service)) {
    alertPanel.classList.remove("hidden");
    renderAlertsForAdvanced(serviceId);
  } else {
    alertPanel.classList.add("hidden");
  }
  if (supportsMemoryAdmin(service)) {
    renderMemoryAdminForAdvanced(serviceId);
  }
  if (!supportsInspector(service) && advancedActiveTab === "inspector") {
    setAdvancedTab("logs");
  }
  if (!supportsMemoryAdmin(service) && advancedActiveTab === "memory") {
    setAdvancedTab("logs");
  }
  renderCards();
}

async function reloadAdvanced() {
  if (!advancedServiceId) {
    return;
  }
  syncAdvancedFiltersFromInputs();
  const tail = Number(tailInput.value || 200);
  await Promise.all([
    loadServiceTail(advancedServiceId, tail),
    refreshServiceStatus(advancedServiceId),
    refreshServiceMetrics(advancedServiceId),
    refreshServiceAlerts(advancedServiceId),
    loadServiceQueries(advancedServiceId, Math.max(tail * 8, 500)),
    loadServiceActivity(advancedServiceId, Math.max(tail * 8, 500)),
    loadMemoryAdminAll(advancedServiceId)
  ]);

  const service = services.find(s => s.id === advancedServiceId);
  if (service) {
    rebuildSourceFilterOptions(service);
    if (advancedFilters.source) {
      filterSource.value = advancedFilters.source;
    }
    renderAdvancedMeta(service);
  }

  const state = getServiceState(advancedServiceId);
  rebuildEventFilterOptions(state.entries || []);
  syncAdvancedFiltersFromInputs();
  renderAdvancedEntriesForService(advancedServiceId);
  if (supportsQueryInspector(advancedServiceId)) {
    renderQueriesForAdvanced(advancedServiceId);
  }
  if (supportsActivity(advancedServiceId)) {
    renderActivityForAdvanced(advancedServiceId);
  }
  if (supportsAlerts(advancedServiceId)) {
    renderAlertsForAdvanced(advancedServiceId);
  }
  if (supportsMemoryAdmin(advancedServiceId)) {
    syncMemoryAdminInputsFromState(advancedServiceId);
    renderMemoryAdminForAdvanced(advancedServiceId);
  }
  renderCards();
}

function startAdvancedStream() {
  if (!advancedServiceId) {
    return;
  }
  stopAdvancedStream();

  advancedEventSource = new EventSource(`/api/services/${advancedServiceId}/logs/stream`);
  const service = services.find(s => s.id === advancedServiceId);
  if (service) {
    renderAdvancedMeta(service);
  }
  advancedEventSource.onmessage = evt => {
    try {
      const currentServiceId = advancedServiceId;
      if (!currentServiceId) {
        return;
      }
      const entry = JSON.parse(evt.data);
      const state = getServiceState(currentServiceId);
      state.entries.unshift(entry);
      if (state.entries.length > currentRecentRowsLimit()) {
        state.entries = state.entries.slice(0, currentRecentRowsLimit());
      }
      rebuildEventFilterOptions(state.entries || []);
      if (entryMatchesAdvancedFilters(entry)) {
        appendAdvancedEntries([entry], { prepend: true });
      }
      if (supportsQueryInspector(currentServiceId) && isDbQueryEvent(entry)) {
        scheduleAdvancedQueryRefresh(currentServiceId, 2000);
      }
      if (supportsActivity(currentServiceId)) {
        scheduleAdvancedActivityRefresh(currentServiceId, 2000);
      }
      scheduleAdvancedMetricsAlertsRefresh(currentServiceId);
      scheduleCardRender();
    } catch {
      // ignore malformed chunk
    }
  };
  advancedEventSource.onerror = () => {
    const currentService = services.find(s => s.id === advancedServiceId);
    if (currentService) {
      renderAdvancedMeta(currentService);
    }
  };
}

loadBtn.addEventListener("click", reloadAdvanced);
streamBtn.addEventListener("click", startAdvancedStream);
stopBtn.addEventListener("click", stopAdvancedStream);
tabOptionsBtn.addEventListener("click", () => setAdvancedTab("options"));
tabLogsBtn.addEventListener("click", () => setAdvancedTab("logs"));
tabInspectorBtn.addEventListener("click", () => {
  if (supportsInspector(advancedServiceId)) {
    setAdvancedTab("inspector");
  }
});
tabMemoryBtn.addEventListener("click", () => {
  if (supportsMemoryAdmin(advancedServiceId)) {
    setAdvancedTab("memory");
  }
});
applyFilterBtn.addEventListener("click", async () => {
  syncAdvancedFiltersFromInputs();
  if (!advancedServiceId) {
    return;
  }
  renderAdvancedEntriesForService(advancedServiceId);
  if (supportsQueryInspector(advancedServiceId)) {
    await loadServiceQueries(advancedServiceId, Math.max(Number(tailInput.value || 200) * 8, 500));
    renderQueriesForAdvanced(advancedServiceId);
  }
  if (supportsActivity(advancedServiceId)) {
    await loadServiceActivity(advancedServiceId, Math.max(Number(tailInput.value || 200) * 8, 500));
    renderActivityForAdvanced(advancedServiceId);
  }
});
clearFilterBtn.addEventListener("click", async () => {
  advancedFilters.level = "";
  advancedFilters.event = "";
  advancedFilters.channel = "";
  advancedFilters.source = "";
  advancedFilters.text = "";
  filterLevel.value = "";
  filterEvent.value = "";
  filterChannel.value = "";
  filterSource.value = "";
  filterText.value = "";
  if (!advancedServiceId) {
    return;
  }
  const state = getServiceState(advancedServiceId);
  rebuildEventFilterOptions(state.entries || []);
  renderAdvancedEntriesForService(advancedServiceId);
  if (supportsQueryInspector(advancedServiceId)) {
    await loadServiceQueries(advancedServiceId, Math.max(Number(tailInput.value || 200) * 8, 500));
    renderQueriesForAdvanced(advancedServiceId);
  }
  if (supportsActivity(advancedServiceId)) {
    await loadServiceActivity(advancedServiceId, Math.max(Number(tailInput.value || 200) * 8, 500));
    renderActivityForAdvanced(advancedServiceId);
  }
});
clearLogsBtn.addEventListener("click", async () => {
  if (!advancedServiceId) {
    return;
  }
  await clearServiceLogs(advancedServiceId);
});
refreshAllBtn.addEventListener("click", () => refreshAll(currentRecentRowsLimit()));
killAllBtn.addEventListener("click", killEmAll);
settingsFab.addEventListener("click", () => toggleSettingsPanel());
vaultPill?.addEventListener("click", openVaultSettings);
closeSettingsBtn.addEventListener("click", () => toggleSettingsPanel(false));
settingsServicesTabBtn.addEventListener("click", () => setSettingsTab("services"));
tabDbTargetsBtn.addEventListener("click", async () => {
  setAdvancedTab("db-targets");
  await loadDbTargets();
  renderSqlConnectionPanel(true);
});
tabRepositoriesBtn?.addEventListener("click", async () => {
  setAdvancedTab("repositories");
  await loadRepositories();
});
repositoriesReloadBtn?.addEventListener("click", loadRepositories);
repositoryNewBtn?.addEventListener("click", startNewRepository);
repositoriesApplyBtn?.addEventListener("click", applyRepositories);
tabJenkinsDemosBtn?.addEventListener("click", async () => {
  setAdvancedTab("jenkins-demos");
  await loadJenkinsDemos();
});
jenkinsDemosReloadBtn?.addEventListener("click", loadJenkinsDemos);
jenkinsDemosDiscoverBtn?.addEventListener("click", discoverJenkinsDemos);
jenkinsDemosApplyBtn?.addEventListener("click", applyJenkinsDemos);
settingsDashboardTabBtn.addEventListener("click", () => setSettingsTab("dashboard"));
settingsVaultTabBtn.addEventListener("click", () => setSettingsTab("vault"));
dbTargetsSyncBtn?.addEventListener("click", () => syncDbTargetsRuntime());
dbTargetsReloadBtn?.addEventListener("click", () => loadDbTargets());
dbTargetNewBtn?.addEventListener("click", startNewDbTarget);
saveSettingsBtn.addEventListener("click", saveDashboardSettings);
reloadAlertsBtn.addEventListener("click", async () => {
  if (!advancedServiceId || !supportsAlerts(advancedServiceId)) {
    return;
  }
  await refreshServiceAlerts(advancedServiceId);
  renderAlertsForAdvanced(advancedServiceId);
  renderCards();
});
reloadMemoryAdminBtn?.addEventListener("click", async () => {
  if (!advancedServiceId || !supportsMemoryAdmin(advancedServiceId)) {
    return;
  }
  syncMemoryAuditStateFromInputs(advancedServiceId);
  syncMemoryProjectsStateFromInputs(advancedServiceId);
  await loadMemoryAdminAll(advancedServiceId);
  renderMemoryAdminForAdvanced(advancedServiceId);
});
applyMemoryAuditBtn?.addEventListener("click", applyMemoryAuditFilters);
resetMemoryAuditBtn?.addEventListener("click", resetMemoryAuditFilters);
reloadMemoryProjectsBtn?.addEventListener("click", reloadMemoryProjects);
resetMemoryProjectsBtn?.addEventListener("click", resetMemoryProjectsFilters);
reloadQueriesBtn.addEventListener("click", async () => {
  if (!advancedServiceId || !supportsQueryInspector(advancedServiceId)) {
    return;
  }
  await loadServiceQueries(advancedServiceId, Math.max(Number(tailInput.value || 200) * 8, 500));
  renderQueriesForAdvanced(advancedServiceId);
});
reloadActivityBtn.addEventListener("click", async () => {
  if (!advancedServiceId || !supportsActivity(advancedServiceId)) {
    return;
  }
  await loadServiceActivity(advancedServiceId, Math.max(Number(tailInput.value || 200) * 8, 500));
  renderActivityForAdvanced(advancedServiceId);
});
saveOptionsBtn.addEventListener("click", async () => {
  if (!advancedServiceId) {
    return;
  }
  await saveServiceOptions(advancedServiceId);
});

async function boot() {
  await loadServices();
  renderCards();

  const settingsResults = await Promise.allSettled([loadDashboardSettings(), loadVaultState(), loadDbTargets()]);
  for (const result of settingsResults) {
    if (result.status === "rejected") {
      console.warn("Dashboard bootstrap warning:", result.reason);
    }
  }

  renderSettingsPanel();

  try {
    await refreshDashboardOverview({ tail: Math.max(currentRecentRowsLimit() * 8, 2000), recentCount: 1 });
  } catch (err) {
    console.warn("Dashboard overview bootstrap failed:", err);
  }

  scheduleAutoRefresh();
}

boot().catch(err => {
  widgetGrid.innerHTML = `<article class="widget-card"><div class="widget-title">Errore</div><div class="widget-meta">${escapeHtml(err.message)}</div></article>`;
});








// --- Schema classification ("Classifica schema") -------------------------------------------------
// Runs the SQL MCP classifier on demand: metadata only, proposals reviewed here, accepted proposals
// become human verdicts in the anonymization catalog. Nothing changes until a proposal is accepted.

const sqlClassifierPanel = document.getElementById("sqlClassifierPanel");
const SQL_CLASSIFIER_KINDS = ["name", "org", "email", "phone", "address", "city", "text", "date", "iban"];
const SQL_CLASSIFIER_FILTERS = [
  ["review", "Da rivedere"],
  ["proposed-sensitive", "Proposte sensibili"],
  ["proposed-safe", "Proposte in chiaro"],
  ["rejected", "Scartate"],
  ["all", "Tutte"]
];
const sqlClassifierState = {
  loaded: false,
  busy: false,
  status: null,
  proposals: [],
  runs: [],
  filter: "review",
  selected: new Set(),
  evalCount: 200,
  kind: "text",
  flash: "",
  flashTone: "info",
  pollTimer: null
};

function sqlClassifierTargetId() {
  const id = dbTargetsState?.selectedId;
  return id && id !== "__new__" ? id : "";
}

function setSqlClassifierFlash(message, tone = "info") {
  sqlClassifierState.flash = message;
  sqlClassifierState.flashTone = tone;
  renderSqlClassifierPanel();
}

async function loadSqlClassifierProposals() {
  const payload = await apiJson(`/api/sql-classifier/proposals?status=${encodeURIComponent(sqlClassifierState.filter)}`);
  sqlClassifierState.proposals = Array.isArray(payload.proposals) ? payload.proposals : [];
  sqlClassifierState.runs = Array.isArray(payload.runs) ? payload.runs : [];
  const keys = new Set(sqlClassifierState.proposals.map(item => item.key));
  sqlClassifierState.selected = new Set([...sqlClassifierState.selected].filter(key => keys.has(key)));
}

async function refreshSqlClassifier({ proposals = true } = {}) {
  try {
    sqlClassifierState.status = await apiJson("/api/sql-classifier/status");
    if (proposals) await loadSqlClassifierProposals();
    sqlClassifierState.loaded = true;
  } catch (error) {
    sqlClassifierState.loaded = true;
    sqlClassifierState.flash = `Classificatore non disponibile: ${error.message}`;
    sqlClassifierState.flashTone = "error";
  }
  scheduleSqlClassifierPoll();
  renderSqlClassifierPanel();
}

function scheduleSqlClassifierPoll() {
  if (sqlClassifierState.pollTimer) {
    clearTimeout(sqlClassifierState.pollTimer);
    sqlClassifierState.pollTimer = null;
  }
  if (sqlClassifierState.status?.running) {
    sqlClassifierState.pollTimer = setTimeout(async () => {
      const wasRunning = sqlClassifierState.status?.running;
      try {
        sqlClassifierState.status = await apiJson("/api/sql-classifier/status");
        if (wasRunning && !sqlClassifierState.status.running) await loadSqlClassifierProposals();
      } catch (error) {
        sqlClassifierState.flash = `Errore stato classificatore: ${error.message}`;
        sqlClassifierState.flashTone = "error";
      }
      scheduleSqlClassifierPoll();
      renderSqlClassifierPanel();
    }, 3000);
  }
}

async function startSqlClassifier(evalMode) {
  const targetId = sqlClassifierTargetId();
  if (!targetId) return;
  sqlClassifierState.busy = true;
  renderSqlClassifierPanel();
  try {
    const body = { target_id: targetId };
    if (evalMode) body.eval_count = Math.max(1, Math.min(5000, Number(sqlClassifierState.evalCount) || 200));
    sqlClassifierState.status = await apiJson("/api/sql-classifier/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    sqlClassifierState.flash = evalMode
      ? "Valutazione avviata: nessuna proposta verra salvata."
      : "Classificazione avviata: legge solo nomi e tipi delle colonne.";
    sqlClassifierState.flashTone = "info";
  } catch (error) {
    sqlClassifierState.flash = `Avvio non riuscito: ${error.message}`;
    sqlClassifierState.flashTone = "error";
  } finally {
    sqlClassifierState.busy = false;
  }
  scheduleSqlClassifierPoll();
  renderSqlClassifierPanel();
}

async function decideSqlClassifierProposals(action, extra = {}) {
  const keys = [...sqlClassifierState.selected];
  if (keys.length === 0) {
    setSqlClassifierFlash("Seleziona almeno una colonna.", "error");
    return;
  }
  sqlClassifierState.busy = true;
  renderSqlClassifierPanel();
  try {
    const result = await apiJson(`/api/sql-classifier/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys, ...extra })
    });
    if (action === "accept") {
      const skipped = (result.skipped || []).length;
      sqlClassifierState.flash = `Accettate ${(result.accepted || []).length} colonne` + (skipped ? `, ${skipped} saltate (le proposte da rivedere richiedono "in chiaro" o "sensibile").` : ".");
    } else {
      sqlClassifierState.flash = `Scartate ${(result.rejected || []).length} proposte.`;
    }
    sqlClassifierState.flashTone = "success";
    sqlClassifierState.selected = new Set();
    await loadSqlClassifierProposals();
  } catch (error) {
    sqlClassifierState.flash = `Operazione non riuscita: ${error.message}`;
    sqlClassifierState.flashTone = "error";
  } finally {
    sqlClassifierState.busy = false;
  }
  renderSqlClassifierPanel();
}

function describeSqlClassifierStatus(status) {
  if (!status) return "Nessuna esecuzione in questa sessione.";
  const run = status.run || {};
  const progress = status.progress || {};
  if (status.running) {
    if (progress.state === "reading-schema") return `In corso su ${run.target_id}: lettura dello schema...`;
    if (progress.total) return `In corso su ${run.target_id}: lotto ${progress.done ?? 0} di ${progress.total}.`;
    return `In corso su ${run.target_id}...`;
  }
  if (status.exit_code === null || status.exit_code === undefined) return "Nessuna esecuzione in questa sessione.";
  if (status.exit_code !== 0) {
    return `Ultima esecuzione fallita: ${progress.error || "vedi log"}`;
  }
  const report = status.report || {};
  const counts = report.counts || {};
  const parts = Object.entries(counts).map(([key, value]) => `${key} ${value}`).join(", ") || "nessuna colonna nuova";
  if (report.mode === "eval" && report.metrics) {
    const m = report.metrics;
    const pct = value => (value === null || value === undefined ? "n/d" : `${Math.round(value * 1000) / 10}%`);
    return `Valutazione (${report.model}) su ${m.total} colonne: precisione "in chiaro" ${pct(m.safe_precision)}, sensibili riconosciute ${pct(m.sensitive_recall)}, da rivedere ${pct(m.review_rate)}, falsi "in chiaro" ${m.unsafe_leaks.length}.`;
  }
  return `Ultima classificazione (${report.model || run.model}): ${parts}. Errori modello: ${(report.errors || []).length}.`;
}

function renderSqlClassifierPanel() {
  if (!sqlClassifierPanel) return;
  const targetId = sqlClassifierTargetId();
  if (!targetId) {
    sqlClassifierPanel.innerHTML = `<h4>Classifica schema</h4><p class="muted">Seleziona un target salvato per classificarne lo schema.</p>`;
    return;
  }
  if (!sqlClassifierState.loaded) {
    sqlClassifierState.loaded = true;
    refreshSqlClassifier();
  }
  const state = sqlClassifierState;
  const running = Boolean(state.status?.running);
  const disabled = running || state.busy ? "disabled" : "";
  const leaks = state.status?.report?.metrics?.unsafe_leaks || [];
  const logTail = state.status?.log_tail || [];
  const rows = state.proposals.map(item => {
    const checked = state.selected.has(item.key) ? "checked" : "";
    const signals = item.signals
      ? Object.entries(item.signals).map(([name, value]) => `${name} ${value}`).join(", ")
      : "";
    return `<tr>
      <td><input type="checkbox" data-sql-classifier-key="${escapeHtml(item.key)}" ${checked}></td>
      <td><code>${escapeHtml(item.key)}</code></td>
      <td>${escapeHtml(item.status)}</td>
      <td>${escapeHtml(item.kind || "")}</td>
      <td>${escapeHtml(item.source || "")}${item.model ? ` <span class="muted">${escapeHtml(item.model)}</span>` : ""}</td>
      <td title="${escapeHtml(signals)}">${escapeHtml(item.reason || "")}</td>
    </tr>`;
  }).join("");
  sqlClassifierPanel.innerHTML = `
    <h4>Classifica schema</h4>
    <p class="muted">Legge solo nomi e tipi delle colonne di <strong>${escapeHtml(targetId)}</strong> (mai i valori), decide con le regole quello che può e chiede al modello locale le colonne rimaste. Le proposte non cambiano nulla finché non le accetti: accettate diventano verdetti del catalogo.</p>
    <div class="sql-classifier-actions">
      <button type="button" id="sqlClassifierRunBtn" class="btn-ok" ${disabled}>Classifica schema</button>
      <label>Valuta su <input id="sqlClassifierEvalCount" type="number" min="1" max="5000" value="${escapeHtml(state.evalCount)}"> colonne già marcate</label>
      <button type="button" id="sqlClassifierEvalBtn" ${disabled}>Valuta modello</button>
      <button type="button" id="sqlClassifierRefreshBtn">Aggiorna</button>
    </div>
    <p class="muted">${escapeHtml(describeSqlClassifierStatus(state.status))}</p>
    ${leaks.length ? `<p class="db-target-inline-hint">Colonne che il modello avrebbe lasciato in chiaro ma sono sensibili: ${leaks.slice(0, 20).map(key => `<code>${escapeHtml(key)}</code>`).join(", ")}${leaks.length > 20 ? " ..." : ""}</p>` : ""}
    ${logTail.length ? `<pre class="sql-classifier-log">${escapeHtml(logTail.join("\n"))}</pre>` : ""}
    ${state.flash ? `<p class="settings-flash settings-flash-${escapeHtml(state.flashTone)}">${escapeHtml(state.flash)}</p>` : ""}
    <div class="sql-classifier-actions">
      <label>Mostra <select id="sqlClassifierFilter">${SQL_CLASSIFIER_FILTERS.map(([value, label]) => `<option value="${value}" ${state.filter === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>
      <span class="muted">${state.proposals.length} proposte, ${state.selected.size} selezionate</span>
    </div>
    <div class="sql-classifier-actions">
      <button type="button" id="sqlClassifierAcceptBtn" class="btn-ok" ${state.busy ? "disabled" : ""}>Accetta proposta</button>
      <button type="button" id="sqlClassifierSafeBtn" ${state.busy ? "disabled" : ""}>Segna in chiaro</button>
      <button type="button" id="sqlClassifierSensitiveBtn" ${state.busy ? "disabled" : ""}>Segna sensibile come</button>
      <select id="sqlClassifierKind">${SQL_CLASSIFIER_KINDS.map(kind => `<option value="${kind}" ${state.kind === kind ? "selected" : ""}>${kind}</option>`).join("")}</select>
      <button type="button" id="sqlClassifierRejectBtn" class="btn-warn" ${state.busy ? "disabled" : ""}>Scarta</button>
    </div>
    <div class="sql-classifier-table-wrap">
      <table class="jenkins-demos-table sql-classifier-table">
        <thead><tr><th><input type="checkbox" id="sqlClassifierSelectAll"></th><th>Colonna</th><th>Proposta</th><th>Tipo</th><th>Fonte</th><th>Motivo</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="6" class="muted">Nessuna proposta in questo filtro.</td></tr>`}</tbody>
      </table>
    </div>
  `;

  sqlClassifierPanel.querySelector("#sqlClassifierRunBtn")?.addEventListener("click", () => startSqlClassifier(false));
  sqlClassifierPanel.querySelector("#sqlClassifierEvalBtn")?.addEventListener("click", () => startSqlClassifier(true));
  sqlClassifierPanel.querySelector("#sqlClassifierRefreshBtn")?.addEventListener("click", () => refreshSqlClassifier());
  sqlClassifierPanel.querySelector("#sqlClassifierEvalCount")?.addEventListener("change", event => {
    sqlClassifierState.evalCount = Number(event.target.value) || 200;
  });
  sqlClassifierPanel.querySelector("#sqlClassifierFilter")?.addEventListener("change", async event => {
    sqlClassifierState.filter = event.target.value;
    sqlClassifierState.selected = new Set();
    try {
      await loadSqlClassifierProposals();
    } catch (error) {
      sqlClassifierState.flash = `Errore caricamento proposte: ${error.message}`;
      sqlClassifierState.flashTone = "error";
    }
    renderSqlClassifierPanel();
  });
  sqlClassifierPanel.querySelector("#sqlClassifierKind")?.addEventListener("change", event => {
    sqlClassifierState.kind = event.target.value;
  });
  sqlClassifierPanel.querySelector("#sqlClassifierSelectAll")?.addEventListener("change", event => {
    sqlClassifierState.selected = event.target.checked ? new Set(sqlClassifierState.proposals.map(item => item.key)) : new Set();
    renderSqlClassifierPanel();
  });
  sqlClassifierPanel.querySelectorAll("[data-sql-classifier-key]").forEach(input => {
    input.addEventListener("change", event => {
      const key = event.target.dataset.sqlClassifierKey;
      if (event.target.checked) sqlClassifierState.selected.add(key);
      else sqlClassifierState.selected.delete(key);
      const counter = sqlClassifierPanel.querySelector(".sql-classifier-actions .muted");
      if (counter) counter.textContent = `${sqlClassifierState.proposals.length} proposte, ${sqlClassifierState.selected.size} selezionate`;
    });
  });
  sqlClassifierPanel.querySelector("#sqlClassifierAcceptBtn")?.addEventListener("click", () => decideSqlClassifierProposals("accept"));
  sqlClassifierPanel.querySelector("#sqlClassifierSafeBtn")?.addEventListener("click", () => decideSqlClassifierProposals("accept", { as_verdict: "safe" }));
  sqlClassifierPanel.querySelector("#sqlClassifierSensitiveBtn")?.addEventListener("click", () =>
    decideSqlClassifierProposals("accept", { as_verdict: "sensitive", kind: sqlClassifierState.kind })
  );
  sqlClassifierPanel.querySelector("#sqlClassifierRejectBtn")?.addEventListener("click", () => decideSqlClassifierProposals("reject"));
}
