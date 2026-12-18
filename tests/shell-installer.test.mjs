import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHELL_DIR = path.join(ROOT, 'desk/gub/nex/shell');
const SHELL_UI = path.join(SHELL_DIR, 'ui');

const homeHtml = fs.readFileSync(path.join(SHELL_UI, 'home.html'), 'utf8');
const appJs = fs.readFileSync(path.join(SHELL_UI, 'app.js'), 'utf8');
const styleCss = fs.readFileSync(path.join(SHELL_UI, 'style.css'), 'utf8');
const helperPrompt = fs.readFileSync(path.join(SHELL_DIR, 'helper-prompt.md'), 'utf8');
const catalogHoon = fs.readFileSync(path.join(ROOT, 'desk/gub/lib/shell/catalog.hoon'), 'utf8');

function makeInstallerHarness({ fetchImpl } = {}) {
  class ClassList {
    constructor() { this.set = new Set(); }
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

  function matchSel(el, sel) {
    sel = sel.trim();
    if (!sel) return false;
    if (sel.includes(' ')) {
      const parts = sel.split(/\s+/);
      const last = parts.pop();
      if (!matchSel(el, last)) return false;
      let cur = el.parentNode;
      while (cur) {
        if (matchSel(cur, parts.join(' '))) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    const attrMatches = [...sel.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)];
    let base = sel.replace(/\[[^\]]+\]/g, '');
    const idMatch = base.match(/#([\w-]+)/);
    const classMatches = [...base.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
    const tagMatch = base.match(/^([a-zA-Z0-9]+)/);
    if (idMatch && el.id !== idMatch[1]) return false;
    if (tagMatch && el.tagName.toLowerCase() !== tagMatch[1].toLowerCase()) return false;
    for (const c of classMatches) if (!el.classList.contains(c)) return false;
    for (const [, k, v] of attrMatches) {
      const actual = el.getAttribute(k);
      if (v === undefined) { if (actual == null) return false; }
      else if (actual !== v) return false;
    }
    return true;
  }

  function parseHtmlElements(html) {
    const out = [];
    const re = /<(button|input|div)\b([^>]*)>/gi;
    let m;
    while ((m = re.exec(html))) {
      const tag = m[1].toLowerCase();
      const attrs = m[2] || '';
      if (tag === 'div' && !/\bid=/.test(attrs)) continue;
      const node = new Node(tag);
      let am;
      const are = /([\w-]+)(?:="([^"]*)")?/g;
      while ((am = are.exec(attrs))) {
        if (am[1] === 'id') { node.id = am[2] || ''; byId[node.id] = node; }
        else if (am[1] === 'class') node.className = am[2] || '';
        else if (am[1] === 'disabled') node.disabled = true;
        else node.setAttribute(am[1], am[2] == null ? '' : am[2]);
      }
      if (tag === 'button') {
        const rest = html.slice(re.lastIndex);
        const end = rest.search(/<\/button>/i);
        if (end >= 0) node._text = rest.slice(0, end).replace(/<[^>]+>/g, '');
      }
      out.push(node);
    }
    return out;
  }

  class Node {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.id = '';
      this.children = [];
      this.parentNode = null;
      this.attributes = Object.create(null);
      this.style = {};
      this.classList = new ClassList();
      this._text = '';
      this._html = '';
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.open = false;
      this.scrollLeft = 0;
      this.focused = false;
      this.listeners = Object.create(null);
    }
    get className() { return this.classList.toString(); }
    set className(v) { this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean)); }
    get textContent() {
      if (this.children.length) return this.children.map((c) => c.textContent).join('');
      if (this._html) return this._html.replace(/<[^>]+>/g, '');
      return this._text;
    }
    set textContent(v) { this.children = []; this._html = ''; this._text = v == null ? '' : String(v); }
    get innerHTML() {
      if (this._html) return this._html;
      if (this.children.length) return this.children.map((c) => c.innerHTML).join('');
      return this._text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
    set innerHTML(v) {
      this.children = [];
      this._text = '';
      this._html = String(v || '');
      for (const b of parseHtmlElements(this._html)) {
        b.parentNode = this;
        this.children.push(b);
      }
    }
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const i = this.children.indexOf(child);
      if (i >= 0) this.children.splice(i, 1);
      child.parentNode = null;
      return child;
    }
    setAttribute(k, v) {
      if (k === 'id') this.id = String(v);
      else if (k === 'class') this.className = v;
      else this.attributes[k] = String(v);
    }
    removeAttribute(k) {
      if (k === 'id') this.id = '';
      else if (k === 'class') this.className = '';
      else delete this.attributes[k];
    }
    getAttribute(k) {
      if (k === 'id') return this.id || null;
      if (k === 'class') return this.className;
      return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null;
    }
    addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
    dispatch(ev, eventObj = {}) {
      for (const fn of (this.listeners[ev] || [])) fn(eventObj);
    }
    focus() { this.focused = true; document.activeElement = this; }
    blur() { this.focused = false; if (document.activeElement === this) document.activeElement = document.body; }
    querySelectorAll(sel) {
      const res = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (matchSel(c, sel)) res.push(c);
          walk(c);
        }
      };
      walk(this);
      return res;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  const byId = Object.create(null);
  function el(tag, id, cls, attrs = {}) {
    const n = new Node(tag);
    if (id) { n.id = id; byId[id] = n; }
    if (cls) n.className = cls;
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'open') n.open = !!v;
      else n.setAttribute(k, v);
    }
    return n;
  }

  const body = el('body');
  const app = el('div', 'app');
  body.appendChild(app);

  // Core launcher nodes needed during app.js startup
  for (const id of [
    'header', 'ship-patp', 'ship-date', 'ship-avatar', 'ship-avatar-fallback',
    'cmd-bar', 'cmd-input', 'cmd-ask', 'cmd-clear', 'cmd-results',
    'bell', 'bell-count', 'add-btn', 'theme-btn', 'settings-btn', 'hidden-btn',
    'profile-backdrop', 'profile-panel', 'set-back', 'set-title', 'set-menu',
    'pref-solo', 'reset-layout-btn', 'prof-ship', 'prof-copied',
    'set-window', 'win-on', 'win-start', 'win-end', 'win-note', 'win-msg',
    'me-backdrop', 'me-panel', 'me-form', 'me-saved', 'me-facets',
    'bell-backdrop', 'bell-panel', 'bell-ack-all', 'bell-clear-read', 'bell-notes',
    'helper-backdrop', 'helper-panel', 'helper-title', 'helper-balance',
    'helper-topup-btn', 'helper-topup', 'helper-topup-presets', 'helper-topup-form',
    'helper-topup-input', 'helper-topup-go', 'helper-topup-status',
    'helper-body', 'helper-foot', 'helper-form', 'helper-followup', 'helper-send', 'helper-meta',
    'edit-backdrop', 'edit-modal', 'edit-title', 'edit-close', 'edit-preview',
    'edit-preview-title', 'edit-fields', 'card-actions', 'edit-pin', 'edit-move',
    'edit-hide', 'edit-uninstall', 'edit-edit', 'pin-screen', 'edit-form',
    'f-title', 'f-href', 'f-info', 'f-color-pick', 'f-color', 'f-image', 'f-kind',
    'edit-json', 'edit-status', 'edit-raw', 'edit-save',
    'bento-section', 'bento-subtitle', 'bento-toggle', 'bento-grid',
    'apps-section', 'tile-tabs', 'tiles-top', 'tiles', 'loading-tile',
    'utilities-dock', 'utilities-strip',
  ]) {
    app.appendChild(el('div', id));
  }

  // Build the real Install modal hierarchy matching home.html
  const getBackdrop = el('div', 'get-backdrop');
  const getPanel = el('div', 'get-panel');
  const getHead = el('div', 'get-head');
  getHead.appendChild(el('button', 'get-back', 'hdr-btn'));
  getHead.appendChild(el('span', 'get-title'));
  const addTabs = el('div', 'add-tabs');
  addTabs.appendChild(el('button', '', 'dtab', { 'data-tab': 'ships' }));
  addTabs.appendChild(el('button', '', 'dtab', { 'data-tab': 'mine' }));
  getHead.appendChild(addTabs);
  getPanel.appendChild(getHead);

  const shipsView = el('div', 'ships-view', 'add-view');
  const subTabs = el('div', 'sub-tabs');
  subTabs.appendChild(el('button', '', 'stab', { 'data-sub': 'stock' }));
  subTabs.appendChild(el('button', '', 'stab', { 'data-sub': 'ship' }));
  subTabs.appendChild(el('button', '', 'stab stab-adv', { 'data-sub': 'advanced' }));
  shipsView.appendChild(subTabs);

  const subStock = el('div', 'sub-stock', 'sub-view');
  subStock.appendChild(el('div', 'stock-intro', 'stock-sub'));
  subStock.appendChild(el('div', 'stock-list'));
  shipsView.appendChild(subStock);

  const subShip = el('div', 'sub-ship', 'sub-view');
  subShip.appendChild(el('input', 'peer-ship'));
  subShip.appendChild(el('div', 'peer-suggest'));
  subShip.appendChild(el('div', 'peer-lists'));
  shipsView.appendChild(subShip);

  const subAdvanced = el('div', 'sub-advanced', 'sub-view');
  const advForge = el('details', 'adv-forge', 'adv-section', { open: false });
  advForge.appendChild(el('div', 'forge-list'));
  const advSource = el('details', 'adv-source', 'adv-section', { open: false });
  const srcForm = el('div', 'src-form');
  srcForm.appendChild(el('input', 'src-name'));
  srcForm.appendChild(el('input', 'src-code'));
  advSource.appendChild(srcForm);
  subAdvanced.appendChild(advForge);
  subAdvanced.appendChild(advSource);
  shipsView.appendChild(subAdvanced);

  const mineView = el('div', 'mine-view', 'add-view');
  mineView.appendChild(el('div', 'desks-list'));
  const pubSheet = el('div', 'pub-sheet');
  pubSheet.appendChild(el('span', 'pub-title'));
  pubSheet.appendChild(el('div', 'pub-groups'));
  mineView.appendChild(pubSheet);

  getPanel.appendChild(shipsView);
  getPanel.appendChild(mineView);
  getPanel.appendChild(el('div', 'inst-screen'));
  getPanel.appendChild(el('div', 'inst-foot'));
  getBackdrop.appendChild(getPanel);
  app.appendChild(getBackdrop);

  const document = {
    body,
    documentElement: el('html'),
    activeElement: body,
    getElementById: (id) => byId[id] || null,
    createElement: (tag) => new Node(tag),
    createTextNode: (t) => { const n = new Node('#text'); n._text = String(t); return n; },
    querySelectorAll: (sel) => body.querySelectorAll(sel),
    querySelector: (sel) => body.querySelector(sel),
    addEventListener: () => {},
  };

  const calls = [];
  const defaultFetch = async (url, init) => {
    calls.push({ url, init });
    if (fetchImpl) {
      const res = await fetchImpl(url, init);
      if (res) return res;
    }
    return {
      ok: true,
      status: 200,
      json: async () => (url.endsWith('.json') ? {} : []),
      text: async () => 'ok',
    };
  };

  const dialogs = [];
  const timers = [];
  const sandbox = {
    window: null,
    document,
    console,
    fetch: defaultFetch,
    location: { origin: 'http://localhost:8080', pathname: '/', search: '', hash: '' },
    navigator: { clipboard: { writeText: async () => {} } },
    localStorage: { getItem: () => null, setItem: () => {} },
    history: { replaceState: () => {} },
    URL,
    setTimeout: (fn, ms) => {
      const id = timers.length + 1;
      timers.push({ id, fn, ms, cleared: false });
      return id;
    },
    clearTimeout: (id) => {
      const t = timers.find((x) => x.id === id);
      if (t) t.cleared = true;
    },
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn(),
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    EventSource: class { close() {} },
    Notification: { permission: 'default' },
    CustomEvent: class {},
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(appJs, sandbox, { filename: 'desk/gub/nex/shell/ui/app.js' });
  // Stub dialog() to record notices without blocking on DOM clicks
  sandbox.dialog = (msg, opts) => {
    dialogs.push({ msg, opts });
    return Promise.resolve('');
  };
  // Clear startup fetch calls so each test inspects only its own actions
  calls.length = 0;

  return { sandbox, document, byId, calls, dialogs, timers };
}

const flush = () => new Promise((r) => setTimeout(r, 15));

test('home.html moves From your forge and From source out of primary tabs into Advanced collapsible sections', () => {
  const subTabsMatch = homeHtml.match(/<div id="sub-tabs"[\s\S]*?<\/div>/);
  assert.ok(subTabsMatch, 'sub-tabs container exists');
  const subTabsHtml = subTabsMatch[0];

  // Primary tab bar has Recommended first, From a ship second, Advanced third
  assert.match(subTabsHtml, /data-sub="stock"[^>]*>Recommended</);
  assert.match(subTabsHtml, /data-sub="ship"[^>]*>From a ship</);
  assert.match(subTabsHtml, /data-sub="advanced"[^>]*>Advanced</);
  assert.ok(
    subTabsHtml.indexOf('data-sub="stock"') < subTabsHtml.indexOf('data-sub="ship"'),
    'Recommended appears before From a ship'
  );
  assert.ok(
    subTabsHtml.indexOf('data-sub="ship"') < subTabsHtml.indexOf('data-sub="advanced"'),
    'Advanced appears after primary tabs'
  );

  // Developer tabs are removed from the primary #sub-tabs bar
  assert.doesNotMatch(subTabsHtml, /From your forge/);
  assert.doesNotMatch(subTabsHtml, /From source/);
  assert.doesNotMatch(subTabsHtml, /data-sub="forge"/);
  assert.doesNotMatch(subTabsHtml, /data-sub="source"/);

  // Both live inside #sub-advanced as collapsible <details> sections (collapsed by default)
  const advStart = homeHtml.indexOf('<div id="sub-advanced"');
  assert.ok(advStart >= 0, 'sub-advanced container exists');
  const advSlice = homeHtml.slice(advStart, advStart + 2000);
  assert.match(advSlice, /<details id="adv-forge" class="adv-section">\s*<summary[^>]*>From your forge<\/summary>[\s\S]*id="forge-list"/);
  assert.match(advSlice, /<details id="adv-source" class="adv-section">\s*<summary[^>]*>From source<\/summary>[\s\S]*id="src-form"/);

  // Full ARIA tablist / tabpanel / live-region wiring in home.html
  assert.match(homeHtml, /id="stab-stock"[^>]*role="tab"[^>]*aria-controls="sub-stock"/);
  assert.match(homeHtml, /id="sub-stock"[^>]*role="tabpanel"[^>]*aria-labelledby="stab-stock"/);
  assert.match(homeHtml, /id="sub-advanced"[^>]*role="tabpanel"[^>]*aria-labelledby="stab-advanced"/);
  assert.match(homeHtml, /id="stock-intro"[^>]*aria-live="polite"/);

  // CSS styles the new Advanced and Recommended presentation cleanly
  assert.match(styleCss, /\.stab-adv\s*\{/);
  assert.match(styleCss, /\.adv-section\s*\{/);
  assert.match(styleCss, /\.stock-icon\s*\{/);
  assert.match(styleCss, /\.stock-group-label\s*\{/);

  // Helper prompt reflects the updated Install panel tabs
  assert.match(helperPrompt, /\*\*Recommended\*\*:/);
  assert.match(helperPrompt, /\*\*Advanced\*\*:[\s\S]*\*\*From your forge\*\*[\s\S]*\*\*From source\*\*/);
});

test('catalog.hoon curated entries stay in sync with CURATED_APP_META fallback in app.js', () => {
  const { sandbox } = makeInstallerHarness();
  const meta = vm.runInContext('CURATED_APP_META', sandbox);
  const hoonNames = [...catalogHoon.matchAll(/(?:published|%github)\s+'([^']+)'\s+'([^']+)'\s+'([^']+)'\s+'([^']+)'\s+'([^']+)'\s+'([^']+)'/g)];
  assert.ok(hoonNames.length >= 6, 'parsed at least 6 curated entries from catalog.hoon');
  for (const [, name, title, info, category, color, href] of hoonNames) {
    assert.ok(meta[name], `CURATED_APP_META has entry for ${name}`);
    assert.equal(meta[name].title, title, `title matches for ${name}`);
    assert.equal(meta[name].info, info, `info matches for ${name}`);
    assert.equal(meta[name].category, category, `category matches for ${name}`);
    assert.equal(meta[name].color, color, `color matches for ${name}`);
    assert.equal(meta[name].href, href, `href matches for ${name}`);
  }
});

test('openAdd opens Recommended by default without eagerly fetching forge repos or peers', async () => {
  const sampleStock = [
    { name: 'lattice', title: 'Lattice', info: 'Personal wiki, notes, documents, and decentralized publishing', category: 'Knowledge', color: '#4c51bf', href: '/apps/lattice/rune', kind: 'published', repo: 'nisfeb/lattice', ref: 'main', synced: true, setup: 'boot' },
    { name: 'auspex', title: 'Auspex', info: 'End-to-end signed email client for IMAP/SMTP and ship mail', category: 'Email', color: '#6b46c1', href: '/apps/auspex', kind: 'published', repo: 'nisfeb/auspex', ref: 'master', synced: true, setup: 'boot' },
    { name: 'gw-suite', title: 'Groundwire Suite', info: 'Bitcoin wallet, Nostr client, block explorer, and pastebin', category: 'Bitcoin & Web', color: '#1b1f23', href: '/grubbery/desk/gw-suite', kind: 'github', repo: 'gwbtc/gw-suite', ref: 'main', synced: false, setup: 'offer' },
  ];
  const { sandbox, byId, calls } = makeInstallerHarness({
    fetchImpl: async (url) => {
      if (url === '/grubbery/tiles/desks/stock') {
        return { ok: true, status: 200, json: async () => sampleStock };
      }
      return null;
    },
  });

  sandbox.openAdd('ships');
  await flush();

  // Modal opens directly on Recommended, with From a ship and Advanced hidden
  assert.ok(byId['get-backdrop'].classList.contains('open'));
  assert.equal(byId['sub-stock'].style.display, '');
  assert.equal(byId['sub-ship'].style.display, 'none');
  assert.equal(byId['sub-advanced'].style.display, 'none');

  // Only /desks/stock was fetched (no eager /forge-repos or /peers requests)
  const urls = calls.map((c) => c.url);
  assert.deepEqual(urls, ['/grubbery/tiles/desks/stock']);

  // Summary reflects available vs installed counts
  assert.equal(byId['stock-intro'].textContent, '1 available to install · 2 already installed.');

  // Available apps appear BEFORE already-installed apps, with descriptions and icons
  const rendered = byId['stock-list'].children;
  assert.equal(rendered[0].className, 'stock-group-label');
  assert.equal(rendered[0].textContent, 'Available to install');
  assert.match(rendered[1].innerHTML, /Groundwire Suite/);
  assert.match(rendered[1].innerHTML, /Bitcoin wallet, Nostr client/);
  assert.match(rendered[1].innerHTML, /Bitcoin &amp; Web/);
  assert.match(rendered[1].innerHTML, /<svg /);
  assert.match(rendered[1].innerHTML, /data-name="gw-suite"[^>]*>Install</);
  // No raw git repo/branch clutter when description is present
  assert.doesNotMatch(rendered[1].innerHTML, /gwbtc\/gw-suite/);

  // Installed section comes second with Open links (not just disabled buttons)
  assert.equal(rendered[2].className, 'stock-group-label');
  assert.equal(rendered[2].textContent, 'Installed');
  assert.match(rendered[3].innerHTML, /Lattice/);
  assert.match(rendered[3].innerHTML, /pre-installed/);
  assert.match(rendered[3].innerHTML, /href="\/apps\/lattice\/rune"[^>]*>Open</);
  // Single available item does not duplicate button with Install all footer
  assert.ok(!rendered.some((n) => n.classList.contains('stock-foot')));
});

test('Recommended tab enriches minimal backend payloads, shows Install all for 2+ available apps, and sanitizes untrusted fields', async () => {
  const minimalStock = [
    // Backend returns minimal legacy fields without info/category/color/href
    { name: 'calendar', title: 'Calendar', repo: 'nisfeb/calendar', ref: 'main', synced: false, setup: 'boot' },
    // Untrusted custom entry with injection attempts in color, href, title
    { name: 'evil', title: '<img src=x onerror=alert(1)>', info: 'Safe desc', category: '<b>Cat</b>', color: 'red;background:url(x)', href: 'javascript:alert(1)', synced: true, setup: 'offer' },
    { name: 'proto-rel', title: 'ProtoRel', info: 'Off-ship check', href: '//evil.example/app', synced: true, setup: 'offer' },
    { name: 'backslash', title: 'Backslash', info: 'Off-ship check 2', href: '/\\evil.example/app', synced: true, setup: 'offer' },
    { name: 'ext', title: 'External', info: 'Off-ship check 3', href: 'https://evil.example/app', synced: true, setup: 'offer' },
    { name: 'orrery', title: 'Orrery', repo: 'nisfeb/orrery', ref: 'main', synced: false, setup: 'boot' },
  ];
  const { sandbox, byId } = makeInstallerHarness({
    fetchImpl: async (url) => {
      if (url === '/grubbery/tiles/desks/stock') {
        return { ok: true, status: 200, json: async () => minimalStock };
      }
      return null;
    },
  });

  sandbox.openAdd('ships');
  await flush();

  const html = byId['stock-list'].children.map((c) => c.innerHTML).join('\n');
  // Legacy entries get enriched with curated human description and category
  assert.match(html, /Events, schedules, external calendar sync/);
  assert.match(html, /Productivity/);
  assert.match(html, /Daily digest across your mail/);
  // Install all appears when 2+ apps are available
  assert.match(html, /onclick="syncDefaults\(this\)"[^>]*>Install all</);

  // Untrusted HTML/color/href (including protocol-relative and external) are escaped or rejected
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<b>Cat<\/b>/);
  assert.doesNotMatch(html, /url\(x\)/);
  assert.doesNotMatch(html, /javascript:alert/);
  assert.doesNotMatch(html, /evil\.example/);
  // Installed items with unsafe/off-ship hrefs fall back to disabled Installed button
  assert.match(html, /data-name="evil" disabled>Installed<\/button>/);
  assert.match(html, /data-name="proto-rel" disabled>Installed<\/button>/);
  assert.match(html, /data-name="backslash" disabled>Installed<\/button>/);
  assert.match(html, /data-name="ext" disabled>Installed<\/button>/);
});

test('syncOne posts to /desks/sync, keeps Installing state until synced, and surfaces HTTP errors cleanly', async () => {
  let synced = false;
  let failNext = false;
  const { sandbox, byId, calls, dialogs, timers } = makeInstallerHarness({
    fetchImpl: async (url, init) => {
      if (url === '/grubbery/tiles/desks/stock') {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { name: 'gw-suite', title: 'Groundwire Suite', synced, setup: 'offer' },
          ],
        };
      }
      if (url === '/grubbery/tiles/desks/sync') {
        if (failNext) {
          return { ok: false, status: 500, text: async () => 'forge unavailable' };
        }
        return { ok: true, status: 200, text: async () => 'syncing' };
      }
      return null;
    },
  });

  sandbox.openAdd('ships');
  await flush();

  // Trigger Install on gw-suite
  const btn = byId['stock-list'].querySelector('button[data-name="gw-suite"]');
  assert.ok(btn, 'Install button rendered');
  sandbox.syncOne(btn);
  await flush();

  const postCall = calls.find((c) => c.url === '/grubbery/tiles/desks/sync');
  assert.ok(postCall);
  assert.equal(postCall.init.method, 'POST');
  assert.deepEqual(JSON.parse(postCall.init.body), { name: 'gw-suite' });

  // While backend has not yet flipped synced=true, row stays in Installing… with aria-busy
  assert.match(byId['stock-list'].innerHTML, /aria-busy="true"[^>]*>Installing…/);

  // Exactly one active poll timer was scheduled (no double-spend of poll budget)
  const activePolls = timers.filter((t) => !t.cleared && t.ms === 3000);
  assert.equal(activePolls.length, 1);

  // Simulate desk completing sync on the next poll tick; completion is announced in #stock-intro
  synced = true;
  activePolls[0].fn();
  await flush();

  assert.match(byId['stock-list'].innerHTML, /href="\/grubbery\/desk\/gw-suite"[^>]*>Open</);
  assert.match(byId['stock-intro'].textContent, /Groundwire Suite installed/);

  // Error handling: non-OK HTTP response restores button and displays notice dialog
  synced = false;
  failNext = true;
  sandbox.loadStock();
  await flush();
  const retryBtn = byId['stock-list'].querySelector('button[data-name="gw-suite"]');
  sandbox.syncOne(retryBtn);
  await flush();

  assert.equal(retryBtn.disabled, false);
  assert.equal(retryBtn.textContent, 'Install');
  assert.equal(dialogs.length, 1);
  assert.match(dialogs[0].msg, /forge unavailable/);
});

test('pending installs expire when poll budget runs out, quiet poll errors reschedule, and leaving tab stops polling', async () => {
  let stockShouldFail = false;
  const { sandbox, byId, timers } = makeInstallerHarness({
    fetchImpl: async (url) => {
      if (url === '/grubbery/tiles/desks/stock') {
        if (stockShouldFail) return { ok: false, status: 503 };
        return {
          ok: true,
          status: 200,
          json: async () => [
            { name: 'gw-suite', title: 'Groundwire Suite', synced: false, setup: 'offer' },
            { name: 'calendar', title: 'Calendar', synced: false, setup: 'boot' },
            { name: 'no-href-app', title: 'Installed No Href', info: 'Already installed', synced: true, setup: 'offer' },
          ],
        };
      }
      if (url === '/grubbery/tiles/desks/sync') {
        return { ok: true, status: 200, text: async () => 'syncing' };
      }
      if (url === '/grubbery/tiles/desks/sync-defaults') {
        return { ok: false, status: 500, text: async () => 'bulk failed' };
      }
      return null;
    },
  });

  sandbox.openAdd('ships');
  await flush();

  // Start installing gw-suite only: Install all remains enabled because calendar is not pending
  const btn = byId['stock-list'].querySelector('button[data-name="gw-suite"]');
  sandbox.syncOne(btn);
  await flush();
  assert.match(byId['stock-list'].innerHTML, /onclick="syncDefaults\(this\)"[^>]*>Install all</);

  // Failed syncDefaults adds only installable calendar (never disabled Installed no-href-app),
  // and rollback preserves gw-suite pending state
  const allBtn = byId['stock-list'].querySelector('.stock-foot button');
  sandbox.syncDefaults(allBtn);
  assert.equal(vm.runInContext('isStockPending("no-href-app")', sandbox), false);
  await flush();
  assert.equal(vm.runInContext('isStockPending("gw-suite")', sandbox), true);
  assert.equal(vm.runInContext('isStockPending("calendar")', sandbox), false);
  assert.equal(vm.runInContext('isStockPending("no-href-app")', sandbox), false);

  // Quiet poll with unchanged state skips DOM rebuild and preserves keyboard focus
  const calBtn = byId['stock-list'].querySelector('button[data-name="calendar"]');
  assert.ok(calBtn);
  calBtn.focus();
  sandbox.loadStock({ quiet: true });
  await flush();
  assert.equal(byId['stock-list'].querySelector('button[data-name="calendar"]'), calBtn);

  // Transient error during quiet poll reschedules without wiping the rendered list
  stockShouldFail = true;
  sandbox.loadStock({ quiet: true });
  await flush();
  assert.match(byId['stock-list'].innerHTML, /Groundwire Suite/);
  assert.ok(timers.some((t) => !t.cleared && t.ms === 3000));

  // Exhausting poll budget clears stuck Installing… state back to retryable Install
  stockShouldFail = false;
  vm.runInContext('stockPollLeft = 0; scheduleStockPoll();', sandbox);
  await flush();
  assert.equal(vm.runInContext('isStockPending("gw-suite")', sandbox), false);
  assert.match(byId['stock-list'].innerHTML, /data-name="gw-suite"[^>]*>Install</);

  // Switching away from Recommended prevents polling from restarting
  vm.runInContext('stockSyncPending["gw-suite"] = Date.now(); stockPollLeft = 5;', sandbox);
  sandbox.subTab('ship');
  await flush();
  const pendingAfterLeave = timers.filter((t) => !t.cleared && t.ms === 3000);
  assert.equal(pendingAfterLeave.length, 0);
});

test('Advanced tab keeps sections collapsed by default, lazily loads forge on expand, supports IME guard and keyboard tab nav', async () => {
  const { sandbox, document, byId, calls } = makeInstallerHarness({
    fetchImpl: async (url) => {
      if (url === '/grubbery/tiles/desks/forge-repos') {
        return {
          ok: true,
          status: 200,
          json: async () => [{ name: 'my-app', code: '@forge/repos/my-app.git_repo/data/tree/code' }],
        };
      }
      if (url === '/grubbery/tiles/desks/taken') {
        return { ok: true, status: 200, json: async () => ['lattice.desk'] };
      }
      return null;
    },
  });

  // Switch directly to Advanced: collapsed by default so forge-repos is not eagerly fetched
  sandbox.subTab('advanced');
  await flush();

  assert.equal(byId['sub-advanced'].style.display, '');
  assert.equal(byId['sub-stock'].style.display, 'none');
  assert.equal(byId['sub-ship'].style.display, 'none');
  assert.equal(calls.some((c) => c.url === '/grubbery/tiles/desks/forge-repos'), false);

  // Expanding From your forge triggers lazy forge-repos fetch
  byId['adv-forge'].open = true;
  byId['adv-forge'].dispatch('toggle');
  await flush();
  assert.ok(calls.some((c) => c.url === '/grubbery/tiles/desks/forge-repos'));
  assert.match(byId['forge-list'].innerHTML, /my-app/);

  // Legacy subTab('source') routes into Advanced, opens #adv-source, and focuses #src-name
  byId['adv-source'].open = false;
  sandbox.subTab('source');
  assert.equal(byId['sub-advanced'].style.display, '');
  assert.equal(byId['adv-source'].open, true);
  assert.equal(byId['src-name'].focused, true);

  // IME composing Enter on #src-code does NOT submit installFromForm
  byId['src-name'].value = 'custom';
  byId['src-code'].value = '~zod/apps/shell/desks/custom.desk/desk/code';
  byId['src-code'].dispatch('keydown', { key: 'Enter', isComposing: true });
  await flush();
  assert.equal(calls.some((c) => c.url === '/grubbery/tiles/desks/taken'), false);

  // Normal Enter opens the install confirmation screen
  byId['src-code'].dispatch('keydown', { key: 'Enter', isComposing: false });
  await flush();
  assert.ok(calls.some((c) => c.url === '/grubbery/tiles/desks/taken'));
  assert.ok(byId['get-panel'].classList.contains('inst'));
  assert.equal(byId['get-title'].textContent, 'Install custom');

  // Legacy subTab('forge') + async toggle does NOT double-fetch forge-repos
  byId['adv-forge'].open = false;
  byId['adv-forge'].dispatch('toggle');
  const beforeForgeCount = calls.filter((c) => c.url === '/grubbery/tiles/desks/forge-repos').length;
  sandbox.subTab('forge');
  byId['adv-forge'].dispatch('toggle');
  await flush();
  const afterForgeCount = calls.filter((c) => c.url === '/grubbery/tiles/desks/forge-repos').length;
  assert.equal(afterForgeCount - beforeForgeCount, 1);

  // Manual-activation keyboard nav: ArrowRight moves focus without fetching peers;
  // native button click/activation switches tab cleanly without double-firing
  sandbox.instBack();
  sandbox.subTab('stock');
  await flush();
  const peersBefore = calls.filter((c) => c.url === '/grubbery/tiles/desks/peers').length;
  const stockTab = byId['sub-tabs'].querySelector('[data-sub="stock"]');
  const shipTab = byId['sub-tabs'].querySelector('[data-sub="ship"]');
  stockTab.focus();
  byId['sub-tabs'].dispatch('keydown', { key: 'ArrowRight', preventDefault() {} });
  assert.equal(document.activeElement, shipTab);
  assert.equal(shipTab.getAttribute('tabindex'), '0');
  assert.equal(stockTab.getAttribute('tabindex'), '-1');
  assert.equal(shipTab.getAttribute('aria-selected'), 'false');
  assert.equal(calls.filter((c) => c.url === '/grubbery/tiles/desks/peers').length, peersBefore);

  // Activating the focused tab once via subTab triggers exactly one peers fetch
  sandbox.subTab(shipTab.getAttribute('data-sub'));
  assert.equal(shipTab.getAttribute('aria-selected'), 'true');
  assert.equal(calls.filter((c) => c.url === '/grubbery/tiles/desks/peers').length, peersBefore + 1);
});
