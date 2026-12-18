// inbox: prioritized human-facing notifications page (/grubbery/inbox).
// Unread DMs and chat messages surface at the top, above app, system,
// and permission notifications.

var API = '/grubbery/api';
var BALL = 'apps/shell/notifications';
var IU = window.grubberyInboxUtil;
var notes = [];
var tiles = [];
var fetchSeq = 0;
var refreshTimer = null;
var pendingAcks = {};
var pendingClears = {};
var PENDING_TTL_MS = 8000;

function prunePending() {
  var now = Date.now();
  Object.keys(pendingAcks).forEach(function (id) {
    if (now - pendingAcks[id] > PENDING_TTL_MS) delete pendingAcks[id];
  });
  Object.keys(pendingClears).forEach(function (id) {
    if (now - pendingClears[id] > PENDING_TTL_MS) delete pendingClears[id];
  });
}

function applyPending(list) {
  prunePending();
  return list.filter(function (n) {
    return n && !pendingClears[n.id];
  }).map(function (n) {
    if (pendingAcks[n.id] && n.mack == null) {
      return Object.assign({}, n, { mack: pendingAcks[n.id] });
    }
    return n;
  });
}

function fetchInbox() {
  var seq = ++fetchSeq;
  var ld = document.getElementById('loader');
  if (ld) ld.classList.add('on');
  return fetch('/grubbery/ball/' + BALL + '/inbox.inbox?blot=/json')
    .then(function (r) {
      if (!r || r.ok === false) throw new Error('fetch failed');
      return r.json();
    })
    .then(function (ns) {
      if (seq !== fetchSeq) return;
      if (!Array.isArray(ns)) return;
      notes = applyPending(ns);
      render();
    })
    .catch(function () {})
    .finally(function () { if (ld) ld.classList.remove('on'); });
}

function fetchTiles() {
  return fetch('/grubbery/tiles/tiles.json')
    .then(function (r) { return (r && r.ok !== false) ? r.json() : []; })
    .then(function (ts) {
      tiles = Array.isArray(ts) ? ts : [];
      if (notes.length) render();
    })
    .catch(function () { tiles = []; });
}

function scheduleRefresh() {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(function () {
    refreshTimer = null;
    fetchInbox();
  }, 350);
}

function poke(body, cb) {
  return fetch(API + '/poke/' + BALL + '/main.sig?blot=/json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
    .then(function (r) { return !!(r && r.ok !== false); }, function () { return false; })
    .then(function (ok) {
      if (!cb) return ok;
      try { cb(ok); } catch (e) {}
      return ok;
    });
}

function render(focusHint) {
  var el = document.getElementById('notes');
  if (!el) return;
  el.innerHTML = '';
  var sorted = notes.slice().sort(IU.compareNotes);

  var ackAllBtn = document.getElementById('ack-all');
  if (ackAllBtn) ackAllBtn.style.display = sorted.some(function (n) { return n.mack == null; }) ? '' : 'none';
  var clearReadBtn = document.getElementById('clear-read');
  if (clearReadBtn) clearReadBtn.style.display = sorted.some(function (n) { return n.mack != null; }) ? '' : 'none';
  var clearAllBtn = document.getElementById('clear-all');
  if (clearAllBtn) clearAllBtn.style.display = sorted.length ? '' : 'none';

  if (!sorted.length) {
    var empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No notifications';
    el.appendChild(empty);
    return;
  }

  sorted.forEach(function (n) {
    var md = n.metadata || {};
    var acked = n.mack != null;
    var kind = IU.classify(n);
    var appInfo = IU.resolveApp(n, tiles);
    var copy = IU.formatCopy(n, kind, appInfo);

    var card = document.createElement('div');
    card.className = 'note kind-' + kind + (acked ? ' acked' : '');
    card.dataset.noteId = String(n.id || '');
    card.dataset.kind = kind;

    var mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'note-main-btn';
    mainBtn.onclick = function () {
      if (!acked) ack(n.id);
      if (md.url && IU.safeUrl(md.url)) window.open(md.url, '_blank', 'noopener');
    };
    mainBtn.appendChild(IU.createIconEl(document, appInfo, kind, null, 'note-icon'));

    var main = document.createElement('span');
    main.className = 'note-main';

    var top = document.createElement('span');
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
    if (copy.time) {
      var tm = document.createElement('span');
      tm.className = 'note-time';
      tm.textContent = copy.time;
      top.appendChild(tm);
    }
    main.appendChild(top);

    var ttl = document.createElement('span');
    ttl.className = 'note-title';
    ttl.textContent = copy.title;
    main.appendChild(ttl);

    if (copy.subtitle) {
      var bod = document.createElement('span');
      bod.className = 'note-body';
      bod.textContent = copy.subtitle;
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
      b.setAttribute('aria-label', 'Mark as read: ' + copy.title);
      b.onclick = function (e) { e.stopPropagation(); ack(n.id); };
      acts.appendChild(b);
    }
    var t = document.createElement('button');
    t.type = 'button';
    t.className = 'hdr-btn act-clear';
    t.textContent = 'Clear';
    t.setAttribute('aria-label', 'Clear: ' + copy.title);
    t.onclick = function (e) { e.stopPropagation(); clearNote(n.id); };
    acts.appendChild(t);
    card.appendChild(acts);

    el.appendChild(card);
  });

  if (focusHint != null && el.children.length) {
    var idx = Math.min(focusHint, el.children.length - 1);
    var targetBtn = el.children[idx] && el.children[idx].querySelector('button');
    if (targetBtn && typeof targetBtn.focus === 'function') targetBtn.focus();
  }
}

function ack(id) {
  ++fetchSeq;
  var idx = notes.findIndex(function (n) { return n.id === id; });
  var item = idx >= 0 ? notes[idx] : null;
  var prev = item ? item.mack : null;
  var now = Date.now();
  pendingAcks[id] = now;
  if (item && item.mack == null) {
    item.mack = now;
    render(idx);
  }
  poke({ action: 'ack', id: id }, function (ok) {
    if (!ok) {
      delete pendingAcks[id];
      if (item) { item.mack = prev; render(); }
    } else {
      scheduleRefresh();
    }
  });
}

function clearNote(id) {
  ++fetchSeq;
  var idx = notes.findIndex(function (n) { return n.id === id; });
  var removed = idx >= 0 ? notes.splice(idx, 1)[0] : null;
  pendingClears[id] = Date.now();
  if (removed) render(idx);
  poke({ action: 'clear', id: id }, function (ok) {
    if (!ok) {
      delete pendingClears[id];
      if (removed && !notes.some(function (n) { return n && n.id === id; })) {
        notes.splice(Math.min(idx, notes.length), 0, removed);
        render();
      }
    } else {
      scheduleRefresh();
    }
  });
}

var ackAllEl = document.getElementById('ack-all');
if (ackAllEl) {
  ackAllEl.onclick = function () {
    var un = notes.filter(function (n) { return n.mack == null; });
    var left = un.length;
    if (!left) return;
    ++fetchSeq;
    var now = Date.now();
    un.forEach(function (n) {
      n.mack = now;
      pendingAcks[n.id] = now;
    });
    render();
    var anyFailed = false;
    un.forEach(function (n) {
      poke({ action: 'ack', id: n.id }, function (ok) {
        if (!ok) {
          anyFailed = true;
          delete pendingAcks[n.id];
        }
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
  clearReadEl.onclick = function () {
    var read = notes.filter(function (n) { return n.mack != null; });
    if (!read.length) return;
    ++fetchSeq;
    var rm = {};
    var now = Date.now();
    read.forEach(function (n) { rm[n.id] = true; pendingClears[n.id] = now; });
    notes = notes.filter(function (n) { return !rm[n.id]; });
    render();
    var i = 0;
    var anyFailed = false;
    function next(ok) {
      if (ok === false) {
        anyFailed = true;
        if (i > 0) delete pendingClears[read[i - 1].id];
      }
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
  clearAllEl.onclick = function () {
    var all = notes.slice();
    if (!all.length) return;
    var unreadCount = all.filter(function (n) { return n.mack == null; }).length;
    if (unreadCount && typeof confirm === 'function') {
      var msg = 'Clear all ' + all.length + ' notifications (' + unreadCount + ' unread)? This cannot be undone.';
      if (!confirm(msg)) return;
    }
    ++fetchSeq;
    var now = Date.now();
    all.forEach(function (n) { pendingClears[n.id] = now; });
    notes = [];
    render();
    var i = 0;
    var anyFailed = false;
    function next(ok) {
      if (ok === false) {
        anyFailed = true;
        if (i > 0) delete pendingClears[all[i - 1].id];
      }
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

// the one gesture: a permission request Chrome will honour. push.js keeps
// the subscription current on every page load after this, silently, so the
// button is only here for a device that has never said yes.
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
