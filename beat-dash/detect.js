/* 從聲音抓節拍：輸入單聲道取樣，輸出 { bpm, lead(第一個小節開頭的秒數), conf, half[每半拍的鼓點強度], bars[每小節音量] } */
(function (root) {
'use strict';
function fftMag(sig, N) { // 實數訊號補零後做 FFT，回傳前半的複數
  const re = new Float64Array(N), im = new Float64Array(N); re.set(sig.subarray(0, Math.min(N, sig.length)));
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) { const h = len >> 1, c = new Float64Array(h), s = new Float64Array(h); for (let k = 0; k < h; k++) { c[k] = Math.cos(-2 * Math.PI * k / len); s[k] = Math.sin(-2 * Math.PI * k / len); }
    for (let i = 0; i < N; i += len) for (let k = 0; k < h; k++) { const a = i + k, b = a + h, x = re[b] * c[k] - im[b] * s[k], y = re[b] * s[k] + im[b] * c[k]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  return { re, im };
}
function detect(x, sr) {
  const H = Math.round(sr / 172), fps = sr / H, n = Math.floor(x.length / H) - 1, env = new Float64Array(n), low = new Float64Array(n), rms = new Float64Array(n);
  const a1 = 1 - Math.exp(-2 * Math.PI * 140 / sr), a2 = 1 - Math.exp(-2 * Math.PI * 2500 / sr);
  let l = 0, l2 = 0, m = 0, p = [0, 0, 0];
  for (let f = 0; f < n; f++) { let e0 = 0, e1 = 0, e2 = 0, e = 0;
    for (let i = f * H, z = i + H; i < z; i++) { const v = x[i]; l += a1 * (v - l); l2 += a1 * (l - l2); m += a2 * (v - m); const md = m - l, hi = v - m; e0 += l2 * l2; e1 += md * md; e2 += hi * hi; e += v * v; }
    const q = [e0, e1, e2].map(v => Math.log10(1e-4 + v / H)), d = q.map((v, i) => Math.max(0, v - p[i])); if (f) { env[f] = d[0] + d[1] + d[2]; low[f] = d[0]; } p = q; rms[f] = e / H; }
  // 扣掉慢慢變化的部分
  const w = Math.round(fps * .5); let run = 0; const o = new Float64Array(n); for (let f = 0; f < n; f++) { run += env[f]; if (f >= w) run -= env[f - w]; o[f] = env[f] - run / Math.min(w, f + 1); }
  let N = 1 << 17; while (N < n * 4 && N < 1 << 20) N <<= 1;
  const F = fftMag(o, N), mag = b => { const k = b / 60 / fps * N, i = Math.round(k); let r = 0; for (let j = i - 1; j <= i + 1; j++) r = Math.max(r, Math.hypot(F.re[j], F.im[j])); return r; };
  const score = b => { let s = 0; for (let k = 2; k <= 16; k++) s += mag(b * k / 4) * (k % 4 === 0 ? 1.6 : k % 2 === 0 ? 1.2 : 1); return s * Math.exp(-.5 * Math.pow(Math.log2(b / 118) / .9, 2)); };
  let best = 0, bpm = 120; for (let b = 78; b < 160; b += .04) { const s = score(b); if (s > best) { best = s; bpm = b; } }
  // 精修：直接對時間做相關
  const cor = (sig, b, f0, f1) => { let r = 0, i = 0, t = 0; const k = -2 * Math.PI * b / 60 / fps; for (let f = f0 || 0; f < (f1 || n); f++) { r += sig[f] * Math.cos(k * f); i += sig[f] * Math.sin(k * f); t += Math.abs(sig[f]); } return { m:Math.hypot(r, i) / (t || 1), a:Math.atan2(i, r) }; };
  const fine = b => [2, 3, 4, 5, 6, 8].reduce((s, k) => s + cor(o, b * k / 4).m * k, 0);
  for (const st of [.02, .005, .0015]) { let c = bpm, bs = -1; for (let j = -5; j <= 5; j++) { const s = fine(c + j * st); if (s > bs) { bs = s; bpm = c + j * st; } } }
  if (Math.abs(bpm - Math.round(bpm)) < .035) bpm = Math.round(bpm);
  const q = 15 / bpm, ph = ((-cor(o, bpm * 4).a / 2 / Math.PI) % 1 + 1) % 1 * q;       // 十六分音符格線
  const at = (sig, t) => { const c = Math.round(t * fps); let v = 0; for (let j = -3; j <= 3; j++) if (sig[c + j] > v) v = sig[c + j]; return v; };
  const slot = new Float64Array(16), cnt = Math.floor((n / fps - ph) / q);
  for (let i = 0; i < cnt; i++) slot[i % 16] += (at(env, ph + i * q) + 1.5 * at(low, ph + i * q)) / (cnt / 16);
  const tpl = [1, 0, .1, .35, .4, 0, .45, 0, .6, 0, .3, .1, .5, 0, .2, 0], off = Array.from({ length:16 }, (_, s) => tpl.reduce((a, v, i) => a + v * slot[(i + s) % 16], 0)); let s0 = 0; off.forEach((v, i) => { if (v > off[s0] * 1.02) s0 = i; });
  let lead = ph + s0 * q; const bar = 16 * q; if (lead > bar * .9) lead -= bar; if (lead < 0) lead = Math.max(0, lead);
  const half = [], bars = []; for (let t = lead; t < n / fps - .1; t += 30 / bpm) half.push(at(env, t)); for (let t = lead; t + bar <= n / fps + .05; t += bar) { let s = 0, c = 0; for (let f = Math.round(t * fps); f < Math.min(n, (t + bar) * fps); f++) { s += rms[f]; c++; } bars.push(Math.sqrt(s / Math.max(1, c))); }
  // 前半和後半各量一次，看速度穩不穩
  const mid = n >> 1, A = cor(o, bpm * 2, 0, mid), B = cor(o, bpm * 2, mid, n); let d = Math.abs(A.a - B.a) / 2 / Math.PI; d = Math.min(d, 1 - d);
  return { bpm, lead, half, bars, drift:d * 30 / bpm, conf:cor(o, bpm).m + cor(o, bpm * 2).m + cor(o, bpm * 4).m, slot:Array.from(slot) };
}
if (typeof module !== 'undefined') module.exports = detect; else root.detectBeat = detect;
})(this);
