var API='/grubbery/api';var BALL='apps/shell'; // local tiles live in the shell's own root
  // inbox bell: prioritized notifications panel and home Inbox card
  var NBALL = 'apps/shell/notifications';
  var PS = window.grubberyPermitSummary;
  var bellNotes = [];
  var bellAdvOpen = {};
  var bellAckNote = '';
  var inboxDismissed = {};
  var bellFetchSeq = 0;
  var bellRefreshTimer = null;

  var INBOX_SVGS = {
    dm: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>',
    permission: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>',
    system: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>',
    calendar: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>',
    mail: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>',
    inbox: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"></polyline><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"></path></svg>',
    app: '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>',
    check: '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    clear: '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>',
    close: '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
  };

  var inboxUtil = (function() {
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

    function slugTokens(s) {
      return String(s || '').toLowerCase()
        .replace(/\.desk\b/g, '')
        .replace(/\.json\b/g, '')
        .split(/[\/_\s]+/)
        .filter(Boolean);
    }

    function isDmSlug(s) {
      var low = String(s || '').trim().toLowerCase().replace(/\.desk$/, '');
      if (!low) return false;
      if (Object.prototype.hasOwnProperty.call(DM_TOKENS, low)) return true;
      var parts = slugTokens(low);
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
      if (n.ask) return 'permission';
      var md = (n.metadata && typeof n.metadata === 'object') ? n.metadata : {};
      var appLow = String(n.app || '').trim().toLowerCase();
      var cat = String(md.category || md.kind || md.type || '').trim().toLowerCase();
      var prio = String(md.priority || '').trim().toLowerCase();
      var urlLow = String(md.url || '').trim().toLowerCase();
      var titleLow = String(md.title || '').trim().toLowerCase();

      // Permission notifications stay in the permission tier even if the requesting app is a chat app.
      if (appLow === 'permissions' || appLow === 'permits' || appLow === 'weir') return 'permission';
      if (cat === 'permission' || cat === 'permissions' || cat === 'permit') return 'permission';
      if (/\bwants?\s+permissions?\b/.test(titleLow)) return 'permission';
      if (urlLow.indexOf('/apps/grubbery/permits') === 0) return 'permission';

      // System notifications
      if (cat === 'system' || cat === 'sys' || cat === 'update' || cat === 'updates') return 'system';
      if (Object.prototype.hasOwnProperty.call(SYS_APPS, appLow)) return 'system';

      // Direct messages and chat messages get highest priority
      if (md.dm === true || md.dm === 'true' || prio === 'dm') return 'dm';
      if (/^(dm|dms|direct|direct[-_ ]?message|chat|message|msg|mention|reply|call)$/.test(cat)) return 'dm';
      if (isDmSlug(appLow)) return 'dm';
      var fromSlug = fromAppSlug(n.from);
      if (fromSlug && isDmSlug(fromSlug)) return 'dm';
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
      var ra = (a && a.mack != null) ? 1 : 0;
      var rb = (b && b.mack != null) ? 1 : 0;
      if (ra !== rb) return ra - rb;
      var pa = priorityRank(a);
      var pb = priorityRank(b);
      if (pa !== pb) return pa - pb;
      var ta = (a && typeof a.created_ms === 'number') ? a.created_ms : 0;
      var tb = (b && typeof b.created_ms === 'number') ? b.created_ms : 0;
      if (ta !== tb) return tb - ta;
      var aa = String((a && a.app) || '');
      var ab = String((b && b.app) || '');
      if (aa !== ab) return aa.localeCompare(ab);
      return String((a && a.id) || '').localeCompare(String((b && b.id) || ''));
    }

    function extractPermissionTarget(n) {
      if (!n || typeof n !== 'object') return { path: '', slug: '' };
      if (n.ask && n.askData && n.askData.app) {
        var askPath = String(n.askData.app);
        var askName = (PS && PS.displayAppName) ? PS.displayAppName(askPath) : String(n.app || '');
        return { path: askPath, slug: cleanDupSlug(askName) };
      }
      var md = (n.metadata && typeof n.metadata === 'object') ? n.metadata : {};
      var p = typeof md.app_path === 'string' ? md.app_path : '';
      var slug = typeof md.target === 'string' ? cleanDupSlug(md.target) : '';
      if (!slug && typeof md.title === 'string') {
        var m = md.title.match(/^\s*([^\s]+)\s+wants?\s+permissions?\b/i);
        if (m) slug = cleanDupSlug(m[1]);
      }
      if (!slug && p && PS && PS.displayAppName) slug = cleanDupSlug(PS.displayAppName(p));
      return { path: p, slug: slug };
    }

    function tileMatchesSlug(t, slug) {
      if (!t || !slug) return false;
      var want = cleanDupSlug(slug).toLowerCase();
      if (!want) return false;
      var wantLeaf = want.indexOf('/') >= 0 ? want.slice(want.lastIndexOf('/') + 1) : want;
      var candidates = [];
      if (t.name) {
        var nm = String(t.name).toLowerCase().replace(/\.json$/, '');
        candidates.push(nm);
        if (nm.indexOf('/') >= 0) candidates.push(nm.slice(nm.lastIndexOf('/') + 1));
        if (nm.indexOf('/') >= 0) candidates.push(nm.slice(0, nm.indexOf('/')));
      }
      if (t.title) candidates.push(String(t.title).trim().toLowerCase());
      if (t.root) {
        var r = String(t.root).toLowerCase();
        var rm = r.match(/^\/apps\/shell\/desks\/([^\/]+)\/desk\/data\/([^\/]+)/);
        if (rm) {
          candidates.push(rm[2]);
          candidates.push(rm[1].replace(/\.desk$/, ''));
          candidates.push(rm[1].replace(/\.desk$/, '') + '/' + rm[2]);
        } else {
          var rl = r.slice(r.lastIndexOf('/') + 1);
          if (rl) candidates.push(rl);
        }
      }
      if (t.href) {
        var hl = String(t.href).toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');
        var seg = hl.slice(hl.lastIndexOf('/') + 1);
        if (seg && seg !== 'grubbery') candidates.push(seg);
      }
      for (var i = 0; i < candidates.length; i++) {
        if (candidates[i] === want || candidates[i] === wantLeaf) return true;
      }
      return false;
    }

    function findMatchingTile(n, tiles, kind) {
      if (!Array.isArray(tiles) || !tiles.length) return null;
      var md = (n && n.metadata && typeof n.metadata === 'object') ? n.metadata : {};

      if (kind === 'permission') {
        var target = extractPermissionTarget(n);
        if (target.path) {
          for (var i = 0; i < tiles.length; i++) {
            if (tiles[i] && tiles[i].root && tiles[i].root === target.path) return tiles[i];
          }
        }
        if (target.slug) {
          for (var j = 0; j < tiles.length; j++) {
            if (tileMatchesSlug(tiles[j], target.slug)) return tiles[j];
          }
        }
        return null;
      }

      // 1. Exact/prefix match on sender rail (n.from) against tile.root
      var fromStr = String((n && n.from) || '');
      if (fromStr) {
        var bestRoot = null, bestRootLen = 0;
        for (var k = 0; k < tiles.length; k++) {
          var tk = tiles[k];
          if (!tk || !tk.root) continue;
          if ((fromStr === tk.root || fromStr.indexOf(tk.root + '/') === 0) && tk.root.length > bestRootLen) {
            bestRoot = tk;
            bestRootLen = tk.root.length;
          }
        }
        if (bestRoot) return bestRoot;
      }

      // 2. Match notification URL prefix against tile.href
      var urlStr = String(md.url || '').replace(/[?#].*$/, '').replace(/\/+$/, '');
      if (urlStr && urlStr !== '/' && urlStr !== '/apps/grubbery') {
        var bestHref = null, bestHrefLen = 0;
        for (var u = 0; u < tiles.length; u++) {
          var tu = tiles[u];
          if (!tu || !tu.href) continue;
          var th = String(tu.href).replace(/[?#].*$/, '').replace(/\/+$/, '');
          if (!th || th === '/' || th === '/apps/grubbery') continue;
          if ((urlStr === th || urlStr.indexOf(th + '/') === 0) && th.length > bestHrefLen) {
            bestHref = tu;
            bestHrefLen = th.length;
          }
        }
        if (bestHref) return bestHref;
      }

      // 3. Match registered app slug against tile metadata
      var appSlug = String((n && n.app) || '');
      if (appSlug) {
        for (var s = 0; s < tiles.length; s++) {
          if (tileMatchesSlug(tiles[s], appSlug)) return tiles[s];
        }
      }
      return null;
    }

    function resolveApp(n, tiles) {
      var kind = classify(n);
      var md = (n && n.metadata && typeof n.metadata === 'object') ? n.metadata : {};
      var tile = findMatchingTile(n, tiles || [], kind);
      var customIcon = (typeof md.icon === 'string' && safeUrl(md.icon)) ? md.icon : '';
      var tileIcon = (tile && typeof tile.image === 'string' && safeUrl(tile.image)) ? tile.image : '';
      var target = kind === 'permission' ? extractPermissionTarget(n) : null;
      var rawName = (tile && (tile.title || tile.name))
        || (target && target.slug)
        || cleanDupSlug((n && n.app) || '')
        || 'Notification';
      var low = rawName.toLowerCase();
      var svgKind = kind;
      if (kind === 'app') {
        if (low.indexOf('calendar') >= 0) svgKind = 'calendar';
        else if (low.indexOf('mail') >= 0) svgKind = 'mail';
      }
      return {
        name: rawName,
        image: customIcon || tileIcon,
        color: (tile && tile.color) || '',
        kind: kind,
        svgKind: svgKind,
        initial: (rawName.trim().charAt(0) || '?').toUpperCase(),
        tile: tile
      };
    }

    function formatCopy(n, kind, appInfo) {
      var md = (n && n.metadata && typeof n.metadata === 'object') ? n.metadata : {};
      var time = (n && !n.ask && n.created_ms) ? bellAgo(n.created_ms) : '';
      if (n && n.ask) {
        var sum = n.summary || (PS && PS.summarizeAsk ? PS.summarizeAsk(n.askData) : null);
        var items = (sum && Array.isArray(sum.items)) ? sum.items : [];
        var sub = 'Review access';
        if (items.length === 1) sub = items[0].label;
        else if (items.length > 1) sub = items[0].label + ' +' + (items.length - 1) + ' more';
        return {
          title: cleanDupSlug((appInfo && appInfo.name) || n.app || 'App') + ' wants permissions',
          subtitle: sub,
          badge: 'Permission',
          time: ''
        };
      }
      if (kind === 'permission') {
        var pTitle = cleanDupSlug(md.title || (((appInfo && appInfo.name) || n.app || 'App') + ' wants permissions'));
        var pBody = String(md.body || '').trim();
        if (!pBody || /^a new access request\b/i.test(pBody)) pBody = 'Review access';
        return {
          title: pTitle,
          subtitle: pBody,
          badge: 'Permission',
          time: time
        };
      }
      if (kind === 'dm') {
        var sender = String(md.sender || md.author || '').trim();
        var dTitle = cleanDupSlug(String(md.title || '').trim());
        var dBody = String(md.body || '').trim();
        if (!dTitle) dTitle = sender || (appInfo && appInfo.name) || 'Message';
        var dSub = dBody;
        if (sender && dTitle.toLowerCase().indexOf(sender.toLowerCase()) < 0) {
          dSub = dBody ? (sender + ': ' + dBody) : sender;
        }
        if (!dSub && appInfo && appInfo.name && appInfo.name.toLowerCase() !== dTitle.toLowerCase()) {
          dSub = appInfo.name;
        }
        return {
          title: dTitle,
          subtitle: dSub,
          badge: 'DM',
          time: time
        };
      }
      var aTitle = cleanDupSlug(String(md.title || '').trim()) || (appInfo && appInfo.name) || (n && n.app) || 'Notification';
      var aBody = String(md.body || '').trim();
      var aSub = aBody || ((appInfo && appInfo.name && appInfo.name.toLowerCase() !== aTitle.toLowerCase()) ? appInfo.name : '');
      return {
        title: aTitle,
        subtitle: aSub,
        badge: kind === 'system' ? 'System' : '',
        time: time
      };
    }

    function createIconEl(appInfo, kind) {
      var k = kind || (appInfo && appInfo.kind) || 'app';
      var svgKey = (appInfo && appInfo.svgKind) || k;
      var el = document.createElement('span');
      el.className = 'inbox-icon kind-' + k;
      el.setAttribute('aria-hidden', 'true');
      var fallbackSvg = INBOX_SVGS[svgKey] || INBOX_SVGS[k] || INBOX_SVGS.app;
      if (appInfo && appInfo.image && safeUrl(appInfo.image)) {
        el.classList.add('has-img');
        if (appInfo.color) el.style.backgroundColor = appInfo.color;
        var img = document.createElement('img');
        img.className = 'inbox-icon-img';
        img.src = appInfo.image;
        img.alt = '';
        img.onerror = function() {
          el.classList.remove('has-img');
          el.style.backgroundColor = '';
          el.innerHTML = fallbackSvg;
        };
        el.appendChild(img);
        return el;
      }
      if (appInfo && appInfo.color && k === 'app' && svgKey === 'app') {
        el.style.backgroundColor = appInfo.color;
        if (typeof isLightColor === 'function' && isLightColor(appInfo.color)) {
          el.style.color = '#16181f';
        } else {
          el.style.color = '#ffffff';
        }
        el.textContent = appInfo.initial || '?';
        return el;
      }
      el.innerHTML = fallbackSvg;
      return el;
    }

    return {
      classify: classify,
      priorityRank: priorityRank,
      compareNotes: compareNotes,
      resolveApp: resolveApp,
      formatCopy: formatCopy,
      createIconEl: createIconEl,
      cleanDupSlug: cleanDupSlug
    };
  })();

  function getTilesForInbox() {
    return (typeof allTiles !== 'undefined' && Array.isArray(allTiles)) ? allTiles : [];
  }

  function isBellOpen() {
    var bd = document.getElementById('bell-backdrop');
    return !!(bd && bd.classList && bd.classList.contains('open'));
  }

  // Pending permission requests belong in the inbox too. The shell reads the
  // permissions caches directly and lists each unanswered ask as a manual
  // review item below incoming DMs. They are not dismissed by "Mark all as
  // read"; they resolve only when reviewed and approved or frozen.
  function sameRoads(a, b) { return PS.sameRoads(a, b); }
  function roadsOf(x) { return (x || []).map(PS.roadOf); }
  // the asks nobody has ruled on: never approved, or approved against a
  // different declaration than the one standing now. The bell counts these
  // and the tiles warn on them, so the test lives in one place.
  function unansweredAsks() {
    return Promise.all([
      fetch('/apps/grubbery/asks.json').then(function(r) { return r.json(); }).catch(function() { return []; }),
      fetch('/apps/grubbery/approved.json').then(function(r) { return r.json(); }).catch(function() { return {}; })
    ]).then(function(res) {
      var asks = res[0] || [], approved = res[1] || {};
      return asks.filter(function(a) { return PS.isAskPending(a, approved[a.app]); });
    });
  }
  function pendingAsks() {
    return unansweredAsks().then(function(asks) {
      return asks.map(function(a) {
        var sum = PS.summarizeAsk(a);
        return { id: 'ask:' + a.app, app: PS.displayAppName(a.app), created_ms: 0, mack: null, ask: true,
                 askData: a, summary: sum,
                 metadata: { title: 'This app wants to do these things:',
                             body: '',
                             url: '/apps/grubbery/permits?app=' + encodeURIComponent(a.app) } };
      });
    });
  }
  function bellFetch() {
    var seq = ++bellFetchSeq;
    return Promise.all([
      fetch('/grubbery/ball/' + NBALL + '/inbox.inbox?blot=/json').then(function(r) { return r.json(); }).catch(function() { return []; }),
      pendingAsks()
    ]).then(function(res) {
      if (seq !== bellFetchSeq) return;
      var notes = Array.isArray(res[0]) ? res[0] : [];
      var asks = Array.isArray(res[1]) ? res[1] : [];
      bellNotes = asks.concat(notes);
      // Prune dismissed IDs that no longer exist in bellNotes.
      var liveIds = {};
      bellNotes.forEach(function(item) { if (item && item.id) liveIds[item.id] = true; });
      Object.keys(inboxDismissed).forEach(function(k) { if (!liveIds[k]) delete inboxDismissed[k]; });
      bellBadge();
    }).catch(function() {});
  }
  function scheduleBellRefresh() {
    if (bellRefreshTimer) clearTimeout(bellRefreshTimer);
    bellRefreshTimer = setTimeout(function() {
      bellRefreshTimer = null;
      bellFetch().then(function() { if (isBellOpen()) bellRender(); });
    }, 350);
  }
  // asks change when a user grants or an app installs; keep the pip honest
  setInterval(function() { bellFetch().then(function() { if (isBellOpen()) bellRender(); }); }, 60000);

  function bellBadge() {
    var n = bellNotes.filter(function(x) { return x.mack == null; }).length;
    var hasAsks = bellNotes.some(function(x) { return x.ask; });
    var hasDms = bellNotes.some(function(x) { return x.mack == null && inboxUtil.classify(x) === 'dm'; });
    var c = document.getElementById('bell-count');
    if (c) {
      c.textContent = n > 99 ? '99+' : n;
      c.style.display = n ? 'inline-flex' : 'none';
    }
    var bell = document.getElementById('bell');
    if (bell) {
      bell.classList.toggle('live', n > 0);
      bell.classList.toggle('has-asks', hasAsks);
      bell.classList.toggle('has-dms', hasDms);
    }
    if (typeof renderBento === 'function') renderBento();
  }

  function bellAgo(ms) {
    if (!ms || typeof ms !== 'number') return '';
    var s = Math.floor((Date.now() - ms) / 1000);
    if (s < 60) return 'now';
    if (s < 3600) return Math.floor(s / 60) + 'm';
    if (s < 86400) return Math.floor(s / 3600) + 'h';
    return Math.floor(s / 86400) + 'd';
  }

  function bellAdvHTML(a) {
    if (!a) return '';
    var unres = {};
    (a.unresolved || []).forEach(function(r) { unres[r] = true; });
    var parts = ['<div class="bn-adv-path">' + esc(a.app || '') + '</div>'];
    if (a.groups && a.groups.length) {
      parts.push('<div class="bn-adv-cat">may use <b>usergroups</b></div>' +
        a.groups.map(function(g) {
          var k = PS.roadOf(g);
          var pre = k.charAt(k.length - 1) === '/';
          return '<div class="bn-adv-row"><code>' + esc(k) + '</code><span class="bn-adv-tag">' + (pre ? 'runs groups under' : 'opens paths to') + '</span></div>';
        }).join(''));
    }
    if (a.names && a.names.length) {
      parts.push('<div class="bn-adv-cat">open <b>names</b> to groups</div>' +
        a.names.map(function(s) {
          return '<div class="bn-adv-row"><code>@' + esc(s.alias) + '</code><span class="bn-adv-tag">' + esc((s.groups || []).join(', ')) + '</span></div>';
        }).join(''));
    }
    ['poke', 'peek', 'make'].forEach(function(cat) {
      var list = a[cat] || [];
      if (!list.length) return;
      parts.push('<div class="bn-adv-cat">may <b>' + esc(PS.VERBS[cat] || cat) + '</b></div>' +
        list.map(function(it) {
          var road = PS.roadOf(it), opt = PS.optOf(it), bad = !!unres[road];
          var tags = (bad ? '<span class="bn-adv-tag bad">unresolvable</span>' : '') +
            (opt ? '<span class="bn-adv-tag">optional</span>' : '');
          return '<div class="bn-adv-row"><code>' + esc(road) + '</code>' + tags + '</div>';
        }).join(''));
    });
    return parts.join('');
  }

  function renderAskCard(n) {
    var md = n.metadata || {};
    var sum = n.summary || PS.summarizeAsk(n.askData);
    var appInfo = inboxUtil.resolveApp(n, getTilesForInbox());
    var advOpen = !!bellAdvOpen[n.id];
    var d = document.createElement('div');
    d.className = 'bn bn-ask';
    var itemsHTML = sum.items.length
      ? '<ul class="bn-sum-list">' + sum.items.map(function(it) {
          var isBroadAccess = it.kind === 'root' || it.kind === 'sys-all' || it.kind === 'cross';
          var isHigh = isBroadAccess || it.level === 'severe' || it.unresolved;
          var cls = 'bn-sum-item' + (isHigh ? ' high' : (it.level === 'broad' ? ' broad' : (it.level === 'caution' ? ' caution' : '')));
          var whyHTML = (it.whys && it.whys.length) ? '<span class="bn-sum-why">' + esc(it.whys.join(' \u00b7 ')) + '</span>' : '';
          var sevHTML = '';
          if (it.unresolved) sevHTML = '<span class="bn-sum-tag bad">unresolvable</span>';
          else if (isBroadAccess) sevHTML = '<span class="bn-sum-tag high">broad access</span>';
          else if (it.level === 'severe') sevHTML = '<span class="bn-sum-tag high">high privilege</span>';
          var optHTML = it.optional ? '<span class="bn-sum-tag">optional</span>' : '';
          return '<li class="' + cls + '"><span class="bn-sum-dot" aria-hidden="true"></span><span class="bn-sum-text">' + esc(it.label) + sevHTML + optHTML + whyHTML + '</span></li>';
        }).join('') + '</ul>'
      : '<div class="bn-body">No extra permissions requested.</div>';
    d.innerHTML =
      '<div class="bn-ask-body">' +
        '<div class="bn-ask-top">' +
          '<span class="bn-ask-icon-slot"></span>' +
          '<span class="bn-app">' + esc(n.app) + '</span>' +
          '<span class="bn-req-badge">Manual approval</span>' +
        '</div>' +
        '<div class="bn-title">' + esc(md.title || 'This app wants to do these things:') + '</div>' +
        itemsHTML +
        '<div class="bn-adv-panel"' + (advOpen ? '' : ' hidden') + '>' + bellAdvHTML(n.askData) + '</div>' +
        '<div class="bn-ask-foot">' +
          '<button type="button" class="hdr-btn bn-adv-btn' + (advOpen ? ' open' : '') + '" aria-expanded="' + (advOpen ? 'true' : 'false') + '">Advanced ' + (advOpen ? '&#9662;' : '&#9656;') + '</button>' +
          '<button type="button" class="hdr-btn primary bn-review-btn">Review</button>' +
        '</div>' +
      '</div>';
    var iconSlot = d.querySelector('.bn-ask-icon-slot');
    if (iconSlot) iconSlot.appendChild(inboxUtil.createIconEl(appInfo, 'permission'));
    var advBtn = d.querySelector('.bn-adv-btn');
    var advPanel = d.querySelector('.bn-adv-panel');
    advBtn.onclick = function(e) {
      e.stopPropagation();
      var next = !bellAdvOpen[n.id];
      if (next) bellAdvOpen[n.id] = true; else delete bellAdvOpen[n.id];
      advPanel.hidden = !next;
      advBtn.classList.toggle('open', next);
      advBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      advBtn.innerHTML = 'Advanced ' + (next ? '&#9662;' : '&#9656;');
    };
    var revBtn = d.querySelector('.bn-review-btn');
    revBtn.onclick = function(e) {
      e.stopPropagation();
      if (safeUrl(md.url)) location.href = md.url;
    };
    return d;
  }

  function renderBellNoteRow(n, tiles) {
    var md = n.metadata || {};
    var acked = n.mack != null;
    var kind = inboxUtil.classify(n);
    var appInfo = inboxUtil.resolveApp(n, tiles);
    var copy = inboxUtil.formatCopy(n, kind, appInfo);

    var d = document.createElement('div');
    d.className = 'bn' + (acked ? ' acked' : '') + ' kind-' + kind;
    d.dataset.noteId = String(n.id || '');
    d.dataset.kind = kind;

    var mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'bn-main';
    mainBtn.onclick = function() {
      if (!acked) bellAck(n.id);
      if (md.url && safeUrl(md.url)) window.open(md.url, '_blank', 'noopener');
    };
    mainBtn.appendChild(inboxUtil.createIconEl(appInfo, kind));

    var body = document.createElement('div');
    body.className = 'bn-content';

    var top = document.createElement('div');
    top.className = 'bn-top';
    var appEl = document.createElement('span');
    appEl.className = 'bn-app' + (kind === 'dm' ? ' is-dm' : '');
    appEl.textContent = appInfo.name;
    top.appendChild(appEl);
    if (copy.badge) {
      var bdg = document.createElement('span');
      bdg.className = 'inbox-badge is-' + kind;
      bdg.textContent = copy.badge;
      top.appendChild(bdg);
    }
    if (copy.time) {
      var tm = document.createElement('span');
      tm.className = 'bn-time';
      tm.textContent = copy.time;
      top.appendChild(tm);
    }
    body.appendChild(top);

    var titleEl = document.createElement('div');
    titleEl.className = 'bn-title';
    titleEl.textContent = copy.title;
    body.appendChild(titleEl);

    if (copy.subtitle) {
      var subEl = document.createElement('div');
      subEl.className = 'bn-body';
      subEl.textContent = copy.subtitle;
      body.appendChild(subEl);
    }
    mainBtn.appendChild(body);
    d.appendChild(mainBtn);

    var acts = document.createElement('div');
    acts.className = 'bn-acts';
    if (!acked) {
      var readBtn = document.createElement('button');
      readBtn.type = 'button';
      readBtn.className = 'inbox-act inbox-act-read';
      readBtn.dataset.action = 'read';
      readBtn.title = 'Mark as read';
      readBtn.setAttribute('aria-label', 'Mark as read');
      readBtn.textContent = 'Mark as read';
      readBtn.onclick = function(e) { e.stopPropagation(); bellAck(n.id); };
      acts.appendChild(readBtn);
    }
    var clrBtn = document.createElement('button');
    clrBtn.type = 'button';
    clrBtn.className = 'inbox-act inbox-act-clear';
    clrBtn.dataset.action = 'clear';
    clrBtn.title = 'Clear';
    clrBtn.setAttribute('aria-label', 'Clear');
    clrBtn.textContent = 'Clear';
    clrBtn.onclick = function(e) { e.stopPropagation(); bellClear(n.id); };
    acts.appendChild(clrBtn);

    d.appendChild(acts);
    return d;
  }

  function bellRender() {
    var el = document.getElementById('bell-notes');
    if (!el) return;
    el.innerHTML = '';
    var tiles = getTilesForInbox();
    var asks = bellNotes.filter(function(n) { return !!n.ask; })
      .sort(function(a, b) { return String(a.app || '').localeCompare(String(b.app || '')); });
    var notes = bellNotes.filter(function(n) { return !n.ask; })
      .sort(inboxUtil.compareNotes);

    var unreadDms = notes.filter(function(n) { return n.mack == null && inboxUtil.classify(n) === 'dm'; });
    var unreadOther = notes.filter(function(n) { return n.mack == null && inboxUtil.classify(n) !== 'dm'; });
    var readNotes = notes.filter(function(n) { return n.mack != null; });

    var anyUnacked = unreadDms.length > 0 || unreadOther.length > 0;
    var anyAcked = readNotes.length > 0;
    var ackBtn = document.getElementById('bell-ack-all');
    if (ackBtn) {
      ackBtn.style.display = anyUnacked ? '' : 'none';
      ackBtn.title = asks.length
        ? 'Marks notifications as read. Permission requests require manual review.'
        : 'Mark all notifications as read';
    }
    var clrBtn = document.getElementById('bell-clear-read');
    if (clrBtn) clrBtn.style.display = anyAcked ? '' : 'none';
    var clrAllBtn = document.getElementById('bell-clear-all');
    if (clrAllBtn) clrAllBtn.style.display = notes.length ? '' : 'none';

    if (!asks.length && !notes.length) {
      el.innerHTML = '<div class="bn-empty">No notifications</div>';
      return;
    }
    if (bellAckNote && asks.length) {
      var banner = document.createElement('div');
      banner.className = 'bn-ack-note';
      banner.textContent = bellAckNote;
      el.appendChild(banner);
    }

    function addSectionHead(title, count, sub, extraCls) {
      var head = document.createElement('div');
      head.className = 'bn-sec-head' + (extraCls ? (' ' + extraCls) : '');
      head.innerHTML =
        '<div class="bn-sec-title">' + esc(title) +
          (count != null ? ' <span class="bn-sec-count">' + count + '</span>' : '') +
        '</div>' +
        (sub ? '<div class="bn-sec-sub">' + esc(sub) + '</div>' : '');
      el.appendChild(head);
    }

    var renderedAny = false;
    // 1. Incoming DMs / chat messages ALWAYS at the very top
    if (unreadDms.length) {
      addSectionHead('Direct messages', unreadDms.length, '', 'bn-sec-dm');
      unreadDms.forEach(function(n) { el.appendChild(renderBellNoteRow(n, tiles)); });
      renderedAny = true;
    }
    // 2. Unread app & system notifications
    if (unreadOther.length) {
      if (renderedAny || asks.length || readNotes.length) {
        addSectionHead('Notifications', unreadOther.length, '', renderedAny ? 'bn-sec-notes' : '');
      }
      unreadOther.forEach(function(n) { el.appendChild(renderBellNoteRow(n, tiles)); });
      renderedAny = true;
    }
    // 3. Pending permission requests (below DMs & active messages)
    if (asks.length) {
      addSectionHead(
        'Permission requests',
        asks.length,
        'Manual approval required. Ignored by \u201cMark all as read\u201d.',
        renderedAny ? 'bn-sec-notes' : ''
      );
      asks.forEach(function(n) { el.appendChild(renderAskCard(n)); });
      renderedAny = true;
    }
    // 4. Read history at the bottom
    if (readNotes.length) {
      if (renderedAny) addSectionHead('Read', readNotes.length, '', 'bn-sec-notes');
      readNotes.forEach(function(n) { el.appendChild(renderBellNoteRow(n, tiles)); });
    }
  }

  function bellPoke(body, cb) {
    fetch(API + '/poke/' + NBALL + '/main.sig?blot=/json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function(r) {
      if (cb) cb(!!(r && r.ok !== false));
    }).catch(function() {
      if (cb) cb(false);
    });
  }

  // profile: who this ship is. The @p for now; the panel is where a filled-in
  // profile, and the choice of who it is published to, will live.
  var profShip = '';
  // the gear: Settings, a menu of the ship's own controls, and the ship
  function openSettings() {
    setMenu();
    document.getElementById('pref-solo').checked = !prefs['hide-solo-suites'];
    var resetBtn = document.getElementById('reset-layout-btn');
    if (resetBtn) {
      resetBtn.style.display = (getPinned().length || getOrder().length) ? '' : 'none';
    }
    document.getElementById('profile-backdrop').classList.add('open');
    document.getElementById('prof-copied').textContent = '';
    fetch('/apps/grubbery/profile.json')
      .then(function(r) { return r.json(); })
      .then(function(p) {
        profShip = (p && p.ship) || '';
        document.getElementById('prof-ship').textContent = profShip || 'unknown';
      })
      .catch(function() {
        document.getElementById('prof-ship').textContent = 'could not read';
      });
  }
  // the person icon: who you are on this ship — the @p, the name you publish,
  // and the groups your profile goes to. A facet is per usergroup, so there is
  // no single "my profile"; the page is where you edit each one.
  var meShip = '';
  function openMe(e) {
    if (e) e.preventDefault();
    document.getElementById('me-backdrop').classList.add('open');
    document.getElementById('me-saved').textContent = '';
    fetch('/apps/grubbery/profile.json')
      .then(function(r) { return r.json(); })
      .then(function(p) { meShip = (p && p.ship) || 'unknown'; meShipShow(); })
      .catch(function() { meShip = 'could not read'; meShipShow(); });
    fetch('/grubbery/contacts/api/facets')
      .then(function(r) { return r.json(); })
      .catch(function() { return {}; })
      .then(function(f) { meRender(f || {}); });
  }
  // the /public facet is editable here: it is the one every ship can read,
  // so it is the profile that wants to be one click from the launcher. The
  // narrower facets are a page's worth of work and live in contacts.
  function meRender(facets) {
    var pub = facets['/public'] || {};
    var form = document.getElementById('me-form');
    form.innerHTML = '';
    // the ship is the first thing a profile says, and the one line of it you
    // cannot edit: it reads as a field, it just isn't yours to type
    var sl = document.createElement('label'); sl.textContent = 'ship';
    var sb = document.createElement('button');
    sb.id = 'me-ship'; sb.className = 'me-shipline'; sb.type = 'button';
    sb.title = 'copy'; sb.onclick = copyMeShip;
    sb.textContent = meShip || '…';
    form.appendChild(sl); form.appendChild(sb);
    var keys = Object.keys(pub);
    // nickname, not name: the wallet's contact picker reads this field,
    // and the two have to agree about what a person is called
    if (keys.indexOf('nickname') < 0) keys.unshift('nickname');
    keys.forEach(function(k) {
      var l = document.createElement('label'); l.textContent = k;
      var i = document.createElement('input'); i.value = pub[k] == null ? '' : String(pub[k]);
      i.setAttribute('data-key', k);
      form.appendChild(l); form.appendChild(i);
    });
    var nk = document.createElement('input'); nk.id = 'me-newk'; nk.placeholder = 'field';
    var nv = document.createElement('input'); nv.id = 'me-newv'; nv.placeholder = 'value';
    form.appendChild(nk); form.appendChild(nv);
    document.getElementById('me-saved').textContent = '';

    var others = Object.keys(facets).filter(function(g) { return g !== '/public'; }).sort();
    document.getElementById('me-facets').innerHTML = others.length
      ? others.map(function(g) {
          var n = Object.keys(facets[g] || {}).length;
          return '<div class="me-facet"><span class="me-group">' + escP(g) + '</span>' +
            '<span class="me-fields">' + n + (n === 1 ? ' field' : ' fields') + '</span></div>';
        }).join('')
      : '<div class="me-none">only /public so far — narrower facets are set up in contacts</div>';
  }
  function saveMe() {
    var out = {};
    Array.prototype.forEach.call(document.querySelectorAll('#me-form input[data-key]'), function(i) {
      var v = i.value.trim();
      if (v !== '') out[i.getAttribute('data-key')] = v;
    });
    var k = document.getElementById('me-newk').value.trim();
    var v = document.getElementById('me-newv').value;
    if (k) out[k] = v;
    var say = function(t) { document.getElementById('me-saved').textContent = t; };
    say('saving…');
    fetch(API + '/poke/apps/shell/contacts/main.sig?blot=/json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'facet', group: '/public', profile: out })
    }).then(function(r) {
      if (!r.ok) { say('not saved (' + r.status + ')'); return; }
      say('saved');
      setTimeout(function() {
        fetch('/grubbery/contacts/api/facets')
          .then(function(x) { return x.json(); })
          .catch(function() { return {}; })
          .then(function(f) { meRender(f || {}); say('saved'); loadShipAvatar(); });
      }, 400);
    }).catch(function() { say('not saved'); });
  }
  function closeMe(e) {
    if (e.target === document.getElementById('me-backdrop')) closeMeNow();
  }
  function closeMeNow() {
    document.getElementById('me-backdrop').classList.remove('open');
  }
  // the ship row is drawn by meRender, the @p arrives from its own fetch:
  // whichever lands second fills it in
  function meShipShow() {
    var el = document.getElementById('me-ship');
    if (el) el.textContent = meShip || '…';
  }
  function copyMeShip() {
    if (!meShip) return;
    var say = function(t) { document.getElementById('me-saved').textContent = t; };
    if (navigator.clipboard) navigator.clipboard.writeText(meShip).then(function() { say('copied'); }, function() { say('could not copy'); });
    else say('could not copy');
  }
  function closeProfile(e) {
    if (e.target === document.getElementById('profile-backdrop')) closeProfileNow();
  }
  function closeProfileNow() {
    document.getElementById('profile-backdrop').classList.remove('open');
  }
  function setMenu() {
    document.getElementById('set-menu').style.display = '';
    document.getElementById('set-window').style.display = 'none';
    document.getElementById('set-back').style.display = 'none';
    document.getElementById('set-title').textContent = 'Settings';
  }
  // the update window, in minutes of the day. The ship keeps it with the
  // offset it was set in; the form shows it in this device's time and saves
  // it in this device's time, so it is the same hours in UTC either way.
  function hhmm(m) {
    m = ((m % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), n = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n;
  }
  function minutesOf(v) {
    var p = String(v || '').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }
  function hereOffset() { return -new Date().getTimezoneOffset(); }
  function utcName(off) {
    var a = Math.abs(off), m = a % 60;
    return 'UTC' + (off < 0 ? '\u2212' : '+') + Math.floor(a / 60) + (m ? ':' + (m < 10 ? '0' : '') + m : '');
  }
  function setWindow() {
    document.getElementById('set-menu').style.display = 'none';
    document.getElementById('set-window').style.display = '';
    document.getElementById('set-back').style.display = '';
    document.getElementById('set-title').textContent = 'Software Update Window';
    document.getElementById('win-msg').textContent = '';
    var here = hereOffset();
    fetch('/apps/grubbery/update-window')
      .then(function(r) { return r.json(); })
      .catch(function() { return {}; })
      .then(function(w) {
        w = w || {};
        // a window never set is the ship's default, 02:00 to 05:00 UTC; show it
        // as 2 to 5 in the morning here instead
        var fresh = !w.on && w.start === 120 && w.end === 300 && w.offset === 0;
        var off = (typeof w.offset === 'number' && !fresh) ? w.offset : here;
        var start = typeof w.start === 'number' ? w.start : 120;
        var end = typeof w.end === 'number' ? w.end : 300;
        document.getElementById('win-on').checked = !!w.on;
        document.getElementById('win-start').value = hhmm(start - off + here);
        document.getElementById('win-end').value = hhmm(end - off + here);
        winNote();
      });
  }
  function winNote() {
    var on = document.getElementById('win-on').checked;
    document.getElementById('win-start').disabled = !on;
    document.getElementById('win-end').disabled = !on;
    document.getElementById('win-note').textContent = on
      ? 'Times are in your time, ' + utcName(hereOffset()) + '. Outside the window this ship holds app updates, every app but %base, and takes them when the window opens.'
      : 'This ship takes app updates as soon as they are published.';
  }
  function saveWindow() {
    var msg = document.getElementById('win-msg');
    var on = document.getElementById('win-on').checked;
    var start = minutesOf(document.getElementById('win-start').value);
    var end = minutesOf(document.getElementById('win-end').value);
    if (on && start === end) { msg.textContent = 'The window needs a start and an end.'; return; }
    msg.textContent = 'saving\u2026';
    var payload = { on: on, start: start, end: end, offset: hereOffset() };
    fetch('/apps/grubbery/update-window', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function(r) {
      msg.textContent = r.ok ? 'saved' : 'not saved (' + r.status + ')';
    }).catch(function() { msg.textContent = 'not saved'; });
  }
  function copyShip() {
    if (!profShip) return;
    var say = function(t) { document.getElementById('prof-copied').textContent = t; };
    if (navigator.clipboard) navigator.clipboard.writeText(profShip).then(function() { say('copied'); }, function() { say('could not copy'); });
    else say('could not copy');
  }

  function openBell(e) {
    if (e && e.preventDefault) e.preventDefault();
    var bd = document.getElementById('bell-backdrop');
    if (bd) bd.classList.add('open');
    bellRender();
    bellFetch().then(function() { if (isBellOpen()) bellRender(); });
  }
  function closeBell(e) {
    if (e.target === document.getElementById('bell-backdrop')) closeBellNow();
  }
  function closeBellNow() {
    bellAckNote = '';
    var bd = document.getElementById('bell-backdrop');
    if (bd) bd.classList.remove('open');
  }
  function bellClear(id) {
    var idx = -1;
    var removed = null;
    for (var i = 0; i < bellNotes.length; i++) {
      if (bellNotes[i] && bellNotes[i].id === id && !bellNotes[i].ask) {
        idx = i;
        removed = bellNotes[i];
        break;
      }
    }
    if (idx >= 0) {
      bellNotes.splice(idx, 1);
      delete inboxDismissed[id];
      bellBadge();
      if (isBellOpen()) bellRender();
    }
    bellPoke({ action: 'clear', id: id }, function(ok) {
      if (!ok && removed) {
        bellNotes.splice(Math.min(idx, bellNotes.length), 0, removed);
        bellBadge();
        if (isBellOpen()) bellRender();
      } else {
        scheduleBellRefresh();
      }
    });
  }

  function bellAck(id) {
    var item = null;
    for (var i = 0; i < bellNotes.length; i++) {
      if (bellNotes[i] && bellNotes[i].id === id && !bellNotes[i].ask) {
        item = bellNotes[i];
        break;
      }
    }
    var prevMack = item ? item.mack : null;
    if (item && item.mack == null) {
      item.mack = Date.now();
      delete inboxDismissed[id];
      bellBadge();
      if (isBellOpen()) bellRender();
    }
    bellPoke({ action: 'ack', id: id }, function(ok) {
      if (!ok && item) {
        item.mack = prevMack;
        bellBadge();
        if (isBellOpen()) bellRender();
      } else {
        scheduleBellRefresh();
      }
    });
  }
  function bellAckAll() {
    var un = bellNotes.filter(function(n) { return n.mack == null && !n.ask; });
    var hasAsks = bellNotes.some(function(n) { return !!n.ask; });
    var left = un.length;
    if (!left) return;
    var now = Date.now();
    un.forEach(function(n) {
      n.mack = now;
      delete inboxDismissed[n.id];
    });
    if (hasAsks) {
      bellAckNote = 'Marked as read. Permission requests require manual review.';
    }
    bellBadge();
    if (isBellOpen()) bellRender();
    var anyFailed = false;
    un.forEach(function(n) {
      bellPoke({ action: 'ack', id: n.id }, function(ok) {
        if (!ok) anyFailed = true;
        if (--left <= 0) {
          if (anyFailed) bellFetch().then(function() { if (isBellOpen()) bellRender(); });
          else scheduleBellRefresh();
        }
      });
    });
  }
  function bellClearRead() {
    var read = bellNotes.filter(function(n) { return n.mack != null && !n.ask; });
    if (!read.length) return;
    var removeIds = {};
    read.forEach(function(n) { removeIds[n.id] = true; delete inboxDismissed[n.id]; });
    bellNotes = bellNotes.filter(function(n) { return !removeIds[n.id]; });
    bellBadge();
    if (isBellOpen()) bellRender();
    var i = 0;
    var anyFailed = false;
    function next(ok) {
      if (ok === false) anyFailed = true;
      if (i >= read.length) {
        if (anyFailed) bellFetch().then(function() { if (isBellOpen()) bellRender(); });
        else scheduleBellRefresh();
        return;
      }
      bellPoke({ action: 'clear', id: read[i++].id }, next);
    }
    next();
  }
  function bellClearAll(onlyUnread) {
    var targets = bellNotes.filter(function(n) {
      return !n.ask && (!onlyUnread || n.mack == null);
    });
    if (!targets.length) return;
    var removeIds = {};
    targets.forEach(function(n) { removeIds[n.id] = true; delete inboxDismissed[n.id]; });
    bellNotes = bellNotes.filter(function(n) { return !removeIds[n.id]; });
    bellBadge();
    if (isBellOpen()) bellRender();
    var i = 0;
    var anyFailed = false;
    function next(ok) {
      if (ok === false) anyFailed = true;
      if (i >= targets.length) {
        if (anyFailed) bellFetch().then(function() { if (isBellOpen()) bellRender(); });
        else scheduleBellRefresh();
        return;
      }
      bellPoke({ action: 'clear', id: targets[i++].id }, next);
    }
    next();
  }
  function inboxCloseItem(id) {
    if (!id) return;
    inboxDismissed[id] = true;
    if (typeof renderBento === 'function') renderBento();
  }
  function inboxCloseCard(ids) {
    (ids || []).forEach(function(id) { if (id) inboxDismissed[id] = true; });
    if (typeof renderBento === 'function') renderBento();
  }
  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // urls from notifications, tiles and desks are remote: http(s), mailto or relative only
  function safeUrl(u) {
    var s = String(u || '').replace(/[\u0000-\u0020]/g, '');
    if (/^[\\]/.test(s) || /^\/\//.test(s)) return false;
    return !/^[a-z][a-z0-9+.\-]*:/i.test(s) || /^(https?|mailto):/i.test(s);
  }
  // widget feeds are fetched directly by the shell: same-origin paths only
  function sameOriginUrl(u) {
    if (!u || typeof u !== 'string') return false;
    var s = u.trim();
    if (!s || !safeUrl(s)) return false;
    if (typeof location !== 'undefined' && location && location.origin && location.origin !== 'null') {
      try {
        var parsed = new URL(s, location.href);
        return parsed.origin === location.origin && (parsed.protocol === 'http:' || parsed.protocol === 'https:');
      } catch (e) {
        return false;
      }
    }
    return s.charAt(0) === '/' && s.charAt(1) !== '/';
  }
  var WIDGET_TONES = { accent: 1, green: 1, amber: 1, red: 1, muted: 1 };
  function toneClass(t) {
    return (typeof t === 'string' && Object.prototype.hasOwnProperty.call(WIDGET_TONES, t)) ? (' ' + t) : '';
  }
  function sanitizeWidgetData(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    var clean = {};
    if (typeof data.stat === 'string') clean.stat = data.stat;
    if (typeof data.empty === 'string') clean.empty = data.empty;
    if (data.badge && typeof data.badge === 'object' && !Array.isArray(data.badge)) {
      clean.badge = {
        text: data.badge.text != null ? String(data.badge.text) : '',
        tone: typeof data.badge.tone === 'string' ? data.badge.tone : ''
      };
    }
    if (data.highlight && typeof data.highlight === 'object' && !Array.isArray(data.highlight)) {
      clean.highlight = data.highlight;
    }
    if (Array.isArray(data.items)) {
      clean.items = data.items.filter(function(it) { return it && typeof it === 'object' && !Array.isArray(it); });
    }
    if (Array.isArray(data.metrics)) {
      clean.metrics = data.metrics.filter(function(m) { return m && typeof m === 'object' && !Array.isArray(m); });
    }
    return clean;
  }
  bellFetch();

  var tilesDiv = document.getElementById('tiles');
  // the strip of desks and the "inside X" line live ABOVE the scrolling
  // grid, so they stay put while that desk's apps scroll
  var tilesTop = document.getElementById('tiles-top');
  var editBack = document.getElementById('edit-backdrop');
  var editTitle = document.getElementById('edit-title');
  var editJson = document.getElementById('edit-json');
  var editStatus = document.getElementById('edit-status');
  var editName = '';
  var isNew = false;
  var tileData = {};
  // app root -> its weir.json ask is unanswered. Filled by loadTiles.
  var needsGrant = {};

  // Relative luminance check for hex colors (#rgb or #rrggbb) so solid-color
  // tiles with bright backgrounds switch to dark text instead of white-on-light.
  function isLightColor(hex) {
    if (typeof hex !== 'string') return false;
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return false;
    var h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16) / 255;
    var g = parseInt(h.slice(2, 4), 16) / 255;
    var b = parseInt(h.slice(4, 6), 16) / 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 0.62;
  }

  var PIN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path></svg>';
  var suppressClickUntil = 0;

  // pure tile layout helpers: ordering, pinning, drag-drop transitions and
  // keyboard steps. Kept side-effect-free so the same rules drive desktop
  // drag-and-drop, touch long-press, keyboard reordering and unit tests.
  var tileLayout = (function() {
    function cleanNames(arr) {
      if (!Array.isArray(arr)) return [];
      var seen = {}, out = [];
      for (var i = 0; i < arr.length; i++) {
        var n = arr[i];
        if (typeof n !== 'string' || !n || seen[n]) continue;
        seen[n] = true;
        out.push(n);
      }
      return out;
    }
    function sameList(a, b) {
      if (a.length !== b.length) return false;
      for (var i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
      }
      return true;
    }
    function isPinned(name, pinned) {
      return cleanNames(pinned).indexOf(name) !== -1;
    }
    function indexMap(list) {
      var m = {};
      for (var i = 0; i < list.length; i++) m[list[i]] = i;
      return m;
    }
    function cmpAlpha(a, b) {
      return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
    }
    // split a visible tile list into pinned (in pinned order) and unpinned
    // (in custom order, with new/unordered tiles appended alphabetically).
    function partitionAndOrder(tiles, pinned, order) {
      var pList = cleanNames(pinned);
      var oList = cleanNames(order);
      var pIdx = indexMap(pList);
      var oIdx = indexMap(oList);
      var pinnedTiles = [], unpinnedTiles = [];
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i];
        if (pIdx[t.name] !== undefined) pinnedTiles.push(t);
        else unpinnedTiles.push(t);
      }
      pinnedTiles.sort(function(a, b) { return pIdx[a.name] - pIdx[b.name]; });
      unpinnedTiles.sort(function(a, b) {
        var ia = oIdx[a.name], ib = oIdx[b.name];
        if (ia !== undefined && ib !== undefined) return ia - ib;
        if (ia !== undefined) return -1;
        if (ib !== undefined) return 1;
        return cmpAlpha(a, b);
      });
      return {
        pinned: pinnedTiles,
        unpinned: unpinnedTiles,
        all: pinnedTiles.concat(unpinnedTiles)
      };
    }
    // weave a reordered subset back into a global order list without
    // disturbing the relative order of tiles from other tabs or hidden tiles.
    function mergeGroupOrder(globalList, newGroupOrder) {
      var cur = cleanNames(globalList);
      var grp = cleanNames(newGroupOrder);
      var inGrp = indexMap(grp);
      var out = [], gi = 0;
      for (var i = 0; i < cur.length; i++) {
        if (inGrp[cur[i]] !== undefined) {
          if (gi < grp.length) out.push(grp[gi++]);
        } else {
          out.push(cur[i]);
        }
      }
      while (gi < grp.length) out.push(grp[gi++]);
      return cleanNames(out);
    }
    function insertRelative(list, item, target, after) {
      var rest = list.filter(function(n) { return n !== item; });
      var idx = rest.indexOf(target);
      if (idx < 0) {
        rest.push(item);
        return rest;
      }
      rest.splice(after ? idx + 1 : idx, 0, item);
      return rest;
    }
    function togglePin(name, pinned, order) {
      var p = cleanNames(pinned);
      var o = cleanNames(order);
      if (!name) return { pinned: p, order: o, changed: false };
      var idx = p.indexOf(name);
      var nextPinned = idx >= 0
        ? p.slice(0, idx).concat(p.slice(idx + 1))
        : p.concat([name]);
      return { pinned: nextPinned, order: o, changed: true };
    }
    function namesOf(tiles) {
      return tiles.map(function(t) { return t.name; });
    }
    function reorderByDrop(draggedName, targetName, placeAfter, visibleTiles, pinned, order) {
      var p = cleanNames(pinned);
      var o = cleanNames(order);
      if (!draggedName || !targetName || draggedName === targetName) {
        return { pinned: p, order: o, changed: false };
      }
      var grouped = partitionAndOrder(visibleTiles, p, o);
      var curPinned = namesOf(grouped.pinned);
      var curUnpinned = namesOf(grouped.unpinned);
      var dragWasPinned = curPinned.indexOf(draggedName) !== -1;
      var dragWasUnpinned = curUnpinned.indexOf(draggedName) !== -1;
      var targetIsPinned = curPinned.indexOf(targetName) !== -1;
      var targetIsUnpinned = curUnpinned.indexOf(targetName) !== -1;
      if ((!dragWasPinned && !dragWasUnpinned) || (!targetIsPinned && !targetIsUnpinned)) {
        return { pinned: p, order: o, changed: false };
      }
      var nextPinned = p, nextOrder = o, nextGroup;
      if (dragWasPinned && targetIsPinned) {
        nextGroup = insertRelative(curPinned, draggedName, targetName, placeAfter);
        if (sameList(nextGroup, curPinned)) return { pinned: p, order: o, changed: false };
        nextPinned = mergeGroupOrder(p, nextGroup);
      } else if (!dragWasPinned && !targetIsPinned) {
        nextGroup = insertRelative(curUnpinned, draggedName, targetName, placeAfter);
        if (sameList(nextGroup, curUnpinned)) return { pinned: p, order: o, changed: false };
        nextOrder = mergeGroupOrder(o, nextGroup);
      } else if (!dragWasPinned && targetIsPinned) {
        nextGroup = insertRelative(curPinned, draggedName, targetName, placeAfter);
        nextPinned = mergeGroupOrder(p, nextGroup);
      } else {
        nextPinned = p.filter(function(n) { return n !== draggedName; });
        nextGroup = insertRelative(curUnpinned, draggedName, targetName, placeAfter);
        nextOrder = mergeGroupOrder(o, nextGroup);
      }
      return {
        pinned: nextPinned,
        order: nextOrder,
        changed: !sameList(nextPinned, p) || !sameList(nextOrder, o)
      };
    }
    function dropOnSection(draggedName, targetSection, visibleTiles, pinned, order) {
      var p = cleanNames(pinned);
      var o = cleanNames(order);
      if (!draggedName) return { pinned: p, order: o, changed: false };
      var grouped = partitionAndOrder(visibleTiles, p, o);
      var curPinned = namesOf(grouped.pinned);
      var curUnpinned = namesOf(grouped.unpinned);
      var inPinned = curPinned.indexOf(draggedName) !== -1;
      var inUnpinned = curUnpinned.indexOf(draggedName) !== -1;
      if (!inPinned && !inUnpinned) return { pinned: p, order: o, changed: false };
      if (targetSection === 'pinned') {
        var nextPinGrp = [draggedName].concat(curPinned.filter(function(n) { return n !== draggedName; }));
        if (inPinned && sameList(nextPinGrp, curPinned)) return { pinned: p, order: o, changed: false };
        var nextPinned = mergeGroupOrder(p, nextPinGrp);
        return { pinned: nextPinned, order: o, changed: !sameList(nextPinned, p) };
      }
      if (targetSection === 'unpinned') {
        var unpinned = p.filter(function(n) { return n !== draggedName; });
        var nextUnpGrp = [draggedName].concat(curUnpinned.filter(function(n) { return n !== draggedName; }));
        if (inUnpinned && sameList(nextUnpGrp, curUnpinned)) return { pinned: p, order: o, changed: false };
        var nextOrder = mergeGroupOrder(o, nextUnpGrp);
        return {
          pinned: unpinned,
          order: nextOrder,
          changed: !sameList(unpinned, p) || !sameList(nextOrder, o)
        };
      }
      return { pinned: p, order: o, changed: false };
    }
    function moveByStep(name, delta, visibleTiles, pinned, order) {
      var p = cleanNames(pinned);
      var o = cleanNames(order);
      if (!name || !delta) return { pinned: p, order: o, changed: false };
      var grouped = partitionAndOrder(visibleTiles, p, o);
      var curPinned = namesOf(grouped.pinned);
      var curUnpinned = namesOf(grouped.unpinned);
      var inPinned = curPinned.indexOf(name);
      if (inPinned !== -1) {
        var ni = inPinned + delta;
        if (ni < 0 || ni >= curPinned.length) return { pinned: p, order: o, changed: false };
        var nextP = curPinned.slice();
        nextP.splice(inPinned, 1);
        nextP.splice(ni, 0, name);
        return { pinned: mergeGroupOrder(p, nextP), order: o, changed: true };
      }
      var inUnpinned = curUnpinned.indexOf(name);
      if (inUnpinned !== -1) {
        var nu = inUnpinned + delta;
        if (nu < 0 || nu >= curUnpinned.length) return { pinned: p, order: o, changed: false };
        var nextU = curUnpinned.slice();
        nextU.splice(inUnpinned, 1);
        nextU.splice(nu, 0, name);
        return { pinned: p, order: mergeGroupOrder(o, nextU), changed: true };
      }
      return { pinned: p, order: o, changed: false };
    }
    return {
      cleanNames: cleanNames,
      sameList: sameList,
      isPinned: isPinned,
      partitionAndOrder: partitionAndOrder,
      mergeGroupOrder: mergeGroupOrder,
      insertRelative: insertRelative,
      togglePin: togglePin,
      reorderByDrop: reorderByDrop,
      dropOnSection: dropOnSection,
      moveByStep: moveByStep
    };
  })();

  function buildTile(t) {
    var d = document.createElement('div');
    d.className = t.image ? 'tile has-img' : 'tile';
    if (!t.root) d.classList.add('pinned'); // a link you pinned, not an app's tile
    if (t.own || t.source === 'grubbery') d.classList.add('tile-core');
    if (isLightColor(t.color)) d.classList.add('light-bg');
    d.dataset.tile = t.name;

    var ico = document.createElement('div');
    ico.className = 'tile-icon';
    var bg = document.createElement('div');
    bg.className = 'tile-bg';
    bg.style.backgroundColor = t.color || '#333';
    ico.appendChild(bg);
    var init = document.createElement('span');
    init.className = 'tile-initial';
    init.setAttribute('aria-hidden', 'true');
    init.textContent = ((t.title || t.name || '?').trim().charAt(0) || '?').toUpperCase();
    ico.appendChild(init);
    if (t.image) {
      var img = document.createElement('img');
      img.className = 'tile-img';
      img.draggable = false;
      img.src = t.image;
      img.onload = function() { var tile = this.closest('.tile'); if (tile) tile.classList.add('loaded'); };
      img.onerror = function() {
        var tile = this.closest('.tile');
        this.style.display = 'none';
        if (tile) {
          tile.classList.remove('has-img');
          tile.classList.add('loaded');
        }
      };
      ico.appendChild(img);
    }
    d.appendChild(ico);

    var lbl = document.createElement('div');
    lbl.className = 'tile-label';
    var ttl = document.createElement('div');
    ttl.className = 'tile-title';
    ttl.textContent = t.title || '';
    lbl.appendChild(ttl);
    // a classic app's docket tile has no root either, but it is no pin
    if (!t.root && t.source !== 'docket') {
      var pin = document.createElement('span');
      pin.className = 'tile-pin';
      pin.title = 'pinned link';
      pin.textContent = '□';
      ttl.appendChild(pin);
    }
    if (t.info) {
      var desc = document.createElement('div');
      desc.className = 'tile-desc';
      desc.textContent = t.info;
      lbl.appendChild(desc);
    }
    // an app whose weir.json nobody has ruled on is running sandboxed: show a
    // compact inline status pill inside the label column so it never collides
    // with the pin or menu buttons on any screen size.
    if (t.root && needsGrant[t.root]) {
      d.classList.add('ungranted');
      var warn = document.createElement('a');
      warn.className = 'tile-warn';
      warn.draggable = false;
      warn.href = '/apps/grubbery/permits?app=' + encodeURIComponent(t.root);
      warn.onclick = function(e) { e.stopPropagation(); };
      warn.title = 'WARNING: Outstanding permission requests. Interface may not function as expected.';
      warn.textContent = '⚠ Needs permissions';
      lbl.appendChild(warn);
    }
    if (t.suspended) {
      d.classList.add('suspended');
      var susp = document.createElement('span');
      susp.className = 'tile-suspended';
      susp.textContent = 'Suspended';
      lbl.appendChild(susp);
    }
    d.appendChild(lbl);

    var acts = document.createElement('div');
    acts.className = 'tile-actions';
    var wBadge = !(t.root && needsGrant[t.root]) && widgetData[t.name] && widgetData[t.name].badge;
    if (wBadge && wBadge.text) {
      var chip = document.createElement('span');
      chip.className = 'tile-chip' + toneClass(wBadge.tone);
      chip.textContent = String(wBadge.text);
      acts.appendChild(chip);
    }
    var pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = 'tile-pin-btn';
    pinBtn.draggable = false;
    pinBtn.innerHTML = PIN_SVG;
    pinBtn.onclick = function(e) { e.preventDefault(); e.stopPropagation(); togglePinTile(t.name); };
    acts.appendChild(pinBtn);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile-edit tile-menu-btn';
    btn.draggable = false;
    btn.title = isAppTile(t) ? 'App settings' : 'Tile settings';
    btn.setAttribute('aria-label', btn.title);
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
    btn.onclick = function(e) { e.preventDefault(); e.stopPropagation(); openTileMenu(d, btn, t.name); };
    acts.appendChild(btn);
    d.appendChild(acts);
    d.addEventListener('contextmenu', function(e) {
      e.preventDefault();
      e.stopPropagation();
      openTileMenu(d, btn, t.name, { x: e.clientX, y: e.clientY });
    });
    if (t.href && safeUrl(t.href)) {
      var a = document.createElement('a');
      a.className = 'tile-link';
      a.draggable = false;
      a.href = t.href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.onclick = function(e) {
        if (Date.now() < suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      };
      d.appendChild(a);
    }
    return d;
  }

  // suites: a desk is a thing in the launcher, not just a source of loose
  // tiles. One card per installed desk, drawn from the tile.json at the
  // root of its /code — the same card a peer sees of it in our storefront
  // — and clicking it opens the tiles that desk installed, in a row
  // beneath it. A desk whose apps are not up yet still gets a card, which
  // is how you find out you installed something that never started.
  var deskCards = [];
  var openSuite = null;
  // launcher preferences, kept on the ship (see +read-launcher). The page
  // never holds the defaults: what the endpoint answers IS the setting.
  var prefs = {};
  var prefFlushInFlight = false;
  var prefPendingPatch = null;
  function getPinned() { return tileLayout.cleanNames(prefs.pinned); }
  function getOrder() { return tileLayout.cleanNames(prefs.order); }
  function isTilePinned(name) { return tileLayout.isPinned(name, prefs.pinned); }
  var widgetData = {};  // tile name -> parsed widget.json payload
  var cmdQuery = '';
  var pendingWidgetRepaint = false;

  function applyTheme(theme) {
    var dark = theme === 'dark';
    if (typeof document !== 'undefined' && document.documentElement) {
      if (dark) document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
    }
    try { localStorage.setItem('grubbery-theme', dark ? 'dark' : 'light'); } catch (e) {}
  }
  function toggleTheme() {
    var isDark = typeof document !== 'undefined' && document.documentElement &&
      document.documentElement.getAttribute('data-theme') === 'dark';
    var next = isDark ? 'light' : 'dark';
    applyTheme(next);
    savePrefs({ theme: next });
  }
  // Today can be shut, which hands its height to the tile grid -- the
  // only thing that scrolls. The head stays either way, carrying a count
  // of what is waiting, so shutting it hides the cards and not the news.
  function bentoCollapsed() {
    return !!(prefs && prefs['bento-collapsed']);
  }
  function toggleBento() {
    var next = !bentoCollapsed();
    savePrefs({ 'bento-collapsed': next });
    renderBento();
  }
  var CMD_RESULT_LIMIT = 50;
  var cmdDropdownDismissed = false;
  var cmdResultItems = [];
  var cmdActiveIdx = 0;
  var cmdActiveKey = null;
  var cmdResultsSig = '';

  function cmdItemKey(item) {
    if (!item) return null;
    return item.kind === 'tile' ? ('tile:' + item.tile.name) : 'helper';
  }
  function hideCmdResults() {
    var box = document.getElementById('cmd-results');
    var inp = document.getElementById('cmd-input');
    cmdResultsSig = '';
    if (box) {
      box.style.display = 'none';
      box.innerHTML = '';
    }
    if (inp) {
      inp.setAttribute('aria-expanded', 'false');
      inp.removeAttribute('aria-activedescendant');
    }
  }
  function dismissCmdDropdown() {
    cmdDropdownDismissed = true;
    cmdActiveIdx = 0;
    cmdActiveKey = null;
    hideCmdResults();
  }
  function resetCmdSearch(refocus) {
    cmdQuery = '';
    cmdDropdownDismissed = false;
    cmdActiveIdx = 0;
    cmdActiveKey = null;
    var inp = document.getElementById('cmd-input');
    if (inp) {
      inp.value = '';
      if (refocus) inp.focus();
    }
    var clr = document.getElementById('cmd-clear');
    if (clr) clr.style.display = 'none';
    syncCmdBarHelperUI();
    renderCmdResults();
  }
  function clearCmdSearch() {
    resetCmdSearch(true);
  }
  function rankCmdMatch(t, ql) {
    var title = String(t.title || '').toLowerCase();
    if (title === ql) return 0;
    if (title.indexOf(ql) === 0) return 1;
    if (title.indexOf(' ' + ql) >= 0 || title.indexOf('-' + ql) >= 0) return 2;
    if (title.indexOf(ql) >= 0) return 3;
    return 4;
  }
  function getCmdMatches(query) {
    var q = String(query || '').trim();
    if (!q) return [];
    var ql = q.toLowerCase();
    var pinned = getPinned();
    var pinSet = {};
    for (var i = 0; i < pinned.length; i++) pinSet[pinned[i]] = true;
    var list = allTiles.filter(function(t) {
      if (t.hidden && !showingHidden) return false;
      return ((t.title || '') + ' ' + (t.info || '') + ' ' + (t.name || '')).toLowerCase().indexOf(ql) >= 0;
    });
    list.sort(function(a, b) {
      var ra = rankCmdMatch(a, ql), rb = rankCmdMatch(b, ql);
      if (ra !== rb) return ra - rb;
      var ua = tabOf(a) === 'utility' ? 1 : 0;
      var ub = tabOf(b) === 'utility' ? 1 : 0;
      if (ua !== ub) return ua - ub;
      var pa = pinSet[a.name] ? 0 : 1;
      var pb = pinSet[b.name] ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return String(a.title || a.name || '').localeCompare(String(b.title || b.name || ''));
    });
    return list.slice(0, CMD_RESULT_LIMIT);
  }
  function syncCmdResultsActive(scroll) {
    var box = document.getElementById('cmd-results');
    var inp = document.getElementById('cmd-input');
    cmdActiveKey = cmdItemKey(cmdResultItems[cmdActiveIdx]);
    if (!box) return;
    var opts = box.querySelectorAll('[data-cmd-idx]');
    for (var i = 0; i < opts.length; i++) {
      var on = Number(opts[i].dataset.cmdIdx) === cmdActiveIdx;
      opts[i].classList.toggle('is-active', on);
      opts[i].setAttribute('aria-selected', on ? 'true' : 'false');
      if (on && scroll && opts[i].scrollIntoView) {
        opts[i].scrollIntoView({ block: 'nearest' });
      }
    }
    if (inp) {
      if (cmdResultItems.length && !cmdDropdownDismissed && cmdQuery && !helperModalOpen()) {
        inp.setAttribute('aria-activedescendant', 'cmd-opt-' + cmdActiveIdx);
      } else {
        inp.removeAttribute('aria-activedescendant');
      }
    }
  }
  function buildCmdResultsSig(q, items) {
    var parts = [
      q,
      showingHidden ? '1' : '0',
      (helperStatus && helperStatus.ready) ? '1' : '0',
      helperNeedsTopup() ? '1' : '0',
      helperStatus ? helperStatus.balance_text : ''
    ];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.kind === 'tile') {
        var t = it.tile;
        parts.push('t:' + t.name + '\u0001' + (t.title || '') + '\u0001' + (t.info || '') +
          '\u0001' + (t.color || '') + '\u0001' + (t.image || '') + '\u0001' + it.href +
          '\u0001' + tabOf(t) + '\u0001' + (t.suspended ? '1' : '0') +
          '\u0001' + ((t.root && needsGrant[t.root]) ? '1' : '0'));
      } else {
        parts.push('h:' + it.mode + '\u0001' + it.query);
      }
    }
    return parts.join('\u0000');
  }
  function renderCmdResults() {
    var box = document.getElementById('cmd-results');
    var inp = document.getElementById('cmd-input');
    var q = String(cmdQuery || '').trim();
    if (!q) {
      cmdResultItems = [];
      cmdActiveIdx = 0;
      cmdActiveKey = null;
      hideCmdResults();
      return;
    }
    var qText = helperUtil.stripQuestionPrefix(q);
    var ready = !!(helperStatus && helperStatus.ready);
    var needsTopup = helperNeedsTopup();
    var canPrompt = (ready || needsTopup) && !!qText;
    var explicit = helperUtil.isExplicitQuestion(q);
    var tileMatches = explicit ? [] : getCmdMatches(q);
    var items = [];
    if (explicit && canPrompt) {
      items.push({ kind: 'helper', mode: ready ? 'ask' : 'topup', query: qText });
    } else {
      tileMatches.forEach(function(t) {
        items.push({
          kind: 'tile',
          tile: t,
          href: (t.href && safeUrl(t.href)) ? t.href : ''
        });
      });
      if (canPrompt) {
        items.push({ kind: 'helper', mode: ready ? 'ask' : 'topup', query: qText });
      }
    }
    cmdResultItems = items;
    var nextIdx = -1;
    if (cmdActiveKey) {
      for (var k = 0; k < items.length; k++) {
        if (cmdItemKey(items[k]) === cmdActiveKey) { nextIdx = k; break; }
      }
    }
    cmdActiveIdx = nextIdx >= 0 ? nextIdx : 0;
    cmdActiveKey = cmdItemKey(items[cmdActiveIdx]);

    var show = !cmdDropdownDismissed && !helperModalOpen();
    if (!box) return;
    if (!show) {
      hideCmdResults();
      return;
    }
    var nextSig = buildCmdResultsSig(q, items);
    if (nextSig === cmdResultsSig && box.style.display === '') {
      syncCmdResultsActive(false);
      return;
    }
    cmdResultsSig = nextSig;

    box.innerHTML = '';
    box.style.display = '';
    if (inp) inp.setAttribute('aria-expanded', 'true');

    if (!items.length) {
      var empty = document.createElement('div');
      empty.className = 'cmd-res-empty';
      empty.setAttribute('role', 'status');
      empty.textContent = (q === '?' && (ready || needsTopup))
        ? 'Type a question to ask Ship Helper\u2026'
        : ('No matching apps or utilities for \u201c' + q + '\u201d');
      box.appendChild(empty);
      if (inp) inp.removeAttribute('aria-activedescendant');
      return;
    }

    var tileItems = [];
    var helperItem = null;
    items.forEach(function(item, idx) {
      if (item.kind === 'tile') tileItems.push({ item: item, idx: idx });
      else helperItem = { item: item, idx: idx };
    });

    if (tileItems.length) {
      var listEl = document.createElement('div');
      listEl.className = 'cmd-res-list';
      tileItems.forEach(function(entry) {
        var item = entry.item, idx = entry.idx;
        var active = idx === cmdActiveIdx;
        var t = item.tile;
        var row = document.createElement(item.href ? 'a' : 'div');
        row.id = 'cmd-opt-' + idx;
        row.className = 'cmd-res-item' + (active ? ' is-active' : '') + (item.href ? '' : ' is-disabled');
        row.tabIndex = -1;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', active ? 'true' : 'false');
        if (!item.href) row.setAttribute('aria-disabled', 'true');
        row.dataset.cmdIdx = String(idx);
        row.dataset.tile = t.name;
        if (item.href) {
          row.href = item.href;
          row.target = '_blank';
          row.rel = 'noopener';
          row.addEventListener('click', function(e) {
            if (e && (e.ctrlKey || e.metaKey || e.shiftKey)) return;
            setTimeout(function() { resetCmdSearch(false); }, 0);
          });
        }
        row.addEventListener('mousemove', function() {
          if (cmdActiveIdx === idx) return;
          cmdActiveIdx = idx;
          syncCmdResultsActive(false);
        });
        var ico = document.createElement('span');
        ico.className = 'cmd-res-ico' + (isLightColor(t.color) ? ' light-bg' : '');
        ico.style.backgroundColor = t.color || '#333';
        var initSpan = document.createElement('span');
        initSpan.className = 'cmd-res-init';
        initSpan.setAttribute('aria-hidden', 'true');
        initSpan.textContent = ((t.title || t.name || '?').trim().charAt(0) || '?').toUpperCase();
        ico.appendChild(initSpan);
        if (t.image) {
          var img = document.createElement('img');
          img.src = t.image;
          img.alt = '';
          img.onload = function() { ico.classList.add('loaded'); };
          img.onerror = function() {
            this.style.display = 'none';
            ico.classList.remove('loaded');
          };
          ico.appendChild(img);
          if (img.complete && img.naturalWidth > 0) ico.classList.add('loaded');
        }
        row.appendChild(ico);

        var body = document.createElement('span');
        body.className = 'cmd-res-body';
        var ttl = document.createElement('span');
        ttl.className = 'cmd-res-title';
        ttl.textContent = t.title || t.name || '';
        body.appendChild(ttl);
        if (t.info) {
          var sub = document.createElement('span');
          sub.className = 'cmd-res-sub';
          sub.textContent = t.info;
          body.appendChild(sub);
        }
        row.appendChild(body);

        var meta = document.createElement('span');
        meta.className = 'cmd-res-meta';
        if (t.suspended) {
          var stag = document.createElement('span');
          stag.className = 'cmd-res-tag warn';
          stag.textContent = 'Suspended';
          meta.appendChild(stag);
        } else if (t.root && needsGrant[t.root]) {
          var wtag = document.createElement('span');
          wtag.className = 'cmd-res-tag warn';
          wtag.textContent = 'Permissions';
          meta.appendChild(wtag);
        }
        var ktag = document.createElement('span');
        ktag.className = 'cmd-res-tag';
        ktag.textContent = tabOf(t) === 'utility' ? 'Utility' : 'App';
        meta.appendChild(ktag);
        row.appendChild(meta);
        listEl.appendChild(row);
      });
      box.appendChild(listEl);
    }

    if (helperItem) {
      var hItem = helperItem.item, hIdx = helperItem.idx;
      var hActive = hIdx === cmdActiveIdx;
      var footEl = document.createElement('div');
      footEl.className = 'cmd-res-footer' + (tileItems.length ? ' has-list' : '');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'cmd-opt-' + hIdx;
      btn.className = 'cmd-res-item cmd-res-helper' + (hActive ? ' is-active' : '');
      btn.tabIndex = -1;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', hActive ? 'true' : 'false');
      btn.dataset.cmdIdx = String(hIdx);
      btn.addEventListener('click', function() { askFromCmdBar(); });
      btn.addEventListener('mousemove', function() {
        if (cmdActiveIdx === hIdx) return;
        cmdActiveIdx = hIdx;
        syncCmdResultsActive(false);
      });

      var hIco = document.createElement('span');
      hIco.className = 'cmd-res-ico is-helper';
      hIco.setAttribute('aria-hidden', 'true');
      hIco.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>';
      btn.appendChild(hIco);

      var hBody = document.createElement('span');
      hBody.className = 'cmd-res-body';
      var eye = document.createElement('span');
      eye.className = 'cmd-res-eyebrow';
      eye.textContent = hItem.mode === 'ask'
        ? 'Ship Helper'
        : ('Ship Helper \u00b7 Armillary ' + (helperStatus.balance_text || '$0.00'));
      hBody.appendChild(eye);

      var hTtl = document.createElement('span');
      hTtl.className = 'cmd-res-title';
      hTtl.textContent = hItem.mode === 'ask'
        ? ('Ask about \u201c' + hItem.query + '\u201d')
        : 'Top up Armillary to ask Ship Helper';
      hBody.appendChild(hTtl);

      var hSub = document.createElement('span');
      hSub.className = 'cmd-res-sub';
      hSub.textContent = hItem.mode === 'ask'
        ? (hIdx === 0
            ? 'Press Enter to ask your ship\u2019s system guide via Armillary'
            : 'Ask your ship\u2019s system guide via Armillary')
        : 'Your Armillary balance is empty. Add credit to unlock system help.';
      hBody.appendChild(hSub);
      btn.appendChild(hBody);

      var hMeta = document.createElement('span');
      hMeta.className = 'cmd-res-meta';
      var hTag = document.createElement('span');
      hTag.className = 'cmd-res-tag accent';
      hTag.textContent = hItem.mode === 'ask' ? 'Ask' : 'Top up';
      hMeta.appendChild(hTag);
      if (hItem.mode === 'ask' && hIdx > 0) {
        var hk = document.createElement('span');
        hk.className = 'cmd-res-kbd';
        hk.setAttribute('aria-hidden', 'true');
        hk.textContent = 'Shift+\u21b5';
        hMeta.appendChild(hk);
      }
      btn.appendChild(hMeta);
      footEl.appendChild(btn);
      box.appendChild(footEl);
    }

    if (inp) inp.setAttribute('aria-activedescendant', 'cmd-opt-' + cmdActiveIdx);
  }

  // -- Ship Helper (Armillary-backed system guide in the command bar) --
  var helperUtil = (function() {
    function stripQuestionPrefix(raw) {
      var s = String(raw || '').trim();
      if (s.charAt(0) === '?') s = s.slice(1).trim();
      return s;
    }
    function isExplicitQuestion(raw) {
      var s = String(raw || '').trim();
      return s.charAt(0) === '?' && stripQuestionPrefix(s).length > 0;
    }
    function formatMicroUsd(micro, free) {
      if (free) return 'Free (self-hosted)';
      var n = Number(micro);
      if (!isFinite(n) || n === 0) return '$0.00';
      var neg = n < 0;
      var mag = Math.abs(n);
      if (mag < 10000) return neg ? '-<$0.01' : '<$0.01';
      var cents = Math.floor((mag + 5000) / 10000);
      var dollars = Math.floor(cents / 100);
      var rem = cents % 100;
      var body = '$' + dollars + '.' + (rem < 10 ? '0' : '') + rem;
      return neg ? ('-' + body) : body;
    }
    function balanceTone(st) {
      if (!st) return 'empty';
      if (st.free) return 'free';
      var n = Number(st.balance_micro);
      if (!isFinite(n) || n <= 0) return 'empty';
      if (n < 250000) return 'low';
      return 'ok';
    }
    function escHtml(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
    function safeLinkUrl(u) {
      var s = String(u || '').replace(/[\u0000-\u0020]/g, '');
      if (!s || s.slice(0, 2) === '//') return false;
      return safeUrl(s);
    }
    function renderInline(raw) {
      var codeSlots = [];
      var withCodes = String(raw || '').replace(/`([^`\n]+)`/g, function(_, code) {
        var idx = codeSlots.length;
        codeSlots.push('<code>' + escHtml(code) + '</code>');
        return '\u0000C' + idx + '\u0000';
      });
      var linkSlots = [];
      var withLinks = withCodes.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function(_, label, href) {
        var idx = linkSlots.length;
        if (safeLinkUrl(href)) {
          var isExt = /^https?:/i.test(href);
          var attrs = isExt ? ' target="_blank" rel="noopener"' : '';
          linkSlots.push('<a href="' + escHtml(href) + '"' + attrs + '>' + escHtml(label) + '</a>');
        } else {
          linkSlots.push(escHtml(label));
        }
        return '\u0000L' + idx + '\u0000';
      });
      var out = escHtml(withLinks);
      out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      out = out.replace(/(^|[^\*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
      out = out.replace(/\u0000L(\d+)\u0000/g, function(_, i) { return linkSlots[+i] || ''; });
      out = out.replace(/\u0000C(\d+)\u0000/g, function(_, i) { return codeSlots[+i] || ''; });
      return out;
    }
    function renderBlocks(chunk) {
      var lines = String(chunk || '').replace(/\r\n/g, '\n').split('\n');
      var html = [];
      var i = 0;
      while (i < lines.length) {
        var line = lines[i];
        if (!line.trim()) { i++; continue; }
        var hm = /^(#{1,4})\s+(.+)$/.exec(line);
        if (hm) {
          var tag = hm[1].length <= 2 ? 'h3' : 'h4';
          html.push('<' + tag + '>' + renderInline(hm[2].trim()) + '</' + tag + '>');
          i++;
          continue;
        }
        if (/^\s*[-*]\s+/.test(line)) {
          var ul = [];
          while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
            ul.push('<li>' + renderInline(lines[i].replace(/^\s*[-*]\s+/, '')) + '</li>');
            i++;
          }
          html.push('<ul>' + ul.join('') + '</ul>');
          continue;
        }
        if (/^\s*\d+\.\s+/.test(line)) {
          var ol = [];
          while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
            ol.push('<li>' + renderInline(lines[i].replace(/^\s*\d+\.\s+/, '')) + '</li>');
            i++;
          }
          html.push('<ol>' + ol.join('') + '</ol>');
          continue;
        }
        var para = [];
        while (i < lines.length && lines[i].trim() &&
               !/^#{1,4}\s+/.test(lines[i]) &&
               !/^\s*[-*]\s+/.test(lines[i]) &&
               !/^\s*\d+\.\s+/.test(lines[i])) {
          para.push(renderInline(lines[i].trim()));
          i++;
        }
        html.push('<p>' + para.join('<br>') + '</p>');
      }
      return html.join('');
    }
    function renderMarkdown(md) {
      var text = String(md || '').replace(/\r\n/g, '\n');
      var parts = text.split(/```/);
      var out = [];
      for (var i = 0; i < parts.length; i++) {
        if (i % 2 === 1) {
          var code = parts[i].replace(/^[a-z0-9_+-]*\n/i, '');
          out.push('<pre><code>' + escHtml(code.replace(/\n$/, '')) + '</code></pre>');
        } else if (parts[i].trim()) {
          out.push(renderBlocks(parts[i]));
        }
      }
      return out.join('');
    }
    function parseDollarsToMicro(text) {
      var n = parseFloat(String(text == null ? '' : text).replace(/[$,\s]/g, ''));
      if (!isFinite(n) || n <= 0) return null;
      var m = Math.round(n * 1000000);
      return m > 0 ? m : null;
    }
    function webUrl(u) {
      return /^https?:\/\//i.test(String(u || '')) ? String(u) : '';
    }
    function extractTopupPlans(plans) {
      if (!Array.isArray(plans)) return [];
      return plans.filter(function(p) {
        return p && typeof p === 'object' && p.id && p.kind !== 'subscription' && Number(p.price) > 0;
      });
    }
    function buildPriorHistory(turns) {
      var out = [];
      var list = Array.isArray(turns) ? turns : [];
      for (var i = 0; i < list.length; i++) {
        var t = list[i];
        if (!t || t.error || t.failed) continue;
        if (t.role !== 'user' && t.role !== 'assistant') continue;
        if (!t.content) continue;
        if (out.length && out[out.length - 1].role === t.role) continue;
        if (!out.length && t.role !== 'user') continue;
        out.push({ role: t.role, content: t.content });
      }
      if (out.length && out[out.length - 1].role === 'user') out.pop();
      return out.slice(-8);
    }
    return {
      stripQuestionPrefix: stripQuestionPrefix,
      isExplicitQuestion: isExplicitQuestion,
      formatMicroUsd: formatMicroUsd,
      balanceTone: balanceTone,
      safeLinkUrl: safeLinkUrl,
      renderMarkdown: renderMarkdown,
      parseDollarsToMicro: parseDollarsToMicro,
      webUrl: webUrl,
      extractTopupPlans: extractTopupPlans,
      buildPriorHistory: buildPriorHistory
    };
  })();

  var helperStatus = {
    ready: false, configured: false, funded: false, free: false,
    balance_micro: 0, balance_text: '', mode: 'none', vendor: '', model: ''
  };
  var helperTurns = [];
  var helperBusy = false;
  var helperReqSeq = 0;
  var helperLastModel = '';
  var helperTopupOpen = false;
  var helperTopupRail = 'stripe';
  var helperTopupBusy = false;
  var helperTopupPlans = null;
  var helperTopupSeq = 0;
  var helperTopupTick = null;
  var helperTopupPoll = null;
  var helperPayWatchTimer = null;
  var HELPER_TOPUP_PRESETS = [5000000, 10000000, 25000000];
  function helperTabStyle() {
    var dark = typeof document !== 'undefined' && document.documentElement &&
      document.documentElement.getAttribute('data-theme') === 'dark';
    var fg = dark ? '#f0f2f7' : '#14161c';
    var bg = dark ? '#0f1116' : '#f5f4f0';
    var bad = dark ? '#f87171' : '#c23b2b';
    return '<style>body{margin:0;font:17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:' +
      fg + ';background:' + bg + '}div{max-width:32rem;margin:18vh auto;padding:0 1rem;text-align:center}.bad{color:' +
      bad + '}</style>';
  }

  function stopHelperTopupTimers() {
    helperTopupSeq++;
    helperTopupBusy = false;
    if (helperTopupTick) { clearInterval(helperTopupTick); helperTopupTick = null; }
    if (helperTopupPoll) { clearTimeout(helperTopupPoll); helperTopupPoll = null; }
    if (helperPayWatchTimer) { clearTimeout(helperPayWatchTimer); helperPayWatchTimer = null; }
  }

  function setHelperTopupStatus(text, tone, html) {
    var el = document.getElementById('helper-topup-status');
    if (!el) return;
    if (!text && !html) {
      el.style.display = 'none';
      el.textContent = '';
      el.className = 'helper-topup-status';
      return;
    }
    el.style.display = '';
    el.className = 'helper-topup-status' + (tone ? (' ' + tone) : '');
    if (html) el.innerHTML = html;
    else el.textContent = text;
  }

  function syncHelperTopupControls() {
    var box = document.getElementById('helper-topup');
    var btn = document.getElementById('helper-topup-btn');
    var canTopup = !!(helperStatus && helperStatus.configured && !helperStatus.free);
    if (!canTopup) helperTopupOpen = false;
    if (btn) {
      btn.style.display = canTopup ? '' : 'none';
      btn.classList.toggle('active', helperTopupOpen);
      btn.setAttribute('aria-expanded', helperTopupOpen ? 'true' : 'false');
    }
    if (box) box.style.display = (canTopup && helperTopupOpen) ? '' : 'none';
    var go = document.getElementById('helper-topup-go');
    var inp = document.getElementById('helper-topup-input');
    if (go) go.disabled = helperTopupBusy;
    if (inp) inp.disabled = helperTopupBusy;
    var presets = document.querySelectorAll('#helper-topup-presets .helper-preset');
    for (var i = 0; i < presets.length; i++) presets[i].disabled = helperTopupBusy;
  }

  function setHelperTopupRail(rail) {
    helperTopupRail = (rail === 'btcpay') ? 'btcpay' : 'stripe';
    var tabs = document.querySelectorAll('.helper-rail-tabs .helper-rail');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-rail') === helperTopupRail);
    }
  }

  function renderHelperTopupPresets() {
    var box = document.getElementById('helper-topup-presets');
    if (!box) return;
    box.innerHTML = '';
    var plans = helperUtil.extractTopupPlans(helperTopupPlans);
    plans.forEach(function(p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'helper-preset';
      b.disabled = helperTopupBusy;
      var priceTxt = helperUtil.formatMicroUsd(p.price, false);
      var credTxt = (p.credit && Number(p.credit) !== Number(p.price))
        ? ('<span class="helper-preset-sub">' + esc(helperUtil.formatMicroUsd(p.credit, false)) + ' credit</span>')
        : '';
      b.innerHTML = esc(p.name || priceTxt) + ' \u00b7 ' + esc(priceTxt) + credTxt;
      b.onclick = function() {
        startHelperTopup({ rail: helperTopupRail, plan: p.id }, priceTxt);
      };
      box.appendChild(b);
    });
    HELPER_TOPUP_PRESETS.forEach(function(micro) {
      var lbl = helperUtil.formatMicroUsd(micro, false);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'helper-preset';
      b.disabled = helperTopupBusy;
      b.textContent = lbl;
      b.onclick = function() {
        startHelperTopup({ rail: helperTopupRail, amount: micro }, lbl);
      };
      box.appendChild(b);
    });
  }

  function toggleHelperTopup(forceOpen) {
    if (!helperStatus || !helperStatus.configured || helperStatus.free) return;
    helperTopupOpen = (forceOpen === true) ? true : !helperTopupOpen;
    syncHelperTopupControls();
    if (!helperTopupOpen) return;
    renderHelperTopupPresets();
    if (helperTopupPlans === null) {
      helperTopupPlans = [];
      fetch('/apps/armillary/api/plans')
        .then(function(r) { return r.ok ? r.json() : []; })
        .then(function(list) {
          helperTopupPlans = Array.isArray(list) ? list : [];
          if (helperTopupOpen) renderHelperTopupPresets();
        })
        .catch(function() {});
    }
  }

  function submitHelperTopupCustom(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (helperTopupBusy) return;
    var inp = document.getElementById('helper-topup-input');
    if (!inp) return;
    var micro = helperUtil.parseDollarsToMicro(inp.value);
    if (!micro) {
      setHelperTopupStatus('Enter a dollar amount above zero.', 'bad');
      inp.focus();
      return;
    }
    var lbl = helperUtil.formatMicroUsd(micro, false);
    inp.value = '';
    startHelperTopup({ rail: helperTopupRail, amount: micro }, lbl);
  }

  function watchHelperPayment(nonce, amountLabel, seq) {
    var started = Date.now();
    var who = (helperStatus && helperStatus.vendor) || 'your vendor';
    function round() {
      if (seq !== helperTopupSeq) return;
      fetch('/apps/armillary/api/account?fresh=1')
        .then(function(r) { return r.ok ? r.json() : null; })
        .then(function(acct) {
          if (seq !== helperTopupSeq) return;
          if (acct && typeof acct === 'object' && typeof acct.balance === 'number') {
            helperStatus.balance_micro = acct.balance;
            helperStatus.balance_text = helperUtil.formatMicroUsd(acct.balance, !!acct.free);
            helperStatus.free = !!acct.free;
            helperStatus.funded = !acct.closed && (helperStatus.free || acct.balance > 0);
            helperStatus.ready = helperStatus.configured && helperStatus.funded;
            syncCmdBarHelperUI();
            updateHelperBalanceUI();
            if (cmdQuery) renderCmdResults();
            if (helperModalOpen()) renderHelperBody();
          }
          var row = (acct && acct.checkouts && acct.checkouts[nonce]) || {};
          var age = Date.now() - started;
          var amt = row.amount ? helperUtil.formatMicroUsd(row.amount, false) : amountLabel;
          if (row.status === 'paid') {
            setHelperTopupStatus('Payment received: ' + amt + ' added to your Armillary balance.', 'ok');
            return;
          }
          if (row.status === 'failed') {
            setHelperTopupStatus('The ' + amt + ' payment did not go through.', 'bad');
            return;
          }
          if (row.status === 'expired') {
            setHelperTopupStatus('The ' + amt + ' checkout expired before payment.', 'bad');
            return;
          }
          if (row.status === 'cancelled' || row.status === 'refused') {
            setHelperTopupStatus('Checkout was ' + row.status + '.', 'bad');
            return;
          }
          if (row.status === 'processing') {
            if (age > 2 * 3600000) return;
            setHelperTopupStatus('Bitcoin payment of ' + amt + ' seen; waiting for confirmations.');
          } else if (age > 15 * 60000) {
            setHelperTopupStatus('Stopped checking after 15 minutes. Open Armillary to see checkout status.');
            return;
          } else {
            setHelperTopupStatus('Waiting for your ' + amt + ' payment from ' + who + '. Balance updates automatically.');
          }
          helperPayWatchTimer = setTimeout(round, 10000);
        })
        .catch(function() {
          if (seq !== helperTopupSeq) return;
          if (Date.now() - started < 15 * 60000) {
            helperPayWatchTimer = setTimeout(round, 10000);
          }
        });
    }
    helperPayWatchTimer = setTimeout(round, 4000);
  }

  function startHelperTopup(body, amountLabel) {
    if (helperTopupBusy) return;
    stopHelperTopupTimers();
    var seq = helperTopupSeq;
    helperTopupBusy = true;
    syncHelperTopupControls();
    // Open the checkout tab inside the user's click so popup blockers allow it.
    var tab = null;
    try {
      tab = window.open('', '_blank');
      if (tab) { tab.opener = null; tab.document.title = 'Armillary Checkout'; }
    } catch (e) { tab = null; }
    var who = (helperStatus && helperStatus.vendor) || 'your vendor';
    var t0 = Date.now();
    var polls = 0;
    var curMsg = '';
    function paintTab(msg, bad, extraHtml) {
      if (!tab) return;
      try {
        tab.document.body.innerHTML = helperTabStyle() +
          '<div class="' + (bad ? 'bad' : '') + '">' + esc(msg) + (extraHtml || '') + '</div>';
      } catch (e) {}
    }
    function tell(msg, bad) {
      curMsg = bad ? '' : msg;
      var line = msg + (bad ? '' : (' (' + Math.round((Date.now() - t0) / 1000) + ' s)'));
      setHelperTopupStatus(line, bad ? 'bad' : '');
      paintTab(line, bad, bad ? '<p>You can close this tab.</p>' : '');
    }
    function finish() {
      if (helperTopupTick) { clearInterval(helperTopupTick); helperTopupTick = null; }
      helperTopupBusy = false;
      syncHelperTopupControls();
    }
    function fail(msg) {
      if (seq !== helperTopupSeq) return;
      tell(msg || 'Could not start checkout.', true);
      finish();
    }
    helperTopupTick = setInterval(function() {
      if (seq !== helperTopupSeq) { clearInterval(helperTopupTick); helperTopupTick = null; return; }
      if (curMsg) tell(curMsg, false);
    }, 1000);
    tell('Placing top-up order on your ship', false);
    var reqBody = Object.assign({}, body, { wait: false });
    fetch('/apps/armillary/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reqBody)
    })
      .then(function(r) {
        return r.json().catch(function() { return {}; }).then(function(d) {
          if (!r.ok) throw new Error((d && d.error && d.error.message) || ('Checkout failed (' + r.status + ')'));
          return d;
        });
      })
      .then(function(started) {
        if (seq !== helperTopupSeq) return;
        var nonce = started && started.nonce;
        if (!nonce) throw new Error('Armillary did not return a checkout order.');
        function poll() {
          if (seq !== helperTopupSeq) return;
          polls++;
          var url = '/apps/armillary/api/checkout/' + encodeURIComponent(nonce) + (polls % 2 ? '' : '?nudge=1');
          fetch(url)
            .then(function(r) {
              return r.json().catch(function() { return {}; }).then(function(d) {
                if (!r.ok) throw new Error((d && d.error && d.error.message) || ('Checkout check failed (' + r.status + ')'));
                return d;
              });
            })
            .then(function(p) {
              if (seq !== helperTopupSeq) return;
              if (p.phase === 'answered') {
                var payUrl = helperUtil.webUrl(p.url);
                if (!payUrl || p.status === 'refused' || p.status === 'unavailable') {
                  fail(who + ' refused the checkout: ' + (p.note || p.status || 'unavailable'));
                  return;
                }
                if (tab) {
                  paintTab('Checkout ready, opening it…', false, '');
                  tab.location.replace(payUrl);
                  setHelperTopupStatus('Checkout opened in a new tab. Waiting for payment confirmation.');
                } else {
                  setHelperTopupStatus('', '', 'Checkout ready: <a href="' + esc(payUrl) + '" target="_blank" rel="noopener">open checkout</a>');
                }
                finish();
                watchHelperPayment(nonce, amountLabel, seq);
                return;
              }
              if (Date.now() - t0 > 90000) {
                fail('No answer from ' + who + ' in 90 s. Check Armillary under Checkouts for the link.');
                return;
              }
              tell(p.phase === 'sent'
                ? ('Sent to ' + who + '; waiting for the checkout')
                : (p.phase === 'queued' ? ('Sending the order to ' + who) : 'Placing top-up order on your ship'), false);
              helperTopupPoll = setTimeout(poll, 1500);
            })
            .catch(function(err) { fail(err && err.message); });
        }
        poll();
      })
      .catch(function(err) { fail(err && err.message); });
  }

  function helperNeedsTopup() {
    return !!(helperStatus && helperStatus.configured && !helperStatus.funded && !helperStatus.free);
  }

  function helperModalOpen() {
    var hb = document.getElementById('helper-backdrop');
    return !!(hb && hb.classList.contains('open'));
  }

  function syncCmdBarHelperUI() {
    var inp = document.getElementById('cmd-input');
    var bar = document.getElementById('cmd-bar');
    var askBtn = document.getElementById('cmd-ask');
    var ready = !!(helperStatus && helperStatus.ready);
    var needsTopup = helperNeedsTopup();
    if (bar) bar.classList.toggle('helper-ready', ready);
    if (inp) {
      inp.placeholder = ready
        ? 'Jump to app, utility, or ask for help\u2026'
        : 'Jump to app or utility\u2026';
      inp.setAttribute('aria-label', ready
        ? 'Filter apps and utilities, or ask for help'
        : 'Filter apps and utilities');
    }
    if (askBtn) {
      var q = helperUtil.stripQuestionPrefix(cmdQuery);
      if (ready && q) {
        askBtn.textContent = 'Ask';
        askBtn.title = 'Ask Ship Helper (Shift+Enter)';
        askBtn.style.display = '';
      } else if (needsTopup && q) {
        askBtn.textContent = 'Top up';
        askBtn.title = 'Armillary balance is empty. Click to top up.';
        askBtn.style.display = '';
      } else {
        askBtn.style.display = 'none';
      }
    }
  }

  function updateHelperBalanceUI() {
    var pill = document.getElementById('helper-balance');
    var meta = document.getElementById('helper-meta');
    if (pill) {
      var hasInfo = !!(helperStatus && (helperStatus.configured || helperStatus.balance_text || helperStatus.free));
      if (hasInfo) {
        var tone = helperUtil.balanceTone(helperStatus);
        var label = helperStatus.free
          ? 'Armillary \u00b7 Free'
          : ('Armillary \u00b7 ' + (helperStatus.balance_text || helperUtil.formatMicroUsd(helperStatus.balance_micro, false)));
        pill.textContent = label;
        pill.className = 'helper-balance' +
          (tone === 'free' ? ' is-free' : (tone === 'low' ? ' is-low' : (tone === 'empty' ? ' is-empty' : '')));
        var detail = helperStatus.free
          ? 'Self-hosted Armillary inference (no charge)'
          : ('Armillary balance' + (helperStatus.vendor ? (' via ' + helperStatus.vendor) : '') + (helperStatus.mode && helperStatus.mode !== 'none' ? (' (' + helperStatus.mode + ')') : ''));
        pill.title = detail + ' (open Armillary)';
        pill.style.display = '';
      } else {
        pill.style.display = 'none';
      }
    }
    if (meta) {
      var mod = helperLastModel || (helperStatus && helperStatus.model) || '';
      var left = mod ? ('Model: ' + esc(mod)) : 'Powered by Armillary';
      meta.innerHTML = '<span>' + left + '</span><a href="/apps/armillary" target="_blank" rel="noopener">Manage in Armillary</a>';
    }
    syncHelperTopupControls();
  }

  function applyHelperStatus(st) {
    if (!st || typeof st !== 'object') return;
    helperStatus = {
      ready: !!st.ready,
      configured: !!st.configured,
      funded: !!st.funded,
      free: !!st.free,
      balance_micro: typeof st.balance_micro === 'number' ? st.balance_micro : 0,
      balance_text: typeof st.balance_text === 'string' ? st.balance_text : '',
      mode: typeof st.mode === 'string' ? st.mode : 'none',
      vendor: typeof st.vendor === 'string' ? st.vendor : '',
      model: typeof st.model === 'string' ? st.model : ''
    };
    syncCmdBarHelperUI();
    updateHelperBalanceUI();
    if (cmdQuery) renderCmdResults();
  }

  function loadHelperStatus() {
    return fetch('/apps/grubbery/helper/status')
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(st) { if (st) applyHelperStatus(st); })
      .catch(function() {});
  }

  function refreshArmillaryBalanceLive() {
    if (!helperStatus || helperStatus.free || !helperStatus.configured) return;
    fetch('/apps/armillary/api/account?fresh=1')
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(acct) {
        if (!acct || typeof acct !== 'object') return;
        if (typeof acct.balance === 'number') {
          helperStatus.balance_micro = acct.balance;
          helperStatus.balance_text = helperUtil.formatMicroUsd(acct.balance, !!acct.free);
          helperStatus.free = !!acct.free;
          helperStatus.funded = !acct.closed && (helperStatus.free || acct.balance > 0);
          helperStatus.ready = helperStatus.configured && helperStatus.funded;
          syncCmdBarHelperUI();
          updateHelperBalanceUI();
          if (cmdQuery) renderCmdResults();
        }
      })
      .catch(function() {});
  }

  function renderHelperBody() {
    var body = document.getElementById('helper-body');
    if (!body) return;
    body.innerHTML = '';
    helperTurns.forEach(function(t) {
      if (t.role === 'user') {
        var q = document.createElement('div');
        q.className = 'helper-turn-q';
        q.textContent = t.content;
        body.appendChild(q);
      } else if (t.error) {
        var err = document.createElement('div');
        err.className = 'helper-error';
        err.innerHTML = '<div>' + esc(t.content) + '</div>' +
          (t.emptyBalance
            ? '<div class="helper-error-actions"><button type="button" class="hdr-btn primary" onclick="toggleHelperTopup(true)">Top up now</button><a class="hdr-btn" href="/apps/armillary" target="_blank" rel="noopener">Open Armillary</a></div>'
            : '');
        body.appendChild(err);
      } else {
        var ans = document.createElement('div');
        ans.className = 'helper-turn-a';
        ans.innerHTML = helperUtil.renderMarkdown(t.content) +
          (t.truncated ? '<div class="helper-trunc-note">Response reached the length limit. Ask a follow-up to continue.</div>' : '');
        body.appendChild(ans);
      }
    });
    if (!helperTurns.length && !helperBusy && helperNeedsTopup()) {
      var note = document.createElement('div');
      note.className = 'helper-empty-note';
      note.textContent = 'Your Armillary balance is ' + (helperStatus.balance_text || '$0.00') +
        '. Top up above to ask Ship Helper questions.';
      body.appendChild(note);
    }
    if (helperBusy) {
      var ld = document.createElement('div');
      ld.className = 'helper-loading';
      var mod = (helperStatus && helperStatus.model) ? ('Asking ' + helperStatus.model + '\u2026') : 'Thinking\u2026';
      ld.innerHTML = '<div class="spinner"></div><span>' + esc(mod) + '</span>';
      body.appendChild(ld);
    }
    var fInp = document.getElementById('helper-followup');
    var fBtn = document.getElementById('helper-send');
    var disableAsk = helperBusy || !helperStatus.ready;
    if (fInp) fInp.disabled = disableAsk;
    if (fBtn) fBtn.disabled = disableAsk;
    body.scrollTop = body.scrollHeight;
  }

  function focusHelperModal(preferTopup) {
    var cmdInp = document.getElementById('cmd-input');
    if (cmdInp && document.activeElement === cmdInp) cmdInp.blur();
    if (preferTopup) {
      var tInp = document.getElementById('helper-topup-input');
      if (tInp && !tInp.disabled) { tInp.focus(); return; }
    }
    var panel = document.getElementById('helper-panel');
    if (panel) panel.focus();
  }

  function openHelper(question) {
    if (helperBusy) return;
    var q = helperUtil.stripQuestionPrefix(question);
    if (!q) return;
    if (helperNeedsTopup()) { openHelperTopup(q); return; }
    helperTurns = [];
    helperLastModel = '';
    var back = document.getElementById('helper-backdrop');
    if (back) back.classList.add('open');
    updateHelperBalanceUI();
    focusHelperModal(false);
    askHelper(q);
  }

  function openHelperTopup(pendingQuestion) {
    if (helperBusy) return;
    helperTurns = [];
    helperLastModel = '';
    var back = document.getElementById('helper-backdrop');
    if (back) back.classList.add('open');
    updateHelperBalanceUI();
    toggleHelperTopup(true);
    var fInp = document.getElementById('helper-followup');
    if (fInp && pendingQuestion) fInp.value = pendingQuestion;
    renderHelperBody();
    focusHelperModal(true);
  }

  function askFromCmdBar() {
    if (helperBusy) return;
    var q = helperUtil.stripQuestionPrefix(cmdQuery);
    if (!q) return;
    var ready = !!(helperStatus && helperStatus.ready);
    var needsTopup = helperNeedsTopup();
    if (!ready && !needsTopup) return;
    resetCmdSearch(false);
    if (ready) openHelper(q);
    else openHelperTopup(q);
  }

  function submitHelperFollowup(e) {
    if (e && e.preventDefault) e.preventDefault();
    var fInp = document.getElementById('helper-followup');
    if (!fInp || helperBusy || !helperStatus.ready) return;
    var q = helperUtil.stripQuestionPrefix(fInp.value);
    if (!q) return;
    fInp.value = '';
    askHelper(q);
  }

  function askHelper(question) {
    if (helperBusy) return;
    var prior = helperUtil.buildPriorHistory(helperTurns);
    var userTurn = { role: 'user', content: question };
    helperTurns.push(userTurn);
    helperBusy = true;
    var seq = ++helperReqSeq;
    renderHelperBody();
    fetch('/apps/grubbery/helper/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: question, history: prior })
    })
      .then(function(r) {
        return r.json().catch(function() { return {}; }).then(function(data) {
          return { ok: r.ok, statusCode: r.status, data: data || {} };
        });
      })
      .then(function(res) {
        if (seq !== helperReqSeq) return;
        helperBusy = false;
        if (res.data.status) applyHelperStatus(res.data.status);
        if (res.ok && res.data.answer) {
          if (res.data.model) helperLastModel = res.data.model;
          helperTurns.push({
            role: 'assistant',
            content: res.data.answer,
            truncated: !!res.data.truncated
          });
          updateHelperBalanceUI();
          refreshArmillaryBalanceLive();
        } else {
          userTurn.failed = true;
          helperTurns.push({
            role: 'assistant',
            content: res.data.error || ('Helper request failed (' + res.statusCode + ').'),
            error: true,
            emptyBalance: res.statusCode === 402
          });
        }
        renderHelperBody();
        var fInp = document.getElementById('helper-followup');
        if (fInp && !fInp.disabled) fInp.focus();
      })
      .catch(function() {
        if (seq !== helperReqSeq) return;
        helperBusy = false;
        userTurn.failed = true;
        helperTurns.push({
          role: 'assistant',
          content: 'Could not reach your ship to answer that question.',
          error: true
        });
        renderHelperBody();
      });
  }

  function closeHelper(e) {
    if (e.target === document.getElementById('helper-backdrop')) closeHelperNow();
  }

  function closeHelperNow() {
    helperReqSeq++;
    helperBusy = false;
    helperTurns = [];
    // Keep any active checkout poll or payment watch alive so closing the
    // dialog while paying in another tab still opens checkout and updates balance.
    helperTopupOpen = false;
    syncHelperTopupControls();
    var back = document.getElementById('helper-backdrop');
    if (back) back.classList.remove('open');
    var fInp = document.getElementById('helper-followup');
    if (fInp) fInp.value = '';
  }
  function paintUtilitiesDock() {
    var dock = document.getElementById('utilities-dock');
    var strip = document.getElementById('utilities-strip');
    if (!dock || !strip) return;
    if (showingHidden) {
      dock.style.display = 'none';
      return;
    }
    var utils = allTiles.filter(function(t) {
      return !t.hidden && tabOf(t) === 'utility';
    });
    if (!utils.length) {
      dock.style.display = 'none';
      return;
    }
    var grouped = tileLayout.partitionAndOrder(utils, getPinned(), getOrder());
    var ordered = grouped.pinned.concat(grouped.unpinned);
    dock.style.display = '';
    strip.innerHTML = '';
    ordered.forEach(function(t) {
      var card = document.createElement('div');
      card.className = 'util-pill' + (t.suspended ? ' suspended' : '');
      card.dataset.tile = t.name;
      card.title = t.info || t.title || t.name;
      var ico = document.createElement('span');
      ico.className = 'util-pill-ico';
      if (t.color) ico.style.backgroundColor = t.color;
      if (t.image) {
        var img = document.createElement('img');
        img.src = t.image;
        img.alt = '';
        img.onerror = function() {
          this.style.display = 'none';
          ico.textContent = ((t.title || t.name || '?').trim().charAt(0) || '?').toUpperCase();
        };
        ico.appendChild(img);
      } else {
        ico.textContent = ((t.title || t.name || '?').trim().charAt(0) || '?').toUpperCase();
      }
      card.appendChild(ico);
      var body = document.createElement('div');
      body.className = 'util-pill-body';
      var ttl = document.createElement('div');
      ttl.className = 'util-pill-title';
      ttl.textContent = t.title || t.name;
      body.appendChild(ttl);
      if (t.suspended) {
        var stag = document.createElement('span');
        stag.className = 'util-pill-tag';
        stag.textContent = 'Suspended';
        body.appendChild(stag);
      } else if (t.info) {
        var inf = document.createElement('div');
        inf.className = 'util-pill-info';
        inf.textContent = t.info;
        body.appendChild(inf);
      }
      card.appendChild(body);
      if (t.href && safeUrl(t.href)) {
        var a = document.createElement('a');
        a.className = 'util-pill-link';
        a.href = t.href;
        a.target = '_blank';
        a.rel = 'noopener';
        a.setAttribute('aria-label', (t.title || t.name) + (t.suspended ? ' (Suspended)' : ''));
        card.appendChild(a);
      }
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'util-pill-menu tile-menu-btn';
      btn.title = isAppTile(t) ? 'App settings' : 'Tile settings';
      btn.setAttribute('aria-label', btn.title);
      btn.setAttribute('aria-haspopup', 'menu');
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
      btn.onclick = function(e) { e.preventDefault(); e.stopPropagation(); openTileMenu(card, btn, t.name); };
      card.appendChild(btn);
      card.addEventListener('contextmenu', function(e) {
        e.preventDefault();
        e.stopPropagation();
        openTileMenu(card, btn, t.name, { x: e.clientX, y: e.clientY });
      });
      strip.appendChild(card);
    });
  }
  function updateClock() {
    var el = document.getElementById('ship-date');
    if (!el) return;
    try {
      var now = new Date();
      var day = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
      var tm = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      el.textContent = day + ' \u00b7 ' + tm;
    } catch (e) {}
  }
  function parseProfileHex(raw) {
    if (typeof raw !== 'string') return '';
    var s = raw.trim();
    if (/^0x/i.test(s)) {
      var hx = s.slice(2).replace(/\./g, '');
      if (!/^[0-9a-f]{1,6}$/i.test(hx)) return '';
      while (hx.length < 6) hx = '0' + hx;
      return '#' + hx;
    }
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
    if (/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return '#' + s;
    return '';
  }
  function profileField(obj, key) {
    if (!obj || typeof obj !== 'object') return '';
    var v = obj[key];
    if (typeof v === 'string') return v.trim();
    if (v && typeof v === 'object' && typeof v.value === 'string') return v.value.trim();
    return '';
  }
  function renderShipAvatar(profile) {
    var box = document.getElementById('ship-avatar');
    if (!box) return;
    profile = profile || {};
    var avatar = profile.avatar || '';
    var color = parseProfileHex(profile.color || '');
    var label = (profile.nickname || profShip || '').replace(/^~/, '').trim();
    var chars = label ? Array.from(label) : [];
    var initial = chars.length ? chars[0].toUpperCase() : '~';
    box.innerHTML = '';
    if (color) {
      box.style.backgroundColor = color;
      box.style.color = isLightColor(color) ? '#14161c' : '#ffffff';
    } else {
      box.style.backgroundColor = '';
      box.style.color = '';
    }
    var fb = document.createElement('span');
    fb.id = 'ship-avatar-fallback';
    fb.className = 'brand-avatar-fallback';
    fb.setAttribute('aria-hidden', 'true');
    fb.textContent = initial;
    if (avatar && safeUrl(avatar)) {
      var img = document.createElement('img');
      img.referrerPolicy = 'no-referrer';
      img.src = avatar;
      img.alt = '';
      img.onerror = function() {
        if (this.parentNode !== box) return;
        this.remove();
        box.appendChild(fb);
      };
      box.appendChild(img);
    } else {
      box.appendChild(fb);
    }
  }
  function loadShipAvatar() {
    var readContactsSelf = function() {
      return fetch('/~/scry/contacts/v1/self.json')
        .then(function(r) { return r.ok ? r.json() : null; })
        .catch(function() { return null; })
        .then(function(c) {
          if (c && typeof c === 'object') return c;
          return fetch('/~/scry/contacts/self.json')
            .then(function(r) { return r.ok ? r.json() : null; })
            .catch(function() { return null; });
        });
    };
    return Promise.all([
      fetch('/grubbery/contacts/api/facets')
        .then(function(r) { return r.ok ? r.json() : null; })
        .catch(function() { return null; }),
      readContactsSelf()
    ]).then(function(res) {
      var facets = res[0] || {};
      var pub = (facets && typeof facets === 'object' && facets['/public']) || {};
      var self = res[1] || {};
      var avatar = profileField(pub, 'avatar') || profileField(pub, 'image') || profileField(pub, 'picture') ||
        profileField(self, 'avatar');
      var color = profileField(pub, 'color') || profileField(self, 'color');
      var nickname = profileField(pub, 'nickname') || profileField(self, 'nickname');
      renderShipAvatar({ avatar: avatar, color: color, nickname: nickname });
    }).catch(function() {
      renderShipAvatar({});
    });
  }
  function loadHeaderMeta() {
    updateClock();
    setInterval(updateClock, 60000);
    fetch('/apps/grubbery/profile.json')
      .then(function(r) { return r.json(); })
      .then(function(p) {
        var ship = (p && p.ship) || '';
        if (!ship) return;
        profShip = ship;
        meShip = ship;
        var el = document.getElementById('ship-patp');
        if (el) el.textContent = ship;
        meShipShow();
        var fb = document.getElementById('ship-avatar-fallback');
        if (fb && fb.textContent === '~') {
          var ch = ship.replace(/^~/, '').trim().charAt(0);
          if (ch) fb.textContent = ch.toUpperCase();
        }
        renderBento();
      })
      .catch(function() {});
    loadShipAvatar();
  }
  function isCalendarTile(t) {
    if (!t || t.hidden || t.suspended || t.widget) return false;
    if (t.root && needsGrant[t.root]) return false;
    if (!t.href || !sameOriginUrl(t.href)) return false;
    var base = String(t.href).replace(/[?#].*$/, '').replace(/\/+$/, '');
    if (/\/calendar$/i.test(base)) return true;
    return /(^|\/)calendar(\.json)?$/i.test(String(t.name || ''));
  }
  function formatClockTime(ms) {
    try {
      return new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }
  function buildCalendarWidget(res, nowMs, baseHref) {
    var rows = Array.isArray(res) ? res : (res && Array.isArray(res.rows) ? res.rows : null);
    if (!rows) return null;
    var now = new Date(nowMs);
    var dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    var dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime();
    var todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    var tomorrowUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    var items = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || typeof r !== 'object') continue;
      var cat = String(r.cat || '');
      if (cat === 'todo' && r.done) continue;
      var l = typeof r.l === 'number' ? r.l : (typeof r.start === 'number' ? r.start : null);
      var end = typeof r.r === 'number' ? r.r : (typeof r.end === 'number' ? r.end : l);
      if (l == null) continue;
      var allDay = !!(r.all || cat === 'allday' || cat === 'date');
      var effectiveEnd = (end != null && end > l) ? end : (l + 1);
      if (allDay) {
        if (effectiveEnd <= todayUtc || l >= tomorrowUtc) continue;
      } else {
        if (effectiveEnd <= dayStart || l >= dayEnd) continue;
      }
      var m = (r.meta && typeof r.meta === 'object') ? r.meta : {};
      var title = (typeof m.name === 'string' && m.name.trim()) ? m.name.trim()
        : ((typeof r.name === 'string' && r.name.trim()) ? r.name.trim() : '(untitled)');
      var loc = (typeof m.location === 'string' && m.location.trim()) ? m.location.trim() : '';
      var isTodo = cat === 'todo';
      var isNow = !allDay && !isTodo && l <= nowMs && (end != null ? end > nowMs : false);
      var isUpcoming = !allDay && !isTodo && l > nowMs;
      var isPast = !allDay && !isTodo && !isNow && !isUpcoming;
      items.push({
        title: title,
        loc: loc,
        l: l,
        r: end,
        allDay: allDay,
        isTodo: isTodo,
        isNow: isNow,
        isUpcoming: isUpcoming,
        isPast: isPast
      });
    }
    items.sort(function(a, b) {
      var rank = function(x) {
        if (x.isNow) return 0;
        if (x.isUpcoming) return 1;
        if (x.allDay) return 2;
        if (x.isTodo) return 3;
        return 4;
      };
      var ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      return a.l - b.l;
    });
    if (!items.length) {
      return {
        stat: 'Clear today',
        empty: 'Nothing scheduled for today.'
      };
    }
    var active = items.filter(function(x) { return !x.isPast; });
    var count = items.length;
    var stat = count === 1 ? '1 today' : (count + ' today');
    var highlight = null;
    var badge = null;
    var rest = items;
    if (active.length && !active[0].isTodo) {
      var top = active[0];
      var timeStr = top.allDay ? 'All day'
        : (formatClockTime(top.l) + (top.r && top.r > top.l ? (' \u2013 ' + formatClockTime(top.r)) : ''));
      highlight = {
        eyebrow: top.isNow ? 'NOW' : (top.allDay ? 'TODAY' : 'UP NEXT'),
        meta: timeStr,
        title: top.title,
        subtitle: top.loc || ''
      };
      badge = {
        text: top.isNow ? 'Now' : (top.allDay ? stat : formatClockTime(top.l)),
        tone: top.isNow ? 'green' : 'accent'
      };
      rest = items.filter(function(x) { return x !== top; });
    } else {
      badge = { text: stat, tone: active.length ? 'amber' : 'muted' };
    }
    var listItems = rest.slice(0, 3).map(function(x) {
      return {
        title: x.title,
        subtitle: x.loc || (x.allDay ? 'All day' : (x.isTodo ? 'Todo' : '')),
        meta: x.allDay ? 'All day' : (x.isTodo ? 'Todo' : formatClockTime(x.l)),
        tone: x.isNow ? 'green' : (x.isUpcoming ? 'accent' : (x.isTodo ? 'amber' : 'muted')),
        href: baseHref || ''
      };
    });
    var out = { stat: stat, badge: badge };
    if (highlight) out.highlight = highlight;
    if (listItems.length) out.items = listItems;
    return out;
  }
  function scheduleWidgetRepaint() {
    if (dragState) {
      pendingWidgetRepaint = true;
      return;
    }
    paintTiles();
  }
  function loadWidgets() {
    var pruned = false;
    Object.keys(widgetData).forEach(function(name) {
      var t = tileData[name];
      if (!t || t.hidden || t.suspended || (t.root && needsGrant[t.root])) {
        delete widgetData[name];
        tileEls[name] = null;
        pruned = true;
      }
    });
    if (pruned) scheduleWidgetRepaint();
    var targets = allTiles.filter(function(t) {
      return !t.hidden && !t.suspended && t.widget && sameOriginUrl(t.widget) && !(t.root && needsGrant[t.root]);
    });
    var calTargets = allTiles.filter(isCalendarTile);
    if (!targets.length && !calTargets.length) return;
    targets.forEach(function(t) {
      fetch(t.widget, { redirect: 'error' })
        .then(function(r) { return r.ok ? r.json() : null; })
        .then(function(data) {
          var clean = sanitizeWidgetData(data);
          if (!clean) {
            if (Object.prototype.hasOwnProperty.call(widgetData, t.name)) {
              delete widgetData[t.name];
              tileEls[t.name] = null;
              scheduleWidgetRepaint();
            }
            return;
          }
          if (JSON.stringify(clean) === JSON.stringify(widgetData[t.name])) return;
          widgetData[t.name] = clean;
          tileEls[t.name] = null;
          scheduleWidgetRepaint();
        })
        .catch(function() {
          if (Object.prototype.hasOwnProperty.call(widgetData, t.name)) {
            delete widgetData[t.name];
            tileEls[t.name] = null;
            scheduleWidgetRepaint();
          }
        });
    });
    if (calTargets.length) {
      var now = new Date();
      var localFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
      var localTo = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime();
      var utcFrom = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      var utcTo = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      var fromMs = Math.min(localFrom, utcFrom);
      var toMs = Math.max(localTo, utcTo);
      calTargets.forEach(function(t) {
        var base = String(t.href).replace(/[?#].*$/, '').replace(/\/+$/, '');
        var url = base + '/window.json?from=' + fromMs + '&to=' + toMs;
        if (!sameOriginUrl(url)) return;
        fetch(url, { redirect: 'error' })
          .then(function(r) { return r.ok ? r.json() : null; })
          .then(function(res) {
            var built = buildCalendarWidget(res, Date.now(), t.href);
            var clean = sanitizeWidgetData(built);
            if (!clean) {
              if (Object.prototype.hasOwnProperty.call(widgetData, t.name)) {
                delete widgetData[t.name];
                tileEls[t.name] = null;
                scheduleWidgetRepaint();
              }
              return;
            }
            if (JSON.stringify(clean) === JSON.stringify(widgetData[t.name])) return;
            widgetData[t.name] = clean;
            tileEls[t.name] = null;
            scheduleWidgetRepaint();
          })
          .catch(function() {});
      });
    }
  }
  function makeBentoCard(opts) {
    var card = document.createElement('article');
    card.className = 'bento-card ' + (opts.col || 'col-4') + (opts.extraClass ? ' ' + opts.extraClass : '');
    var head = document.createElement('div');
    head.className = 'bento-head';
    var trow = document.createElement('div');
    trow.className = 'bento-title-row';
    if (opts.iconBg || opts.iconImg || opts.iconText) {
      var ico = document.createElement('span');
      ico.className = 'bento-icon';
      if (opts.iconBg) {
        ico.style.backgroundColor = opts.iconBg;
        if (isLightColor(opts.iconBg)) ico.style.color = '#16181f';
      }
      if (opts.iconImg) {
        var im = document.createElement('img');
        im.src = opts.iconImg;
        im.alt = '';
        im.onerror = function() {
          this.style.display = 'none';
          ico.textContent = opts.iconText || '';
        };
        ico.appendChild(im);
      } else {
        ico.textContent = opts.iconText || '';
      }
      trow.appendChild(ico);
    }
    var ttl = document.createElement('span');
    ttl.className = 'bento-title';
    ttl.textContent = opts.title || '';
    trow.appendChild(ttl);
    if (opts.stat) {
      var st = document.createElement('span');
      st.className = 'bento-stat';
      st.textContent = '\u00b7 ' + opts.stat;
      trow.appendChild(st);
    }
    head.appendChild(trow);
    if (opts.actionLabel) {
      var act;
      if (opts.actionHref && safeUrl(opts.actionHref)) {
        act = document.createElement('a');
        act.href = opts.actionHref;
        if (opts.actionBlank) { act.target = '_blank'; act.rel = 'noopener'; }
      } else {
        act = document.createElement('button');
        act.type = 'button';
        if (opts.onAction) act.onclick = opts.onAction;
      }
      act.className = 'bento-link';
      act.textContent = opts.actionLabel;
      head.appendChild(act);
    }
    card.appendChild(head);
    return card;
  }
  function renderAppWidgetCard(tile, w, col) {
    w = (w && typeof w === 'object') ? w : {};
    var card = makeBentoCard({
      col: col,
      title: tile.title || tile.name,
      stat: typeof w.stat === 'string' ? w.stat : '',
      iconBg: tile.color || '#5b46c4',
      iconImg: tile.image || '',
      iconText: ((tile.title || tile.name || '?').charAt(0) || '?').toUpperCase(),
      actionLabel: (tile.title || 'Open') + ' \u2192',
      actionHref: tile.href || '',
      actionBlank: true
    });
    if (w.highlight && typeof w.highlight === 'object') {
      var hl = document.createElement('div');
      hl.className = 'bento-highlight';
      if (w.highlight.eyebrow || w.highlight.meta) {
        var top = document.createElement('div');
        top.className = 'bento-hl-top';
        var ey = document.createElement('span'); ey.textContent = w.highlight.eyebrow || '';
        var mt = document.createElement('span'); mt.textContent = w.highlight.meta || '';
        top.appendChild(ey); top.appendChild(mt);
        hl.appendChild(top);
      }
      var ht = document.createElement('div'); ht.className = 'bento-hl-title'; ht.textContent = w.highlight.title || '';
      hl.appendChild(ht);
      if (w.highlight.subtitle) {
        var hs = document.createElement('div'); hs.className = 'bento-hl-sub'; hs.textContent = w.highlight.subtitle;
        hl.appendChild(hs);
      }
      card.appendChild(hl);
    }
    if (Array.isArray(w.items) && w.items.length) {
      var validItems = w.items.filter(function(it) { return it && typeof it === 'object'; }).slice(0, 3);
      if (validItems.length) {
        var list = document.createElement('div');
        list.className = 'bento-list';
        validItems.forEach(function(it) {
          var hasHref = !!(it.href && safeUrl(it.href));
          var row = document.createElement(hasHref ? 'a' : 'div');
          row.className = 'bento-row';
          if (hasHref) { row.href = it.href; row.target = '_blank'; row.rel = 'noopener'; }
          var dot = document.createElement('span');
          dot.className = 'bento-dot' + toneClass(it.tone);
          row.appendChild(dot);
          var body = document.createElement('div');
          body.className = 'bento-row-body';
          var rt = document.createElement('div'); rt.className = 'bento-row-title'; rt.textContent = it.title || '';
          body.appendChild(rt);
          if (it.subtitle) {
            var rs = document.createElement('div'); rs.className = 'bento-row-sub'; rs.textContent = it.subtitle;
            body.appendChild(rs);
          }
          row.appendChild(body);
          if (it.tag) {
            var tg = document.createElement('span');
            tg.className = 'bento-tag' + toneClass(it.tone);
            tg.textContent = String(it.tag);
            row.appendChild(tg);
          } else if (it.meta || it.time) {
            var rm = document.createElement('span');
            rm.className = 'bento-row-meta';
            rm.textContent = String(it.meta || it.time);
            row.appendChild(rm);
          }
          list.appendChild(row);
        });
        card.appendChild(list);
      }
    }
    if (Array.isArray(w.metrics) && w.metrics.length) {
      var validMetrics = w.metrics.filter(function(m) { return m && typeof m === 'object'; }).slice(0, 4);
      if (validMetrics.length) {
        var mg = document.createElement('div');
        mg.className = 'bento-metrics';
        validMetrics.forEach(function(m) {
          var box = document.createElement('div');
          box.className = 'bento-metric';
          var mv = document.createElement('div'); mv.className = 'bento-metric-val'; mv.textContent = String(m.value != null ? m.value : '');
          var ml = document.createElement('div'); ml.className = 'bento-metric-lab'; ml.textContent = String(m.label || '');
          box.appendChild(mv); box.appendChild(ml);
          if (typeof m.progress === 'number') {
            var bar = document.createElement('div'); bar.className = 'bento-progress';
            var fill = document.createElement('div'); fill.className = 'bento-progress-fill';
            fill.style.width = Math.max(0, Math.min(100, m.progress)) + '%';
            bar.appendChild(fill);
            box.appendChild(bar);
          }
          mg.appendChild(box);
        });
        card.appendChild(mg);
      }
    }
    if (typeof w.empty === 'string' && w.empty && !w.highlight && !(Array.isArray(w.items) && w.items.length) && !(Array.isArray(w.metrics) && w.metrics.length)) {
      var em = document.createElement('div');
      em.className = 'bento-empty';
      em.textContent = w.empty;
      card.appendChild(em);
    }
    return card;
  }
  function buildDashboardInboxRow(item, tiles) {
    var md = (item && item.metadata) || {};
    var kind = inboxUtil.classify(item);
    var appInfo = inboxUtil.resolveApp(item, tiles);
    var copy = inboxUtil.formatCopy(item, kind, appInfo);

    var wrap = document.createElement('div');
    wrap.className = 'inbox-row kind-' + kind;
    wrap.dataset.noteId = String(item.id || '');
    wrap.dataset.kind = kind;

    var main = document.createElement('button');
    main.type = 'button';
    main.className = 'bento-row inbox-row-main';
    main.onclick = function(e) {
      if (item.ask) {
        if (md.url && safeUrl(md.url)) location.href = md.url;
        else openBell(e);
        return;
      }
      if (md.url && safeUrl(md.url)) {
        bellAck(item.id);
        window.open(md.url, '_blank', 'noopener');
      } else {
        openBell(e);
      }
    };
    main.appendChild(inboxUtil.createIconEl(appInfo, kind));

    var rb = document.createElement('div');
    rb.className = 'bento-row-body';

    var top = document.createElement('div');
    top.className = 'inbox-row-top';
    var rt = document.createElement('span');
    rt.className = 'bento-row-title';
    rt.textContent = copy.title;
    top.appendChild(rt);
    if (copy.badge) {
      var bdg = document.createElement('span');
      bdg.className = 'inbox-badge is-' + kind;
      bdg.textContent = copy.badge;
      top.appendChild(bdg);
    }
    if (copy.time) {
      var tm = document.createElement('span');
      tm.className = 'bento-row-meta';
      tm.textContent = copy.time;
      top.appendChild(tm);
    }
    rb.appendChild(top);

    if (copy.subtitle) {
      var rs = document.createElement('div');
      rs.className = 'bento-row-sub';
      rs.textContent = copy.subtitle;
      rb.appendChild(rs);
    }
    main.appendChild(rb);
    wrap.appendChild(main);

    var acts = document.createElement('div');
    acts.className = 'inbox-row-acts';

    if (item.ask) {
      var rev = document.createElement('a');
      rev.className = 'inbox-act inbox-act-review';
      rev.dataset.action = 'review';
      rev.href = (md.url && safeUrl(md.url)) ? md.url : '/apps/grubbery/permits';
      rev.textContent = 'Review';
      acts.appendChild(rev);
    } else {
      var readBtn = document.createElement('button');
      readBtn.type = 'button';
      readBtn.className = 'inbox-act inbox-act-read';
      readBtn.dataset.action = 'read';
      readBtn.title = 'Mark as read';
      readBtn.setAttribute('aria-label', 'Mark as read');
      readBtn.innerHTML = INBOX_SVGS.check + '<span class="inbox-act-lbl">Mark as read</span>';
      readBtn.onclick = function(e) { e.stopPropagation(); bellAck(item.id); };
      acts.appendChild(readBtn);

      var clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'inbox-act inbox-act-clear';
      clearBtn.dataset.action = 'clear';
      clearBtn.title = 'Clear';
      clearBtn.setAttribute('aria-label', 'Clear');
      clearBtn.innerHTML = INBOX_SVGS.clear + '<span class="inbox-act-lbl">Clear</span>';
      clearBtn.onclick = function(e) { e.stopPropagation(); bellClear(item.id); };
      acts.appendChild(clearBtn);
    }

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'inbox-act inbox-act-close';
    closeBtn.dataset.action = 'close';
    closeBtn.title = 'Close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.innerHTML = INBOX_SVGS.close;
    closeBtn.onclick = function(e) { e.stopPropagation(); inboxCloseItem(item.id); };
    acts.appendChild(closeBtn);

    wrap.appendChild(acts);
    return wrap;
  }

  function renderDashboardInboxCard(spec, col, tiles) {
    var dmCount = spec.items.filter(function(x) { return inboxUtil.classify(x) === 'dm'; }).length;
    var stat = '';
    if (dmCount && spec.items.length > dmCount) {
      stat = dmCount + ' DM' + (dmCount === 1 ? '' : 's') + ' \u00b7 ' + spec.items.length + ' total';
    } else if (dmCount) {
      stat = dmCount + ' DM' + (dmCount === 1 ? '' : 's');
    } else if (spec.unread.length) {
      stat = spec.unread.length + ' unread';
    } else {
      stat = spec.asks.length + ' pending';
    }

    var ic = makeBentoCard({
      col: col,
      extraClass: 'bento-inbox' + (dmCount ? ' has-dms' : ''),
      title: 'Inbox',
      stat: stat
    });

    var head = ic.querySelector('.bento-head');
    var trow = ic.querySelector('.bento-title-row');
    if (trow) {
      var ico = document.createElement('span');
      ico.className = 'bento-icon bento-inbox-ico';
      ico.innerHTML = INBOX_SVGS.inbox;
      trow.insertBefore(ico, trow.firstChild);
    }

    if (head) {
      var headActs = document.createElement('div');
      headActs.className = 'inbox-head-acts';
      if (spec.unread.length) {
        var ackAll = document.createElement('button');
        ackAll.type = 'button';
        ackAll.className = 'bento-link inbox-head-btn';
        ackAll.dataset.action = 'read-all';
        ackAll.textContent = spec.unread.length === 1 ? 'Mark as read' : 'Mark all read';
        ackAll.onclick = function(e) { e.stopPropagation(); bellAckAll(); };
        headActs.appendChild(ackAll);

        var clrAll = document.createElement('button');
        clrAll.type = 'button';
        clrAll.className = 'bento-link inbox-head-btn';
        clrAll.dataset.action = 'clear-all';
        clrAll.textContent = 'Clear';
        clrAll.onclick = function(e) { e.stopPropagation(); bellClearAll(true); };
        headActs.appendChild(clrAll);
      }
      var openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'bento-link inbox-head-btn';
      openBtn.dataset.action = 'open';
      openBtn.textContent = 'Open';
      openBtn.onclick = function(e) { openBell(e); };
      headActs.appendChild(openBtn);

      var closeCardBtn = document.createElement('button');
      closeCardBtn.type = 'button';
      closeCardBtn.className = 'bento-link inbox-head-close';
      closeCardBtn.dataset.action = 'close-inbox';
      closeCardBtn.title = 'Close Inbox';
      closeCardBtn.setAttribute('aria-label', 'Close Inbox');
      closeCardBtn.innerHTML = INBOX_SVGS.close;
      closeCardBtn.onclick = function(e) {
        e.stopPropagation();
        inboxCloseCard(spec.items.map(function(x) { return x.id; }));
      };
      headActs.appendChild(closeCardBtn);
      head.appendChild(headActs);
    }

    var maxRows = 5;
    var shown = spec.items.slice(0, maxRows);
    var bl = document.createElement('div');
    bl.className = 'bento-list inbox-list';
    shown.forEach(function(item) {
      bl.appendChild(buildDashboardInboxRow(item, tiles));
    });
    ic.appendChild(bl);

    if (spec.items.length > maxRows) {
      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'inbox-more';
      more.textContent = 'Show ' + (spec.items.length - maxRows) + ' more';
      more.onclick = function(e) { openBell(e); };
      ic.appendChild(more);
    }

    return ic;
  }

  function renderBento() {
    var sec = document.getElementById('bento-section');
    var grid = document.getElementById('bento-grid');
    if (!sec || !grid) return;
    if (showingHidden) {
      sec.classList.add('is-hidden');
      return;
    }

    var allAsks = bellNotes.filter(function(x) { return !!x.ask; });
    var allNotes = bellNotes.filter(function(x) { return !x.ask; });
    var allUnread = allNotes.filter(function(x) { return x.mack == null; });
    var activeUnread = allUnread.filter(function(x) { return !inboxDismissed[x.id]; });
    var activeAsks = allAsks.filter(function(x) { return !inboxDismissed[x.id]; });
    var inboxItems = activeUnread.concat(activeAsks).sort(inboxUtil.compareNotes);

    var appWidgets = allTiles.filter(function(t) {
      return !t.hidden && !(t.root && needsGrant[t.root]) && widgetData[t.name];
    });

    // Build cards: Inbox appears ONLY when there are active items, prioritized
    // at the top so incoming DMs surface immediately.
    var cards = [];
    if (inboxItems.length) {
      cards.push({ kind: 'inbox', items: inboxItems, unread: activeUnread, asks: activeAsks });
    }
    appWidgets.forEach(function(t) {
      cards.push({ kind: 'widget', tile: t, data: widgetData[t.name] });
    });

    grid.innerHTML = '';
    if (!cards.length) {
      sec.classList.add('is-hidden');
      return;
    }
    sec.classList.remove('is-hidden');

    var n = cards.length;
    var rem = n % 3;
    cards.forEach(function(spec, idx) {
      var col = 'col-4';
      if (n === 1) col = 'col-12';
      else if (n === 2) col = (idx === 0 ? 'col-7' : 'col-5');
      else if (rem === 2 && idx >= n - 2) col = 'col-6';
      else if (rem === 1 && idx === n - 1) col = 'col-12';
      try {
        if (spec.kind === 'widget') {
          grid.appendChild(renderAppWidgetCard(spec.tile, spec.data, col));
        } else if (spec.kind === 'inbox') {
          grid.appendChild(renderDashboardInboxCard(spec, col, allTiles));
        }
      } catch (e) {}
    });

    var collapsed = bentoCollapsed();
    sec.classList.toggle('is-collapsed', collapsed);
    var tog = document.getElementById('bento-toggle');
    if (tog) {
      tog.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      tog.title = collapsed
        ? 'Show Today'
        : 'Collapse Today (gives the room to your apps)';
    }

    var sub = document.getElementById('bento-subtitle');
    if (sub) {
      var dmCount = inboxItems.filter(function(x) { return inboxUtil.classify(x) === 'dm'; }).length;
      if (collapsed) {
        var bits = [];
        if (dmCount) bits.push(dmCount + ' DM' + (dmCount === 1 ? '' : 's'));
        if (activeUnread.length - dmCount > 0) bits.push((activeUnread.length - dmCount) + ' unread');
        if (activeAsks.length) bits.push(activeAsks.length + ' permission' + (activeAsks.length === 1 ? '' : 's'));
        if (appWidgets.length) bits.push(appWidgets.map(function(t) { return t.title || t.name; }).join(', '));
        sub.textContent = bits.join(' \u00b7 ');
      } else {
        var labels = [];
        if (inboxItems.length) labels.push('Inbox');
        appWidgets.forEach(function(t) { labels.push(t.title || t.name); });
        sub.textContent = labels.join(' \u00b7 ');
      }
    }
  }

  function loadPrefs() {
    return fetch('/apps/grubbery/launcher.json')
      .then(function(r) { return r.json(); })
      .then(function(p) {
        prefs = p || {};
        if (prefPendingPatch) {
          Object.keys(prefPendingPatch).forEach(function(k) {
            prefs[k] = prefPendingPatch[k];
          });
        }
        if (prefs.theme === 'dark' || prefs.theme === 'light') {
          applyTheme(prefs.theme);
        }
      })
      .catch(function() { prefs = prefs || {}; });
  }
  // serialize preference POSTs and coalesce rapid drags/pins so an older
  // write can never land after a newer one on the ship.
  function flushPrefs() {
    if (prefFlushInFlight || !prefPendingPatch) return;
    var body = prefPendingPatch;
    prefPendingPatch = null;
    prefFlushInFlight = true;
    fetch('/grubbery/tiles/launcher', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })
      .catch(function() {})
      .then(function() {
        prefFlushInFlight = false;
        if (prefPendingPatch) flushPrefs();
      });
  }
  function savePrefs(patch) {
    if (!patch || typeof patch !== 'object') return;
    if (!prefPendingPatch) prefPendingPatch = {};
    Object.keys(patch).forEach(function(k) {
      prefs[k] = patch[k];
      prefPendingPatch[k] = patch[k];
    });
    paintTiles();
    flushPrefs();
  }
  function savePref(key, val) {
    var patch = {};
    patch[key] = val;
    savePrefs(patch);
  }
  function togglePinTile(name) {
    var next = tileLayout.togglePin(name, getPinned(), getOrder());
    if (!next.changed) return;
    savePrefs({ pinned: next.pinned });
  }
  function resetTileLayout() {
    dialog('Clear pinned tiles and restore alphabetical order?', { ok: 'Reset', danger: true }).then(function(yes) {
      if (!yes) return;
      savePrefs({ pinned: [], order: [] });
      closeProfileNow();
    });
  }
  // Empty suites (0 visible apps, e.g. an unpopulated Groundwire Suite) are
  // never shown on the dashboard; admins can still inspect or remove them
  // under Installed Apps. When hide-solo-suites is on (the default),
  // single-app desks are folded away too so Suites only shows multi-app desks.
  function suitesShown() {
    var minKids = prefs['hide-solo-suites'] ? 2 : 1;
    return deskCards.filter(function(d) { return kidsOf(d).length >= minKids; });
  }
  // a desk tile's root is /apps/shell/desks/<desk>/desk/data/<instance>, or
  // the desk root /apps/shell/desks/<desk> itself
  function suiteOf(t) {
    var m = /^\/apps\/shell\/desks\/([^/]+)(\/|$)/.exec(t.root || '');
    return m ? m[1] : null;
  }
  function buildSuite(d, kids) {
    var card = document.createElement('div');
    card.className = d.icon ? 'tile suite-card has-img' : 'tile suite-card';
    if (isLightColor(d.color)) card.classList.add('light-bg');
    var ico = document.createElement('div');
    ico.className = 'tile-icon';
    var bg = document.createElement('div');
    bg.className = 'tile-bg';
    bg.style.backgroundColor = d.color || '#333';
    ico.appendChild(bg);
    var init = document.createElement('span');
    init.className = 'tile-initial';
    init.setAttribute('aria-hidden', 'true');
    init.textContent = ((d.title || d.name || '?').trim().charAt(0) || '?').toUpperCase();
    ico.appendChild(init);
    if (d.icon) {
      var img = document.createElement('img');
      img.className = 'tile-img';
      img.draggable = false;
      img.src = d.icon;
      img.onload = function() { card.classList.add('loaded'); };
      img.onerror = function() {
        this.style.display = 'none';
        card.classList.remove('has-img');
        card.classList.add('loaded');
      };
      ico.appendChild(img);
    }
    card.appendChild(ico);
    var lbl = document.createElement('div');
    lbl.className = 'tile-label';
    var ttl = document.createElement('div');
    ttl.className = 'tile-title';
    ttl.textContent = d.title || d.name;
    lbl.appendChild(ttl);
    var desc = document.createElement('div');
    desc.className = 'tile-desc';
    desc.textContent = d.info || (kids.length ? kids.length + (kids.length === 1 ? ' app' : ' apps')
                                              : 'nothing running yet');
    lbl.appendChild(desc);
    card.appendChild(lbl);
    var acts = document.createElement('div');
    acts.className = 'tile-actions';
    var mg = document.createElement('button');
    mg.className = 'tile-edit';
    mg.textContent = 'view';
    mg.onclick = function(e) {
      e.preventDefault();
      e.stopPropagation();
      viewSuite(d, kids);
    };
    acts.appendChild(mg);
    card.appendChild(acts);
    card.onclick = function() {
      openSuite = (openSuite === d.name) ? null : d.name;
      // a different desk's apps start at the top, not wherever the last
      // desk's list happened to be scrolled to
      tilesDiv.scrollTop = 0;
      paintTiles();
    };
    return card;
  }
  function kidsOf(d) {
    return allTiles.filter(function(t) { return !t.hidden && suiteOf(t) === d.name; });
  }
  // suite cards are CACHED, like grid tiles: a rebuilt card re-creates its
  // <img>, and .tile.has-img:not(.loaded) hides a tile until the image
  // fires onload — so rebuilding the row on every click made the whole row
  // collapse and re-expand. Built once, reused, only the outline changes.
  var suiteEls = {};
  var stripScroll = 0;
  function suiteSig(d, kids) {
    return [d.title, d.info, d.color, d.icon, kids.length].join('\u0000');
  }
  function getSuiteEl(d, kids) {
    var c = suiteEls[d.name], sig = suiteSig(d, kids);
    if (c && c.sig === sig) return c.el;
    var el = buildSuite(d, kids);
    suiteEls[d.name] = { el: el, sig: sig };
    return el;
  }
  // nothing open: the desks are an ordinary grid of tiles, like any other
  // tab. Open one and they become a row along the top — same tiles, same
  // size, scrolled sideways — with its apps in the grid below. Clicking
  // the open one again closes it and the grid comes back.
  function paintSuites() {
    while (tilesDiv.firstChild) tilesDiv.removeChild(tilesDiv.firstChild);
    if (!suitesShown().length) {
      tilesDiv.appendChild(emptyNote(deskCards.length
        ? 'every desk here ships a single app \u2014 see Apps, or show them in Settings'
        : 'no desks installed'));
      return;
    }
    var shown = suitesShown();
    var open = shown.filter(function(d) { return d.name === openSuite; })[0];
    if (!open) {
      openSuite = null;
      shown.forEach(function(d) {
        var el = getSuiteEl(d, kidsOf(d));
        el.classList.remove('sel');
        tilesDiv.appendChild(el);
      });
      return;
    }
    var strip = document.createElement('div');
    strip.className = 'suite-strip';
    shown.forEach(function(d) {
      var card = getSuiteEl(d, kidsOf(d));
      card.classList.toggle('sel', d.name === open.name);
      strip.appendChild(card);
    });
    // the row keeps where it was scrolled to: switching suites must not
    // slide the desks out from under the pointer
    strip.onscroll = function() { stripScroll = strip.scrollLeft; };
    tilesTop.appendChild(strip);
    strip.scrollLeft = stripScroll;
    // say where you are: the grid below is one desk's apps, not the
    // launcher's, and nothing else on the page says so
    var line = document.createElement('div');
    line.className = 'suite-inside';
    var lbl = document.createElement('span');
    lbl.className = 'suite-inside-label';
    lbl.appendChild(document.createTextNode('inside '));
    var nm = document.createElement('b');
    nm.textContent = open.title || open.name;
    lbl.appendChild(nm);
    if (open.info) lbl.appendChild(document.createTextNode(' \u00b7 ' + open.info));
    line.appendChild(lbl);
    tilesTop.appendChild(line);
    var kids = kidsOf(open);
    if (!kids.length) {
      var e = document.createElement('div');
      e.className = 'empty';
      e.textContent = (open.title || open.name) +
        ' has no running apps \u2014 check its permissions, or open the desk';
      tilesDiv.appendChild(e);
      return;
    }
    paintTileGroup(kids, 'More', true);
  }

  // clicking away closes the open suite: anywhere that is not a tile and
  // not the row itself, so the gaps and the page around the grid all work
  // and clicking an app in it still opens the app.
  document.addEventListener('click', function(e) {
    if (!openSuite || tileTab !== 'suite') return;
    if (!e.target.closest) return;
    if (e.target.closest('.tile, .suite-strip, .tiles-sep')) return;
    // an overlay sits on top of the grid rather than being part of it, so a
    // click inside one — the tile card, a dialog, the desks panel, a tile
    // menu — is not a click away from the open suite. That includes the
    // backdrop itself, which dismisses the overlay and nothing behind it.
    if (e.target.closest('#edit-backdrop, #get-backdrop, .dlg-back, .tile-menu')) return;
    openSuite = null;
    paintTiles();
  });

  // hidden tiles are kept entirely out of the home grid. A header "Hidden · N"
  // button switches the grid to a hidden-only view, where each tile's view
  // modal offers "unhide". The button hides itself when nothing is hidden.
  var showingHidden = false;
  var allTiles = [];
  // 'loading' until the first tiles.json lands, so an empty grid during the
  // fetch shows a spinner rather than claiming the tab is empty. A reload
  // with tiles already on screen stays 'ready': the old grid keeps showing
  // while the new data is in flight.
  var tilesState = 'loading';   // loading | ready | failed
  // what an empty grid shows, which depends on why it is empty
  function emptyNote(msg) {
    var d = document.createElement('div');
    d.className = 'empty';
    if (tilesState === 'loading') {
      d.className = 'empty spinning';
      d.appendChild(document.createElement('div')).className = 'spinner';
    } else if (tilesState === 'failed') {
      d.textContent = 'failed to load tiles';
    } else {
      d.textContent = msg;
    }
    return d;
  }
  // Which launcher section is showing: 'app' (primary apps), 'suite'
  // (non-empty multi-app desks), or 'utility' (Utilities: foundational
  // infrastructure and system utilities). Any tile whose kind is not
  // explicitly an infrastructure/utility kind lands in 'app' so primary
  // third-party apps never vanish into a junk drawer.
  var UTILITY_KINDS = {
    utility: true,
    infra: true,
    infrastructure: true,
    system: true
  };
  var tileTab = 'app';
  function kindOf(t) { return (t && t.kind) || 'app'; }
  function tabOf(t) {
    var k = String(kindOf(t)).toLowerCase();
    return UTILITY_KINDS[k] ? 'utility' : 'app';
  }
  function syncTabButtons() {
    Array.prototype.forEach.call(document.querySelectorAll('#tile-tabs .ttab'), function(b) {
      b.classList.toggle('active', b.getAttribute('data-kind') === tileTab);
    });
  }
  function updateSuiteTab() {
    var tabsEl = document.getElementById('tile-tabs');
    var btn = document.querySelector('#tile-tabs .ttab[data-kind="suite"]');
    var appBtn = document.querySelector('#tile-tabs .ttab[data-kind="app"]');
    var hasSuites = suitesShown().length > 0;
    if (btn) btn.style.display = hasSuites ? '' : 'none';
    if (tabsEl) tabsEl.classList.toggle('single-tab', !hasSuites);
    if (appBtn) appBtn.setAttribute('tabindex', hasSuites ? '0' : '-1');
    if (!hasSuites && tileTab === 'suite') {
      openSuite = null;
      tileTab = 'app';
      syncTabButtons();
    }
  }
  function setTileTab(k) {
    if (k !== 'suite') k = 'app';
    if (k === 'suite' && !suitesShown().length) k = 'app';
    tileTab = k;
    syncTabButtons();
    paintTiles();
  }
  function toggleHiddenView() { showingHidden = !showingHidden; paintTiles(); }
  function updateHiddenBtn(n) {
    var b = document.getElementById('hidden-btn');
    if (!b) return;
    b.style.display = (n || showingHidden) ? '' : 'none';
    b.textContent = showingHidden ? '← Home' : ('Hidden · ' + n);
    b.classList.toggle('active', showingHidden);
  }
  // built tile DOM nodes are CACHED by name and reused across tab switches,
  // so an <img> loads once and never reloads when you flip tabs. A tile is
  // rebuilt only when its own content changes (sig mismatch) or a fresh
  // tiles.json arrives (cache cleared in renderTiles). Because a tab only
  // builds the nodes it actually shows, the first paint builds just the
  // active tab — the others build lazily on first visit, so the active tab
  // loads first with no work spent on tabs you never open.
  var tileEls = {};  // name -> { el, sig }
  var loadingTile = document.getElementById('loading-tile');
  function tileSig(t) {
    // the warning is part of what a tile shows, so granting an app has to
    // rebuild its tile even though nothing in tiles.json moved
    return [t.title, t.info, t.color, t.image, t.href, t.kind, t.root,
            !!t.suspended, !!(t.root && needsGrant[t.root])].join('');
  }
  function getTileEl(t) {
    var c = tileEls[t.name], sig = tileSig(t);
    if (c && c.sig === sig) return c.el;
    var el = buildTile(t);
    tileEls[t.name] = { el: el, sig: sig };
    return el;
  }
  function syncTileEl(el, pinned, reorderable) {
    el.classList.toggle('is-pinned', !!pinned);
    el.classList.toggle('reorderable', !!reorderable);
    el.draggable = !!reorderable;
    var pb = el.querySelector('.tile-pin-btn');
    if (pb) {
      pb.title = pinned ? 'Unpin' : 'Pin to top';
      pb.setAttribute('aria-label', pinned ? 'Unpin' : 'Pin to top');
      pb.setAttribute('aria-pressed', pinned ? 'true' : 'false');
    }
    return el;
  }
  function makeSectionSep(label, section) {
    var sep = document.createElement('div');
    sep.className = 'tiles-sep';
    sep.dataset.section = section;
    sep.textContent = label;
    return sep;
  }
  function paintTileGroup(list, unpinnedLabel, reorderable) {
    if (!reorderable) {
      list.forEach(function(t) {
        tilesDiv.appendChild(syncTileEl(getTileEl(t), isTilePinned(t.name), false));
      });
      return;
    }
    var grouped = tileLayout.partitionAndOrder(list, getPinned(), getOrder());
    if (grouped.pinned.length) {
      tilesDiv.appendChild(makeSectionSep('Pinned', 'pinned'));
      grouped.pinned.forEach(function(t) {
        tilesDiv.appendChild(syncTileEl(getTileEl(t), true, true));
      });
      if (grouped.unpinned.length) {
        tilesDiv.appendChild(makeSectionSep(unpinnedLabel || 'All', 'unpinned'));
      }
    }
    grouped.unpinned.forEach(function(t) {
      tilesDiv.appendChild(syncTileEl(getTileEl(t), false, true));
    });
  }
  function tabSectionLabel(tab) {
    if (tab === 'utility') return 'Utilities';
    return 'Apps';
  }
  function currentGridTiles() {
    if (showingHidden) return [];
    if (tileTab === 'suite') {
      if (!openSuite) return [];
      var open = suitesShown().filter(function(d) { return d.name === openSuite; })[0];
      return open ? kidsOf(open) : [];
    }
    return allTiles.filter(function(t) {
      if (t.hidden) return false;
      return tabOf(t) === tileTab;
    });
  }
  function paintTiles() {
    closeTileMenu(false);
    while (tilesTop.firstChild) tilesTop.removeChild(tilesTop.firstChild);
    updateSuiteTab();
    tilesDiv.classList.toggle('hidden-view', showingHidden);
    var tabsEl = document.getElementById('tile-tabs');
    if (tileTab === 'suite' && !showingHidden) {
      if (tabsEl) tabsEl.style.display = '';
      paintSuites();
      updateHiddenBtn(allTiles.filter(function(t) { return t.hidden; }).length);
      paintUtilitiesDock();
      renderBento();
      renderCmdResults();
      return;
    }
    var visible = allTiles.filter(function(t) { return !t.hidden; });
    var hidden = allTiles.filter(function(t) { return t.hidden; });
    if (showingHidden && !hidden.length) showingHidden = false;
    tilesDiv.classList.toggle('hidden-view', showingHidden);
    // the hidden view shows every hidden tile regardless of section; normal
    // view splits into Apps and Utilities while command bar results render
    // directly under #cmd-bar in #cmd-results.
    var list = showingHidden
      ? hidden
      : visible.filter(function(t) { return tabOf(t) === tileTab; });
    // the tab bar is only meaningful in the normal view.
    if (tabsEl) tabsEl.style.display = showingHidden ? 'none' : '';
    // detach current children WITHOUT destroying the cached nodes (innerHTML
    // '' would delete them and force an image reload next time).
    while (tilesDiv.firstChild) tilesDiv.removeChild(tilesDiv.firstChild);
    if (!list.length) {
      var msg = showingHidden ? 'No hidden tiles' : 'No apps yet';
      tilesDiv.appendChild(emptyNote(msg));
    } else {
      paintTileGroup(list, tabSectionLabel(tileTab), !showingHidden);
      if (loadingTile && !showingHidden) tilesDiv.appendChild(loadingTile);
    }
    updateHiddenBtn(hidden.length);
    paintUtilitiesDock();
    renderBento();
    renderCmdResults();
  }

  // drag-and-drop reordering on the tile grid: desktop HTML5 drag events,
  // touch long-press fallback, and Alt+Arrow keyboard steps.
  var dragState = null;
  var dropIndicatorEl = null;
  var touchHoldTimer = null;
  var touchStartPos = null;
  function clearDropIndicator() {
    if (!dropIndicatorEl) return;
    dropIndicatorEl.classList.remove('drop-before', 'drop-after', 'drop-over');
    dropIndicatorEl = null;
  }
  function clearDragUI() {
    clearDropIndicator();
    tilesDiv.classList.remove('drag-active');
    Array.prototype.forEach.call(tilesDiv.querySelectorAll('.tile.dragging'), function(el) {
      el.classList.remove('dragging');
    });
    dragState = null;
    if (pendingWidgetRepaint) {
      pendingWidgetRepaint = false;
      paintTiles();
    }
  }
  // find the nearest reorderable tile when the pointer is over the grid gap
  // between tiles, so dropping in a 20px gutter still lands cleanly.
  function nearestTileAt(clientX, clientY) {
    var best = null, bestDist = 52;
    var nodes = tilesDiv.querySelectorAll('.tile.reorderable[data-tile]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el.getBoundingClientRect) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      var dx = clientX < r.left ? (r.left - clientX) : (clientX > r.right ? (clientX - r.right) : 0);
      var dy = clientY < r.top ? (r.top - clientY) : (clientY > r.bottom ? (clientY - r.bottom) : 0);
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < bestDist) {
        bestDist = dist;
        best = el;
      }
    }
    return best;
  }
  function updateDropTarget(clientX, clientY, directTarget) {
    if (!dragState) return;
    var sep = directTarget && directTarget.closest ? directTarget.closest('.tiles-sep[data-section]') : null;
    if (sep && sep.parentNode === tilesDiv) {
      if (dropIndicatorEl !== sep) {
        clearDropIndicator();
        dropIndicatorEl = sep;
      }
      sep.classList.add('drop-over');
      dragState.section = sep.dataset.section;
      dragState.targetName = null;
      return;
    }
    var tile = directTarget && directTarget.closest ? directTarget.closest('.tile.reorderable[data-tile]') : null;
    if (!tile || tile.parentNode !== tilesDiv) {
      tile = nearestTileAt(clientX, clientY);
    }
    if (!tile || tile.dataset.tile === dragState.name) {
      clearDropIndicator();
      dragState.targetName = null;
      dragState.section = null;
      return;
    }
    var rect = tile.getBoundingClientRect ? tile.getBoundingClientRect() : { left: 0, width: 256 };
    var after = (clientX - rect.left) > (rect.width / 2);
    if (dropIndicatorEl !== tile) {
      clearDropIndicator();
      dropIndicatorEl = tile;
    }
    tile.classList.toggle('drop-before', !after);
    tile.classList.toggle('drop-after', after);
    dragState.targetName = tile.dataset.tile;
    dragState.after = after;
    dragState.section = null;
  }
  function commitDrop(st) {
    if (!st || !st.name) return;
    var visible = currentGridTiles();
    var res = null;
    if (st.section) {
      res = tileLayout.dropOnSection(st.name, st.section, visible, getPinned(), getOrder());
    } else if (st.targetName && st.targetName !== st.name) {
      res = tileLayout.reorderByDrop(st.name, st.targetName, st.after, visible, getPinned(), getOrder());
    }
    if (res && res.changed) {
      savePrefs({ pinned: res.pinned, order: res.order });
    }
  }
  tilesDiv.addEventListener('dragstart', function(e) {
    if (showingHidden) return;
    var target = e.target;
    if (target && target.closest && target.closest('.tile-actions, .tile-warn')) {
      e.preventDefault();
      return;
    }
    var tile = target && target.closest ? target.closest('.tile.reorderable[data-tile]') : null;
    if (!tile || tile.parentNode !== tilesDiv) return;
    dragState = { name: tile.dataset.tile, targetName: null, after: false, section: null };
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', dragState.name); } catch (_) {}
    }
    tilesDiv.classList.add('drag-active');
    var markDragging = function() {
      if (dragState && dragState.name === tile.dataset.tile) tile.classList.add('dragging');
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(markDragging);
    else markDragging();
  });
  tilesDiv.addEventListener('dragover', function(e) {
    if (!dragState) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    updateDropTarget(e.clientX, e.clientY, e.target);
  });
  tilesDiv.addEventListener('dragleave', function(e) {
    if (!dragState) return;
    if (e.relatedTarget && tilesDiv.contains(e.relatedTarget)) return;
    clearDropIndicator();
    dragState.targetName = null;
    dragState.section = null;
  });
  tilesDiv.addEventListener('drop', function(e) {
    if (!dragState) return;
    e.preventDefault();
    updateDropTarget(e.clientX, e.clientY, e.target);
    var st = dragState;
    suppressClickUntil = Date.now() + 250;
    clearDragUI();
    commitDrop(st);
  });
  tilesDiv.addEventListener('dragend', function() {
    if (dragState) suppressClickUntil = Date.now() + 250;
    clearDragUI();
  });

  // touch long-press reordering: a 350ms hold without scrolling picks up a
  // tile so normal vertical swipes still scroll the grid uninterrupted.
  function cancelTouchHold() {
    if (touchHoldTimer) { clearTimeout(touchHoldTimer); touchHoldTimer = null; }
    touchStartPos = null;
  }
  tilesDiv.addEventListener('touchstart', function(e) {
    if (showingHidden || !e.touches || e.touches.length !== 1) return;
    var target = e.target;
    if (target && target.closest && target.closest('.tile-actions, .tile-warn')) return;
    var tile = target && target.closest ? target.closest('.tile.reorderable[data-tile]') : null;
    if (!tile || tile.parentNode !== tilesDiv) return;
    var t0 = e.touches[0];
    touchStartPos = { x: t0.clientX, y: t0.clientY, name: tile.dataset.tile, el: tile };
    touchHoldTimer = setTimeout(function() {
      touchHoldTimer = null;
      if (!touchStartPos) return;
      dragState = { name: touchStartPos.name, targetName: null, after: false, section: null, touch: true };
      tilesDiv.classList.add('drag-active');
      touchStartPos.el.classList.add('dragging');
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (_) {}
    }, 350);
  }, { passive: true });
  tilesDiv.addEventListener('touchmove', function(e) {
    if (!e.touches || !e.touches.length) return;
    var t0 = e.touches[0];
    if (touchHoldTimer && touchStartPos) {
      if (Math.abs(t0.clientX - touchStartPos.x) > 8 || Math.abs(t0.clientY - touchStartPos.y) > 8) {
        cancelTouchHold();
      }
      return;
    }
    if (dragState && dragState.touch) {
      e.preventDefault();
      var under = document.elementFromPoint ? document.elementFromPoint(t0.clientX, t0.clientY) : null;
      updateDropTarget(t0.clientX, t0.clientY, under);
    }
  }, { passive: false });
  tilesDiv.addEventListener('touchend', function() {
    cancelTouchHold();
    if (!dragState || !dragState.touch) return;
    var st = dragState;
    suppressClickUntil = Date.now() + 250;
    clearDragUI();
    commitDrop(st);
  });
  tilesDiv.addEventListener('touchcancel', function() {
    cancelTouchHold();
    if (dragState && dragState.touch) clearDragUI();
  });

  // keyboard reordering: Alt+ArrowLeft / Alt+ArrowRight moves the focused
  // tile within its section (pinned or unpinned).
  tilesDiv.addEventListener('keydown', function(e) {
    if (showingHidden || !e.altKey) return;
    var delta = e.key === 'ArrowLeft' ? -1 : (e.key === 'ArrowRight' ? 1 : 0);
    if (!delta) return;
    var tile = e.target && e.target.closest ? e.target.closest('.tile.reorderable[data-tile]') : null;
    if (!tile || tile.parentNode !== tilesDiv) return;
    e.preventDefault();
    var name = tile.dataset.tile;
    var res = tileLayout.moveByStep(name, delta, currentGridTiles(), getPinned(), getOrder());
    if (!res.changed) return;
    savePrefs({ pinned: res.pinned, order: res.order });
    var moved = tileEls[name] && tileEls[name].el;
    if (moved) {
      var focusTarget = moved.querySelector('.tile-link') || moved.querySelector('.tile-pin-btn');
      if (focusTarget && focusTarget.focus) focusTarget.focus();
    }
  });
  // after the active tab has painted, build the remaining tiles in the
  // background, one per idle tick. Building a tile creates its <img> and
  // sets .src, which starts the download even though the node is not in
  // the grid yet — so by the time you switch tabs its image is already
  // loaded and the switch is instant. Idle-scheduled so it never competes
  // with the active tab's own paint.
  var idle = window.requestIdleCallback || function(f) { return setTimeout(f, 32); };
  function prewarmTiles() {
    var rest = allTiles.filter(function(t) { return !t.hidden && !tileEls[t.name]; });
    var i = 0;
    var step = function() {
      if (i >= rest.length) return;
      getTileEl(rest[i++]);   // builds the node + kicks off its image fetch
      idle(step);
    };
    idle(step);
  }
  function renderTiles(tiles) {
    tilesState = 'ready';
    tileData = {};
    tiles.forEach(function(t) { tileData[t.name] = t; });
    allTiles = tiles;
    tileEls = {};  // fresh data: drop cached nodes so edits/new tiles rebuild
    suiteEls = {};
    paintTiles();
    prewarmTiles();
    loadWidgets();
  }

  function loadTiles() {
    // a reload with tiles already up keeps showing them; only a cold load
    // has nothing to show and needs the spinner -- and it has to paint now,
    // because otherwise the first paint is the one that lands with the data
    // and the spinner never appears
    if (!allTiles.length) { tilesState = 'loading'; paintTiles(); }
    Promise.all([
      loadPrefs(),
      fetch('/grubbery/tiles/tiles.json').then(function(r) { return r.json(); }),
      // a failed read must not cost us the tiles: no warnings is the safe
      // way to be wrong here, since the grid still works without them
      unansweredAsks().catch(function() { return []; }),
      // the desks, for the Suites tab. Same rule: losing them costs the
      // suites view, not the grid
      fetch('/grubbery/tiles/desks/list').then(function(r) { return r.json(); })
        .catch(function() { return []; })
    ])
      .then(function(res) {
        needsGrant = {};
        (res[2] || []).forEach(function(a) { needsGrant[a.app] = true; });
        deskCards = (res[3] || []).filter(function(d) { return d.name !== 'grubbery.desk'; });
        renderTiles(res[1]);
      })
      .catch(function() {
        tilesState = allTiles.length ? 'ready' : 'failed';
        paintTiles();
      });
  }

  function isPinnedLink(t) {
    return !!(t && !t.root && t.source !== 'docket' && !t.own);
  }
  function isAppTile(t) {
    return !!(t && !isPinnedLink(t));
  }
  function canUninstallTile(t) {
    if (!t || !t.root || t.own || t.source === 'docket') return false;
    var r = String(t.root);
    if (/^\/apps\/shell\/desks\/[^/]+\/desk\/data\/[^/]+$/.test(r)) return true;
    if (/^\/apps\/shell\/desks\/[^/]+$/.test(r)) return true;
    if (/^\/apps\/[^/]+$/.test(r) && r !== '/apps/shell') return true;
    return false;
  }
  function hideActionLabel(t) {
    if (isAppTile(t)) return t.hidden ? 'Unhide app' : 'Hide app';
    return t.hidden ? 'Unhide tile' : 'Hide tile';
  }
  function uninstallConfirmInfo(t, tiles) {
    var label = t.title || t.name;
    var desk = suiteOf(t);
    if (desk) {
      var word = desk.replace(/\.desk$/, '');
      var shipped = (tiles || []).filter(function(x) {
        return suiteOf(x) === desk;
      }).map(function(x) { return x.title || x.name; });
      var msg = shipped.length > 1
        ? 'CAREFUL: "' + label + '" ships with the desk "' + word + '". Uninstalling removes the '
          + 'whole desk and every app it ships:\n\n  ' + shipped.join('\n  ')
          + '\n\nAll their data is permanently deleted. Type "' + word + '" to confirm:'
        : 'CAREFUL: this permanently uninstalls "' + label + '" (the whole desk "' + word
          + '") and deletes all its data. Type "' + word + '" to confirm:';
      return { word: word, msg: msg };
    }
    var word = String(t.root).replace(/^\/apps\//, '');
    var msg = 'CAREFUL: this permanently uninstalls "' + label + '" (' + t.root
      + ') and deletes all its data. Type "' + word + '" to confirm:';
    return { word: word, msg: msg };
  }
  function toggleHideTile(t) {
    if (!t || !t.name) return Promise.resolve();
    var nextHidden = !t.hidden;
    return fetch('/grubbery/tiles/visibility', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: t.name, hidden: nextHidden })
    }).then(function(r) {
      if (!r.ok) {
        return r.text().then(function(err) {
          dialog((nextHidden ? 'hide' : 'unhide') + ' failed (' + r.status + '): ' + (err || 'no reason given'), { notice: true });
        });
      }
      loadTiles();
    }).catch(function(e) {
      dialog((nextHidden ? 'hide' : 'unhide') + ' failed: ' + String((e && e.message) || e), { notice: true });
    });
  }
  // which section a tile sits in, and the label for moving it to the
  // other one. A docket app declares no kind of its own, so this is the
  // only way its tile reaches Utilities.
  function moveActionLabel(t) {
    return (t && t.kind === 'utility') ? 'Move to Apps' : 'Move to Utilities';
  }
  function moveTileKind(t) {
    if (!t || !t.name) return Promise.resolve();
    var nextKind = (t.kind === 'utility') ? 'app' : 'utility';
    return fetch('/grubbery/tiles/kind', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: t.name, kind: nextKind })
    }).then(function(r) {
      if (!r.ok) {
        return r.text().then(function(err) {
          dialog('move failed (' + r.status + '): ' + (err || 'no reason given'), { notice: true });
        });
      }
      loadTiles();
    }).catch(function(e) {
      dialog('move failed: ' + String((e && e.message) || e), { notice: true });
    });
  }
  function uninstallTile(t) {
    if (!canUninstallTile(t)) return Promise.resolve();
    var info = uninstallConfirmInfo(t, allTiles);
    return dialog(info.msg, { input: true, ok: 'Uninstall', danger: true }).then(function(typed) {
      if (typed == null) return;
      var entered = typed.trim();
      if (entered !== info.word) {
        if (entered) {
          return dialog('Uninstall cancelled: expected "' + info.word + '".', { notice: true });
        }
        return;
      }
      return fetch('/grubbery/tiles/uninstall', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ root: t.root })
      }).then(function(r) {
        if (!r.ok) {
          return r.text().then(function(err) {
            dialog('uninstall failed (' + r.status + '): ' + (err || 'no reason given'), { notice: true });
          });
        }
        setTimeout(loadTiles, 800);
      }).catch(function(e) {
        dialog('uninstall failed: ' + String((e && e.message) || e), { notice: true });
      });
    });
  }
  function editTile(name) {
    var t = tileData[name];
    if (!t || !isPinnedLink(t)) return;
    isNew = false;
    editName = name;
    var content = {};
    FIELDS.forEach(function(k) { content[k] = t[k] || ''; });
    content.kind = tabOf(t);  // carry the section into the editor
    openPin('Edit ' + (t.title || name), content);
  }

  // One floating settings/context menu shared by all tiles. Mounted on
  // document.body (position: fixed) so .tile's overflow: hidden and #tiles'
  // scroll edge never clip it, even on narrow mobile screens.
  var tileMenuEl = null;
  var tileMenuState = null;  // { name, tileEl, triggerEl }

  function tileMenuItems(t) {
    var items = [
      { action: 'details', label: 'View details' }
    ];
    if (isPinnedLink(t)) {
      items.push({ action: 'edit', label: 'Edit' });
    }
    items.push({ action: 'move', label: moveActionLabel(t) });
    items.push({ action: 'hide', label: hideActionLabel(t) });
    if (canUninstallTile(t)) {
      items.push({ sep: true });
      items.push({ action: 'uninstall', label: 'Uninstall app', danger: true });
    } else if (isPinnedLink(t)) {
      items.push({ sep: true });
      items.push({ action: 'delete', label: 'Delete tile', danger: true });
    }
    return items;
  }

  function closeTileMenu(restoreFocus) {
    if (tileMenuEl) {
      tileMenuEl.remove();
      tileMenuEl = null;
    }
    if (tileMenuState) {
      if (tileMenuState.tileEl) tileMenuState.tileEl.classList.remove('menu-open');
      if (tileMenuState.triggerEl) {
        tileMenuState.triggerEl.setAttribute('aria-expanded', 'false');
        if (restoreFocus && tileMenuState.triggerEl.focus) tileMenuState.triggerEl.focus();
      }
      tileMenuState = null;
    }
  }

  function runTileMenuAction(action, tileEl, name) {
    var t = tileData[name];
    closeTileMenu(false);
    if (!t) return;
    if (action === 'details') viewTile(tileEl, name);
    else if (action === 'edit') editTile(name);
    else if (action === 'move') moveTileKind(t);
    else if (action === 'hide') toggleHideTile(t);
    else if (action === 'uninstall') uninstallTile(t);
    else if (action === 'delete') deleteTile(name);
  }

  function openTileMenu(tileEl, triggerEl, name, coords) {
    var t = tileData[name];
    if (!t) return;
    // clicking the same tile's trigger button while open toggles it closed
    if (!coords && tileMenuState && tileMenuState.name === name) {
      closeTileMenu(false);
      return;
    }
    closeTileMenu(false);
    var menu = document.createElement('div');
    menu.id = 'tile-menu';
    menu.className = 'tile-menu';
    menu.setAttribute('role', 'menu');
    menu.dataset.tile = name;
    tileMenuItems(t).forEach(function(item) {
      if (item.sep) {
        var sep = document.createElement('div');
        sep.className = 'tile-menu-sep';
        sep.setAttribute('role', 'separator');
        menu.appendChild(sep);
        return;
      }
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tile-menu-item' + (item.danger ? ' danger' : '');
      b.setAttribute('role', 'menuitem');
      b.dataset.action = item.action;
      b.textContent = item.label;
      b.onclick = function(e) {
        e.preventDefault();
        e.stopPropagation();
        runTileMenuAction(item.action, tileEl, name);
      };
      menu.appendChild(b);
    });
    menu.onkeydown = function(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeTileMenu(true);
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var btns = Array.prototype.slice.call(menu.querySelectorAll('.tile-menu-item'));
        if (!btns.length) return;
        var idx = btns.indexOf(document.activeElement);
        var next = e.key === 'ArrowDown'
          ? (idx + 1) % btns.length
          : (idx <= 0 ? btns.length - 1 : idx - 1);
        btns[next].focus();
      }
    };
    document.body.appendChild(menu);
    var mw = menu.offsetWidth || 168;
    var mh = menu.offsetHeight || 120;
    var vw = window.innerWidth || 1024;
    var vh = window.innerHeight || 768;
    var pad = 8;
    var left, top;
    if (coords) {
      left = coords.x;
      top = coords.y;
    } else if (triggerEl && triggerEl.getBoundingClientRect) {
      var rect = triggerEl.getBoundingClientRect();
      left = rect.right - mw;
      top = rect.bottom + 6;
      if (top + mh + pad > vh && rect.top - mh - 6 >= pad) {
        top = rect.top - mh - 6;
      }
    } else {
      left = pad;
      top = pad;
    }
    if (left + mw + pad > vw) left = vw - mw - pad;
    if (left < pad) left = pad;
    if (top + mh + pad > vh) top = vh - mh - pad;
    if (top < pad) top = pad;
    menu.style.left = Math.round(left) + 'px';
    menu.style.top = Math.round(top) + 'px';
    tileMenuEl = menu;
    tileMenuState = { name: name, tileEl: tileEl, triggerEl: triggerEl };
    if (tileEl) tileEl.classList.add('menu-open');
    if (triggerEl) triggerEl.setAttribute('aria-expanded', 'true');
    var first = menu.querySelector('.tile-menu-item');
    if (first && first.focus) first.focus();
  }

  document.addEventListener('click', function(e) {
    if (!tileMenuEl) return;
    if (e.target && e.target.closest && e.target.closest('.tile-menu, .tile-menu-btn')) return;
    closeTileMenu(false);
  });
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && tileMenuEl) closeTileMenu(true);
    else if (e.key === 'Escape' && isBellOpen()) closeBellNow();
  });
  // captured, so it hears whichever box scrolls: #home-main, or the page
  document.addEventListener('scroll', function() { if (tileMenuEl) closeTileMenu(false); }, true);
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('resize', function() { if (tileMenuEl) closeTileMenu(false); });
  }

  // the modal has three faces: a read-only card ('view'), a fields form
  // ('form') and a raw JSON editor ('json'). The two editors show the same
  // tile; switching between them carries the current values across.
  var FIELDS = ['title', 'href', 'info', 'color', 'image'];
  var mode = 'view';
  function show(id, on) { document.getElementById(id).style.display = on ? '' : 'none'; }
  // the card modal shows one tile; a pinned link also offers edit, which
  // opens the Manage Desks panel on its pin screen
  function modalMode(m, t) {
    // only a pure pinned link is editable here. A grubbery desk app owns
    // its tile, and a docket app's fields come from its desk.docket-0.
    show('edit-edit', isPinnedLink(t));
  }
  // the pin screen's two faces: the fields form or the raw json
  function pinMode(m) {
    mode = m;
    show('edit-form', m === 'form');
    show('edit-json', m === 'json');
    document.getElementById('edit-raw').textContent = m === 'json' ? 'fields' : 'raw json';
  }
  // the pin screen, inside the Manage Desks panel, behind a back button
  function openPin(title, t) {
    editBack.classList.remove('open');
    var panel = document.getElementById('get-panel');
    if (!document.getElementById('get-backdrop').classList.contains('open')) openAdd('mine');
    panel.classList.remove('inst');
    panel.classList.add('pin');
    document.getElementById('get-title').textContent = title;
    openEditor(t);
    document.getElementById('f-title').focus();
  }
  function formFill(t) {
    FIELDS.forEach(function(k) { document.getElementById('f-' + k).value = t[k] || ''; });
    document.getElementById('f-kind').value = tabOf(t);
    pickFromHex();
  }
  function formRead() {
    var t = {};
    FIELDS.forEach(function(k) { t[k] = document.getElementById('f-' + k).value.trim(); });
    t.kind = document.getElementById('f-kind').value;
    return t;
  }
  // the colour chip and the hex box are one value
  function pickFromHex() {
    var hex = document.getElementById('f-color').value.trim();
    if (/^#[0-9a-f]{6}$/i.test(hex)) document.getElementById('f-color-pick').value = hex;
  }
  document.getElementById('f-color').oninput = pickFromHex;
  document.getElementById('f-color-pick').oninput = function() {
    document.getElementById('f-color').value = this.value;
  };
  // the editor's current content, whichever face is up. null = invalid JSON.
  function editorRead() {
    if (mode === 'form') return formRead();
    try { return JSON.parse(editJson.value); } catch(e) { return null; }
  }
  function openEditor(t) {
    editStatus.textContent = '';
    formFill(t);
    editJson.value = JSON.stringify(t, null, 2);
    pinMode('form');
  }
  document.getElementById('edit-raw').onclick = function() {
    if (mode === 'form') {
      editJson.value = JSON.stringify(formRead(), null, 2);
      pinMode('json');
      return;
    }
    var t = editorRead();
    if (!t) {
      editStatus.textContent = 'Invalid JSON';
      editStatus.style.color = '#f87171';
      return;
    }
    editStatus.textContent = '';
    formFill(t);
    pinMode('form');
  };

  function addTile() {
    isNew = true;
    editName = 'tile-' + Date.now().toString(36);
    openPin('Pin a link', { title: '', href: '', info: '', color: '#333333', image: '', kind: 'app' });
  }

  function sectionLabel(t) {
    if (tabOf(t) === 'utility') return 'Utilities';
    var k = String(kindOf(t)).toLowerCase();
    if (k === 'experiment') return 'Apps (Experiment)';
    return 'Apps';
  }

  // the read-only card: a preview of the tile as it sits on the grid, then
  // its fields as labelled rows. Empty fields are left out.
  function fillCard(t) {
    var pv = document.getElementById('edit-preview');
    pv.style.backgroundColor = t.color || '#333';
    pv.classList.toggle('light-bg', !t.image && isLightColor(t.color));
    var old = pv.querySelector('img');
    if (old) old.remove();
    if (t.image) {
      var im = document.createElement('img');
      im.src = t.image;
      im.onerror = function() {
        this.remove();
        pv.classList.toggle('light-bg', isLightColor(t.color));
      };
      pv.insertBefore(im, pv.firstChild);
    }
    document.getElementById('edit-preview-title').textContent = t.title || '';
    var dl = document.getElementById('edit-fields');
    dl.innerHTML = '';
    function row(label, node) {
      var dt = document.createElement('dt');
      dt.textContent = label;
      var dd = document.createElement('dd');
      dd.appendChild(node);
      dl.appendChild(dt);
      dl.appendChild(dd);
    }
    function text(s) { return document.createTextNode(s); }
    function mono(s) {
      var c = document.createElement('code');
      c.textContent = s;
      return c;
    }
    if (t.info) row('About', text(t.info));
    if (t.href && safeUrl(t.href)) {
      var a = document.createElement('a');
      a.href = t.href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = t.href;
      row('Opens', a);
    }
    row('Section', text(sectionLabel(t)));
    // where the tile comes from
    if (t.source === 'docket') {
      row('Source', text('Urbit app'));
    } else if (t.source === 'grubbery' || t.own) {
      row('Source', text('Built-in'));
    } else if (t.root) {
      row('Source', text('Installed app'));
      row('App', mono(t.root));
    } else {
      row('Source', text('Pinned link'));
    }
    if (t.color) {
      var sw = document.createElement('span');
      sw.className = 'swatch';
      sw.style.backgroundColor = t.color;
      var wrap = document.createElement('span');
      wrap.appendChild(sw);
      wrap.appendChild(mono(t.color));
      row('Color', wrap);
    }
    // an app's icon is served by the shell itself; only a pinned link's
    // image is something you chose
    if (t.image && t.image.indexOf('/grubbery/tiles/icon/') !== 0) row('Image', mono(t.image));
    if (t.suspended) row('Status', text('Suspended'));
    if (isTilePinned(t.name)) row('Pinned', text('pinned to top of grid'));
    if (t.hidden) row('Shown', text('hidden from the home grid'));
  }

  // the same modal a tile uses, filled from a desk. A desk is not a tile:
  // nothing here is editable, hideable or deletable, so the header
  // buttons stay down and the desk itself is reached from a row.
  function viewSuite(d, kids) {
    closeTileMenu(false);
    editTitle.textContent = d.title || d.name;
    editStatus.textContent = '';
    show('edit-edit', false);
    show('edit-uninstall', false);
    show('edit-pin', false);
    show('edit-hide', false);
    var pv = document.getElementById('edit-preview');
    pv.style.backgroundColor = d.color || '#333';
    var old = pv.querySelector('img');
    if (old) old.remove();
    if (d.icon) {
      var im = document.createElement('img');
      im.src = d.icon;
      im.onerror = function() { this.remove(); };
      pv.insertBefore(im, pv.firstChild);
    }
    document.getElementById('edit-preview-title').textContent = d.title || d.name;
    var dl = document.getElementById('edit-fields');
    dl.innerHTML = '';
    function row(label, node) {
      var dt = document.createElement('dt');
      dt.textContent = label;
      var dd = document.createElement('dd');
      dd.appendChild(node);
      dl.appendChild(dt);
      dl.appendChild(dd);
    }
    if (d.info) row('About', document.createTextNode(d.info));
    row('Kind', document.createTextNode('Suite'));
    var dcode = document.createElement('code');
    dcode.textContent = d.name;
    row('Desk', dcode);
    row('Apps', document.createTextNode(kids.length
      ? kids.length + (kids.length === 1 ? ' app' : ' apps') + ' \u2014 ' +
        kids.map(function(t) { return t.title || t.name; }).join(', ')
      : 'nothing running yet'));
    if (d.url && safeUrl(d.url)) {
      var a = document.createElement('a');
      a.href = d.url;
      a.textContent = 'open the desk';
      row('Opens', a);
    }
    editBack.classList.add('open');
  }

  function viewTile(el, name) {
    closeTileMenu(false);
    var t = tileData[name];
    if (!t) return;
    // header shows the human name; the identity key (<slug>.json,
    // synthetic for app-derived tiles) stays out of sight
    var disp = name.slice(-5) === '.json' ? name.slice(0, -5) : name;
    editTitle.textContent = t.title || disp;
    editStatus.textContent = '';
    modalMode('view', t);
    fillCard(t);
    // a pinned link is yours to change; an app's tile comes from its desk
    document.getElementById('edit-edit').onclick = function() { editTile(name); };
    // an installed grubbery app can be uninstalled from here; a pure pinned
    // link can be deleted; built-in shell tiles and classic docket apps cannot.
    var un = document.getElementById('edit-uninstall');
    if (canUninstallTile(t)) {
      un.style.display = '';
      un.textContent = 'Uninstall app';
      un.onclick = function() {
        editBack.classList.remove('open');
        uninstallTile(t);
      };
    } else if (isPinnedLink(t)) {
      un.style.display = '';
      un.textContent = 'Delete tile';
      un.onclick = function() {
        editBack.classList.remove('open');
        deleteTile(name);
      };
    } else {
      un.style.display = 'none';
      un.onclick = null;
    }
    // pin / unpin this tile to the top of the home grid (stored ship-side
    // in launcher.json — any visible tile can be toggled)
    var pb = document.getElementById('edit-pin');
    if (pb) {
      show('edit-pin', !t.hidden);
      pb.textContent = isTilePinned(name) ? 'unpin' : 'pin';
      pb.onclick = function() {
        editBack.classList.remove('open');
        togglePinTile(name);
      };
    }
    // hide / unhide this tile from the home grid (a user preference, stored
    // ship-side in hidden-tiles.json — any tile can be toggled)
    var hb = document.getElementById('edit-hide');
    // a suite's card puts this down; a tile's always offers it
    show('edit-hide', true);
    hb.textContent = hideActionLabel(t);
    hb.onclick = function() {
      editBack.classList.remove('open');
      toggleHideTile(t);
    };
    // move this tile between Apps and Utilities (the same preference the
    // tile menu sets, stored ship-side in tile-kinds.json)
    var mb = document.getElementById('edit-move');
    show('edit-move', true);
    mb.textContent = moveActionLabel(t);
    mb.onclick = function() {
      editBack.classList.remove('open');
      moveTileKind(t);
    };
    editBack.classList.add('open');
  }

  // An in-page stand-in for window.prompt, confirm and alert. Embedded web
  // views (an app's WebView) often leave those unimplemented: prompt()
  // comes back null and confirm() false without showing anything, so
  // every remove here silently did nothing. Resolves with the typed text
  // (null on cancel) when opts.input, otherwise true or false; a notice
  // (opts.notice) has one button and resolves true.
  function dialog(msg, opts) {
    opts = opts || {};
    return new Promise(function(resolve) {
      var back = document.createElement('div');
      back.className = 'dlg-back';
      var box = document.createElement('div');
      box.className = 'dlg';
      var text = document.createElement('div');
      text.className = 'dlg-msg';
      text.textContent = msg;
      box.appendChild(text);
      var inp = null;
      if (opts.input) {
        inp = document.createElement('input');
        inp.className = 'dlg-in';
        inp.type = 'text';
        inp.autocomplete = 'off';
        inp.setAttribute('autocapitalize', 'off');
        box.appendChild(inp);
      }
      var cancelled = opts.notice ? true : (inp ? null : false);
      function done(v) { back.remove(); resolve(v); }
      var row = document.createElement('div');
      row.className = 'dlg-row';
      if (!opts.notice) {
        var no = document.createElement('button');
        no.className = 'dlg-btn';
        no.textContent = 'Cancel';
        no.onclick = function() { done(cancelled); };
        row.appendChild(no);
      }
      var ok = document.createElement('button');
      ok.className = 'dlg-btn ' + (opts.danger ? 'dlg-danger' : 'dlg-ok');
      ok.textContent = opts.ok || 'OK';
      ok.onclick = function() { done(inp ? inp.value : true); };
      row.appendChild(ok);
      box.appendChild(row);
      back.appendChild(box);
      back.onclick = function(e) { if (e.target === back) done(cancelled); };
      box.onkeydown = function(e) {
        if (e.key === 'Enter') ok.click();
        if (e.key === 'Escape') done(cancelled);
      };
      document.body.appendChild(back);
      (inp || ok).focus();
    });
  }

  function deleteTile(name) {
    var el = document.querySelector('[data-tile="' + name + '"]');
    var title = el ? (el.querySelector('.tile-title') || {}).textContent || name : name;
    dialog('Delete ' + title + '?', { ok: 'Delete', danger: true }).then(function(yes) {
      if (!yes) return;
      var p = getPinned(), o = getOrder();
      var nextP = p.filter(function(n) { return n !== name; });
      var nextO = o.filter(function(n) { return n !== name; });
      if (!tileLayout.sameList(nextP, p) || !tileLayout.sameList(nextO, o)) {
        savePrefs({ pinned: nextP, order: nextO });
      }
      fetch(API + '/cull/' + BALL + '/tiles/' + name + '/tile.json', {method: 'DELETE'})
        .then(function() { loadTiles(); });
    });
  }

  document.getElementById('edit-close').onclick = function() {
    editBack.classList.remove('open');
  };

  editBack.onclick = function(e) {
    if (e.target === editBack) editBack.classList.remove('open');
  };

  document.getElementById('edit-save').onclick = async function() {
    var parsed = editorRead();
    if (!parsed) {
      editStatus.textContent = 'Invalid JSON';
      editStatus.style.color = '#f87171';
      return;
    }
    if (!parsed.title) {
      editStatus.textContent = 'A title is needed';
      editStatus.style.color = '#f87171';
      return;
    }
    var force = isNew ? '' : '&force=1';
    var r = await fetch(API + '/make/' + BALL + '/tiles/' + editName + '/tile.json?blot=/json' + force, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(parsed)
    });
    if (r.ok) {
      editStatus.textContent = 'Saved';
      editStatus.style.color = '#4ade80';
      setTimeout(function() { instBack(); loadTiles(); }, 400);
    } else {
      editStatus.textContent = 'Save failed';
      editStatus.style.color = '#f87171';
    }
  };

  loadTiles();
  loadHeaderMeta();
  loadHelperStatus();
  setInterval(function() {
    if (typeof document !== 'undefined' && document.hidden) return;
    loadWidgets();
  }, 300000);
  document.addEventListener('visibilitychange', function() {
    if (!document.hidden) {
      loadWidgets();
      loadHelperStatus();
    }
  });

  // Quick-jump command bar: Cmd/Ctrl+K or '/' focuses, shows ranked apps,
  // utilities, and Ship Helper in #cmd-results directly beneath #cmd-bar.
  // Arrow keys move selection, Enter activates the highlighted item, and
  // prefix '?' or Shift/Cmd/Ctrl+Enter triggers Ship Helper directly.
  (function wireCommandBar() {
    var inp = document.getElementById('cmd-input');
    var clr = document.getElementById('cmd-clear');
    var bar = document.getElementById('cmd-bar');
    var resBox = document.getElementById('cmd-results');
    if (!inp) return;
    if (resBox) {
      resBox.addEventListener('mousedown', function(e) {
        e.preventDefault();
      });
    }
    inp.addEventListener('input', function() {
      cmdQuery = inp.value.trim();
      cmdDropdownDismissed = false;
      cmdActiveIdx = 0;
      cmdActiveKey = null;
      if (clr) clr.style.display = cmdQuery ? '' : 'none';
      syncCmdBarHelperUI();
      renderCmdResults();
    });
    inp.addEventListener('focus', function() {
      if (cmdQuery && cmdDropdownDismissed) {
        cmdDropdownDismissed = false;
        renderCmdResults();
      }
    });
    inp.addEventListener('keydown', function(e) {
      if (e.isComposing || e.keyCode === 229 || helperModalOpen()) return;
      if (e.key === 'Escape') {
        if (cmdQuery) { clearCmdSearch(); } else { inp.blur(); }
      } else if (e.key === 'ArrowDown' && cmdQuery) {
        e.preventDefault();
        if (cmdDropdownDismissed) {
          cmdDropdownDismissed = false;
          renderCmdResults();
        } else if (cmdResultItems.length) {
          cmdActiveIdx = (cmdActiveIdx + 1) % cmdResultItems.length;
          syncCmdResultsActive(true);
        }
      } else if (e.key === 'ArrowUp' && cmdQuery) {
        e.preventDefault();
        if (cmdDropdownDismissed) {
          cmdDropdownDismissed = false;
          renderCmdResults();
        } else if (cmdResultItems.length) {
          cmdActiveIdx = (cmdActiveIdx - 1 + cmdResultItems.length) % cmdResultItems.length;
          syncCmdResultsActive(true);
        }
      } else if (e.key === 'Enter' && cmdQuery) {
        var canPrompt = (helperStatus && helperStatus.ready) || helperNeedsTopup();
        var forceAsk = (e.shiftKey || e.metaKey || e.ctrlKey) || helperUtil.isExplicitQuestion(cmdQuery);
        if (forceAsk && canPrompt && helperUtil.stripQuestionPrefix(cmdQuery)) {
          e.preventDefault();
          askFromCmdBar();
          return;
        }
        var active = cmdResultItems[cmdActiveIdx] || cmdResultItems[0] || null;
        if (active && active.kind === 'tile' && active.href && safeUrl(active.href)) {
          e.preventDefault();
          window.open(active.href, '_blank', 'noopener');
          resetCmdSearch(false);
          return;
        }
        if (active && active.kind === 'helper') {
          e.preventDefault();
          askFromCmdBar();
          return;
        }
        if (canPrompt && helperUtil.stripQuestionPrefix(cmdQuery)) {
          e.preventDefault();
          askFromCmdBar();
        }
      }
    });
    if (bar) {
      bar.addEventListener('focusout', function(e) {
        if (!cmdQuery || cmdDropdownDismissed) return;
        if (e.relatedTarget && bar.contains(e.relatedTarget)) return;
        dismissCmdDropdown();
      });
    }
    document.addEventListener('pointerdown', function(e) {
      if (!cmdQuery || cmdDropdownDismissed) return;
      if (bar && e.target && bar.contains(e.target)) return;
      dismissCmdDropdown();
    });
    document.addEventListener('keydown', function(e) {
      if (helperModalOpen()) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeHelperNow();
        }
        return;
      }
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      var inField = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (((e.metaKey || e.ctrlKey) && e.key && e.key.toLowerCase() === 'k') || (e.key === '/' && !inField)) {
        e.preventDefault();
        inp.focus();
        inp.select();
        if (cmdQuery && cmdDropdownDismissed) {
          cmdDropdownDismissed = false;
          renderCmdResults();
        }
      }
    });
  })();

  // -- get apps from ships --
  var peerGroups = [];
  // quotes too: peer and desk values go into attributes
  function escP(s) {
    var d = document.createElement('div');
    d.textContent = (s == null) ? '' : String(s);
    return d.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function peerSpin() {
    document.getElementById('peer-lists').innerHTML =
      '<div class="peer-spin"><div class="spinner"></div></div>';
  }
  // one panel for getting apps: three tabs (a ship's published desks,
  // the recommended desks that ship with grubbery, what is installed) and
  // a footer for the thing that is not an app at all, a pinned link
  function openAdd(which) {
    instBack();
    document.getElementById('get-backdrop').classList.add('open');
    addTab(which || 'ships');
  }
  function addTab(which) {
    var tabs = document.querySelectorAll('#add-tabs .dtab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-tab') === which);
    }
    var views = document.querySelectorAll('.add-view');
    for (var j = 0; j < views.length; j++) {
      views[j].style.display = views[j].id === which + '-view' ? '' : 'none';
    }
    if (which === 'ships') {
      subTab('ship');
    } else {
      document.getElementById('pub-sheet').style.display = 'none';
      document.getElementById('desks-list').style.display = '';
      loadDesks();
    }
  }
  // the Install tab's three ways in: a ship's published desks, the forge's
  // repos, or a source typed by hand
  function subTab(which) {
    var tabs = document.querySelectorAll('#sub-tabs .stab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', tabs[i].getAttribute('data-sub') === which);
    }
    var views = document.querySelectorAll('.sub-view');
    for (var j = 0; j < views.length; j++) {
      views[j].style.display = views[j].id === 'sub-' + which ? '' : 'none';
    }
    if (which === 'ship') {
      peerSpin();
      loadContacts();
      loadPeers();
      document.getElementById('peer-ship').focus();
    } else if (which === 'forge') {
      loadForgeRepos();
    } else if (which === 'stock') {
      loadStock();
    } else {
      document.getElementById('src-name').focus();
    }
  }
  // a button the user just clicked can vanish under a re-render (Get,
  // remove, publishing); the browser then scrolls the overflow-hidden
  // panel sideways to chase the focus. Every re-render settles it.
  function settlePanel() {
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    var p = document.getElementById('get-panel');
    if (p) p.scrollLeft = 0;
  }
  function closeGet(e) {
    if (e.target === document.getElementById('get-backdrop')) closeGetNow();
  }
  function closeGetNow() {
    document.getElementById('get-backdrop').classList.remove('open');
  }
  function loadStock() {
    var box = document.getElementById('stock-list');
    box.innerHTML = '<div class="peer-spin"><div class="spinner"></div></div>';
    fetch('/grubbery/tiles/desks/stock')
      .then(function(r) { return r.json(); })
      .then(function(items) {
        box.innerHTML = '';
        settlePanel();
        if (!items.length) { box.innerHTML = '<div class="papp-none">nothing recommended.</div>'; return; }
        items.forEach(function(it) {
          var row = document.createElement('div');
          row.className = 'papp';
          row.innerHTML =
            '<div class="papp-body">' +
              '<div class="papp-title">' + escP(it.title || it.name) +
                (it.setup === 'boot' ? '<span class="stock-badge ok">pre-installed</span>' : '') +
              '</div>' +
              '<div class="papp-sub">' + escP(it.repo) + ' · ' + escP(it.ref) + '</div>' +
            '</div>' +
            (it.synced
              ? '<button class="papp-get" disabled>Installed</button>'
              : '<button class="papp-get" data-name="' + escP(it.name) + '" onclick="syncOne(this)">Install</button>');
          box.appendChild(row);
        });
        if (items.some(function(it) { return !it.synced; })) {
          var foot = document.createElement('div');
          foot.className = 'stock-foot';
          foot.innerHTML = '<button class="hdr-btn primary" onclick="syncDefaults(this)">Install all</button>';
          box.appendChild(foot);
        }
      })
      .catch(function(e) {
        box.innerHTML = '<div class="papp-none">failed to load stock: ' + escP(String((e && e.message) || e)) + '</div>';
      });
  }
  function loadDesks() {
    var box = document.getElementById('desks-list');
    box.innerHTML = '<div class="peer-spin"><div class="spinner"></div></div>';
    fetch('/grubbery/tiles/desks/list')
      .then(function(r) { return r.json(); })
      .then(function(desks) {
        box.innerHTML = '';
        settlePanel();
        if (!desks.length) { box.innerHTML = '<div class="papp-none">no desks yet.</div>'; return; }
        desks.forEach(function(d) {
          var src = d.source || '';
          var srcLabel = src ? ((src[0] === '~' ? 'foreign source: ' : 'local source: ') + src) : 'no source';
          var url = (d.url && safeUrl(d.url)) ? d.url : ('/grubbery/desk/' + String(d.name).split('.')[0]);
          var row = document.createElement('div');
          row.className = 'papp';
          var share = d.share || [];
          var badge = '<span class="stock-badge ' + (share.length ? 'ok' : 'no') + '">' + escP(shareLabel(share)) + '</span>';
          row.innerHTML =
            '<div class="papp-body">' +
              '<div class="papp-title">' + escP(d.name) + ' ' + badge + '</div>' +
              '<div class="papp-sub">' + escP(srcLabel) + '</div>' +
            '</div>' +
            '<button class="papp-pub" data-pub="' + escP(d.name) + '">publishing</button>' +
            '<a class="papp-get" href="' + escP(url) + '">Open</a>' +
            '<button class="papp-un" data-desk="' + escP(d.name) + '">remove</button>';
          box.appendChild(row);
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-desk]'), function(b) {
          b.onclick = function() { removeDesk(b.getAttribute('data-desk'), b); };
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-pub]'), function(b) {
          b.onclick = function() {
            var name = b.getAttribute('data-pub');
            var d = desks.filter(function(x) { return x.name === name; })[0];
            openPublish(d);
          };
        });
      })
      .catch(function(e) {
        box.innerHTML = '<div class="papp-none">failed to load desks: ' + escP(String((e && e.message) || e)) + '</div>';
      });
  }
  // what a desk's publish button says: who may follow it
  function shareLabel(share) {
    if (!share.length) return 'private';
    if (share.indexOf('/public') >= 0) return 'public';
    return share.length === 1 ? share[0] : share.length + ' groups';
  }
  // the publish sheet: every usergroup on this ship with a tick for the
  // ones this desk is open to; a tick posts the share command and the
  // follower rebuilds the public listing behind it
  var pubDesk = null;
  function openPublish(d) {
    pubDesk = d;
    document.getElementById('pub-title').textContent = 'Publish ' + d.name.replace(/\.desk$/, '');
    document.getElementById('desks-list').style.display = 'none';
    document.getElementById('pub-sheet').style.display = '';
    settlePanel();
    var box = document.getElementById('pub-groups');
    box.innerHTML = '<div class="peer-spin"><div class="spinner"></div></div>';
    fetch('/apps/grubbery/peers.json')
      .then(function(r) { return r.json(); })
      .then(function(groups) {
        box.innerHTML = '';
        groups.sort(function(a, b) { return a.public ? -1 : b.public ? 1 : a.name < b.name ? -1 : 1; });
        groups.forEach(function(g) {
          var on = (d.share || []).indexOf(g.name) >= 0;
          var row = document.createElement('label');
          row.className = 'pub-row';
          var who = g.public ? 'every ship' : (g.members.length + ' ship' + (g.members.length === 1 ? '' : 's'));
          row.innerHTML =
            '<input type="checkbox"' + (on ? ' checked' : '') + '>' +
            '<span class="pub-name">' + escP(g.name) + '</span>' +
            '<span class="pub-who">' + escP(who) + '</span>';
          var cb = row.querySelector('input');
          cb.onchange = function() {
            cb.disabled = true;
            var cmd = { name: d.name.replace(/\.desk$/, '') };
            cmd[cb.checked ? 'add' : 'remove'] = g.name;
            fetch('/grubbery/tiles/desks/share', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(cmd)
            }).then(function(r) {
              cb.disabled = false;
              if (!r.ok) { cb.checked = !cb.checked; return; }
              d.share = (d.share || []).filter(function(x) { return x !== g.name; });
              if (cb.checked) d.share.push(g.name);
            });
          };
          box.appendChild(row);
        });
        if (!groups.length) box.innerHTML = '<div class="papp-none">no usergroups on this ship.</div>';
      })
      .catch(function(e) {
        box.innerHTML = '<div class="papp-none">failed to load groups: ' + escP(String((e && e.message) || e)) + '</div>';
      });
  }
  function closePublish() {
    pubDesk = null;
    document.getElementById('pub-sheet').style.display = 'none';
    document.getElementById('desks-list').style.display = '';
    loadDesks();
  }
  // remove a whole desk and every app it ships, from the Installed tab
  function removeDesk(name, btn) {
    var word = name.replace(/\.desk$/, '');
    var msg = 'CAREFUL: this removes the whole desk "' + word + '" and every app it ships. '
      + 'All their data is permanently deleted. Type "' + word + '" to confirm:';
    dialog(msg, { input: true, ok: 'Remove', danger: true }).then(function(typed) {
    if ((typed || '').trim() !== word) return;
    btn.disabled = true; btn.textContent = 'removing…';
    fetch('/grubbery/tiles/uninstall', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ root: '/apps/shell/desks/' + name })
    }).then(function(r) {
      // a refused uninstall used to land here unread: the button said
      // "removing…", the list reloaded unchanged, and the desk was still
      // there with nothing said. Say what happened instead.
      if (!r.ok) {
        return r.text().then(function(t) {
          btn.disabled = false;
          btn.textContent = 'remove';
          dialog('remove failed (' + r.status + '): ' + (t || 'no reason given'), { notice: true });
        });
      }
      setTimeout(loadDesks, 800);
      setTimeout(loadTiles, 1000);
    });
    });
  }
  function syncOne(btn) {
    var name = btn.getAttribute('data-name');
    var orig = btn.textContent;
    btn.disabled = true; btn.textContent = 'Installing…';
    fetch('/grubbery/tiles/desks/sync', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name })
    })
      .then(function() { loadStock(); })
      .catch(function(e) {
        dialog('sync failed: ' + String((e && e.message) || e), { notice: true });
        btn.disabled = false; btn.textContent = orig;
      });
  }
  function syncDefaults(btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'Installing…'; }
    fetch('/grubbery/tiles/desks/sync-defaults', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}'
    })
      .then(function() { loadStock(); })
      .catch(function(e) { dialog('install failed: ' + String((e && e.message) || e), { notice: true }); })
      .then(function() { if (btn) { btn.disabled = false; btn.textContent = 'Install all'; } });
  }
  // the typed source: any spelling the desk nexus takes. The name and
  // permissions screen is the same one a picked app gets.
  function installFromForm() {
    var name = document.getElementById('src-name').value.trim();
    var code = document.getElementById('src-code').value.trim();
    if (!code) { document.getElementById('src-code').focus(); return; }
    if (!name) {
      // the source's last real segment is a fair default name
      name = code.replace(/\/+$/, '').split('/').filter(function(s) { return s && s !== 'code'; }).pop() || '';
      name = name.replace(/\.(git_repo|desk)$/, '');
    }
    openInstall({ name: name, code: code, title: name, source: code }, null);
  }
  // the forge's repos: each one a source a desk can follow
  function loadForgeRepos() {
    var box = document.getElementById('forge-list');
    box.innerHTML = '<div class="peer-spin"><div class="spinner"></div></div>';
    fetch('/grubbery/tiles/desks/forge-repos')
      .then(function(r) { return r.json(); })
      .then(function(repos) {
        box.innerHTML = '';
        settlePanel();
        if (!repos.length) { box.innerHTML = '<div class="papp-none">no repos in your forge yet.</div>'; return; }
        repos.forEach(function(rp) {
          var row = document.createElement('div');
          row.className = 'papp';
          row.innerHTML =
            '<div class="papp-body">' +
              '<div class="papp-title">' + escP(rp.name) + '</div>' +
              '<div class="papp-sub">' + escP(rp.code) + '</div>' +
            '</div>' +
            '<button class="papp-get">Get</button>';
          var b = row.querySelector('button');
          b.onclick = function() {
            openInstall({ name: rp.name, code: rp.code, title: rp.name, source: 'your forge' }, b);
          };
          box.appendChild(row);
        });
      })
      .catch(function(e) {
        box.innerHTML = '<div class="papp-none">failed to load forge repos: ' + escP(String((e && e.message) || e)) + '</div>';
      });
  }
  function peerPost(path, body) {
    return fetch('/grubbery/tiles/desks/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
  }
  function peerAdd() {
    var inp = document.getElementById('peer-ship');
    var s = inp.value.trim();
    if (!s) return;
    if (s[0] !== '~') s = '~' + s;
    peerSpin();
    peerPost('peers', { add: s }).then(function() {
      inp.value = '';
      setTimeout(loadPeers, 1500);
    });
  }
  function peerDel(s) {
    peerPost('peers', { del: s }).then(function() { setTimeout(loadPeers, 500); });
  }
  // btn is the picker row's button when there is one; a typed source has
  // none, and its outcome shows in the Installed tab and the grid
  function installPeerApp(a, btn, name) {
    function say(text, enabled) { if (btn) { btn.textContent = text; btn.disabled = !enabled; } }
    say('installing...', false);
    var body = { name: name || a.name, code: a.code };
    peerPost('add', body)
      .then(function(r) {
        if (r.status === 409) {
          dialog('A desk named "' + (name || a.name) + '" already exists here. Install under a different name:', { input: true, ok: 'Install' })
            .then(function(alt) {
              if (alt && alt.trim()) { installPeerApp(a, btn, alt.trim()); return; }
              say('Get', true);
            });
          return;
        }
        if (!r.ok) {
          say('failed', true);
          if (!btn) dialog('install failed: ' + r.status, { notice: true });
          return;
        }
        say('installed', false);
        if (!btn) {
          document.getElementById('src-name').value = '';
          document.getElementById('src-code').value = '';
          addTab('mine');
        }
        setTimeout(loadTiles, 1200);
        setTimeout(loadPeers, 1500);
      });
  }
  function weirLines(v) {
    return v.split(String.fromCharCode(10)).map(function(s) { return s.trim(); })
      .filter(function(s) { return s.charAt(0) === '/' || s.slice(0, 2) === '..'; });
  }
  function openInstall(a, btn) {
    fetch('/grubbery/tiles/desks/taken')
      .then(function(r) { return r.json(); })
      .then(function(taken) { renderInstall(a, btn, taken); });
  }
  function instBack() {
    var panel = document.getElementById('get-panel');
    panel.classList.remove('inst');
    panel.classList.remove('pin');
    document.getElementById('get-title').textContent = 'Install';
    settlePanel();
  }
  function renderInstall(a, btn, taken) {
    var ov = document.getElementById('inst-screen');
    var icon = a.icon
      ? '<img class="papp-icon" src="' + escP(a.icon) + '">'
      : '<div class="papp-icon" style="background:' + escP(a.color || '#8558b0') + '"></div>';
    ov.innerHTML =
      '<div class="inst-app">' + icon +
        '<div><div class="inst-app-title">' + escP(a.title || a.name) + '</div>' +
        '<div class="inst-app-sub">from ' + escP(a.ship || a.source || '') + '</div></div></div>' +
      '<label class="inst-lab">install as</label>' +
        '<div class="inst-row"><span class="inst-pre">/apps/shell/desks/</span>' +
          '<input id="inst-name" spellcheck="false">' +
          '<span class="inst-pre">.desk</span></div>' +
        '<div id="inst-avail"></div>' +
        '<label class="inst-lab">permissions</label>' +
      '<div class="inst-note">Installs <b>fully sandboxed</b> — the app cannot read, message, ' +
        'or write anything outside its own folder. If it needs more, it declares each path it ' +
        'wants and you review and grant them in <a href="/apps/grubbery/permits">Permission ' +
        'Management</a> after install.</div>' +
      '';
    document.getElementById('inst-foot').innerHTML =
      '<button id="inst-cancel">cancel</button>' +
      '<button class="go" id="inst-go">install</button>';
    document.getElementById('get-panel').classList.add('inst');
    settlePanel();
    document.getElementById('get-title').textContent = 'Install ' + (a.title || a.name);
    var nameInp = ov.querySelector('#inst-name');
    var avail = ov.querySelector('#inst-avail');
    var go = document.getElementById('inst-go');
    nameInp.value = a.name;
    function checkName() {
      var n = nameInp.value.trim();
      if (!n) { avail.textContent = ''; go.disabled = true; return; }
      var dir = n + '.desk';
      var bad = taken.indexOf(dir) >= 0;
      avail.textContent = '/apps/shell/desks/' + dir + (bad ? ' is taken' : ' is available');
      avail.className = bad ? 'bad' : 'ok';
      go.disabled = bad;
    }
    nameInp.oninput = checkName;
    checkName();
    document.getElementById('inst-cancel').onclick = instBack;
    go.onclick = function() {
      instBack();
      installPeerApp(a, btn, nameInp.value.trim());
    };
  }
  function uninstallPeerApp(a, btn) {
    var msg = 'CAREFUL: this permanently deletes ' + a.local + ' and all its data. Type "' + a.local + '" to confirm:';
    dialog(msg, { input: true, ok: 'Remove', danger: true }).then(function(word) {
      if ((word || '').trim() !== a.local) return;
      btn.disabled = true;
      btn.textContent = 'removing...';
      peerPost('delete', { app: a.local })
        .then(function() {
          setTimeout(loadPeers, 800);
          setTimeout(loadTiles, 1000);
        });
    });
  }
  // ask a peer for its storefront again, now. Their list only arrives when
  // they change something, so a card that was built while their ship was
  // unreachable — or before their desk had a tile — stays wrong until
  // asked for again.
  function peerRefresh(ship, btn) {
    var orig = btn.textContent;
    btn.disabled = true; btn.textContent = 'refreshing…';
    fetch('/grubbery/tiles/desks/refresh', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ship: ship })
    }).then(function(r) {
      if (!r.ok) {
        return r.text().then(function(t) {
          btn.disabled = false; btn.textContent = orig;
          dialog('refresh failed (' + r.status + '): ' + (t || 'no reason given'), { notice: true });
        });
      }
      // the fetch happens in their mirror's own fiber; give it a moment
      setTimeout(loadPeers, 2500);
    }).catch(function() { btn.disabled = false; btn.textContent = orig; });
  }
  function loadPeers() {
    fetch('/grubbery/tiles/desks/peers')
      .then(function(r) { return r.json(); })
      .then(function(groups) {
        peerGroups = groups;
        var box = document.getElementById('peer-lists');
        box.innerHTML = '';
        settlePanel();
        if (!groups.length) {
          box.innerHTML = '<div class="papp-none">no ships yet. search for one above.</div>';
          return;
        }
        groups.forEach(function(g, gi) {
          var div = document.createElement('div');
          var apps = (g.apps || []).map(function(a, ai) {
            var icon = a.icon
              ? '<img class="papp-icon" src="' + escP(a.icon) + '">'
              : '<div class="papp-icon" style="background:' + escP(a.color || '#8558b0') + '"></div>';
            return '<div class="papp">' + icon +
              '<div class="papp-body">' +
                '<div class="papp-title">' + escP(a.title || a.name) + '</div>' +
                // what the desk says about itself, when it ships a tile;
                // the path is what you get when it doesn't
                '<div class="papp-sub">' + escP(a.info || a.path) + '</div>' +
              '</div>' +
              (a.installed
                ? '<button class="papp-get" disabled>Installed</button>' +
                  '<button class="papp-un" data-ug="' + gi + '" data-ua="' + ai + '">uninstall</button>'
                : '<button class="papp-get" data-g="' + gi + '" data-a="' + ai + '">Get</button>') +
            '</div>';
          }).join('');
          div.innerHTML =
            '<div class="peer-head"><b>' + escP(g.ship) + '</b>' +
            '<button class="peer-rf" data-rf="' + escP(g.ship) + '">refresh</button>' +
            '<button class="peer-rm" data-ship="' + escP(g.ship) + '">remove</button></div>' +
            (apps || '<div class="papp-none">nothing published</div>');
          box.appendChild(div);
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-g]'), function(b) {
          b.onclick = function() {
            openInstall(peerGroups[+b.getAttribute('data-g')].apps[+b.getAttribute('data-a')], b);
          };
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-ug]'), function(b) {
          b.onclick = function() {
            uninstallPeerApp(peerGroups[+b.getAttribute('data-ug')].apps[+b.getAttribute('data-ua')], b);
          };
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-ship]'), function(b) {
          b.onclick = function() { peerDel(b.getAttribute('data-ship')); };
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-rf]'), function(b) {
          b.onclick = function() { peerRefresh(b.getAttribute('data-rf'), b); };
        });
      })
      .catch(function(e) {
        document.getElementById('peer-lists').innerHTML =
          '<div class="papp-none">failed to load peers: ' + escP(String((e && e.message) || e)) + '</div>';
      });
  }
  var peerContacts = [];
  function loadContacts() {
    fetch('/grubbery/contacts/api/overlays')
      .then(function(r) { return r.json(); })
      .then(function(data) {
        peerContacts = Object.keys(data).map(function(ship) {
          var f = data[ship] || {};
          var nick = (f.nickname && f.nickname.s) || f.nickname || '';
          if (typeof nick !== 'string') nick = '';
          return { ship: ship, nick: nick, sort: nick ? nick.toLowerCase() : ship };
        });
        peerContacts.sort(function(a, b) { return a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0; });
      })
      .catch(function() { peerContacts = []; });
  }
  function hideSuggest() {
    document.getElementById('peer-suggest').classList.remove('open');
  }
  function renderSuggest() {
    var box = document.getElementById('peer-suggest');
    var raw = document.getElementById('peer-ship').value.trim();
    if (!raw) { hideSuggest(); return; }
    var q = raw.toLowerCase().replace(/^~/, '');
    var have = {};
    peerGroups.forEach(function(g) { have[g.ship] = true; });
    var matches = peerContacts.filter(function(c) {
      if (have[c.ship]) return false;
      if (!q) return true;
      return c.ship.replace('~', '').indexOf(q) >= 0 || c.nick.toLowerCase().indexOf(q) >= 0;
    }).slice(0, 8);
    if (!matches.length) { hideSuggest(); return; }
    box.innerHTML = matches.map(function(c) {
      return '<div class="psug" data-ship="' + escP(c.ship) + '">' +
        (c.nick ? '<span class="psug-nick">' + escP(c.nick) + '</span>' : '') +
        '<span class="psug-ship">' + escP(c.ship) + '</span></div>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('.psug'), function(row) {
      row.onmousedown = function(e) {
        e.preventDefault();
        document.getElementById('peer-ship').value = row.getAttribute('data-ship');
        hideSuggest();
        peerAdd();
      };
    });
    box.classList.add('open');
  }
  var peerInp = document.getElementById('peer-ship');
  peerInp.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') { hideSuggest(); peerAdd(); }
    if (e.key === 'Escape') hideSuggest();
  });
  peerInp.addEventListener('input', renderSuggest);
  peerInp.addEventListener('focus', renderSuggest);
  peerInp.addEventListener('blur', function() { setTimeout(hideSuggest, 150); });
