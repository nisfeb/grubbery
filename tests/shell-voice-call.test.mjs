import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHELL_UI = path.join(ROOT, 'desk/gub/nex/shell/ui');

const homeHtml = fs.readFileSync(path.join(SHELL_UI, 'home.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(SHELL_UI, 'style.css'), 'utf8');
const trinityJs = fs.readFileSync(path.join(SHELL_UI, 'trinity-bar.js'), 'utf8');
const appJs = fs.readFileSync(path.join(SHELL_UI, 'app.js'), 'utf8');

class ClassList {
  constructor() { this.set = new Set(); }
  add(...cs) { cs.forEach((c) => { if (c) this.set.add(c); }); }
  remove(...cs) { cs.forEach((c) => { this.set.delete(c); }); }
  contains(c) { return this.set.has(c); }
  toggle(c, f) {
    const on = f === undefined ? !this.set.has(c) : !!f;
    if (on) this.set.add(c); else this.set.delete(c);
    return on;
  }
}

class StubNode {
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
    this.value = '';
    this.disabled = false;
    this.href = '';
    this.target = '';
    this.rel = '';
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
  setAttribute(k, v) {
    this.attributes[k] = String(v);
    if (k === 'href') this.href = String(v);
    if (k === 'target') this.target = String(v);
    if (k === 'rel') this.rel = String(v);
  }
  getAttribute(k) {
    if (k === 'href' && this.href) return this.href;
    if (k === 'target' && this.target) return this.target;
    if (k === 'rel' && this.rel) return this.rel;
    return this.attributes[k] ?? null;
  }
  removeAttribute(k) { delete this.attributes[k]; }
  hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); }
  addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); }
  removeEventListener(ev, fn) {
    const arr = this._listeners[ev];
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }
  focus() { this._focused = true; }
  blur() { this._focused = false; }
  contains(n) { let cur = n; while (cur) { if (cur === this) return true; cur = cur.parentNode; } return false; }
  querySelectorAll() { return []; }
  querySelector() { return null; }
}

function makeVoiceEnv(opts = {}) {
  const byId = new Map();
  const root = new StubNode('body');
  const reg = (id, tag = 'div') => {
    const n = new StubNode(tag);
    n.id = id;
    byId.set(id, n);
    root.appendChild(n);
    return n;
  };
  for (const id of [
    'pinned-section', 'pinned-empty', 'pinned-add-btn', 'tiles', 'loading-tile',
    'edit-backdrop', 'edit-title', 'edit-json', 'edit-status', 'edit-close', 'edit-save',
    'edit-raw', 'edit-edit', 'edit-uninstall', 'edit-hide', 'edit-preview', 'edit-preview-title',
    'edit-fields', 'edit-form', 'f-title', 'f-href', 'f-info', 'f-color', 'f-color-pick', 'f-image', 'f-kind',
    'call-btn', 'dialer-backdrop', 'dialer-panel', 'dialer-picker', 'dialer-input', 'dialer-status',
    'dialer-mic-row', 'dialer-mic-select', 'dialer-mic-allow', 'dialer-min-btn', 'dialer-close-btn',
    'dialer-recents', 'dialer-contacts',
    'call-stage', 'call-peer-av-wrap', 'call-peer-av', 'call-peer-name', 'call-peer-ship',
    'call-feedback-bars', 'call-state', 'call-timer',
    'call-notice', 'call-io', 'call-mic-select', 'call-spk-select', 'call-spk-row',
    'call-mute-btn', 'call-mute-ico', 'call-mute-lbl', 'call-hangup-btn', 'call-retry-btn', 'call-back-btn',
    'call-pill', 'call-pill-main', 'call-pill-av', 'call-pill-name', 'call-pill-status',
    'call-pill-mute', 'call-pill-mute-ico', 'call-pill-expand', 'call-pill-hangup'
  ]) {
    reg(id);
  }
  const trinityEl = reg('trinity-bar', 'grubbery-trinity');
  const syncedPayloads = [];
  trinityEl.setData = (patch) => syncedPayloads.push(patch);

  const remoteAudio = reg('call-remote-audio', 'audio');
  remoteAudio.setSinkId = () => Promise.resolve();
  remoteAudio.play = () => Promise.resolve();

  const trSandbox = {
    window: {},
    document: { createElement: () => new StubNode('div'), documentElement: new StubNode('html') },
    customElements: { define() {}, get() { return null; } },
    HTMLElement: class {},
    console,
    Object, Array, String, Number, Math, JSON, Date, RegExp, parseInt, parseFloat, isFinite, encodeURIComponent
  };
  trSandbox.window = trSandbox;
  vm.createContext(trSandbox);
  vm.runInContext(trinityJs, trSandbox, { filename: 'trinity-bar.js' });

  const OFFER_FPR = 'sha-256 11:22:33:44:55:66';
  const OFFER_SDP = `v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\na=fingerprint:${OFFER_FPR}\r\n`;
  const ANSWER_FPR = 'sha-256 aa:bb:cc:dd:ee:ff';
  const ANSWER_SDP = `v=0\r\no=- 2 2 IN IP4 127.0.0.1\r\na=fingerprint:sha-256 AA:BB:CC:DD:EE:FF\r\n`;

  const state = {
    ownShip: opts.ownShip || '~dozzod-dozzod-dozzod-dozzod--dozzod-dozzod-dozzod-dozzod',
    iceServers: opts.iceServers !== undefined ? opts.iceServers : [],
    iceStatus: opts.iceStatus !== undefined ? opts.iceStatus : 200,
    devicesLabeled: opts.devicesLabeled !== undefined ? opts.devicesLabeled : false,
    denyMic: !!opts.denyMic,
    micError: opts.micError || null,
    permState: opts.permState || null,
    asyncGather: !!opts.asyncGather,
    gumCalls: [],
    createdTracks: [],
    channelPuts: [],
    esInstances: [],
    pcInstances: [],
    openedTabs: [],
    oscBursts: [],
    docListeners: {},
    winListeners: {},
    locationObj: {
      origin: 'https://urbit.example',
      hash: '',
      pathname: '/apps/grubbery',
      search: '',
      href: 'https://urbit.example/apps/grubbery'
    },
    OFFER_FPR, OFFER_SDP, ANSWER_FPR, ANSWER_SDP
  };

  class FakeTrack {
    constructor(id, devId) {
      this.id = id;
      this.devId = devId || '';
      this.kind = 'audio';
      this.enabled = true;
      this.stopped = false;
      state.createdTracks.push(this);
    }
    stop() { this.stopped = true; }
    getSettings() { return { deviceId: this.devId }; }
  }
  class FakeStream {
    constructor(tracks) { this.tracks = Array.isArray(tracks) ? tracks : [tracks]; }
    getTracks() { return this.tracks; }
    getAudioTracks() { return this.tracks.filter((t) => t.kind === 'audio'); }
  }
  let sseSeq = 200;
  class FakeEventSource {
    constructor(url) { this.url = url; this.closed = false; this.readyState = 1; state.esInstances.push(this); }
    close() { this.closed = true; this.readyState = 2; }
    emit(obj, lastEventId) {
      const idStr = lastEventId != null ? String(lastEventId) : String(++sseSeq);
      if (this.onmessage) this.onmessage({ data: JSON.stringify(obj), lastEventId: idStr });
    }
  }
  class FakeRTCPeerConnection {
    constructor(cfg) {
      this.cfg = cfg;
      this.iceGatheringState = state.asyncGather ? 'new' : 'complete';
      this.signalingState = 'stable';
      this.connectionState = 'new';
      this.iceConnectionState = 'new';
      this.localDescription = null;
      this.remoteDescription = null;
      this.closed = false;
      this.senders = [];
      this.listeners = {};
      this.offerCalls = [];
      state.pcInstances.push(this);
    }
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    removeEventListener(ev, fn) {
      const arr = this.listeners[ev];
      if (!arr) return;
      const i = arr.indexOf(fn);
      if (i >= 0) arr.splice(i, 1);
    }
    emitEvent(ev, payload) {
      for (const fn of (this.listeners[ev] || []).slice()) fn(payload);
    }
    addTrack(track) {
      const sender = { track, replaceTrack: (next) => { sender.track = next; return Promise.resolve(); } };
      this.senders.push(sender);
      return sender;
    }
    getSenders() { return this.senders; }
    createOffer(options) {
      this.offerCalls.push(options || {});
      this._pendingRestartOffer = !!(options && options.iceRestart);
      return Promise.resolve({ type: 'offer', sdp: OFFER_SDP });
    }
    setLocalDescription(desc) {
      if (desc && desc.type === 'rollback') {
        this.signalingState = 'stable';
        return Promise.resolve();
      }
      this.localDescription = desc;
      if (desc && desc.type === 'offer') this.signalingState = 'have-local-offer';
      const isRestart = !!this._pendingRestartOffer;
      this._pendingRestartOffer = false;
      if (isRestart) {
        // Real browsers keep iceGatheringState === 'complete' synchronously when setLocalDescription
        // resolves on an ICE restart, then transition to 'gathering' -> 'complete' asynchronously.
        this.iceGatheringState = 'complete';
        setTimeout(() => {
          this.iceGatheringState = 'gathering';
          this.emitEvent('icegatheringstatechange', {});
          setTimeout(() => {
            this.localDescription = { type: 'offer', sdp: OFFER_SDP + 'a=candidate:restart 1 udp 1 198.51.100.1 5000 typ srflx\r\n' };
            this.iceGatheringState = 'complete';
            this.emitEvent('icecandidate', { candidate: null });
            this.emitEvent('icegatheringstatechange', {});
          }, 8);
        }, 4);
      } else if (state.asyncGather) {
        this.iceGatheringState = 'gathering';
        setTimeout(() => {
          this.iceGatheringState = 'complete';
          this.emitEvent('icecandidate', { candidate: null });
          this.emitEvent('icegatheringstatechange', {});
        }, 5);
      }
      return Promise.resolve();
    }
    setRemoteDescription(desc) {
      this.remoteDescription = desc;
      this.signalingState = 'stable';
      return Promise.resolve();
    }
    close() { this.closed = true; this.signalingState = 'closed'; }
  }
  class FakeAudioContext {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    setSinkId() { return Promise.resolve(); }
    createGain() {
      return {
        gain: {
          value: 0,
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          cancelScheduledValues() {},
          setTargetAtTime() {}
        },
        connect() {}
      };
    }
    createOscillator() {
      const entry = { freq: 0, started: false, stopped: false };
      state.oscBursts.push(entry);
      return {
        type: 'sine',
        frequency: {
          setValueAtTime(v) { entry.freq = v; },
          set value(v) { entry.freq = v; },
          get value() { return entry.freq; }
        },
        connect() {},
        start() { entry.started = true; },
        stop() { entry.stopped = true; }
      };
    }
  }

  let trackSeq = 0;
  const storage = new Map();
  const document = {
    body: root,
    documentElement: new StubNode('html'),
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => new StubNode(tag),
    createTextNode: (t) => { const n = new StubNode('#text'); n._text = String(t); return n; },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (ev, fn) => { (state.docListeners[ev] = state.docListeners[ev] || []).push(fn); }
  };

  const sandbox = {
    document,
    RTCPeerConnection: FakeRTCPeerConnection,
    EventSource: FakeEventSource,
    MediaStream: FakeStream,
    AudioContext: FakeAudioContext,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v))
    },
    location: state.locationObj,
    history: { replaceState: () => {} },
    navigator: {
      permissions: state.permState ? {
        query: () => Promise.resolve({ state: state.permState })
      } : undefined,
      mediaDevices: {
        getUserMedia: (constraints) => {
          state.gumCalls.push(constraints);
          if (state.micError) {
            const err = new Error(state.micError.message || state.micError.name);
            err.name = state.micError.name;
            return Promise.reject(err);
          }
          if (state.denyMic) {
            const err = new Error('Permission denied');
            err.name = 'NotAllowedError';
            return Promise.reject(err);
          }
          state.devicesLabeled = true;
          const devId = constraints && constraints.audio && constraints.audio.deviceId && constraints.audio.deviceId.exact;
          return Promise.resolve(new FakeStream(new FakeTrack('track-' + (++trackSeq), devId || 'mic-1')));
        },
        enumerateDevices: () => Promise.resolve(state.devicesLabeled ? [
          { kind: 'audioinput', deviceId: 'mic-1', label: 'Studio USB Mic' },
          { kind: 'audioinput', deviceId: 'mic-2', label: 'AirPods Mic' },
          { kind: 'audiooutput', deviceId: 'spk-1', label: 'Desk Speakers' }
        ] : [
          { kind: 'audioinput', deviceId: '', label: '' }
        ]),
        addEventListener: () => {},
        removeEventListener: () => {}
      },
      clipboard: { writeText: () => Promise.resolve() }
    },
    window: {
      requestIdleCallback: () => {},
      grubberyTrinity: trSandbox.grubberyTrinity,
      open: (url, target, features) => { state.openedTabs.push({ url, target, features }); return {}; },
      addEventListener: (ev, fn) => { (state.winListeners[ev] = state.winListeners[ev] || []).push(fn); },
      removeEventListener: (ev, fn) => {
        const arr = state.winListeners[ev];
        if (!arr) return;
        const i = arr.indexOf(fn);
        if (i >= 0) arr.splice(i, 1);
      }
    },
    console,
    fetch: (url, init) => {
      if (url === '/apps/grubbery/profile.json') {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ship: state.ownShip }) });
      }
      if (url === '/~/scry/trunk/ice.json') {
        const ok = state.iceStatus >= 200 && state.iceStatus < 300;
        return Promise.resolve({ ok, status: state.iceStatus, json: () => Promise.resolve(state.iceServers) });
      }
      if (String(url).startsWith('/~/channel/')) {
        const body = JSON.parse(init.body);
        state.channelPuts.push({ url, body, keepalive: !!init.keepalive });
        const es = state.esInstances[state.esInstances.length - 1];
        for (const act of body) {
          if (act.action === 'poke' && es) {
            setTimeout(() => es.emit({ id: act.id, response: 'poke', ok: 'ok' }), 0);
          }
        }
        return Promise.resolve({ ok: true, status: 204, text: () => Promise.resolve('') });
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
    },
    setInterval: (fn, ms) => { const t = setInterval(fn, ms); if (t && t.unref) t.unref(); return t; },
    clearInterval,
    setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); if (t && t.unref) t.unref(); return t; },
    clearTimeout,
    URL,
    Promise, Date, Object, Array, String, Number, Math, JSON, encodeURIComponent, parseInt, parseFloat, isFinite
  };
  sandbox.window.document = document;
  sandbox.window.AudioContext = FakeAudioContext;
  vm.createContext(sandbox);
  vm.runInContext(appJs, sandbox, { filename: 'app.js' });

  return { sandbox, byId, state, syncedPayloads, remoteAudio, FakeTrack };
}

test('home.html and style.css wire pre-call mic selector, ringing animations, floating call pill, and detached remote audio', () => {
  // <audio id="call-remote-audio"> must live OUTSIDE #dialer-backdrop so minimizing never silences audio
  const dialerStart = homeHtml.indexOf('id="dialer-backdrop"');
  const pillIdx = homeHtml.indexOf('id="call-pill"');
  const audioIdx = homeHtml.indexOf('id="call-remote-audio"');
  assert.ok(dialerStart > 0 && pillIdx > dialerStart && audioIdx > pillIdx,
    '#call-remote-audio sits outside #dialer-backdrop beside #call-pill');
  assert.match(homeHtml, /id="dialer-mic-select"/);
  assert.match(homeHtml, /id="dialer-mic-allow"/);
  assert.match(homeHtml, /id="dialer-min-btn"/);
  assert.match(homeHtml, /id="call-peer-av-wrap"/);
  assert.match(homeHtml, /id="call-feedback-bars"/);

  assert.match(styleCss, /@keyframes call-ring-pulse/);
  assert.match(styleCss, /@keyframes call-bar-wave/);
  assert.match(styleCss, /\.call-pill\s*\{/);
  assert.match(styleCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.call-ring-wave/);
});

test('Opening dialer requests microphone permission before dialing so mic selector works immediately', async () => {
  const { sandbox, byId, state } = makeVoiceEnv({ devicesLabeled: false });
  await new Promise((r) => setTimeout(r, 15));

  vm.runInContext('openQuickDialer();', sandbox);
  await new Promise((r) => setTimeout(r, 25));

  // Permission probe called getUserMedia once, stopped probe track immediately, and populated mic selector
  assert.equal(state.gumCalls.length, 1);
  assert.equal(state.createdTracks[0].stopped, true, 'pre-call permission probe stops mic track immediately');
  assert.equal(byId.get('dialer-mic-row').style.display, '');
  assert.equal(byId.get('dialer-mic-select').children.length, 2);
  assert.equal(byId.get('dialer-mic-select').children[0].textContent, 'Studio USB Mic');
  assert.equal(byId.get('dialer-mic-select').children[1].textContent, 'AirPods Mic');
  assert.equal(byId.get('call-mic-select').children.length, 2, 'in-call mic selector is pre-populated too');

  // Selecting AirPods Mic before dialing applies that exact deviceId when the call starts
  byId.get('dialer-mic-select').value = 'mic-2';
  byId.get('dialer-mic-select').onchange();
  vm.runInContext(`startVoiceCall('~zod', 'Zod');`, sandbox);
  await new Promise((r) => setTimeout(r, 35));

  const lastGum = JSON.parse(JSON.stringify(state.gumCalls[state.gumCalls.length - 1]));
  assert.deepEqual(lastGum, { audio: { deviceId: { exact: 'mic-2' } } });
  vm.runInContext('hangupVoiceCall();', sandbox);

  // Denied mic permission shows Allow mic retry button, 'Microphone access blocked' in selector, and blocks dialing
  const deniedEnv = makeVoiceEnv({ devicesLabeled: false, denyMic: true });
  await new Promise((r) => setTimeout(r, 15));
  vm.runInContext('openQuickDialer();', deniedEnv.sandbox);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(deniedEnv.byId.get('dialer-mic-allow').style.display, '');
  assert.equal(deniedEnv.byId.get('dialer-mic-select').children[0].textContent, 'Microphone access blocked');
  assert.match(deniedEnv.byId.get('dialer-status').textContent, /microphone/i);

  vm.runInContext(`startVoiceCall('~zod', 'Zod');`, deniedEnv.sandbox);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(deniedEnv.state.channelPuts.length, 0, 'denied mic never opens Eyre channel or rings peer');
  assert.match(deniedEnv.byId.get('call-notice').textContent, /Microphone permission denied/i);

  // Granting via Allow mic retry recovers cleanly
  deniedEnv.state.denyMic = false;
  vm.runInContext('requestDialerMicPermission();', deniedEnv.sandbox);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(deniedEnv.byId.get('dialer-mic-allow').style.display, 'none');
  assert.equal(deniedEnv.byId.get('dialer-mic-select').children.length, 2);
});

test('Comet-to-comet calls with empty %trunk ice.json use Trunk STUN fallback, async gather, case-insensitive DTLS, and iceConnectionState transitions', async () => {
  const cometA = '~dozzod-dozzod-dozzod-dozzod--dozzod-dozzod-dozzod-dozzod';
  const cometB = '~marzod-marzod-marzod-marzod--marzod-marzod-marzod-marzod';
  const { sandbox, byId, state, remoteAudio, FakeTrack } = makeVoiceEnv({
    ownShip: cometA,
    iceServers: [],
    devicesLabeled: true,
    asyncGather: true
  });
  await new Promise((r) => setTimeout(r, 15));

  // Pure helper invariants: normalizeIceServers([]) stays [] (no Google STUN), resolveCallIceServers falls back to Trunk STUN
  assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('dialerUtil.normalizeIceServers([])', sandbox))), []);
  const fallbackPlan = JSON.parse(JSON.stringify(vm.runInContext('dialerUtil.resolveCallIceServers([])', sandbox)));
  assert.equal(fallbackPlan.usedFallback, true);
  assert.deepEqual(fallbackPlan.servers, [{ urls: 'stun:trunk.nisfeb.com:3479' }]);
  assert.equal(
    vm.runInContext(`dialerUtil.fingerprintsMatch(${JSON.stringify(state.ANSWER_SDP)}, ${JSON.stringify(state.ANSWER_FPR)})`, sandbox),
    true,
    'DTLS fingerprint matching is case-insensitive'
  );

  // Corrupted cached meShip ("could not read") is ignored so real comet @p is fetched from profile.json
  vm.runInContext(`profShip = ''; meShip = 'could not read'; startVoiceCall(${JSON.stringify(cometB)}, 'Comet B');`, sandbox);
  await new Promise((r) => setTimeout(r, 50));

  const subAct = state.channelPuts.flatMap((p) => p.body).find((a) => a.action === 'subscribe');
  assert.equal(subAct.ship, cometA.slice(1), 'Eyre subscribe uses full comet @p without tilde');
  const pokes = state.channelPuts.flatMap((p) => p.body).filter((a) => a.action === 'poke' && a.mark === 'trunk-action');
  assert.equal(pokes.length, 2, 'both ring and offer sent after async ICE gather completes');
  assert.equal(pokes[0].json.send.ship, cometB);

  const pc = state.pcInstances[0];
  assert.deepEqual(JSON.parse(JSON.stringify(pc.cfg.iceServers)), [{ urls: 'stun:trunk.nisfeb.com:3479' }],
    'comet with empty ice.json receives Trunk STUN fallback instead of []');

  // Ringing chimes + visual waiting animations are active while ringing
  assert.equal(vm.runInContext('callSounds.ringing', sandbox), true, 'ringback chime runs while ringing');
  assert.ok(state.oscBursts.some((b) => b.freq === 440) && state.oscBursts.some((b) => b.freq === 480),
    '440Hz + 480Hz dual-tone ringback synthesized');
  assert.equal(byId.get('call-peer-av-wrap').classList.contains('is-ringing'), true);
  assert.equal(byId.get('call-feedback-bars').style.display, '');
  assert.equal(byId.get('call-state').classList.contains('ringing'), true);

  // Comet B answers with lowercase fpr vs uppercase SDP fingerprint -> enters connecting and stops ringback
  const callId = pokes[0].json.send.sig.ring.id;
  state.esInstances[0].emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: cometB, sig: { accept: { id: callId, sdp: state.ANSWER_SDP, fpr: state.ANSWER_FPR } } } }
  }, 601);
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(byId.get('call-state').textContent, 'Connecting\u2026');
  assert.equal(vm.runInContext('callSounds.ringing', sandbox), false, 'ringback stops as soon as answer arrives');
  assert.equal(byId.get('call-peer-av-wrap').classList.contains('is-connecting'), true);

  // Streamless remote track (ev.streams = []) still attaches via MediaStream([ev.track])
  const remoteTrack = new FakeTrack('remote-audio-1', '');
  pc.ontrack({ streams: [], track: remoteTrack });
  assert.ok(remoteAudio.srcObject && remoteAudio.srcObject.getAudioTracks()[0] === remoteTrack,
    'streamless remote track attaches to <audio>');

  // When connectionState is supported and still 'connecting', iceConnectionState === 'completed'
  // does NOT prematurely mark Connected before DTLS completes
  const oscBeforeConnect = state.oscBursts.length;
  pc.connectionState = 'connecting';
  pc.iceConnectionState = 'completed';
  pc.oniceconnectionstatechange();
  assert.equal(byId.get('call-state').textContent, 'Connecting\u2026', 'waits for DTLS when connectionState is supported');

  // Once connectionState reaches 'connected', call transitions cleanly and plays rising chime once
  pc.connectionState = 'connected';
  pc.onconnectionstatechange();

  assert.equal(byId.get('call-state').textContent, 'Connected');
  assert.equal(byId.get('call-peer-av-wrap').classList.contains('is-live'), true);
  assert.equal(byId.get('call-feedback-bars').style.display, 'none');
  const connectNotes = state.oscBursts.slice(oscBeforeConnect).map((b) => b.freq);
  assert.deepEqual(connectNotes, [587.33, 880], 'rising 2-note connected chime plays once on connect');

  // Mid-call ICE failure triggers one automatic ICE restart offer instead of dropping immediately,
  // even when BOTH oniceconnectionstatechange and onconnectionstatechange fire 'failed' back-to-back,
  // and waits for fresh restart candidates even though iceGatheringState starts at 'complete'
  const pokesBeforeRestart = state.channelPuts.flatMap((p) => p.body).filter((a) => a.action === 'poke' && a.mark === 'trunk-action').length;
  pc.iceConnectionState = 'failed';
  pc.connectionState = 'failed';
  pc.oniceconnectionstatechange();
  pc.onconnectionstatechange();
  await new Promise((r) => setTimeout(r, 40));
  assert.ok(pc.offerCalls.some((o) => o && o.iceRestart === true), 'mid-call ICE failure attempts iceRestart offer');
  assert.equal(vm.runInContext('callState.active', sandbox), true, 'simultaneous failed events during restart do not drop call');
  assert.equal(vm.runInContext('callState.restarting', sandbox), true);
  assert.ok(vm.runInContext('callState.restartTimer !== null', sandbox), 'restart timeout is armed');
  const restartPokes = state.channelPuts.flatMap((p) => p.body).filter((a) => a.action === 'poke' && a.mark === 'trunk-action').slice(pokesBeforeRestart);
  assert.equal(restartPokes.length, 1);
  assert.match(restartPokes[0].json.send.sig.offer.sdp, /a=candidate:restart/, 'restart offer waited for newly gathered candidates');

  // Receiving the peer's restart answer applies setRemoteDescription without clearing restarting
  // while pc still transiently reports 'failed'
  state.esInstances[0].emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: cometB, sig: { accept: { id: callId, sdp: state.ANSWER_SDP, fpr: state.ANSWER_FPR } } } }
  }, 6011);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(pc.signalingState, 'stable', 'restart answer applied cleanly');
  pc.onconnectionstatechange();
  assert.equal(vm.runInContext('callState.active', sandbox), true, 'failed state immediately after restart answer does not drop call');

  // ICE recovery back to connected clears restarting and restartTimer
  pc.connectionState = 'connected';
  pc.iceConnectionState = 'connected';
  pc.onconnectionstatechange();
  assert.equal(vm.runInContext('callState.restarting', sandbox), false);
  assert.equal(vm.runInContext('callState.restartTimer === null', sandbox), true);

  // Hangup plays falling ended chime and clears animations
  const oscBeforeEnd = state.oscBursts.length;
  vm.runInContext('hangupVoiceCall();', sandbox);
  const endNotes = state.oscBursts.slice(oscBeforeEnd).map((b) => b.freq);
  assert.deepEqual(endNotes, [880, 587.33], 'falling 2-note ended chime plays on hangup');
  assert.equal(byId.get('call-peer-av-wrap').classList.contains('is-live'), false);

  // Initial connecting ICE failure on fallback STUN surfaces actionable Open Trunk link with target="_blank"
  vm.runInContext(`startVoiceCall(${JSON.stringify(cometB)}, 'Comet B');`, sandbox);
  await new Promise((r) => setTimeout(r, 50));
  const pc2 = state.pcInstances[state.pcInstances.length - 1];
  const cid2 = vm.runInContext('callState.callId', sandbox);
  state.esInstances[state.esInstances.length - 1].emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: cometB, sig: { accept: { id: cid2, sdp: state.ANSWER_SDP, fpr: state.ANSWER_FPR } } } }
  }, 602);
  await new Promise((r) => setTimeout(r, 20));
  pc2.iceConnectionState = 'failed';
  pc2.oniceconnectionstatechange();

  assert.equal(vm.runInContext('callState.active', sandbox), false);
  assert.match(byId.get('call-notice').textContent, /TURN relay/i);
  const trunkLink = byId.get('call-notice').children.find((c) => c.tagName === 'a');
  assert.ok(trunkLink, 'Open Trunk link rendered in call notice');
  assert.equal(trunkLink.href, '/apps/trunk');
  assert.equal(trunkLink.target, '_blank');
  assert.equal(trunkLink.rel, 'noopener');
});

test('Active call is minimizable into floating pill and active-call links open in new browser tabs', async () => {
  const { sandbox, byId, state, syncedPayloads } = makeVoiceEnv({
    ownShip: '~bus',
    iceServers: [{ url: 'stun:stun.example.org:3478' }],
    devicesLabeled: true
  });
  await new Promise((r) => setTimeout(r, 15));

  vm.runInContext(`openQuickDialer(); startVoiceCall('~zod', 'Bestie');`, sandbox);
  await new Promise((r) => setTimeout(r, 40));

  const pc = state.pcInstances[0];
  const cid = vm.runInContext('callState.callId', sandbox);
  state.esInstances[0].emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: '~zod', sig: { accept: { id: cid, sdp: state.ANSWER_SDP, fpr: state.ANSWER_FPR } } } }
  }, 701);
  await new Promise((r) => setTimeout(r, 20));
  pc.connectionState = 'connected';
  pc.onconnectionstatechange();

  // Minimize via Escape or button hides modal, shows floating pill, and keeps call live
  assert.equal(byId.get('dialer-min-btn').style.display, '');
  assert.equal(byId.get('call-pill').style.display, 'none');
  vm.runInContext('closeDialerNow(true);', sandbox);

  assert.equal(byId.get('dialer-backdrop').classList.contains('open'), false);
  assert.equal(byId.get('call-pill').style.display, '');
  assert.equal(byId.get('call-pill').classList.contains('is-live'), true);
  assert.equal(byId.get('call-pill-name').textContent, 'Bestie');
  assert.equal(vm.runInContext('callState.active', sandbox), true);
  assert.equal(pc.closed, false, 'minimizing does not interrupt active RTCPeerConnection');

  // Pill mute button toggles live audio track
  vm.runInContext('toggleCallMute();', sandbox);
  assert.equal(pc.senders[0].track.enabled, false);
  assert.equal(byId.get('call-pill-mute').getAttribute('aria-pressed'), 'true');
  assert.equal(byId.get('call-pill-mute').classList.contains('is-muted'), true);

  // Active call syncs callActive: true to #trinity-bar
  assert.equal(syncedPayloads[syncedPayloads.length - 1].callActive, true);

  // Clicking a light-DOM shell link while call is active opens in a new tab instead of navigating away
  const link = new StubNode('a');
  link.setAttribute('href', '/apps/grubbery/permits');
  let prevented = false;
  for (const fn of state.docListeners.click || []) {
    fn({ target: link, button: 0, defaultPrevented: false, preventDefault() { prevented = true; } });
  }
  assert.equal(prevented, true);
  assert.deepEqual(state.openedTabs[state.openedTabs.length - 1], {
    url: '/apps/grubbery/permits',
    target: '_blank',
    features: 'noopener'
  });

  // openShellUrl opens in a new tab during active call instead of overwriting location.href
  vm.runInContext(`openShellUrl('/grubbery/contacts', false);`, sandbox);
  assert.equal(state.locationObj.href, 'https://urbit.example/apps/grubbery');
  assert.equal(state.openedTabs[state.openedTabs.length - 1].url, '/grubbery/contacts');

  // Restoring from pill or #call-btn reopens call stage and hides pill without interrupting call
  vm.runInContext('restoreVoiceCall();', sandbox);
  assert.equal(byId.get('dialer-backdrop').classList.contains('open'), true);
  assert.equal(byId.get('call-pill').style.display, 'none');
  assert.equal(pc.closed, false);

  // Hanging up clears pill, restores callActive: false, and restores normal same-tab openShellUrl
  vm.runInContext('minimizeVoiceCall(); hangupVoiceCall();', sandbox);
  assert.equal(byId.get('call-pill').style.display, 'none');
  assert.equal(syncedPayloads[syncedPayloads.length - 1].callActive, false);
  vm.runInContext(`openShellUrl('/apps/grubbery/permits', false);`, sandbox);
  assert.equal(state.locationObj.href, '/apps/grubbery/permits');
});

test('<grubbery-topbar> opens App Drawer and Profile links in new tabs while callActive is true', () => {
  const opened = [];
  class FakeEvent {
    constructor(type, opts = {}) {
      this.type = type;
      this.detail = opts.detail || null;
      this.cancelable = !!opts.cancelable;
      this.defaultPrevented = false;
      this.button = 0;
    }
    preventDefault() { if (this.cancelable) this.defaultPrevented = true; }
  }
  class MiniNode extends StubNode {
    constructor(tag) { super(tag); this.id = ''; this.nodeType = 1; }
    getElementById(id) {
      if (this.id === id) return this;
      for (const c of this.children) {
        const hit = c.getElementById && c.getElementById(id);
        if (hit) return hit;
      }
      return null;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children || []) {
          if (sel.startsWith('.') && c.classList && c.classList.contains(sel.slice(1))) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    dispatchEvent(ev) {
      ev.target = ev.target || this;
      let cur = this;
      while (cur) {
        for (const fn of cur._listeners[ev.type] || []) fn.call(cur, ev);
        cur = cur.parentNode;
      }
      return !ev.defaultPrevented;
    }
  }
  class BaseEl extends MiniNode {
    constructor() { super('grubbery-topbar'); this.shadowRoot = null; }
    attachShadow() {
      this.shadowRoot = new MiniNode('#shadow');
      // Provide minimal DOM nodes referenced by _bindEvents and _renderMatrix
      const add = (id, tag = 'div', href = '') => {
        const n = new MiniNode(tag);
        n.id = id;
        if (href) n.setAttribute('href', href);
        this.shadowRoot.appendChild(n);
        return n;
      };
      add('gtb-bar');
      add('gtb-matrix-btn', 'button');
      add('gtb-profile-btn', 'button');
      add('gtb-matrix-pop');
      add('gtb-profile-pop');
      add('gtb-matrix-body');
      add('gtb-matrix-filter', 'input');
      add('gtb-m-hidden', 'button');
      add('gtb-m-hidden-lbl', 'span');
      add('gtb-p-keys', 'a', '/apps/grubbery/permits');
      add('gtb-p-settings', 'a', '/apps/grubbery#settings');
      Object.defineProperty(this.shadowRoot, 'innerHTML', {
        get() { return ''; },
        set() {}
      });
      return this.shadowRoot;
    }
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); }
  }
  const defs = new Map();
  const sandbox = {
    HTMLElement: BaseEl,
    CustomEvent: FakeEvent,
    Event: FakeEvent,
    customElements: { define(n, c) { defs.set(n, c); }, get(n) { return defs.get(n); } },
    document: {
      createElement: (tag) => new MiniNode(tag),
      documentElement: new MiniNode('html'),
      addEventListener() {},
      removeEventListener() {}
    },
    location: { origin: 'https://urbit.example', pathname: '/apps/grubbery', search: '', href: 'https://urbit.example/apps/grubbery' },
    URL,
    open: (url, target, features) => { opened.push({ url, target, features }); return {}; },
    console,
    Object, Array, String, Number, Math, JSON, Date, RegExp, parseInt, parseFloat, isFinite, encodeURIComponent
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(trinityJs, sandbox, { filename: 'trinity-bar.js' });

  const Ctor = defs.get('grubbery-topbar');
  const bar = new Ctor();
  bar.setAttribute('no-auto-fetch', '');
  bar.connectedCallback();
  bar.setData({
    tiles: [
      { name: 'lattice', title: 'Lattice', kind: 'app', href: '/apps/lattice' },
      { name: 'settings-anchor', title: 'Settings', kind: 'app', href: '/apps/grubbery#settings' }
    ],
    prefs: { pinned: [] },
    callActive: false
  });
  bar.openPanel('matrix');
  let cells = bar.$('gtb-matrix-body').querySelectorAll('.gtb-m-cell');
  assert.equal(cells[0].target, '', 'internal app link stays same-tab when idle');

  // Turning callActive on switches navigating App Drawer links to target="_blank" rel="noopener",
  // while leaving same-page hash links in-page
  bar.setData({ callActive: true });
  cells = bar.$('gtb-matrix-body').querySelectorAll('.gtb-m-cell');
  const latticeCell = cells.find((c) => c.dataset.tile === 'lattice');
  const hashCell = cells.find((c) => c.dataset.tile === 'settings-anchor');
  assert.equal(latticeCell.target, '_blank');
  assert.equal(latticeCell.rel, 'noopener');
  assert.equal(hashCell.target, '', 'same-page hash tile does not get target="_blank"');

  // Clicking a non-cancelable Shadow DOM link opens in a new tab instead of navigating away
  const keysLink = bar.$('gtb-p-keys');
  const clickEv = new FakeEvent('click', { cancelable: true });
  keysLink.dispatchEvent(clickEv);
  assert.equal(clickEv.defaultPrevented, true);
  assert.deepEqual(opened, [{ url: '/apps/grubbery/permits', target: '_blank', features: 'noopener' }]);

  // Cancelable in-page Settings modal event still stays in-page without opening a new tab
  bar.addEventListener('trinity-settings', (e) => e.preventDefault());
  const setLink = bar.$('gtb-p-settings');
  const setEv = new FakeEvent('click', { cancelable: true });
  setLink.dispatchEvent(setEv);
  assert.equal(setEv.defaultPrevented, true);
  assert.equal(opened.length, 1, 'in-page settings modal did not open an extra browser tab');

  // Same-page hash links and download links in Shadow DOM are NOT hijacked into new tabs
  const hashLink = new MiniNode('a');
  hashLink.setAttribute('href', '/apps/grubbery#contacts');
  bar.shadowRoot.appendChild(hashLink);
  const hashEv = new FakeEvent('click', { cancelable: true });
  hashLink.dispatchEvent(hashEv);
  assert.equal(hashEv.defaultPrevented, false);
  assert.equal(opened.length, 1);

  const dlLink = new MiniNode('a');
  dlLink.setAttribute('href', '/apps/grubbery/export.json');
  dlLink.setAttribute('download', 'export.json');
  bar.shadowRoot.appendChild(dlLink);
  const dlEv = new FakeEvent('click', { cancelable: true });
  dlLink.dispatchEvent(dlEv);
  assert.equal(dlEv.defaultPrevented, false);
  assert.equal(opened.length, 1);

  bar.disconnectedCallback();
});

test('Review hardening: ICE restart edge cases, SSE drop scoping, fingerprint pinning, mic error classification, and minimized end visibility', async () => {
  // 1. normalizeIceServers falls back to urls when url is empty, whitespace-only, or array of blanks
  const baseEnv = makeVoiceEnv({ ownShip: '~bus', iceServers: [{ url: '', urls: 'stun:example.org:3478' }], devicesLabeled: true });
  await new Promise((r) => setTimeout(r, 15));
  const norm = JSON.parse(JSON.stringify(vm.runInContext(`dialerUtil.normalizeIceServers([
    { url: '', urls: 'stun:example.org:3478' },
    { url: '   ', urls: 'stun:b.example.org:3478' },
    { url: ['', '  '], urls: 'stun:c.example.org:3478' }
  ])`, baseEnv.sandbox)));
  assert.deepEqual(norm, [
    { urls: 'stun:example.org:3478' },
    { urls: 'stun:b.example.org:3478' },
    { urls: 'stun:c.example.org:3478' }
  ]);

  // 2. Legacy browser without pc.connectionState still connects on iceConnectionState === 'completed'
  vm.runInContext(`startVoiceCall('~zod', 'Zod');`, baseEnv.sandbox);
  await new Promise((r) => setTimeout(r, 35));
  const pc1 = baseEnv.state.pcInstances[0];
  const cid1 = vm.runInContext('callState.callId', baseEnv.sandbox);
  baseEnv.state.esInstances[0].emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: '~zod', sig: { accept: { id: cid1, sdp: baseEnv.state.ANSWER_SDP, fpr: baseEnv.state.ANSWER_FPR } } } }
  }, 801);
  await new Promise((r) => setTimeout(r, 20));
  pc1.connectionState = undefined;
  pc1.iceConnectionState = 'completed';
  pc1.oniceconnectionstatechange();
  assert.equal(baseEnv.byId.get('call-state').textContent, 'Connected');

  // 3. Connected call survives SSE drop (es.onerror with readyState === 2) and surfaces quiet notice
  const es1 = baseEnv.state.esInstances[0];
  es1.readyState = 2;
  es1.onerror();
  assert.equal(vm.runInContext('callState.active', baseEnv.sandbox), true, 'live P2P call survives SSE drop');
  assert.match(baseEnv.byId.get('call-notice').textContent, /signaling interrupted/i);

  // 4. Non-transient notice is preserved across reconnect events; transient notice is cleared
  vm.runInContext(`setCallNotice('Could not switch microphone.', true);`, baseEnv.sandbox);
  pc1.oniceconnectionstatechange();
  assert.equal(baseEnv.byId.get('call-notice').textContent, 'Could not switch microphone.');
  vm.runInContext(`setCallNotice('Reconnecting\u2026', false, false, null, true);`, baseEnv.sandbox);
  pc1.oniceconnectionstatechange();
  assert.equal(baseEnv.byId.get('call-notice').textContent, '');

  // 5. Late restart answer arriving AFTER ICE self-recovered (phase === 'connected', signalingState === 'have-local-offer')
  // still applies setRemoteDescription and returns signalingState to 'stable', AND recovering allows a second drop to restart
  pc1.connectionState = 'failed';
  pc1.iceConnectionState = 'failed';
  pc1.oniceconnectionstatechange();
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(pc1.signalingState, 'have-local-offer');
  pc1.connectionState = 'connected';
  pc1.iceConnectionState = 'connected';
  pc1.onconnectionstatechange();
  assert.equal(vm.runInContext('callState.restarting', baseEnv.sandbox), false);
  assert.equal(vm.runInContext('callState.iceRestartTried', baseEnv.sandbox), false, 'recovery allows restarting on a subsequent drop');
  es1.emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: '~zod', sig: { accept: { id: cid1, sdp: baseEnv.state.ANSWER_SDP, fpr: baseEnv.state.ANSWER_FPR } } } }
  }, 802);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(pc1.signalingState, 'stable', 'late restart answer applied cleanly even after self-recovery');

  // 5b. Self-recovery DURING restart gathering rolls back local offer cleanly and never tears down the call
  // Use deterministic microtask-only timing (recover immediately after setLocalDescription resolves, before setTimeout fires)
  pc1.connectionState = 'failed';
  pc1.iceConnectionState = 'failed';
  pc1.oniceconnectionstatechange();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(vm.runInContext('callState.restartOfferSent', baseEnv.sandbox), false, 'restartOfferSent stays false while gathering');
  // An accept arriving before restartOfferSent is ignored
  const beforeSdp = pc1.remoteDescription && pc1.remoteDescription.sdp;
  es1.emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: '~zod', sig: { accept: { id: cid1, sdp: baseEnv.state.ANSWER_SDP, fpr: baseEnv.state.ANSWER_FPR } } } }
  }, 8021);
  pc1.connectionState = 'connected';
  pc1.iceConnectionState = 'connected';
  pc1.onconnectionstatechange();
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(vm.runInContext('callState.active', baseEnv.sandbox), true, 'self-recovery during restart gather keeps call live');
  assert.equal(pc1.signalingState, 'stable', 'local restart offer rolled back cleanly on self-recovery');
  assert.equal(pc1.remoteDescription && pc1.remoteDescription.sdp, beforeSdp);

  // 5c. Overlapping restarts (fail -> recover -> fail while first gather is still in flight) send only ONE restart offer
  const pokesBeforeOverlap = baseEnv.state.channelPuts.flatMap((p) => p.body).filter((a) => a.action === 'poke' && a.mark === 'trunk-action').length;
  pc1.connectionState = 'failed';
  pc1.iceConnectionState = 'failed';
  pc1.oniceconnectionstatechange();
  await Promise.resolve();
  await Promise.resolve();
  pc1.connectionState = 'connected';
  pc1.iceConnectionState = 'connected';
  pc1.onconnectionstatechange();
  pc1.connectionState = 'failed';
  pc1.iceConnectionState = 'failed';
  pc1.oniceconnectionstatechange();
  await new Promise((r) => setTimeout(r, 45));
  const overlapPokes = baseEnv.state.channelPuts.flatMap((p) => p.body).filter((a) => a.action === 'poke' && a.mark === 'trunk-action').slice(pokesBeforeOverlap);
  assert.equal(overlapPokes.length, 1, 'overlapping restarts cancel previous gather and send only one offer');

  // 6. DTLS fingerprint pinning during restart: mismatched/stray accept (e.g. second callee device)
  // is ignored rather than applied or killing a live/recovering call; remote hangup while minimized
  // reopens the dialer AND focuses #dialer-panel
  vm.runInContext(`hangupVoiceCall(); startVoiceCall('~zod', 'Zod');`, baseEnv.sandbox);
  await new Promise((r) => setTimeout(r, 35));
  const pcPin = baseEnv.state.pcInstances[baseEnv.state.pcInstances.length - 1];
  const esPin = baseEnv.state.esInstances[baseEnv.state.esInstances.length - 1];
  const cidPin = vm.runInContext('callState.callId', baseEnv.sandbox);
  esPin.emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: '~zod', sig: { accept: { id: cidPin, sdp: baseEnv.state.ANSWER_SDP, fpr: baseEnv.state.ANSWER_FPR } } } }
  }, 8025);
  await new Promise((r) => setTimeout(r, 20));
  pcPin.connectionState = 'connected';
  pcPin.iceConnectionState = 'connected';
  pcPin.onconnectionstatechange();
  pcPin.connectionState = 'failed';
  pcPin.iceConnectionState = 'failed';
  pcPin.oniceconnectionstatechange();
  await new Promise((r) => setTimeout(r, 40));
  const spoofFpr = 'sha-256 99:99:99:99:99:99';
  const spoofSdp = `v=0\r\no=- 3 3 IN IP4 127.0.0.1\r\na=fingerprint:${spoofFpr}\r\n`;
  vm.runInContext('minimizeVoiceCall();', baseEnv.sandbox);
  esPin.emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: '~zod', sig: { accept: { id: cidPin, sdp: spoofSdp, fpr: spoofFpr } } } }
  }, 803);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(vm.runInContext('callState.active', baseEnv.sandbox), true, 'stray/mismatched restart accept does not kill call');
  assert.equal(pcPin.signalingState, 'have-local-offer', 'mismatched restart accept SDP was not applied');
  assert.notEqual(pcPin.remoteDescription && pcPin.remoteDescription.sdp, spoofSdp);

  // Remote hangup while minimized reopens dialer and moves focus to #dialer-panel
  baseEnv.byId.get('dialer-panel')._focused = false;
  esPin.emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: '~zod', sig: { hangup: { id: cidPin } } } }
  }, 8035);
  assert.equal(vm.runInContext('callState.active', baseEnv.sandbox), false);
  assert.equal(baseEnv.byId.get('dialer-backdrop').classList.contains('open'), true);
  assert.equal(baseEnv.byId.get('dialer-panel')._focused, true, 'reopened dialer focuses #dialer-panel');

  // 7. User-initiated hangup while minimized keeps dialer closed and falls back to #call-btn when opener was detached
  vm.runInContext(`startVoiceCall('~zod', 'Zod');`, baseEnv.sandbox);
  await new Promise((r) => setTimeout(r, 30));
  vm.runInContext(`dialerOpener = document.createElement('button');`, baseEnv.sandbox);
  baseEnv.byId.get('call-btn')._focused = false;
  vm.runInContext('minimizeVoiceCall(); hangupVoiceCall();', baseEnv.sandbox);
  assert.equal(baseEnv.byId.get('dialer-backdrop').classList.contains('open'), false);
  assert.equal(baseEnv.byId.get('call-btn')._focused, true, 'hanging up from pill falls back to #call-btn when opener is detached');

  // 8. Non-OK ice.json (500) does not falsely blame "no TURN relay configured in Trunk"
  const errIceEnv = makeVoiceEnv({ ownShip: '~bus', iceStatus: 500, devicesLabeled: true });
  await new Promise((r) => setTimeout(r, 15));
  vm.runInContext(`startVoiceCall('~zod', 'Zod');`, errIceEnv.sandbox);
  await new Promise((r) => setTimeout(r, 35));
  const pcErr = errIceEnv.state.pcInstances[0];
  const cidErr = vm.runInContext('callState.callId', errIceEnv.sandbox);
  errIceEnv.state.esInstances[0].emit({
    id: 1,
    response: 'diff',
    json: { recv: { from: '~zod', sig: { accept: { id: cidErr, sdp: errIceEnv.state.ANSWER_SDP, fpr: errIceEnv.state.ANSWER_FPR } } } }
  }, 804);
  await new Promise((r) => setTimeout(r, 20));
  pcErr.connectionState = 'failed';
  pcErr.onconnectionstatechange();
  assert.doesNotMatch(errIceEnv.byId.get('call-notice').textContent, /no TURN relay configured/i);

  // 9. Missing %trunk (404) does NOT trigger a wasted getUserMedia prompt
  const noTrunkEnv = makeVoiceEnv({ ownShip: '~bus', iceStatus: 404, devicesLabeled: false });
  await new Promise((r) => setTimeout(r, 15));
  vm.runInContext(`startVoiceCall('~zod', 'Zod');`, noTrunkEnv.sandbox);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(noTrunkEnv.state.gumCalls.length, 0, 'no mic prompt when %trunk is missing');
  assert.match(noTrunkEnv.byId.get('call-notice').textContent, /Trunk is not installed/i);

  // 10. NotFoundError and AbortError do not mark mic as permission-denied; saved micId is preserved
  // on busy/denied errors and only cleared on OverconstrainedError/NotFoundError; permissions.query('denied') skips getUserMedia
  const noMicEnv = makeVoiceEnv({ devicesLabeled: false, micError: { name: 'NotFoundError', message: 'No mic' } });
  await new Promise((r) => setTimeout(r, 15));
  vm.runInContext('openQuickDialer();', noMicEnv.sandbox);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(vm.runInContext('callState.micPermission', noMicEnv.sandbox), 'unknown');
  assert.match(noMicEnv.byId.get('dialer-status').textContent, /No microphone found/i);

  const abortMicEnv = makeVoiceEnv({ devicesLabeled: false, micError: { name: 'AbortError', message: 'Aborted' } });
  await new Promise((r) => setTimeout(r, 15));
  vm.runInContext('openQuickDialer();', abortMicEnv.sandbox);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(vm.runInContext('callState.micPermission', abortMicEnv.sandbox), 'unknown', 'AbortError does not set denied');
  assert.doesNotMatch(abortMicEnv.byId.get('dialer-status').textContent, /denied/i);

  // Saved micId is preserved when mic is busy (NotReadableError)
  const busyEnv = makeVoiceEnv({ devicesLabeled: true, micError: { name: 'NotReadableError', message: 'Busy' } });
  await new Promise((r) => setTimeout(r, 15));
  vm.runInContext(`saveSelectedMicId('mic-2'); startVoiceCall('~zod', 'Zod');`, busyEnv.sandbox);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(vm.runInContext('callState.micId', busyEnv.sandbox), 'mic-2', 'saved mic preference preserved on NotReadableError');
  assert.equal(busyEnv.state.gumCalls.length, 1, 'does not retry default mic on NotReadableError');

  const preDeniedEnv = makeVoiceEnv({ devicesLabeled: false, permState: 'denied' });
  await new Promise((r) => setTimeout(r, 15));
  vm.runInContext('openQuickDialer();', preDeniedEnv.sandbox);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(preDeniedEnv.state.gumCalls.length, 0, 'skips getUserMedia when permissions API already reports denied');
  assert.equal(preDeniedEnv.byId.get('dialer-mic-allow').style.display, '');

  // 11. Light-DOM same-page hash & download links are NOT hijacked; beforeunload attached ONLY during active calls (bfcache-safe)
  const navEnv = makeVoiceEnv({ ownShip: '~bus', iceServers: [{ url: 'stun:example.org:3478' }], devicesLabeled: true });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal((navEnv.state.winListeners.beforeunload || []).length, 0, 'no beforeunload listener when idle');

  vm.runInContext(`startVoiceCall('~zod', 'Zod');`, navEnv.sandbox);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal((navEnv.state.winListeners.beforeunload || []).length, 1, 'beforeunload listener attached during call');
  let unloaded = false;
  for (const fn of navEnv.state.winListeners.beforeunload || []) {
    fn({ preventDefault() { unloaded = true; } });
  }
  assert.equal(unloaded, true, 'beforeunload warns when closing tab during active call');

  const sameHash = new StubNode('a');
  sameHash.setAttribute('href', '/apps/grubbery#settings');
  let hashPrev = false;
  for (const fn of navEnv.state.docListeners.click || []) {
    fn({ target: sameHash, button: 0, defaultPrevented: false, preventDefault() { hashPrev = true; } });
  }
  assert.equal(hashPrev, false, 'same-page hash link stays in-page');

  const dlNode = new StubNode('a');
  dlNode.setAttribute('href', '/apps/grubbery/file.bin');
  dlNode.setAttribute('download', 'file.bin');
  let dlPrev = false;
  for (const fn of navEnv.state.docListeners.click || []) {
    fn({ target: dlNode, button: 0, defaultPrevented: false, preventDefault() { dlPrev = true; } });
  }
  assert.equal(dlPrev, false, 'download link is not hijacked into a new tab');
  assert.equal(navEnv.state.openedTabs.length, 0);

  // openShellUrl also leaves same-page hash URLs in-page during an active call
  vm.runInContext(`openShellUrl('/apps/grubbery#settings', false);`, navEnv.sandbox);
  assert.equal(navEnv.state.openedTabs.length, 0, 'openShellUrl does not open a new tab for same-page hash URL');
  assert.equal(navEnv.state.locationObj.href, '/apps/grubbery#settings');

  vm.runInContext('hangupVoiceCall();', navEnv.sandbox);
  assert.equal((navEnv.state.winListeners.beforeunload || []).length, 0, 'beforeunload listener detached after call ends');
});
