const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const frontendDir = path.join(__dirname, '../frontend');
const source = fs.readFileSync(path.join(frontendDir, 'exodia-panel.js'), 'utf8');
const html = fs.readFileSync(path.join(frontendDir, 'index.html'), 'utf8');
const PAYLOAD = '<img src=x onerror="globalThis.pwned=1">';

class Element {
  constructor(tag = 'div') {
    this.tag = tag; this.children = []; this.dataset = {}; this.className = ''; this.listeners = {}; this.own = '';
    this.disabled = false;
    this.classList = {toggle: (name, on) => {
      const names = new Set(this.className.split(' ').filter(Boolean));
      if (on) names.add(name); else names.delete(name);
      this.className = [...names].join(' ');
    }};
  }
  set innerHTML(_value) { throw new Error('the Exodia panel must not use innerHTML'); }
  set textContent(value) { this.children = []; this.own = String(value ?? ''); }
  get textContent() { return this.own + this.children.map(child => child.textContent).join(' '); }
  append(...nodes) { this.children.push(...nodes); }
  appendChild(node) { this.children.push(node); return node; }
  replaceChildren(...nodes) { this.own = ''; this.children = nodes; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  all(tag) { return [...(this.tag === tag ? [this] : []), ...this.children.flatMap(child => child.all(tag))]; }
}

const STATUS = {
  state: 'idle', dryRun: true, trustLevel: 'simulate', runtime: {provider: 'claude-code', model: 'sonnet'},
  startedAt: '2026-12-22T08:00:00Z', nextCycleAt: '2026-12-22T10:15:00Z',
  lastCycle: {id: 'c1', startedAt: '2026-12-22T10:00:00Z', endedAt: '2026-12-22T10:05:30Z', status: 'completed', error: null, followUps: 1, intake: 0},
  queue: {openPullRequests: 2, actionable: 1, waitingReview: 1, needsHuman: 0}, approvals: {pending: 0},
  budget: {maxUsdPerRun: 5, spentTodayUsd: 3.26, spentTotalUsd: 41.9},
  memory: {recalls: 9, itemsUsed: 11, notes: 14, saves: 2, failures: 0, degraded: false},
  counters: {ticketsTriaged: 5, pullRequestsOpened: 6, merged: 4, declined: 1, blocked: 0, failed: 0}
};
const ITEM = {ticketKey: 'DEMO-1', summary: 'Titolo', repoTarget: 'api', phase: 'follow_up', status: 'pr_opened', reason: '',
  branchName: 'exodia/demo-1', pullRequestUrl: 'https://bitbucket.org/w/r/pull-requests/57', rounds: 1, costUsd: 1.5, memoryItems: 3,
  updatedAt: '2026-12-22T10:05:30Z'};
const RUN = {id: 'c1', kind: 'cycle', startedAt: '2026-12-22T10:00:00Z', endedAt: '2026-12-22T10:05:30Z', status: 'failed',
  ticketCount: 1, pullRequestsOpened: 0, costUsd: 0.004, error: 'timeout'};

function panel({status = STATUS, items = [], runs = [], running = true, health = {state: 'idle', dryRun: true}, confirm = true, fail = {}} = {}) {
  const elements = new Map();
  const calls = [];
  const confirms = [];
  const ctx = {
    URL, Intl, calls, confirms, notices: [], renders: 0,
    advancedServiceId: 'exodia',
    tabExodiaBtn: new Element('button'),
    document: {createElement: tag => new Element(tag), getElementById: id => {
      assert.ok(html.includes(`id="${id}"`), `#${id} is missing from index.html`);
      if (!elements.has(id)) elements.set(id, new Element());
      return elements.get(id);
    }},
    window: {confirm: text => { confirms.push(text); return confirm; }},
    supportsExodiaAdmin: id => id === 'exodia',
    getRuntimeStatus: () => ({running, health_details: running ? health : null}),
    refreshServiceStatus: async () => {}, setAdvancedTab: () => {}, renderCards: () => { ctx.renders += 1; },
    showNotice: message => ctx.notices.push(message),
    formatTimestamp: value => (value ? `T(${value})` : 'n/d'),
    appendEmptyTableRow: (tbody, _columns, text) => { const row = new Element('tr'); row.textContent = text; tbody.appendChild(row); },
    apiJson: async (url, options = {}) => {
      calls.push(`${options.method || 'GET'} ${url}`);
      const name = url.split('/').pop().split('?')[0];
      if (fail[name]) throw new Error(fail[name]);
      return {status, items: {items}, runs: {runs}}[name] || {ok: true, state: 'paused'};
    }
  };
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  ctx.el = id => ctx.document.getElementById(id);
  return ctx;
}

test('normal state shows mode, queue, spend, tickets and cycles', async () => {
  const c = panel({items: [ITEM], runs: [RUN]});
  await c.refreshExodiaPanel('exodia');
  assert.deepEqual(c.calls.sort(), ['items', 'runs?limit=20', 'status'].map(x => `GET /api/services/exodia/exodia-admin/${x}`));
  assert.match(c.el('exodiaMode').textContent, /Dry-run.*nessuna scrittura/);
  assert.match(c.el('exodiaMode').className, /exodia-mode-dry/);
  assert.match(c.el('exodiaSummary').textContent, /In attesa.*claude-code · sonnet.*simulate/);
  const tiles = c.el('exodiaTiles').textContent;
  for (const text of ['PR aperte in coda 2 da lavorare 1', 'nessuna domanda aperta', '3,26', '41,90', 'Ricordi usati (LLM Memory) 11', 'PR integrate 4', '5 min 30 s', 'PR riprese 1 · ticket nuovi 0']) {
    assert.ok(tiles.includes(text), `${text} not in: ${tiles}`);
  }
  assert.match(c.el('exodiaItemsBody').textContent, /DEMO-1 Titolo.*PR aperta.*fase: revisione PR.*PR #57.*exodia\/demo-1.*1 giro/);
  assert.match(c.el('exodiaRunsBody').textContent, /fallito timeout.*< 0,01/);
  assert.equal(c.el('exodiaPauseBtn').disabled, false);
  assert.equal(c.el('exodiaResumeBtn').disabled, true);
  assert.equal(c.el('exodiaCycleBtn').disabled, false);
});

test('real mode is unmistakable and a cycle needs a confirmation', async () => {
  const refused = panel({status: {...STATUS, dryRun: false}, confirm: false});
  await refused.refreshExodiaPanel('exodia');
  assert.match(refused.el('exodiaMode').className, /exodia-mode-real/);
  assert.match(refused.el('exodiaMode').textContent, /Reale.*scrive davvero/);
  await refused.runExodiaAction('exodia', 'cycle');
  assert.equal(refused.confirms.length, 1);
  assert.equal(refused.calls.some(call => call.startsWith('POST')), false);

  const accepted = panel({status: {...STATUS, dryRun: false}});
  await accepted.refreshExodiaPanel('exodia');
  await accepted.runExodiaAction('exodia', 'cycle');
  assert.ok(accepted.calls.includes('POST /api/services/exodia/exodia-admin/cycle'));

  const dry = panel();
  await dry.refreshExodiaPanel('exodia');
  await dry.runExodiaAction('exodia', 'cycle');
  assert.equal(dry.confirms.length, 0);
});

test('an unknown mode is never presented as dry-run', async () => {
  const c = panel({status: {...STATUS, dryRun: undefined}, confirm: false});
  await c.refreshExodiaPanel('exodia');
  assert.match(c.el('exodiaMode').textContent, /Modalità n\/d/);
  await c.runExodiaAction('exodia', 'cycle');
  assert.equal(c.confirms.length, 1);
});

test('buttons follow the state', async () => {
  for (const [state, pause, resume, cycle] of [['idle', 1, 0, 1], ['running', 1, 0, 0], ['paused', 0, 1, 0], ['stopping', 0, 0, 0], ['other', 0, 0, 0]]) {
    const c = panel({status: {...STATUS, state}});
    await c.refreshExodiaPanel('exodia');
    assert.deepEqual(['Pause', 'Resume', 'Cycle'].map(name => Number(!c.el(`exodia${name}Btn`).disabled)), [pause, resume, cycle], state);
  }
});

test('empty, stopped and failing Exodia each say what is going on', async () => {
  const empty = panel({status: {...STATUS, lastCycle: null, nextCycleAt: null, memory: null, budget: {maxUsdPerRun: 0, spentTodayUsd: 0, spentTotalUsd: 0}}});
  await empty.refreshExodiaPanel('exodia');
  assert.match(empty.el('exodiaItemsBody').textContent, /Nessun ticket lavorato/);
  assert.match(empty.el('exodiaRunsBody').textContent, /Nessun ciclo eseguito/);
  assert.match(empty.el('exodiaTiles').textContent, /nessun limite per ciclo/);
  assert.equal(/undefined|NaN|null/.test(empty.el('exodiaTiles').textContent), false);

  const stopped = panel({running: false});
  await stopped.refreshExodiaPanel('exodia');
  assert.deepEqual(stopped.calls, []);
  assert.match(stopped.el('exodiaSummary').textContent, /Exodia è fermo/);
  assert.match(stopped.el('exodiaItemsBody').textContent, /Avvia Exodia/);
  assert.match(stopped.el('exodiaMode').className, /hidden/);
  assert.equal(stopped.el('exodiaPauseBtn').disabled, true);

  const message = 'Exodia rifiuta la chiave della dashboard: riavvia il servizio dalla dashboard.';
  const denied = panel({fail: {status: message, items: message, runs: message}});
  await denied.refreshExodiaPanel('exodia');
  assert.ok(denied.el('exodiaSummary').textContent.includes(message));
  assert.match(denied.el('exodiaSummary').className, /exodia-summary-error/);
  assert.ok(denied.el('exodiaRunsBody').textContent.includes(message));
  assert.equal(denied.el('exodiaCycleBtn').disabled, true);
});

test('a refused action shows the reason and reloads the state', async () => {
  const c = panel({fail: {cycle: 'Operazione non possibile adesso'}});
  await c.refreshExodiaPanel('exodia');
  await c.runExodiaAction('exodia', 'cycle');
  assert.equal(c.el('exodiaFlash').textContent, 'Operazione non possibile adesso');
  assert.match(c.el('exodiaFlash').className, /settings-flash-error/);
  assert.equal(c.calls.filter(call => call.endsWith('/status')).length, 2);
  assert.equal(c.notices.length, 0);
  assert.equal(c.el('exodiaCycleBtn').disabled, false);
});

test('pull request links need http(s) and texts stay texts', async () => {
  const bad = ['javascript:alert(1)', 'data:text/html,x', 'JaVaScRiPt:alert(1)', '/relative', '', null, 'file:///etc/passwd'];
  const c = panel({items: bad.map(pullRequestUrl => ({...ITEM, pullRequestUrl, summary: PAYLOAD, status: PAYLOAD, reason: PAYLOAD})),
    runs: [{...RUN, error: PAYLOAD}]});
  await c.refreshExodiaPanel('exodia');
  assert.equal(c.el('exodiaItemsBody').all('a').length, 0);
  assert.ok(c.el('exodiaItemsBody').textContent.includes(PAYLOAD));

  const good = panel({items: [ITEM, {...ITEM, pullRequestUrl: 'http://git.local/x'}]});
  await good.refreshExodiaPanel('exodia');
  const links = good.el('exodiaItemsBody').all('a');
  assert.deepEqual(links.map(link => link.textContent), ['PR #57', 'Apri la PR']);
  assert.ok(links.every(link => link.rel === 'noopener noreferrer' && link.target === '_blank'));
  assert.equal(/innerHTML|insertAdjacentHTML|outerHTML/.test(source), false);
});

test('an unchanged refresh leaves the rendered rows alone and a late answer is ignored', async () => {
  const c = panel({items: [ITEM]});
  await c.refreshExodiaPanel('exodia');
  const row = c.el('exodiaItemsBody').children[0];
  await c.refreshExodiaPanel('exodia');
  assert.equal(c.el('exodiaItemsBody').children[0], row);

  const waiting = [];
  const answers = c.apiJson;
  c.apiJson = url => new Promise(resolve => waiting.push(() => resolve(answers(url))));
  const slow = c.loadExodiaAdmin('exodia');
  c.apiJson = async () => { throw new Error('newer answer'); };
  await c.loadExodiaAdmin('exodia');
  waiting.forEach(release => release());
  await slow;
  assert.equal(c.getExodiaState('exodia').error, 'newer answer');
});

test('stopping Exodia during a cycle asks first; other cases do not', () => {
  const busy = panel({health: {state: 'running', dryRun: false}, confirm: false});
  assert.equal(busy.confirmExodiaInterruption('exodia', 'stop'), false);
  assert.equal(busy.confirmExodiaInterruption('exodia', 'restart'), false);
  assert.equal(busy.confirmExodiaInterruption('exodia', 'start'), true);
  assert.equal(busy.confirmExodiaInterruption('llm-memory', 'stop'), true);
  assert.equal(panel({confirm: false}).confirmExodiaInterruption('exodia', 'stop'), true);
});

test('the service card shows mode and state from /health', () => {
  const c = panel();
  assert.equal(c.exodiaCardLine({running: true, health_details: {state: 'paused', dryRun: false}}).textContent, 'Reale In pausa');
  assert.equal(c.exodiaCardLine({running: false, health_details: null}), null);
});
