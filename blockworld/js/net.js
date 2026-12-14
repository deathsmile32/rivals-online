'use strict';
// ===================== 線上連線（房主的電腦＝伺服器，用 PeerJS 點對點） =====================
const NET_PREFIX = 'blockworldol-';
const QP = Object.fromEntries(new URLSearchParams(location.search));
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.relay.metered.ca:80' },
  { urls: 'turn:global.relay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:global.relay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
];
const MAX_PLAYERS = 8;
function rid(n) { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
function loadPeer() {
  return new Promise((res, rej) => {
    if (window.Peer) return res();
    const srcs = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'];
    let i = 0;
    const next = () => {
      if (i >= srcs.length) return rej(new Error('lib'));
      const s = document.createElement('script'); s.src = srcs[i++];
      s.onload = () => (window.Peer ? res() : next()); s.onerror = next;
      document.head.appendChild(s);
    };
    next();
  });
}
const peerOpts = () => ({ debug: 0, config: { iceServers: ICE_SERVERS } });
// 大訊息切成小塊
function packOut(m, sendRaw) {
  const s = JSON.stringify(m);
  if (s.length < 48000) { sendRaw(s); return; }
  const id = rid(6), n = Math.ceil(s.length / 48000);
  for (let i = 0; i < n; i++) sendRaw(JSON.stringify({ t: '_p', id, i, n, s: s.slice(i * 48000, (i + 1) * 48000) }));
}
function packIn(buf, raw, cb) {
  let m;
  try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return; }
  if (m && m.t === '_p') {
    const b = buf[m.id] || (buf[m.id] = { n: m.n, parts: [], got: 0 });
    if (!b.parts[m.i]) { b.parts[m.i] = m.s; b.got++; }
    if (b.got === b.n) { delete buf[m.id]; try { cb(JSON.parse(b.parts.join(''))); } catch (e) { } }
    return;
  }
  cb(m);
}
function trPeerHost(code, h) {
  const peer = new Peer(NET_PREFIX + code, peerOpts()), cs = {}, buf = {};
  peer.on('open', () => h.open());
  peer.on('error', e => h.err(e && e.type || 'error'));
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (_) { } });
  peer.on('connection', c => {
    c.on('data', d => { cs[c.peer] = c; packIn(buf, d, m => h.msg(c.peer, m)); });
    c.on('open', () => { cs[c.peer] = c; });
    c.on('close', () => { if (cs[c.peer]) { delete cs[c.peer]; h.leave(c.peer); } });
    c.on('error', () => { });
  });
  const sendTo = (cid, m) => { const c = cs[cid]; if (!c) return; packOut(m, s => { try { c.send(s); } catch (_) { } }); };
  return {
    to: sendTo,
    all(m) { const s = JSON.stringify(m); if (s.length < 48000) { for (const k in cs) try { cs[k].send(s); } catch (_) { } } else for (const k in cs) sendTo(k, m); },
    ids() { return Object.keys(cs); },
    drop(cid) { try { cs[cid] && cs[cid].close(); } catch (_) { } delete cs[cid]; },
    close() { try { peer.destroy(); } catch (_) { } },
  };
}
function trPeerJoin(code, h) {
  const peer = new Peer(peerOpts()), buf = {};
  let c = null, ok = false;
  peer.on('open', () => {
    c = peer.connect(NET_PREFIX + code, { reliable: true, serialization: 'raw' });
    c.on('open', () => { ok = true; h.open(); });
    c.on('data', d => packIn(buf, d, m => h.msg('host', m)));
    c.on('close', () => h.leave('host'));
    c.on('error', () => { });
  });
  peer.on('error', e => h.err(e && e.type || 'error'));
  setTimeout(() => { if (!ok) h.err('timeout'); }, 15000);
  return { send(m) { if (c && c.open) packOut(m, s => { try { c.send(s); } catch (_) { } }); }, close() { try { peer.destroy(); } catch (_) { } } };
}
// 同一個瀏覽器兩個分頁測試用：網址加 ?net=bc
function trBcHost(code, h) {
  const ch = new BroadcastChannel('bwo' + code), cs = new Set();
  ch.onmessage = ev => {
    const { f, to, m } = ev.data || {};
    if (to !== 'H') return;
    if (m === '_hi') { cs.add(f); ch.postMessage({ f: 'H', to: f, m: '_ok' }); return; }
    if (m === '_bye') { if (cs.delete(f)) h.leave(f); return; }
    if (cs.has(f)) h.msg(f, JSON.parse(JSON.stringify(m)));
  };
  setTimeout(() => h.open(), 50);
  return {
    to(cid, m) { ch.postMessage({ f: 'H', to: cid, m }); },
    all(m) { for (const c of cs) ch.postMessage({ f: 'H', to: c, m }); },
    ids() { return [...cs]; },
    drop(cid) { cs.delete(cid); ch.postMessage({ f: 'H', to: cid, m: '_kick' }); },
    close() { for (const c of cs) ch.postMessage({ f: 'H', to: c, m: '_kick' }); ch.close(); },
  };
}
function trBcJoin(code, h) {
  const ch = new BroadcastChannel('bwo' + code), me = rid(8);
  let ok = false;
  ch.onmessage = ev => {
    const { to, m } = ev.data || {};
    if (to !== me) return;
    if (m === '_ok') { ok = true; h.open(); return; }
    if (m === '_kick') { h.leave('host'); return; }
    h.msg('host', m);
  };
  ch.postMessage({ f: me, to: 'H', m: '_hi' });
  setTimeout(() => { if (!ok) h.err('peer-unavailable'); }, 2500);
  return { send(m) { ch.postMessage({ f: me, to: 'H', m }); }, close() { ch.postMessage({ f: me, to: 'H', m: '_bye' }); ch.close(); } };
}

const Net = {
  role: null, code: '', tr: null, seen: {}, lastHost: 0, names: {},
  errText(e) {
    return { 'peer-unavailable': '找不到這個房間，請確認房號（房主要先開好世界）', 'unavailable-id': '房號被使用中，請再試一次', timeout: '連線逾時，請再試一次', network: '網路連線有問題', lib: '無法載入連線元件（需要網路）', 'browser-incompatible': '這個瀏覽器不支援連線' }[e] || ('連線錯誤：' + e);
  },
  iface() {
    const self = this;
    return { send(m) { self.tr && self.tr.send(m); }, to(cid, m) { self.tr && self.tr.to(cid, m); }, all(m) { self.tr && self.tr.all(m); }, ids() { return self.tr && self.tr.ids ? self.tr.ids().filter(id => self.names[id]) : []; } };
  },
  // 開房：用某個世界當伺服器
  async host(name, meta, save) {
    this.leave();
    this.role = 'host'; this.code = QP.code || rid(5); this.names = {};
    Menu.status('正在建立房間…');
    const h = {
      open: () => {
        startGame({ mode: 'host', meta, save, name, net: this.iface(), onReady: () => {
          Cloud.setRoom(this.code);
          UI.toast('房間建立好了！房號：' + this.code);
          game.chatMsg(null, '房號 ' + this.code + '（按 Esc → 邀請朋友）', '#80ffd0');
        } });
      },
      msg: (cid, m) => this.hostMsg(cid, m),
      leave: cid => this.hostLeave(cid),
      err: e => { Menu.status(this.errText(e), true); if (!game) this.leave(); },
    };
    try {
      if (QP.net === 'bc') this.tr = trBcHost(this.code, h);
      else { await loadPeer(); this.tr = trPeerHost(this.code, h); }
    } catch (e) { h.err('lib'); }
    this.hb = setInterval(() => this.heartbeat(), 2000);
  },
  async join(name, code) {
    this.leave();
    this.role = 'client'; this.code = code.toUpperCase().trim(); this.myName = name;
    Menu.status('正在連線到房間 ' + this.code + '…');
    const h = {
      open: () => { this.tr.send({ t: 'hello', name }); this.lastHost = performance.now(); Menu.status('已連線，正在下載世界…'); },
      msg: (_, m) => this.clientMsg(m),
      leave: () => this.hostGone(),
      err: e => { Menu.status(this.errText(e), true); this.leave(); },
    };
    try {
      if (QP.net === 'bc') this.tr = trBcJoin(this.code, h);
      else { await loadPeer(); this.tr = trPeerJoin(this.code, h); }
    } catch (e) { h.err('lib'); }
    this.hb = setInterval(() => this.heartbeat(), 2000);
  },
  leave() {
    if (this.tr) { try { if (this.role === 'client') this.tr.send({ t: 'bye' }); } catch (_) { } try { this.tr.close(); } catch (_) { } }
    clearInterval(this.hb);
    if (this.role === 'host') Cloud.setRoom('');
    this.tr = null; this.role = null; this.seen = {}; this.names = {};
  },
  heartbeat() {
    const now = performance.now();
    if (this.role === 'host') {
      this.tr && this.tr.all({ t: 'hb' });
      for (const cid in this.seen) if (now - this.seen[cid] > 12000) { this.tr.drop(cid); this.hostLeave(cid); }
    } else if (this.role === 'client') {
      this.tr && this.tr.send({ t: 'hb' });
      if (this.lastHost && now - this.lastHost > 12000) this.hostGone();
    }
  },
  hostMsg(cid, m) {
    this.seen[cid] = performance.now();
    if (m.t === 'hb') return;
    if (m.t === 'hello') {
      if (!game || game.mode !== 'host') { setTimeout(() => this.hostMsg(cid, m), 500); return; }
      const n = Object.keys(this.names).length + 1;
      if (n >= MAX_PLAYERS) { this.tr.to(cid, { t: 'full', why: '房間已滿（最多 ' + MAX_PLAYERS + ' 人）' }); return; }
      let name = String(m.name || '玩家').slice(0, 16);
      const used = new Set([game.me.name, ...Object.values(this.names)]);
      if (used.has(name)) { let k = 2; while (used.has(name + k)) k++; name = name + k; }
      this.names[cid] = name;
      this.tr.to(cid, { t: 'welcome', id: cid, name });
      game.playerJoined(cid, name);
      return;
    }
    if (m.t === 'bye') { this.hostLeave(cid); return; }
    if (!this.names[cid]) return;
    if (game) game.onNet(cid, m);
  },
  hostLeave(cid) {
    delete this.seen[cid];
    if (!this.names[cid]) return;
    delete this.names[cid];
    if (game) game.playerLeft(cid);
  },
  clientMsg(m) {
    this.lastHost = performance.now();
    switch (m.t) {
      case 'hb': return;
      case 'welcome': this.me = m.id; this.myName = m.name; return;
      case 'full': Menu.status(m.why, true); this.leave(); return;
      case 'init': startGame({ mode: 'client', meta: m.init.meta, init: m.init, name: this.myName, localId: this.me, net: this.iface() }); return;
    }
    if (game && game.mode === 'client') game.onHostMsg(m);
  },
  hostGone() {
    if (!this.role) return;
    this.leave();
    if (game) { UI.toast('房主離開了，連線中斷'); setTimeout(() => toMenu(), 1500); }
    else Menu.status('連線中斷', true);
  },
  inviteLink() { return location.origin + location.pathname + '?join=' + this.code + (QP.net ? '&net=' + QP.net : ''); },
};
