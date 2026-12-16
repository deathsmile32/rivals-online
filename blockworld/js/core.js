'use strict';
// ===================== 共用工具 =====================
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function strSeed(s) {
  s = String(s);
  if (/^-?\d+$/.test(s)) return (+s) | 0;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h | 0;
}

// 2D／3D 雜訊（有種子，世界生成要每台電腦都一樣）
class Noise {
  constructor(seed) {
    const r = mulberry32(seed);
    this.p = new Uint8Array(512);
    const p = [];
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
  }
  static fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  static grad2(h, x, y) { const u = (h & 1) ? x : -x, v = (h & 2) ? y : -y; return (h & 4) ? u + v * 0.5 : u * 0.5 + v; }
  n2(x, y) {
    const P = this.p;
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = Noise.fade(x), v = Noise.fade(y);
    const a = P[X] + Y, b = P[X + 1] + Y;
    return lerp(lerp(Noise.grad2(P[a], x, y), Noise.grad2(P[b], x - 1, y), u),
      lerp(Noise.grad2(P[a + 1], x, y - 1), Noise.grad2(P[b + 1], x - 1, y - 1), u), v) * 0.9;
  }
  fbm2(x, y, oct) {
    let s = 0, a = 1, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += this.n2(x * f, y * f) * a; n += a; a *= 0.5; f *= 2; }
    return s / n;
  }
  n3(x, y, z) {
    const P = this.p;
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = Noise.fade(x), v = Noise.fade(y), w = Noise.fade(z);
    const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B2 = P[X + 1] + Y, BA = P[B2] + Z, BB = P[B2 + 1] + Z;
    const g = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14) ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
    return lerp(lerp(lerp(g(P[AA], x, y, z), g(P[BA], x - 1, y, z), u), lerp(g(P[AB], x, y - 1, z), g(P[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(g(P[AA + 1], x, y, z - 1), g(P[BA + 1], x - 1, y, z - 1), u), lerp(g(P[AB + 1], x, y - 1, z - 1), g(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
}

// ===================== 存檔（IndexedDB，失敗就用 localStorage） =====================
const Store = {
  db: null,
  open() {
    if (this.db !== null) return Promise.resolve(this.db);
    return new Promise(res => {
      try {
        const r = indexedDB.open('blockworld', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => { this.db = false; res(false); };
      } catch (e) { this.db = false; res(false); }
    });
  },
  async get(k) {
    const db = await this.open();
    if (!db) { try { return JSON.parse(localStorage.getItem('bwd_' + k)); } catch (e) { return null; } }
    return new Promise(res => { const t = db.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => res(t.result == null ? null : t.result); t.onerror = () => res(null); });
  },
  async put(k, v) {
    const db = await this.open();
    if (!db) { try { localStorage.setItem('bwd_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
    return new Promise(res => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => res(false); });
  },
  async del(k) {
    const db = await this.open();
    if (!db) { try { localStorage.removeItem('bwd_' + k); } catch (e) { } return; }
    return new Promise(res => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); });
  },
};
function lsGet(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

// ===================== 設定與快捷鍵 =====================
const KEY_ACTIONS = [
  ['fwd', '往前', 'KeyW'], ['back', '往後', 'KeyS'], ['left', '往左', 'KeyA'], ['right', '往右', 'KeyD'],
  ['jump', '跳／游泳', 'Space'], ['sneak', '蹲下', 'ShiftLeft'], ['sprint', '衝刺', 'ControlLeft'],
  ['inv', '物品欄／商店', 'KeyE'], ['enter', '上車／下車', 'KeyF'], ['drop', '丟出物品', 'KeyQ'], ['reload', '換彈', 'KeyR'], ['firemode', '切換射擊模式', 'KeyB'],
  ['view', '切換第一／第三人稱', 'KeyV'], ['chat', '聊天', 'KeyT'], ['debug', '座標資訊', 'F3'], ['pause', '暫停', 'Escape'],
  ['attack', '攻擊／挖方塊／開槍', 'Mouse0'], ['use', '放方塊／使用／瞄準／舉盾', 'Mouse2'], ['pick', '拿方塊（創造模式）', 'Mouse1'],
  ['hot1', '快捷欄 1', 'Digit1'], ['hot2', '快捷欄 2', 'Digit2'], ['hot3', '快捷欄 3', 'Digit3'], ['hot4', '快捷欄 4', 'Digit4'], ['hot5', '快捷欄 5', 'Digit5'],
  ['hot6', '快捷欄 6', 'Digit6'], ['hot7', '快捷欄 7', 'Digit7'], ['hot8', '快捷欄 8', 'Digit8'], ['hot9', '快捷欄 9', 'Digit9'],
];
const KEY_GROUPS = [['移動', ['fwd', 'back', 'left', 'right', 'jump', 'sneak', 'sprint']], ['滑鼠動作', ['attack', 'use', 'pick']], ['功能', ['inv', 'enter', 'drop', 'reload', 'firemode', 'view', 'chat', 'debug', 'pause']], ['快捷欄', ['hot1', 'hot2', 'hot3', 'hot4', 'hot5', 'hot6', 'hot7', 'hot8', 'hot9']]];
const DEFAULT_SET = { sens: 50, vol: 60, bright: 50, fov: 75, dist: 5, quality: 'auto', fps: false, coords: true, keys: {} };
const SET = Object.assign({}, DEFAULT_SET, lsGet('bwd_settings', {}));
SET.keys = Object.assign({}, SET.keys);
function keyOf(a) { if (SET.keys[a]) return SET.keys[a]; const d = KEY_ACTIONS.find(k => k[0] === a); return d ? d[2] : ''; }
function saveSettings() { lsSet('bwd_settings', SET); }
function keyLabel(code) {
  if (!code) return '—';
  if (code.startsWith('Mouse')) return { Mouse0: '滑鼠左鍵', Mouse1: '滑鼠中鍵', Mouse2: '滑鼠右鍵', Mouse3: '滑鼠側鍵（後）', Mouse4: '滑鼠側鍵（前）' }[code] || code;
  if (code.startsWith('Numpad')) return '數字盤 ' + code.slice(6);
  if (code.startsWith('Arrow')) return { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return { Space: '空白鍵', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl', Escape: 'Esc', AltLeft: '左 Alt', Tab: 'Tab', Enter: 'Enter', Backquote: '`', AltRight: '右 Alt', CapsLock: 'Caps Lock', Backspace: 'Backspace', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' }[code] || code;
}

// ===================== 音效（WebAudio 合成） =====================
const SFX = {
  ctx: null,
  get vol() { return SET.vol / 100; },
  buf: {},
  init() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } if (this.ctx) this.loadSamples(); }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  loadSamples() {
    if (typeof SAMPLE_DATA === 'undefined') return;
    for (const k in SAMPLE_DATA) {
      const bin = atob(SAMPLE_DATA[k]), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      try { this.ctx.decodeAudioData(u.buffer, b => { this.buf[k] = b; }, () => { }); } catch (e) { }
    }
  },
  sample(k, v) {
    const b = this.buf[k], c = this.ctx; if (!b) return false;
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = 0.96 + Math.random() * 0.08;
    const g = c.createGain(); g.gain.value = v * this.vol;
    s.connect(g); g.connect(c.destination); s.start();
    return true;
  },
  tone(f0, f1, dur, type, v) {
    const c = this.ctx; if (!c || !this.vol) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), c.currentTime + dur);
    g.gain.setValueAtTime(v * this.vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  },
  _nb: null,
  noise(dur, v, lp) {
    const c = this.ctx; if (!c || !this.vol) return;
    if (!this._nb) { const n = c.sampleRate, b = c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this._nb = b; }
    const s = c.createBufferSource(); s.buffer = this._nb;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp || 2000;
    const g = c.createGain(); g.gain.setValueAtTime(v * this.vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(0, Math.random() * 0.5, dur + 0.05);
  },
  play(name, v = 1) {
    if (!this.ctx || v <= 0.01) return;
    if (this.buf[name] && this.sample(name, v * 0.8)) return;
    name = { glock17: 'pistol', mp5: 'smg', p90: 'smg', ak47: 'rifle', m16: 'rifle', mg42: 'mg', light50: 'sniper', rpg7: 'rocket', rpgboom: 'boom' }[name] || name;
    switch (name) {
      case 'hit': this.noise(0.08, 0.35 * v, 1500); this.tone(220, 120, 0.08, 'square', 0.08 * v); break;
      case 'hurt': this.tone(300, 150, 0.15, 'sawtooth', 0.2 * v); break;
      case 'mobhurt': this.tone(260, 180, 0.12, 'square', 0.12 * v); break;
      case 'place': this.noise(0.06, 0.3 * v, 800); break;
      case 'dig': this.noise(0.05, 0.18 * v, 1100); break;
      case 'break': this.noise(0.14, 0.4 * v, 1200); break;
      case 'glass': this.noise(0.2, 0.35 * v, 6000); this.tone(2400, 1800, 0.12, 'triangle', 0.08 * v); break;
      case 'pickup': this.tone(900, 1400, 0.06, 'triangle', 0.1 * v); break;
      case 'craft': this.tone(500, 700, 0.06, 'triangle', 0.12); setTimeout(() => this.tone(700, 900, 0.06, 'triangle', 0.12), 60); break;
      case 'boom': this.noise(0.8, 0.8 * v, 500); this.tone(110, 30, 0.6, 'sine', 0.5 * v); break;
      case 'fuse': this.noise(0.5, 0.15 * v, 4000); break;
      case 'throw': this.tone(500, 250, 0.12, 'sine', 0.15 * v); break;
      case 'bow': this.tone(300, 600, 0.12, 'triangle', 0.18 * v); this.noise(0.08, 0.1 * v, 3000); break;
      case 'pearl': this.tone(200, 900, 0.25, 'sine', 0.25 * v); break;
      case 'eat': this.noise(0.12, 0.25 * v, 700); break;
      case 'burp': this.tone(160, 90, 0.25, 'sawtooth', 0.15); break;
      case 'splash': this.noise(0.3, 0.3 * v, 1500); break;
      case 'fire': this.noise(0.4, 0.2 * v, 900); break;
      case 'door': this.tone(200, 160, 0.08, 'square', 0.1 * v); break;
      case 'portal': this.tone(120, 300, 1.2, 'sine', 0.2 * v); this.tone(180, 90, 1.2, 'triangle', 0.1 * v); break;
      case 'levelup': [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.15, 'triangle', 0.2), i * 90)); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.35, 'triangle', 0.3), i * 160)); break;
      case 'death': [400, 300, 200].forEach((f, i) => setTimeout(() => this.tone(f, f * 0.9, 0.4, 'sawtooth', 0.2), i * 220)); break;
      case 'click': this.tone(1000, 800, 0.03, 'square', 0.08); break;
      case 'alarm': for (let i = 0; i < 3; i++) setTimeout(() => this.tone(880, 660, 0.18, 'square', 0.12), i * 220); break;
      case 'zombie': this.tone(140, 90, 0.5, 'sawtooth', 0.08 * v); break;
      case 'skeleton': this.noise(0.1, 0.12 * v, 3000); setTimeout(() => this.noise(0.08, 0.1 * v, 3000), 120); break;
      case 'enderman': this.tone(90, 400, 0.6, 'sawtooth', 0.12 * v); break;
      case 'dragon': this.tone(80, 40, 1.4, 'sawtooth', 0.3 * v); this.noise(1.2, 0.25 * v, 600); break;
      case 'pig': this.tone(380, 260, 0.2, 'square', 0.06 * v); break;
      case 'cow': this.tone(160, 110, 0.6, 'sawtooth', 0.06 * v); break;
      case 'sheep': this.tone(420, 380, 0.4, 'triangle', 0.06 * v); break;
      case 'chicken': this.tone(1200, 900, 0.08, 'square', 0.04 * v); break;
      // 槍聲
      case 'pistol': this.noise(0.1, 0.5 * v, 3000); this.tone(200, 70, 0.08, 'square', 0.18 * v); break;
      case 'smg': this.noise(0.07, 0.4 * v, 3400); this.tone(220, 90, 0.05, 'square', 0.14 * v); break;
      case 'rifle': this.noise(0.14, 0.6 * v, 2200); this.tone(130, 45, 0.1, 'square', 0.22 * v); break;
      case 'mg': this.noise(0.12, 0.55 * v, 1900); this.tone(110, 40, 0.09, 'square', 0.2 * v); break;
      case 'sniper': this.noise(0.45, 0.85 * v, 1300); this.tone(90, 28, 0.35, 'sawtooth', 0.32 * v); break;
      case 'rocket': this.noise(0.6, 0.55 * v, 700); this.tone(220, 70, 0.45, 'sawtooth', 0.16 * v); break;
      case 'bolt': this.tone(700, 500, 0.05, 'square', 0.1); setTimeout(() => this.tone(500, 800, 0.06, 'square', 0.1), 220); break;
      case 'reload': this.tone(900, 700, 0.05, 'square', 0.12); setTimeout(() => this.tone(600, 900, 0.05, 'square', 0.12), 180); break;
      case 'empty': this.tone(1500, 1400, 0.03, 'square', 0.1); break;
      case 'hitmark': this.tone(1400, 1200, 0.04, 'square', 0.1); break;
      case 'mode': this.tone(1100, 1100, 0.03, 'square', 0.08); break;
    }
  },
};

// 3D 位置音效：依距離調整音量
function sfxAt(name, pos, from, maxD = 32) {
  if (!from) { SFX.play(name); return; }
  const d = Math.hypot(pos.x - from.x, pos.y - from.y, pos.z - from.z);
  if (d < maxD) SFX.play(name, 1 - d / maxD);
}
