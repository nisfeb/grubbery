import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const appJs = fs.readFileSync(path.join(repoRoot, 'desk/gub/nex/shell/ui/app.js'), 'utf8');
const inboxUtilJs = fs.readFileSync(path.join(repoRoot, 'desk/gub/nex/shell/ui/inbox-util.js'), 'utf8');

function createCmdHarness(opts = {}) {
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
      this.tabIndex = 0;
      this.href = '';
    }
    get className() { return Array.from(this.classList.set).join(' '); }
    set className(v) { this.classList.set = new Set(String(v || '').split(/\s+/).filter(Boolean)); }
    get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('') : this._text; }
    set textContent(v) { this.children = []; this._text = String(v ?? ''); }
    get innerHTML() { return this._html || this.textContent; }
    set innerHTML(v) { this.children = []; this._text = ''; this._html = String(v || ''); }
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.children.push(c); return c; }
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); c.parentNode = null; return c; }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getAttribute(k) { return this.attributes[k] ?? null; }
    removeAttribute(k) { delete this.attributes[k]; }
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); }
    dispatch(ev, evt) { for (const fn of this._listeners[ev] || []) fn.call(this, evt || {}); }
    click() { if (this.onclick) this.onclick({ preventDefault() {}, stopPropagation() {} }); this.dispatch('click', { preventDefault() {}, stopPropagation() {} }); }
    focus() { this._focused = true; }
    blur() { this._focused = false; }
    contains(n) { let cur = n; while (cur) { if (cur === this) return true; cur = cur.parentNode; } return false; }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (sel === '[data-cmd-idx]' && c.dataset.cmdIdx !== undefined) out.push(c);
          else if (sel.startsWith('.') && c.classList.contains(sel.slice(1))) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    getBoundingClientRect() { return { top: 180, bottom: 234, left: 40, right: 640 }; }
  }

  const root = new Node('body');
  const docEl = new Node('html');
  docEl.setAttribute('data-theme', opts.theme || 'light');
  const reg = (id, tag = 'div', parent = root) => {
    const n = new Node(tag);
    n.id = id;
    parent.appendChild(n);
    byId.set(id, n);
    return n;
  };

  const cmdBar = reg('cmd-bar');
  const cmdInput = reg('cmd-input', 'input', cmdBar);
  reg('cmd-clear', 'button', cmdBar);
  reg('cmd-ask', 'button', cmdBar);
  const cmdResults = reg('cmd-results', 'div', cmdBar);
  cmdResults.style.display = 'none';
  reg('tiles');
  reg('pinned-empty');
  reg('today-section');
  reg('today-cards');
  reg('dialer-backdrop');
  reg('dialer-picker');
  reg('call-stage');
  reg('dialer-input', 'input');
  reg('dialer-recents');
  reg('dialer-contacts');
  reg('dialer-status');
  reg('get-backdrop');
  reg('stock-list');
  reg('stock-intro');
  reg('profile-backdrop');
  reg('ask-view');
  reg('helper-body');
  ['f-title', 'f-href', 'f-info', 'f-color', 'f-color-pick', 'peer-ship', 'src-name', 'src-code'].forEach((id) => reg(id, 'input'));
  ['bell-btn', 'bell-badge', 'bell-panel', 'bell-notes', 'get-slider', 'get-title', 'get-back', 'desks-list', 'forge-list', 'peer-lists', 'peer-suggest', 'inst-screen', 'inst-foot', 'pub-sheet', 'pub-groups', 'edit-backdrop', 'edit-raw', 'edit-edit', 'edit-close', 'edit-save'].forEach((id) => reg(id));
  const trinityEl = reg('trinity-bar');
  const trinityPanels = [];
  trinityEl.openPanel = (p) => trinityPanels.push(p);
  trinityEl.setData = () => {};

  const openedUrls = [];
  const clipboardWrites = [];
  const fetchCounts = Object.create(null);
  const abortedSignals = [];
  const storage = new Map();

  class FakeAbortController {
    constructor() { this.signal = { aborted: false }; }
    abort() { this.signal.aborted = true; abortedSignals.push(this.signal); }
  }

  const document = {
    body: root,
    documentElement: docEl,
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
      open: (u) => { openedUrls.push(u); return {}; },
      addEventListener: () => {},
      location: { hash: '', pathname: '/apps/grubbery', search: '' },
      history: { replaceState: () => {} }
    },
    location: { hash: '', pathname: '/apps/grubbery', search: '' },
    history: { replaceState: () => {} },
    navigator: {
      clipboard: { writeText: (txt) => { clipboardWrites.push(txt); return Promise.resolve(); } }
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v))
    },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    AbortController: FakeAbortController,
    fetch: (url, init) => {
      fetchCounts[url] = (fetchCounts[url] || 0) + 1;
      if (opts.onFetch) {
        const custom = opts.onFetch(url, init);
        if (custom) return custom;
      }
      if (url === '/grubbery/contacts/api/overlays') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ '~zod': { nickname: 'Bestie' } }) });
      }
      if (url === '/grubbery/contacts/api/profiles') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ '~sampel-palnet': { nickname: 'Sammy Published' } }) });
      }
      if (url === '/~/scry/contacts/v1/book.json') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ '~lodpel-bonhut': [{ nickname: { type: 'text', value: 'Alpen' } }, { nickname: { type: 'text', value: 'Andrea' } }] })
        });
      }
      if (url === '/~/scry/pals/json.json') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ outgoing: { 'finned-palmer': { lists: ['friends'] } }, incoming: {} }) });
      }
      if (url === '/~/scry/contacts/all.json') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            '~finned-palmer': { nickname: 'Patrick' },
            '~stranger-ship': { nickname: 'Random Stranger' }
          })
        });
      }
      if (url === '/grubbery/tiles/desks/stock') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            { name: 'orrery', title: 'Orrery', info: 'Daily briefing and digest', category: 'productivity', color: '#176b46', synced: false },
            { name: 'calendar', title: 'Calendar', info: 'Already installed', category: 'productivity', color: '#2b6cb0', synced: true }
          ])
        });
      }
      if (url === '/apps/lattice/page-tree') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            nodes: [
              { path: 'articles', page: false },
              { path: 'articles/rust-guide', page: true, dname: 'Rust Ownership Guide', kind: 'md' },
              { path: 'notes/grubbery-roadmap', page: true, kind: 'md' }
            ]
          })
        });
      }
      if (typeof url === 'string' && url.startsWith('/apps/calendar/window.json')) {
        const now = Date.now();
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            { cat: 'event', l: now + 600000, r: now + 3600000, meta: { name: 'Design Standup', location: 'Room B' } },
            { cat: 'event', l: now + 7200000, r: now + 10800000, meta: { name: 'Dentist Visit', location: 'Downtown' } }
          ])
        });
      }
      if (typeof url === 'string' && url.startsWith('/apps/lattice/content-search?')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            ok: true,
            terms: ['grubbery'],
            rows: [
              ['knowledge', '/project/grubbery/release', '5', 'grubbery'],
              ['page', 'notes/grubbery-roadmap', '3', 'grubbery']
            ]
          })
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    },
    setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); if (t && t.unref) t.unref(); return t; },
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    Promise, Date, Object, Array, String, Number, Math, JSON, encodeURIComponent, parseInt, parseFloat, isFinite
  };
  sandbox.open = sandbox.window.open;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(inboxUtilJs, sandbox, { filename: 'inbox-util.js' });
  vm.runInContext(appJs, sandbox, { filename: 'app.js' });
  return { sandbox, byId, cmdInput, cmdResults, docEl, openedUrls, clipboardWrites, fetchCounts, abortedSignals, trinityPanels };
}

test('cmdUtil.evalMath handles arithmetic, currency, precedence, and rejects unsafe or non-math inputs', () => {
  const h = createCmdHarness();
  const evalMath = (s) => h.sandbox.cmdUtil.evalMath(s);

  assert.equal(evalMath('2 + 3 * 4').value, 14);
  assert.equal(evalMath('(2 + 3) * 4').value, 20);
  assert.equal(evalMath('2 ^ 3 ^ 2').value, 512);
  assert.equal(evalMath('0.1 + 0.2').copyText, '0.3');
  assert.equal(evalMath('1,250 * 4').display, '5,000');
  assert.equal(evalMath('12 x 4').value, 48);
  assert.equal(evalMath('15 \u00f7 3').value, 5);
  assert.equal(evalMath('$48.50 * 1.07').display, '$51.90');
  assert.equal(evalMath('$48.50 * 1.07').copyText, '$51.90');
  assert.equal(evalMath('-(3 + 4) * 2').value, -14);

  // Non-math and hostile inputs must return null
  assert.equal(evalMath('42'), null);
  assert.equal(evalMath('-5'), null);
  assert.equal(evalMath('2026-12-19'), null, 'ISO dates must not evaluate as subtraction');
  assert.equal(evalMath('555-123-4567'), null, 'phone numbers must not evaluate as subtraction');
  assert.equal(evalMath('127.0.0.1'), null);
  assert.equal(evalMath('sampel-palnet'), null);
  assert.equal(evalMath('10 / 0'), null);
  assert.equal(evalMath('10 % 0'), null);
  assert.equal(evalMath('2 ^ 10000'), null);
  assert.equal(evalMath('('.repeat(25) + '1+1' + ')'.repeat(25)), null, 'excessive nesting rejected');
  assert.equal(evalMath('process.exit(1)'), null);
  assert.equal(evalMath('1 + alert(1)'), null);
});

test('cmdUtil.parseDirectJump accepts safe paths/URLs and blocks XSS or protocol-relative URLs', () => {
  const h = createCmdHarness();
  const jump = (s) => vm.runInContext(`cmdUtil.parseDirectJump(${JSON.stringify(s)}, safeUrl, inboxUtil.safeLocalUrl)`, h.sandbox);

  assert.equal(jump('/apps/lattice').badge, 'Path');
  assert.equal(jump('/grubbery/explorer').href, '/grubbery/explorer');
  assert.equal(jump('https://urbit.org/docs').badge, 'URL');
  assert.equal(jump('http://localhost:8080/v1').badge, 'URL');

  assert.equal(jump('/'), null);
  assert.equal(jump('//evil.com/x'), null);
  assert.equal(jump('/\\evil.com'), null);
  assert.equal(jump('javascript:alert(1)'), null);
  assert.equal(jump('data:text/html,<script>'), null);
  assert.equal(jump('https://evil.com" onclick="x'), null);
  assert.equal(jump('https://'), null);
});

test('Cmd+K without AI supports fuzzy apps, hidden apps, commands, calc copy, Today, Inbox, Catalog, People, and Lattice', async () => {
  const h = createCmdHarness();
  await new Promise((r) => setTimeout(r, 15));
  vm.runInContext(`
    applyHelperStatus({ ready: false, configured: false, funded: false, free: false, balance_micro: 0, balance_text: '' });
    renderTiles([
      { name: 'calendar', title: 'Calendar', info: 'Events and schedules', kind: 'app', href: '/apps/calendar', color: '#2b6cb0' },
      { name: 'lattice', title: 'Lattice', info: 'Wiki and memory', kind: 'app', href: '/apps/lattice', color: '#5b46c4' },
      { name: 'explorer', title: 'Explorer', info: 'Namespace browser', kind: 'utility', href: '/grubbery/explorer', color: '#333' },
      { name: 'secret', title: 'Secret Vault', info: 'Hidden vault', kind: 'app', hidden: true, href: '/apps/secret', color: '#222' }
    ]);
    widgetData = {
      calendar: {
        highlight: { title: 'Design Standup', subtitle: 'Room B', meta: '10:00 AM', href: '/apps/calendar' },
        items: [{ title: 'Dentist Visit', subtitle: 'Downtown', meta: '3:00 PM', href: '/apps/calendar' }]
      }
    };
    bellNotes = [
      { id: 'ask-1', ask: true, app: 'permissions', from: '/apps/shell', metadata: { title: 'Approve Vault Access', body: 'Vault requests /contacts' } },
      { id: 'note-1', app: 'chat', metadata: { title: 'Dinner plans tonight', body: 'Meet at 7pm', url: '/apps/chat/dm' } },
      { id: 'note-ack', ack: true, app: 'chat', metadata: { title: 'Already Read Message', body: 'ignore' } }
    ];
  `, h.sandbox);

  // Placeholder reflects non-AI utility when AI is off
  assert.match(h.cmdInput.placeholder, /Search apps, people, commands, or math/);

  // Focus warms contacts, stock catalog, and Lattice page-tree once
  h.cmdInput.dispatch('focus');
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(h.fetchCounts['/apps/lattice/page-tree'], 1);
  assert.equal(h.fetchCounts['/grubbery/tiles/desks/stock'], 1);
  assert.equal(h.fetchCounts['/~/scry/contacts/all.json'] || 0, 0, 'focus alone does not trigger heavy all.json directory scry');

  // 1. Inline calculator + Enter copies to clipboard and displays Copied badge
  h.cmdInput.value = '48 * 7.5';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'calc');
  assert.match(h.cmdResults.textContent, /= 360/);
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.deepEqual(h.clipboardWrites, ['360']);
  assert.match(h.cmdResults.textContent, /Copied/);

  // 2. Fuzzy app search (typo) + hidden app surfaced with Hidden tag
  h.cmdInput.value = 'Calnedar';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'tile');
  assert.equal(h.sandbox.cmdResultItems[0].tile.name, 'calendar');

  h.cmdInput.value = 'secret';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'tile');
  assert.equal(h.sandbox.cmdResultItems[0].tile.name, 'secret');
  assert.match(h.cmdResults.textContent, /Hidden/);

  // 3. Built-in commands (> prefix, theme toggle, and href dedupe against installed Explorer tile)
  h.cmdInput.value = '> dark';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'command');
  assert.equal(h.sandbox.cmdResultItems[0].id, 'theme');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.docEl.getAttribute('data-theme'), 'dark', 'Enter on theme command toggles dark mode');

  h.cmdInput.value = 'explorer';
  h.cmdInput.dispatch('input');
  const expCmds = h.sandbox.cmdResultItems.filter((x) => x.kind === 'command' && x.id === 'explorer');
  assert.equal(expCmds.length, 0, 'built-in Explorer command deduplicated when Explorer tile is already shown');

  // 4. Today calendar event search
  h.cmdInput.value = 'standup';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'today');
  assert.equal(h.sandbox.cmdResultItems[0].title, 'Design Standup');
  assert.equal(h.sandbox.cmdResultItems[0].href, '/apps/calendar');

  // 5. Unread inbox + permission ask search (acked note excluded)
  h.cmdInput.value = 'dinner';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'inbox');
  assert.equal(h.sandbox.cmdResultItems[0].href, '/apps/chat/dm');

  h.cmdInput.value = 'already read';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems.filter((x) => x.kind === 'inbox').length, 0);

  // 6. Recommended uninstalled catalog app search (already-installed Calendar excluded)
  h.cmdInput.value = 'digest';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'stock');
  assert.equal(h.sandbox.cmdResultItems[0].name, 'orrery');
  assert.match(h.cmdResults.textContent, /Install/);

  // 7. People in general search open dialer pre-filled (no accidental cold call); `call ` prefix loads all.json
  h.cmdInput.value = 'andrea';
  h.cmdInput.dispatch('input');
  const personRow = h.sandbox.cmdResultItems.find((x) => x.kind === 'person');
  assert.ok(personRow, 'saved contact appears in general Cmd+K search');
  assert.equal(personRow.directCall, false, 'unprefixed person row opens dialer instead of cold-calling');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.byId.get('dialer-backdrop').classList.contains('open'), true);
  assert.equal(h.byId.get('dialer-input').value, '~lodpel-bonhut');
  vm.runInContext('closeDialerNow(false);', h.sandbox);

  // Explicit `call ` prefix with unsaved Tlon stranger does NOT auto-dial on Enter
  h.cmdInput.value = 'call stranger';
  h.cmdInput.dispatch('input');
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(h.fetchCounts['/~/scry/contacts/all.json'], 1, 'call prefix triggers cached all.json load');
  const callStranger = h.sandbox.cmdResultItems.find((x) => x.kind === 'person' && x.contact.ship === '~stranger-ship');
  assert.ok(callStranger);
  assert.equal(callStranger.canEnterCall, false, 'unsaved stranger cannot be auto-dialed by Enter');

  // 8. Lattice wiki local page-tree search (0ms) + debounced content-search (wiki & memory)
  h.cmdInput.value = 'rust ownership';
  h.cmdInput.dispatch('input');
  const wikiRow = h.sandbox.cmdResultItems.find((x) => x.kind === 'lattice');
  assert.ok(wikiRow);
  assert.equal(wikiRow.href, '/apps/lattice/app?name=articles%2Frust-guide');
  assert.equal(wikiRow.badge, 'Wiki');

  h.cmdInput.value = 'memory grubbery';
  h.cmdInput.dispatch('input');
  await new Promise((r) => setTimeout(r, 430));
  const memRow = h.sandbox.cmdResultItems.find((x) => x.kind === 'lattice' && x.scope === 'knowledge');
  assert.ok(memRow, 'debounced Lattice content-search returns memory hits');
  assert.equal(memRow.href, '/apps/lattice/app?view=know&key=%2Fproject%2Fgrubbery%2Frelease');
  assert.equal(memRow.badge, 'Memory');

  // Direct path jump opens in new tab on Enter
  h.cmdInput.value = '/apps/calendar';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'jump');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.openedUrls[h.openedUrls.length - 1], '/apps/calendar');
});

test('Cmd+K skips Lattice fetches when Lattice is not installed', async () => {
  const h = createCmdHarness();
  vm.runInContext(`
    renderTiles([{ name: 'calendar', title: 'Calendar', info: 'Events', kind: 'app', href: '/apps/calendar' }]);
  `, h.sandbox);
  h.cmdInput.dispatch('focus');
  h.cmdInput.value = 'wiki roadmap';
  h.cmdInput.dispatch('input');
  await new Promise((r) => setTimeout(r, 430));
  assert.equal(h.fetchCounts['/apps/lattice/page-tree'] || 0, 0);
  assert.equal(Object.keys(h.fetchCounts).filter((u) => u.includes('content-search')).length, 0);
  assert.match(h.cmdResults.textContent, /Lattice is not installed/);
});
