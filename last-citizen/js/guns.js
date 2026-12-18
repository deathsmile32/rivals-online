'use strict';

// ===== 從《方塊世界 Online》槍械模式搬過來的：工具、音效、槍的數值和模型 =====

const SET = { vol: 80 };

const $ = id => document.getElementById(id);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const lerp = (a, b, t) => a + (b - a) * t;

const TAU = Math.PI * 2;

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

const clamp255 = v => Math.max(0, Math.min(255, Math.round(v)));

const mulC = (c, k) => [clamp255(c[0] * k), clamp255(c[1] * k), clamp255(c[2] * k)];

function pixTex(w, h, fn) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y); if (c) { ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; ctx.fillRect(x, y, 1, 1); } }
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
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

// ===================== 槍（依照筆記本上的數值） =====================
// dmg：每發傷害；dur：耐用值（可以開幾槍）；rate：每發間隔（秒）；modes：auto 按住／semi 單按／burst 三連發；mag：彈匣容量；ammo：用哪種彈藥
const GUNS = {
  glock17: { zh: 'Glock 17 手槍', dmg: 4, dur: 500, rate: 0.2, reload: 1, modes: ['semi'], mag: 20, ammo: 'mag_pistol', snd: 'glock17', spread: 0.012, recoil: 0.025, range: 60 },
  mp5: { zh: 'MP5 衝鋒槍', dmg: 2, dur: 800, rate: 0.13, reload: 1.2, modes: ['auto', 'semi'], mag: 30, ammo: 'mag_smg', snd: 'mp5', spread: 0.018, recoil: 0.018, range: 60 },
  ak47: { zh: 'AK-47 步槍', dmg: 4, dur: 950, rate: 0.18, reload: 1.3, modes: ['auto', 'semi'], mag: 35, ammo: 'mag_rifle', snd: 'ak47', spread: 0.014, recoil: 0.035, range: 100 },
  m16: { zh: 'M-16 步槍', dmg: 4.5, dur: 950, rate: 0.18, reload: 1.2, modes: ['auto', 'semi'], mag: 35, ammo: 'mag_rifle', snd: 'm16', spread: 0.01, recoil: 0.03, range: 100 },
  p90: { zh: 'P-90 快發步槍', dmg: 3, dur: 1000, rate: 0.1, reload: 1.5, modes: ['auto', 'semi', 'burst'], mag: 50, ammo: 'mag_fast', snd: 'p90', spread: 0.014, recoil: 0.02, range: 80 },
  mg42: { zh: 'MG-42 機槍', dmg: 2, dur: 2500, rate: 0.08, reload: 3, modes: ['auto', 'semi'], mag: 250, ammo: 'ammo_box', snd: 'mg42', spread: 0.022, recoil: 0.022, range: 100 },
  light50: { zh: 'Light-50 巴雷特', dmg: 25, head: 50, dur: 350, rate: 1.5, bolt: 0.8, reload: 1.5, modes: ['semi'], mag: 5, ammo: 'mag_sniper', snd: 'light50', spread: 0.002, recoil: 0.12, range: 200, scope: true },
  rpg7: { zh: 'RPG-7 火箭筒', dmg: 60, splash: 15, dur: 300, rate: 1.5, reload: 2, modes: ['semi'], mag: 1, ammo: 'rocket', snd: 'rpg7', spread: 0.004, recoil: 0.08, range: 150, rocket: true },
};

const MODE_ZH = { auto: '連發', semi: '單發', burst: '三連發' };

// ===================== 槍的模型（像槍械模組那樣：精緻的像素風零件，不是方塊堆的） =====================
const GUN_MAT_COL = { blk: [38, 38, 42], dgr: [72, 74, 80], wood: [150, 86, 44], tan: [190, 160, 110], olive: [96, 110, 70], sage: [120, 140, 110], gold: [220, 180, 70], lens: [60, 120, 200], smoke: [90, 110, 130], silver: [170, 172, 178] };
const gunMatCache = {};
function gunMat(k) {
  if (gunMatCache[k]) return gunMatCache[k];
  const c = GUN_MAT_COL[k];
  const tex = pixTex(8, 8, (x, y) => {
    let v = 0.9 + hash3(x, y, k.length) * 0.18;
    if (k === 'wood' && y % 3 === 0) v *= 0.82;
    if ((k === 'blk' || k === 'dgr') && (x === 0 || y === 0)) v *= 1.25;
    return mulC(c, v);
  });
  const m = new THREE.MeshLambertMaterial({ map: tex, transparent: k === 'smoke' || k === 'lens', opacity: k === 'smoke' ? 0.75 : 1 });
  if (k === 'lens') { m.emissive = new THREE.Color(0x103050); }
  return (gunMatCache[k] = m);
}
// [cx, cy, cz, w, h, d, 材質, 標記]（單位：像素，1/16 格；槍口朝 -Z、握把在原點）
const GUN_PARTS = {
  glock17: [[0, 1.4, -2.5, 2, 1.6, 8, 'blk'], [0, 0.25, -2.4, 1.8, 0.9, 7.2, 'dgr'], [0, -1.8, 0.7, 1.8, 3.6, 2.2, 'blk', 'mag'], [0, -0.55, -1.5, 0.5, 1, 1.4, 'blk'], [0, 1.4, -6.6, 1.1, 1, 0.3, 'dgr'], [0, 2.35, -6, 0.4, 0.35, 0.4, 'silver'], [0, 2.35, 1.1, 1, 0.35, 0.4, 'blk'], [0, -3.75, 0.7, 1.9, 0.35, 2.3, 'dgr', 'mag'], [0.95, 1.5, -1, 0.1, 0.8, 2, 'dgr']],
  mp5: [[0, 1, -3, 2, 2.4, 10, 'blk'], [0, 0.5, -9.8, 2.3, 2, 4.6, 'dgr'], [0, 1, -13, 0.8, 0.8, 2, 'blk'], [0, 2.6, -11.6, 0.8, 1, 0.8, 'blk'], [0, 2.5, 1, 1, 0.9, 1, 'blk'], [0, -2, 0.9, 1.6, 3.6, 2, 'blk'], [0, -0.5, -1, 0.5, 1, 1.6, 'blk'], [0, -1.8, -4.4, 1.4, 3, 1.6, 'blk', 'mag'], [0, -4.3, -3.9, 1.4, 2.2, 1.5, 'blk', 'mag'], [0, 1, 4, 0.8, 0.8, 5, 'dgr'], [0, 0.3, 6.7, 1.6, 3, 0.6, 'blk'], [0, 2.4, -7.6, 1, 0.8, 5.5, 'dgr']],
  ak47: [[0, 1, -2.5, 2, 2.2, 9, 'dgr'], [0, 2.25, -2.6, 1.8, 0.4, 8.4, 'blk'], [0, 0.6, -9.5, 2.2, 1.9, 5, 'wood'], [0, 1.85, -9.6, 1.6, 0.8, 4.4, 'wood'], [0, 2.2, -12.4, 1, 0.8, 2.4, 'blk'], [0, 1, -15, 0.8, 0.8, 7, 'blk'], [0, 2.1, -17.4, 0.6, 1.6, 0.6, 'blk'], [0, 1, -18.7, 1, 1, 1, 'blk'], [0, -2, 1.3, 1.6, 3.4, 1.8, 'wood'], [0, -0.4, -0.6, 0.5, 1, 1.6, 'blk'], [0, -1.5, -4.3, 1.4, 2.4, 2, 'blk', 'mag'], [0, -3.6, -3.5, 1.4, 2.2, 1.9, 'blk', 'mag'], [0, -5.4, -2.5, 1.4, 1.8, 1.8, 'blk', 'mag'], [0, 0.4, 5, 1.6, 2, 6, 'wood'], [0, -0.4, 7.6, 1.6, 3.2, 1.2, 'wood'], [1.05, 1.6, -1, 0.15, 0.6, 3, 'silver']],
  m16: [[0, 1.2, -2, 2, 2, 9, 'blk'], [0, 3, -1.2, 0.8, 1.2, 6, 'blk'], [0, 3.8, 1.4, 1, 0.6, 1, 'blk'], [0, -0.2, -1.5, 1.8, 1.4, 6, 'dgr'], [0, 1, -9, 2.4, 2.2, 6, 'blk'], [0, 1, -14.2, 0.7, 0.7, 5.6, 'blk'], [0, 2.6, -12.5, 0.6, 2.2, 0.8, 'blk'], [0, 1, -17.4, 0.9, 0.9, 1, 'blk'], [0, -2, 1.6, 1.5, 3, 1.8, 'blk'], [0, -2.8, -3.6, 1.4, 4.2, 2, 'dgr', 'mag'], [0, 0.6, 5.5, 1.6, 2.4, 6, 'blk'], [0, 0.1, 8.8, 1.8, 3.4, 0.6, 'blk']],
  p90: [[0, 0.5, -3, 2.6, 3.2, 14, 'blk'], [0, 2.6, -4, 2.2, 0.9, 10, 'smoke', 'mag'], [0, 2.6, -4, 1.2, 0.5, 9.6, 'gold', 'mag'], [0, 0.8, -10.8, 0.8, 0.8, 1.6, 'blk'], [0, -1.6, -1, 1.8, 1.8, 4, 'blk'], [0, -0.6, 3.6, 2.4, 3.4, 1, 'blk'], [0, 3.6, -6, 1.2, 1, 3, 'dgr'], [0, 3.6, -7.55, 1, 0.8, 0.1, 'lens'], [0, -1.4, -6, 1.6, 1.4, 1.4, 'dgr']],
  mg42: [[0, 1, -2, 2.2, 2.4, 10, 'blk'], [0, 1.2, -11, 2.2, 2.2, 9, 'dgr'], [0, 1.2, -16.2, 1, 1, 1.5, 'blk'], [-0.8, -1.4, -14, 0.4, 4, 0.4, 'blk'], [0.8, -1.4, -14, 0.4, 4, 0.4, 'blk'], [0, -2, 1.3, 1.5, 3.2, 1.8, 'blk'], [0, 0.4, 6, 1.6, 2.4, 6, 'wood'], [0, -0.2, 8.6, 1.7, 3.2, 1, 'wood'], [1.9, -1, -3, 1.6, 3, 3, 'olive', 'mag'], [1.1, 0.7, -3, 0.6, 0.6, 3, 'gold', 'mag'], [0, 2.5, -2, 1.8, 0.6, 7, 'blk'], [0, 3, 1, 0.8, 0.8, 0.8, 'blk'], [0, 2.8, -14.5, 0.5, 1, 0.5, 'blk']],
  light50: [[0, 1, -2, 2.4, 2.6, 11, 'sage'], [0, 1.4, -14, 1, 1, 14, 'blk'], [0, 1.4, -21.4, 1.8, 1.4, 2, 'blk'], [0, 4, -3, 1.4, 1.4, 8, 'blk'], [0, 4, -7.6, 2, 2, 1.6, 'blk'], [0, 4, 1.4, 1.8, 1.8, 1.4, 'blk'], [0, 4, -8.45, 1.6, 1.6, 0.1, 'lens'], [0, 2.9, -5, 0.8, 1, 0.8, 'dgr'], [0, 2.9, -1, 0.8, 1, 0.8, 'dgr'], [0, -2, 1.6, 1.5, 3, 1.8, 'blk'], [0, -1.6, -3, 1.6, 2.4, 2.4, 'blk', 'mag'], [0, 0.8, 6.5, 1.8, 2.6, 7, 'sage'], [0, 0.2, 10.2, 2, 3.6, 0.8, 'blk'], [0, 2.4, 6, 1.2, 0.6, 3, 'blk'], [0, 0, -9, 1.2, 0.6, 4, 'blk'], [1.4, 1.6, 0, 0.8, 0.3, 0.3, 'silver', 'bolt']],
  rpg7: [[0, 1, -2, 1.8, 1.8, 24, 'dgr'], [0, 1, -1, 2.4, 2.4, 5, 'wood'], [0, 1, 10.6, 2.8, 2.8, 2, 'dgr'], [0, 1, -15.4, 3.2, 3.2, 4, 'olive', 'mag'], [0, 1, -18.4, 1.8, 1.8, 2.2, 'olive', 'mag'], [0, 1, -19.9, 0.6, 0.6, 1, 'gold', 'mag'], [0, 1, -12.6, 1.6, 1.6, 1.6, 'olive', 'mag'], [0, -1.8, -2, 1.4, 3, 1.8, 'wood'], [0, -1.6, 3, 1.4, 2.6, 1.6, 'blk'], [1.4, 2.6, -3, 0.8, 1.4, 2, 'blk'], [1.4, 2.6, -4.05, 0.6, 0.6, 0.1, 'lens']],
};
// 第四章新增：Kar98k（栓動步槍）和 M4 卡賓槍
GUN_PARTS.kar98k = [[0, 1, -3, 1.6, 1.6, 8, 'dgr'], [0, 1.1, -16.5, 0.7, 0.7, 14, 'blk'], [0, 0.4, -9.5, 1.9, 1.7, 15, 'wood'], [0, 0.3, 4.5, 1.8, 2.4, 8, 'wood'], [0, -0.7, 8.4, 1.8, 3.8, 1.4, 'wood'], [0, -1.1, 0.8, 1.3, 2.2, 1.8, 'wood'], [1.3, 1.6, -0.6, 1.4, 0.45, 0.45, 'silver', 'bolt'], [1.9, 1.6, -0.6, 0.5, 0.6, 0.6, 'silver', 'bolt'], [0, 2.0, -22, 0.3, 0.8, 0.4, 'blk'], [0, 2.0, -1.5, 0.6, 0.6, 0.6, 'blk'], [0, -0.6, -2.5, 0.4, 1.0, 1.6, 'blk'], [0, 1.1, -23.6, 0.9, 0.9, 0.8, 'blk']];
GUN_PARTS.m4 = [[0, 1.2, -2, 2, 2, 9, 'blk'], [0, 2.4, -2, 0.9, 0.5, 9, 'dgr'], [0, 1, -8.5, 2.3, 2.2, 5, 'blk'], [0, 1, -12.4, 0.7, 0.7, 4, 'blk'], [0, 1, -14.8, 0.9, 0.9, 0.9, 'blk'], [0, 3.2, -3.5, 1.1, 1.0, 3, 'dgr'], [0, 3.2, -5.05, 0.8, 0.6, 0.1, 'lens'], [0, -2, 1.6, 1.5, 3, 1.8, 'blk'], [0, -2.6, -3.6, 1.4, 3.8, 2, 'dgr', 'mag'], [0, 1.1, 4.2, 1.3, 1.3, 4.5, 'blk'], [0, 0.4, 6.8, 1.8, 2.8, 2.4, 'dgr'], [0, -0.6, -8.5, 0.9, 1.8, 1, 'blk']];
const GUN_MUZZLE = { kar98k: -24, m4: -15.3, glock17: -6.8, mp5: -14, ak47: -19.2, m16: -17.9, p90: -11.6, mg42: -17, light50: -22.4, rpg7: -20.4 };
function buildGunModel(key) {
  const g = new THREE.Group(), mag = [], bolt = [];
  for (const [cx, cy, cz, w, h, d, m, tag] of GUN_PARTS[key]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w / 16, h / 16, d / 16), gunMat(m));
    mesh.position.set(cx / 16, cy / 16, cz / 16);
    g.add(mesh);
    if (tag === 'mag') mag.push(mesh);
    if (tag === 'bolt') bolt.push(mesh);
  }
  g.userData = { mag, bolt, muzzle: new THREE.Vector3(0, (key === 'light50' ? 1.4 : 1) / 16, GUN_MUZZLE[key] / 16), magBase: mag.map(m => m.position.clone()) };
  return g;
}
