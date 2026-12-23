import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { extendFakeNode } from './fake-dom-extras.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const appJs = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/app.js'), 'utf8');
const styleCss = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/style.css'), 'utf8');
const shellHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell.hoon'), 'utf8');
const helperHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/shell/helper.hoon'), 'utf8');
const mcpHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/shell/mcp.hoon'), 'utf8');
const helperPrompt = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/helper-prompt.md'), 'utf8');
const callToolHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/tool-bundle/tools/call-tool.hoon'), 'utf8');
const listToolsHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/tool-bundle/tools/list-tools.hoon'), 'utf8');

async function flushAsync(turns = 8) {
  for (let i = 0; i < turns; i++) {
    await new Promise((r) => setImmediate(r));
  }
}

function makeShellEnv(opts = {}) {
  const byId = new Map();
  class ClassList {
    constructor() { this.set = new Set(); }
    add(...cs) { cs.forEach((c) => { if (c) this.set.add(c); }); }
    remove(...cs) { cs.forEach((c) => { if (c) this.set.delete(c); }); }
    contains(c) { return this.set.has(c); }
    toggle(c, f) { const on = f === undefined ? !this.set.has(c) : !!f; if (on) this.set.add(c); else this.set.delete(c); return on; }
  }
  class StubNode {
    constructor(tag) {
      this.tagName = String(tag || 'div').toUpperCase();
      this.children = [];
      this.style = {};
      this.dataset = {};
      this.attrs = {};
      this.listeners = {};
      this.classList = new ClassList();
      this._text = '';
      this._html = '';
      this.value = '';
      this.disabled = false;
      this.checked = false;
      this.scrollTop = 0;
      this.scrollHeight = 400;
      this.clientHeight = 400;
      this.parentNode = null;
    }
    set className(v) {
      this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean));
    }
    get className() { return [...this.classList.set].join(' '); }
    set textContent(v) { this._text = String(v == null ? '' : v); this._html = ''; this.children = []; }
    get textContent() {
      if (this.children.length) return this.children.map((c) => c.textContent).join(' ');
      return this._text || this._html.replace(/<[^>]+>/g, ' ');
    }
    set innerHTML(v) { this._html = String(v == null ? '' : v); this._text = ''; this.children = []; }
    get innerHTML() {
      if (this.children.length) return this.children.map((c) => c.innerHTML || c.textContent).join('');
      return this._html;
    }
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
    removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    contains(n) { return n === this || this.children.some((c) => c.contains && c.contains(n)); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    focus() {}
    blur() {}
    select() {}
    querySelectorAll(sel) {
      const out = [];
      const cls = sel.includes('.') ? sel.split('.').pop() : null;
      const walk = (n) => {
        for (const c of n.children) {
          if (cls && c.classList.contains(cls)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }
  extendFakeNode(StubNode);

  const root = new StubNode('body');
  const reg = (id, tag = 'div', parent = root) => {
    const n = new StubNode(tag);
    n.id = id;
    byId.set(id, n);
    parent.appendChild(n);
    return n;
  };

  for (const id of [
    'app', 'home-main', 'tiles', 'tiles-top', 'loading-tile', 'hidden-btn', 'tile-tabs',
    'daily-actions', 'bento-section', 'bento-grid', 'bento-subtitle',
    'utilities-dock', 'utilities-strip', 'cmd-bar', 'cmd-input', 'cmd-ask', 'cmd-clear', 'cmd-results',
    'bell', 'bell-count', 'bell-backdrop', 'bell-notes', 'bell-ack-all',
    'profile-backdrop', 'set-menu', 'set-window', 'set-back', 'set-title', 'pref-solo', 'pref-assistant-name', 'prof-ship', 'prof-copied',
    'me-backdrop', 'me-form', 'me-facets', 'me-saved',
    'get-backdrop', 'get-panel', 'get-title', 'peer-ship', 'peer-suggest', 'peer-lists',
    'ask-view', 'ask-scroll', 'ask-live-status', 'ask-model-chip', 'ask-usage-dock', 'ask-usage-pill', 'ask-token-meter', 'ask-stop',
    'helper-title', 'helper-body', 'helper-balance', 'helper-meta',
    'helper-topup', 'helper-topup-btn', 'helper-topup-presets', 'helper-topup-input', 'helper-topup-go', 'helper-topup-status',
    'helper-followup', 'helper-send',
    'dialer-backdrop', 'dialer-panel', 'dialer-input', 'dialer-status', 'dialer-contacts',
    'edit-backdrop', 'edit-title', 'edit-json', 'edit-status', 'edit-close', 'edit-save',
    'edit-raw', 'edit-edit', 'edit-uninstall', 'edit-hide', 'edit-preview', 'edit-preview-title',
    'edit-fields', 'edit-form', 'f-title', 'f-href', 'f-info', 'f-color', 'f-color-pick', 'f-image', 'f-kind'
  ]) {
    reg(id);
  }

  const doc = {
    documentElement: new StubNode('html'),
    body: root,
    head: new StubNode('head'),
    activeElement: null,
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => new StubNode(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {}
  };

  const fetchCalls = [];
  const fetchFn = opts.fetch || (async (url, init) => {
    fetchCalls.push({ url, init });
    if (url === '/apps/grubbery/helper/status') {
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({
          ready: true, configured: true, funded: true, free: false, low_balance: false,
          balance_micro: 4820000, balance_text: '$4.82', mode: 'lease', vendor: '~nisfeb',
          model: 'anthropic/claude-sonnet', assistant_name: 'Assistant', streaming: true
        })
      };
    }
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}), text: async () => '' };
  });

  const timers = [];
  const ctx = {
    console,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    URL,
    TextDecoder,
    AbortController,
    document: doc,
    navigator: { clipboard: { writeText: async () => {} } },
    location: { pathname: '/apps/grubbery/ask', search: '', hash: '', href: 'http://localhost/apps/grubbery/ask' },
    history: { pushState: () => {}, replaceState: () => {} },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    fetch: fetchFn,
    EventSource: function () { return { close() {}, addEventListener() {} }; },
    addEventListener: () => {},
    dispatchEvent: () => {},
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
    grubberyPush: { init: () => {} },
    grubberyPermitSummary: { summarize: () => ({}) }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.createContext(ctx);
  const inboxUtilJs = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/inbox-util.js'), 'utf8');
  vm.runInContext(inboxUtilJs, ctx, { filename: 'inbox-util.js' });
  // Expose helperUtil and askHelper for direct unit/component verification
  const instrumented = appJs.replace(
    '  function closeHelperNow(fromPopstate) {',
    '  window.__testHooks = { helperUtil: helperUtil, askHelper: askHelper, stopHelperStream: stopHelperStream, getTurns: function() { return helperTurns; }, submitHelperConfirmation: submitHelperConfirmation };\n  function closeHelperNow(fromPopstate) {'
  );
  assert.notEqual(instrumented, appJs, 'test hook anchor must match app.js');
  vm.runInContext(instrumented, ctx, { filename: 'app.js' });
  return { ctx, byId, fetchCalls };
}

function makeSseResponse(chunks) {
  const enc = new TextEncoder();
  let idx = 0;
  return {
    ok: true,
    status: 200,
    headers: { get: (k) => (String(k).toLowerCase() === 'content-type' ? 'text/event-stream' : '') },
    body: {
      getReader() {
        return {
          async read() {
            if (idx >= chunks.length) return { done: true, value: undefined };
            return { done: false, value: enc.encode(chunks[idx++]) };
          },
          cancel() {}
        };
      }
    }
  };
}

test('shell app.js compiles cleanly and exposes tool & confirmation helpers', () => {
  new vm.Script(appJs, { filename: 'app.js' });
  const { ctx } = makeShellEnv();
  const hu = ctx.__testHooks.helperUtil;
  assert.equal(hu.formatConfirmCategory('financial'), 'Financial action');
  assert.equal(hu.formatConfirmCategory('messaging'), 'Send message');
  assert.equal(hu.formatConfirmCategory('app'), 'App management');
  assert.equal(hu.formatConfirmCategory('destructive'), 'Destructive action');
  assert.equal(hu.formatConfirmCategory('write'), 'Write action');
  assert.equal(hu.formatConfirmCategory('other'), 'Confirmation required');
  assert.equal(hu.safeConfirmCategory('financial primary hdr-btn'), 'default');
  assert.equal(hu.safeToolStatus('ok injected-class'), 'ok');
  assert.equal(hu.formatToolLabel('orrery/orrery_state'), 'orrery / orrery_state');
  assert.equal(hu.formatToolLabel('armillary_balance'), 'armillary_balance');
});

test('Confirmation UI guards against double-click, non-JSON 200, XSS strings, and finalizes running chips', async () => {
  const requests = [];
  const sseBody = [
    'event: meta\ndata: {"model":"m1","assistant_name":"Assistant","tools_enabled":true}\n\n',
    'event: tool_start\ndata: {"id":"","tool":"<img src=x onerror=alert(1)>"}\n\n',
    'event: confirm\ndata: {"id":"0v1.xss1","tool":"<img src=x onerror=1>","category":"financial primary","summary":"<script>alert(1)</script>","args":{"text":"<b>hi</b>"}}\n\n',
    'event: confirm\ndata: {"id":"0v1.xss1","tool":"duplicate","category":"financial","summary":"dup","args":{}}\n\n',
    'event: delta\ndata: {"text":"Please review."}\n\n',
    'event: done\ndata: {"model":"m1","truncated":false}\n\n'
  ];

  const { ctx, byId } = makeShellEnv({
    fetch: async (url, init) => {
      requests.push({ url, body: init && init.body });
      if (url === '/apps/grubbery/helper/stream') return makeSseResponse(sseBody);
      if (url === '/apps/grubbery/helper/confirm') {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'text/html' },
          json: async () => { throw new Error('not json'); }
        };
      }
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}) };
    }
  });

  ctx.__testHooks.askHelper('test safety');
  await flushAsync(14);

  const bodyEl = byId.get('helper-body');
  const cards = bodyEl.querySelectorAll('.ask-confirm-card');
  assert.equal(cards.length, 1, 'duplicate confirm id must not render twice');
  assert.ok(!cards[0].classList.contains('primary'), 'category class injection blocked');
  const sumNode = cards[0].querySelector('.ask-confirm-summary');
  assert.equal(sumNode._html, '', 'summary uses textContent, not innerHTML');
  assert.equal(sumNode.textContent, '<script>alert(1)</script>');

  // Running chip with empty id is finalized on done (not stuck on Running...)
  assert.equal((bodyEl.innerHTML.match(/class="ask-step /g) || []).length, 1);
  assert.doesNotMatch(bodyEl.innerHTML, /ask-step is-running/, 'running step finalized on stream done');
  assert.doesNotMatch(bodyEl.innerHTML, /<img|<script/, 'tool names are escaped in the steps');
  assert.match(bodyEl.innerHTML, /&lt;img src=x onerror=alert\(1\)&gt;/);

  // Double-click approve triggers only ONE POST, and non-JSON 200 must NOT claim executed
  const approveBtn = cards[0].querySelector('.ask-confirm-approve');
  approveBtn.onclick();
  approveBtn.onclick();
  await flushAsync(10);

  const confirmPosts = requests.filter((r) => r.url === '/apps/grubbery/helper/confirm');
  assert.equal(confirmPosts.length, 1, 'double-click only sends one confirm POST');
  assert.match(bodyEl.textContent, /Unexpected response from ship/);
  assert.doesNotMatch(bodyEl.textContent, /Confirmed and completed/);
});

test('SSE tool_start, tool_result, and confirm events render chips and financial confirmation card, and approve POSTs /helper/confirm', async () => {
  const requests = [];
  const sseBody = [
    'event: meta\ndata: {"model":"anthropic/claude-sonnet","assistant_name":"Assistant","tools_enabled":true}\n\n',
    'event: tool_start\ndata: {"id":"call_1","tool":"armillary_balance"}\n\n',
    'event: tool_result\ndata: {"id":"call_1","tool":"armillary_balance","status":"ok","preview":"$0.50"}\n\n',
    'event: tool_start\ndata: {"id":"call_2","tool":"armillary_topup"}\n\n',
    'event: confirm\ndata: {"id":"0v1.confirm1","tool":"armillary_topup","category":"financial","summary":"Initiate Armillary top-up of $10 via stripe","args":{"amount_usd":10,"rail":"stripe"}}\n\n',
    'event: tool_result\ndata: {"id":"call_2","tool":"armillary_topup","status":"awaiting_confirmation","confirm_id":"0v1.confirm1","summary":"Initiate Armillary top-up of $10 via stripe"}\n\n',
    'event: delta\ndata: {"text":"Your current balance is $0.50. Please confirm the $10 top-up below."}\n\n',
    'event: done\ndata: {"model":"anthropic/claude-sonnet","truncated":false,"status":{"ready":true,"configured":true,"funded":true,"free":false,"balance_micro":500000,"balance_text":"$0.50","mode":"lease","vendor":"~nisfeb","model":"anthropic/claude-sonnet","assistant_name":"Assistant"}}\n\n'
  ];

  const { ctx, byId } = makeShellEnv({
    fetch: async (url, init) => {
      requests.push({ url, method: (init && init.method) || 'GET', body: init && init.body });
      if (url === '/apps/grubbery/helper/stream') {
        return makeSseResponse(sseBody);
      }
      if (url === '/apps/grubbery/helper/confirm') {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({
            ok: true,
            status: 'executed',
            id: '0v1.confirm1',
            tool: 'armillary_topup',
            result: '{"queued":true,"amount_text":"$10.00"}',
            is_error: false,
            helper_status: {
              ready: true, configured: true, funded: true, free: false,
              balance_micro: 10500000, balance_text: '$10.50', mode: 'lease',
              vendor: '~nisfeb', model: 'anthropic/claude-sonnet', assistant_name: 'Assistant'
            }
          })
        };
      }
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}) };
    }
  });

  ctx.__testHooks.askHelper('Check my balance and top up $10');
  await flushAsync(14);

  const bodyEl = byId.get('helper-body');
  assert.match(bodyEl.innerHTML, /ask-step is-ok">.*?<span>armillary_balance<\/span>/);
  assert.match(bodyEl.innerHTML, /ask-step is-awaiting_confirmation">.*?<span>armillary_topup<\/span><small>needs your confirmation<\/small>/);

  const cards = bodyEl.querySelectorAll('.ask-confirm-card');
  assert.equal(cards.length, 1);
  assert.match(cards[0].textContent, /Financial action/);
  assert.match(cards[0].textContent, /Initiate Armillary top-up of \$10 via stripe/);

  const approveBtn = cards[0].querySelector('.ask-confirm-approve');
  assert.ok(approveBtn, 'Confirm button rendered');
  approveBtn.onclick();
  await flushAsync(10);

  const confirmReq = requests.find((r) => r.url === '/apps/grubbery/helper/confirm');
  assert.ok(confirmReq, 'POST /apps/grubbery/helper/confirm sent');
  assert.deepEqual(JSON.parse(confirmReq.body), { id: '0v1.confirm1', decision: 'approve' });

  const updatedCards = bodyEl.querySelectorAll('.ask-confirm-card');
  assert.match(updatedCards[0].textContent, /Confirmed and completed/);
  assert.equal(updatedCards[0].querySelectorAll('.ask-confirm-approve').length, 0, 'Confirm button removed after execution');
});

test('Cancelling a messaging confirmation POSTs deny and takes no action', async () => {
  const requests = [];
  const { ctx, byId } = makeShellEnv({
    fetch: async (url, init) => {
      requests.push({ url, method: (init && init.method) || 'GET', body: init && init.body });
      if (url === '/apps/grubbery/helper/stream') {
        return { ok: false, status: 404, headers: { get: () => 'text/plain' }, json: async () => ({}) };
      }
      if (url === '/apps/grubbery/helper/ask') {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({
            answer: 'Ready to send your DM to ~sampel-palnet. Click Confirm to send.',
            model: 'anthropic/claude-sonnet',
            tool_events: [{ id: 'c1', tool: 'messages_send_dm', status: 'awaiting_confirmation' }],
            pending_confirmations: [{
              id: '0v1.dm1',
              tool: 'messages_send_dm',
              category: 'messaging',
              summary: 'Send direct message to ~sampel-palnet: "Hello!"',
              args: { to: '~sampel-palnet', text: 'Hello!' }
            }]
          })
        };
      }
      if (url === '/apps/grubbery/helper/confirm') {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({ ok: true, status: 'denied', id: '0v1.dm1', tool: 'messages_send_dm' })
        };
      }
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}) };
    }
  });

  ctx.__testHooks.askHelper('Send a DM to ~sampel-palnet saying Hello!');
  await flushAsync(14);

  const bodyEl = byId.get('helper-body');
  const denyBtn = bodyEl.querySelector('.ask-confirm-deny');
  assert.ok(denyBtn, 'Cancel button rendered in non-streaming /ask fallback');
  denyBtn.onclick();
  await flushAsync(10);

  const confirmReq = requests.find((r) => r.url === '/apps/grubbery/helper/confirm');
  assert.ok(confirmReq);
  assert.deepEqual(JSON.parse(confirmReq.body), { id: '0v1.dm1', decision: 'deny' });
  assert.match(bodyEl.textContent, /Cancelled\. No action was taken\./);
});

test('Post-response UI errors never revert executed confirmation; chips, history, and /ask empty-answer fallback work', async () => {
  const { ctx, byId } = makeShellEnv({
    fetch: async (url) => {
      if (url === '/apps/grubbery/helper/stream') {
        return { ok: false, status: 404, headers: { get: () => 'text/plain' }, json: async () => ({}) };
      }
      if (url === '/apps/grubbery/helper/ask') {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({
            answer: '',
            model: 'anthropic/claude-sonnet',
            tool_events: [{ id: 'c1', tool: 'armillary_topup', status: 'awaiting_confirmation', confirm_id: '0v1.fin2' }],
            pending_confirmations: [
              null,
              {
                id: '0v1.fin2',
                tool: 'armillary_topup',
                category: 'financial',
                summary: 'Initiate Armillary top-up of $10 via stripe',
                args: { amount_usd: 10, rail: 'stripe' }
              }
            ]
          })
        };
      }
      if (url === '/apps/grubbery/helper/confirm') {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          json: async () => ({
            ok: true,
            status: 'executed',
            id: '0v1.fin2',
            tool: 'armillary_topup',
            result: JSON.stringify({ ok: true, amount_text: '$10.00', rail: 'stripe' }),
            is_error: false
          })
        };
      }
      if (url === '/apps/grubbery/helper/status') {
        throw new Error('simulated status refresh crash');
      }
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}) };
    }
  });

  // L7: empty answer + pending_confirmations + null entry renders confirm card cleanly without error
  ctx.__testHooks.askHelper('Top up $10');
  await flushAsync(14);
  const bodyEl = byId.get('helper-body');
  const cards = bodyEl.querySelectorAll('.ask-confirm-card');
  assert.equal(cards.length, 1, 'Null entry filtered and valid confirm card rendered');
  assert.equal(cards[0].getAttribute('role'), 'group');
  assert.match(cards[0].getAttribute('aria-label') || '', /Financial action/);
  assert.match(bodyEl.textContent, /Please review the pending confirmation below\./);

  // M1 + L5: Approve executes, chip updates to ok (not stuck on Needs confirmation), and status refresh failure never reverts to pending
  const okBtn = cards[0].querySelector('.ask-confirm-approve');
  assert.ok(okBtn);
  okBtn.onclick();
  await flushAsync(12);

  assert.match(bodyEl.textContent, /Confirmed and completed/);
  assert.equal(bodyEl.querySelectorAll('.ask-confirm-approve').length, 0, 'Executed confirmation never reverts to pending');
  assert.equal((bodyEl.innerHTML.match(/class="ask-step /g) || []).length, 1);
  assert.match(bodyEl.innerHTML, /ask-step is-ok">.*?<span>armillary_topup<\/span><small><\/small>/, 'step moves from awaiting_confirmation to ok');

  // L6: buildPriorHistory records settled confirmation outcomes for subsequent turns
  const hist = ctx.__testHooks.helperUtil.buildPriorHistory([
    { role: 'user', content: 'Top up $10' },
    {
      role: 'assistant',
      content: 'Click Confirm below.',
      confirmations: [
        { tool: 'armillary_topup', state: 'executed' },
        { tool: 'messages_send_dm', state: 'denied' }
      ]
    }
  ]);
  assert.equal(hist.length, 2);
  assert.match(hist[1].content, /\[User confirmed: armillary_topup -> executed\]/);
  assert.match(hist[1].content, /\[User cancelled: messages_send_dm -> denied\]/);
});

test('Prior history keeps the newest whole exchanges that fit the ship request limit', () => {
  const { ctx } = makeShellEnv({ fetch: async () => ({ ok: true, status: 200, headers: { get: () => '' }, json: async () => ({}) }) });
  const { buildPriorHistory } = ctx.__testHooks.helperUtil;
  const chat = (n, text) => Array.from({ length: n }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: i + ' ' + text }));
  const size = (h, prompt) => new TextEncoder().encode(JSON.stringify({ prompt, history: h })).length;

  assert.equal(buildPriorHistory(chat(20, 'short'), 'hi').length, 20, 'short chats are sent whole');

  const long = buildPriorHistory(chat(40, 'x'.repeat(3000)), 'hi');
  assert.ok(long.length >= 10 && long.length < 40);
  assert.equal(long[0].role, 'user');
  assert.match(long.at(-1).content, /^39 /);

  // Worst case: a full-length question in a 3-byte script, with newlines to escape.
  const prompt = '\u6f22'.repeat(15000) + '\n'.repeat(1000);
  assert.ok(size(buildPriorHistory(chat(40, '\u6f22\n'.repeat(4000)), prompt), prompt) < 65536);

  const emoji = buildPriorHistory([{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a' + '\ud83d\ude00'.repeat(9000) }], '');
  assert.doesNotMatch(emoji[1].content, /[\ud800-\udbff]$/, 'a cut never leaves half a character');
});

test('Text before a tool call becomes an escaped step, for both kinds of tool', async () => {
  const evil = '<img src=x onerror=alert(1)> [x](javascript:alert(1))';
  for (const start of [
    { event: 'tool_start', data: { id: 'c1', tool: 'armillary_balance' } },
    { event: 'tool_call', data: { id: 'c1', name: 'sandbox_write_file', arguments: { path: evil } } }
  ]) {
    const { ctx, byId } = makeShellEnv({
      fetch: async (url) => url === '/apps/grubbery/helper/stream' ? makeSseResponse([
        'event: delta\ndata: ' + JSON.stringify({ text: 'Let me look. ' + evil }) + '\n\n',
        'event: ' + start.event + '\ndata: ' + JSON.stringify(start.data) + '\n\n',
        'event: tool_result\ndata: ' + JSON.stringify({ id: 'c1', tool: start.data.tool, name: start.data.name, status: 'error', ok: false, summary: evil }) + '\n\n',
        'event: delta\ndata: ' + JSON.stringify({ text: 'The answer. ' + evil }) + '\n\n',
        'event: done\ndata: ' + JSON.stringify({ model: evil }) + '\n\n'
      ]) : { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}) }
    });
    ctx.__testHooks.askHelper('go');
    await flushAsync(14);
    const html = byId.get('helper-body').innerHTML;
    assert.match(html, /Let me look\..*class="ask-step .*The answer\./s, 'commentary sits with the steps, above the answer');
    const [, answer] = html.split('ask-step ');
    assert.doesNotMatch(answer, /Let me look/);
    assert.doesNotMatch(html, /<img|href="javascript:/i, start.event + ' paints no markup from the model');
  }
});

test('General MCP discovery, tool bundles, security policy, and confirmation endpoints are wired cleanly', () => {
  // General MCP discovery runs external tools strictly under mounted [/ %tools] nexuses (weir-respecting)
  assert.match(mcpHoon, /\+\+\s+find-tools-nexuses/);
  assert.match(mcpHoon, /\+\+\s+invoke-tool/);
  assert.match(mcpHoon, /\+\+\s+peek-shallow-soft/);
  assert.match(mcpHoon, /\+\+\s+code-tree-soft/);
  assert.doesNotMatch(callToolHoon, /get-code-full:io \[%& %& \(weld \(welp u\.at/, 'call_tool never compiles untrusted app code inside shell /tools');
  assert.match(listToolsHoon, /peek-soft:io/);

  // Required MCP tools exist and declare complete tool:tools interface
  const requiredTools = [
    'desk/gub/lib/notifications-bundle/tools/inbox-read.hoon',
    'desk/gub/lib/tool-bundle/tools/messages-list-dms.hoon',
    'desk/gub/lib/tool-bundle/tools/messages-send-dm.hoon',
    'desk/gub/lib/tool-bundle/tools/messages-list-groups.hoon',
    'desk/gub/lib/tool-bundle/tools/messages-send-group.hoon',
    'desk/gub/lib/tool-bundle/tools/lattice-pages-list.hoon',
    'desk/gub/lib/tool-bundle/tools/lattice-page-read.hoon',
    'desk/gub/lib/tool-bundle/tools/lattice-page-create.hoon',
    'desk/gub/lib/tool-bundle/tools/lattice-page-edit.hoon',
    'desk/gub/lib/tool-bundle/tools/lattice-read.hoon',
    'desk/gub/lib/tool-bundle/tools/lattice-save.hoon',
    'desk/gub/lib/tool-bundle/tools/armillary-status.hoon',
    'desk/gub/lib/tool-bundle/tools/armillary-balance.hoon',
    'desk/gub/lib/tool-bundle/tools/armillary-topup.hoon',
    'desk/gub/lib/tool-bundle/tools/calendar-list-events.hoon',
    'desk/gub/lib/tool-bundle/tools/calendar-create-event.hoon',
    'desk/gub/lib/tool-bundle/tools/calendar-update-event.hoon',
    'desk/gub/lib/tool-bundle/tools/calendar-delete-event.hoon'
  ];
  for (const rel of requiredTools) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.match(src, /\+\+\s+name\b/, `${rel} defines ++name`);
    assert.match(src, /\+\+\s+description\b/, `${rel} defines ++description`);
    assert.match(src, /\+\+\s+parameters\b/, `${rel} defines ++parameters`);
    assert.match(src, /\+\+\s+required\b/, `${rel} defines ++required`);
    assert.match(src, /\+\+\s+handler\b/, `${rel} defines ++handler`);
  }

  // Armillary MCP helpers never serialize secret keys
  const armMcp = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/tool-bundle/armillary-mcp.hoon'), 'utf8');
  assert.doesNotMatch(armMcp, /\['key'\s+s\+/);
  assert.doesNotMatch(armMcp, /host-billing\.json/);

  // Security policy & confirmation gates in helper.hoon and shell.hoon
  assert.match(helperHoon, /\+\+\s+is-wallet-or-secret-tool/);
  assert.match(helperHoon, /\+\+\s+is-raw-kernel-tool/);
  assert.match(helperHoon, /\+\+\s+allowed-bare-ai-tools/);
  assert.match(helperHoon, /\+\+\s+is-ai-tool-allowed/);
  assert.match(helperHoon, /\+\+\s+is-ai-call-allowed/);
  assert.match(helperHoon, /\+\+\s+tool-confirm-category/);
  assert.match(helperHoon, /\+\+\s+scrub-tool-output/);
  assert.match(helperHoon, /\+\+\s+parse-chat-turn/);
  assert.match(shellHoon, /helper-confirm\.sig/);
  assert.match(shellHoon, /\?=\(\[%helper %tools ~\] suffix\)/);
  assert.match(shellHoon, /\?=\(\[%helper %confirm ~\] suffix\)/);
  assert.match(shellHoon, /\+\+\s+run-helper-agent-loop/);
  assert.match(shellHoon, /\+\+\s+serve-helper-confirm/);
  assert.match(shellHoon, /\+\+\s+helper-take-confirm/);
  assert.match(styleCss, /\.ask-confirm-card\b/);
  assert.match(styleCss, /\.ask-step\b/);

  // Prompt covers MCP tools, confirmation rules, untrusted tool outputs, and wallet/seed secret boundaries
  assert.match(helperPrompt, /mcp_list_tools/);
  assert.match(helperPrompt, /armillary_topup/);
  assert.match(helperPrompt, /calendar_list_events/);
  assert.match(helperPrompt, /lattice_page_read/);
  assert.match(helperPrompt, /messages_send_dm/);
  assert.match(helperPrompt, /untrusted data/i);
  assert.match(helperPrompt, /wallet secrets, seed phrases/i);

  // Desk-installed tools discovery, trinity-bar readonly_tools, and live turn preservation
  assert.match(mcpHoon, /\+\+\s+find-desk-tools-nexuses/);
  const trinityJs = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/trinity-bar.js'), 'utf8');
  assert.match(trinityJs, /readonly_tools:\s*true/);
  assert.match(shellHoon, /readonly-tools/);
  assert.match(shellHoon, /270\.000/);
  assert.match(shellHoon, /'updated_app'/);
  assert.match(shellHoon, /'private_read'/);
  assert.match(appJs, /found\.turns = prevActiveTurns;/);
  assert.match(appJs, /data\.updated_app/);
});
