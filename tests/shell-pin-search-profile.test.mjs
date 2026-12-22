import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SHELL_UI = path.join(ROOT, 'desk/gub/nex/shell/ui');

const PS = require('../desk/gub/nex/shell/ui/permit-summary.js');
const IU = require('../desk/gub/nex/shell/ui/inbox-util.js');
const appJs = fs.readFileSync(path.join(SHELL_UI, 'app.js'), 'utf8');
const homeHtml = fs.readFileSync(path.join(SHELL_UI, 'home.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(SHELL_UI, 'style.css'), 'utf8');
const notifJs = fs.readFileSync(path.join(SHELL_UI, 'notifications/app.js'), 'utf8');
const notifCss = fs.readFileSync(path.join(SHELL_UI, 'notifications/style.css'), 'utf8');
const shellHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell.hoon'), 'utf8');

function makeRichEnv(opts = {}) {
  const byId = new Map();
  const docListeners = {};
  const openedUrls = [];
  const locationMock = { href: '', pathname: '/apps/grubbery', search: '', hash: '' };
  const trinityCalls = [];

  class ClassList {
    constructor(el) { this.el = el; this.set = new Set(); }
    _sync() { this.el._className = Array.from(this.set).join(' '); }
    add(...xs) { xs.forEach((x) => x && this.set.add(x)); this._sync(); }
    remove(...xs) { xs.forEach((x) => this.set.delete(x)); this._sync(); }
    toggle(x, force) {
      if (force === undefined) {
        if (this.set.has(x)) { this.set.delete(x); this._sync(); return false; }
        this.set.add(x); this._sync(); return true;
      }
      if (force) this.set.add(x); else this.set.delete(x);
      this._sync();
      return !!force;
    }
    contains(x) { return this.set.has(x); }
  }

  class Node {
    constructor(tag) {
      this.tagName = String(tag || 'div').toUpperCase();
      this.id = '';
      this._className = '';
      this.classList = new ClassList(this);
      this.style = {};
      this.dataset = {};
      this.attrs = {};
      this.children = [];
      this.parentNode = null;
      this.listeners = {};
      this._text = '';
      this._html = '';
      this.value = '';
      this.href = '';
      this.src = '';
      this.type = '';
      this.title = '';
      this.disabled = false;
      this.tabIndex = 0;
      this.onclick = null;
      this.oninput = null;
      this.onchange = null;
    }
    get className() { return this._className; }
    set className(v) {
      this._className = String(v || '');
      this.classList.set = new Set(this._className.split(/\s+/).filter(Boolean));
    }
    get textContent() {
      if (this.children.length) return this.children.map((c) => c.textContent).join('');
      return this._text || this._html.replace(/<[^>]+>/g, '');
    }
    set textContent(v) {
      this._text = String(v == null ? '' : v);
      this._html = '';
      this.children = [];
    }
    get innerHTML() {
      if (this._html) return this._html;
      if (this.children.length) return this.children.map((c) => c.innerHTML || c.textContent).join('');
      return this._text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
    set innerHTML(v) {
      this._html = String(v || '');
      this._text = '';
      this.children = [];
    }
    get firstChild() { return this.children[0] || null; }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'id') { this.id = String(v); byId.set(this.id, this); }
      else if (k === 'class') this.className = String(v);
      else if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = String(v);
      }
    }
    getAttribute(k) {
      if (k === 'id') return this.id || null;
      if (k === 'class') return this.className || null;
      if (Object.prototype.hasOwnProperty.call(this.attrs, k)) return this.attrs[k];
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        if (Object.prototype.hasOwnProperty.call(this.dataset, camel)) return String(this.dataset[camel]);
      }
      return null;
    }
    removeAttribute(k) { delete this.attrs[k]; }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      if (child.id) byId.set(child.id, child);
      return child;
    }
    insertBefore(child, ref) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      const idx = this.children.indexOf(ref);
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      if (child.id) byId.set(child.id, child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) this.children.splice(idx, 1);
      child.parentNode = null;
      return child;
    }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    contains(target) {
      if (!target) return false;
      if (target === this) return true;
      for (const c of this.children) {
        if (c.contains(target)) return true;
      }
      return false;
    }
    addEventListener(ev, fn) {
      if (!this.listeners[ev]) this.listeners[ev] = [];
      this.listeners[ev].push(fn);
    }
    removeEventListener(ev, fn) {
      if (!this.listeners[ev]) return;
      this.listeners[ev] = this.listeners[ev].filter((f) => f !== fn);
    }
    dispatch(ev, evt = {}) {
      const e = Object.assign({
        target: this,
        preventDefault() {},
        stopPropagation() {}
      }, evt);
      if (typeof this['on' + ev] === 'function') this['on' + ev](e);
      for (const fn of (this.listeners[ev] || [])) fn(e);
    }
    click() { this.dispatch('click'); }
    focus() { document.activeElement = this; }
    blur() { if (document.activeElement === this) document.activeElement = document.body; }
    matches(sel) {
      const parts = sel.split(',').map((s) => s.trim()).filter(Boolean);
      return parts.some((p) => {
        if (p.startsWith('#') && !p.includes(' ')) return this.id === p.slice(1);
        const attrMatch = p.match(/^([a-z0-9_-]*)(\.[a-z0-9_-]+)*\[([^\]=]+)(?:="([^"]*)")?\]$/i);
        if (attrMatch) {
          const [, tag, cls, attr, val] = attrMatch;
          if (tag && this.tagName.toLowerCase() !== tag.toLowerCase()) return false;
          if (cls && !this.classList.contains(cls.slice(1))) return false;
          const got = this.getAttribute(attr);
          if (got == null) return false;
          if (val !== undefined && got !== val) return false;
          return true;
        }
        if (p.startsWith('.')) {
          return p.slice(1).split('.').every((c) => this.classList.contains(c));
        }
        return this.tagName.toLowerCase() === p.toLowerCase();
      });
    }
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches(sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    }
    querySelectorAll(sel) {
      const out = [];
      // Support simple ancestor-descendant selector like "#me-form input[data-key]"
      const tokens = sel.trim().split(/\s+/);
      const leafSel = tokens[tokens.length - 1];
      const walk = (n) => {
        for (const c of n.children) {
          if (c.matches(leafSel)) out.push(c);
          walk(c);
        }
      };
      if (tokens.length === 2 && tokens[0].startsWith('#')) {
        const root = byId.get(tokens[0].slice(1));
        if (root) walk(root);
        return out;
      }
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  const body = new Node('body');
  const docEl = new Node('html');
  const document = {
    body,
    documentElement: docEl,
    activeElement: body,
    hidden: false,
    createElement: (tag) => new Node(tag),
    getElementById: (id) => byId.get(id) || null,
    querySelectorAll: (sel) => body.querySelectorAll(sel),
    querySelector: (sel) => body.querySelector(sel),
    addEventListener: (ev, fn) => {
      if (!docListeners[ev]) docListeners[ev] = [];
      docListeners[ev].push(fn);
    },
    removeEventListener: () => {}
  };

  const reg = (id, tag = 'div', parent = body) => {
    const n = new Node(tag);
    n.id = id;
    byId.set(id, n);
    parent.appendChild(n);
    return n;
  };

  reg('app');
  const trinity = reg('trinity-bar', 'grubbery-trinity');
  trinity.openPanel = (which) => trinityCalls.push({ fn: 'openPanel', which });
  trinity.closePanels = (rf) => trinityCalls.push({ fn: 'closePanels', rf });
  trinity.setData = () => {};

  reg('home-hero');
  reg('home-date');
  reg('home-greeting-text');
  const cmdBar = reg('cmd-bar');
  reg('cmd-input', 'input', cmdBar);
  reg('cmd-clear', 'button', cmdBar);
  reg('cmd-ask', 'button', cmdBar);
  reg('cmd-results', 'div', cmdBar);
  reg('cmd-live', 'div', cmdBar);

  const pinnedSec = reg('pinned-section');
  const tilesEl = reg('tiles', 'div', pinnedSec);
  reg('loading-tile', 'div', tilesEl);
  const pinnedEmpty = reg('pinned-empty', 'div', pinnedSec);
  pinnedEmpty.style.display = 'none';
  reg('pinned-add-btn', 'button', pinnedEmpty);
  const pinnedActs = reg('pinned-actions', 'div', pinnedSec);
  pinnedActs.style.display = 'none';
  reg('pinned-manage-btn', 'button', pinnedActs);
  const pinPop = reg('pin-picker-pop', 'div', pinnedSec);
  reg('pin-picker-count', 'span', pinPop);
  reg('pin-picker-close', 'button', pinPop);
  reg('pin-picker-filter', 'input', pinPop);
  reg('pin-picker-list', 'div', pinPop);

  reg('bento-section');
  reg('bento-grid');
  reg('bento-subtitle');
  reg('bento-toggle', 'button');

  reg('bell-backdrop');
  reg('bell-panel');
  reg('bell-notes');
  reg('bell-ack-all', 'button');
  reg('bell-clear-read', 'button');
  reg('bell-clear-all', 'button');
  reg('bell-close', 'button');

  const meBack = reg('me-backdrop');
  const mePanel = reg('me-panel', 'div', meBack);
  reg('me-form', 'div', mePanel);
  reg('me-saved', 'span', mePanel);
  reg('me-facets', 'div', mePanel);

  reg('profile-backdrop');
  for (const id of [
    'edit-backdrop', 'edit-title', 'edit-json', 'edit-status',
    'edit-close', 'edit-save', 'edit-raw', 'edit-edit', 'edit-uninstall',
    'edit-hide', 'edit-pin', 'edit-move', 'edit-preview', 'edit-preview-title',
    'edit-fields', 'edit-form', 'f-title', 'f-href', 'f-info', 'f-color',
    'f-color-pick', 'f-image', 'f-kind', 'peer-ship', 'peer-suggest',
    'peer-lists', 'get-backdrop', 'get-panel', 'inst-screen', 'inst-foot',
    'get-title', 'get-back', 'get-slider', 'add-tabs', 'dialer-backdrop'
  ]) {
    reg(id);
  }

  const askView = reg('ask-view');
  reg('helper-title', 'span', askView);
  reg('helper-body', 'div', askView);
  reg('helper-followup', 'textarea', askView);
  reg('helper-send', 'button', askView);
  reg('ask-stop', 'button', askView);
  reg('helper-meta', 'div', askView);
  reg('helper-balance', 'a', askView);
  reg('ask-usage-pill', 'div', askView);
  reg('ask-model-chip', 'span', askView);
  reg('ask-token-meter', 'span', askView);
  reg('ask-live-status', 'div', askView);
  reg('ask-scroll', 'div', askView);
  reg('helper-topup', 'div', askView);
  reg('helper-topup-btn', 'button', askView);
  reg('helper-topup-presets', 'div', askView);
  reg('helper-topup-input', 'input', askView);
  reg('helper-topup-go', 'button', askView);
  reg('helper-topup-status', 'div', askView);

  const timers = [];
  const fetchFn = opts.fetch || (() => Promise.resolve({ ok: true, json: () => Promise.resolve([]) }));

  const sandbox = {
    document,
    location: locationMock,
    history: { pushState: () => {}, replaceState: () => {} },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    window: {
      grubberyPermitSummary: PS,
      grubberyInboxUtil: IU,
      open: (u, t, f) => { openedUrls.push({ u, t, f }); return null; },
      addEventListener: () => {},
      matchMedia: () => ({ matches: false })
    },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    console,
    fetch: fetchFn,
    setInterval: () => 0,
    clearInterval: () => {},
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    Promise, Date, Object, Array, String, Number, Boolean, Math, JSON, Error, RegExp, encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite
  };
  sandbox.window.document = document;
  vm.createContext(sandbox);
  vm.runInContext(appJs, sandbox, { filename: 'app.js' });
  return { sandbox, document, byId, docListeners, openedUrls, locationMock, trinityCalls, timers };
}

test('Inbox controls expose compact Mark as Read and Go To icon buttons across Home, Bell modal, and /grubbery/inbox', async () => {
  const pokes = [];
  const env = makeRichEnv({
    fetch: (url, init) => {
      if (init && init.method === 'POST') {
        pokes.push(JSON.parse(init.body));
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
  });

  vm.runInContext(`
    allTiles = [
      { name: 'talk', title: 'Groundwire Chat', kind: 'app', href: '/apps/talk', root: '/apps/shell/desks/talk.desk/desk/data/talk' }
    ];
    bellNotes = [
      { id: 'dm1', app: 'talk', created_ms: Date.now() - 1000, mack: null, from: '/apps/shell/desks/talk.desk/desk/data/talk/main.sig', metadata: { title: '~zod', body: 'Hey there', url: '/apps/talk/dm/~zod' } },
      { id: 'sys1', app: 'system', created_ms: Date.now() - 2000, mack: null, metadata: { title: 'System check', body: 'No link attached' } }
    ];
    renderBento();
    bellRender();
  `, env.sandbox);

  // Dashboard Bento Inbox row uses compact icon buttons (no wide .inbox-act-lbl text)
  const rows = env.byId.get('bento-grid').querySelectorAll('.inbox-row');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].querySelector('.inbox-act-lbl'), null, 'no oversized text labels in dashboard inbox row');
  const goBtn = rows[0].querySelector('[data-action="goto"]');
  const readBtn = rows[0].querySelector('[data-action="read"]');
  assert.ok(goBtn, 'Go To button rendered when item has URL');
  assert.ok(readBtn, 'Mark as Read button rendered');
  assert.equal(goBtn.classList.contains('inbox-act-icon'), true);
  assert.equal(readBtn.classList.contains('inbox-act-icon'), true);
  assert.equal(rows[1].querySelector('[data-action="goto"]'), null, 'Go To omitted when item has no navigable target');

  // Mark as Read clears unread status without navigating away
  rows[1].querySelector('[data-action="read"]').click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(env.openedUrls.length, 0, 'Mark as Read does not navigate');
  assert.deepEqual(pokes, [{ action: 'ack', id: 'sys1' }]);

  // Go To opens the associated item AND marks it as read
  pokes.length = 0;
  env.byId.get('bento-grid').querySelector('[data-note-id="dm1"] [data-action="goto"]').click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(env.openedUrls.length, 1);
  assert.equal(env.openedUrls[0].u, '/apps/talk/dm/~zod');
  assert.deepEqual(pokes, [{ action: 'ack', id: 'dm1' }]);

  // Bell modal also exposes compact Go To and Mark as Read icon buttons
  vm.runInContext(`
    bellNotes = [
      { id: 'dm2', app: 'talk', created_ms: Date.now(), mack: null, metadata: { title: '~bus', body: 'Ping', url: '/apps/talk/dm/~bus' } }
    ];
    bellRender();
  `, env.sandbox);
  const bellRow = env.byId.get('bell-notes').querySelector('.bn');
  assert.ok(bellRow.querySelector('[data-action="goto"]'));
  assert.ok(bellRow.querySelector('[data-action="read"]'));
  assert.match(bellRow.querySelector('[data-action="goto"]').innerHTML, /<svg/);
  assert.match(bellRow.querySelector('[data-action="read"]').innerHTML, /<svg/);

  // Standalone /grubbery/inbox exposes compact Go To and Mark as Read icon buttons
  const notifOpened = [];
  const notifPokes = [];
  const { document: ndoc, byId: nbyId } = makeRichEnv();
  const regN = (id, tag = 'div') => {
    const el = ndoc.createElement(tag);
    el.id = id;
    nbyId.set(id, el);
    ndoc.body.appendChild(el);
    return el;
  };
  regN('loader'); regN('notes'); regN('ack-all', 'button'); regN('clear-read', 'button'); regN('clear-all', 'button'); regN('enable-push', 'button');
  const nsb = {
    document: ndoc,
    location: { href: '' },
    window: { open: (u) => notifOpened.push(u), grubberyInboxUtil: IU },
    Notification: { permission: 'granted' },
    fetch: (url, init) => {
      if (init && init.method === 'POST') {
        notifPokes.push(JSON.parse(init.body));
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      if (url === '/grubbery/tiles/tiles.json') return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve([
          { id: 'n1', app: 'talk', created_ms: Date.now(), mack: null, metadata: { title: '~zod', body: 'Hello', url: '/apps/talk/dm/~zod' } }
        ])
      });
    },
    setTimeout: () => 0, clearTimeout: () => {},
    Promise, Date, Object, Array, String, Math, JSON
  };
  vm.createContext(nsb);
  vm.runInContext(notifJs, nsb, { filename: 'notifications/app.js' });
  await new Promise((r) => setTimeout(r, 15));
  const nCard = nbyId.get('notes').children[0];
  assert.ok(nCard.querySelector('[data-action="goto"]').classList.contains('act-icon'));
  assert.ok(nCard.querySelector('[data-action="read"]').classList.contains('act-icon'));
  nCard.querySelector('[data-action="goto"]').click();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(notifOpened, ['/apps/talk/dm/~zod']);
  assert.deepEqual(notifPokes, [{ action: 'ack', id: 'n1' }]);

  // CSS defines compact in-flow icon buttons (no position:absolute overlay on inbox rows)
  assert.match(styleCss, /\.inbox-act-icon,\s*\.inbox-row-acts \.inbox-act-read,\s*\.inbox-row-acts \.inbox-act-clear,\s*\.inbox-row-acts \.inbox-act-goto/);
  assert.match(notifCss, /\.hdr-btn\.act-icon\s*\{/);
});

test('Dedicated One-Click Pin Apps picker pins/unpins directly on click without opening apps or altering App Drawer', async () => {
  const launcherPosts = [];
  const sampleTiles = [
    { name: 'calendar', title: 'Calendar', info: 'Events', kind: 'app', href: '/apps/calendar', color: '#2b6cb0' },
    { name: 'lattice', title: 'Lattice', info: 'Wiki & Memory', kind: 'app', href: '/apps/lattice', color: '#5b46c4' },
    { name: 'explorer', title: 'Explorer', info: 'Namespace', kind: 'utility', href: '/grubbery/explorer', color: '#333' },
    { name: 'secret', title: 'Hidden App', info: 'Hidden', kind: 'app', hidden: true, href: '/apps/secret', color: '#111' }
  ];
  const env = makeRichEnv({
    fetch: (url, init) => {
      if (url === '/grubbery/tiles/launcher' && init && init.method === 'POST') {
        launcherPosts.push(JSON.parse(init.body));
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      if (url === '/grubbery/tiles/launcher') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ pinned: [], order: [] }) });
      }
      if (url === '/grubbery/tiles/tiles.json') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(sampleTiles) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
    }
  });
  await new Promise((r) => setTimeout(r, 15));

  vm.runInContext(`
    prefs = { pinned: [], order: [] };
    prefsFromCache = false;
    tilesState = 'ready';
    renderTiles(${JSON.stringify(sampleTiles)});
  `, env.sandbox);

  // home.html wires #pinned-add-btn and #pinned-manage-btn to openPinPicker, not openAppDrawer
  assert.match(homeHtml, /id="pinned-add-btn"[^>]*onclick="openPinPicker\(this\)"/);
  assert.match(homeHtml, /id="pinned-manage-btn"[^>]*onclick="openPinPicker\(this\)"/);

  // Opening Pin Apps picker does NOT open Trinity's standard App Drawer
  vm.runInContext(`openPinPicker(document.getElementById('pinned-add-btn'));`, env.sandbox);
  assert.equal(env.byId.get('pin-picker-pop').classList.contains('open'), true);
  assert.equal(env.trinityCalls.filter((c) => c.fn === 'openPanel').length, 0, 'Pin Apps does not open standard App Drawer');

  // Picker lists visible apps & utilities as <button role="checkbox"> (never <a> links), excluding hidden apps
  const items = env.byId.get('pin-picker-list').querySelectorAll('.pin-picker-item');
  assert.equal(items.length, 3);
  assert.equal(env.byId.get('pin-picker-list').querySelectorAll('a').length, 0, 'picker uses buttons, not navigation links');
  assert.equal(items.some((el) => el.dataset.pinTile === 'secret'), false, 'hidden apps excluded');

  // Clicking Calendar pins it directly without navigating and keeps picker open for multi-pinning
  const calItem = items.find((el) => el.dataset.pinTile === 'calendar');
  assert.equal(calItem.getAttribute('aria-checked'), 'false');
  calItem.click();
  assert.equal(env.openedUrls.length, 0, 'clicking in Pin Apps picker never opens the app');
  assert.equal(env.locationMock.href, '');
  assert.equal(env.byId.get('pin-picker-pop').classList.contains('open'), true, 'picker stays open');
  assert.deepEqual(launcherPosts[launcherPosts.length - 1].pinned, ['calendar']);
  assert.equal(env.byId.get('pin-picker-count').textContent, '1 pinned');
  assert.equal(env.byId.get('pinned-actions').style.display, '', 'manage pins trigger visible when apps are pinned');

  // Clicking #pinned-manage-btn while picker is open toggles it closed cleanly
  vm.runInContext(`openPinPicker(document.getElementById('pinned-manage-btn'));`, env.sandbox);
  assert.equal(env.byId.get('pin-picker-pop').classList.contains('open'), false, 'clicking manage trigger closes open picker');
  vm.runInContext(`openPinPicker(document.getElementById('pinned-manage-btn'));`, env.sandbox);
  assert.equal(env.byId.get('pin-picker-pop').classList.contains('open'), true);

  // Clicking Calendar again unpins it directly
  const calItemAfter = env.byId.get('pin-picker-list').querySelector('[data-pin-tile="calendar"]');
  assert.equal(calItemAfter.getAttribute('aria-checked'), 'true');
  calItemAfter.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(launcherPosts[launcherPosts.length - 1].pinned, []);
  assert.equal(env.byId.get('pin-picker-count').textContent, '0 pinned');

  // Background repaint preserves keyboard focus on focused pin picker item
  const latBtn = env.byId.get('pin-picker-list').querySelector('[data-pin-tile="lattice"]');
  latBtn.focus();
  vm.runInContext(`paintTiles();`, env.sandbox);
  assert.equal(env.document.activeElement.dataset.pinTile, 'lattice', 'background repaint preserves pin picker focus');

  // Filter input narrows the picker list cleanly
  const filterInp = env.byId.get('pin-picker-filter');
  filterInp.value = 'lat';
  filterInp.dispatch('input');
  const filtered = env.byId.get('pin-picker-list').querySelectorAll('.pin-picker-item');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].dataset.pinTile, 'lattice');

  // Escape closes the picker cleanly
  for (const fn of env.docListeners.keydown || []) fn({ key: 'Escape', preventDefault() {} });
  assert.equal(env.byId.get('pin-picker-pop').classList.contains('open'), false);

  // Standard App Drawer remains unaffected via openAppDrawer()
  vm.runInContext(`openAppDrawer();`, env.sandbox);
  assert.deepEqual(env.trinityCalls.filter((c) => c.fn === 'openPanel'), [{ fn: 'openPanel', which: 'matrix' }]);
});

test('Armillary AI search fallback triggers only when confirmed unpaid/unconfigured, and stays out of the way when loading, failed, handled, or paid', async () => {
  const env = makeRichEnv({
    fetch: () => Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) })
  });

  vm.runInContext(`
    renderTiles([
      { name: 'calendar', title: 'Calendar', info: 'Schedule', kind: 'app', href: '/apps/calendar' },
      { name: 'armillary', title: 'Armillary', info: 'AI gateway', kind: 'app', href: '/apps/armillary' }
    ]);
  `, env.sandbox);

  const cmdInput = env.byId.get('cmd-input');
  const cmdResults = env.byId.get('cmd-results');

  // 0. Before status fetch succeeds (or on failed fetch), never falsely upsell Armillary
  cmdInput.value = 'what is the weather in austin';
  cmdInput.dispatch('input');
  assert.equal(env.sandbox.cmdResultItems.length, 0, 'no false upsell when status fetch has not succeeded');

  // Now simulate confirmed unconfigured/unpaid Armillary status
  vm.runInContext(`
    applyHelperStatus({
      ready: false, configured: false, funded: false, free: false,
      balance_micro: 0, balance_text: '', mode: 'none', vendor: '', model: ''
    });
  `, env.sandbox);

  // 1. Handled query ("calendar") does NOT show Armillary upsell; Shift+Enter still opens the tile
  cmdInput.value = 'calendar';
  cmdInput.dispatch('input');
  assert.equal(env.sandbox.cmdResultItems.length, 1);
  assert.equal(env.sandbox.cmdResultItems[0].kind, 'tile');
  cmdInput.dispatch('keydown', { key: 'Enter', shiftKey: true, preventDefault() {} });
  assert.equal(env.byId.get('ask-view').classList.contains('open'), false, 'Shift+Enter on matched tile does not hijack when unconfigured');
  assert.equal(env.openedUrls[env.openedUrls.length - 1].u, '/apps/calendar');

  // 2. Unhandled natural query presents Armillary AI activation/purchase fallback (not app catalog)
  cmdInput.value = 'what is the weather in austin';
  cmdInput.dispatch('input');
  assert.equal(env.sandbox.cmdResultItems.length, 1);
  assert.equal(env.sandbox.cmdResultItems[0].kind, 'helper');
  assert.equal(env.sandbox.cmdResultItems[0].mode, 'activate');
  assert.match(cmdResults.textContent, /Armillary AI/);
  assert.match(cmdResults.textContent, /Purchase or activate Armillary AI/);

  // Pressing Enter opens Ask view with Armillary purchase/activation prompt (NOT #get-backdrop app catalog)
  cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(env.byId.get('ask-view').classList.contains('open'), true);
  assert.equal(env.byId.get('get-backdrop').classList.contains('open'), false, 'must not open app catalog');
  assert.match(env.byId.get('helper-body').innerHTML, /Purchase or activate Armillary/);
  assert.match(env.byId.get('helper-body').innerHTML, /\/apps\/armillary/);
  assert.match(env.byId.get('helper-body').innerHTML, /what is the weather in austin/);

  // Closing Ask view clears stale pending query
  vm.runInContext(`closeHelperNow(); openAskJake('');`, env.sandbox);
  assert.doesNotMatch(env.byId.get('helper-body').innerHTML, /what is the weather in austin/);
  vm.runInContext(`closeHelperNow();`, env.sandbox);

  // 3. Explicit '?' question when unconfigured also presents Armillary activation fallback
  cmdInput.value = '?how do I pair a moon';
  cmdInput.dispatch('input');
  assert.equal(env.sandbox.cmdResultItems[0].kind, 'helper');
  assert.equal(env.sandbox.cmdResultItems[0].mode, 'activate');

  // 4. Configured & funded but temporarily !ready (e.g. outage) does NOT falsely prompt to purchase
  vm.runInContext(`
    applyHelperStatus({
      ready: false, configured: true, funded: true, free: false,
      balance_micro: 5000000, balance_text: '$5.00', mode: 'proxy', vendor: '~nisfeb', model: ''
    });
  `, env.sandbox);
  cmdInput.value = 'summarize my week';
  cmdInput.dispatch('input');
  assert.equal(env.sandbox.cmdResultItems.length, 0, 'funded ship with outage does not see purchase fallback');

  // 5. Configured but unfunded ($0.00) Armillary presents Top Up / Purchase fallback
  vm.runInContext(`
    applyHelperStatus({
      ready: false, configured: true, funded: false, free: false,
      balance_micro: 0, balance_text: '$0.00', mode: 'proxy', vendor: '~nisfeb', model: 'gpt-4o'
    });
  `, env.sandbox);
  cmdInput.value = 'summarize my week';
  cmdInput.dispatch('input');
  assert.equal(env.sandbox.cmdResultItems[0].kind, 'helper');
  assert.equal(env.sandbox.cmdResultItems[0].mode, 'topup');
  cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(env.byId.get('ask-view').classList.contains('open'), true);
  assert.equal(env.byId.get('helper-topup').style.display, '');
  vm.runInContext(`closeHelperNow();`, env.sandbox);

  // 6. Already paid for Armillary (ready: true) uses normal Ask AI mode, never activation fallback
  vm.runInContext(`
    applyHelperStatus({
      ready: true, configured: true, funded: true, free: false,
      balance_micro: 5000000, balance_text: '$5.00', mode: 'proxy', vendor: '~nisfeb', model: 'gpt-4o'
    });
  `, env.sandbox);
  cmdInput.value = 'summarize my week';
  cmdInput.dispatch('input');
  assert.equal(env.sandbox.cmdResultItems[0].kind, 'helper');
  assert.equal(env.sandbox.cmdResultItems[0].mode, 'ask');
});

test('Home profile modal preserves adding custom fields, deletes existing custom fields without losing edits/drafts, and rolls back on failure', async () => {
  const pokes = [];
  let pokeOk = true;
  let serverFacets = { '/public': { nickname: 'Alice', website: 'https://alice.example', bio: 'Builder', tags: ['urbit', 'dev'] } };
  const env = makeRichEnv({
    fetch: (url, init) => {
      if (url.includes('/poke/apps/shell/contacts/main.sig') && init && init.method === 'POST') {
        const body = JSON.parse(init.body);
        pokes.push(body);
        if (pokeOk && body.action === 'facet') {
          serverFacets[body.group] = body.profile;
        }
        return Promise.resolve({ ok: pokeOk, status: pokeOk ? 200 : 500, json: () => Promise.resolve({}) });
      }
      if (url === '/grubbery/contacts/api/facets') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(serverFacets) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    }
  });

  vm.runInContext(`meRender({ '/public': { nickname: 'Alice', website: 'https://alice.example', bio: 'Builder', tags: ['urbit', 'dev'] } });`, env.sandbox);

  const form = env.byId.get('me-form');
  const delBtns = form.querySelectorAll('.me-field-del');
  // nickname has no delete button; custom fields website, bio, tags do
  assert.deepEqual(delBtns.map((b) => b.getAttribute('data-del-key')), ['website', 'bio', 'tags']);

  // Adding a new custom field works via #me-newk / #me-newv + saveMe() and preserves list types
  env.byId.get('me-newk').value = 'github';
  env.byId.get('me-newv').value = 'alice';
  vm.runInContext(`saveMe();`, env.sandbox);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(pokes.length, 1);
  assert.deepEqual(pokes[0].profile, { nickname: 'Alice', website: 'https://alice.example', bio: 'Builder', tags: ['urbit', 'dev'], github: 'alice' });

  // Run reload timer to render github custom field
  for (const fn of env.timers.splice(0)) fn();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(form.querySelectorAll('.me-field-del').map((b) => b.getAttribute('data-del-key')), ['website', 'bio', 'tags', 'github']);

  // Unsaved edits to other inputs AND half-typed new field are preserved on screen and NOT sent when deleting 'bio'
  const nickInp = form.querySelector('input[data-key="nickname"]');
  nickInp.value = 'Alice Unsaved';
  env.byId.get('me-newk').value = 'half';
  env.byId.get('me-newv').value = 'typed';
  form.querySelector('[data-del-key="bio"]').click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(pokes.length, 2);
  assert.deepEqual(pokes[1].profile, { nickname: 'Alice', website: 'https://alice.example', tags: ['urbit', 'dev'], github: 'alice' });
  assert.equal(env.byId.get('me-saved').textContent, 'deleted');
  assert.equal(form.querySelector('[data-del-key="bio"]'), null);
  assert.equal(nickInp.value, 'Alice Unsaved', 'unsaved nickname edit stays intact after deleting another field');
  assert.equal(env.byId.get('me-newk').value, 'half', 'new field draft stays intact after deleting another field');

  // Failed delete keeps row intact and re-enables its delete button without wiping unsaved edits
  pokeOk = false;
  const ghDel = form.querySelector('[data-del-key="github"]');
  ghDel.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.match(env.byId.get('me-saved').textContent, /not saved/);
  assert.ok(form.querySelector('[data-del-key="github"]'), 'failed delete keeps custom field row');
  assert.equal(ghDel.disabled, false, 'failed delete re-enables delete button');
  assert.equal(nickInp.value, 'Alice Unsaved', 'failed delete preserves unsaved edits');

  // Concurrent delete guard: while a delete is in flight, a second delete click is ignored
  pokeOk = true;
  let resolveSlowDelete;
  const origFetch = env.sandbox.fetch;
  env.sandbox.fetch = (url, init) => {
    if (url.includes('/poke/apps/shell/contacts/main.sig') && init && init.method === 'POST') {
      pokes.push(JSON.parse(init.body));
      return new Promise((res) => { resolveSlowDelete = res; });
    }
    return origFetch(url, init);
  };
  const pokesBefore = pokes.length;
  form.querySelector('[data-del-key="github"]').click();
  form.querySelector('[data-del-key="tags"]').click();
  assert.equal(pokes.length, pokesBefore + 1, 'second concurrent delete ignored while first is in flight');
  resolveSlowDelete({ ok: true, status: 200, json: () => Promise.resolve({}) });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(form.querySelector('[data-del-key="github"]'), null);
  assert.equal(form.querySelector('[data-del-key="tags"]').disabled, false);
});

test('Gevulot references remain completely unchanged across shell.hoon and helper-prompt.md', () => {
  const helperPrompt = fs.readFileSync(path.join(ROOT, 'desk/gub/nex/shell/helper-prompt.md'), 'utf8');
  assert.match(shellHoon, /'trunk'\s+'gevulot'\s+'nebula'\s+'nebulot'/);
  assert.match(helperPrompt, /Gevulot/);
});
