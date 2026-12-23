import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { extendFakeNode } from './fake-dom-extras.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const askUtilJs = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/ask-chat-util.js'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/app.js'), 'utf8');
const homeHtml = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/home.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/style.css'), 'utf8');
const shellHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell.hoon'), 'utf8');
const helperHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/shell/helper.hoon'), 'utf8');

const askUtilMod = await import(path.join(ROOT, 'desk/gub/nex/shell/ui/ask-chat-util.js'));
const askUtil = askUtilMod.default || askUtilMod;

async function flushAsync(turns = 8) {
  for (let i = 0; i < turns; i++) {
    await new Promise((r) => setImmediate(r));
  }
}

function makeTwoPaneEnv(opts = {}) {
  const byId = new Map();
  class ClassList {
    constructor() { this.set = new Set(); }
    add(...cs) { cs.forEach((c) => { if (c) this.set.add(c); }); }
    remove(...cs) { cs.forEach((c) => this.set.delete(c)); }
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
    contains(n) {
      if (n === this) return true;
      return this.children.some((c) => c.contains && c.contains(n));
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    focus() { doc.activeElement = this; }
    blur() { if (doc.activeElement === this) doc.activeElement = null; }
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
    'app', 'home-main', 'tiles', 'loading-tile', 'bento-section', 'bento-grid', 'bento-subtitle',
    'cmd-bar', 'cmd-input', 'cmd-ask', 'cmd-clear', 'cmd-results', 'cmd-live',
    'bell', 'bell-count', 'bell-backdrop', 'bell-notes', 'bell-ack-all',
    'profile-backdrop', 'set-menu', 'set-window', 'set-back', 'set-title', 'pref-assistant-name', 'prof-ship', 'prof-copied',
    'me-backdrop', 'me-form', 'me-facets', 'me-saved',
    'get-backdrop', 'get-panel', 'get-title', 'peer-ship', 'peer-suggest', 'peer-lists',
    'ask-view', 'ask-sidebar-backdrop', 'ask-sidebar', 'ask-sidebar-new', 'ask-new-folder-btn', 'ask-sidebar-close',
    'ask-folder-form', 'ask-folder-input', 'ask-conv-search', 'ask-conv-list',
    'ask-sidebar-balance', 'ask-sidebar-bal-dot', 'ask-sidebar-bal-val', 'ask-sidebar-topup',
    'ask-main', 'ask-sidebar-toggle', 'ask-back', 'helper-title',
    'ask-model-btn', 'ask-model-chip', 'ask-model-default-badge',
    'ask-model-popover', 'ask-model-search', 'ask-model-status', 'ask-model-list', 'ask-model-reset',
    'ask-new-btn', 'ask-scroll', 'ask-live-status', 'helper-body',
    'ask-reasoning-bar', 'ask-reasoning-options', 'ask-reasoning-note',
    'helper-form', 'helper-followup', 'ask-stop', 'helper-send', 'helper-meta',
    'ask-usage-dock', 'ask-usage-pill', 'ask-usage-dot', 'helper-balance', 'ask-token-meter',
    'helper-topup', 'helper-topup-btn', 'helper-topup-presets', 'helper-topup-input', 'helper-topup-go', 'helper-topup-status',
    'dialer-backdrop', 'dialer-panel', 'dialer-input', 'dialer-status', 'dialer-contacts',
    'edit-backdrop', 'edit-title', 'edit-json', 'edit-status', 'edit-close', 'edit-save',
    'edit-raw', 'edit-edit', 'edit-uninstall', 'edit-hide', 'edit-preview', 'edit-preview-title',
    'edit-fields', 'edit-form', 'f-title', 'f-href', 'f-info', 'f-color', 'f-color-pick', 'f-image', 'f-kind'
  ]) {
    reg(id);
  }

  const trinityEl = reg('trinity-bar', 'grubbery-trinity');
  trinityEl.setData = () => {};

  const docListeners = {};
  const doc = {
    body: root,
    hidden: false,
    documentElement: new StubNode('html'),
    activeElement: null,
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => new StubNode(tag),
    createTextNode: (t) => { const n = new StubNode('#text'); n._text = String(t); return n; },
    querySelector: (sel) => root.querySelector(sel),
    querySelectorAll: (sel) => root.querySelectorAll(sel),
    addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); }
  };

  const fetchCalls = [];
  const beacons = [];
  const lsMap = new Map();
  const timers = [];
  const intervals = [];

  class MockEventSource {
    constructor(url) {
      this.url = url;
      this.closed = false;
      this.onmessage = null;
      beacons.push(this);
    }
    emit(data) {
      if (!this.closed && typeof this.onmessage === 'function') {
        this.onmessage({ data });
      }
    }
    close() { this.closed = true; }
  }

  const sb = {
    document: doc,
    location: Object.assign({ pathname: '/apps/grubbery', search: '', hash: '' }, opts.location || {}),
    history: { pushState() {}, replaceState() {} },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    localStorage: {
      getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
      setItem: (k, v) => { lsMap.set(k, String(v)); },
      removeItem: (k) => { lsMap.delete(k); }
    },
    EventSource: MockEventSource,
    window: {
      innerWidth: 1280,
      requestIdleCallback: () => {},
      addEventListener: () => {},
      open: () => null
    },
    console,
    AbortController,
    TextDecoder,
    TextEncoder,
    Uint8Array,
    URLSearchParams,
    fetch: (url, init) => {
      fetchCalls.push({ url, init });
      if (opts.fetch) {
        const res = opts.fetch(url, init);
        if (res !== undefined) return res;
      }
      if (url === '/apps/grubbery/helper/conversations') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 1, folders: [], conversations: [] }) });
      }
      if (url === '/apps/grubbery/launcher.json') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([]) });
    },
    setInterval: (fn, ms) => { const id = intervals.length + 1; intervals.push({ id, fn, ms, cleared: false }); return id; },
    clearInterval: (id) => { const it = intervals.find((x) => x.id === id); if (it) it.cleared = true; },
    setTimeout: (fn, ms) => { const id = timers.length + 1; timers.push({ id, fn, ms, cleared: false }); return id; },
    clearTimeout: (id) => { const it = timers.find((x) => x.id === id); if (it) it.cleared = true; },
    Promise, Date, Object, Array, String, Number, Math, JSON, Error, encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite
  };
  sb.window.document = doc;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(askUtilJs, sb, { filename: 'ask-chat-util.js' });
  sb.window.grubberyAskUtil = sb.grubberyAskUtil;
  vm.runInContext(appJs, sb, { filename: 'app.js' });
  return { sb, byId, docListeners, fetchCalls, beacons, timers, intervals, lsMap };
}

test('Two-pane markup, CSS, ask-chat-util.js, and Hoon catalog/conversation routes are wired with zero hardcoded defaults', () => {
  assert.match(homeHtml, /src="\/apps\/grubbery\/ask-chat-util\.js"/);
  assert.match(homeHtml, /id="ask-sidebar"/);
  assert.match(homeHtml, /id="ask-conv-list"/);
  assert.match(homeHtml, /id="ask-folder-form"/);
  assert.match(homeHtml, /id="ask-model-btn"/);
  assert.match(homeHtml, /id="ask-model-popover"/);
  assert.match(homeHtml, /id="ask-model-search"/);
  assert.match(homeHtml, /id="ask-reasoning-bar"/);
  assert.match(homeHtml, /id="ask-reasoning-options"/);
  assert.match(homeHtml, /id="ask-reasoning-note"/);
  assert.match(homeHtml, /id="ask-sidebar-bal-val"/);

  assert.match(styleCss, /\.ask-shell\s*\{/);
  assert.match(styleCss, /\.ask-sidebar\s*\{/);
  assert.match(styleCss, /\.ask-model-popover\s*\{/);
  assert.match(styleCss, /\.ask-reasoning-bar\s*\{/);

  assert.match(shellHoon, /\/<\s+ask-chat-util-js\s+shell\/ui\/ask-chat-util\.js/);
  assert.match(shellHoon, /%'ask-conversations\.json'/);
  assert.match(shellHoon, /\?=\(\[%helper %models ~\] suffix\)/);
  assert.match(shellHoon, /\?=\(\[%helper %models %upstream ~\] suffix\)/);
  assert.match(shellHoon, /\?=\(\[%helper %conversations ~\] suffix\)/);
  assert.match(shellHoon, /\+\+\s+serve-helper-models-upstream/);
  assert.match(helperHoon, /\+\+\s+resolve-reasoning-effort/);
  assert.match(helperHoon, /\+\+\s+build-armillary-models-json/);
  assert.match(helperHoon, /\+\+\s+apply-conv-store-action/);

  // No hardcoded GPT or image-generation model defaults in helper.hoon or ask-chat-util.js
  assert.doesNotMatch(helperHoon, /gpt-4|dall-e|imagen|flux/i);
  assert.doesNotMatch(askUtilJs, /dall-e|imagen|flux|defaultModel\s*=\s*['"]gpt/i);
  new Function(askUtilJs);
  new Function(appJs);
});

test('askUtil.normalizeArmillaryCatalog respects Armillary defaults, filters non-chat models, and merges OpenRouter catalog', () => {
  // Empty Armillary returns empty default and empty catalog (zero hardcoded fallback!)
  const emptyCat = askUtil.normalizeArmillaryCatalog({}, [], null, {});
  assert.equal(emptyCat.defaultModel, '');
  assert.equal(emptyCat.primaryModels.length, 0);
  assert.equal(emptyCat.additionalModels.length, 0);

  const localDoc = {
    default_model: 'anthropic/claude-sonnet-4.5',
    mode: 'lease',
    vendor: '~nisfeb',
    configured: true,
    can_search_upstream: true,
    openrouter_upstream: true,
    models: [
      { id: 'anthropic/claude-sonnet-4.5', provider: 'or', provider_kind: 'openrouter', is_default: true, roles: ['default', 'assistant'], tags: [] },
      { id: 'anthropic/claude-opus-4.6', provider: 'or', provider_kind: 'openrouter', is_default: false, roles: ['frontier'], tags: [] }
    ]
  };
  const apiCatalog = [
    { id: 'anthropic/claude-sonnet-4.5', provider: 'or', in: 3000000, out: 15000000, enabled: true, tags: [] },
    { id: 'openai/whisper-1', provider: 'or', enabled: true, tags: ['transcription'] },
    { id: 'disabled/legacy', provider: 'or', enabled: false, tags: [] }
  ];
  const upstreamDoc = {
    data: [
      {
        id: 'anthropic/claude-sonnet-4.5',
        name: 'Claude Sonnet 4.5',
        context_length: 200000,
        pricing: { prompt: '0.000003', completion: '0.000015' },
        supported_parameters: ['temperature', 'max_tokens', 'reasoning'],
        architecture: { output_modalities: ['text'] }
      },
      {
        id: 'openai/gpt-4o',
        name: 'GPT-4o',
        context_length: 128000,
        pricing: { prompt: '0.0000025', completion: '0.00001' },
        supported_parameters: ['temperature', 'max_tokens'],
        architecture: { output_modalities: ['text'] }
      },
      {
        id: 'x-ai/grok-3-mini',
        name: 'Grok 3 Mini',
        context_length: 131072,
        pricing: { prompt: '0.0000003', completion: '0.0000005' },
        supported_parameters: ['reasoning_effort'],
        architecture: { output_modalities: ['text'] }
      },
      {
        id: 'black-forest-labs/flux-pro',
        name: 'FLUX Pro Image',
        architecture: { output_modalities: ['image'] }
      }
    ]
  };

  const cat = askUtil.normalizeArmillaryCatalog(localDoc, apiCatalog, upstreamDoc, {});
  assert.equal(cat.defaultModel, 'anthropic/claude-sonnet-4.5');
  assert.equal(cat.primaryModels.length, 2);
  assert.equal(cat.primaryModels[0].id, 'anthropic/claude-sonnet-4.5');
  assert.equal(cat.primaryModels[0].isDefault, true);
  assert.equal(cat.primaryModels[0].name, 'Claude Sonnet 4.5', 'enriched from live OpenRouter catalog');
  assert.deepEqual(cat.primaryModels[0].supportedParameters, ['temperature', 'max_tokens', 'reasoning']);

  // Transcription, disabled, and image-only models excluded
  assert.equal(cat.byId['openai/whisper-1'], undefined);
  assert.equal(cat.byId['disabled/legacy'], undefined);
  assert.equal(cat.byId['black-forest-labs/flux-pro'], undefined);

  // Additional OpenRouter text models kept searchable
  assert.equal(cat.additionalModels.length, 2);
  const initialSearch = askUtil.searchModels(cat, '');
  assert.equal(initialSearch.primary.length, 2);
  assert.equal(initialSearch.additional.length, 0, 'empty search shows Armillary primary options first');
  assert.equal(initialSearch.additionalTotal, 2);

  const grokSearch = askUtil.searchModels(cat, 'grok');
  assert.equal(grokSearch.primary.length, 0);
  assert.equal(grokSearch.additional.length, 1);
  assert.equal(grokSearch.additional[0].id, 'x-ai/grok-3-mini');
});

test('askUtil.getReasoningCapabilities and resolveEffortForRequest enforce model-aware levels and map Ultra to max supported', () => {
  // Non-reasoning model: hidden completely
  const gpt4o = askUtil.getReasoningCapabilities({
    id: 'openai/gpt-4o',
    supportedParameters: ['temperature', 'max_tokens']
  }, 'lease');
  assert.equal(gpt4o.supported, false);
  assert.deepEqual(gpt4o.options, []);
  assert.equal(askUtil.resolveEffortForRequest('high', gpt4o), null);

  // Reins provider: hidden completely
  const reins = askUtil.getReasoningCapabilities({
    id: 'claude-opus-4.6',
    providerKind: 'reins',
    supportedParameters: ['reasoning']
  }, 'proxy');
  assert.equal(reins.supported, false);

  // Grok 3 Mini: only Low and High
  const grok = askUtil.getReasoningCapabilities({
    id: 'x-ai/grok-3-mini',
    supportedParameters: ['reasoning_effort']
  }, 'lease');
  assert.equal(grok.supported, true);
  assert.deepEqual(grok.options.map((o) => o.label), ['Low', 'High']);
  assert.equal(grok.maxApiEffort, 'high');
  assert.equal(askUtil.resolveEffortForRequest('medium', grok), null);
  assert.equal(askUtil.resolveEffortForRequest('ultra', grok).apiEffort, 'high', 'Ultra maps to max supported effort (high), never invented');

  // OpenAI o3: Low, Medium, High
  const o3 = askUtil.getReasoningCapabilities({
    id: 'openai/o3',
    supportedParameters: ['reasoning_effort']
  }, 'lease');
  assert.deepEqual(o3.options.map((o) => o.label), ['Low', 'Medium', 'High']);
  assert.equal(o3.maxApiEffort, 'high');

  // OpenAI GPT-5.4: Low, Medium, High, Extra High
  const gpt54 = askUtil.getReasoningCapabilities({
    id: 'openai/gpt-5.4',
    supportedParameters: ['reasoning_effort']
  }, 'lease');
  assert.deepEqual(gpt54.options.map((o) => o.label), ['Low', 'Medium', 'High', 'Extra High']);
  assert.equal(gpt54.maxApiEffort, 'xhigh');
  assert.equal(askUtil.resolveEffortForRequest('xhigh', gpt54).apiEffort, 'xhigh');
  assert.equal(askUtil.resolveEffortForRequest('ultra', gpt54).apiEffort, 'xhigh');

  // Anthropic Claude Opus 4.6 on OpenRouter: Low, Medium, High, Extra High, Ultra -> max
  const opus = askUtil.getReasoningCapabilities({
    id: 'anthropic/claude-opus-4.6',
    supportedParameters: ['reasoning', 'max_tokens']
  }, 'lease');
  assert.deepEqual(opus.options.map((o) => o.label), ['Low', 'Medium', 'High', 'Extra High', 'Ultra']);
  assert.equal(opus.maxApiEffort, 'max');
  const ultraReq = askUtil.resolveEffortForRequest('ultra', opus);
  assert.equal(ultraReq.uiId, 'ultra');
  assert.equal(ultraReq.apiEffort, 'max', 'Ultra maps to max API effort rather than invented ultra parameter');
  assert.match(opus.notice, /response time.*credit/i);

  // Explicit provider reasoningEfforts list overrides heuristics
  const custom = askUtil.getReasoningCapabilities({
    id: 'custom/thinker',
    reasoningEfforts: ['low', 'max']
  }, 'proxy');
  assert.deepEqual(custom.options.map((o) => o.label), ['Low', 'Ultra']);
  assert.equal(custom.options[1].apiValue, 'max');
});

test('Two-pane UI: conversations, folders, searchable Armillary+OpenRouter model picker, reasoning effort, and live balance', async () => {
  const enc = new TextEncoder();
  const streamPayloads = [];
  const convActions = [];
  let serverStore = { version: 1, folders: [], conversations: [] };
  let liveBalance = 5000000;

  const env = makeTwoPaneEnv({
    fetch: (url, init) => {
      if (url === '/apps/grubbery/helper/status') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            ready: true, configured: true, funded: true, free: false, low_balance: false,
            balance_micro: liveBalance, balance_text: '$' + (liveBalance / 1e6).toFixed(2),
            mode: 'lease', vendor: '~nisfeb', model: 'anthropic/claude-opus-4.6', assistant_name: 'Assistant'
          })
        });
      }
      if (url === '/apps/grubbery/helper/models') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            default_model: 'anthropic/claude-opus-4.6',
            mode: 'lease',
            vendor: '~nisfeb',
            configured: true,
            can_search_upstream: true,
            openrouter_upstream: true,
            models: [
              { id: 'anthropic/claude-opus-4.6', provider: 'or', provider_kind: 'openrouter', is_default: true, roles: ['default', 'frontier'], tags: [] },
              { id: 'openai/o3', provider: 'or', provider_kind: 'openrouter', is_default: false, roles: ['assistant'], tags: [] }
            ]
          })
        });
      }
      if (url === '/apps/armillary/api/catalog') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([]) });
      }
      if (url === '/apps/grubbery/helper/models/upstream') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            data: [
              { id: 'anthropic/claude-opus-4.6', name: 'Claude Opus 4.6', supported_parameters: ['reasoning', 'max_tokens'], pricing: { prompt: '0.000015', completion: '0.000075' } },
              { id: 'openai/o3', name: 'OpenAI o3', supported_parameters: ['reasoning_effort', 'max_tokens'] },
              { id: 'openai/gpt-4o', name: 'OpenAI GPT-4o', supported_parameters: ['temperature', 'max_tokens'] },
              { id: 'google/gemini-2.5-pro', name: 'Gemini 2.5 Pro', supported_parameters: ['reasoning', 'max_tokens'] }
            ]
          })
        });
      }
      if (url === '/apps/grubbery/helper/conversations') {
        if (init && init.method === 'POST') {
          const act = JSON.parse(init.body);
          convActions.push(act);
          if (act.action === 'create-folder') {
            serverStore.folders.push({ id: act.id, name: act.name, created_at: act.created_at });
          } else if (act.action === 'delete-folder') {
            serverStore.folders = serverStore.folders.filter((f) => f.id !== act.id);
            serverStore.conversations.forEach((c) => { if (c.folder_id === act.id) c.folder_id = ''; });
          } else if (act.action === 'upsert-conversation') {
            serverStore.conversations = serverStore.conversations.filter((c) => c.id !== act.conversation.id);
            serverStore.conversations.unshift(act.conversation);
          } else if (act.action === 'move-conversation') {
            const c = serverStore.conversations.find((x) => x.id === act.id);
            if (c) c.folder_id = act.folder_id;
          } else if (act.action === 'rename-conversation') {
            const c = serverStore.conversations.find((x) => x.id === act.id);
            if (c) c.title = act.title;
          } else if (act.action === 'delete-conversation') {
            serverStore.conversations = serverStore.conversations.filter((c) => c.id !== act.id);
          }
          return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(serverStore) });
        }
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(serverStore) });
      }
      if (url === '/apps/armillary/api/account?fresh=1') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({ balance: liveBalance, free: false, closed: false })
        });
      }
      if (url === '/apps/grubbery/helper/stream') {
        const body = JSON.parse(init.body);
        streamPayloads.push(body);
        liveBalance -= 250000; // -$0.25 debit
        let step = 0;
        const usedModel = body.model || 'anthropic/claude-opus-4.6';
        return Promise.resolve({
          ok: true, status: 200,
          headers: { get: () => 'text/event-stream' },
          body: {
            getReader() {
              return {
                cancel() { return Promise.resolve(); },
                read() {
                  if (step === 0) {
                    step++;
                    return Promise.resolve({
                      value: enc.encode(
                        'event: meta\ndata: ' + JSON.stringify({ model: usedModel }) + '\n\n' +
                        'event: thinking\ndata: {"text":"analyzing..."}\n\n' +
                        'event: delta\ndata: {"text":"Answer for "}\n\n' +
                        'event: delta\ndata: ' + JSON.stringify({ text: body.prompt }) + '\n\n' +
                        'event: done\ndata: ' + JSON.stringify({
                          model: usedModel,
                          truncated: false,
                          usage: { prompt_tokens: 50, completion_tokens: 20, total_tokens: 70 },
                          status: {
                            ready: true, configured: true, funded: true, free: false, low_balance: false,
                            balance_micro: liveBalance, balance_text: '$' + (liveBalance / 1e6).toFixed(2),
                            mode: 'lease', vendor: '~nisfeb', model: 'anthropic/claude-opus-4.6', assistant_name: 'Assistant'
                          }
                        }) + '\n\n'
                      ),
                      done: false
                    });
                  }
                  return Promise.resolve({ value: undefined, done: true });
                }
              };
            }
          }
        });
      }
      return undefined;
    }
  });

  await flushAsync();
  const homeTimers = env.intervals.length;
  vm.runInContext(`openAskJake('');`, env.sb);
  await flushAsync();

  // 1. Default model from Armillary shown with Default badge and full Opus reasoning bar
  assert.equal(env.byId.get('ask-model-chip').textContent, 'claude-opus-4.6');
  assert.equal(env.byId.get('ask-model-default-badge').style.display, '');
  assert.equal(env.byId.get('ask-reasoning-bar').style.display, '', 'reasoning effort bar visible for Claude Opus 4.6');
  const opusEffortLabels = env.byId.get('ask-reasoning-options').children.map((c) => c.textContent);
  assert.deepEqual(opusEffortLabels, ['Default', 'Low', 'Medium', 'High', 'Extra High', 'Ultra']);
  assert.match(env.byId.get('ask-reasoning-note').textContent, /response time.*credit/i);
  assert.equal(env.byId.get('helper-balance').textContent, '$5.00');
  assert.equal(env.byId.get('ask-sidebar-bal-val').textContent, '$5.00');

  // 2. Select Ultra reasoning effort and send first message -> Ultra maps to "max", never "ultra"!
  vm.runInContext(`selectAskEffort('ultra'); askHelper('Plan my ship backup');`, env.sb);
  await flushAsync();

  assert.equal(streamPayloads.length, 1);
  assert.equal(streamPayloads[0].model, undefined, 'using Armillary default sends no hardcoded override');
  assert.equal(streamPayloads[0].reasoning_effort, 'max', 'Ultra maps to max API effort');
  assert.equal(streamPayloads[0].reasoning_max_effort, 'max');
  assert.equal(env.byId.get('helper-balance').textContent, '$4.75', 'dock balance updated dynamically');
  assert.equal(env.byId.get('ask-sidebar-bal-val').textContent, '$4.75', 'sidebar balance updated dynamically');
  assert.match(env.byId.get('ask-conv-list').textContent, /Plan my ship backup/, 'conversation appears in left pane');

  // 3. Open searchable model switcher: initially shows Armillary configured models, then searches OpenRouter models
  vm.runInContext(`toggleAskModelPicker(true);`, env.sb);
  await flushAsync();
  assert.equal(env.byId.get('ask-model-popover').style.display, '');
  assert.match(env.byId.get('ask-model-list').textContent, /Armillary Configured/);
  assert.match(env.byId.get('ask-model-list').textContent, /Claude Opus 4\.6/);
  assert.doesNotMatch(env.byId.get('ask-model-list').textContent, /OpenAI GPT-4o/, 'unconfigured OpenRouter model hidden until searched');

  // Search for GPT-4o (non-reasoning OpenRouter model exposed by Armillary)
  vm.runInContext(`onAskModelSearch('gpt-4o');`, env.sb);
  assert.match(env.byId.get('ask-model-list').textContent, /OpenAI GPT-4o/);

  // Create a new conversation, select GPT-4o -> reasoning bar hides completely!
  vm.runInContext(`newAskChat(); selectAskModel('openai/gpt-4o');`, env.sb);
  assert.equal(env.byId.get('ask-model-chip').textContent, 'OpenAI GPT-4o');
  assert.equal(env.byId.get('ask-model-default-badge').style.display, 'none');
  assert.equal(env.byId.get('ask-reasoning-bar').style.display, 'none', 'reasoning selector hidden for non-reasoning model');

  // Send message on GPT-4o -> sends model override and NO reasoning_effort
  vm.runInContext(`askHelper('Quick summary');`, env.sb);
  await flushAsync();
  assert.equal(streamPayloads.length, 2);
  assert.equal(streamPayloads[1].model, 'openai/gpt-4o');
  assert.equal(streamPayloads[1].reasoning_effort, undefined);
  assert.equal(env.byId.get('helper-balance').textContent, '$4.50');

  // 4. Switch to OpenAI o3 -> only Default, Low, Medium, High presented (no Extra High or Ultra)
  vm.runInContext(`selectAskModel('openai/o3');`, env.sb);
  assert.equal(env.byId.get('ask-reasoning-bar').style.display, '');
  assert.deepEqual(
    env.byId.get('ask-reasoning-options').children.map((c) => c.textContent),
    ['Default', 'Low', 'Medium', 'High']
  );

  // 5. Folders & conversation navigation: create folder, move first chat into it, switch chats, delete folder keeps chat
  env.byId.get('ask-folder-input').value = 'Projects';
  vm.runInContext(`submitAskFolderForm();`, env.sb);
  await flushAsync();
  assert.match(env.byId.get('ask-conv-list').textContent, /Projects/);

  const firstConvId = vm.runInContext(`askStore.conversations[1].id`, env.sb);
  const folderId = vm.runInContext(`askStore.folders[0].id`, env.sb);
  vm.runInContext(`moveAskConversation(${JSON.stringify(firstConvId)}, ${JSON.stringify(folderId)});`, env.sb);
  await flushAsync();

  // Switch back to first conversation -> restores its full history, model, and Ultra reasoning effort
  vm.runInContext(`selectAskConversation(${JSON.stringify(firstConvId)});`, env.sb);
  assert.match(env.byId.get('helper-body').textContent, /Answer for Plan my ship backup/);
  assert.equal(env.byId.get('ask-model-chip').textContent, 'Claude Opus 4.6');
  assert.equal(vm.runInContext(`askSelectedEffort`, env.sb), 'ultra');

  // Delete folder -> keeps conversation unfiled instead of deleting it
  vm.runInContext(`deleteAskFolder(${JSON.stringify(folderId)});`, env.sb);
  await flushAsync();
  assert.equal(vm.runInContext(`askStore.folders.length`, env.sb), 0);
  assert.equal(vm.runInContext(`askStore.conversations.length`, env.sb), 2, 'deleting folder preserves conversations');

  // 6. Armillary change beacon updates balance live while chat is open, and closes cleanly on exit
  assert.equal(env.beacons.length, 1, 'Armillary live beacon EventSource opened');
  assert.equal(env.intervals.length, homeTimers, 'the beacon replaces polling');
  liveBalance = 3200000;
  env.beacons[0].emit('42');
  const debounceTimer = env.timers.find((t) => t.ms === 400 && !t.cleared);
  assert.ok(debounceTimer, 'beacon debounce timer scheduled');
  debounceTimer.fn();
  await flushAsync();
  assert.equal(env.byId.get('helper-balance').textContent, '$3.20', 'live beacon refreshed balance dynamically');
  assert.equal(env.byId.get('ask-sidebar-bal-val').textContent, '$3.20');

  vm.runInContext(`closeHelperNow();`, env.sb);
  assert.equal(env.beacons[0].closed, true, 'beacon EventSource closed when leaving AI view');
});

test('Review hardening: Escape isolation, Browse-all click, persist serialization, upstream backoff, localStorage streaming strip, and effort clamping', async () => {
  let upstreamAttempts = 0;
  let upstreamShouldFail = true;
  const postResponses = [];

  const env = makeTwoPaneEnv({
    fetch: (url, init) => {
      if (url === '/apps/grubbery/helper/status') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            ready: true, configured: true, funded: true, free: true, low_balance: false,
            balance_micro: 0, balance_text: 'Free (self-hosted)',
            mode: 'lease', vendor: '~nisfeb', model: 'anthropic/claude-opus-4.6', assistant_name: 'Assistant'
          })
        });
      }
      if (url === '/apps/grubbery/helper/models') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            default_model: 'anthropic/claude-opus-4.6',
            mode: 'lease',
            vendor: '~nisfeb',
            configured: true,
            can_search_upstream: true,
            openrouter_upstream: true,
            models: [
              { id: 'anthropic/claude-opus-4.6', provider: 'or', provider_kind: 'openrouter', is_default: true, roles: ['default'], tags: [] },
              { id: 'openai/o3', provider: 'or', provider_kind: 'openrouter', is_default: false, roles: [], tags: [] }
            ]
          })
        });
      }
      if (url === '/apps/grubbery/helper/models/upstream') {
        upstreamAttempts++;
        if (upstreamShouldFail) {
          return Promise.resolve({ ok: false, status: 502, json: () => Promise.resolve({ error: 'upstream down' }) });
        }
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            data: [
              { id: 'anthropic/claude-opus-4.6', name: 'Claude Opus 4.6', supported_parameters: ['reasoning'] },
              { id: 'openai/o3', name: 'OpenAI o3', supported_parameters: ['reasoning_effort'] },
              { id: 'openai/gpt-4o', name: 'OpenAI GPT-4o', supported_parameters: ['temperature'] },
              { id: 'meta-llama/llama-4-maverick', name: 'Llama 4 Maverick', supported_parameters: ['temperature'] }
            ]
          })
        });
      }
      if (url === '/apps/grubbery/helper/conversations') {
        if (init && init.method === 'POST') {
          const act = JSON.parse(init.body);
          let resolveFn;
          const p = new Promise((r) => { resolveFn = r; });
          postResponses.push({ act, resolve: resolveFn });
          return p;
        }
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            version: 1,
            folders: [],
            conversations: [{
              id: 'conv-saved',
              title: 'Saved reasoning chat',
              folder_id: '',
              model: 'newco/future-reasoner',
              reasoning_effort: 'high',
              created_at: 1000,
              updated_at: 2000,
              usage: { prompt: 10, completion: 5, total: 15, estimated: false, turns: 1 },
              turns: [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'a', streaming: true, thinking: true }]
            }]
          })
        });
      }
      return undefined;
    }
  });

  await flushAsync();
  vm.runInContext(`openAskJake('');`, env.sb);
  await flushAsync();

  // 1. Nothing loads until the picker opens, then a failure backs off (no retry on every keystroke)
  assert.equal(upstreamAttempts, 0, 'opening the chat loads no model catalog');
  vm.runInContext(`toggleAskModelPicker(true);`, env.sb);
  await flushAsync();
  assert.equal(upstreamAttempts, 1, 'opening the picker fetches the catalog once');
  vm.runInContext(`onAskModelSearch('l'); onAskModelSearch('ll'); onAskModelSearch('lla');`, env.sb);
  await flushAsync();
  assert.equal(upstreamAttempts, 1, 'keystrokes during failure backoff do not hammer upstream endpoint');

  // 2. Escape in #ask-model-search closes ONLY the model picker, NOT #ask-view!
  let prevented = false;
  let stopped = false;
  const escEv = {
    key: 'Escape',
    isComposing: false,
    get defaultPrevented() { return prevented; },
    preventDefault() { prevented = true; },
    stopPropagation() { stopped = true; }
  };
  for (const fn of env.byId.get('ask-model-search').listeners.keydown || []) fn(escEv);
  if (!stopped) {
    for (const fn of env.docListeners.keydown || []) fn(escEv);
  }
  assert.equal(stopped, true, 'local Escape handler called stopPropagation');
  assert.equal(env.byId.get('ask-model-popover').style.display, 'none', 'model picker closed');
  assert.equal(env.byId.get('ask-view').classList.contains('open'), true, 'Ask view stayed open');

  // 3. Explicit Retry loads upstream catalog, and Browse-all click keeps popover open even when bubbling to document
  upstreamShouldFail = false;
  vm.runInContext(`toggleAskModelPicker(true); loadUpstreamModels(true);`, env.sb);
  await flushAsync();
  assert.equal(upstreamAttempts, 2);
  const browseBtn = env.byId.get('ask-model-list').querySelector('.ask-link-btn');
  assert.ok(browseBtn, 'Browse all OpenRouter models button rendered');
  let browseStopped = false;
  browseBtn.onclick({ stopPropagation() { browseStopped = true; } });
  // Simulate bubbling click with detached target to document listener
  for (const fn of env.docListeners.click || []) {
    fn({ target: Object.assign(browseBtn, { isConnected: false }) });
  }
  assert.equal(browseStopped, true);
  assert.equal(env.byId.get('ask-model-popover').style.display, '', 'Browse-all click keeps model picker open');
  assert.match(env.byId.get('ask-model-list').textContent, /Llama 4 Maverick/, 'OpenRouter models expanded');
  vm.runInContext(`toggleAskModelPicker(false);`, env.sb);

  // 4. Selecting saved conversation before model metadata arrives preserves saved effort AND strips streaming flags
  vm.runInContext(`selectAskConversation('conv-saved');`, env.sb);
  assert.equal(vm.runInContext(`askSelectedEffort`, env.sb), 'high', 'saved effort preserved despite transient unknown model');
  assert.equal(vm.runInContext(`helperTurns[1].streaming`, env.sb), undefined, 'normalizeStore stripped stale streaming flag');

  // 5. Effort clamping on explicit model switch: Claude Opus 4.6 (Ultra) -> OpenAI o3 clamps to High!
  vm.runInContext(`selectAskModel('anthropic/claude-opus-4.6'); selectAskEffort('ultra'); selectAskModel('openai/o3');`, env.sb);
  assert.equal(vm.runInContext(`askSelectedEffort`, env.sb), 'high', 'switching from Opus Ultra to o3 clamps effort to max supported (high)');

  // 6. localStorage cache strips streaming turns
  vm.runInContext(`
    helperTurns.push({ role: 'assistant', content: 'partial', streaming: true, thinking: true });
    saveAskStoreLocal();
  `, env.sb);
  const cached = JSON.parse(env.lsMap.get('grubbery-ask-store-v1'));
  const cachedConv = cached.conversations.find((c) => c.id === 'conv-saved');
  assert.equal(cachedConv.turns.some((t) => t.streaming || t.thinking), false, 'localStorage never caches streaming/thinking turns');

  // 7. Clicking already-active conversation while streaming does NOT abort stream
  vm.runInContext(`helperBusy = true; selectAskConversation('conv-saved');`, env.sb);
  assert.equal(vm.runInContext(`helperBusy`, env.sb), true, 'clicking already-active chat keeps active stream running');
  vm.runInContext(`helperBusy = false;`, env.sb);

  // 8. Out-of-order persist responses never overwrite newer optimistic mutations
  postResponses.length = 0;
  vm.runInContext(`
    askStore.folders = [];
    document.getElementById('ask-folder-input').value = 'Alpha';
    submitAskFolderForm();
    var fid = askStore.folders[0].id;
    commitAskRename('folder', fid, 'Beta');
  `, env.sb);
  await flushAsync();
  // First POST completes returning stale "Alpha" — must be ignored because seq 2 is queued!
  assert.equal(postResponses.length, 1, 'second POST waits behind first in serialized chain');
  const fid = vm.runInContext(`askStore.folders[0].id`, env.sb);
  postResponses[0].resolve({
    ok: true, status: 200,
    json: () => Promise.resolve({ version: 1, folders: [{ id: fid, name: 'Alpha', created_at: 1 }], conversations: [] })
  });
  await flushAsync();
  assert.equal(vm.runInContext(`askStore.folders[0].name`, env.sb), 'Beta', 'stale first response did not overwrite newer rename');
  assert.equal(postResponses.length, 2, 'second serialized POST dispatched after first finished');
  postResponses[1].resolve({
    ok: true, status: 200,
    json: () => Promise.resolve({ version: 1, folders: [{ id: fid, name: 'Beta', created_at: 1 }], conversations: [] })
  });
  await flushAsync();
  assert.equal(vm.runInContext(`askStore.folders[0].name`, env.sb), 'Beta');
});

test('Round 2 hardening: malformed 200 upstream backoff, local active chat carry-over, inline rename/folder Escape & IME, and mobile sidebar aria-expanded', async () => {
  let upstreamCalls = 0;
  const env = makeTwoPaneEnv({
    fetch: (url, init) => {
      if (url === '/apps/grubbery/helper/status') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            ready: true, configured: true, funded: true, free: true, low_balance: false,
            balance_micro: 0, balance_text: 'Free', mode: 'lease', vendor: '~nisfeb',
            model: 'anthropic/claude-opus-4.6', assistant_name: 'Assistant'
          })
        });
      }
      if (url === '/apps/grubbery/helper/models') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            default_model: 'anthropic/claude-opus-4.6', mode: 'lease', vendor: '~nisfeb',
            configured: true, can_search_upstream: true, openrouter_upstream: true,
            models: [{ id: 'anthropic/claude-opus-4.6', provider: 'or', provider_kind: 'openrouter', is_default: true, roles: ['default'], tags: [] }]
          })
        });
      }
      if (url === '/apps/grubbery/helper/models/upstream') {
        upstreamCalls++;
        // Malformed 200 body with no data array
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ data: null }) });
      }
      if (url === '/apps/grubbery/helper/conversations' && init && init.method === 'POST') {
        const act = JSON.parse(init.body);
        if (act.action === 'create-folder') {
          // Server snapshot intentionally omits unsaved local active chat
          return Promise.resolve({
            ok: true, status: 200,
            json: () => Promise.resolve({ version: 1, folders: [{ id: act.id, name: act.name, created_at: act.created_at }], conversations: [] })
          });
        }
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ version: 1, folders: [], conversations: [] }) });
      }
      return undefined;
    }
  });

  // 1. Mobile viewport starts with aria-expanded="false" and toggles cleanly
  env.sb.window.innerWidth = 480;
  vm.runInContext(`openAskJake('');`, env.sb);
  await flushAsync();
  assert.equal(env.byId.get('ask-sidebar-toggle').getAttribute('aria-expanded'), 'false', 'mobile sidebar starts collapsed');
  vm.runInContext(`toggleAskSidebar(true);`, env.sb);
  assert.equal(env.byId.get('ask-view').classList.contains('is-sidebar-mobile-open'), true);
  assert.equal(env.byId.get('ask-sidebar-toggle').getAttribute('aria-expanded'), 'true');
  vm.runInContext(`toggleAskSidebar(false);`, env.sb);
  assert.equal(env.byId.get('ask-sidebar-toggle').getAttribute('aria-expanded'), 'false');

  // 2. Malformed 200 upstream response triggers error, Retry button, and backoff on subsequent keystrokes
  assert.equal(upstreamCalls, 0);
  vm.runInContext(`toggleAskModelPicker(true);`, env.sb);
  await flushAsync();
  assert.equal(upstreamCalls, 1);
  vm.runInContext(`onAskModelSearch('claude'); onAskModelSearch('claude-4');`, env.sb);
  await flushAsync();
  assert.equal(upstreamCalls, 1, 'malformed 200 backed off instead of retrying on every keystroke');
  assert.match(env.byId.get('ask-model-status').textContent, /Retry/);
  vm.runInContext(`toggleAskModelPicker(false);`, env.sb);

  // 3. Local active chat missing from server snapshot is carried over across folder creation
  vm.runInContext(`
    helperTurns.push({ role: 'user', content: 'Local only prompt' });
    ensureActiveConversation('Local only prompt');
    document.getElementById('ask-folder-input').value = 'Notes';
    submitAskFolderForm();
  `, env.sb);
  await flushAsync();
  assert.equal(vm.runInContext(`askStore.conversations.length`, env.sb), 1, 'local active chat preserved even when server snapshot omitted it');

  // 4. Folder input Escape closes folder form without closing Ask view; IME Escape ignored
  vm.runInContext(`openAskFolderForm();`, env.sb);
  assert.equal(env.byId.get('ask-folder-form').style.display, '');
  const imeEv = { key: 'Escape', isComposing: true, preventDefault() {}, stopPropagation() {} };
  for (const fn of env.byId.get('ask-folder-input').listeners.keydown || []) fn(imeEv);
  assert.equal(env.byId.get('ask-folder-form').style.display, '', 'IME Escape ignored in folder input');

  let fldStopped = false;
  const fldEsc = { key: 'Escape', isComposing: false, preventDefault() {}, stopPropagation() { fldStopped = true; } };
  for (const fn of env.byId.get('ask-folder-input').listeners.keydown || []) fn(fldEsc);
  assert.equal(fldStopped, true);
  assert.equal(env.byId.get('ask-folder-form').style.display, 'none', 'folder form closed');
  assert.equal(env.byId.get('ask-view').classList.contains('open'), true, 'Ask view remained open');

  // 5. Inline rename Escape stops propagation and cancels cleanly; Enter commits
  const cid = vm.runInContext(`askStore.conversations[0].id`, env.sb);
  vm.runInContext(`startAskRename('conv', ${JSON.stringify(cid)});`, env.sb);
  const renInput = env.byId.get('ask-conv-list').querySelector('.ask-inline-edit');
  assert.ok(renInput, 'inline rename input rendered');
  let renStopped = false;
  for (const fn of renInput.listeners.keydown || []) {
    fn({ key: 'Escape', isComposing: false, preventDefault() {}, stopPropagation() { renStopped = true; } });
  }
  assert.equal(renStopped, true, 'inline rename Escape stopped propagation');
  assert.equal(env.byId.get('ask-view').classList.contains('open'), true);

  vm.runInContext(`startAskRename('conv', ${JSON.stringify(cid)});`, env.sb);
  const renInput2 = env.byId.get('ask-conv-list').querySelector('.ask-inline-edit');
  renInput2.value = 'Renamed via Enter';
  for (const fn of renInput2.listeners.keydown || []) {
    fn({ key: 'Enter', isComposing: false, preventDefault() {}, stopPropagation() {} });
  }
  assert.equal(vm.runInContext(`askStore.conversations[0].title`, env.sb), 'Renamed via Enter');
});

