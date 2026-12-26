/* 關卡產生 + 遊戲規則（不含畫面）。單位：時間用「拍」，每拍前進 U 個單位 */
(function (root) {
'use strict';
const U = 6;                       // 每拍前進距離
const JV = 8.8, G = 17.6;          // 方塊跳躍：剛好一拍落地、高 2.2
const PADV = 12.2;                 // 彈跳板
const STEP = 1 / 192;
const S = 1 / U;                   // 一格尖刺佔的拍數

const LEVELS = [
  { id:'easy',  name:'簡單', song:'晨光漫步', bpm:100, seed:11, root:57, c:['#0b3b52','#0f7a86','#3df0c8','#fff29a'],
    plan:[['ball',16],['ball',24],['ball',24],['ball',24]], track:{ len:54.0135, lead:.005 },   // 照歌的段落排：前奏→鼓進來→…→安靜段→尾奏
    w:3.0, step:1.5, half:0,   spike:0,   move:0,   view:7, gap:4.6, dy:1.0, every:4, pats:['A','A','E'], rest:1 },
  { id:'normal',name:'普通', song:'城市脈搏', bpm:116, seed:22, root:60, c:['#0c1c5c','#2450c8','#59b8ff','#ffd34d'],
    plan:[['ball',16],['ball',24],['ball',24],['ball',16],['ball',16]], track:{ len:50.0135, lead:.005 }, syn:.6,
    w:2.6, step:2.4, half:.08, spike:.15, move:.08, view:7, gap:4.0, dy:1.5, every:2, pats:['A','D','E','B','H'], rest:.5 },
  { id:'hard',  name:'難',   song:'霓虹追逐', bpm:130, seed:33, root:55, c:['#2a0850','#8a1fb0','#ff5fd2','#7df9ff'],
    plan:[['ball',32],['ball',40],['ball',40],['ball',40]],
    long:0.1, w:2.3, step:3.2, half:.16, spike:.3,  move:.18, view:6.5, gap:3.5, dy:1.9, every:2, pats:['D','B','F','G','H','A'], rest:.2 },
  { id:'insane',name:'超難', song:'熔岩電路', bpm:145, seed:44, root:52, c:['#42120a','#b8420c','#ffab2e','#fff7d6'],
    plan:[['ball',40],['ball',48],['ball',48],['ball',40]],
    long:0.1, w:2.05, step:3.9, half:.24, spike:.45, move:.28, view:6, gap:3.1, dy:1.2, every:1, pats:['D','B','F','G','I','H','C'], rest:0 },
  { id:'hell',  name:'地獄', song:'血色心跳', bpm:160, seed:55, root:50, c:['#1c0208','#7d0820','#ff2f4d','#ffd0a0'],
    plan:[['ball',40],['ball',40],['ball',40],['ball',40],['ball',40]],
    long:0.1, w:1.8, step:4.5, half:.32, spike:.6,  move:.4,  view:5.2, gap:2.8, dy:1.4, every:1, pats:['K','B','F','G','I','C','H','J'], rest:0 },
  { id:'abyss', name:'深淵', song:'最後的微笑', bpm:178, seed:66, root:49, c:['#050507','#33343c','#f4f4f6','#ff3b3b'],
    plan:[['ball',48],['ball',48],['ball',48],['ball',56],['ball',48]],
    long:0.1, w:1.6, step:5,   half:.4,  spike:.75, move:.5,  view:4.4, gap:2.55, dy:1.55, every:1, pats:['K','C','J','I','F','G','C'], rest:0 }
];

/* 方塊段落的障礙組合。t=該按跳的時間，s=尖刺[拍,高度]，b=方塊[起,迄,高]，p=彈跳板，o=跳環[拍,高] */
const row = (a, b) => { const r = []; for (let t = a; t <= b + 1e-6; t += S) r.push([t, 0]); return r; };
const PAT = {
  A:{ L:2, t:[0], s:[[.5,0]] },
  B:{ L:2, t:[0], s:[[.5-S/2,0],[.5+S/2,0]] },
  C:{ L:2, t:[0], s:[[.5-S,0],[.5,0],[.5+S,0]] },
  D:{ L:3, t:[0,1], s:[[.5,0],[1.5,0]] },
  E:{ L:4, t:[0], b:[[.42,2.4,1]] },
  F:{ L:4, t:[0,1.4], b:[[.42,3,1]], s:[[1.9,1]] },
  G:{ L:4, t:[0,1.2], b:[[.42,1.62,1],[1.62,2.7,2]] },
  H:{ L:3, t:[], p:[.25], b:[[.75,1.15,2.6]] },
  I:{ L:3, t:[0,.75], s:row(.42,1.5), o:[[.75,1.65]] },
  J:{ L:4, t:[0,1.2], b:[[.42,1.62,1],[1.62,3.2,2]], s:[] , t2:[2.0], s2:[[2.5,2]] },
  K:{ L:3, t:[0,1], s:[[.5-S/2,0],[.5+S/2,0],[1.5-S/2,0],[1.5+S/2,0]] }
};
PAT.J.t.push(2.05); PAT.J.s.push([2.55,2]); PAT.J.b[1][1] = 3.4;

function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function build(L) {
  const R = rng(L.seed * 7919), out = { def:L, secs:[], tiles:[], spikes:[], blocks:[], pads:[], orbs:[], pillars:[], taps:[], total:0 };
  let b = 0;
  L.plan.forEach(([mode, len], si) => {
    const end = b + len, sec = { mode, start:b, end, mus:['ball','cube','ball','ship','cube'][si % 5] };
    out.secs.push(sec);
    if (mode === 'ball') {
      let x = 0, t = b, lastHalf = false; const total = L.plan.reduce((a, p) => a + p[1], 0);
      while (t < end - 1e-6) {
        const rel = t - b, safe = rel < (si ? 2 : 4), prog = .6 + .4 * Math.min(1, t / total * 1.4) * 1; const en = L.en ? L.en[si] : 1;
        let w = safe ? 3.4 : L.w, tile = { b:t, x, w, amp:0, decoys:[] };
        if (!safe) {
          const max = L.step * prog * en * (lastHalf ? .5 : 1);
          let d = (R() < .5 ? -1 : 1) * max * (.35 + .65 * R());
          if (Math.abs(x + d) > 3.1) d = -d;
          x = Math.max(-3.1, Math.min(3.1, x + d));
          tile.x = x;
          if (!lastHalf && R() < L.move) tile.amp = (R() < .5 ? -1 : 1) * 1.5;
          else if (!lastHalf && R() < L.spike) {
            const off = w + .35;
            [-1, 1].forEach(s => { const dx = x + s * off; if (Math.abs(dx) < 4.6 && R() < .7) tile.decoys.push(dx); });
          }
          tile.gem = R() < .2;
        }
        out.tiles.push(tile);
        const room = end - t;
        if (!safe && !lastHalf && t % 1 < .01 && room > 1.5 && (L.on ? L.on(t) : L.syn ? t % 4 === 1 && R() < L.syn : R() < L.half)) { t += .5; lastHalf = true; }
        else if (lastHalf) { t += .5; lastHalf = false; }
        else if (!safe && t % 2 === 0 && room > 4 && R() < (L.long || 0)) t += 2;   // 大跳：隔一拍才落地
        else t += 1;
      }
    } else if (mode === 'cube') {
      let t = b + 4, k = 0, prev = '';
      while (true) {
        let key = L.pats[Math.floor(R() * L.pats.length)];
        if (key === prev) key = L.pats[(L.pats.indexOf(key) + 1) % L.pats.length];
        if (k < 1) key = L.pats[0];
        const p = PAT[key]; if (t + p.L > end - 1) break;
        (p.t||[]).forEach(v => out.taps.push(t + v));
        (p.s||[]).forEach(v => out.spikes.push({ b:t + v[0], y:v[1] }));
        (p.b||[]).forEach(v => out.blocks.push({ a:t + v[0], e:t + v[1], h:v[2] }));
        (p.p||[]).forEach(v => out.pads.push({ b:t + v }));
        (p.o||[]).forEach(v => out.orbs.push({ b:t + v[0], y:v[1] }));
        t += p.L; if (R() < L.rest) t += 1; prev = key; k++;
      }
    } else {
      let c = 3.6;
      for (let t = b + 4; t < end - 1.5; t += L.every) {
        let d = (R() < .5 ? -1 : 1) * L.dy * (.4 + .6 * R());
        const lo = L.gap / 2 + .5, hi = 7.5 - L.gap / 2;
        if (c + d < lo || c + d > hi) d = -d;
        c = Math.max(lo, Math.min(hi, c + d));
        out.pillars.push({ b:t, c, g:L.gap });
      }
    }
    b = end;
  });
  out.total = b;
  out.tiles.push({ b, x:0, w:4.4, amp:0, decoys:[], goal:true });
  return out;
}

const tileX = (t, beat) => t.amp && beat < t.b ? t.x + t.amp * Math.sin((beat - t.b) * Math.PI / 2) : t.x;

class Sim {
  constructor(level, startSec) {
    this.lv = level; this.bot = false; this.ev = [];
    this.reset(startSec || 0);
  }
  reset(si) {
    const s = this.lv.secs[si];
    this.si = si; this.beat = s.start; this.mode = s.mode; this.x = 0; this.tx = 0; this.y = s.mode === 'ship' ? 2 : 0; this.vy = 0;
    this.ground = true; this.hold = false; this.buf = -9; this.dead = false; this.won = false; this.yo = 0;
    this.hop = 0; this.combo = 0; this.best = 0; this.score = this.score && si ? this.score : 0; this.gems = 0; this.perf = 0;
    this.ti = this.lv.tiles.findIndex(t => t.b >= s.start - 1e-6);
    this.oi = new Set(); this.pi = new Set();
    this.tp = this.lv.taps.findIndex(t => t >= s.start); if (this.tp < 0) this.tp = 1e9;
    if (this.mode === 'ball') this.land(this.lv.tiles[this.ti], true);
    this.ev.length = 0;
  }
  press() { this.hold = true; this.buf = this.beat; }
  release() { this.hold = false; }
  die(why) { if (!this.dead) { this.dead = true; this.why = why; this.ev.push({ k:'die', why }); } }
  land(t, free) {
    this.from = t; this.hop = t.b; this.ti++;
    this.next = this.lv.tiles[this.ti];
    if (free) return;
    const dx = Math.abs(this.x - t.x);
    if (!t.goal && dx > t.w / 2 + .22) {
      const sp = t.decoys.some(d => Math.abs(this.x - d) < t.w / 2);
      return this.die(sp ? 'spike' : 'fall');
    }
    const perfect = dx < Math.max(.3, t.w * .17);
    if (perfect) { this.combo++; this.perf++; } else this.combo = 0;
    this.best = Math.max(this.best, this.combo);
    this.score += perfect ? 2 + Math.min(8, Math.floor(this.combo / 5)) : 1;
    if (t.gem) { this.gems++; this.score += 5; }
    this.ev.push({ k:'land', perfect, t });
  }
  jump(v, k) { this.vy = v; this.ground = false; this.buf = -9; this.ev.push({ k }); }
  advance(to) { while (!this.dead && !this.won && this.beat + STEP <= to) this.step(); }
  step() {
    const lv = this.lv, sec = lv.secs[this.si], pb = this.beat, b = this.beat = pb + STEP;
    if (this.bot) this.botStep(b);
    if (this.mode === 'ball') {
      const n = this.next;
      if (n && b >= n.b - 1e-6 && n.b <= sec.end + 1e-6 && !(n.b >= sec.end - 1e-6 && !n.goal && n.b > sec.end)) this.land(n);
      else if (b >= sec.end - 1e-6 && !(n && n.b <= sec.end)) { /* 進入下一段 */ }
      if (!this.dead) {
        const e = this.next && this.next.b <= sec.end + 1e-6 ? this.next.b : sec.end, d = Math.max(.01, e - this.hop), p = Math.min(1, (b - this.hop) / d);
        this.yo *= .985; this.y = 4 * (1.1 + 1.3 * d) * p * (1 - p) + this.yo;
      }
    } else if (this.mode === 'cube') this.cube(b); else this.ship(b);
    if (this.dead) return;
    if (b >= sec.end - 1e-6) {
      if (this.si === lv.secs.length - 1) { this.won = true; this.ev.push({ k:'win' }); return; }
      const pm = this.mode; this.si++; const m = this.mode = lv.secs[this.si].mode;
      if (pm === 'ball' && m === 'ball') { this.score += 10; this.ev.push({ k:'stage' }); return; }
      if (m === 'ball') {
        this.yo = this.y; this.x = this.tx = 0;
        while (lv.tiles[this.ti].b < sec.end - 1e-6) this.ti++;
        this.land(lv.tiles[this.ti], true);
      } else { this.vy = 0; this.ground = this.y < .02; this.buf = -9; this.tp = lv.taps.findIndex(t => t >= b - .01); if (this.tp < 0) this.tp = 1e9; }
      this.score += 10; this.ev.push({ k:'portal', mode:m });
    }
  }
  support(b, y) { let h = 0; for (const k of this.lv.blocks) if (b > k.a - .4 * S && b < k.e + .4 * S && y >= k.h - .35 && k.h > h) h = k.h; return h; }
  cube(b) {
    const y0 = this.y; this.x = Math.abs(this.x) < .001 ? 0 : this.x * .94; this.tx = 0;
    const want = this.hold || b - this.buf < .12;
    for (const o of this.lv.orbs) if (!this.oi.has(o) && Math.abs(o.b - b) < .19 && Math.abs(o.y - y0) < 1.3 && !this.ground && b - this.buf < .12) { this.oi.add(o); this.jump(JV, 'orb'); }
    for (const p of this.lv.pads) if (!this.pi.has(p) && Math.abs(p.b - b) < .06 && y0 < .3) { this.pi.add(p); this.jump(PADV, 'pad'); }
    if (this.ground && want) this.jump(JV, 'jump');
    if (!this.ground) { this.y += this.vy * STEP - G / 2 * STEP * STEP; this.vy -= G * STEP; }
    const sup = this.support(b, y0);
    if (this.ground) { if (sup < this.y - .01) this.ground = false; }
    else if (this.vy <= 0 && this.y <= sup) { this.y = sup; this.vy = 0; this.ground = true; this.ev.push({ k:'touch' }); }
    for (const k of this.lv.blocks) if (b > k.a - .38 * S && b < k.e && this.y < k.h - .35) return this.die('block');
    for (const s of this.lv.spikes) if (Math.abs(s.b - b) < .5 * S && this.y < s.y + .7 && this.y > s.y - .8) return this.die('spike');
  }
  ship(b) {
    this.x = Math.abs(this.x) < .001 ? 0 : this.x * .94; this.tx = 0;
    this.vy += (this.hold ? 17 : -15) * STEP; this.vy = Math.max(-5.5, Math.min(5.5, this.vy));
    this.y += this.vy * STEP;
    if (this.y < 0) { this.y = 0; this.vy = 0; } if (this.y > 7.2) { this.y = 7.2; this.vy = 0; }
    this.ground = false;
    const cy = this.y + .45;
    for (const p of this.lv.pillars) if (Math.abs(p.b - b) < .75 * S && (cy - .32 < p.c - p.g / 2 || cy + .32 > p.c + p.g / 2)) return this.die('wall');
  }
  botStep(b) {
    if (this.mode === 'ball') { const n = this.next; if (n) { const r = n.b - b; if (r < .8) this.x += (n.x - this.x) * Math.min(1, .5 / Math.max(1, r / STEP * .22)); if (r < .02) this.x = n.x; this.tx = this.x; } }
    else if (this.mode === 'cube') { this.hold = false; while (this.lv.taps[this.tp] <= b) { this.buf = b; this.tp++; } }
    else { const p = this.lv.pillars.find(p => p.b > b - .12); const t = p ? p.c - .45 : 2; this.hold = this.y + this.vy * .16 < t; }
  }
}
/* 把一首歌（detect 的結果）配上某個難度，做成關卡設定。secs=想玩的秒數，0=整首 */
function songLevel(det, d, secs, meta) {
  const B = LEVELS[d], n = det.bars.length; let want = secs ? Math.min(n, Math.max(4, Math.round(secs * det.bpm / 240 / 4) * 4)) : n, s0 = 0;
  const avg = (a, b) => { let s = 0, c = 0; for (let i = a; i < b && i < n; i++) { s += det.bars[i]; c++; } return c ? s / c : 0; };
  if (want < n) { let bs = -9; for (let s = 0; s + want <= n; s += 4) { const v = avg(s + 4, s + want) - .5 * avg(s, s + 4) - s * 1e-4; if (v > bs) { bs = v; s0 = s; } } }
  const mult = [.5, 1, 2].reduce((a, m) => Math.abs(Math.log(det.bpm * m / B.bpm)) < Math.abs(Math.log(det.bpm * a / B.bpm)) ? m : a, 1), bpm = det.bpm * mult;
  const total = Math.floor(want * 4 * mult), plan = [], en = [], top = Math.max(...det.bars), k = Math.min(1.15, B.bpm / bpm);
  for (let b = 0; b < total;) { let l = Math.min(32, total - b); if (total - b - l < 12) l = total - b; plan.push(['ball', l]); en.push(.7 + .3 * Math.min(1, avg(s0 + Math.floor(b / 4 / mult), s0 + Math.ceil((b + l) / 4 / mult)) / top / .8)); b += l; }
  const idx = t => mult === 2 ? -1 : s0 * 8 + Math.round((t + .5) / mult * 2), v = []; for (let t = 0; t < total; t++) if (idx(t) >= 0) v.push(det.half[idx(t)] || 0);
  v.sort((a, b) => b - a); const cut = v[Math.floor(v.length * Math.min(.6, B.half * 1.5))];
  let h = d + 1; for (const c of meta.key) h = Math.imul(h, 31) + c.charCodeAt(0) | 0;
  return Object.assign({}, B, { id:meta.key + '|' + d + '|' + secs, song:meta.name, bpm, seed:Math.abs(h) % 99991 + 1, plan, en, step:B.step * k, syn:0,
    on:t => B.half > 0 && mult !== 2 && (det.half[idx(t)] || 0) > cut, track:{ lead:Math.max(0, det.lead + s0 * 240 / det.bpm), len:meta.dur, fade:want < n } });
}
const api = { songLevel, U, S, LEVELS, build, Sim, tileX, rng };
if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
