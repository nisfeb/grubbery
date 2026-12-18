// inbox: prioritized human-facing notifications page (/grubbery/inbox).
// Unread DMs and chat messages surface at the top, above app, system,
// and permission notifications.

var API = '/grubbery/api';
var BALL = 'apps/shell/notifications';
var notes = [];
var tiles = [];
var fetchSeq = 0;
var refreshTimer = null;

var SVGS = {
  dm: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>',
  permission: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>',
  system: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>',
  calendar: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>',
  mail: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>',
  app: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>'
};

var DM_TOKENS = {
  chat: 1, dm: 1, dms: 1, talk: 1, talon: 1, urchat: 1,
  messages: 1, messaging: 1, tlon: 1, groups: 1, rumors: 1,
  'groundwire-chat': 1, 'gw-chat': 1, 'direct-message': 1, 'direct-messages': 1
};
var SYS_APPS = {
  system: 1, shell: 1, grubbery: 1, update: 1, updates: 1,
  silo: 1, mcp: 1, tools: 1, explorer: 1, desk: 1, desks: 1
};

function cleanDupSlug(s) {
  return String(s || '').trim().replace(/^([a-z0-9._-]+)\/\1(?=$|[\s:·\-])/i, '$1');
}

function isDmSlug(s) {
  var low = String(s || '').trim().toLowerCase().replace(/\.desk$/, '');
  if (!low) return false;
  if (Object.prototype.hasOwnProperty.call(DM_TOKENS, low)) return true;
  var parts = low.replace(/\.desk\b/g, '').replace(/\.json\b/g, '').split(/[\/_\s]+/).filter(Boolean);
  for (var i = 0; i < parts.length; i++) {
    if (Object.prototype.hasOwnProperty.call(DM_TOKENS, parts[i])) return true;
  }
  return false;
}

function fromAppSlug(fromPath) {
  var p = String(fromPath || '');
  var m = p.match(/^\/apps\/shell\/desks\/([^\/]+)\/desk\/data\/([^\/]+)/);
  if (m) return m[2].replace(/\.[^.]+$/, '') || m[1].replace(/\.desk$/, '');
  var m2 = p.match(/^\/apps\/([^\/]+)/);
  if (m2 && m2[1] !== 'shell') return m2[1];
  return '';
}

function classify(n) {
  if (!n || typeof n !== 'object') return 'app';
  var md = (n.metadata && typeof n.metadata === 'object') ? n.metadata : {};
  var appLow = String(n.app || '').trim().toLowerCase();
  var cat = String(md.category || md.kind || md.type || '').trim().toLowerCase();
  var prio = String(md.priority || '').trim().toLowerCase();
  var urlLow = String(md.url || '').trim().toLowerCase();
  var titleLow = String(md.title || '').trim().toLowerCase();

  if (appLow === 'permissions' || appLow === 'permits' || appLow === 'weir') return 'permission';
  if (cat === 'permission' || cat === 'permissions' || cat === 'permit') return 'permission';
  if (/\bwants?\s+permissions?\b/.test(titleLow)) return 'permission';
  if (urlLow.indexOf('/apps/grubbery/permits') === 0) return 'permission';

  if (cat === 'system' || cat === 'sys' || cat === 'update' || cat === 'updates') return 'system';
  if (Object.prototype.hasOwnProperty.call(SYS_APPS, appLow)) return 'system';

  if (md.dm === true || md.dm === 'true' || prio === 'dm') return 'dm';
  if (/^(dm|dms|direct|direct[-_ ]?message|chat|message|msg|mention|reply|call)$/.test(cat)) return 'dm';
  if (isDmSlug(appLow)) return 'dm';
  var fSlug = fromAppSlug(n.from);
  if (fSlug && isDmSlug(fSlug)) return 'dm';
  if (/^\/(?:apps|grubbery)\/(?:chat|talk|talon|urchat|dm|dms|messages|groundwire-chat|gw-chat)(?:\/|$|\?|#)/.test(urlLow)) return 'dm';
  if (/(?:^|\/)(?:dm|dms|direct)(?:\/|$|\?|#)/.test(urlLow)) return 'dm';
  if (/^(?:dm|direct message)\b/.test(titleLow) || /\bsent you a (?:dm|message)\b/.test(titleLow)) return 'dm';

  return 'app';
}

function priorityRank(n) {
  var k = classify(n);
  if (k === 'dm') return 0;
  if (k === 'app') return 1;
  if (k === 'system') return 2;
  return 3;
}

function compareNotes(a, b) {
  var ra = a.mack != null ? 1 : 0;
  var rb = b.mack != null ? 1 : 0;
  if (ra !== rb) return ra - rb;
  var pa = priorityRank(a);
  var pb = priorityRank(b);
  if (pa !== pb) return pa - pb;
  return (b.created_ms || 0) - (a.created_ms || 0);
}

function tileMatchesSlug(t, slug) {
  if (!t || !slug) return false;
  var want = cleanDupSlug(slug).toLowerCase();
  if (!want) return false;
  var leaf = want.indexOf('/') >= 0 ? want.slice(want.lastIndexOf('/') + 1) : want;
  var cands = [];
  if (t.name) {
    var nm = String(t.name).toLowerCase().replace(/\.json$/, '');
    cands.push(nm);
    if (nm.indexOf('/') >= 0) {
      cands.push(nm.slice(nm.lastIndexOf('/') + 1));
      cands.push(nm.slice(0, nm.indexOf('/')));
    }
  }
  if (t.title) cands.push(String(t.title).trim().toLowerCase());
  if (t.root) {
    var r = String(t.root).toLowerCase();
    var rm = r.match(/^\/apps\/shell\/desks\/([^\/]+)\/desk\/data\/([^\/]+)/);
    if (rm) {
      cands.push(rm[2], rm[1].replace(/\.desk$/, ''), rm[1].replace(/\.desk$/, '') + '/' + rm[2]);
    } else {
      cands.push(r.slice(r.lastIndexOf('/') + 1));
    }
  }
  if (t.href) {
    var hl = String(t.href).toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');
    var seg = hl.slice(hl.lastIndexOf('/') + 1);
    if (seg && seg !== 'grubbery') cands.push(seg);
  }
  return cands.indexOf(want) >= 0 || cands.indexOf(leaf) >= 0;
}

function resolveApp(n, kind) {
  var md = (n && n.metadata) || {};
  var tile = null;
  if (kind === 'permission') {
    var p = typeof md.app_path === 'string' ? md.app_path : '';
    var slug = typeof md.target === 'string' ? cleanDupSlug(md.target) : '';
    if (!slug && typeof md.title === 'string') {
      var m = md.title.match(/^\s*([^\s]+)\s+wants?\s+permissions?\b/i);
      if (m) slug = cleanDupSlug(m[1]);
    }
    if (p) tile = tiles.find(function(t) { return t && t.root === p; }) || null;
    if (!tile && slug) tile = tiles.find(function(t) { return tileMatchesSlug(t, slug); }) || null;
  } else {
    var fromStr = String(n.from || '');
    if (fromStr) {
      var bestLen = 0;
      tiles.forEach(function(t) {
        if (t && t.root && (fromStr === t.root || fromStr.indexOf(t.root + '/') === 0) && t.root.length > bestLen) {
          tile = t;
          bestLen = t.root.length;
        }
      });
    }
    if (!tile && md.url) {
      var uStr = String(md.url).replace(/[?#].*$/, '').replace(/\/+$/, '');
      if (uStr && uStr !== '/' && uStr !== '/apps/grubbery') {
        var bestH = 0;
        tiles.forEach(function(t) {
          if (!t || !t.href) return;
          var th = String(t.href).replace(/[?#].*$/, '').replace(/\/+$/, '');
          if (th && th !== '/' && th !== '/apps/grubbery' && (uStr === th || uStr.indexOf(th + '/') === 0) && th.length > bestH) {
            tile = t;
            bestH = th.length;
          }
        });
      }
    }
    if (!tile && n.app) {
      tile = tiles.find(function(t) { return tileMatchesSlug(t, n.app); }) || null;
    }
  }
  var img = (typeof md.icon === 'string' && safeUrl(md.icon))
    ? md.icon
    : ((tile && typeof tile.image === 'string' && safeUrl(tile.image)) ? tile.image : '');
  var name = (tile && (tile.title || tile.name)) || cleanDupSlug(n.app || '') || 'Notification';
  var low = name.toLowerCase();
  var svgKind = kind;
  if (kind === 'app') {
    if (low.indexOf('calendar') >= 0) svgKind = 'calendar';
    else if (low.indexOf('mail') >= 0) svgKind = 'mail';
  }
  return { name: name, image: img, color: (tile && tile.color) || '', svgKind: svgKind, initial: (name.charAt(0) || '?').toUpperCase() };
}

function createIconEl(appInfo, kind) {
  var el = document.createElement('span');
  el.className = 'note-icon kind-' + kind;
  el.setAttribute('aria-hidden', 'true');
  var fallback = SVGS[appInfo.svgKind] || SVGS[kind] || SVGS.app;
  if (appInfo.image) {
    el.classList.add('has-img');
    if (appInfo.color) el.style.backgroundColor = appInfo.color;
    var im = document.createElement('img');
    im.src = appInfo.image;
    im.alt = '';
    im.onerror = function() {
      el.classList.remove('has-img');
      el.style.backgroundColor = '';
      el.innerHTML = fallback;
    };
    el.appendChild(im);
    return el;
  }
  el.innerHTML = fallback;
  return el;
}

function fetchInbox() {
  var seq = ++fetchSeq;
  var ld = document.getElementById('loader');
  if (ld) ld.classList.add('on');
  return fetch('/grubbery/ball/' + BALL + '/inbox.inbox?blot=/json')
    .then(function(r) { return r.json(); })
    .then(function(ns) {
      if (seq !== fetchSeq) return;
      notes = Array.isArray(ns) ? ns : [];
      render();
    })
    .catch(function() {})
    .finally(function() { if (ld) ld.classList.remove('on'); });
}

function fetchTiles() {
  return fetch('/grubbery/tiles/tiles.json')
    .then(function(r) { return r.ok ? r.json() : []; })
    .then(function(ts) {
      tiles = Array.isArray(ts) ? ts : [];
      if (notes.length) render();
    })
    .catch(function() { tiles = []; });
}

function scheduleRefresh() {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(function() {
    refreshTimer = null;
    fetchInbox();
  }, 350);
}

function poke(body, cb) {
  fetch(API + '/poke/' + BALL + '/main.sig?blot=/json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).then(function(r) { if (cb) cb(!!(r && r.ok !== false)); }).catch(function() { if (cb) cb(false); });
}

function ago(ms) {
  if (!ms || typeof ms !== 'number') return '';
  var s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  return Math.floor(s / 86400) + 'd';
}

function formatCopy(n, kind, appInfo) {
  var md = (n && n.metadata) || {};
  var rawTitle = cleanDupSlug(String(md.title || '').trim());
  var rawBody = String(md.body || '').trim();
  if (kind === 'permission') {
    if (!rawBody || /^a new access request\b/i.test(rawBody)) rawBody = 'Review access';
    return { title: rawTitle || (appInfo.name + ' wants permissions'), body: rawBody, badge: 'Permission' };
  }
  if (kind === 'dm') {
    var sender = String(md.sender || md.author || '').trim();
    var title = rawTitle || sender || appInfo.name || 'Message';
    var body = rawBody;
    if (sender && title.toLowerCase().indexOf(sender.toLowerCase()) < 0) {
      body = body ? (sender + ': ' + body) : sender;
    }
    return { title: title, body: body, badge: 'DM' };
  }
  return {
    title: rawTitle || appInfo.name || 'Notification',
    body: rawBody,
    badge: kind === 'system' ? 'System' : ''
  };
}

function render() {
  var el = document.getElementById('notes');
  if (!el) return;
  el.innerHTML = '';
  var sorted = notes.slice().sort(compareNotes);

  var ackAllBtn = document.getElementById('ack-all');
  if (ackAllBtn) ackAllBtn.style.display = sorted.some(function(n) { return n.mack == null; }) ? '' : 'none';
  var clearReadBtn = document.getElementById('clear-read');
  if (clearReadBtn) clearReadBtn.style.display = sorted.some(function(n) { return n.mack != null; }) ? '' : 'none';
  var clearAllBtn = document.getElementById('clear-all');
  if (clearAllBtn) clearAllBtn.style.display = sorted.length ? '' : 'none';

  if (!sorted.length) {
    var empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No notifications';
    el.appendChild(empty);
    return;
  }

  sorted.forEach(function(n) {
    var md = n.metadata || {};
    var acked = n.mack != null;
    var kind = classify(n);
    var appInfo = resolveApp(n, kind);
    var copy = formatCopy(n, kind, appInfo);

    var card = document.createElement('div');
    card.className = 'note kind-' + kind + (acked ? ' acked' : '');
    card.dataset.noteId = String(n.id || '');
    card.dataset.kind = kind;

    var mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'note-main-btn';
    mainBtn.onclick = function() {
      if (!acked) ack(n.id);
      if (md.url && safeUrl(md.url)) window.open(md.url, '_blank', 'noopener');
    };
    mainBtn.appendChild(createIconEl(appInfo, kind));

    var main = document.createElement('div');
    main.className = 'note-main';

    var top = document.createElement('div');
    top.className = 'note-top';
    var appEl = document.createElement('span');
    appEl.className = 'note-app' + (kind === 'dm' ? ' is-dm' : '');
    appEl.textContent = appInfo.name;
    top.appendChild(appEl);
    if (copy.badge) {
      var badge = document.createElement('span');
      badge.className = 'note-badge is-' + kind;
      badge.textContent = copy.badge;
      top.appendChild(badge);
    }
    var timeStr = ago(n.created_ms);
    if (timeStr) {
      var tm = document.createElement('span');
      tm.className = 'note-time';
      tm.textContent = timeStr;
      top.appendChild(tm);
    }
    main.appendChild(top);

    var ttl = document.createElement('div');
    ttl.className = 'note-title';
    ttl.textContent = copy.title;
    main.appendChild(ttl);

    if (copy.body) {
      var bod = document.createElement('div');
      bod.className = 'note-body';
      bod.textContent = copy.body;
      main.appendChild(bod);
    }
    mainBtn.appendChild(main);
    card.appendChild(mainBtn);

    var acts = document.createElement('div');
    acts.className = 'note-actions';
    if (!acked) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hdr-btn act-read';
      b.textContent = 'Mark as read';
      b.onclick = function(e) { e.stopPropagation(); ack(n.id); };
      acts.appendChild(b);
    }
    var t = document.createElement('button');
    t.type = 'button';
    t.className = 'hdr-btn act-clear';
    t.textContent = 'Clear';
    t.onclick = function(e) { e.stopPropagation(); clearNote(n.id); };
    acts.appendChild(t);
    card.appendChild(acts);

    el.appendChild(card);
  });
}

function ack(id) {
  var item = notes.find(function(n) { return n.id === id; });
  var prev = item ? item.mack : null;
  if (item && item.mack == null) {
    item.mack = Date.now();
    render();
  }
  poke({ action: 'ack', id: id }, function(ok) {
    if (!ok && item) { item.mack = prev; render(); }
    else scheduleRefresh();
  });
}

function clearNote(id) {
  var idx = notes.findIndex(function(n) { return n.id === id; });
  var removed = idx >= 0 ? notes.splice(idx, 1)[0] : null;
  if (removed) render();
  poke({ action: 'clear', id: id }, function(ok) {
    if (!ok && removed) { notes.splice(Math.min(idx, notes.length), 0, removed); render(); }
    else scheduleRefresh();
  });
}

var ackAllEl = document.getElementById('ack-all');
if (ackAllEl) {
  ackAllEl.onclick = function() {
    var un = notes.filter(function(n) { return n.mack == null; });
    var left = un.length;
    if (!left) return;
    var now = Date.now();
    un.forEach(function(n) { n.mack = now; });
    render();
    var anyFailed = false;
    un.forEach(function(n) {
      poke({ action: 'ack', id: n.id }, function(ok) {
        if (!ok) anyFailed = true;
        if (--left <= 0) {
          if (anyFailed) fetchInbox();
          else scheduleRefresh();
        }
      });
    });
  };
}

var clearReadEl = document.getElementById('clear-read');
if (clearReadEl) {
  clearReadEl.onclick = function() {
    var read = notes.filter(function(n) { return n.mack != null; });
    if (!read.length) return;
    var rm = {};
    read.forEach(function(n) { rm[n.id] = true; });
    notes = notes.filter(function(n) { return !rm[n.id]; });
    render();
    var i = 0;
    var anyFailed = false;
    function next(ok) {
      if (ok === false) anyFailed = true;
      if (i >= read.length) {
        if (anyFailed) fetchInbox();
        else scheduleRefresh();
        return;
      }
      poke({ action: 'clear', id: read[i++].id }, next);
    }
    next();
  };
}

var clearAllEl = document.getElementById('clear-all');
if (clearAllEl) {
  clearAllEl.onclick = function() {
    var all = notes.slice();
    if (!all.length) return;
    notes = [];
    render();
    var i = 0;
    var anyFailed = false;
    function next(ok) {
      if (ok === false) anyFailed = true;
      if (i >= all.length) {
        if (anyFailed) fetchInbox();
        else scheduleRefresh();
        return;
      }
      poke({ action: 'clear', id: all[i++].id }, next);
    }
    next();
  };
}

fetchTiles();
fetchInbox();

// a notification url comes from apps and other ships: http(s), mailto or relative only
function safeUrl(u) {
  var s = String(u || '').replace(/[\u0000-\u0020]/g, '');
  if (/^[\\]/.test(s) || /^\/\//.test(s)) return false;
  return !/^[a-z][a-z0-9+.\-]*:/i.test(s) || /^(https?|mailto):/i.test(s);
}

(function () {
  var btn = document.getElementById('enable-push');
  if (!btn) return;
  var push = window.grubberyPush;
  if (!push || !push.supported() || Notification.permission === 'granted') return;
  btn.hidden = false;
  btn.onclick = async function () {
    btn.disabled = true;
    var res = await push.enable();
    if (res === 'granted') { btn.hidden = true; return; }
    btn.disabled = false;
    btn.textContent = res === 'denied' ? 'Blocked in browser' : 'Could not enable';
  };
})();
