import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const appJs = fs.readFileSync(path.join(repoRoot, 'desk/gub/nex/shell/ui/app.js'), 'utf8');
const styleCss = fs.readFileSync(path.join(repoRoot, 'desk/gub/nex/shell/ui/style.css'), 'utf8');
const shellHoon = fs.readFileSync(path.join(repoRoot, 'desk/gub/nex/shell.hoon'), 'utf8');
const trinityJs = fs.readFileSync(path.join(repoRoot, 'desk/gub/nex/shell/ui/trinity-bar.js'), 'utf8');
const inboxUtilJs = fs.readFileSync(path.join(repoRoot, 'desk/gub/nex/shell/ui/inbox-util.js'), 'utf8');
const permitSummaryJs = fs.readFileSync(path.join(repoRoot, 'desk/gub/nex/shell/ui/permit-summary.js'), 'utf8');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function createHomeHarness(opts = {}) {
  const byId = new Map();
  class ClassList {
    constructor() { this.set = new Set(); }
    add(...cs) { cs.forEach((c) => { if (c) this.set.add(c); }); }
    remove(...cs) { cs.forEach((c) => this.set.delete(c)); }
    contains(c) { return this.set.has(c); }
    toggle(c, f) { const on = f === undefined ? !this.set.has(c) : !!f; if (on) this.set.add(c); else this.set.delete(c); return on; }
  }
  class Node {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.parentNode = null;
      this.style = {};
      this.dataset = {};
      this.attributes = {};
      this.classList = new ClassList();
      this._listeners = {};
      this._text = '';
      this._html = '';
      this.value = '';
    }
    get firstChild() { return this.children[0] || null; }
    get className() { return Array.from(this.classList.set).join(' '); }
    set className(v) { this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean)); }
    get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('') : this._text; }
    set textContent(v) { this.children = []; this._text = String(v ?? ''); }
    get innerHTML() { return this._html || this.textContent; }
    set innerHTML(v) { this.children = []; this._text = ''; this._html = String(v || ''); }
    appendChild(c) {
      if (c.parentNode) c.parentNode.removeChild(c);
      c.parentNode = this;
      this.children.push(c);
      if (c.id) byId.set(c.id, c);
      return c;
    }
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getAttribute(k) { return this.attributes[k] ?? null; }
    removeAttribute(k) { delete this.attributes[k]; }
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); }
    dispatch(ev, evt) { for (const fn of (this._listeners[ev] || []).slice()) fn.call(this, evt || {}); }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (sel.startsWith('.') && c.classList.contains(sel.slice(1))) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  const root = new Node('body');
  const docEl = new Node('html');
  const reg = (id, tag = 'div', parent = root) => {
    const n = new Node(tag);
    n.id = id;
    parent.appendChild(n);
    byId.set(id, n);
    return n;
  };

  const tilesDiv = reg('tiles');
  reg('loading-tile', 'div', tilesDiv);
  const pinnedEmpty = reg('pinned-empty');
  pinnedEmpty.style.display = 'none';
  const bentoSec = reg('bento-section');
  bentoSec.classList.add('is-hidden');
  reg('bento-grid', 'div', bentoSec);
  reg('bento-subtitle', 'span', bentoSec);
  reg('bento-toggle', 'button', bentoSec);
  const cmdBar = reg('cmd-bar');
  reg('cmd-input', 'input', cmdBar);
  reg('cmd-clear', 'button', cmdBar);
  reg('cmd-ask', 'button', cmdBar);
  const cmdResults = reg('cmd-results', 'div', cmdBar);
  cmdResults.style.display = 'none';
  reg('cmd-live', 'div', cmdBar);
  ['f-title', 'f-href', 'f-info', 'f-color', 'f-color-pick', 'f-image', 'f-kind', 'edit-json', 'peer-ship', 'src-name', 'src-code'].forEach((id) => reg(id, 'input'));
  ['bell-btn', 'bell-badge', 'bell-panel', 'bell-notes', 'edit-backdrop', 'edit-raw', 'edit-edit', 'edit-close', 'edit-save', 'get-backdrop', 'get-panel', 'get-title', 'profile-backdrop', 'ask-view', 'helper-body'].forEach((id) => reg(id));
  const trinityEl = reg('trinity-bar');
  trinityEl.setData = () => {};

  const storage = new Map(Object.entries(opts.storage || {}));
  const fetchCounts = Object.create(null);

  const document = {
    body: root,
    documentElement: docEl,
    hidden: false,
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => new Node(tag),
    createTextNode: (t) => { const n = new Node('#text'); n._text = String(t); return n; },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {}
  };

  const sandbox = {
    document,
    window: {
      document,
      innerWidth: 1200,
      innerHeight: 800,
      open: () => ({}),
      addEventListener: () => {},
      requestIdleCallback: (fn) => setTimeout(fn, 0).unref(),
      location: { hash: '', pathname: '/apps/grubbery', search: '' },
      history: { replaceState: () => {} }
    },
    location: { hash: '', pathname: '/apps/grubbery', search: '' },
    history: { replaceState: () => {} },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    fetch: (url, init) => {
      fetchCounts[url] = (fetchCounts[url] || 0) + 1;
      if (opts.onFetch) {
        const custom = opts.onFetch(url, init);
        if (custom) return custom;
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
    },
    setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); if (t && t.unref) t.unref(); return t; },
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    Promise, Date, Object, Array, String, Number, Math, JSON, encodeURIComponent, parseInt, parseFloat, isFinite
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(permitSummaryJs, sandbox, { filename: 'permit-summary.js' });
  sandbox.window.grubberyPermitSummary = sandbox.grubberyPermitSummary;
  vm.runInContext(inboxUtilJs, sandbox, { filename: 'inbox-util.js' });
  vm.runInContext(appJs, sandbox, { filename: 'app.js' });
  return { sandbox, byId, storage, fetchCounts };
}

test('homeCacheUtil sanitizes tiles/prefs, enforces date boundary on widgets, and rejects stale/corrupt snapshots', () => {
  const h = createHomeHarness();
  const util = h.sandbox.homeCacheUtil;
  const now = Date.now();
  const today = util.localDateKey(new Date(now));

  const encoded = util.encodeSnapshot(
    { pinned: ['calendar', 'lattice'], order: ['calendar'], 'bento-collapsed': false, theme: 'dark', 'assistant-name': 'Helper' },
    [
      { name: 'calendar', title: 'Calendar', href: '/apps/calendar', color: '#2b6cb0', widget: 'https://evil.com/w.json' },
      { name: 'bad', title: 'XSS', href: 'javascript:alert(1)', image: 'javascript:alert(1)' }
    ],
    {
      calendar: { highlight: { title: 'Design Review', meta: '10:00 AM', href: '/apps/calendar' }, items: [] }
    },
    now,
    today
  );

  // Same-day read preserves sanitized tiles, prefs, AND widgets; strips unsafe URLs and cross-origin widget
  const snapSameDay = util.readSnapshot(encoded, now + 1000, today);
  assert.ok(snapSameDay);
  assert.equal(snapSameDay.tiles.length, 2);
  assert.equal(snapSameDay.tiles[0].widget, '', 'cross-origin widget URL stripped');
  assert.equal(snapSameDay.tiles[1].href, '', 'javascript: href stripped');
  assert.equal(snapSameDay.tiles[1].image, '', 'javascript: image stripped');
  assert.deepEqual(Array.from(snapSameDay.prefs.pinned), ['calendar', 'lattice']);
  assert.equal(snapSameDay.widgets.calendar.highlight.title, 'Design Review');

  // Next-day read keeps tiles/prefs but drops yesterday's widgets so stale events never flash
  const snapNextDay = util.readSnapshot(encoded, now + 3600000, '2099-01-01');
  assert.ok(snapNextDay);
  assert.equal(snapNextDay.tiles.length, 2);
  assert.deepEqual(Object.keys(snapNextDay.widgets), [], 'yesterday widgets dropped on new day');

  // Expired (>7d), future (>+60s), wrong version, and malformed JSON return null
  assert.equal(util.readSnapshot(encoded, now + 8 * 24 * 60 * 60 * 1000, today), null);
  assert.equal(util.readSnapshot(encoded, now - 120000, today), null);
  assert.equal(util.readSnapshot('not-json', now, today), null);
  assert.equal(util.readSnapshot(JSON.stringify({ v: 99, ts: now, tiles: [{ name: 'a' }] }), now, today), null);
});

test('Home hydrates pinned apps and Today Calendar instantly from cache, fetches Calendar in parallel, and fades in without revalidation flicker', async () => {
  const now = Date.now();
  const d = new Date(now);
  const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const cachedTiles = [
    { name: 'calendar', title: 'Calendar', info: 'Events', kind: 'app', color: '#2b6cb0', href: '/apps/calendar' },
    { name: 'lattice', title: 'Lattice', info: 'Wiki', kind: 'app', color: '#5b46c4', href: '/apps/lattice' }
  ];
  const cachedSnap = JSON.stringify({
    v: 1,
    ts: now,
    date: today,
    prefs: { pinned: ['calendar', 'lattice'] },
    tiles: cachedTiles,
    widgets: {
      calendar: {
        highlight: { eyebrow: 'UP NEXT', title: 'Standup', meta: '10:00 AM', href: '/apps/calendar' },
        items: []
      }
    }
  });

  let releaseTiles;
  const tilesGate = new Promise((r) => { releaseTiles = r; });

  const h = createHomeHarness({
    storage: { 'grubbery-home-cache-v1': cachedSnap },
    onFetch: (url) => {
      if (url === '/grubbery/tiles/tiles.json') return tilesGate;
      if (url === '/apps/grubbery/launcher.json') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ pinned: ['calendar', 'lattice'] }) });
      }
      if (typeof url === 'string' && url.startsWith('/apps/calendar/window.json?')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ rows: [] })
        });
      }
      if (url === '/apps/grubbery/asks.json') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([]) });
      }
      return null;
    }
  });

  // SYNCHRONOUSLY before slow tiles.json resolves: pinned apps & Today Calendar are ALREADY painted with fade-in!
  const tilesDiv = h.byId.get('tiles');
  const bentoSec = h.byId.get('bento-section');
  assert.equal(tilesDiv.children.length, 2, 'pinned tiles painted immediately before tiles.json resolves');
  assert.equal(tilesDiv.children[0].classList.contains('tile-enter'), true, 'first tile fades in on initial mount');
  assert.equal(tilesDiv.children[0].style.animationDelay, '');
  assert.equal(tilesDiv.children[1].classList.contains('tile-enter'), true, 'second tile fades in with stagger');
  assert.equal(tilesDiv.children[1].style.animationDelay, '24ms');
  assert.equal(bentoSec.classList.contains('is-hidden'), false, 'Today Calendar shown immediately from same-day cache');
  assert.equal(bentoSec.classList.contains('home-fade-in'), true, 'Today section fades in smoothly');

  // Calendar window.json started IMMEDIATELY in parallel while tiles.json is still pending!
  const calFetchesBeforeTiles = Object.keys(h.fetchCounts).filter((u) => u.startsWith('/apps/calendar/window.json?')).reduce((a, u) => a + h.fetchCounts[u], 0);
  assert.equal(calFetchesBeforeTiles, 1, 'Calendar window.json fetched in parallel before tiles.json resolves');

  // animationend cleans up entrance classes cleanly
  tilesDiv.children[0].dispatch('animationend');
  assert.equal(tilesDiv.children[0].classList.contains('tile-enter'), false);
  bentoSec.dispatch('animationend');
  assert.equal(bentoSec.classList.contains('home-fade-in'), false);

  // Now resolve live tiles.json with identical tiles -> DOM nodes preserved with zero re-animation and no duplicate Calendar fetch
  const firstNodeBefore = tilesDiv.children[0];
  const bentoGridCardBefore = h.byId.get('bento-grid').children[0];
  releaseTiles({ ok: true, status: 200, json: () => Promise.resolve(cachedTiles) });
  await wait(25);
  assert.equal(tilesDiv.children[0], firstNodeBefore, 'unchanged tile DOM node preserved across live revalidation');
  assert.equal(tilesDiv.children[0].classList.contains('tile-enter'), false, 'revalidation does not re-trigger tile fade-in');
  const calFetchesAfterTiles = Object.keys(h.fetchCounts).filter((u) => u.startsWith('/apps/calendar/window.json?')).reduce((a, u) => a + h.fetchCounts[u], 0);
  assert.equal(calFetchesAfterTiles, 1, 'Calendar window.json not double-fetched when tiles.json resolves moments later');
  assert.ok(bentoGridCardBefore);
});

test('Cold load renders pinned tiles without blocking on unansweredAsks and saves Home cache', async () => {
  let releaseAsks;
  const asksGate = new Promise((r) => { releaseAsks = r; });

  const h = createHomeHarness({
    onFetch: (url) => {
      if (url === '/apps/grubbery/asks.json') return asksGate;
      if (url === '/apps/grubbery/approved.json') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
      }
      if (url === '/apps/grubbery/launcher.json') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ pinned: ['lattice'] }) });
      }
      if (url === '/grubbery/tiles/tiles.json') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve([
            { name: 'lattice', title: 'Lattice', kind: 'app', color: '#5b46c4', href: '/apps/lattice', root: '/apps/lattice' }
          ])
        });
      }
      return null;
    }
  });

  await wait(25);
  // Tiles rendered even while asks.json is still pending!
  assert.equal(h.byId.get('tiles').children.length, 1);
  assert.equal(h.byId.get('tiles').children[0].dataset.tile, 'lattice');
  assert.ok(h.storage.has('grubbery-home-cache-v1'), 'fresh tiles saved to localStorage cache');

  // When asks.json later resolves with a pending ask for /apps/lattice, needsGrant updates cleanly
  releaseAsks({
    ok: true,
    status: 200,
    json: () => Promise.resolve([{ app: '/apps/lattice', poke: ['/sys/eyre'], peek: [], make: [] }])
  });
  await wait(25);
  assert.equal(vm.runInContext(`!!needsGrant['/apps/lattice']`, h.sandbox), true);
});

test('CSS defines smooth fade-in keyframes with reduced-motion override, and shell.hoon caches docket tiles', () => {
  assert.match(styleCss, /@keyframes homeFadeIn\b/);
  assert.match(styleCss, /\.tile\.tile-enter\s*\{[^}]*homeFadeIn/);
  assert.match(styleCss, /\.home-fade-in\s*\{[^}]*homeFadeIn/);
  assert.match(styleCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.tile\.tile-enter[\s\S]*?\.home-fade-in[\s\S]*?animation:\s*none;/);

  assert.match(shellHoon, /\/cache %'docket-tiles\.json'/);
  assert.match(shellHoon, /\+\+  read-docket-tiles-cached/);
  assert.match(shellHoon, /\+\+  parse-docket-cache/);
  assert.match(shellHoon, /\+\+  encode-docket-cache/);
  assert.match(shellHoon, /sand %ta/);

  // Trinity bar seeds from Home cache key on refresh
  assert.match(trinityJs, /grubbery-home-cache-v1/);
});
