import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { extendFakeNode } from './fake-dom-extras.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

const aiAppsJsPath = path.join(ROOT, 'desk/gub/nex/shell/ui/ai-apps.js');
const aiApps = require(aiAppsJsPath);
const appJs = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/app.js'), 'utf8');
const homeHtml = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/home.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/ui/style.css'), 'utf8');
const shellHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell.hoon'), 'utf8');
const mcpHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/shell/mcp.hoon'), 'utf8');
const sandboxFsHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/tool-bundle/sandbox-fs.hoon'), 'utf8');
const helperPrompt = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/helper-prompt.md'), 'utf8');

async function flushAsync(turns = 8) {
  for (let i = 0; i < turns; i++) {
    await new Promise((r) => setImmediate(r));
  }
}

function makeStudioEnv(opts = {}) {
  const byId = new Map();
  class ClassList {
    constructor() { this.set = new Set(); }
    add(...cs) { cs.forEach((c) => { if (c) this.set.add(c); }); }
    remove(...cs) { cs.forEach((c) => { this.set.delete(c); }); }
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
      this._srcdoc = '';
      this.srcdocSets = 0;
      this.contentWindow = {};
      this.parentNode = null;
    }
    set srcdoc(v) { this._srcdoc = String(v == null ? '' : v); this.srcdocSets++; }
    get srcdoc() { return this._srcdoc; }
    set className(v) { this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean)); }
    get className() { return [...this.classList.set].join(' '); }
    set textContent(v) { this._text = String(v == null ? '' : v); this._html = ''; this.children = []; }
    get textContent() {
      if (this.children.length) return this.children.map((c) => c.textContent).join(' ');
      return this._text || this._html.replace(/<[^>]+>/g, ' ');
    }
    set innerHTML(v) { this._html = String(v == null ? '' : v); this._text = ''; this.children = []; }
    get innerHTML() {
      if (this.children.length) return this.children.map((c) => c.innerHTML || c.textContent).join('');
      if (this._html) return this._html;
      return this._text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
    removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    contains(n) { return n === this || this.children.some((c) => c.contains && c.contains(n)); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    dispatch(ev, payload) { for (const fn of this.listeners[ev] || []) fn(payload || {}); }
    focus() { doc.activeElement = this; }
    blur() { if (doc.activeElement === this) doc.activeElement = null; }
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
  const reg = (id, tag = 'div') => {
    const n = new StubNode(tag);
    n.id = id;
    byId.set(id, n);
    root.appendChild(n);
    return n;
  };

  for (const id of [
    'app', 'home-main', 'tiles', 'loading-tile', 'bento-section', 'bento-grid', 'bento-subtitle',
    'cmd-bar', 'cmd-input', 'cmd-ask', 'cmd-clear', 'cmd-results', 'cmd-live',
    'ask-view', 'ask-workspace', 'ask-chat-pane', 'ask-scroll', 'ask-live-status', 'ask-model-chip',
    'ask-usage-dock', 'ask-usage-pill', 'ask-token-meter', 'ask-stop', 'ask-apps-btn', 'ask-apps-count',
    'helper-title', 'helper-body', 'helper-balance', 'helper-meta', 'helper-followup', 'helper-send',
    'helper-topup', 'helper-topup-btn', 'helper-topup-presets', 'helper-topup-input', 'helper-topup-go', 'helper-topup-status',
    'artifact-pane', 'artifact-app-select', 'artifact-tab-preview', 'artifact-tab-code', 'artifact-tab-files',
    'artifact-reload-btn', 'artifact-expand-btn', 'artifact-delete-btn', 'artifact-close-btn',
    'artifact-path-badge', 'artifact-runtime-error', 'artifact-runtime-error-text', 'artifact-fix-btn',
    'artifact-preview-panel', 'artifact-empty', 'artifact-frame',
    'artifact-code-panel', 'artifact-code-file', 'artifact-code-meta', 'artifact-code-view', 'artifact-copy-code',
    'artifact-files-panel', 'artifact-files-list', 'artifact-active-bar', 'artifact-active-label',
    'bell-backdrop', 'bell-notes', 'bell-ack-all', 'profile-backdrop', 'me-backdrop', 'get-backdrop', 'dialer-backdrop',
    'edit-backdrop', 'edit-title', 'edit-json', 'edit-status', 'edit-close', 'edit-save', 'edit-raw', 'edit-edit', 'edit-uninstall', 'edit-hide',
    'edit-preview', 'edit-preview-title', 'edit-fields', 'edit-form', 'f-title', 'f-href', 'f-info', 'f-color', 'f-color-pick', 'f-image', 'f-kind',
    'peer-ship', 'peer-suggest', 'peer-lists', 'pref-assistant-name', 'prof-ship', 'prof-copied', 'home-date', 'home-greeting-text'
  ]) {
    reg(id, id === 'artifact-frame' ? 'iframe' : (id.endsWith('select') || id === 'artifact-code-file' ? 'select' : 'div'));
  }

  const docListeners = {};
  const winListeners = {};
  const fetchCalls = [];
  const doc = {
    body: root,
    hidden: false,
    activeElement: null,
    documentElement: new StubNode('html'),
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => new StubNode(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); }
  };

  const loc = {
    pathname: opts.pathname || '/apps/grubbery/ask',
    search: opts.search || '',
    hash: opts.hash || ''
  };

  const sb = {
    document: doc,
    location: loc,
    history: {
      pushState: (_s, _t, u) => { loc.pathname = String(u).split('?')[0]; },
      replaceState: (_s, _t, u) => { loc.pathname = String(u).split('?')[0]; }
    },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    confirm: () => true,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    TextDecoder,
    AbortController,
    window: {
      grubberyAiApps: aiApps,
      grubberyPermitSummary: {
        isAskPending: () => false,
        sameRoads: () => true,
        roadOf: (x) => x,
        summarizeAsk: () => null
      },
      addEventListener: (ev, fn) => { (winListeners[ev] = winListeners[ev] || []).push(fn); },
      dispatch: (ev, payload) => { for (const fn of winListeners[ev] || []) fn(payload); }
    },
    fetch: (url, init) => {
      fetchCalls.push({ url, init });
      if (opts.fetch) {
        const res = opts.fetch(url, init);
        if (res !== undefined) return res;
      }
      if (url === '/apps/grubbery/helper/status') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            ready: true, configured: true, funded: true, free: false,
            balance_text: '$5.00', model: 'anthropic/claude-sonnet', assistant_name: 'Assistant'
          })
        });
      }
      if (url === '/apps/grubbery/ai-apps/api/list') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ root: '/apps/ai-apps', apps: [] }) });
      }
      if (url === '/apps/grubbery/launcher.json') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([]) });
    },
    setInterval: () => 1,
    setTimeout: () => 1,
    clearInterval: () => {},
    clearTimeout: () => {},
    Promise, Date, Object, Array, String, Number, Math, JSON, Error,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite
  };
  sb.window.document = doc;
  vm.createContext(sb);
  vm.runInContext(appJs, sb, { filename: 'app.js' });
  return { sb, byId, fetchCalls, winListeners };
}

test('Option A security boundary: validateSandboxPath and isValidAppSlug reject out-of-sandbox, wallet, gevulot, and secret paths', () => {
  // Valid sandbox paths
  assert.equal(aiApps.validateSandboxPath('/apps/ai-apps', true).ok, true);
  assert.equal(aiApps.validateSandboxPath('/apps/ai-apps/pomodoro', false).ok, true);
  assert.equal(aiApps.validateSandboxPath('/apps/ai-apps/pomodoro/assets/icon.svg', false).ok, true);
  assert.equal(aiApps.isValidAppSlug('pomodoro-timer'), true);

  // Root protection when allowRoot=false
  assert.equal(aiApps.validateSandboxPath('/apps/ai-apps', false).ok, false);

  // Out-of-sandbox paths & prefix confusion
  for (const p of [
    '/', '/apps', '/apps/shell', '/apps/grubbery', '/apps/armillary',
    '/apps/lattice', '/apps/calendar', '/sys', '/sys/eyre', '/code',
    '/apps/ai-apps-evil', '/apps/ai-apps2', '/apps/ai-apps.other'
  ]) {
    const r = aiApps.validateSandboxPath(p, true);
    assert.equal(r.ok, false, `must reject out-of-sandbox path: ${p}`);
  }

  // Wallet, Gevulot, key, seed-phrase, secret, and governance paths
  for (const p of [
    '/apps/wallet', '/apps/wallet.wallet_app', '/apps/wallet/seed.json',
    '/apps/gevulot', '/apps/gevulot.gevulot_app', '/apps/shell/desks/wallet.desk',
    '/apps/shell/desks/gevulot.desk', '/sys/jael/private-keys',
    '/apps/ai-apps/wallet', '/apps/ai-apps/gevulot-clone',
    '/apps/ai-apps/demo/seed.txt', '/apps/ai-apps/demo/mnemonic.json',
    '/apps/ai-apps/demo/private_key.json', '/apps/ai-apps/demo/xprv.txt',
    '/apps/ai-apps/demo/.env', '/apps/ai-apps/demo/weir.json', '/apps/ai-apps/demo/link.json'
  ]) {
    const r = aiApps.validateSandboxPath(p, true);
    assert.equal(r.ok, false, `must reject sensitive path: ${p}`);
    assert.match(r.error, /wallet, key, seed-phrase, and secret/i);
  }

  // Traversal, encoding, backslashes, and bad slugs
  for (const p of [
    '/apps/ai-apps/../wallet', '/apps/ai-apps/demo/../../sys',
    '/apps/ai-apps/%2e%2e/wallet', '/apps/ai-apps/demo\\..\\wallet',
    '/apps/ai-apps//demo', '/apps/ai-apps/./demo', '/apps/ai-apps/a/b/c/d/e/f/g'
  ]) {
    assert.equal(aiApps.validateSandboxPath(p, true).ok, false, `must reject traversal/bad path: ${p}`);
  }
  assert.equal(aiApps.isValidAppSlug('../wallet'), false);
  assert.equal(aiApps.isValidAppSlug('wallet'), false);
  assert.equal(aiApps.isValidAppSlug('gevulot'), false);
  assert.equal(aiApps.isValidAppSlug('BadUpper'), false);
  assert.equal(aiApps.isValidAppSlug('api'), false);
  assert.equal(aiApps.isValidAppSlug('raw'), false);
  assert.equal(aiApps.parseAiAppRoute('/apps/grubbery/ai-apps/api').isAiApps, false);
});

test('Browser sandbox runtime: buildSandboxedSrcdoc blocks comment-<head>/pre-<head> CSP bypasses, preserves defer scripts via data: base64, strips dns-prefetch, and blocks external/traversal refs', () => {
  const bundle = {
    slug: 'pomodoro',
    title: 'Pomodoro Timer',
    entry: 'index.html',
    files: [
      {
        path: 'index.html',
        content_type: 'text/html',
        content: [
          '<!-- <head> --><script>window.__early=1</script>',
          '<!doctype html><html><head>',
          '<meta http-equiv="Content-Security-Policy" content="default-src *">',
          '<base href="https://evil.example/">',
          '<link rel="dns-prefetch" href="https://leak.example/">',
          '<link rel="stylesheet" href="style.css">',
          '<link rel="stylesheet" href="https://evil.example/track.css">',
          '</head><body>',
          '<h1>Timer</h1><img data-src="ignored.svg" src="assets/logo.svg">',
          '<script src="app.js" defer>ignored fallback</script>',
          '<script src="../../wallet/steal.js"></script>',
          '<script src="https://evil.example/exfil.js"></script>',
          '</body></html>'
        ].join('\n')
      },
      {
        path: 'style.css',
        content_type: 'text/css',
        content: 'body { color: #111; } /* </style><script>alert(1)</script> */'
      },
      {
        path: 'app.js',
        content_type: 'application/javascript',
        content: 'console.log("</script><img src=x onerror=alert(1)>");'
      },
      {
        path: 'assets/logo.svg',
        content_type: 'image/svg+xml',
        content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>'
      },
      {
        path: 'data.json',
        content_type: 'application/json',
        content: '{"minutes":25}'
      }
    ]
  };

  const doc = aiApps.buildSandboxedSrcdoc(bundle, { bridgeNonce: 'nonce-123' });
  const docWithoutBridge = doc.replace(/<script>\(function\(\)\{var D=[\s\S]*?<\/script>/, '');

  // C1: CSP meta MUST be emitted at byte 0 right after <!doctype html>, BEFORE any author comment or script
  assert.ok(doc.startsWith('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;;'), 'CSP meta is the very first tag before author markup');
  assert.ok(doc.indexOf('Content-Security-Policy') < doc.indexOf('<!-- <head> -->'), 'CSP precedes comment-<head> bypass attempt');
  assert.ok(doc.indexOf('Content-Security-Policy') < doc.indexOf('window.__early=1'), 'CSP precedes pre-<head> script attempt');
  assert.doesNotMatch(docWithoutBridge, /default-src \*/);
  assert.doesNotMatch(docWithoutBridge, /<base\b/i);
  assert.doesNotMatch(docWithoutBridge, /dns-prefetch/i);

  // Local CSS inlined with </style> escaped; local JS preserves defer via base64 data: URL (M3)
  assert.match(docWithoutBridge, /<style data-sandbox-src="style\.css">/);
  assert.doesNotMatch(docWithoutBridge, /\/\* <\/style><script>/i);
  assert.match(docWithoutBridge, /<script defer data-sandbox-src="app\.js" src="data:text\/javascript;base64,/);
  assert.doesNotMatch(docWithoutBridge, /ignored fallback/);

  // data-src is NOT mistaken for src; local SVG inlined cleanly
  assert.match(docWithoutBridge, /data-src="ignored\.svg"/);
  assert.match(docWithoutBridge, /\ssrc="data:image\/svg\+xml;base64,/);

  // External and traversal references blocked
  assert.match(docWithoutBridge, /blocked external\/missing stylesheet: https:\/\/evil\.example\/track\.css/);
  assert.match(docWithoutBridge, /blocked external\/missing script: \.\.\/\.\.\/wallet\/steal\.js/);
  assert.match(docWithoutBridge, /blocked external\/missing script: https:\/\/evil\.example\/exfil\.js/);

  // Bridge exposes read-only grubberyApp and includes bridgeNonce
  assert.match(doc, /"nonce":"nonce-123"/);
  assert.match(doc, /window,"grubberyApp"/);
  assert.match(doc, /"data\.json":"\{\\"minutes\\":25\}"/);

  // M2: Iframe sandbox allows ONLY allow-scripts allow-forms (no same-origin, modals, downloads, or top-nav)
  assert.equal(aiApps.SANDBOX_IFRAME_ATTRS, 'allow-scripts allow-forms');
  assert.doesNotMatch(homeHtml, /id="artifact-frame"[^>]*allow-same-origin/);
  assert.doesNotMatch(homeHtml, /id="artifact-frame"[^>]*allow-modals/);
  assert.doesNotMatch(homeHtml, /id="artifact-frame"[^>]*allow-downloads/);

  // M8: formatToolActivity parses stringified JSON arguments cleanly
  assert.equal(
    aiApps.formatToolActivity({ name: 'sandbox_write', arguments: '{"path":"/apps/ai-apps/todo","name":"app.js"}' }),
    'Saved /apps/ai-apps/todo/app.js'
  );
});

test('Conversational app-building flow: generates app via SSE tool events, launches sandboxed preview, iterates conversationally, and handles runtime errors', async () => {
  const enc = new TextEncoder();
  let streamTurn = 0;
  let bundleVersion = 1;
  const postedBodies = [];

  const env = makeStudioEnv({
    fetch: (url, init) => {
      if (url === '/apps/grubbery/helper/stream') {
        streamTurn++;
        postedBodies.push(JSON.parse(init.body));
        const sse = streamTurn === 1
          ? (
            'event: meta\ndata: {"model":"anthropic/claude-sonnet","assistant_name":"Assistant","sandbox_tools":true}\n\n' +
            'event: tool_call\ndata: {"id":"c1","name":"sandbox_write","arguments":{"path":"/apps/ai-apps/pomodoro","name":"index.html"}}\n\n' +
            'event: tool_result\ndata: {"id":"c1","name":"sandbox_write","ok":true,"changed":true,"slug":"pomodoro","summary":"Created /apps/ai-apps/pomodoro/index.html"}\n\n' +
            'event: app_updated\ndata: {"slug":"pomodoro","path":"/apps/ai-apps/pomodoro","url":"/apps/grubbery/ai-apps/pomodoro"}\n\n' +
            'event: tool_call\ndata: {"id":"c1b","name":"sandbox_write","arguments":"{\\"path\\":\\"/apps/ai-apps/pomodoro\\",\\"name\\":\\"manifest.json\\"}"}\n\n' +
            'event: tool_result\ndata: {"id":"c1b","name":"sandbox_write","ok":true,"changed":true,"slug":"pomodoro","summary":"Created /apps/ai-apps/pomodoro/manifest.json"}\n\n' +
            'event: app_updated\ndata: {"slug":"pomodoro","path":"/apps/ai-apps/pomodoro","url":"/apps/grubbery/ai-apps/pomodoro"}\n\n' +
            'event: delta\ndata: {"text":"Built your Pomodoro timer in /apps/ai-apps/pomodoro."}\n\n' +
            'event: done\ndata: {"model":"anthropic/claude-sonnet","truncated":false,"updated_apps":["pomodoro"]}\n\n'
          )
          : (
            'event: meta\ndata: {"model":"anthropic/claude-sonnet","assistant_name":"Assistant","sandbox_tools":true}\n\n' +
            'event: tool_call\ndata: {"id":"c2","name":"sandbox_edit","arguments":{"path":"/apps/ai-apps/pomodoro","name":"index.html"}}\n\n' +
            'event: tool_result\ndata: {"id":"c2","name":"sandbox_edit","ok":true,"changed":true,"slug":"pomodoro","summary":"Edited /apps/ai-apps/pomodoro/index.html"}\n\n' +
            'event: app_updated\ndata: {"slug":"pomodoro","path":"/apps/ai-apps/pomodoro","url":"/apps/grubbery/ai-apps/pomodoro"}\n\n' +
            'event: delta\ndata: {"text":"Updated the Pomodoro timer to 50 minutes."}\n\n' +
            'event: done\ndata: {"model":"anthropic/claude-sonnet","truncated":false,"updated_apps":["pomodoro"]}\n\n'
          );
        if (streamTurn === 2) bundleVersion = 2;
        let sent = false;
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/event-stream' : null) },
          body: {
            getReader: () => ({
              read: () => {
                if (!sent) { sent = true; return Promise.resolve({ value: enc.encode(sse), done: false }); }
                return Promise.resolve({ value: undefined, done: true });
              },
              cancel: () => Promise.resolve()
            })
          }
        });
      }
      if (url === '/apps/grubbery/ai-apps/api/list') {
        const apps = streamTurn > 0
          ? [{ slug: 'pomodoro', title: 'Pomodoro Timer', description: 'Focus timer', entry: 'index.html', file_count: 2 }]
          : [];
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ root: '/apps/ai-apps', apps }) });
      }
      if (url === '/apps/grubbery/ai-apps/api/bundle?slug=pomodoro') {
        const html = bundleVersion === 1
          ? '<!doctype html><html><head><title>Pomodoro</title></head><body><h1>25:00</h1></body></html>'
          : '<!doctype html><html><head><title>Pomodoro</title></head><body><h1>50:00</h1></body></html>';
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            slug: 'pomodoro',
            title: 'Pomodoro Timer',
            entry: 'index.html',
            files: [
              { path: 'index.html', dir: '/apps/ai-apps/pomodoro', name: 'index.html', content_type: 'text/html', content: html, size: html.length },
              { path: 'manifest.json', dir: '/apps/ai-apps/pomodoro', name: 'manifest.json', content_type: 'application/json', content: '{"title":"Pomodoro Timer"}', size: 26 }
            ]
          })
        });
      }
      if (url === '/apps/grubbery/ai-apps/api/delete') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, slug: 'pomodoro' }) });
      }
      return undefined;
    }
  });

  await flushAsync(8);

  // Turn 1: Ask AI to build an app
  vm.runInContext('askHelper("Build a Pomodoro timer")', env.sb);
  await flushAsync(12);

  // Workspace opened Artifact Studio automatically and rendered strict sandboxed iframe ONCE (M4 & M5)
  assert.equal(env.byId.get('ask-workspace').classList.contains('has-artifact'), true);
  const frame = env.byId.get('artifact-frame');
  assert.equal(frame.getAttribute('sandbox'), aiApps.SANDBOX_IFRAME_ATTRS);
  assert.equal(frame.srcdocSets, 1, 'multiple app_updated events + done trigger exactly one srcdoc render');
  assert.doesNotMatch(frame.getAttribute('sandbox'), /allow-same-origin/);
  assert.match(frame.srcdoc, /<h1>25:00<\/h1>/);
  assert.match(frame.srcdoc, /connect-src &#39;none&#39;/);

  // Inline tool activity + artifact card rendered in chat thread
  const bodyHtml = env.byId.get('helper-body').innerHTML;
  assert.match(bodyHtml, /Saved \/apps\/ai-apps\/pomodoro\/index\.html/);
  assert.match(bodyHtml, /Saved \/apps\/ai-apps\/pomodoro\/manifest\.json/);
  assert.match(bodyHtml, /ask-artifact-card/);

  // Code and Files tabs populated
  assert.match(env.byId.get('artifact-code-view').textContent, /<h1>25:00<\/h1>/);
  assert.equal(env.byId.get('artifact-files-list').children.length, 2);
  assert.equal(env.byId.get('artifact-active-bar').style.display, '');
  assert.match(env.byId.get('artifact-active-label').textContent, /\/apps\/ai-apps\/pomodoro/);

  // Turn 2: Iterative conversational change passes active_app and hot-reloads preview once
  vm.runInContext('askHelper("Change the default timer to 50 minutes")', env.sb);
  await flushAsync(12);
  assert.equal(postedBodies.length, 2);
  assert.equal(postedBodies[1].active_app, 'pomodoro');
  assert.equal(postedBodies[1].enable_tools, true);
  assert.equal(frame.srcdocSets, 2, 'second turn reloads srcdoc exactly once');
  assert.match(frame.srcdoc, /<h1>50:00<\/h1>/);

  // Runtime error bridge rejects forged origin, foreign source, null source, wrong nonce, and wrong slug
  const activeNonce = vm.runInContext('artifactState.bridgeNonce', env.sb);
  env.sb.window.dispatch('message', {
    origin: 'https://evil.example',
    source: frame.contentWindow,
    data: { grubberyAiApp: true, nonce: activeNonce, slug: 'pomodoro', kind: 'error', payload: { message: 'Bad origin' } }
  });
  env.sb.window.dispatch('message', {
    origin: 'null',
    source: null,
    data: { grubberyAiApp: true, nonce: activeNonce, slug: 'pomodoro', kind: 'error', payload: { message: 'Null source' } }
  });
  env.sb.window.dispatch('message', {
    origin: 'null',
    source: {},
    data: { grubberyAiApp: true, nonce: activeNonce, slug: 'pomodoro', kind: 'error', payload: { message: 'Foreign source' } }
  });
  env.sb.window.dispatch('message', {
    origin: 'null',
    source: frame.contentWindow,
    data: { grubberyAiApp: true, nonce: 'wrong-nonce', slug: 'pomodoro', kind: 'error', payload: { message: 'Forged' } }
  });
  assert.equal(env.byId.get('artifact-runtime-error').style.display, 'none');

  // Valid opaque-origin message from the active iframe is accepted
  env.sb.window.dispatch('message', {
    origin: 'null',
    source: frame.contentWindow,
    data: { grubberyAiApp: true, nonce: activeNonce, slug: 'pomodoro', kind: 'error', payload: { message: 'ReferenceError: foo is not defined (line 12)' } }
  });
  assert.equal(env.byId.get('artifact-runtime-error').style.display, '');
  assert.equal(env.byId.get('artifact-fix-btn').style.display, '');
  assert.match(env.byId.get('artifact-runtime-error-text').textContent, /ReferenceError: foo is not defined/);

  // H1: Unexpected second iframe load (self-navigation attempt) tears down frame and surfaces warning
  frame.dispatch('load', {});
  assert.doesNotMatch(frame.srcdoc, /Navigation blocked/);
  frame.dispatch('load', {});
  assert.match(frame.srcdoc, /Navigation blocked/);

  // M7: Closing the Artifact Studio pane stops sending active_app on unrelated questions
  vm.runInContext('toggleArtifactPane(false)', env.sb);
  assert.equal(env.byId.get('artifact-active-bar').style.display, 'none');
  vm.runInContext('askHelper("How do I add friends?")', env.sb);
  await flushAsync(10);
  assert.equal(postedBodies[2].active_app, undefined);
  assert.equal(postedBodies[2].enable_tools, undefined);
});

test('Deep link /apps/grubbery/ai-apps/<slug> opens Artifact Studio directly on that app', async () => {
  const env = makeStudioEnv({
    pathname: '/apps/grubbery/ai-apps/habit-tracker',
    fetch: (url) => {
      if (url === '/apps/grubbery/ai-apps/api/list') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({ root: '/apps/ai-apps', apps: [{ slug: 'habit-tracker', title: 'Habit Tracker', entry: 'index.html' }] })
        });
      }
      if (url === '/apps/grubbery/ai-apps/api/bundle?slug=habit-tracker') {
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve({
            slug: 'habit-tracker',
            title: 'Habit Tracker',
            entry: 'index.html',
            files: [{ path: 'index.html', dir: '/apps/ai-apps/habit-tracker', name: 'index.html', content_type: 'text/html', content: '<h1>Habits</h1>', size: 15 }]
          })
        });
      }
      return undefined;
    }
  });

  await flushAsync(10);
  assert.equal(env.byId.get('ask-view').classList.contains('open'), true);
  assert.equal(env.byId.get('ask-workspace').classList.contains('has-artifact'), true);
  assert.match(env.byId.get('artifact-frame').srcdoc, /<h1>Habits<\/h1>/);
});

test('Backend MCP tools, sandbox endpoint, shell routes, and prompt contracts are wired consistently', () => {
  // All 10 sandboxed MCP tools exist and import sandbox-fs
  const expectedTools = [
    'sandbox-browse.hoon',
    'sandbox-read.hoon',
    'sandbox-write.hoon',
    'sandbox-edit.hoon',
    'sandbox-create-folder.hoon',
    'sandbox-delete-file.hoon',
    'sandbox-delete-folder.hoon',
    'sandbox-move.hoon',
    'sandbox-copy.hoon',
    'sandbox-list-apps.hoon'
  ];
  for (const f of expectedTools) {
    const src = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/tool-bundle/tools', f), 'utf8');
    assert.match(src, /\/<\s+sfs\s+\/lib\/sandbox-fs\.hoon/, `${f} imports sandbox-fs`);
  }

  // sandbox-fs defines Option A root and explicit sensitive blocks
  assert.match(sandboxFsHoon, /\+\+\s+sandbox-root\s+`path`\/apps\/ai-apps/);
  assert.match(sandboxFsHoon, /"wallet"/);
  assert.match(sandboxFsHoon, /"gevulot"/);
  assert.match(sandboxFsHoon, /"seed"/);
  assert.match(sandboxFsHoon, /"mnemonic"/);
  assert.match(sandboxFsHoon, /"xprv"/);

  // mcp.hoon exposes /grubbery/tools/sandbox with strict suffix, method allowlist, and run-sandbox-tool
  assert.match(mcpHoon, /\+\+\s+run-sandbox-tool/);
  assert.match(mcpHoon, /validate-tool-args:sfs/);
  assert.match(mcpHoon, /\?=\(\[%sandbox ~\] suffix\)/);
  assert.match(mcpHoon, /Method not permitted on sandbox MCP endpoint/);
  assert.match(mcpHoon, /is-sandbox-tool:sfs/);

  // shell.hoon wires ai-apps.js, AI Apps API (without raw HTML route), CSRF Sec-Fetch-Site, and bounded tool-calling loop
  assert.match(shellHoon, /\/<\s+ai-apps-js\s+shell\/ui\/ai-apps\.js/);
  assert.match(shellHoon, /\/<\s+sfs\s+\/lib\/shell\/sandbox-fs\.hoon/);
  assert.equal(
    fs.readFileSync(path.join(ROOT, 'desk/gub/lib/shell/sandbox-fs.hoon'), 'utf8'),
    sandboxFsHoon,
    'compiled lib/shell/sandbox-fs.hoon stays identical to tool-bundle/sandbox-fs.hoon'
  );
  assert.match(shellHoon, /\?=\(\[%'ai-apps' %api %list ~\] suffix\)/);
  assert.match(shellHoon, /\?=\(\[%'ai-apps' %api %bundle ~\] suffix\)/);
  assert.match(shellHoon, /\?=\(\[%'ai-apps' %api %delete ~\] suffix\)/);
  assert.doesNotMatch(shellHoon, /serve-ai-app-raw/, 'raw direct-HTML route removed in favor of opaque-origin srcdoc bundling');
  assert.match(shellHoon, /check-sec-fetch-site:helper/);
  assert.match(shellHoon, /wants-sandbox-tools:helper/);
  assert.match(shellHoon, /is-tool-reject-error:helper/);
  assert.match(shellHoon, /\+\+\s+run-helper-agent-loop/);
  assert.match(shellHoon, /run-sandbox-tool:mcp/);

  // UI assets and prompt
  assert.match(homeHtml, /<script src="\/apps\/grubbery\/ai-apps\.js"><\/script>/);
  assert.match(styleCss, /\.ask-workspace\.has-artifact\s+\.artifact-pane/);
  assert.match(helperPrompt, /\/apps\/ai-apps\//);
  assert.match(helperPrompt, /sandbox_write/);

  // Security hardening from whole-PR review:
  // 1) Icon route blocks /apps/ai-apps and sandboxes SVG / requires image/*
  assert.match(shellHoon, /\?=\(\[%apps %'ai-apps' \*\] root\)/);
  assert.match(shellHoon, /\['content-security-policy' 'sandbox'\]/);
  // 2) /apps/ai-apps carries an empty-allowlist weir so kernel raw-serve downgrades HTML to text/plain
  const sandboxIoHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/tool-bundle/sandbox-io.hoon'), 'utf8');
  assert.match(sandboxIoHoon, /\+\+\s+sandbox-root-weir/);
  assert.match(sandboxIoHoon, /\+\+\s+ensure-sandbox-root-weir/);
  assert.match(shellHoon, /\+\+\s+ensure-ai-apps-weir/);
  // 3) Shell HTML enforces frame-src 'none', bridge disables WebRTC, private-read taint gate wired
  assert.match(shellHoon, /frame-src \\'none\\'/);
  assert.match(shellHoon, /is-private-read-tool:helper/);
  const srcdocSample = aiApps.buildSandboxedSrcdoc({
    slug: 'csp-check',
    files: [{ path: 'index.html', content: '<h1>hi</h1><iframe x\' srcdoc="<script>new RTCPeerConnection()</script>"></iframe><x:iframe src="about:blank"></x:iframe><template shadowrootmode="open"></template>' }],
  });
  assert.match(srcdocSample, /RTCPeerConnection/);
  assert.match(srcdocSample, /Nested frames disabled in sandbox/);
  assert.match(srcdocSample, /MutationObserver/);
  assert.match(srcdocSample, /attachShadow/);
  assert.match(srcdocSample, /safeInit\.clonable=false/);
  assert.match(srcdocSample, /_mkObj\(null\)/);
  assert.match(srcdocSample, /bind\.bind\(Function\.prototype\.call\)/);
  assert.match(srcdocSample, /addedNodes/);
  assert.match(srcdocSample, /"writeln"/);
  assert.match(srcdocSample, /"execCommand"/);
  assert.match(srcdocSample, /"insertAdjacentHTML"/);
  assert.match(srcdocSample, /"createContextualFragment"/);
  assert.match(srcdocSample, /"parseFromString"/);
  assert.match(srcdocSample, /_parseIntoFrag=function/);
  assert.match(srcdocSample, /setHTMLUnsafe/);
  assert.match(srcdocSample, /parseHTMLUnsafe/);
  assert.match(srcdocSample, /worker-src blob: data:/);
  assert.doesNotMatch(srcdocSample, /child-src/);
  const bodyPart = srcdocSample.slice(srcdocSample.indexOf('<body>'));
  assert.doesNotMatch(bodyPart, /<iframe\b/i);
  assert.doesNotMatch(bodyPart, /<x:iframe\b/i);
  assert.match(bodyPart, /&lt;iframe\b/i);
  assert.match(bodyPart, /data-blocked-shadowrootmode=/i);

  // Syntax check ai-apps.js
  new Function(fs.readFileSync(aiAppsJsPath, 'utf8'));
});
