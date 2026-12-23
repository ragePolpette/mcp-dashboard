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
  state: 'idle', paused: false, dryRun: true, trustLevel: 'simulate', runtime: {provider: 'claude-code', model: 'test-model'},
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

// The real function: the panel and the cards must agree on when Exodia is stopping.
const appSource = fs.readFileSync(path.join(frontendDir, 'app.js'), 'utf8');
const runtimeStateSource = /function effectiveRuntimeState[\s\S]*?\r?\n}\r?\n/.exec(appSource)[0];

function panel({status = STATUS, items = [], runs = [], running = true, stopping = false, controllable = true, ui = {}, health = {state: 'idle', dryRun: true}, confirm = true, fail = {}, hang = false} = {}) {
  const elements = new Map();
  const calls = [];
  const confirms = [];
  const ctx = {
    URL, Intl, AbortSignal: {timeout: ms => ({ms})}, calls, confirms, notices: [], renders: 0,
    advancedServiceId: 'exodia',
    tabExodiaBtn: new Element('button'),
    document: {createElement: tag => new Element(tag), getElementById: id => {
      assert.ok(html.includes(`id="${id}"`), `#${id} is missing from index.html`);
      if (!elements.has(id)) elements.set(id, new Element());
      return elements.get(id);
    }},
    window: {confirm: text => { confirms.push(text); return confirm; }},
    supportsExodiaAdmin: service => (service.id || service) === 'exodia',
    runtime: {running, stopping, control_available: controllable, health_details: running ? health : null},
    getRuntimeStatus: () => ctx.runtime,
    getServiceState: () => ui,
    services: [{id: 'llm-memory'}, {id: 'exodia'}],
    status,
    controls: [], controlAction: (id, action) => ctx.controls.push(`${action} ${id}`),
    refreshServiceStatus: async () => {}, setAdvancedTab: () => {}, renderCards: () => { ctx.renders += 1; },
    showNotice: message => ctx.notices.push(message),
    formatTimestamp: value => (value ? `T(${value})` : 'n/d'),
    appendEmptyTableRow: (tbody, _columns, text) => { const row = new Element('tr'); row.textContent = text; tbody.appendChild(row); },
    apiJson: async (url, options = {}) => {
      calls.push(`${options.method || 'GET'} ${url}`);
      const name = url.split('/').pop().split('?')[0];
      if (hang) {
        assert.ok(options.signal?.ms <= 3000, 'a request the user waits for needs a time limit');
        throw new Error('signal timed out');
      }
      if (fail[name]) throw new Error(fail[name]);
      return {status: ctx.status, items: {items}, runs: {runs}}[name] || {ok: true, state: ctx.status.state};
    }
  };
  vm.createContext(ctx);
  vm.runInContext(runtimeStateSource + source, ctx);
  ctx.el = id => ctx.document.getElementById(id);
  return ctx;
}

test('normal state shows mode, queue, spend, tickets and cycles', async () => {
  const c = panel({items: [ITEM], runs: [RUN]});
  await c.refreshExodiaPanel('exodia');
  assert.deepEqual(c.calls.sort(), ['items', 'runs?limit=20', 'status'].map(x => `GET /api/services/exodia/exodia-admin/${x}`));
  assert.match(c.el('exodiaMode').textContent, /Dry-run.*nessuna scrittura/);
  assert.match(c.el('exodiaMode').className, /exodia-mode-dry/);
  assert.match(c.el('exodiaSummary').textContent, /In attesa.*claude-code · test-model.*simulate/);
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

test('a pause during a cycle is visible and can be undone before the cycle ends', async () => {
  const pressed = c => ['Pause', 'Resume', 'Cycle'].map(name => Number(!c.el(`exodia${name}Btn`).disabled));
  const c = panel({status: {...STATUS, state: 'running', nextCycleAt: null}});
  await c.refreshExodiaPanel('exodia');
  assert.deepEqual(pressed(c), [1, 0, 0]);
  c.status = {...c.status, paused: true};
  await c.runExodiaAction('exodia', 'pause');
  assert.match(c.notices[0], /Pausa.*ciclo in corso finisce/);
  assert.match(c.el('exodiaSummary').textContent, /^Ciclo in corso In pausa dopo questo ciclo/);
  assert.match(c.el('exodiaTiles').textContent, /riprendi per ripianificare/);
  assert.deepEqual(pressed(c), [0, 1, 0]);
  c.status = {...c.status, paused: false};
  await c.runExodiaAction('exodia', 'resume');
  assert.deepEqual(pressed(c), [1, 0, 0]);
  assert.equal(c.el('exodiaSummary').textContent.includes('In pausa'), false);

  assert.equal(panel({health: {state: 'running', paused: true, dryRun: true}}).exodiaCardLine('exodia').textContent,
    'Dry-run Ciclo in corso In pausa dopo questo ciclo');
  // An Exodia that does not report it: resuming is harmless, so it stays possible.
  const older = panel({status: {...STATUS, state: 'running', paused: undefined}});
  await older.refreshExodiaPanel('exodia');
  assert.deepEqual(pressed(older), [1, 1, 0]);
  const idle = panel();
  await idle.refreshExodiaPanel('exodia');
  await idle.runExodiaAction('exodia', 'pause');
  assert.equal(idle.notices[0], 'Exodia in pausa: nessun nuovo ciclo parte.');
});

test('durations carry the rounding into the next unit', () => {
  const c = panel();
  const text = seconds => c.exodiaDuration('2026-12-22T10:00:00.000Z', new Date(Date.parse('2026-12-22T10:00:00.000Z') + seconds * 1000).toISOString());
  assert.deepEqual([0.2, 59.4, 59.7, 119.6, 330, 3599.8, 5400].map(text),
    ['0 s', '59 s', '1 min 0 s', '2 min 0 s', '5 min 30 s', '1 h 0 min', '1 h 30 min']);
});

test('a ticket put off because a server is not available reads as such', async () => {
  const c = panel({items: [{...ITEM, status: 'deferred_unavailable'}]});
  await c.refreshExodiaPanel('exodia');
  assert.match(c.el('exodiaItemsBody').textContent, /rimandato \(server non disponibile\)/);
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
  assert.match(stopped.el('exodiaSummary').textContent, /Spenta.*Resta spenta finché non la riaccendi, anche se riavvii la dashboard/);
  assert.match(stopped.el('exodiaItemsBody').textContent, /Accendi Exodia/);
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

const buttons = c => ['Start', 'Stop', 'Pause'].map(name => Number(!c.el(`exodia${name}Btn`).disabled));

test('Spegni and Accendi follow the process, not what Exodia answers', async () => {
  const on = panel();
  await on.refreshExodiaPanel('exodia');
  assert.deepEqual(buttons(on), [0, 1, 1]);
  on.el('exodiaStopBtn').listeners.click();
  assert.deepEqual(on.controls, ['stop exodia']);

  const paused = panel({status: {...STATUS, state: 'paused'}});
  await paused.refreshExodiaPanel('exodia');
  assert.deepEqual(buttons(paused), [0, 1, 0]);

  const off = panel({running: false});
  await off.refreshExodiaPanel('exodia');
  assert.deepEqual(buttons(off), [1, 0, 0]);
  off.el('exodiaStartBtn').listeners.click();
  assert.deepEqual(off.controls, ['start exodia']);

  // Key of an earlier dashboard process, or no answer at all: it can still be switched off.
  const denied = panel({fail: {status: 'chiave', items: 'chiave', runs: 'chiave'}});
  await denied.refreshExodiaPanel('exodia');
  assert.deepEqual(buttons(denied), [0, 1, 0]);

  const unmanaged = panel({controllable: false});
  await unmanaged.refreshExodiaPanel('exodia');
  assert.deepEqual(buttons(unmanaged), [0, 0, 1]);
});

test('while it stops the panel says so, keeps the data and offers nothing to press', async () => {
  const cases = {
    'this tab': c => Object.assign(c.getServiceState(), {actionBusy: true, pendingAction: 'stop'}),
    'another tab or kill-all': c => { c.runtime.stopping = true; },
    'Exodia itself': c => { c.runtime.health_details = {state: 'stopping', dryRun: true}; }
  };
  for (const [who, change] of Object.entries(cases)) {
    const c = panel({items: [ITEM], ui: {}});
    await c.refreshExodiaPanel('exodia');
    change(c);
    const before = c.calls.length;
    await c.refreshExodiaPanel('exodia');
    assert.equal(c.calls.length, before, `${who}: no request to a port that is closing`);
    assert.match(c.el('exodiaSummary').textContent, /^In arresto.*in modo ordinato/, who);
    assert.equal(c.el('exodiaStopBtn').textContent, 'In arresto…');
    assert.deepEqual(buttons(c), [0, 0, 0], who);
    assert.match(c.el('exodiaItemsBody').textContent, /DEMO-1/);
    assert.equal(c.exodiaCardLine('exodia').textContent, 'In arresto');
  }
  const late = panel({stopping: true});
  await late.refreshExodiaPanel('exodia');
  assert.match(late.el('exodiaItemsBody').textContent, /si sta spegnendo/);
});

test('switching off asks first during a cycle, in real mode or when Exodia does not answer', async () => {
  const cases = [
    [{state: 'running', dryRun: true}, /ciclo: verrà interrotto.*alla prossima accensione/],
    [{state: 'running', paused: true, dryRun: true}, /ciclo: verrà interrotto.*resta in pausa.*Riprendi/],
    [{state: 'idle', dryRun: false}, /modalità reale/],
    [{state: 'paused'}, /modalità reale/],
    [null, /non risponde/]
  ];
  for (const [health, text] of cases) {
    const c = panel({health, status: health, fail: health ? {} : {status: 'non raggiungibile'}, confirm: false});
    assert.equal(await c.confirmExodiaInterruption('exodia', 'stop'), false);
    assert.match(c.confirms[0], text);
    assert.match(c.confirms[0], /usa Pausa[\s\S]*Spegnere Exodia\?$/);
    assert.equal(await c.confirmExodiaInterruption('exodia', 'restart'), false);
    assert.match(c.confirms[1], /Riavviare Exodia\?$/);
    assert.equal(await c.confirmExodiaInterruption('exodia', 'start'), true);
    assert.equal(await c.confirmExodiaInterruption('llm-memory', 'stop'), true);
    assert.match(await c.exodiaKillAllWarning(), text);
  }
  const quiet = panel({confirm: false});
  assert.equal(await quiet.confirmExodiaInterruption('exodia', 'stop'), true);
  assert.equal(await quiet.exodiaKillAllWarning(), '');
  const off = panel({running: false, confirm: false});
  assert.equal(await off.confirmExodiaInterruption('exodia', 'stop'), true);
  assert.deepEqual(off.calls, []);

  // A forced end is not an orderly one: the ticket waits for the next planned cycle.
  const denied = panel({health: {state: 'running', dryRun: true}, fail: {status: 'chiave'}, confirm: false});
  await denied.confirmExodiaInterruption('exodia', 'stop');
  assert.match(denied.confirms[0], /probabilmente forzata.*primo ciclo pianificato/);
  assert.equal(/viene ripreso alla prossima/.test(denied.confirms[0]), false);
});

test('the confirmation asks Exodia now instead of using the last refresh', async () => {
  // The cycle was running at the last refresh and has ended since; the panel may not even be open.
  const ended = panel({status: {...STATUS, state: 'running'}, health: {state: 'running', dryRun: true}, confirm: false});
  await ended.refreshExodiaPanel('exodia');
  ended.status = STATUS;
  assert.equal(await ended.confirmExodiaInterruption('exodia', 'stop'), true);
  assert.deepEqual(ended.confirms, []);

  const begun = panel({confirm: false});
  await begun.refreshExodiaPanel('exodia');
  begun.status = {...STATUS, state: 'running'};
  assert.equal(await begun.confirmExodiaInterruption('exodia', 'stop'), false);
  assert.match(begun.confirms[0], /sta eseguendo un ciclo/);

  // Its own /health still speaks for an Exodia that does not answer the dashboard in time.
  const hanging = panel({hang: true, health: {state: 'running', dryRun: true}, confirm: false});
  assert.equal(await hanging.confirmExodiaInterruption('exodia', 'stop'), false);
  assert.match(hanging.confirms[0], /probabilmente forzata/);

  const twice = panel({status: {...STATUS, state: 'running'}});
  const presses = [twice.confirmExodiaInterruption('exodia', 'stop'), twice.confirmExodiaInterruption('exodia', 'stop')];
  assert.deepEqual(await Promise.all(presses), [true, false]);
  assert.equal(twice.confirms.length, 1);
});

test('the outcome says whether Exodia closed by itself', () => {
  const c = panel();
  const text = (action, payload) => c.exodiaControlNotice(action, payload).message;
  assert.equal(text('stop', {graceful: true}), 'Exodia spenta.');
  assert.equal(text('stop', {graceful: null, result: 'already_stopped'}), 'Exodia spenta.');
  assert.equal(text('start', {}), 'Exodia accesa.');
  assert.equal(text('restart', {stop: {graceful: true}}), 'Exodia riavviata.');
  assert.match(text('stop', {graceful: false, graceful_reason: 'key_rejected'}), /chiusura forzata.*non ne accetta la chiave/);
  assert.match(text('restart', {stop: {graceful: false, graceful_reason: 'timeout'}}), /riavviata, ma.*tempo previsto/);
  assert.match(text('stop', {graceful: false, graceful_reason: 'incomplete'}), /lavoro incompiuto: il ciclo in corso non si è interrotto in tempo/);
  assert.match(text('stop', {graceful: false, graceful_reason: 'toString'}), /non si è chiusa da sola/);
  assert.equal(c.exodiaControlNotice('stop', {graceful: false}).options.kind, 'warn');
  assert.match(c.exodiaControlFailure({result: 'still_running'}), /ancora accesa/);
  assert.equal(c.exodiaControlFailure({result: 'stopped'}), '');
});

test('the service card shows mode and state from /health', () => {
  assert.equal(panel({health: {state: 'paused', dryRun: false}}).exodiaCardLine('exodia').textContent, 'Reale In pausa');
  assert.equal(panel({running: false}).exodiaCardLine('exodia').textContent, 'Spenta');
  assert.equal(panel({health: null}).exodiaCardLine('exodia'), null);
});
