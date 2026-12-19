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

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
  reg('get-panel');
  reg('stock-list');
  reg('stock-intro');
  reg('profile-backdrop');
  reg('set-menu');
  reg('set-window');
  reg('set-back');
  reg('set-title');
  reg('prof-copied');
  reg('prof-ship');
  reg('ask-view');
  reg('helper-body');
  ['f-title', 'f-href', 'f-info', 'f-color', 'f-color-pick', 'f-image', 'f-kind', 'edit-json', 'peer-ship', 'src-name', 'src-code'].forEach((id) => reg(id, 'input'));
  ['bell-btn', 'bell-badge', 'bell-panel', 'bell-notes', 'get-slider', 'get-title', 'get-back', 'desks-list', 'forge-list', 'peer-lists', 'peer-suggest', 'inst-screen', 'inst-foot', 'pub-sheet', 'pub-groups', 'edit-backdrop', 'edit-form', 'edit-status', 'edit-raw', 'edit-edit', 'edit-close', 'edit-save'].forEach((id) => reg(id));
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

  const clipboardObj = opts.clipboard === null
    ? undefined
    : (opts.clipboard || { writeText: (txt) => { clipboardWrites.push(txt); return Promise.resolve(); } });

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
    navigator: clipboardObj ? { clipboard: clipboardObj } : {},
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
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ '~zod': { nickname: 'Bestie' } }) });
      }
      if (url === '/grubbery/contacts/api/profiles') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ '~sampel-palnet': { nickname: 'Sammy Published' } }) });
      }
      if (url === '/~/scry/contacts/v1/book.json') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ '~lodpel-bonhut': [{ nickname: { type: 'text', value: 'Alpen' } }, { nickname: { type: 'text', value: 'Andrea' } }] })
        });
      }
      if (url === '/~/scry/pals/json.json') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ outgoing: { 'finned-palmer': { lists: ['friends'] } }, incoming: {} }) });
      }
      if (url === '/~/scry/contacts/all.json') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            '~finned-palmer': { nickname: 'Patrick' },
            '~sorwyl-dalnut': { nickname: 'Random Stranger' }
          })
        });
      }
      if (url === '/grubbery/tiles/desks/stock') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve([
            { name: 'orrery', title: 'Orrery', info: 'Daily briefing and digest', category: 'productivity', color: '#176b46', synced: false },
            { name: 'calendar', title: 'Calendar', info: 'Already installed calendar app', category: 'productivity', color: '#2b6cb0', synced: true }
          ])
        });
      }
      if (url === '/apps/lattice/page-tree') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            nodes: [
              { path: 'articles', page: false },
              { path: 'articles/rust-guide', page: true, dname: 'Rust Ownership Guide', kind: 'md', share: 'urbit' },
              { path: 'notes/grubbery-roadmap', page: true, kind: 'md', share: 'private' }
            ]
          })
        });
      }
      if (typeof url === 'string' && url.startsWith('/apps/calendar/window.json')) {
        const now = Date.now();
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve([
            { cat: 'event', l: now + 600000, r: now + 3600000, meta: { name: 'Design Standup', location: 'Room B' } },
            { cat: 'event', l: now + 7200000, r: now + 10800000, meta: { name: 'Dentist Visit', location: 'Downtown' } }
          ])
        });
      }
      if (typeof url === 'string' && url.startsWith('/apps/lattice/content-search?')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({
            ok: true,
            terms: ['grubbery'],
            rows: [
              ['knowledge', '/project/grubbery/release', '5', 'grubbery'],
              ['private', 'notes/grubbery-roadmap', '4', 'grubbery'],
              ['clearweb', 'blog/grubbery-launch', '3', 'grubbery'],
              ['urbit', 'shared/grubbery-notes', '2', 'grubbery']
            ]
          })
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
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

test('cmdUtil.evalMath handles arithmetic, precision, precedence, currency, and rejects false positives', () => {
  const h = createCmdHarness();
  const evalMath = (s) => h.sandbox.cmdUtil.evalMath(s);

  assert.equal(evalMath('2 + 3 * 4').value, 14);
  assert.equal(evalMath('(2 + 3) * 4').value, 20);
  assert.equal(evalMath('2 ^ 3 ^ 2').value, 512);
  assert.equal(evalMath('-2^2').value, -4, 'unary minus binds looser than exponentiation');
  assert.equal(evalMath('(-2)^2').value, 4);
  assert.equal(evalMath('2^-3').value, 0.125);
  assert.equal(evalMath('0.1 + 0.2').copyText, '0.3');
  assert.equal(evalMath('1234567890123 + 1').copyText, '1234567890124', 'safe integers keep full precision');
  assert.equal(evalMath('9007199254 * 1000').copyText, '9007199254000');
  assert.equal(evalMath('1,250 * 4').display, '5,000');
  assert.equal(evalMath('12 x 4').value, 48);
  assert.equal(evalMath('15 \u00f7 3').value, 5);
  assert.equal(evalMath('$48.50 * 1.07').display, '$51.90');
  assert.equal(evalMath('$48.50 * 1.07').copyText, '$51.90');
  assert.equal(evalMath('-(3 + 4) * 2').value, -14);
  assert.equal(evalMath('24 / 7').display, '3.42857142857143', 'spaced division evaluates');
  assert.equal(evalMath('9 - 5').value, 4, 'spaced subtraction evaluates');

  // Non-math, common ranges/ratios, and hostile inputs must return null
  assert.equal(evalMath('42'), null);
  assert.equal(evalMath('-5'), null);
  assert.equal(evalMath('24/7'), null, 'unspaced ratio rejected');
  assert.equal(evalMath('9-5'), null, 'unspaced range rejected');
  assert.equal(evalMath('555-1234'), null, '7-digit phone number rejected');
  assert.equal(evalMath('2024-25'), null, 'year range rejected');
  assert.equal(evalMath('0x10+1'), null, 'hex literal rejected');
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

test('Cmd+K without AI supports fuzzy apps, real commands, calc copy, Today, real Inbox, Catalog, People, and Lattice', async () => {
  const h = createCmdHarness();
  await wait(15);
  vm.runInContext(`
    applyHelperStatus({ ready: false, configured: false, funded: false, free: false, balance_micro: 0, balance_text: '' });
    renderTiles([
      { name: 'calendar', title: 'Calendar', info: 'Events and schedules', kind: 'app', href: '/apps/calendar', color: '#2b6cb0' },
      { name: 'lattice', title: 'Lattice', info: 'Wiki and memory', kind: 'app', href: '/apps/lattice', color: '#5b46c4' },
      { name: 'explorer', title: 'Explorer', info: 'Namespace browser', kind: 'utility', href: '/grubbery/explorer', color: '#333' },
      { name: 'mempool', title: 'The Mempool', info: 'Bitcoin explorer', kind: 'app', href: '/apps/mempool', color: '#111' },
      { name: 'secret', title: 'Secret Vault', info: 'Hidden vault', kind: 'app', hidden: true, href: '/apps/secret', color: '#222' }
    ]);
    widgetData = {
      calendar: {
        highlight: { title: 'Design Standup', subtitle: 'Room B', meta: '10:00 AM', href: '/apps/calendar' },
        items: [{ title: 'Dentist Visit', subtitle: 'Downtown', meta: '3:00 PM', href: '/apps/calendar' }]
      }
    };
    bellNotes = [
      { id: 'ask-1', ask: true, app: 'vault', root: '/apps/vault', summary: { items: [{ label: 'Read Contacts' }] } },
      { id: 'note-1', app: 'chat', mack: null, metadata: { title: 'Dinner plans tonight', body: 'Meet at the zebra cafe', url: '/apps/chat/dm' } },
      { id: 'note-read', app: 'chat', mack: 1700000000000, metadata: { title: 'Already Read Message', body: 'ignore' } }
    ];
  `, h.sandbox);

  assert.match(h.cmdInput.placeholder, /Search apps, people, commands, or math/);

  // Focus warms contacts, stock catalog, and Lattice page-tree once within TTL
  h.cmdInput.dispatch('focus');
  await wait(25);
  h.cmdInput.dispatch('blur');
  h.cmdInput.dispatch('focus');
  await wait(25);
  assert.equal(h.fetchCounts['/apps/lattice/page-tree'], 1);
  assert.equal(h.fetchCounts['/grubbery/tiles/desks/stock'], 1);
  assert.equal(h.fetchCounts['/~/scry/contacts/all.json'] || 0, 0, 'focus alone does not trigger heavy all.json directory scry');

  // 1. Inline calculator + Enter copies asynchronously and shows Copied badge with live region
  h.cmdInput.value = '48 * 7.5';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'calc');
  assert.match(h.cmdResults.textContent, /= 360/);
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(h.clipboardWrites, ['360']);
  assert.match(h.cmdResults.textContent, /Copied/);
  assert.ok(h.cmdResults.querySelector('.cmd-res-tag').getAttribute('aria-live') === 'polite');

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

  // 3. Built-in commands execute real shell modals (B1) and strong commands outrank weak subsequence tiles
  h.cmdInput.value = 'theme';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'command', 'exact theme command outranks weak subsequence "The Mempool"');
  assert.equal(h.sandbox.cmdResultItems[0].id, 'theme');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.docEl.getAttribute('data-theme'), 'dark');

  h.cmdInput.value = '> install';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].id, 'install');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.byId.get('get-backdrop').classList.contains('open'), true, '> install opens real Install modal');
  h.byId.get('get-backdrop').classList.remove('open');

  h.cmdInput.value = '> settings';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].id, 'settings');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.byId.get('profile-backdrop').classList.contains('open'), true, '> settings opens real Settings modal');
  h.byId.get('profile-backdrop').classList.remove('open');

  h.cmdInput.value = '> pin link';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].id, 'pin-link');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.byId.get('get-backdrop').classList.contains('open'), true, '> pin link opens Pin a link dialog');
  assert.equal(h.byId.get('get-panel').classList.contains('pin'), true);
  h.byId.get('get-backdrop').classList.remove('open');

  // Click path on button row (> drawer)
  h.cmdInput.value = '> drawer';
  h.cmdInput.dispatch('input');
  const drawerBtn = h.cmdResults.querySelectorAll('[data-cmd-idx]')[0];
  assert.equal(drawerBtn.tagName, 'button');
  drawerBtn.click();
  assert.deepEqual(h.trinityPanels, ['matrix'], 'clicking > drawer opens App Drawer via openAppDrawer()');

  h.cmdInput.value = 'explorer';
  h.cmdInput.dispatch('input');
  const expCmds = h.sandbox.cmdResultItems.filter((x) => x.kind === 'command' && x.id === 'explorer');
  assert.equal(expCmds.length, 0, 'built-in Explorer command deduplicated when Explorer tile is already shown');

  // 4. Today calendar event search
  h.cmdInput.value = 'standup';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'today');
  assert.equal(h.sandbox.cmdResultItems[0].title, 'Design Standup');

  // 5. Real Inbox data shapes (B2): body search, real subtitle, mack read filter, real permission ask
  h.cmdInput.value = 'zebra cafe';
  h.cmdInput.dispatch('input');
  const bodyHit = h.sandbox.cmdResultItems.find((x) => x.kind === 'inbox');
  assert.ok(bodyHit, 'unread inbox note body text is searchable');
  assert.equal(bodyHit.title, 'Dinner plans tonight');
  assert.equal(bodyHit.subtitle, 'Meet at the zebra cafe', 'real copy.subtitle shown');
  assert.equal(bodyHit.href, '/apps/chat/dm');

  h.cmdInput.value = 'already read';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems.filter((x) => x.kind === 'inbox').length, 0, 'note with mack timestamp is excluded');

  h.cmdInput.value = 'vault';
  h.cmdInput.dispatch('input');
  const askHit = h.sandbox.cmdResultItems.find((x) => x.kind === 'inbox');
  assert.ok(askHit, 'permission ask resolves app name and matches query');
  assert.equal(askHit.badge, 'Permission');
  assert.match(askHit.title, /vault wants permissions/i);
  assert.equal(askHit.subtitle, 'Read Contacts');

  // 6. Recommended catalog: uninstalled Orrery opens Install modal; synced Calendar excluded even for "calendar"
  h.cmdInput.value = 'calendar';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems.filter((x) => x.kind === 'stock').length, 0, 'synced stock item excluded');

  h.cmdInput.value = 'digest';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'stock');
  assert.equal(h.sandbox.cmdResultItems[0].name, 'orrery');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.byId.get('get-backdrop').classList.contains('open'), true, 'stock row opens real Install modal');
  h.byId.get('get-backdrop').classList.remove('open');

  // 7. People & Stranger guard end-to-end (I1)
  h.cmdInput.value = 'andrea';
  h.cmdInput.dispatch('input');
  const personRow = h.sandbox.cmdResultItems.find((x) => x.kind === 'person');
  assert.ok(personRow);
  assert.equal(personRow.directCall, false);
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.byId.get('dialer-backdrop').classList.contains('open'), true);
  assert.equal(h.byId.get('dialer-input').value, '~lodpel-bonhut');
  vm.runInContext('closeDialerNow(false);', h.sandbox);

  // Valid-@p unsaved stranger: palette Enter seeds query ('random'), NOT '~sorwyl-dalnut', so follow-up dialer Enter cannot cold-call
  vm.runInContext('var __calledShips = []; startQuickCall = function(s){ __calledShips.push(s); };', h.sandbox);
  h.cmdInput.value = 'call random';
  h.cmdInput.dispatch('input');
  await wait(25);
  assert.equal(h.fetchCounts['/~/scry/contacts/all.json'], 1, 'call prefix triggers cached all.json load');
  const callStranger = h.sandbox.cmdResultItems.find((x) => x.kind === 'person' && x.contact.ship === '~sorwyl-dalnut');
  assert.ok(callStranger);
  assert.equal(callStranger.canEnterCall, false);
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.byId.get('dialer-backdrop').classList.contains('open'), true);
  assert.equal(h.byId.get('dialer-input').value, 'random', 'stranger Enter seeds query, never literal @p');
  h.byId.get('dialer-input').dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.deepEqual(Array.from(vm.runInContext('__calledShips.slice()', h.sandbox)), [], 'follow-up Enter inside dialer must NOT auto-dial unsaved stranger');
  vm.runInContext('closeDialerNow(false);', h.sandbox);

  // Active call guard: Cmd+K person execution never hangs up an in-progress call
  vm.runInContext('callState.active = true;', h.sandbox);
  h.cmdInput.value = 'call andrea';
  h.cmdInput.dispatch('input');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.deepEqual(Array.from(vm.runInContext('__calledShips.slice()', h.sandbox)), [], 'active call is not interrupted');
  vm.runInContext('callState.active = false; closeDialerNow(false);', h.sandbox);

  // 8. Lattice wiki local page-tree (share badges) + debounced content-search (real scopes: private, clearweb, urbit, knowledge)
  h.cmdInput.value = 'rust ownership';
  h.cmdInput.dispatch('input');
  const wikiShared = h.sandbox.cmdResultItems.find((x) => x.kind === 'lattice');
  assert.equal(wikiShared.href, '/apps/lattice/app?name=articles%2Frust-guide');
  assert.equal(wikiShared.badge, 'Wiki');

  h.cmdInput.value = 'roadmap';
  h.cmdInput.dispatch('input');
  const wikiPrivate = h.sandbox.cmdResultItems.find((x) => x.kind === 'lattice');
  assert.equal(wikiPrivate.badge, 'Private Wiki');
  assert.match(wikiPrivate.subtitle, /^Private \u00b7 /);

  h.cmdInput.value = 'wiki grubbery';
  h.cmdInput.dispatch('input');
  await wait(500);
  const wikiKeys = h.sandbox.cmdResultItems.filter((x) => x.kind === 'lattice').map((x) => x.key);
  assert.ok(wikiKeys.includes('notes/grubbery-roadmap'), 'private scope preserved in content-search');
  assert.ok(wikiKeys.includes('blog/grubbery-launch'), 'clearweb scope preserved in content-search');
  assert.ok(wikiKeys.includes('shared/grubbery-notes'), 'urbit scope preserved in content-search');

  h.cmdInput.value = 'memory grubbery';
  h.cmdInput.dispatch('input');
  await wait(500);
  const memRow = h.sandbox.cmdResultItems.find((x) => x.kind === 'lattice' && x.scope === 'knowledge');
  assert.ok(memRow);
  assert.equal(memRow.href, '/apps/lattice/app?view=know&key=%2Fproject%2Fgrubbery%2Frelease');
  assert.equal(memRow.badge, 'Private Memory');

  // Direct path jump opens in new tab on Enter
  h.cmdInput.value = '/apps/calendar';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'jump');
  h.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  assert.equal(h.openedUrls[h.openedUrls.length - 1], '/apps/calendar');
});

test('Cmd+K handles missing/rejected clipboard honestly without false Copied badge', async () => {
  // Missing clipboard (plain HTTP LAN ship)
  const h1 = createCmdHarness({ clipboard: null });
  h1.cmdInput.value = '10 + 5';
  h1.cmdInput.dispatch('input');
  h1.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  await wait(10);
  assert.doesNotMatch(h1.cmdResults.textContent, /Copied/);

  // Rejected clipboard write
  const h2 = createCmdHarness({ clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
  h2.cmdInput.value = '10 + 5';
  h2.cmdInput.dispatch('input');
  h2.cmdInput.dispatch('keydown', { key: 'Enter', preventDefault() {} });
  await wait(10);
  assert.doesNotMatch(h2.cmdResults.textContent, /Copied/);
});

test('Cmd+K retries after transient 500s, caches 404 all.json, avoids ~ refetch spam, and aborts stale Lattice queries', async () => {
  let failTransient = true;
  let releaseAll;
  const allGate = new Promise((r) => { releaseAll = r; });
  let slowResolve;
  const slowContentPromise = new Promise((r) => { slowResolve = r; });

  const h = createCmdHarness({
    onFetch: (url) => {
      if (failTransient && (url === '/grubbery/tiles/desks/stock' || url === '/apps/lattice/page-tree' || url.startsWith('/grubbery/contacts/api') || url.startsWith('/~/scry/contacts/v1') || url.startsWith('/~/scry/pals'))) {
        return Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) });
      }
      if (failTransient && url.startsWith('/apps/lattice/content-search?q=grubbery')) {
        return Promise.resolve({ ok: false, status: 502, json: () => Promise.resolve(null) });
      }
      if (url === '/apps/lattice/content-search?q=slowquery') {
        return slowContentPromise;
      }
      if (url === '/apps/lattice/content-search?q=fastquery') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ ok: true, rows: [['private', 'notes/fast-hit', '4', 'fastquery']] })
        });
      }
      if (url === '/~/scry/contacts/all.json') {
        return allGate;
      }
      return null;
    }
  });

  vm.runInContext(`
    renderTiles([{ name: 'lattice', title: 'Lattice', kind: 'app', href: '/apps/lattice' }]);
  `, h.sandbox);

  // I2: Transient 500 on first focus is NOT cached; second focus recovers
  h.cmdInput.dispatch('focus');
  await wait(25);
  failTransient = false;
  h.cmdInput.dispatch('blur');
  h.cmdInput.dispatch('focus');
  await wait(25);
  assert.equal(h.fetchCounts['/grubbery/tiles/desks/stock'], 2);
  assert.equal(h.fetchCounts['/apps/lattice/page-tree'], 2);
  h.cmdInput.value = 'digest';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems.filter((x) => x.kind === 'stock').length, 1);

  // I2: Transient 502 on content-search is NOT cached
  failTransient = true;
  h.cmdInput.value = 'memory grubbery';
  h.cmdInput.dispatch('input');
  await wait(500);
  failTransient = false;
  h.cmdInput.value = '';
  h.cmdInput.dispatch('input');
  h.cmdInput.value = 'memory grubbery';
  h.cmdInput.dispatch('input');
  await wait(500);
  assert.equal(h.fetchCounts['/apps/lattice/content-search?q=grubbery'], 2);
  assert.ok(h.sandbox.cmdResultItems.some((x) => x.kind === 'lattice' && x.scope === 'knowledge'));

  // AbortController aborts in-flight content-search and ignores out-of-order stale response
  h.cmdInput.value = 'wiki slowquery';
  h.cmdInput.dispatch('input');
  await wait(500); // fires slowquery
  h.cmdInput.value = 'wiki fastquery';
  h.cmdInput.dispatch('input'); // aborts slowquery immediately
  assert.ok(h.abortedSignals.length >= 1, 'prior in-flight content-search aborted via AbortController');
  await wait(500); // fires fastquery
  assert.ok(h.sandbox.cmdResultItems.some((x) => x.key === 'notes/fast-hit'));
  // Now resolve the stale slowquery response after fastquery already rendered
  slowResolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, rows: [['private', 'notes/stale-hit', '9', 'slowquery']] }) });
  await wait(20);
  assert.ok(!h.sandbox.cmdResultItems.some((x) => x.key === 'notes/stale-hit'), 'stale out-of-order response must not overwrite current results');

  // I3: Typing ~ in general mode NEVER fetches all.json
  for (const s of ['~s', '~sa', '~sam', '~samp', '~sampe']) {
    h.cmdInput.value = s;
    h.cmdInput.dispatch('input');
  }
  assert.equal(h.fetchCounts['/~/scry/contacts/all.json'] || 0, 0, '~ in general mode does not fetch all.json');

  // I3: Pending all.json across multiple `call ` keystrokes attaches only ONE merge listener, and 404 caches {}
  vm.runInContext('var __merges = 0; var __origMerge = dialerUtil.mergeContacts; dialerUtil.mergeContacts = function(s){ __merges++; return __origMerge(s); };', h.sandbox);
  for (const s of ['call a', 'call an', 'call and', 'call andr', 'call andre']) {
    h.cmdInput.value = s;
    h.cmdInput.dispatch('input');
  }
  const mergesBefore = vm.runInContext('__merges', h.sandbox);
  releaseAll({ ok: false, status: 404, json: () => Promise.resolve({}) });
  await wait(20);
  assert.equal(vm.runInContext('__merges', h.sandbox) - mergesBefore, 0, '404 all.json does not spam merges');
  assert.equal(h.fetchCounts['/~/scry/contacts/all.json'], 1);
  // Subsequent `call ` query does not refetch after 404
  h.cmdInput.value = 'call bob';
  h.cmdInput.dispatch('input');
  await wait(20);
  assert.equal(h.fetchCounts['/~/scry/contacts/all.json'], 1, '404 all.json cached as empty without refetching');
});

test('Cmd+K preserves ordinary tiles under keyword prefixes and keeps Ask AI / Shift+Enter when AI is on', async () => {
  const asked = [];
  const h = createCmdHarness({
    onFetch: (url, init) => {
      if (url === '/apps/grubbery/helper/stream' || url === '/apps/grubbery/helper/ask') {
        asked.push(JSON.parse(init.body));
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: () => Promise.resolve({ answer: 'ok' }) });
      }
      return null;
    }
  });
  vm.runInContext(`
    applyHelperStatus({ ready: true, configured: true, funded: true, free: false, balance_micro: 5000000, balance_text: '$5.00', mode: 'proxy' });
    renderTiles([
      { name: 'notes-app', title: 'Notes App', info: 'Scratch pad', kind: 'app', href: '/apps/notes-app' },
      { name: 'local-notes', title: 'Local Notes', info: 'Quick local notes', kind: 'app', href: '/apps/local-notes' },
      { name: 'call-log', title: 'Call Log', info: 'Recent calls', kind: 'app', href: '/apps/call-log' },
      { name: 'mem-stats', title: 'Mem Stats', info: 'Memory usage', kind: 'app', href: '/apps/mem-stats' }
    ]);
  `, h.sandbox);

  // I4: keyword-prefixed ordinary app searches still surface matching tiles AND Ask AI row
  for (const [q, tileName] of [['notes app', 'notes-app'], ['notes local', 'local-notes'], ['call log', 'call-log'], ['mem stats', 'mem-stats']]) {
    h.cmdInput.value = q;
    h.cmdInput.dispatch('input');
    assert.ok(h.sandbox.cmdResultItems.some((x) => x.kind === 'tile' && x.tile.name === tileName), `${q} still finds ${tileName}`);
    assert.ok(h.sandbox.cmdResultItems.some((x) => x.kind === 'helper'), `${q} keeps Ask AI row`);
  }

  // I4: natural AI prompts starting with prefix words keep Ask row
  for (const q of ['memory usage of my ship', 'call my mom please', '> what is grubbery', '24/7', '9-5']) {
    h.cmdInput.value = q;
    h.cmdInput.dispatch('input');
    assert.ok(h.sandbox.cmdResultItems.some((x) => x.kind === 'helper'), `${q} keeps Ask AI row`);
  }

  // Shift+Enter forces Ask AI even when a tile is top match
  h.cmdInput.value = 'notes app';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'tile');
  h.cmdInput.dispatch('keydown', { key: 'Enter', shiftKey: true, preventDefault() {} });
  assert.equal(asked.length, 1, 'Shift+Enter bypasses top tile and asks AI');
  assert.match(JSON.stringify(asked[0]), /notes app/);
});

test('Cmd+K skips Lattice fetches when Lattice is not installed', async () => {
  const h = createCmdHarness();
  vm.runInContext(`
    renderTiles([
      { name: 'calendar', title: 'Calendar', info: 'Events', kind: 'app', href: '/apps/calendar' },
      { name: 'local-notes', title: 'Local Notes', info: 'Scratch pad', kind: 'app', href: '/apps/notes' }
    ]);
  `, h.sandbox);
  h.cmdInput.dispatch('focus');
  h.cmdInput.value = 'wiki roadmap';
  h.cmdInput.dispatch('input');
  await wait(500);
  assert.equal(h.fetchCounts['/apps/lattice/page-tree'] || 0, 0);
  assert.equal(Object.keys(h.fetchCounts).filter((u) => u.includes('content-search')).length, 0);
  assert.match(h.cmdResults.textContent, /Lattice is not installed/);

  // Even without Lattice installed, "notes local" still matches the installed Local Notes tile
  h.cmdInput.value = 'notes local';
  h.cmdInput.dispatch('input');
  assert.equal(h.sandbox.cmdResultItems[0].kind, 'tile');
  assert.equal(h.sandbox.cmdResultItems[0].tile.name, 'local-notes');
});
