import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHELL_UI = path.join(ROOT, 'desk/gub/nex/shell/ui');
const PS = (await import(path.join(SHELL_UI, 'permit-summary.js'))).default;

const homeHtml = fs.readFileSync(path.join(SHELL_UI, 'home.html'), 'utf8');
const appJs = fs.readFileSync(path.join(SHELL_UI, 'app.js'), 'utf8');
const styleCss = fs.readFileSync(path.join(SHELL_UI, 'style.css'), 'utf8');
const notifHtml = fs.readFileSync(path.join(SHELL_UI, 'notifications/index.html'), 'utf8');
const notifJs = fs.readFileSync(path.join(SHELL_UI, 'notifications/app.js'), 'utf8');
const notifCss = fs.readFileSync(path.join(SHELL_UI, 'notifications/style.css'), 'utf8');
const shellHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell.hoon'), 'utf8');

function makeRichDom() {
  class ClassList {
    constructor(el) { this.el = el; this.set = new Set(); }
    add(...cs) { cs.forEach((c) => { if (c) this.set.add(c); }); }
    remove(...cs) { cs.forEach((c) => this.set.delete(c)); }
    toggle(c, force) {
      if (force === undefined) {
        if (this.set.has(c)) { this.set.delete(c); return false; }
        this.set.add(c); return true;
      }
      if (force) this.set.add(c); else this.set.delete(c);
      return !!force;
    }
    contains(c) { return this.set.has(c); }
    toString() { return Array.from(this.set).join(' '); }
  }

  class Node {
    constructor(tag) {
      this.tagName = String(tag || 'div').toLowerCase();
      this.children = [];
      this.parentNode = null;
      this.attributes = {};
      this.dataset = {};
      this.style = {};
      this.classList = new ClassList(this);
      this._text = '';
      this._html = '';
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.hidden = false;
    }
    get className() { return this.classList.toString(); }
    set className(v) {
      this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean));
    }
    get firstChild() { return this.children[0] || null; }
    get textContent() {
      if (!this.children.length) return this._text;
      return this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this.children = [];
      this._html = '';
      this._text = v == null ? '' : String(v);
    }
    get innerHTML() { return this._html || this.textContent; }
    set innerHTML(v) {
      this.children = [];
      this._text = '';
      this._html = String(v || '');
      parseMiniHtml(this, this._html);
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    insertBefore(child, ref) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      const i = this.children.indexOf(ref);
      if (i < 0) this.children.push(child); else this.children.splice(i, 0, child);
      return child;
    }
    removeChild(child) {
      const i = this.children.indexOf(child);
      if (i >= 0) this.children.splice(i, 1);
      child.parentNode = null;
      return child;
    }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; }
    removeAttribute(k) { delete this.attributes[k]; }
    addEventListener(ev, fn) {
      this._listeners = this._listeners || {};
      (this._listeners[ev] = this._listeners[ev] || []).push(fn);
    }
    click() {
      const evt = { stopPropagation() {}, preventDefault() {}, target: this };
      if (typeof this.onclick === 'function') this.onclick(evt);
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (matches(c, sel)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
  }

  function parseMiniHtml(parent, html) {
    const VOID = new Set(['input', 'br', 'hr', 'img', 'meta', 'link']);
    const stack = [parent];
    const re = /<\/([a-zA-Z0-9-]+)\s*>|<([a-zA-Z0-9-]+)((?:\s+[^<>]*?)?)\s*(\/?)>|([^<]+)/g;
    let m;
    while ((m = re.exec(html))) {
      const cur = stack[stack.length - 1];
      if (m[1]) {
        const closeTag = m[1].toLowerCase();
        for (let i = stack.length - 1; i > 0; i--) {
          if (stack[i].tagName === closeTag) { stack.length = i; break; }
        }
      } else if (m[2]) {
        const el = new Node(m[2]);
        const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
        let a;
        while ((a = attrRe.exec(m[3] || ''))) {
          const val = a[2] !== undefined ? a[2] : a[3] !== undefined ? a[3] : a[4] !== undefined ? a[4] : '';
          if (a[1] === 'class') el.className = val;
          else if (a[1] === 'id') el.id = val;
          else if (a[1] === 'hidden') el.hidden = true;
          else el.setAttribute(a[1], val);
        }
        cur.appendChild(el);
        if (!m[4] && !VOID.has(m[2].toLowerCase())) stack.push(el);
      } else if (m[5]) {
        const t = new Node('#text');
        t._text = m[5];
        cur.appendChild(t);
      }
    }
  }

  function matches(node, sel) {
    if (sel.startsWith('.')) {
      const m = /^\.([a-zA-Z0-9_-]+)(?:\[data-action="([^"]+)"\])?$/.exec(sel);
      if (m) {
        if (!node.classList.contains(m[1])) return false;
        return m[2] ? node.dataset.action === m[2] : true;
      }
    }
    if (sel.startsWith('[')) {
      const m = /^\[data-([a-zA-Z0-9_-]+)="([^"]+)"\]$/.exec(sel);
      if (m) return node.dataset[m[1].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] === m[2];
    }
    if (/^[a-z]+$/i.test(sel)) return node.tagName === sel.toLowerCase();
    return false;
  }

  const byId = new Map();
  const root = new Node('body');
  const reg = (id, tag = 'div') => {
    const n = new Node(tag);
    n.id = id;
    byId.set(id, n);
    root.appendChild(n);
    return n;
  };

  for (const id of [
    'tiles', 'tiles-top', 'loading-tile', 'hidden-btn',
    'bento-section', 'bento-grid', 'bento-subtitle', 'bento-toggle',
    'utilities-dock', 'utilities-strip',
    'bell', 'bell-count', 'bell-backdrop', 'bell-panel', 'bell-notes',
    'bell-ack-all', 'bell-clear-read', 'bell-clear-all', 'bell-close',
    'edit-backdrop', 'edit-title', 'edit-json', 'edit-status',
    'edit-close', 'edit-save', 'edit-raw', 'edit-edit', 'edit-uninstall',
    'edit-hide', 'edit-preview', 'edit-preview-title', 'edit-fields',
    'edit-form', 'f-title', 'f-href', 'f-info', 'f-color', 'f-color-pick',
    'f-image', 'f-kind', 'peer-ship', 'peer-suggest', 'peer-lists',
    'get-backdrop', 'get-panel', 'get-title', 'pref-solo'
  ]) {
    reg(id);
  }

  const tileTabs = reg('tile-tabs');
  const mkTab = (kind, label, hidden) => {
    const b = new Node('button');
    b.className = kind === 'app' ? 'ttab active' : 'ttab';
    b.setAttribute('data-kind', kind);
    b.textContent = label;
    if (hidden) b.style.display = 'none';
    tileTabs.appendChild(b);
    return b;
  };
  mkTab('app', 'Apps', false);
  mkTab('suite', 'Suites', true);

  const docListeners = {};
  const document = {
    body: root,
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => new Node(tag),
    createTextNode: (t) => { const n = new Node('#text'); n._text = String(t); return n; },
    querySelector: (sel) => root.querySelector(sel),
    querySelectorAll: (sel) => root.querySelectorAll(sel),
    addEventListener: (ev, fn) => {
      (docListeners[ev] = docListeners[ev] || []).push(fn);
    }
  };

  const openedUrls = [];
  const locationMock = { href: '/apps/grubbery', origin: 'https://ship.example' };
  const sandbox = {
    document,
    location: locationMock,
    window: {
      grubberyPermitSummary: PS,
      requestIdleCallback: () => {},
      open: (u, t, f) => openedUrls.push({ u, t, f }),
      addEventListener: () => {}
    },
    console,
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve([]) }),
    setInterval: () => 0,
    setTimeout: () => 0,
    clearTimeout: () => {},
    Promise, Date, Object, Array, String, Math, JSON, encodeURIComponent, parseInt
  };
  sandbox.window.document = document;
  vm.createContext(sandbox);
  vm.runInContext(appJs, sandbox, { filename: 'app.js' });
  return { sandbox, document, byId, openedUrls, locationMock, docListeners };
}

test('inbox UI files parse cleanly and wire home, bell, and standalone inbox controls', () => {
  assert.doesNotThrow(() => new vm.Script(appJs, { filename: 'app.js' }));
  assert.doesNotThrow(() => new vm.Script(notifJs, { filename: 'notifications/app.js' }));
  assert.match(homeHtml, /id="bento-section"[^>]*class="is-hidden"/);
  assert.match(homeHtml, /id="bell-ack-all"/);
  assert.match(homeHtml, /id="bell-clear-read"/);
  assert.match(homeHtml, /id="bell-clear-all"/);
  assert.match(homeHtml, /id="bell-close"/);
  assert.match(notifHtml, /id="ack-all"/);
  assert.match(notifHtml, /id="clear-read"/);
  assert.match(notifHtml, /id="clear-all"/);
  assert.match(notifHtml, /id="close-inbox"/);
  // Ensure delete/clear buttons are never hidden until hover in CSS
  assert.doesNotMatch(styleCss, /\.bn-del\s*\{[^}]*visibility:\s*hidden/);
  assert.doesNotMatch(notifCss, /\.note-del\s*\{[^}]*visibility:\s*hidden/);
  // Shell permission notification collapses duplicate desk/app slugs and drops verbose em-dash copy
  assert.match(shellHoon, /Review access request/);
  assert.doesNotMatch(shellHoon, /A new access request/);
});

test('dashboard Inbox hides completely when empty or when only read history exists', async () => {
  const { sandbox, byId } = makeRichDom();
  await new Promise((r) => setTimeout(r, 0));

  // Case 1: completely empty (no notifications, no asks, no widgets)
  vm.runInContext(`
    bellNotes = [];
    widgetData = {};
    allTiles = [{ name: 'chat', title: 'Groundwire Chat', kind: 'app', href: '/apps/chat' }];
    renderBento();
  `, sandbox);
  assert.equal(byId.get('bento-section').classList.contains('is-hidden'), true);
  assert.equal(byId.get('bento-grid').children.length, 0);

  // Case 2: only read notifications in history -> Inbox stays hidden on home screen
  vm.runInContext(`
    bellNotes = [
      { id: 'r1', app: 'chat', created_ms: Date.now() - 1000, mack: Date.now(), metadata: { title: '~zod', body: 'Old DM' } }
    ];
    renderBento();
  `, sandbox);
  assert.equal(byId.get('bento-section').classList.contains('is-hidden'), true);
  assert.equal(byId.get('bento-grid').children.length, 0);

  // Case 3: app widget exists, inbox is empty -> only widget renders (no empty Inbox card)
  vm.runInContext(`
    widgetData = { calendar: { stat: '1 today', highlight: { title: 'Standup' } } };
    allTiles = [{ name: 'calendar', title: 'Calendar', kind: 'app', href: '/apps/calendar' }];
    renderBento();
  `, sandbox);
  assert.equal(byId.get('bento-section').classList.contains('is-hidden'), false);
  assert.equal(byId.get('bento-grid').children.length, 1);
  assert.match(byId.get('bento-grid').textContent, /Calendar/);
  assert.doesNotMatch(byId.get('bento-grid').textContent, /Inbox/);
});

test('incoming DMs and chat messages prioritize strictly above app, system, and permission items', async () => {
  const { sandbox, byId } = makeRichDom();
  await new Promise((r) => setTimeout(r, 0));

  const now = Date.now();
  vm.runInContext(`
    allTiles = [
      { name: 'talk/talk.json', title: 'Groundwire Chat', kind: 'app', color: '#176b46', image: '/apps/talk/icon.svg', href: '/apps/talk', root: '/apps/shell/desks/talk.desk/desk/data/talk' },
      { name: 'calendar/calendar.json', title: 'Calendar', kind: 'app', color: '#2b6cb0', image: '/apps/calendar/icon.svg', href: '/apps/calendar', root: '/apps/shell/desks/calendar.desk/desk/data/calendar' },
      { name: 'armillary/armillary.json', title: 'Armillary', kind: 'app', color: '#5b46c4', image: '/apps/armillary/icon.svg', href: '/apps/armillary', root: '/apps/shell/desks/armillary.desk/desk/data/armillary' }
    ];
    bellNotes = [
      { id: 'ask:/apps/shell/desks/calendar.desk/desk/data/calendar', app: 'calendar', ask: true, mack: null, askData: { app: '/apps/shell/desks/calendar.desk/desk/data/calendar' }, summary: { items: [{ label: 'Serve web pages' }] }, metadata: { url: '/apps/grubbery/permits?app=calendar' } },
      { id: 'perm-talk', app: 'permissions', created_ms: ${now - 1000}, mack: null, metadata: { title: 'talk/talk wants permissions', body: 'A new access request — tap to review and approve.', url: '/apps/grubbery/permits' } },
      { id: 'sys-1', app: 'system', created_ms: ${now - 2000}, mack: null, metadata: { title: 'Ship update ready', body: 'Restart when ready' } },
      { id: 'app-1', app: 'calendar', created_ms: ${now - 3000}, mack: null, from: '/apps/shell/desks/calendar.desk/desk/data/calendar/main.sig', metadata: { title: 'Design sync', body: 'Starts in 10m', url: '/apps/calendar' } },
      { id: 'dm-older', app: 'talk', created_ms: ${now - 50000}, mack: null, from: '/apps/shell/desks/talk.desk/desk/data/talk/main.sig', metadata: { title: '~bus', body: 'Lunch?', url: '/apps/talk/dm/~bus' } },
      { id: 'dm-newest', app: 'custom', created_ms: ${now - 5000}, mack: null, metadata: { kind: 'dm', sender: '~zod', body: 'Ship is live!', url: '/apps/talk/dm/~zod' } }
    ];
    renderBento();
    bellRender();
  `, sandbox);

  // Guard: "talk wants permissions" from permissions is NEVER classified as a DM
  assert.equal(vm.runInContext(`inboxUtil.classify(bellNotes.find(function(n){ return n.id === 'perm-talk'; }))`, sandbox), 'permission');
  assert.equal(vm.runInContext(`inboxUtil.classify(bellNotes.find(function(n){ return n.id === 'dm-newest'; }))`, sandbox), 'dm');
  assert.equal(vm.runInContext(`inboxUtil.classify(bellNotes.find(function(n){ return n.id === 'dm-older'; }))`, sandbox), 'dm');

  // Dashboard rows order: dm-newest -> dm-older -> app-1 -> sys-1 -> perm-talk (capped at 5; ask is 6th via Show 1 more)
  const rows = byId.get('bento-grid').querySelectorAll('.inbox-row');
  assert.deepEqual(rows.map((r) => r.dataset.noteId), ['dm-newest', 'dm-older', 'app-1', 'sys-1', 'perm-talk']);
  assert.equal(rows[0].dataset.kind, 'dm');
  assert.equal(rows[1].dataset.kind, 'dm');
  assert.match(byId.get('bento-grid').textContent, /2 DMs/);
  assert.match(byId.get('bento-grid').textContent, /Show 1 more/);

  // Concise copy: duplicate "talk/talk" collapsed, verbose permission boilerplate trimmed, no em-dashes
  assert.match(rows[4].textContent, /talk wants permissions/);
  assert.doesNotMatch(rows[4].textContent, /talk\/talk/);
  assert.doesNotMatch(rows[4].textContent, /A new access request/);
  assert.doesNotMatch(byId.get('bento-grid').textContent, /\u2014/);

  // Bell panel puts Direct messages FIRST above Notifications and Permission requests
  const bellChildren = byId.get('bell-notes').children;
  const secTitles = bellChildren
    .filter((c) => c.classList.contains('bn-sec-head'))
    .map((c) => c.innerHTML);
  assert.match(secTitles[0], /Direct messages/);
  assert.match(secTitles[1], /Notifications/);
  assert.match(secTitles[2], /Permission requests/);
});

test('notification rows render app icons from matched tiles, custom icon, and SVG fallbacks with safeUrl guards', async () => {
  const { sandbox, byId } = makeRichDom();
  await new Promise((r) => setTimeout(r, 0));

  vm.runInContext(`
    allTiles = [
      { name: 'talk/talk.json', title: 'Groundwire Chat', kind: 'app', color: '#176b46', image: '/apps/talk/icon.svg', href: '/apps/talk', root: '/apps/shell/desks/talk.desk/desk/data/talk' },
      { name: 'armillary/armillary.json', title: 'Armillary', kind: 'app', color: '#5b46c4', image: '/apps/armillary/icon.svg', href: '/apps/armillary', root: '/apps/shell/desks/armillary.desk/desk/data/armillary' }
    ];
    bellNotes = [
      { id: 'dm1', app: 'talk', created_ms: Date.now(), mack: null, from: '/apps/shell/desks/talk.desk/desk/data/talk/main.sig', metadata: { title: '~zod', body: 'Hey' } },
      { id: 'perm1', app: 'permissions', created_ms: Date.now() - 1000, mack: null, metadata: { title: 'armillary/armillary wants permissions', body: 'Review access', target: 'armillary' } },
      { id: 'evil1', app: 'custom', created_ms: Date.now() - 2000, mack: null, metadata: { title: 'Custom', icon: 'javascript:alert(1)' } }
    ];
    renderBento();
  `, sandbox);

  const rows = byId.get('bento-grid').querySelectorAll('.inbox-row');
  assert.equal(rows.length, 3);

  // DM row resolved Groundwire Chat's tile icon image
  const dmImg = rows[0].querySelector('img');
  assert.ok(dmImg, 'DM row should render matched tile icon');
  assert.equal(dmImg.src, '/apps/talk/icon.svg');

  // Broken image cleanly falls back to inline SVG
  dmImg.onerror();
  assert.equal(rows[0].querySelector('img'), null);
  assert.match(rows[0].querySelector('.inbox-icon').innerHTML, /<svg/);

  // Custom row rejects javascript: icon URL and falls back to SVG
  assert.equal(rows[1].querySelector('img'), null);
  assert.match(rows[1].querySelector('.inbox-icon').innerHTML, /<svg/);

  // Permission row resolves target app Armillary's icon
  const permImg = rows[2].querySelector('img');
  assert.ok(permImg, 'permission row should resolve target app icon');
  assert.equal(permImg.src, '/apps/armillary/icon.svg');

  // safeUrl blocks backslash and protocol-relative URLs
  assert.equal(vm.runInContext(`safeUrl('\\\\evil.com')`, sandbox), false);
  assert.equal(vm.runInContext(`safeUrl('//evil.com')`, sandbox), false);
  assert.equal(vm.runInContext(`safeUrl('/apps/talk/dm/~zod')`, sandbox), true);
  assert.equal(vm.runInContext(`safeUrl('https://urbit.org')`, sandbox), true);
});

test('working Mark as read, Clear, and Close controls update dashboard, send pokes, revert on failure, and hide when empty', async () => {
  const { sandbox, byId, docListeners } = makeRichDom();
  await new Promise((r) => setTimeout(r, 0));

  const pokes = [];
  let pokeOk = true;
  sandbox.fetch = (url, opts) => {
    if (opts && opts.method === 'POST') {
      pokes.push(JSON.parse(opts.body));
      return Promise.resolve({ ok: pokeOk, json: () => Promise.resolve({}) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  };

  vm.runInContext(`
    bellNotes = [
      { id: 'dm1', app: 'chat', created_ms: Date.now() - 1000, mack: null, metadata: { title: '~zod', body: 'Hello' } },
      { id: 'note2', app: 'calendar', created_ms: Date.now() - 2000, mack: null, metadata: { title: 'Standup', body: 'In 5m' } },
      { id: 'ask:/apps/x', app: 'x', ask: true, mack: null, summary: { items: [{ label: 'Serve web pages' }] }, metadata: { url: '/apps/grubbery/permits?app=x' } }
    ];
    bellBadge();
  `, sandbox);

  let rows = byId.get('bento-grid').querySelectorAll('.inbox-row');
  assert.equal(rows.length, 3);

  // 1. Mark as read on dm1 -> sends ack poke and removes dm1 from home dashboard immediately
  rows[0].querySelector('[data-action="read"]').click();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(pokes, [{ action: 'ack', id: 'dm1' }]);
  rows = byId.get('bento-grid').querySelectorAll('.inbox-row');
  assert.deepEqual(rows.map((r) => r.dataset.noteId), ['note2', 'ask:/apps/x']);

  // 2. Clear on note2 with failed server response -> optimistically clears then reverts cleanly
  pokes.length = 0;
  pokeOk = false;
  rows[0].querySelector('[data-action="clear"]').click();
  assert.equal(byId.get('bento-grid').querySelectorAll('.inbox-row').length, 1);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(pokes, [{ action: 'clear', id: 'note2' }]);
  assert.equal(byId.get('bento-grid').querySelectorAll('.inbox-row').length, 2, 'failed clear reverts item');

  // 3. Clear on note2 with ok response -> permanently removes from bellNotes
  pokes.length = 0;
  pokeOk = true;
  rows = byId.get('bento-grid').querySelectorAll('.inbox-row');
  rows[0].querySelector('[data-action="clear"]').click();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(pokes, [{ action: 'clear', id: 'note2' }]);
  assert.equal(vm.runInContext(`bellNotes.some(function(n){ return n.id === 'note2'; })`, sandbox), false);

  // 4. Close on remaining permission ask row -> dismisses from dashboard & hides entire Inbox section
  rows = byId.get('bento-grid').querySelectorAll('.inbox-row');
  assert.equal(rows.length, 1);
  rows[0].querySelector('[data-action="close"]').click();
  assert.equal(byId.get('bento-section').classList.contains('is-hidden'), true);
  assert.equal(byId.get('bento-grid').children.length, 0);
  // Header badge still reflects the unanswered permission ask (closing on home does not approve it)
  assert.equal(byId.get('bell-count').textContent, '1');

  // 5. New incoming DM arrives -> Dashboard Inbox automatically reappears with the new DM!
  vm.runInContext(`
    bellNotes.push({ id: 'dm-fresh', app: 'chat', created_ms: Date.now(), mack: null, metadata: { title: '~nec', body: 'Ping!' } });
    bellBadge();
  `, sandbox);
  assert.equal(byId.get('bento-section').classList.contains('is-hidden'), false);
  rows = byId.get('bento-grid').querySelectorAll('.inbox-row');
  assert.deepEqual(rows.map((r) => r.dataset.noteId), ['dm-fresh']);

  // 6. Card header Close button hides Inbox cleanly
  byId.get('bento-grid').querySelector('[data-action="close-inbox"]').click();
  assert.equal(byId.get('bento-section').classList.contains('is-hidden'), true);

  // 7. Escape key closes open bell panel
  vm.runInContext(`openBell();`, sandbox);
  assert.equal(byId.get('bell-backdrop').classList.contains('open'), true);
  for (const fn of (docListeners.keydown || [])) fn({ key: 'Escape' });
  assert.equal(byId.get('bell-backdrop').classList.contains('open'), false);
});

test('standalone /grubbery/inbox prioritizes DMs, resolves app icons, and executes Mark as read and Clear', async () => {
  const { document, byId } = makeRichDom();
  const makeEl = (id, tag = 'div') => {
    const n = document.createElement(tag);
    n.id = id;
    byId.set(id, n);
    document.body.appendChild(n);
    return n;
  };
  makeEl('loader');
  makeEl('notes');
  makeEl('ack-all', 'button');
  makeEl('clear-read', 'button');
  makeEl('clear-all', 'button');
  makeEl('enable-push', 'button');

  const pokes = [];
  const inboxData = [
    { id: 'p1', app: 'permissions', created_ms: Date.now() - 100, mack: null, metadata: { title: 'armillary/armillary wants permissions', body: 'A new access request — tap to review and approve.' } },
    { id: 'd1', app: 'talk', created_ms: Date.now() - 5000, mack: null, metadata: { title: '~zod', body: 'See you soon', url: '/apps/talk/dm/~zod' } }
  ];
  const tilesData = [
    { name: 'talk', title: 'Groundwire Chat', image: '/apps/talk/icon.svg', color: '#176b46', href: '/apps/talk' },
    { name: 'armillary', title: 'Armillary', image: '/apps/armillary/icon.svg', color: '#5b46c4', href: '/apps/armillary' }
  ];

  const sb = {
    document,
    window: { open: () => {} },
    Notification: { permission: 'default' },
    fetch: (url, opts) => {
      if (opts && opts.method === 'POST') {
        pokes.push(JSON.parse(opts.body));
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      if (url === '/grubbery/tiles/tiles.json') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(tilesData) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve(inboxData) });
    },
    setTimeout: () => 0,
    clearTimeout: () => {},
    Promise, Date, Object, Array, String, Math, JSON
  };
  vm.createContext(sb);
  vm.runInContext(notifJs, sb, { filename: 'notifications/app.js' });
  await new Promise((r) => setTimeout(r, 20));

  const cards = byId.get('notes').children;
  assert.equal(cards.length, 2);
  // DM sorted above newer permission notification
  assert.equal(cards[0].dataset.noteId, 'd1');
  assert.equal(cards[0].dataset.kind, 'dm');
  assert.equal(cards[0].querySelector('img').src, '/apps/talk/icon.svg');
  // Permission notification cleans duplicate slug & resolves Armillary icon
  assert.equal(cards[1].dataset.noteId, 'p1');
  assert.match(cards[1].textContent, /armillary wants permissions/);
  assert.doesNotMatch(cards[1].textContent, /armillary\/armillary/);
  assert.equal(cards[1].querySelector('img').src, '/apps/armillary/icon.svg');

  // Mark as read on DM
  cards[0].querySelector('.act-read').click();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(pokes, [{ action: 'ack', id: 'd1' }]);

  // Clear all clears remaining notes
  pokes.length = 0;
  byId.get('clear-all').click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(pokes.length, 2);
  assert.equal(byId.get('notes').textContent, 'No notifications');
});
