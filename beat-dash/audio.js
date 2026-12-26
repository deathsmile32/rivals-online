/* 音樂與音效：全部用 Web Audio 即時合成，沒有外部音檔 */
(function (root) {
'use strict';
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const MIN = [0,2,3,5,7,8,10], MAJ = [0,2,4,5,7,9,11];
class GameAudio {
  constructor() { this.ac = null; this.on = true; this.playing = false; }
  unlock() {
    if (!this.ac) {
      const A = root.AudioContext || root.webkitAudioContext; if (!A) return;
      try { this.ac = new A(); } catch (e) { return; }
      const a = this.ac;
      this.out = a.createGain(); this.out.gain.value = this.on ? .8 : 0;
      const cp = a.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5;
      this.out.connect(cp); cp.connect(a.destination);
      this.songOut = a.createGain(); this.songOut.gain.value = this.on ? .85 : 0; this.songOut.connect(a.destination);
      this.sfx = a.createGain(); this.sfx.gain.value = .55; this.sfx.connect(this.out);
      const n = a.createBuffer(1, a.sampleRate, a.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
  }
  /* 載入某一關的歌（沒有歌的關卡用合成音樂） */
  prep(L) {
    if (!L.track || L.buf) return Promise.resolve();
    this.jobs = this.jobs || {}; this.bufs = this.bufs || {};
    const J = this.jobs, id = L.id;
    if (!J[id]) J[id] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'songs/' + id + '.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }).catch(() => { J[id] = null; });
    if (!this.ac || this.bufs[id]) return J[id] || Promise.resolve();
    const D = this.dec = this.dec || {};
    if (!D[id]) D[id] = Promise.resolve(J[id]).then(() => { const t = atob(root.SONGS[id]), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
      return new Promise((a, b) => this.ac.decodeAudioData(u.buffer, a, b)); }).then(b => { this.bufs[id] = b; root.SONGS[id] = null; }).catch(() => { D[id] = null; });
    return D[id];
  }
  ready(L) { return !L.track || !!L.buf || !this.ac || !!(this.bufs && this.bufs[L.id]); }
  setOn(v) { this.on = v; if (this.songOut) this.songOut.gain.value = v ? .85 : 0; if (this.out) this.out.gain.value = v ? .8 : 0; }
  start(lv, beat) {
    this.stop(); if (!this.ac) return;
    const a = this.ac, L = lv.def, R = Core.rng(L.seed * 31);
    this.lv = lv; this.spb = 60 / L.bpm; this.t0 = a.currentTime + .08 - beat * this.spb; this.n = Math.ceil(beat * 4); this.playing = true;
    const buf = L.buf || (this.bufs && this.bufs[L.id]); this.real = !!buf;
    if (buf) { // 播放歌曲：有些瀏覽器會在 MP3 開頭多留約 23 毫秒，從長度判斷並補回
      const g = this.mus = a.createGain(), s = a.createBufferSource(), w = a.currentTime + .08, pad = !L.buf && buf.duration - L.track.len > .015 ? .023 : 0;
      g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(1, w + (beat ? .05 : .002)); g.connect(this.songOut); s.buffer = buf; s.connect(g); s.start(w, L.track.lead + pad + beat * this.spb); this.src = s;
      if (L.track.fade) { const e = w + (lv.total - beat) * this.spb; g.gain.setValueAtTime(1, e); g.gain.linearRampToValueAtTime(0, e + 1.4); s.stop(e + 1.5); } return;
    }
    const m = this.mus = a.createGain(); m.gain.value = .6; m.connect(this.out);
    const dl = this.dl = a.createDelay(1), fb = a.createGain(), dg = a.createGain();
    dl.delayTime.value = this.spb * .75; fb.gain.value = .35; dg.gain.value = .3; dl.connect(fb); fb.connect(dl); dl.connect(dg); dg.connect(m);
    this.scale = L.id === 'easy' || L.id === 'normal' ? MAJ : MIN;
    this.prog = L.id === 'easy' ? [0,4,5,3] : L.id === 'normal' ? [5,3,0,4] : L.id === 'hell' || L.id === 'abyss' ? [0,0,5,4] : [0,5,2,6];
    const motif = (dens, span) => { let p = 2, r = []; for (let i = 0; i < 16; i++) {
      if (i % 4 === 0 || R() < dens) { p += Math.round((R() - .5) * 4); p = Math.max(0, Math.min(span, p)); r.push(p); } else r.push(null); } return r; };
    const A = motif(.3, 7), B = motif(.45, 9); this.mot = [A, A, B, A, A, B, B, A];
    this.arp = [0,2,4,7,4,2,4,7].map(v => v + (R() < .3 ? 1 : 0));
    this.hard = Core.LEVELS.indexOf(L);
  }
  stop() { this.playing = false; if (this.src) { try { this.src.stop(this.ac.currentTime + .3); } catch (e) {} this.src = null; } if (this.mus) { const m = this.mus; m.gain.setTargetAtTime(0, this.ac.currentTime, .04); setTimeout(() => m.disconnect(), 400); this.mus = null; } }
  beat() { return this.playing && this.ac.state === 'running' ? (this.ac.currentTime - (this.ac.outputLatency || 0) - this.t0 - (this.lag || 0)) / this.spb : null; }
  pump() {
    if (!this.playing || this.real || this.ac.state !== 'running') return;
    while (this.playing) {
      const t = this.t0 + this.n / 4 * this.spb; if (t > this.ac.currentTime + .18) break;
      if (t > this.ac.currentTime - .02 && this.n / 4 < this.lv.total) this.seq(this.n, Math.max(t, this.ac.currentTime));
      this.n++;
    }
  }
  note(m, t) { return hz(this.lv.def.root + this.scale[((m % 7) + 7) % 7] + 12 * Math.floor(m / 7) + t); }
  osc(type, f, t, d, v, o) {
    const a = this.ac, s = a.createOscillator(), g = a.createGain(); o = o || {};
    s.type = type; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.tt || d));
    if (o.det) s.detune.value = o.det;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .005)); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    let n = s; if (o.lp) { const f2 = a.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(o.lp, t); f2.frequency.exponentialRampToValueAtTime(Math.max(120, o.lp * .25), t + d); f2.Q.value = o.q || 3; n.connect(f2); n = f2; }
    n.connect(g); g.connect(o.out || this.mus); if (o.dl) g.connect(this.dl); s.start(t); s.stop(t + d + .02);
  }
  hit(t, d, v, type, f, out) {
    const a = this.ac, s = a.createBufferSource(), g = a.createGain(), b = a.createBiquadFilter();
    s.buffer = this.noise; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    s.connect(b); b.connect(g); g.connect(out || this.mus); s.start(t, Math.random() * .5, d + .02);
  }
  seq(n, t) {
    const b = n / 4, lv = this.lv, sec = lv.secs.find(s => b < s.end) || lv.secs[lv.secs.length - 1], st = n % 16, bar = Math.floor(n / 16);
    const ch = this.prog[bar % 4], q = this.spb / 4, h = this.hard, mode = sec.mus, intro = b - sec.start < 4;
    if (st % 4 === 0 || (h > 2 && mode === 'cube' && st === 14)) this.osc('sine', 150, t, .22, .95, { to:42, tt:.1 });
    if (st % 8 === 4) { this.hit(t, .16, .42, 'highpass', 1500); this.osc('triangle', 190, t, .1, .3, { to:110 }); }
    if (!intro) { if (st % 4 === 2) this.hit(t, .07, .22, 'highpass', 8000); else if (h > 1) this.hit(t, .03, .1, 'highpass', 9500); }
    if (sec.end - b <= 1) this.hit(t, .09, .15 + .25 * (1 - (sec.end - b)), 'bandpass', 2400);
    const bs = mode === 'cube' ? st % 2 === 0 || h > 2 : mode === 'ship' ? st % 4 === 2 : st % 4 !== 0 && st % 2 === 0;
    if (bs) this.osc('sawtooth', this.note(ch, mode === 'cube' && st % 8 === 6 ? -12 : -24), t, q * 1.8, .34, { lp:h > 2 ? 1500 : 800, q:6 });
    if (st === 0) [0,2,4].forEach((k, i) => this.osc(h > 1 ? 'sawtooth' : 'triangle', this.note(ch + k, 0), t, this.spb * 3.8, h > 1 ? .045 : .09, { a:.08, lp:1800, q:.5, det:i * 5 - 5 }));
    if (mode !== 'ship') { const m = this.mot[bar % 8][st]; if (m !== null && !intro) {
      const f = this.note(ch + m, 12); this.osc(h > 1 ? 'square' : 'triangle', f, t, q * 2.6, h > 1 ? .1 : .24, { lp:4200, q:1, dl:1 }); if (h > 1) this.osc('sawtooth', f, t, q * 2.2, .06, { det:9, lp:5000, q:1 }); } }
    if (mode === 'ship' || (mode === 'cube' && h > 0 && st % 2 === 0)) this.osc('square', this.note(ch + this.arp[st % 8], mode === 'ship' ? 12 : 0), t, q * 1.4, .065, { lp:3800, q:2, dl:1 });
  }
  fx(k) {
    if (!this.ac || this.ac.state !== 'running') return; const t = this.ac.currentTime, o = { out:this.sfx };
    if (k === 'perfect') this.osc('sine', 1568, t, .12, .22, o);
    else if (k === 'gem') { this.osc('sine', 1319, t, .12, .3, o); this.osc('sine', 1976, t + .07, .2, .3, o); }
    else if (k === 'pad' || k === 'orb') this.osc('triangle', 420, t, .2, .4, { out:this.sfx, to:1300 });
    else if (k === 'portal') { this.hit(t, .45, .4, 'bandpass', 1400, this.sfx); this.osc('sawtooth', 200, t, .4, .18, { out:this.sfx, to:1200, lp:3000 }); }
    else if (k === 'die') { this.hit(t, .6, .9, 'lowpass', 1300, this.sfx); this.osc('sawtooth', 300, t, .5, .5, { out:this.sfx, to:35, lp:1500 }); }
    else if (k === 'win') [0,4,7,12,16,19,24].forEach((n, i) => this.osc('triangle', hz((this.lv ? this.lv.def.root : 57) + 12 + n), t + i * .09, .7, .3, o));
    else if (k === 'click') this.osc('sine', 700, t, .06, .2, o);
  }
}
root.GameAudio = GameAudio;
})(this);
