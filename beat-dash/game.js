/* 畫面、操作、介面 */
{
'use strict';
const { U, S, LEVELS, build, Sim, tileX } = Core, T = THREE, $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const save = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem('hycc') || '{}') || {}; } catch (e) {} d.best = d.best || {}; d.try = d.try || {};
  return { d, put() { try { localStorage.setItem('hycc', JSON.stringify(d)); } catch (e) {} } }; })();
const audio = new GameAudio(); audio.setOn(save.d.snd !== false);

/* ---------- 3D 基礎 ---------- */
const rend = new T.WebGLRenderer({ canvas:$('cv'), antialias:true, powerPreference:'high-performance' });
rend.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .1, 170); scene.add(cam);
scene.fog = new T.Fog(0, 20, 60);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const col = h => new T.Color(h), mixc = (a, b, t) => '#' + col(a).lerp(col(b), t).getHexString();
const basic = o => new T.MeshBasicMaterial(o);
const glowTex = tex(128, 128, (g) => { const r = g.createRadialGradient(64,64,0,64,64,64); r.addColorStop(0,'#fff'); r.addColorStop(.3,'rgba(255,255,255,.45)'); r.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0,0,128,128); });
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); };

const DEP = 2.3, TH = .5;
const tileGeo = (() => { const s = new T.Shape(), a = .5, r = .13; s.moveTo(-a+r,-a); s.lineTo(a-r,-a); s.quadraticCurveTo(a,-a,a,-a+r); s.lineTo(a,a-r); s.quadraticCurveTo(a,a,a-r,a); s.lineTo(-a+r,a); s.quadraticCurveTo(-a,a,-a,a-r); s.lineTo(-a,-a+r); s.quadraticCurveTo(-a,-a,-a+r,-a);
  const g = new T.ExtrudeGeometry(s, { depth:TH, bevelEnabled:false, curveSegments:5 }), uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + .5, p.getY(i) + .5);
  g.rotateX(-Math.PI / 2); g.translate(0, -TH, 0); return g; })();
const boxG = new T.BoxGeometry(1,1,1), edgeG = new T.EdgesGeometry(boxG);
const coneG = new T.ConeGeometry(.62, 1, 4); coneG.rotateY(Math.PI / 4); coneG.translate(0, .5, 0);
const coneE = new T.EdgesGeometry(coneG);
const plane = new T.PlaneGeometry(1,1); plane.rotateX(-Math.PI / 2);
const ringG = new T.RingGeometry(.86, 1, 40), torus = new T.TorusGeometry(1, .13, 10, 36), gemG = new T.OctahedronGeometry(.32);

/* ---------- 主角 ---------- */
const hero = new T.Group(), spin = new T.Group(); scene.add(hero); hero.add(spin);
const faceTex = tex(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0,0,128,128); g.strokeStyle = '#14081f'; g.lineWidth = 9; g.strokeRect(4,4,120,120); g.fillStyle = '#14081f';
  rr(g,30,36,18,28,6); g.fill(); rr(g,80,36,18,28,6); g.fill(); g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(28,82); g.quadraticCurveTo(64,112,100,82); g.stroke(); });
const ballTex = tex(256, 128, (g) => { const l = g.createLinearGradient(0,0,0,128); l.addColorStop(0,'#fff'); l.addColorStop(.6,'#fff'); l.addColorStop(1,'#c9bcdc'); g.fillStyle = l; g.fillRect(0,0,256,128); });
const ball = new T.Mesh(new T.SphereGeometry(.62, 28, 20), basic({ map:ballTex, fog:false }));
const cubeM = new T.Group(); cubeM.add(new T.Mesh(boxG, basic({ map:faceTex, fog:false })));
const shipM = new T.Group(); { const hull = new T.Mesh(new T.ConeGeometry(.55, 2.1, 4), basic({ color:'#fff', fog:false })); hull.rotation.x = -Math.PI / 2; hull.scale.set(1, 1, .5); hull.position.y = -.15; hull.name = 'hull';
  const f = new T.Mesh(boxG, basic({ map:faceTex, fog:false })); f.scale.setScalar(.62); f.position.set(0,.3,.2); const fin = new T.Mesh(boxG, basic({ color:'#fff', fog:false })); fin.name = 'fin'; fin.scale.set(1.5,.1,.5); fin.position.set(0,-.2,.75); shipM.add(hull, f, fin); }
spin.add(ball, cubeM, shipM);
const halo = new T.Sprite(new T.SpriteMaterial({ map:glowTex, blending:T.AdditiveBlending, depthWrite:false, transparent:true, opacity:.75, fog:false })); halo.scale.setScalar(4.2); hero.add(halo);
const shadow = new T.Mesh(plane, basic({ map:glowTex, transparent:true, depthWrite:false, opacity:.8 })); scene.add(shadow);
const TR = 22, trail = new T.InstancedMesh(new T.IcosahedronGeometry(.5, 1), basic({ transparent:true, opacity:.32, depthWrite:false, blending:T.AdditiveBlending }), TR); trail.frustumCulled = false; scene.add(trail); let hist = [];

/* ---------- 粒子、漣漪、背景 ---------- */
const NP = 140, parts = [], pm = new T.InstancedMesh(boxG, basic({ fog:false }), NP); pm.frustumCulled = false; scene.add(pm);
for (let i = 0; i < NP; i++) { parts.push({ l:0, p:new T.Vector3(), v:new T.Vector3(), s:0 }); pm.setColorAt(i, col('#fff')); }
let pi = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), V2 = new T.Vector3(), E3 = new T.Euler();
const burst = (x, y, z, n, sp, cs) => { if (calm) n = Math.ceil(n / 4); for (let i = 0; i < n; i++) { const k = pi++ % NP, o = parts[k], a = Math.random() * 6.283; o.l = o.m = .4 + Math.random() * .5; o.p.set(x,y,z); o.v.set(Math.cos(a) * sp * Math.random(), sp * (.3 + Math.random()), Math.sin(a) * sp * Math.random()); o.s = .1 + Math.random() * .2; pm.setColorAt(k, col(cs[i % cs.length])); } pm.instanceColor.needsUpdate = true; };
const rings = Array.from({ length:6 }, () => { const m = new T.Mesh(ringG, basic({ transparent:true, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.visible = false; m.l = 0; scene.add(m); return m; }); let ri = 0;
const ripple = (x, y, z, c, s) => { const r = rings[ri++ % 6]; r.position.set(x, y + .05, z); r.material.color.set(c); r.l = 1; r.sz = s; r.visible = true; };
const NT = 36, towers = new T.InstancedMesh(boxG, basic(), NT * 2); towers.frustumCulled = false; scene.add(towers);
const stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(Array.from({ length:260 }, () => { const a = Math.random() * 6.28, e = Math.random() * 1.3 + .02; return [Math.cos(a)*Math.cos(e)*120, Math.sin(e)*120, Math.sin(a)*Math.cos(e)*120]; }).flat(), 3)), new T.PointsMaterial({ size:2.2, sizeAttenuation:false, fog:false, transparent:true, opacity:.8 })); stars.frustumCulled = false; scene.add(stars);
const sun = new T.Sprite(new T.SpriteMaterial({ fog:false, depthWrite:false, depthTest:true, transparent:true })); sun.renderOrder = -5; sun.position.set(0, 17, -130); cam.add(sun);

/* ---------- 關卡模型 ---------- */
let W = null, C = LEVELS[2].c, lvCache = {};
let custom = null; const defOf = i => i === 6 ? custom : LEVELS[i], cur = () => defOf(sel);
const getLv = i => lvCache[i] || (lvCache[i] = build(defOf(i)));
let world = new T.Group(); scene.add(world); const own = [];
let grad = null;
function theme(L) {
  C = L.c; const [d, m, a, b] = C, st = document.documentElement.style;
  st.setProperty('--d', d); st.setProperty('--m', m); st.setProperty('--a', a); st.setProperty('--b', b);
  if (grad) grad.dispose();
  grad = scene.background = tex(4, 256, (g) => { const l = g.createLinearGradient(0,0,0,256); l.addColorStop(0, mixc(d,'#000000',.35)); l.addColorStop(.42, m); l.addColorStop(.5, mixc(m,a,.35)); l.addColorStop(.56, d); l.addColorStop(1, mixc(d,'#000000',.5)); g.fillStyle = l; g.fillRect(0,0,4,256); });
  scene.fog.color.set(mixc(d, m, .55)); scene.fog.near = L.view * U * .55; scene.fog.far = L.view * U * 1.5 + 6;
  if (sun.material.map) sun.material.map.dispose();
  sun.material.map = tex(256, 256, (g) => { const r = g.createRadialGradient(128,128,60,128,128,128); r.addColorStop(0, a); r.addColorStop(1,'rgba(0,0,0,0)'); g.globalAlpha = .4; g.fillStyle = r; g.fillRect(0,0,256,256); g.globalAlpha = 1;
    const l = g.createLinearGradient(0,50,0,206); l.addColorStop(0, b); l.addColorStop(1, a); g.fillStyle = l; g.beginPath(); g.arc(128,128,78,0,7); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) g.fillRect(0, 132 + i * 13, 256, 2 + i * 1.5); });
  sun.material.needsUpdate = true;
  useSky(L.sid || L.id);
  halo.material.color.set(a); shadow.material.color.set(b); trail.material.color.set(a); towers.material.color.set(mixc(d, m, .8)); stars.material.color.set(b);
  shipM.getObjectByName('hull').material.color.set(a); shipM.getObjectByName('fin').material.color.set(b);
}
function buildWorld(lv) {
  scene.remove(world); own.splice(0).forEach(o => o.dispose()); world = new T.Group(); scene.add(world);
  const [d, m, a, b] = C, keep = o => (own.push(o), o), items = [];
  const top = (fill, line, bad) => keep(tex(256, 200, (g, w, h) => { const l = g.createLinearGradient(0,0,w,h); l.addColorStop(0, fill); l.addColorStop(1, mixc(fill,'#000000',.22)); g.fillStyle = l; g.fillRect(0,0,w,h);
    g.strokeStyle = line; g.lineWidth = 12; rr(g,10,10,w-20,h-20,26); g.stroke();
    if (bad) { g.lineWidth = 16; g.beginPath(); g.moveTo(85,60); g.lineTo(171,140); g.moveTo(171,60); g.lineTo(85,140); g.stroke(); return; }
    [[78,.35],[52,.55],[24,1]].forEach(([r, al]) => { g.globalAlpha = al; g.fillStyle = al === 1 ? '#fff' : mixc(fill,'#ffffff',.45); g.beginPath(); g.moveTo(128,100-r*.8); g.lineTo(128+r,100); g.lineTo(128,100+r*.8); g.lineTo(128-r,100); g.fill(); }); g.globalAlpha = 1; }));
  const mk = o => keep(basic(o));
  const hot = mixc(a, m, .18), tT = mk({ map:top(hot,'#ffffff') }), tS = mk({ color:mixc(a, d, .45) }), mT = mk({ map:top(mixc(b,m,.35),'#ffffff') }), mS = mk({ color:mixc(b, d, .5) });
  const badTop = mk({ map:top(mixc(d,'#000000',.35), b, true) }), badS = mk({ color:mixc(d,'#000000',.6) }), okT = tT.clone(); keep(okT); okT.color.set('#ffffff');
  const dark = mk({ color:mixc(d,'#000000',.55) }), spikeM = mk({ color:b }), line = keep(new T.LineBasicMaterial({ color:'#fff' })), lineD = keep(new T.LineBasicMaterial({ color:mixc(d,'#000000',.5) })), lineB = keep(new T.LineBasicMaterial({ color:b })), yel = mk({ color:'#ffe23d' }), gemM = mk({ color:'#ffe23d' });
  const add = (o, b0, b1, x) => { o.visible = false; world.add(o); const it = Object.assign({ o, a:b0, e:b1 === undefined ? b0 : b1 }, x); items.push(it); return it; };
  const spike = (x, y, z, s) => { const g = new T.Group(); g.add(new T.Mesh(coneG, spikeM), new T.LineSegments(coneE, lineD)); g.position.set(x, y, z); g.scale.set(s, s, s); return g; };
  const block = (w, h, l, mat, ln) => { const g = new T.Group(); g.add(new T.Mesh(boxG, mat), new T.LineSegments(edgeG, ln)); g.scale.set(w, h, l); return g; };
  lv.tiles.forEach(t => {
    if (t.goal && lv.secs[lv.secs.length - 1].mode !== 'ball') return;
    const g = new T.Group(), z = -t.b * U, mesh = new T.Mesh(tileGeo, t.amp ? [mT, mS] : [tT, tS]); mesh.scale.set(t.w, 1, t.goal ? 5 : DEP); g.add(mesh);
    if (t.gem) { const q = new T.Mesh(gemG, gemM); q.position.y = .75; g.add(q); g.gem = q; }
    g.position.set(t.x, 0, z); t.view = add(g, t.b, t.b, { tile:t });
    t.decoys.forEach(x => { const q = new T.Group(), e = new T.Mesh(tileGeo, [badTop, badS]); e.scale.set(t.w, 1, DEP); q.add(e); for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) q.add(spike(i * t.w * .26, 0, j * .6, .62)); q.position.set(x, 0, z); add(q, t.b, t.b, { rise:1 }); });
  });
  lv.secs.forEach((s, i) => {
    if (s.mode !== 'ball') { const len = (s.end - s.start) * U, mid = -(s.start + s.end) / 2 * U, g = new T.Group();
      const bed = new T.Mesh(boxG, dark); bed.scale.set(4.4, .8, len); bed.position.y = -.4; const f = keep(tex(64, 64, (c) => { c.fillStyle = mixc(d, m, .55); c.fillRect(0,0,64,64); c.strokeStyle = mixc(m, a, .5); c.lineWidth = 4; c.strokeRect(0,0,64,64); })); f.wrapS = f.wrapT = T.RepeatWrapping; f.repeat.set(2, len / 3);
      const tp = new T.Mesh(plane, mk({ map:f })); tp.scale.set(4.4, 1, len); tp.position.y = .01; g.add(bed, tp);
      [-1, 1].forEach(k => { const r = new T.Mesh(boxG, mk({ color:a })); r.scale.set(.14, .2, len); r.position.set(k * 2.2, .02, 0); g.add(r); }); g.position.z = mid; add(g, s.start, s.end);
      if (s.mode === 'ship') { const c = new T.Mesh(boxG, mk({ color:a })); c.scale.set(.14, .14, len); c.position.set(-2.2, 8.3, mid); add(c, s.start, s.end); } }
    if (i && s.mode !== lv.secs[i - 1].mode) { const c = { ball:a, cube:'#6dff7a', ship:'#ffe23d' }[s.mode], g = new T.Group(), r = new T.Mesh(torus, mk({ color:c })), r2 = new T.Mesh(ringG, mk({ color:'#fff', side:T.DoubleSide })); r.scale.set(2.3,2.3,2.3); r2.scale.setScalar(1.75); g.add(r, r2); g.position.set(0, 2.1, -s.start * U); add(g, s.start, s.start, { spin:r2 }); }
  });
  lv.spikes.forEach(s => add(spike(0, s.y, -s.b * U, 1), s.b));
  lv.blocks.forEach(k => { const l = (k.e - k.a) * U, g = block(2.6, k.h, l, mk({ color:mixc(m, d, .35) }), line); g.position.set(0, k.h / 2, -(k.a + k.e) / 2 * U); add(g, k.a, k.e); });
  lv.pads.forEach(p => { const q = new T.Mesh(boxG, yel); q.scale.set(1.6, .22, .9); q.position.set(0, .11, -p.b * U); add(q, p.b); });
  lv.orbs.forEach(o => { const g = new T.Group(), q = new T.Mesh(torus, yel), k = new T.Mesh(gemG, yel); q.scale.setScalar(.62); q.rotation.y = Math.PI / 2; g.add(q, k); g.position.set(0, o.y + .5, -o.b * U); add(g, o.b, o.b, { spin:g }); });
  lv.pillars.forEach(p => { const lo = p.c - p.g / 2, hi = p.c + p.g / 2, z = -p.b * U; [[0, lo], [hi, 8.3]].forEach(([y0, y1]) => { const g = block(2.6, y1 - y0, 1, mk({ color:mixc(m, d, .4) }), lineB); g.position.set(0, (y0 + y1) / 2, z); add(g, p.b); const cap = new T.Mesh(boxG, mk({ color:b })); cap.scale.set(2.8, .2, 1.2); cap.position.set(0, y0 ? y0 + .06 : y1 - .06, z); add(cap, p.b); }); });
  if (lv.secs[lv.secs.length - 1].mode !== 'ball') { const g = new T.Mesh(boxG, dark); g.scale.set(4.4, .8, 60); g.position.set(0, -.4, -lv.total * U - 30); add(g, lv.total, lv.total + 10); }
  W = { lv, items };
}

/* ---------- 天空圖片：每首歌一張，只存在這個瀏覽器 ---------- */
const skyT = {}, skyHas = new Set(); let skyNow = null, skyTexNow = null, skyId = '';
const HOR = .555; // 地平線在畫面高度的位置：圖片只畫在這條線上面
const skyY = id => { const v = (save.d.skyY || {})[id]; return v === undefined ? 40 : v; };
function drawCrop(g, i, w, h, y) { const k = Math.max(w / i.width, h / i.height), iw = i.width * k, ih = i.height * k; g.drawImage(i, (w - iw) / 2, (h - ih) * y / 100, iw, ih); }
function fitSky() {
  if (skyTexNow) { skyTexNow.dispose(); skyTexNow = null; } if (!skyNow) return;
  const q = Math.min(1, 1600 / Math.max(innerWidth, innerHeight)) * Math.min(devicePixelRatio || 1, 1.5), W0 = Math.max(2, Math.round(innerWidth * q)), H0 = Math.max(2, Math.round(innerHeight * q)), hz = Math.round(H0 * HOR), [d, m, a] = C;
  skyTexNow = scene.background = tex(W0, H0, g => {
    g.save(); g.beginPath(); g.rect(0, 0, W0, hz); g.clip(); drawCrop(g, skyNow, W0, hz, skyY(skyId)); g.restore();
    let l = g.createLinearGradient(0, 0, 0, hz); l.addColorStop(0, 'rgba(0,0,0,.28)'); l.addColorStop(.35, 'rgba(0,0,0,.08)'); l.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = l; g.fillRect(0, 0, W0, hz);
    l = g.createLinearGradient(0, hz, 0, H0); l.addColorStop(0, mixc(d, m, .45)); l.addColorStop(.1, d); l.addColorStop(1, mixc(d, '#000000', .5)); g.fillStyle = l; g.fillRect(0, hz, W0, H0 - hz);
    g.globalAlpha = .55; const s = H0 * .05; l = g.createLinearGradient(0, hz - s, 0, hz + s); const c = col(a).getStyle().replace('rgb(', 'rgba(').replace(')', ','); l.addColorStop(0, c + '0)'); l.addColorStop(.5, c + '1)'); l.addColorStop(1, c + '0)'); g.fillStyle = l; g.fillRect(0, hz - s, W0, s * 2); g.globalAlpha = 1; });
  skyTexNow.generateMipmaps = false; skyTexNow.minFilter = T.LinearFilter;
}
function useSky(id) {
  skyId = id; skyNow = skyT[id] || null; if (!skyNow) scene.background = grad; sun.visible = stars.visible = !skyNow; fitSky();
  if (!skyNow && skyHas.has(id)) tx('data', 'readonly', s => s.get('sky:' + id)).then(ab => ab && skyTex(id, ab)).catch(() => {});
}
const loadImg = blob => new Promise((ok, no) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(0); }; i.src = u; });
async function skyTex(id, ab) { skyT[id] = await loadImg(new Blob([ab], { type:'image/jpeg' })); if (skyId === id) useSky(id); }
async function setSky(id, file) { // 縮到長邊 1600 再存，省空間
  const i = await loadImg(file), k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .86)), ab = await b.arrayBuffer(); await skyTex(id, ab); skyHas.add(id);
  try { if (!await db) throw 0; await tx('data', 'readwrite', s => s.put(ab, 'sky:' + id)); return true; } catch (e) { return false; }
}
function delSky(id) { skyHas.delete(id); delete skyT[id]; if (save.d.skyY) { delete save.d.skyY[id]; save.put(); } if (skyId === id) useSky(id); tx('data', 'readwrite', s => s.delete('sky:' + id)).catch(() => {}); }

/* ---------- 狀態 ---------- */
let sim, sel = Math.max(0, Math.min(5, save.d.sel === undefined ? 0 : save.d.sel | 0)), state = 'menu', prac = false, time = 0, camMix = 0, shake = 0, deadT = 0, rot = 0, stretch = 0, fresh = true, runs = 1, topSec = 0;
const camP = new T.Vector3(), camL = new T.Vector3();
function load(i, sec, bot) { const L = defOf(i), lv = getLv(i); theme(L); if (!W || W.lv !== lv) buildWorld(lv); sim = new Sim(lv, sec || 0); sim.bot = bot; time = sim.beat; hist = []; hero.visible = true; fresh = true; rot = 0; lv.tiles.forEach(t => { t.hit = 0; if (t.view && t.view.o.gem) t.view.o.gem.visible = true; }); }
const TIPS = { ball:'左右滑動', cube:'點一下跳躍', ship:'按住上升' }; let tipT = 0;
const tip = (s, d) => { $('tip').textContent = s; $('tip').classList.add('on'); tipT = d || 1.8; };
function begin(sec, waited) {
  stopPlayer(); audio.unlock(); const L0 = cur();
  if (!audio.ready(L0) && !waited) { if (state === 'load') return; state = 'load'; $('bPlay').textContent = '載入音樂…'; audio.prep(L0).then(() => { if (state === 'load') begin(sec, true); }); return; }
  const re = sec > 0; load(sel, sec || 0, false); state = 'play'; if (!re) { save.d.try[cur().id] = (save.d.try[cur().id] || 0) + 1; save.put(); topSec = 0; }
  $('menu').hidden = $('panel').hidden = $('how').hidden = $('lib').hidden = $('song').hidden = true; $('hud').hidden = false;
  $('marks').innerHTML = sim.lv.secs.slice(1).map(s => `<b style="left:${s.start / sim.lv.total * 100}%"></b>`).join('');
  $('combo').textContent = ''; keys.l = keys.r = false; audio.start(sim.lv, sim.beat); tip(TIPS[sim.mode]);
}
function toMenu() { const back = sel === 6; if (back) sel = save.d.sel | 0; state = 'menu'; audio.stop(); $('menu').hidden = false; $('panel').hidden = $('hud').hidden = $('how').hidden = true; cards(); load(sel, 0, true); if (back) openLib(); }
const pctOf = () => Math.min(100, Math.floor(sim.beat / sim.lv.total * 100));
function panel(title, big, sub, again) { $('pT').textContent = title; $('pBig').textContent = big; $('pS').textContent = sub; $('bAgain').textContent = again; $('panel').hidden = false; }
function finish(win) {
  state = 'over'; const id = cur().id, p = win ? 100 : pctOf(), old = save.d.best[id] || 0, rec = !prac && p > old; if (rec) { save.d.best[id] = p; save.put(); }
  const info = `分數 ${sim.score}　最高連擊 ${sim.best}\n` + (prac ? '練習模式不計紀錄' : rec ? '新紀錄！' : `最佳 ${Math.max(p, old)}%　第 ${save.d.try[id]} 次挑戰`);
  panel(win ? '通關！' : { fall:'掉下去了', spike:'被刺到了', block:'撞牆了', wall:'撞牆了' }[sim.why], p + '%', info, '再來一次');
}
function pause() { if (state !== 'play') return; state = 'pause'; sim.release(); if (audio.ac) audio.ac.suspend(); panel('暫停', pctOf() + '%', cur().name + '・' + cur().song, '繼續'); }
function resume() {
  $('panel').hidden = true; state = 'count'; let n = 3; const tk = () => { if (state !== 'count') return; if (n) { tip(String(n--), .6); setTimeout(tk, 480); } else { audio.unlock(); state = 'play'; } }; tk();
}
function again() { if (state === 'pause') resume(); else if (state === 'over') begin(0); }

/* ---------- 選單 ---------- */
const FACE = [ // 每個難度的表情（原創）
  '<path d="M15 26q9 9 18 0" /><path d="M16 18v3M32 18v3"/>', '<path d="M16 29h16"/><path d="M16 18v4M32 18v4"/>', '<path d="M16 31q8-6 16 0"/><path d="M13 16l7 4M35 16l-7 4M18 22v2M30 22v2"/>',
  '<path d="M14 28h20l-4 5h-12z"/><path d="M12 15l9 6M36 15l-9 6"/>', '<path d="M13 27l4 5 4-5 3 5 3-5 4 5 4-5"/><path d="M12 14l9 8M36 14l-9 8"/>', '<path d="M11 25q13 15 26 0M17 29v4M24 31v4M31 29v4"/><path d="M14 15l6 6M20 15l-6 6M28 15l6 6M34 15l-6 6"/>'];
const SHAPE = ['<circle cx="24" cy="24" r="20"/>','<rect x="5" y="5" width="38" height="38" rx="11"/>','<path d="M24 3l19 11v20L24 45 5 34V14z"/>','<path d="M24 2l7 7h10v10l6 6-6 6v9H31l-7 7-7-7H7v-9l-6-6 6-6V9h10z"/>','<path d="M6 2l9 6h18l9-6 1 26-19 18L5 28z"/>','<path d="M24 1l6 8 11-3-2 11 8 7-8 7 2 11-11-3-6 8-6-8-11 3 2-11-8-7 8-7-2-11 11 3z"/>'];
function cards() {
  $('cards').innerHTML = LEVELS.map((L, i) => { const b = save.d.best[L.id] || 0; return `<button class="card" role="radio" data-i="${i}" aria-checked="${i === sel}" style="--c:${L.c[2]}"><svg viewBox="0 0 48 48" fill="none" stroke="#0a0512" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><g fill="${L.c[2]}" stroke="none">${SHAPE[i]}</g>${FACE[i]}</svg><b>${L.name}</b><small>${b >= 100 ? '已通關' : b ? '最佳 ' + b + '%' : L.bpm + ' BPM'}</small><u style="width:${b}%"></u></button>`; }).join('');
  $('bPlay').textContent = '開始　' + cur().song;
}
$('cards').onclick = e => { const c = e.target.closest('.card'); if (!c) return; sel = +c.dataset.i; save.d.sel = sel; save.put(); audio.unlock(); audio.fx('click'); audio.prep(cur()); if (state === 'load') state = 'menu'; cards(); load(sel, 0, true); };
$('bPlay').onclick = () => begin(0);
$('bPrac').onclick = () => { prac = !prac; $('bPrac').setAttribute('aria-pressed', prac); };
const snd = () => { $('bSnd').setAttribute('aria-pressed', audio.on); $('bSnd').textContent = audio.on ? '聲音 開' : '聲音 關'; };
$('bSnd').onclick = () => { audio.unlock(); audio.setOn(!audio.on); save.d.snd = audio.on; save.put(); snd(); };
$('bHow').onclick = () => { $('how').hidden = false; }; $('bClose').onclick = () => { $('how').hidden = true; };
$('bPause').onclick = pause; $('bAgain').onclick = again; $('bMenu').onclick = toMenu;

/* ---------- 音樂庫 ---------- */
const ART = '幻音衝刺原創', TRK = LEVELS.map((L, i) => ({ id:L.id, lv:i, name:L.song, by:L.track ? 'DeathSmile32' : ART, c:L.c, art:i, bpm:L.bpm, dur:L.track ? L.track.len : build(L).total * 60 / L.bpm }));
/* 推薦歌單：只有歌名和連結，沒有音檔。[歌名, 作者, BPM] */
const REC = [['VEM NO PIQUE','MGD',130],['NO BATIDÃO','ZXKAI',130],['MENTE MÁ','Nakama, Mc Staff',130],['DIA DELÍCIA','MAFIA',130],['MONTAGEM BATCHI','MXZI, Rushex',130],['HERO FUNK','Riversmelt',125],['FUNK SHENANIGANS','Phonky Town',127],['SEMPERO','QMIIR',120],['FUNK ABNORMAL (Slowed)','SUKA.',116],['MONTAGEM URANIUM (Slowed)','ZAYLO',103],['Undress Rehearsal Hardtekk (Slowed)','VXLTAGE',98],['X-COOL (Ultra Slowed)','Clown Music',91],['BAILA LENTO','Smasher',84]]
  .map(([name, by, bpm], i) => ({ name, by, bpm, c:LEVELS[(i * 5 + 4) % 6].c, art:(i * 5 + 2) % 6 }));
let mine = [], P = { t:null, on:false, pos:0, tok:0 }, S1 = null, dif = 0, len = 90; const mem = {};
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const coverOf = t => `<svg class="cov" viewBox="-6 -6 60 60" style="background:linear-gradient(150deg,${t.c[1]},${t.c[0]})" fill="none" stroke="#0a0512" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g fill="${t.c[2]}" stroke="none">${SHAPE[t.art]}</g>${FACE[t.art]}</svg>`;
const all = () => TRK.concat(mine);
/* 玩家自己的歌只存在這個瀏覽器（IndexedDB），不會上傳 */
const db = new Promise(ok => { try { const q = indexedDB.open('hycc', 1); q.onupgradeneeded = () => { q.result.createObjectStore('meta', { keyPath:'id' }); q.result.createObjectStore('data'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => ok(null); } catch (e) { ok(null); } });
const tx = (st, mode, fn) => db.then(d => new Promise((ok, no) => { if (!d) return ok(null); const t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }));
const decode = ab => new Promise((a, b) => audio.ac.decodeAudioData(ab, a, b));
const wait = () => new Promise(r => setTimeout(r, 40));
function analyse(buf) { const st = Math.max(1, Math.round(buf.sampleRate / 22050)), n = Math.floor(buf.length / st), x = new Float32Array(n), C = buf.numberOfChannels; for (let c = 0; c < C; c++) { const d = buf.getChannelData(c); for (let i = 0, j = 0; i < n; i++) { let v = 0; for (let k = 0; k < st; k++) v += d[j++]; x[i] += v / st / C; } } return detectBeat(x, buf.sampleRate / st); }
let hot = null; // 只保留一首解碼後的歌，省記憶體
async function bufOf(t) {
  audio.unlock(); if (!audio.ac) throw 0;
  if (t.lv !== undefined) { const L = LEVELS[t.lv]; if (!L.track) return null; await audio.prep(L); if (!audio.bufs[t.id]) throw 0; return audio.bufs[t.id]; }
  if (hot && hot.id === t.id) return hot.buf; const ab = mem[t.id] || await tx('data', 'readonly', s => s.get(t.id)); if (!ab) throw 0;
  const buf = await decode(ab.slice(0)); hot = { id:t.id, buf }; return buf;
}
let K = null; // 正在設定天空圖片的歌
function openSky(id, name) { K = { id, name }; $('kT').textContent = name; $('kM').textContent = ''; $('sky').hidden = false; drawSky(); }
function drawSky() { const t = skyT[K.id], has = skyHas.has(K.id); $('kP').hidden = $('kYw').hidden = !t; if (t) { $('kY').value = skyY(K.id); crop(); } $('kD').hidden = !has; $('kL').textContent = has ? '換一張圖片' : '選圖片';
  if (has && !t) { const id = K.id; tx('data', 'readonly', s => s.get('sky:' + id)).then(ab => ab && skyTex(id, ab)).then(() => { if (K.id === id && skyT[id]) drawSky(); }).catch(() => {}); } }
const crop = () => { const c = $('kC'); c.width = 640; c.height = Math.round(Math.min(560, 640 * innerHeight * HOR / innerWidth)); drawCrop(c.getContext('2d'), skyT[K.id], c.width, c.height, skyY(K.id)); };
$('kY').oninput = () => { (save.d.skyY = save.d.skyY || {})[K.id] = +$('kY').value; crop(); }; $('kY').onchange = () => { save.put(); if (skyId === K.id) fitSky(); };
$('bSky').onclick = () => openSky(LEVELS[sel].id, LEVELS[sel].song); $('sSky').onclick = () => openSky(S1.id, S1.name);
$('kX').onclick = () => { $('sky').hidden = true; }; $('kD').onclick = () => { delSky(K.id); $('kM').textContent = '已換回原本的天空'; drawSky(); };
$('kF').onchange = async e => { const f = e.target.files[0], id = K.id; e.target.value = ''; if (!f) return; $('kM').textContent = '處理中…'; try { const ok = await setSky(id, f); $('kM').textContent = ok ? '好了，玩這首歌就會看到' : '已套用，但這個瀏覽器不能存檔，關掉就會消失'; } catch (x) { $('kM').textContent = '這張圖打不開，請換 JPG 或 PNG'; } if (K.id === id) drawSky(); };
function libInit() { tx('data', 'readonly', s => s.getAllKeys()).then(r => { (r || []).forEach(k => { if (String(k).startsWith('sky:')) skyHas.add(k.slice(4)); }); if (skyHas.has(skyId)) useSky(skyId); }).catch(() => {}); tx('meta', 'readonly', s => s.getAll()).then(r => { mine = (r || []).sort((a, b) => a.at - b.at); drawLib(); }).catch(() => {}); audio.lag = (save.d.lag || 0) / 1000; lagTxt(); }
const row = t => `<li class="${P.t === t ? 'now' : ''}"><button class="hit" data-p="${esc(t.id)}" aria-label="試聽 ${esc(t.name)}">${coverOf(t)}<span><b>${esc(t.name)}</b><small>${esc(t.by)}・${Math.round(t.bpm)} BPM・${mmss(t.dur)}</small></span></button><button class="play" data-g="${esc(t.id)}">玩</button></li>`;
function drawLib() { if (!$('rec').innerHTML) $('rec').innerHTML = REC.map(t => `<li><a class="hit" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(t.name + ' ' + t.by)}">${coverOf(t)}<span><b>${esc(t.name)}</b><small>${esc(t.by)}・${t.bpm} BPM</small></span><i>去聽</i></a></li>`).join(''); $('pub').innerHTML = TRK.map(row).join(''); $('own').innerHTML = mine.map(row).join(''); $('ownE').hidden = mine.length > 0; drawNow(); }
function drawNow() { const t = P.t; $('now').hidden = !t; if (!t) return; $('nCov').innerHTML = coverOf(t); $('nT').textContent = t.name; $('nP').innerHTML = P.on ? '<svg viewBox="0 0 24 24"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>'; $('nP').setAttribute('aria-label', P.on ? '暫停' : '播放'); $('nD').textContent = mmss(t.dur); $('seek').max = Math.floor(t.dur); }
function openLib() { $('lib').hidden = false; $('menu').hidden = true; msg(''); drawLib(); }
function closeLib() { stopPlayer(); $('lib').hidden = true; $('menu').hidden = false; }
const msg = s => { $('lMsg').textContent = s; $('lMsg').hidden = !s; };
function stopPlayer() { P.tok++; if (P.on) { P.on = false; audio.stop(); } P.t = null; P.pos = 0; }
async function playT(t, pos) {
  const k = ++P.tok; if (P.on) audio.stop(); P.t = t; P.pos = pos || 0; P.on = false; drawLib();
  let buf; try { buf = await bufOf(t); } catch (e) { if (k === P.tok) msg('這首歌播不出來，請重新加入。'); return; } if (k !== P.tok) return; msg('');
  if (buf) audio.start({ def:{ id:'p', bpm:60, seed:1, buf, track:{ lead:0, len:buf.duration } }, total:1e9 }, Math.min(P.pos, buf.duration - .1)); else audio.start(getLv(t.lv), P.pos * t.bpm / 60);
  P.k = buf ? 1 : t.bpm / 60; P.on = true; drawLib();
}
function toggle() { if (!P.t) return; if (P.on) { P.on = false; P.tok++; audio.stop(); drawNow(); } else playT(P.t, P.pos >= P.t.dur - .5 ? 0 : P.pos); }
function skip(d) { const a = all(), i = a.indexOf(P.t); if (i >= 0) playT(a[(i + d + a.length) % a.length], 0); }
let seeking = false;
function playerTick() { if (!P.on || state !== 'menu') return; audio.pump(); const b = audio.beat(); if (b === null) return; P.pos = Math.max(0, b / P.k); if (!seeking) $('seek').value = P.pos; $('nC').textContent = mmss(P.pos); if (P.pos >= P.t.dur) { P.on = false; skip(1); } }
async function addFiles(fs) {
  audio.unlock(); let last = null, bad = [];
  if (!audio.ac) return msg('這個瀏覽器不能處理聲音。');
  for (const f of fs) { msg('正在抓節拍：' + f.name); await wait();
    try { const ab = await f.arrayBuffer(), buf = await decode(ab.slice(0)); if (buf.duration < 20) { bad.push(f.name + '（不到 20 秒）'); continue; } await wait(); const det = analyse(buf), h = det.bars.length % 6, id = 'u' + Date.now().toString(36) + mine.length;
      const t = { id, at:Date.now(), name:f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').slice(0, 60), by:'只在這台裝置', c:LEVELS[h].c, art:(h + mine.length) % 6, bpm:det.bpm, dur:buf.duration, det, shaky:det.drift > .06 || det.conf < .1 };
      hot = { id, buf }; mine.push(t); last = t; try { if (!await db) throw 0; await tx('data', 'readwrite', s => s.put(ab, id)); await tx('meta', 'readwrite', s => s.put(t)); } catch (e) { mem[id] = ab; }
    } catch (e) { bad.push(f.name); } }
  drawLib(); msg(bad.length ? '讀不到：' + bad.join('、') + '。請換成 MP3、M4A 或 WAV。' : ''); if (last && fs.length === 1) openSong(last);
}
async function openSong(t) {
  if (t.lv !== undefined && !LEVELS[t.lv].track) { sel = t.lv; save.d.sel = sel; save.put(); cards(); begin(0); return; }
  S1 = t; dif = t.lv !== undefined ? t.lv : dif; if (P.on) { P.on = false; audio.stop(); P.tok++; drawNow(); }
  $('sCov').innerHTML = coverOf(t); $('sT').textContent = t.name; $('song').hidden = false; $('sDel').hidden = $('sHalf').hidden = t.lv !== undefined; $('sDel').textContent = '刪除這首'; $('sGo').textContent = '開始'; drawSong();
}
function drawSong() { const t = S1; $('sI').textContent = Math.round(t.bpm) + ' BPM・' + mmss(t.dur) + (t.shaky ? '\n這首歌的速度不太固定，可能有些地方對不準。' : '');
  $('sDif').innerHTML = LEVELS.map((L, i) => { const b = save.d.best[t.id + '|' + i + '|' + (t.dur > 70 ? len : 0)] || 0; return `<button data-d="${i}" aria-pressed="${i === dif}" style="--c:${L.c[2]}">${L.name}<small>${b ? b + '%' : '未玩'}</small></button>`; }).join('');
  $('sLen').hidden = t.dur <= 70; $('sLen').innerHTML = [[60,'精華 1 分鐘'],[90,'精華 1 分半'],[0,'整首']].map(([v, n]) => `<button data-l="${v}" aria-pressed="${v === len}">${n}</button>`).join(''); }
async function goSong() {
  const t = S1; $('sGo').textContent = '準備中…'; await wait();
  try { const buf = await bufOf(t); if (!t.det) { t.det = analyse(buf); } if (S1 !== t || $('song').hidden) return;
    custom = Core.songLevel(t.det, dif, t.dur > 70 ? len : 0, { key:t.id, name:t.name, dur:buf.duration }); custom.buf = buf; custom.sid = t.id; delete lvCache[6]; sel = 6; begin(0);
  } catch (e) { $('song').hidden = true; msg('這首歌打不開，請重新加入。'); }
}
const lagTxt = () => { const v = save.d.lag || 0; $('lagV').textContent = (v > 0 ? '+' : '') + v + ' 毫秒'; };
const lagBy = d => { save.d.lag = Math.max(-300, Math.min(400, (save.d.lag || 0) + d)); save.put(); audio.lag = save.d.lag / 1000; lagTxt(); };
$('lagA').onclick = () => lagBy(-20); $('lagB').onclick = () => lagBy(20);
$('bLib').onclick = () => { audio.unlock(); openLib(); }; $('lX').onclick = closeLib; $('nP').onclick = toggle; $('nN').onclick = () => skip(1); $('nB').onclick = () => P.pos > 4 ? playT(P.t, 0) : skip(-1);
$('lib').addEventListener('click', e => { const g = e.target.closest('[data-g]'), p = e.target.closest('[data-p]'), f = id => all().find(t => t.id === id); if (g) openSong(f(g.dataset.g)); else if (p) { const t = f(p.dataset.p); if (P.t === t) toggle(); else playT(t, 0); } });
$('seek').oninput = () => { seeking = true; $('nC').textContent = mmss(+$('seek').value); }; $('seek').onchange = () => { seeking = false; const v = +$('seek').value; if (P.on) playT(P.t, v); else P.pos = v; };
$('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); };
$('sDif').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { dif = +b.dataset.d; drawSong(); } }; $('sLen').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { len = +b.dataset.l; drawSong(); } };
$('sGo').onclick = goSong; $('sX').onclick = () => { $('song').hidden = true; };
$('sHalf').onclick = () => { const t = S1, d = 30 / t.det.bpm, back = t.det.lead >= d; t.det.lead += back ? -d : d; if (back) t.det.half.unshift(0); else t.det.half.shift(); tx('meta', 'readwrite', s => s.put(t)).catch(() => {}); $('sHalf').textContent = '拍點已移半拍'; setTimeout(() => { $('sHalf').textContent = '拍點移半拍'; }, 1200); };
$('sDel').onclick = () => { const t = S1; if ($('sDel').textContent !== '確定刪除？') { $('sDel').textContent = '確定刪除？'; return; } if (P.t === t) stopPlayer(); mine = mine.filter(x => x !== t); delete mem[t.id]; delSky(t.id); if (hot && hot.id === t.id) hot = null; tx('meta', 'readwrite', s => s.delete(t.id)).catch(() => {}); tx('data', 'readwrite', s => s.delete(t.id)).catch(() => {}); $('song').hidden = true; drawLib(); };

/* ---------- 操作 ---------- */
const keys = { l:false, r:false }; let pid = null, px = 0;
const cv = $('cv');
cv.addEventListener('pointerdown', e => { if (state !== 'play') return; pid = e.pointerId; px = e.clientX; try { cv.setPointerCapture(pid); } catch (x) {} if (sim.mode !== 'ball') sim.press(); });
cv.addEventListener('pointermove', e => { if (state !== 'play' || sim.mode !== 'ball') { px = e.clientX; return; }
  const span = Math.min(innerWidth, innerHeight * .8);
  if (e.pointerType === 'mouse') sim.tx = (e.clientX / innerWidth - .5) * innerWidth / span * 9.5;
  else if (e.pointerId === pid) { sim.tx += (e.clientX - px) / span * 10.5; px = e.clientX; }
  sim.tx = Math.max(-4.6, Math.min(4.6, sim.tx)); });
const up = e => { if (e.pointerId === pid || e.pointerType === 'mouse') { pid = null; sim && sim.release(); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { const k = e.code;
  if (k === 'Escape' || k === 'KeyP') { state === 'pause' ? resume() : pause(); return; }
  if (['Space','ArrowUp','KeyW'].includes(k)) { if (state === 'play') { e.preventDefault(); if (!e.repeat && sim.mode !== 'ball') sim.press(); } else if (state === 'over' && k === 'Space' && !e.repeat) { e.preventDefault(); again(); } }
  if (k === 'ArrowLeft' || k === 'KeyA') keys.l = true; if (k === 'ArrowRight' || k === 'KeyD') keys.r = true; });
addEventListener('keyup', e => { const k = e.code; if (['Space','ArrowUp','KeyW'].includes(k)) sim.release(); if (k === 'ArrowLeft' || k === 'KeyA') keys.l = false; if (k === 'ArrowRight' || k === 'KeyD') keys.r = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'count') state = 'play'; pause(); } });

/* ---------- 每一幀 ---------- */
function events() {
  const live = state === 'play'; for (const e of sim.ev.splice(0)) { const x = sim.x, y = sim.y, z = -sim.beat * U;
    if (e.k === 'land') { e.t.hit = 1; stretch = 1; ripple(e.t.x, 0, -e.t.b * U, e.perfect ? '#fff' : C[2], e.t.w * .9); burst(x, .1, z, e.perfect ? 12 : 5, 5, [C[3], '#fff', C[2]]);
      if (e.t.gem && e.t.view && e.t.view.o.gem) { e.t.view.o.gem.visible = false; if (live) audio.fx('gem'); } if (live) { if (e.perfect) audio.fx('perfect'); const c = $('combo'); c.textContent = sim.combo > 1 ? '完美 ×' + sim.combo : e.perfect ? '完美' : ''; c.classList.remove('pop'); if (e.perfect) { void c.offsetWidth; c.classList.add('pop'); } } }
    else if (e.k === 'pad' || e.k === 'orb') { ripple(0, y, z, '#ffe23d', 2.4); burst(0, y, z, 14, 6, ['#ffe23d','#fff']); if (live) audio.fx(e.k); }
    else if (e.k === 'jump') burst(0, y, z + .4, 4, 3, [C[3]]);
    else if (e.k === 'touch') burst(0, y, z, 4, 2.5, [C[2]]);
    else if (e.k === 'portal') { ripple(0, .1, z, '#fff', 5); burst(x, y + .5, z, 26, 8, [C[2], C[3], '#fff']); if (!calm) flash(.35); if (live) { audio.fx('portal'); tip(TIPS[e.mode]); $('combo').textContent = ''; topSec = sim.si; } }
    else if (e.k === 'stage') { ripple(0, .1, z, '#fff', 4); burst(x, .3, z, 20, 7, [C[2], C[3], '#fff']); if (live) { tip('第 ' + (sim.si + 1) + ' 段', 1); topSec = sim.si; } }
    else if (e.k === 'die') { deadT = 0; if (e.why !== 'fall') { hero.visible = false; burst(x, y + .5, z, 60, 11, [C[2], C[3], '#fff']); if (!calm) { shake = 1; flash(.5); } } if (live) { audio.stop(); audio.fx('die'); state = 'dying'; } }
    else if (e.k === 'win') { burst(x, y + 1, z, 100, 13, [C[2], C[3], '#fff', '#ffe23d']); if (live) { audio.fx('win'); deadT = 0; state = 'winning'; } }
  }
}
let fl = 0; const flash = v => { fl = v; };
let vw = 0, vh = 0, last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; tick(dt, now / 1000); if ($('lib').hidden) rend.render(scene, cam); }
function tick(dt, now) {
  playerTick();
  const w = innerWidth, h = innerHeight; if (w !== vw || h !== vh) { vw = w; vh = h; rend.setSize(w, h, false); cam.aspect = w / h; fitSky(); }
  const bps = sim.lv.def.bpm / 60, run = state === 'play' || ((state === 'menu' || state === 'load') && !sim.dead && !sim.won);
  if (run) {
    time += dt * bps; if (state === 'play') { audio.pump(); const ab = audio.beat(); if (ab !== null) { const df = ab - time; time += Math.abs(df) > .5 ? df : df * .12; } }
    if (sim.mode === 'ball' && !sim.bot) { const k = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); if (k) sim.tx = Math.max(-4.6, Math.min(4.6, sim.tx + k * dt * (9 + bps * 3))); sim.x += (sim.tx - sim.x) * (1 - Math.exp(-28 * dt)); }
    sim.advance(time); events();
  } else if (state === 'menu' || state === 'load') load(sel, 0, true);
  if (state === 'dying') { deadT += dt; if (sim.why === 'fall') { sim.y -= dt * (6 + deadT * 40); time += dt * bps * .4; } if (deadT > .75) { if (prac) begin(topSec); else finish(false); } }
  if (state === 'winning') { deadT += dt; time += dt * bps * Math.max(0, 1 - deadT); if (deadT > 1.3) finish(true); }
  const vb = state === 'winning' || state === 'dying' ? time : Math.max(sim.beat, Math.min(time, sim.beat + .02)), z = -vb * U, mode = sim.mode, bp = vb - Math.floor(vb), pulse = Math.pow(1 - bp, 3);
  // 主角
  const off = mode === 'ball' ? .62 : .5; hero.position.set(sim.x, sim.y + off, z); ball.visible = mode === 'ball'; cubeM.visible = mode === 'cube'; shipM.visible = mode === 'ship';
  if (mode === 'cube') { if (!sim.ground) rot -= dt * bps * Math.PI; else { const q = Math.PI / 2, t = Math.round(rot / q) * q; rot += (t - rot) * (1 - Math.exp(-30 * dt)); } spin.rotation.set(rot, 0, 0); }
  else if (mode === 'ship') { spin.rotation.set(Math.max(-.6, Math.min(.6, sim.vy * .11)), 0, 0); if (run && Math.random() < .6) burst(0, sim.y + .3, z + 1.3, 1, 2, [C[3], '#ffe23d']); }
  else spin.rotation.set(0, 0, 0);
  stretch = Math.max(0, stretch - dt * 7); ball.scale.set(1 + stretch * .25, 1 - stretch * .3, 1 + stretch * .25); halo.scale.setScalar(3.6 + pulse * 1.4);
  let gy = 0; if (mode === 'cube') gy = sim.support(sim.beat, sim.y); shadow.visible = hero.visible && sim.y > -.2; shadow.position.set(sim.x, gy + .04, z); shadow.scale.setScalar(2.4 - Math.min(1.4, (sim.y - gy) * .3));
  hist.unshift([sim.x, hero.position.y, z]); if (hist.length > TR) hist.pop();
  for (let i = 0; i < TR; i++) { const p = hist[i], s = p && hero.visible ? (1 - i / TR) * 1.0 : 0; M.compose(p ? V.set(p[0], p[1], p[2]) : V.set(0,0,0), Q.identity(), V2.setScalar(s)); trail.setMatrixAt(i, M); } trail.instanceMatrix.needsUpdate = true;
  // 關卡
  const view = sim.lv.def.view + (mode === 'ball' ? 0 : 1.5);
  for (const it of W.items) { const v = it.a < vb + view && it.e > vb - (mode === 'ball' ? 1.6 : 2.6); if (v !== it.o.visible) it.o.visible = v; if (!v) continue;
    const r = Math.max(0, (it.a - vb - view + 1.6) / 1.6);
    if (it.tile) { const t = it.tile; if (t.hit) t.hit = Math.max(.001, t.hit - dt * 4); it.o.position.set(tileX(t, vb), -r * r * 5 - (t.hit > .01 ? Math.sin(t.hit * Math.PI) * .35 : 0) - Math.max(0, vb - t.b - .5) * 4, it.o.position.z); if (it.o.gem) it.o.gem.rotation.y = now * 3; }
    else if (it.rise) it.o.position.y = -r * r * 5; if (it.spin) it.spin.rotation.z = now * 1.5; }
  // 背景高塔
  const base = Math.floor(vb * U / 6); for (let i = 0; i < NT; i++) for (let s = 0; s < 2; s++) { const k = base - 6 + i, r = Math.abs(Math.sin(k * 12.9898 + s * 78.2) * 43758.5) % 1, hh = (3 + r * 9) * (1 + pulse * .25 * (((k + s) % 3) ? .4 : 1)) * (s ? 1 - camMix : 1); M.compose(V.set((s ? 1 : -1) * (11 + r * 9), hh / 2 - 9, -k * 6), Q.identity(), V2.set(2.4, Math.max(.001, hh), 2.4)); towers.setMatrixAt(i * 2 + s, M); } towers.instanceMatrix.needsUpdate = true;
  // 粒子
  for (let i = 0; i < NP; i++) { const o = parts[i]; if (o.l > 0) { o.l -= dt; o.v.y -= 16 * dt; o.p.addScaledVector(o.v, dt); } const s = o.l > 0 ? o.s * o.l / o.m : 0; M.compose(o.p, Q.setFromEuler(E3.set(o.l * 6, o.l * 5, 0)), V2.setScalar(s)); pm.setMatrixAt(i, M); } pm.instanceMatrix.needsUpdate = true;
  for (const r of rings) if (r.l > 0) { r.l -= dt * 2.4; r.visible = r.l > 0; r.scale.setScalar(r.sz * (.5 + (1 - r.l) * 1.1)); r.material.opacity = Math.max(0, r.l); }
  // 鏡頭：跳跳球在後方，衝刺段轉到側面
  const goal = mode === 'ball' ? 0 : 1; camMix = fresh ? goal : camMix + (goal - camMix) * (1 - Math.exp(-3.2 * dt)); fresh = false;
  const por = Math.max(0, Math.min(1, (1.3 - cam.aspect) / .8)), m = camMix, L = (a, b) => a + (b - a) * m, fy = mode === 'ship' ? 3.6 : 2 + Math.max(0, sim.y - 1.5) * .4;
  cam.fov = 58 + por * 10 + (calm ? 0 : pulse * .7);
  V.set(L(sim.x * .45, 12.5 - por * 2.5), L(5.8 + por * 1.6, 4.6 + por * 3.4), L(7.2 + por * 2, -4 + por * 16)); V2.set(L(sim.x * .3, 0), L(.2, fy + por * .4), L(-8, -5.2));
  const ky = 1 - Math.exp(-12 * dt); if (state !== 'dying' || sim.why !== 'fall' || deadT < .1) { camP.lerp(V, ky); camL.lerp(V2, ky); } if (camP.lengthSq() < 1) { camP.copy(V); camL.copy(V2); }
  shake = Math.max(0, shake - dt * 2.5); const sh = shake * shake * .7; cam.position.set(camP.x + (Math.random() - .5) * sh, camP.y + (Math.random() - .5) * sh, camP.z + z); cam.lookAt(camL.x, camL.y, camL.z + z); cam.updateProjectionMatrix();
  stars.position.copy(cam.position); sun.scale.setScalar(62 + pulse * 5); sun.position.y = L(24, 20); 
  // 介面
  fl = Math.max(0, fl - dt * 2.2); $('flash').style.opacity = fl; if (tipT > 0) { tipT -= dt; if (tipT <= 0) $('tip').classList.remove('on'); }
  if (state !== 'menu' && state !== 'load') { const p = sim.won ? 1 : Math.min(1, sim.beat / sim.lv.total); $('pfill').style.transform = `scaleX(${p})`; const a = Math.floor(p * 100) + '%', b = String(sim.score); if ($('pct').textContent !== a) $('pct').textContent = a; if ($('score').textContent !== b) $('score').textContent = b; }
}
window.__g = { P, mine:() => mine, cur, sky:() => [skyId, !!skyNow, [...skyHas]], seek(i, beat, st) { sel = i; load(i, 0, true); sim.advance(beat); time = sim.beat; sim.ev.length = 0; if (st) { $('menu').hidden = true; $('hud').hidden = false; state = 'play'; } }, get s() { return { state, mode:sim.mode, beat:sim.beat, dead:sim.dead, why:sim.why, x:sim.x }; }, sim:() => sim };
libInit(); snd(); cards(); load(sel, 0, true); audio.prep(cur()); requestAnimationFrame(frame);
}
