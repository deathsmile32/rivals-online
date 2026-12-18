'use strict';
// ===================== 世界：雪山、彈射艙、瑞士檢查站、機場 =====================
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
let LOW = false;
try { LOW = localStorage.getItem('lc_low') === '1'; } catch (e) { }

// ---- 地形 ----
const pathX = z => 10 * Math.sin(z * 0.025);
// 山谷的半寬：起點和檢查站比較寬
const halfW = z => 7 + 17 * Math.exp(-(((z + 178) / 22) ** 2)) + 5 * Math.exp(-(((z - 4) / 10) ** 2));
const AIR_Z = -1000; // 機場在很遠的地方
function H(x, z) {
  if (x > 11000) return H5(x, z);
  if (x > 8000) return H4(x, z);
  if (x > 5000) return 0;
  if (x > 2000) return H2(x, z);
  if (z < -800) return 0;
  const d = Math.abs(x - pathX(z)), w = halfW(z);
  const e = Math.max(0, d - w);
  let h = Math.pow(e, 1.3) * 0.45;
  const n = Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11) * 0.9 + Math.sin(x * 0.051 + z * 0.07) * 1.6;
  h += n * Math.min(1, e / 6);
  h += Math.sin(x * 0.4) * Math.sin(z * 0.37) * 0.12;
  return h;
}

// ---- 材質工具 ----
function solidMat(c, opts) { return new THREE.MeshLambertMaterial(Object.assign({ color: c }, opts || {})); }
function noiseTex(base, v, size, extra) {
  const r = mulberry32(base[0] * 7 + base[1] * 3 + base[2] + (size || 16));
  return pixTex(size || 16, size || 16, (x, y) => { let c = mulC(base, 1 - v / 2 + r() * v); if (extra) c = extra(x, y, c, r) || c; return c; });
}
const TEX = {};
function T(name) {
  if (TEX[name]) return TEX[name];
  let t;
  switch (name) {
    case 'metal': t = noiseTex([120, 124, 128], 0.18, 16, (x, y, c, r) => (x % 8 === 0 && y % 8 === 0 ? [80, 80, 84] : r() < 0.07 ? [150, 80, 40] : r() < 0.05 ? [120, 64, 34] : null)); break;
    case 'concrete': t = noiseTex([150, 150, 146], 0.16, 16, (x, y) => (y % 8 === 0 ? [120, 120, 116] : null)); break;
    case 'olive': t = noiseTex([86, 98, 64], 0.14); break;
    case 'canvas': t = noiseTex([110, 118, 84], 0.18, 16, (x, y) => (x % 5 === 0 ? [90, 98, 68] : null)); break;
    case 'sand': t = noiseTex([176, 156, 110], 0.18, 16, (x, y) => (y % 4 === 0 ? [140, 122, 84] : null)); break;
    case 'wood': t = noiseTex([120, 80, 46], 0.2, 16, (x, y) => (y % 4 === 0 ? [92, 60, 34] : null)); break;
    case 'roof': t = noiseTex([150, 60, 50], 0.18, 16, (x, y) => (y % 4 === 0 ? [110, 44, 36] : null)); break;
    case 'snow': t = noiseTex([236, 242, 250], 0.06); break;
    case 'asphalt': t = noiseTex([60, 62, 66], 0.2); break;
    case 'plane': t = noiseTex([92, 100, 96], 0.12, 16, (x, y) => (y % 8 === 0 ? [70, 76, 74] : null)); break;
    case 'crate': t = noiseTex([80, 92, 58], 0.14, 16, (x, y) => (y >= 6 && y <= 8 ? [210, 180, 40] : x === 0 || x === 15 || y === 0 || y === 15 ? [56, 64, 40] : null)); break;
    case 'usflag': t = pixTex(10, 6, (x, y) => (x < 4 && y < 3 ? ((x + y) % 2 ? [240, 240, 240] : [40, 60, 130]) : y % 2 ? [240, 240, 240] : [190, 30, 40])); break;
    case 'ruflag': t = pixTex(6, 6, (x, y) => (y < 2 ? [240, 240, 240] : y < 4 ? [40, 70, 170] : [200, 40, 40])); break;
    case 'swiss': t = pixTex(10, 10, (x, y) => ((x >= 4 && x <= 5 && y >= 2 && y <= 7) || (y >= 4 && y <= 5 && x >= 2 && x <= 7) ? [255, 255, 255] : [210, 30, 40])); break;
    case 'window': t = pixTex(8, 8, (x, y) => (x === 0 || y === 0 || x === 7 || y === 7 || x === 4 ? [90, 60, 36] : [250, 210, 120])); break;
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (TEX[name] = t);
}
const matCache = {};
function M(name, rep) {
  const k = name + (rep || '');
  if (matCache[k]) return matCache[k];
  let t = T(name);
  if (rep) { t = t.clone(); t.needsUpdate = true; t.repeat.set(rep[0], rep[1]); }
  return (matCache[k] = new THREE.MeshLambertMaterial({ map: t }));
}
function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x || 0, y || 0, z || 0);
  if (parent) parent.add(m);
  return m;
}
function textTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter;
  return t;
}

// ---- 店面招牌和廣告看板（貼在面向馬路的牆上）----
// fx：牆面的 x；side：建築在馬路的哪一邊（+1 右邊、-1 左邊）
const signCache = {};
function signTex(text, bg, fg, w, h) {
  const k = text + bg + fg + w + h; if (signCache[k]) return signCache[k];
  return (signCache[k] = textTex(w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = fg; let fs = h * 0.56; c.font = `bold ${fs}px "Arial Black", Arial, sans-serif`;
    while (c.measureText(text).width > w - 40 && fs > 10) { fs -= 2; c.font = `bold ${fs}px "Arial Black", Arial, sans-serif`; }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 2);
  }));
}
const SIGN_COL = [['#b02a2a', '#fff4d8'], ['#1e4a8a', '#ffffff'], ['#1e6a3a', '#f4f0c0'], ['#2a2a2a', '#ffcc40'], ['#e8d8a8', '#5a2a1a'], ['#6a2a6a', '#ffe0ff']];
function shopFront(scene, fx, z, side, text, ci) {
  const g = new THREE.Group(); g.position.set(fx - side * 0.07, 0, z); g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(g);
  const [bg, fg] = SIGN_COL[ci % SIGN_COL.length];
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.0), new THREE.MeshBasicMaterial({ map: signTex(text, bg, fg, 512, 112) }));
  sign.position.y = 3.5; g.add(sign);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.3), new THREE.MeshBasicMaterial({ map: shopWinTex(ci) }));
  win.position.y = 1.4; g.add(win);
  const aw = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 1.1), new THREE.MeshLambertMaterial({ color: bg })); aw.position.set(0, 2.85, 0.55); aw.rotation.x = 0.25; aw.userData.noHit = true; g.add(aw);
  return g;
}
const winTexCache = {};
function shopWinTex(ci) {
  if (winTexCache[ci % 4]) return winTexCache[ci % 4];
  return (winTexCache[ci % 4] = pixTex(16, 9, (x, y) => {
    if (x === 0 || x === 15 || y === 0 || x === 8) return [40, 40, 44];
    if (hash3(x, y, ci) < 0.15) return [30, 30, 34]; // 破掉的地方
    return mulC(ci % 2 ? [230, 200, 140] : [170, 190, 200], 0.75 + hash3(x >> 2, y >> 2, ci + 3) * 0.3);
  }));
}
function billboard(scene, x, y, z, side, text, ci) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(g);
  const [bg, fg] = SIGN_COL[ci % SIGN_COL.length];
  const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), new THREE.MeshBasicMaterial({ map: signTex(text, bg, fg, 720, 320), side: THREE.DoubleSide })); b.position.y = 2.6; g.add(b);
  for (const sx of [-3, 3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 0.25), solidMat(0x333333)); p.position.set(sx, 0.6, -0.2); p.userData.noHit = true; g.add(p); }
  return g;
}
// ---- 碰撞方塊（XZ 平面上的長方形）----
const COLLIDERS = [];
function addCollider(x, z, w, d, y0, y1, tag) { const c = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y0 == null ? -99 : y0, y1: y1 == null ? 99 : y1, tag, on: true }; COLLIDERS.push(c); return c; }
function collide(pos, r) {
  for (const c of COLLIDERS) {
    if (!c.on || pos.y > c.y1 || pos.y + 1.7 < c.y0) continue;
    const nx = clamp(pos.x, c.x0, c.x1), nz = clamp(pos.z, c.z0, c.z1);
    const dx = pos.x - nx, dz = pos.z - nz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); pos.x = nx + dx / d * r; pos.z = nz + dz / d * r; }
    else { // 在方塊裡面：往最近的邊推出去
      const o = [pos.x - c.x0, c.x1 - pos.x, pos.z - c.z0, c.z1 - pos.z], m = Math.min(...o);
      if (m === o[0]) pos.x = c.x0 - r; else if (m === o[1]) pos.x = c.x1 + r; else if (m === o[2]) pos.z = c.z0 - r; else pos.z = c.z1 + r;
    }
  }
}

// ===================== 建造整個世界 =====================
const W = {}; // 世界裡會用到的東西
function buildWorld(scene) {
  scene.background = new THREE.Color(0xc8d4e0);
  scene.fog = new THREE.Fog(0xc8d4e0, 25, LOW ? 120 : 170);
  const hemi = new THREE.HemisphereLight(0xe8f0ff, 0x8090a0, 0.75); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 0.55); sun.position.set(40, 80, 30); scene.add(sun);
  W.hemi = hemi; W.sun = sun;
  // 第一章的東西都放在一個群組裡，玩第二章時整個藏起來（比較不卡）
  const real = scene; scene = new THREE.Group(); real.add(scene); W.root1 = scene;

  // 地形
  const sx = LOW ? 70 : 130, sz = LOW ? 130 : 245;
  const geo = new THREE.PlaneGeometry(260, 490, sx, sz);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -225);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = H(x, z);
    pos.setY(i, y);
    const slope = Math.hypot(H(x + 1, z) - y, H(x, z + 1) - y);
    const d = Math.abs(x - pathX(z));
    let c = [0.93, 0.95, 1.0];
    const v = hash3(Math.round(x * 3), Math.round(z * 3), 1) * 0.04;
    if (slope > 1.25) c = [0.42 + v, 0.43 + v, 0.47 + v];
    else if (slope > 0.95) c = [0.7, 0.72, 0.77];
    else if (d < 2.6 && z > -800) c = [0.84, 0.87, 0.92];
    cols[i * 3] = c[0] - v; cols[i * 3 + 1] = c[1] - v; cols[i * 3 + 2] = c[2] - v * 0.5;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  W.terrain = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0 }));
  scene.add(W.terrain);

  // 遠方的大雪山
  const mtMat = new THREE.MeshPhongMaterial({ color: 0xeef2f8, flatShading: true, shininess: 0 });
  const rockMat = new THREE.MeshPhongMaterial({ color: 0x6a707c, flatShading: true, shininess: 0 });
  const rr = mulberry32(42);
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1, z = 30 - i * 19 + rr() * 10, x = pathX(z) + side * (95 + rr() * 60);
    const h = 55 + rr() * 70, r = 30 + rr() * 30;
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6 + (i % 3), 1), rockMat); rock.position.y = h / 2 - 4; g.add(rock);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, h * 0.62, 6 + (i % 3), 1), mtMat); cap.position.y = h - h * 0.31 - 4 + 0.6; g.add(cap);
    g.position.set(x, H(x, z), z); g.rotation.y = rr() * 3; scene.add(g);
  }

  // 松樹（InstancedMesh，舊電腦也跑得動）
  const nT = LOW ? 70 : 170;
  const trunkM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 1.8, 0.45), M('wood'), nT);
  const leafGeo = [new THREE.BoxGeometry(2.8, 1.1, 2.8), new THREE.BoxGeometry(2.0, 1.1, 2.0), new THREE.BoxGeometry(1.1, 1.1, 1.1)];
  const snowGeo = [new THREE.BoxGeometry(2.6, 0.25, 2.6), new THREE.BoxGeometry(1.8, 0.25, 1.8), new THREE.BoxGeometry(0.9, 0.25, 0.9)];
  const leafMat = solidMat(0x2d4a34), snowMat = solidMat(0xf4f8ff);
  const leaves = leafGeo.map(g => new THREE.InstancedMesh(g, leafMat, nT)), snows = snowGeo.map(g => new THREE.InstancedMesh(g, snowMat, nT));
  const mx = new THREE.Matrix4(), tr = mulberry32(7);
  let n = 0;
  for (let tries = 0; n < nT && tries < 3000; tries++) {
    const z = 15 - tr() * 470, side = tr() < 0.5 ? -1 : 1, w = halfW(z);
    const x = pathX(z) + side * (w + 2 + tr() * 34);
    if (z < -196 && z > -214) continue; // 城牆附近不要有樹
    const y = H(x, z), s = 0.8 + tr() * 0.6;
    mx.makeScale(s, s, s).setPosition(x, y + 0.9 * s, z); trunkM.setMatrixAt(n, mx);
    for (let k = 0; k < 3; k++) {
      mx.makeScale(s, s, s).setPosition(x, y + (1.9 + k * 1.05) * s, z); leaves[k].setMatrixAt(n, mx);
      mx.makeScale(s, s, s).setPosition(x, y + (2.5 + k * 1.05) * s, z); snows[k].setMatrixAt(n, mx);
    }
    n++;
  }
  for (const m of [trunkM, ...leaves, ...snows]) { m.count = n; scene.add(m); }

  buildPod(scene);
  buildCheckpoint(scene);
  buildSwissSide(scene);
  buildAirport(scene);
}

// ---- 彈射艙 ----
function buildPod(scene) {
  const z = 8, x = pathX(z), y = H(x, z);
  const g = new THREE.Group(); g.position.set(x, y - 0.15, z); g.rotation.z = 0.04; scene.add(g);
  const mt = M('metal');
  box(1.7, 0.12, 1.7, mt, 0, 0.06, 0, g);
  box(1.7, 0.12, 1.7, mt, 0, 2.45, 0, g);
  box(0.12, 2.4, 1.7, mt, -0.82, 1.25, 0, g);
  box(0.12, 2.4, 1.7, mt, 0.82, 1.25, 0, g);
  box(1.7, 2.4, 0.12, mt, 0, 1.25, 0.82, g);
  // 外殼的鼻錐和推進器
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.95, 0.7, 8), mt); cone.position.y = 2.85; g.add(cone);
  box(0.5, 0.4, 0.5, solidMat(0x30302e), 0, 3.3, 0, g);
  // 美國編號（側面）
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.55), new THREE.MeshLambertMaterial({ map: textTex(256, 100, (c, w, h) => {
    c.fillStyle = '#7c8086'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#e8e8e8' : '#9c2a2a'; c.fillRect(150, 10 + i * 13, 96, 13); }
    c.fillStyle = '#28386a'; c.fillRect(150, 10, 44, 40);
    c.fillStyle = '#1a1a1c'; c.font = 'bold 40px monospace'; c.fillText('US-0417', 6, 62);
    c.fillStyle = 'rgba(120,64,30,.55)'; for (let i = 0; i < 60; i++) c.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 8, 2 + Math.random() * 5);
  }) }));
  label.position.set(0.885, 1.6, 0); label.rotation.y = Math.PI / 2; g.add(label);
  // 積雪和冰
  const snow = solidMat(0xf6f9ff);
  box(1.95, 0.3, 1.95, snow, 0, 2.62, 0.05, g);
  box(0.8, 0.5, 2.2, snow, 1.1, 0.2, 0.2, g);
  box(2.4, 0.6, 0.9, snow, 0.1, 0.25, 1.3, g);
  box(0.6, 1.1, 1.4, snow, -1.0, 0.5, 0.4, g);
  const ice = new THREE.MeshLambertMaterial({ color: 0xbfe0f4, transparent: true, opacity: 0.65 });
  box(0.14, 1.2, 1.2, ice, -0.9, 1.2, 0.1, g);
  // 艙門（左邊有鉸鏈，往外打開）
  const hinge = new THREE.Group(); hinge.position.set(-0.78, 1.25, -0.82); g.add(hinge);
  const hatch = box(1.56, 2.3, 0.1, mt, 0.78, 0, 0, hinge);
  box(1.6, 0.25, 0.3, snow, 0.78, 1.2, -0.05, hinge);
  // 艙門內側的螢幕
  const scr = document.createElement('canvas'); scr.width = 512; scr.height = 320;
  const st = new THREE.CanvasTexture(scr);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6), new THREE.MeshBasicMaterial({ map: st }));
  screen.position.set(0.78, 0.15, 0.06); hinge.add(screen);
  W.pod = { g, hinge, screenCv: scr, screenTex: st, x, z, y };
  W.podLight = new THREE.PointLight(0x88ffbb, 0.9, 3.5); W.podLight.position.set(x, y + 1.6, z - 0.4); scene.add(W.podLight);
  // 碰撞：三面牆 + 艙門
  addCollider(x - 0.82, z, 0.12, 1.7); addCollider(x + 0.82, z, 0.12, 1.7); addCollider(x, z + 0.82, 1.7, 0.12);
  W.hatchCol = addCollider(x, z - 0.82, 1.7, 0.12);
}
function drawPodScreen(t) {
  const c = W.pod.screenCv.getContext('2d'), w = 512, h = 320;
  c.fillStyle = '#04120a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#4dff9a'; c.font = 'bold 26px monospace';
  const lines = ['休眠艙 US-0417', '甦醒程序：完成', '日期：2069 / 01 / 14', '休眠時間：6 年 0 月 14 天', '位置：未知（訊號遺失）', '', '> 按 E 打開艙門'];
  lines.forEach((l, i) => { if (i === 6 && Math.floor(t * 2) % 2) return; c.fillText(l, 22, 42 + i * 40); });
  c.fillStyle = 'rgba(77,255,154,.06)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 2);
  W.pod.screenTex.needsUpdate = true;
}

// ---- 人形（方塊人）----
function faceTex(skin, eye, extra) {
  return pixTex(8, 8, (x, y) => {
    let c = skin;
    if (extra) { const e = extra(x, y); if (e) return e; }
    if (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6)) c = (x === 2 || x === 5) && eye ? eye : [245, 245, 245];
    if (y === 5 && x >= 3 && x <= 4) c = mulC(skin, 0.6);
    return mulC(c, 0.95 + hash3(x, y, skin[0]) * 0.1);
  });
}
function buildHuman(opt) {
  const g = new THREE.Group(), parts = [];
  const mk = (w, h, d, mats, x, y, z, par) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); m.position.set(x, y, z); (par || g).add(m); parts.push(m); return m; };
  const skinM = new THREE.MeshLambertMaterial({ map: pixTex(4, 4, (x, y) => mulC(opt.skin, 0.92 + hash3(x, y, 3) * 0.14)) });
  const shirtM = new THREE.MeshLambertMaterial({ map: opt.shirtTex });
  const pantsM = new THREE.MeshLambertMaterial({ map: opt.pantsTex });
  const faceM = new THREE.MeshLambertMaterial({ map: opt.face });
  const hairM = new THREE.MeshLambertMaterial({ map: pixTex(4, 4, (x, y) => mulC(opt.hair, 0.9 + hash3(x, y, 9) * 0.2)) });
  const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-0.125, 0.75, 0); legR.position.set(0.125, 0.75, 0); g.add(legL, legR);
  mk(0.25, 0.75, 0.25, pantsM, 0, -0.375, 0, legL); mk(0.25, 0.75, 0.25, pantsM, 0, -0.375, 0, legR);
  const body = mk(0.5, 0.75, 0.25, shirtM, 0, 1.125, 0);
  const head = mk(0.5, 0.5, 0.5, [hairM, hairM, hairM, skinM, faceM, hairM], 0, 1.75, 0); head.userData.head = true;
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-0.375, 1.45, 0); armR.position.set(0.375, 1.45, 0); g.add(armL, armR);
  const aM = opt.armTex ? new THREE.MeshLambertMaterial({ map: opt.armTex }) : shirtM;
  mk(0.25, 0.75, 0.25, aM, 0, -0.3, 0, armL); mk(0.25, 0.75, 0.25, aM, 0, -0.3, 0, armR);
  return { g, parts, legL, legR, armL, armR, head, body };
}
function camoTex(base, spots, seed) {
  const r = mulberry32(seed);
  return pixTex(8, 12, () => (r() < 0.28 ? mulC(spots[(r() * spots.length) | 0], 0.95 + r() * 0.1) : mulC(base, 0.95 + r() * 0.08)));
}
// style：swiss 瑞士雪地迷彩、us 美軍、officer 美軍軍官（軍帽）、general 將軍、pilot 機長
function makeSoldier(seed, style, gunKey) {
  style = style || 'swiss';
  if (style === 'ru' || style === 'ruofficer' || style === 'sniper') return makeRussian(seed, style, gunKey);
  if (style === 'cn' || style === 'cnofficer') return makeChinese(seed, style, gunKey);
  const skins = [[226, 184, 150], [200, 150, 112], [236, 198, 166], [150, 104, 72], [120, 82, 58]];
  const skin = skins[(seed + (style === 'swiss' ? 0 : 1)) % (style === 'swiss' ? 3 : 5)];
  const us = style !== 'swiss';
  const ocp = [[112, 100, 70], [92, 106, 76], [70, 60, 46]];
  const h = buildHuman({
    skin, hair: [70, 50, 34], face: faceTex(skin, [40, 70, 120]),
    shirtTex: style === 'general' ? pixTex(8, 12, (x, y) => (y === 5 && x > 4 ? [220, 190, 80] : mulC([60, 72, 58], 0.95 + hash3(x, y, 4) * 0.1))) : us ? camoTex([160, 148, 114], ocp, seed * 3 + 1) : camoTex([228, 232, 236], [[160, 166, 176], [196, 202, 210]], seed * 3 + 1),
    pantsTex: style === 'general' ? pixTex(8, 12, (x, y) => mulC([60, 72, 58], 0.9 + hash3(x, y, 6) * 0.1)) : us ? camoTex([150, 138, 106], ocp, seed * 3 + 2) : camoTex([220, 224, 230], [[160, 166, 176], [130, 136, 144]], seed * 3 + 2),
  });
  // 頭盔或軍帽
  if (style === 'officer' || style === 'general') {
    const cm = style === 'general' ? solidMat(0x3c4838) : new THREE.MeshLambertMaterial({ map: camoTex([150, 138, 106], ocp, seed + 40) });
    box(0.54, 0.16, 0.54, cm, 0, 2.06, 0, h.g); box(0.5, 0.04, 0.2, cm, 0, 1.99, 0.33, h.g);
    if (style === 'general') box(0.12, 0.08, 0.02, solidMat(0xe8c050), 0, 2.08, 0.28, h.g);
  } else if (style !== 'pilot') {
    const hm = us ? solidMat(0x8c7f5c) : solidMat(0xdfe3e8); const helm = box(0.58, 0.28, 0.58, hm, 0, 1.98, 0, h.g); h.parts.push(helm);
    box(0.6, 0.06, 0.62, hm, 0, 1.86, 0.02, h.g);
  }
  if (us && style !== 'pilot') box(0.54, 0.5, 0.32, solidMat(0x6e6448), 0, 1.15, 0, h.g); // 防彈背心
  // 臂章：瑞士十字或美國國旗
  const band = box(0.27, 0.16, 0.27, new THREE.MeshLambertMaterial({ map: T(us ? 'usflag' : 'swiss') }), 0, -0.05, 0, h.armL);
  // 拿著步槍
  const gun = buildGunModel('m16'); gun.scale.setScalar(0.62); gun.rotation.y = Math.PI; gun.position.set(0.08, 1.36, 0.4); h.g.add(gun);
  h.gun = gun;
  poseRifle(h);
  return h;
}
// 俄軍：白灰綠的冬季迷彩、毛帽（烏山卡）
function makeRussian(seed, style, gunKey) {
  const skins = [[230, 196, 170], [214, 172, 140], [238, 206, 180]], skin = skins[seed % 3];
  const flora = [[110, 120, 96], [80, 88, 70], [200, 204, 200]];
  const h = buildHuman({
    skin, hair: [90, 70, 50], face: faceTex(skin, style === 'sniper' ? [60, 110, 90] : [70, 90, 130]),
    shirtTex: camoTex([170, 176, 170], flora, seed * 5 + 1), pantsTex: camoTex([150, 156, 148], flora, seed * 5 + 2),
  });
  const fur = new THREE.MeshLambertMaterial({ map: noiseTex(style === 'ruofficer' ? [96, 96, 100] : [110, 84, 60], 0.25, 8) });
  if (style === 'sniper') { // 白色雪地斗篷的兜帽
    const wm = new THREE.MeshLambertMaterial({ map: noiseTex([226, 230, 234], 0.1, 8) });
    box(0.58, 0.3, 0.58, wm, 0, 2.02, -0.02, h.g); box(0.58, 0.5, 0.1, wm, 0, 1.75, -0.27, h.g); box(0.62, 0.6, 0.34, wm, 0, 1.2, -0.02, h.g);
  } else {
    const hat = box(0.6, 0.26, 0.6, fur, 0, 2.06, 0, h.g); h.parts.push(hat);
    for (const sx of [-1, 1]) box(0.08, 0.3, 0.42, fur, sx * 0.29, 1.82, 0, h.g);
    box(0.62, 0.1, 0.12, fur, 0, 2.18, 0.3, h.g);
    if (style === 'ruofficer') box(0.1, 0.1, 0.02, solidMat(0xd8b040), 0, 2.08, 0.31, h.g);
    box(0.54, 0.5, 0.32, solidMat(0x4a5040), 0, 1.15, 0, h.g);
  }
  box(0.27, 0.16, 0.27, new THREE.MeshLambertMaterial({ map: T('ruflag') }), 0, -0.05, 0, h.armL);
  gunKey = gunKey || 'ak47';
  const gun = buildGunModel(gunKey); gun.scale.setScalar(gunKey === 'light50' ? 0.55 : 0.62); gun.rotation.y = Math.PI; gun.position.set(0.08, 1.36, 0.4); h.g.add(gun);
  h.gun = gun; h.gunKey = gunKey;
  poseRifle(h);
  return h;
}
// ---- 姿勢 ----
// 把手臂（從肩膀往下）轉向某一點，手臂太短或太長時稍微拉長縮短，讓手剛好握在槍上
function armTo(pivot, hx, hy, hz) {
  const d = new THREE.Vector3(hx - pivot.position.x, hy - pivot.position.y, hz - pivot.position.z), len = d.length();
  pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
  pivot.scale.set(1, clamp(len / 0.66, 0.8, 1.45), 1);
}
// 真正士兵的持槍姿勢：右手握握把扣扳機，左手往前托著護木，槍托頂在右肩
function poseRifle(h) {
  const g = h.gun, s = g.scale.x, p = g.position;
  const at = (x, y, z) => [p.x - x / 16 * s, p.y + y / 16 * s, p.z - z / 16 * s]; // 槍轉了 180 度
  h.gun.visible = true;
  armTo(h.armR, ...at(0, -1.6, 1.6));   // 握把
  armTo(h.armL, ...at(0, -0.6, -9.5));  // 護木
}
function poseRest(h) { h.gun.visible = false; for (const a of [h.armL, h.armR]) { a.rotation.set(0, 0, 0); a.scale.set(1, 1, 1); } }
function poseSit(h) { h.gun.visible = false; h.legL.rotation.x = h.legR.rotation.x = -Math.PI / 2; h.armR.rotation.set(-0.4, 0, 0); h.armL.rotation.set(-0.3, 0, 0); h.armL.scale.set(1, 1, 1); h.armR.scale.set(1, 1, 1); }
function poseStand(h) { h.legL.rotation.x = h.legR.rotation.x = 0; poseRifle(h); }
function makeZombie(seed, kind) {
  const r = mulberry32(seed * 13 + 5);
  const runner = kind === 'runner' || kind === true;
  const skin = kind === 'tank' ? [74, 104, 58] : kind === 'ice' ? [120, 150, 150] : kind === 'climber' ? [138, 156, 112] : runner ? [110, 150, 78] : [84 + r() * 20, 128 + r() * 24, 66];
  const shirts = [[60, 110, 140], [140, 60, 50], [80, 80, 90], [150, 130, 90], [60, 90, 60], [200, 200, 205]];
  const sc = shirts[(r() * shirts.length) | 0], pc = [[50, 60, 110], [70, 60, 50], [40, 40, 46]][(r() * 3) | 0];
  const shirtTex = pixTex(8, 12, (x, y) => (r() < 0.16 ? mulC(skin, 0.9) : r() < 0.08 ? [90, 20, 20] : mulC(sc, 0.85 + r() * 0.2)));
  const armTex = pixTex(8, 12, (x, y) => (y < 4 ? mulC(sc, 0.9 + r() * 0.15) : mulC(skin, 0.88 + r() * 0.18)));
  const pantsTex = pixTex(8, 12, () => (r() < 0.1 ? mulC(skin, 0.9) : mulC(pc, 0.85 + r() * 0.2)));
  const face = faceTex(skin, null, (x, y) => {
    if (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6)) return kind === 'tank' ? [230, 50, 40] : [240, 244, 240]; // 白色的眼睛，沒有瞳孔（坦克殭屍是紅眼）
    if (y === 5 && x >= 2 && x <= 5) return [40, 26, 20];
    if (y === 6 && (x === 3 || x === 4)) return [110, 20, 20];
    return null;
  });
  const h = buildHuman({ skin, hair: mulC(skin, 0.7), face, shirtTex, pantsTex, armTex });
  h.armL.rotation.x = h.armR.rotation.x = -Math.PI / 2;
  if (kind === 'ice') { // 冰凍殭屍：全身包著半透明的冰
    const im = new THREE.MeshLambertMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.55 });
    h.iceParts = [box(0.62, 0.62, 0.62, im, 0, 1.75, 0, h.g), box(0.62, 0.86, 0.38, im, 0, 1.12, 0, h.g), box(0.62, 0.3, 0.34, im, 0, 0.5, 0, h.g)];
    for (const m of h.iceParts) h.parts.push(m);
    for (let i = 0; i < 4; i++) { const sp = box(0.08, 0.3, 0.08, im, (i - 1.5) * 0.14, 2.15, 0, h.g); sp.rotation.z = (i - 1.5) * 0.3; h.iceParts.push(sp); }
  }
  if (kind === 'bomber') { // 自爆殭屍：綁著炸藥背心，紅燈一直閃
    box(0.56, 0.5, 0.34, solidMat(0x7a2a20), 0, 1.15, 0, h.g);
    for (let i = 0; i < 3; i++) box(0.12, 0.34, 0.08, solidMat(0xc8a060), -0.16 + i * 0.16, 1.15, 0.2, h.g);
    h.light = box(0.1, 0.1, 0.06, new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0.18, 1.36, 0.22, h.g);
  }
  return h;
}

// ---- 瑞士檢查站 ----
function buildCheckpoint(scene) {
  const zc = -178, px = pathX(zc);
  W.cp = { z: zc, px };
  // 城牆（中間是大門）
  const wz = -205, wp = pathX(wz), gy = H(wp, wz);
  const conc = M('concrete', [8, 3]);
  for (const s of [-1, 1]) {
    const w = 46, cx = wp + s * (3.5 + w / 2);
    box(w, 22, 2.4, conc, cx, gy, wz, scene);
    box(w, 0.6, 3, M('concrete', [8, 1]), cx, gy + 11.2, wz, scene);
    addCollider(cx, wz, w, 2.4);
    // 旗子
    const fx = wp + s * 6;
    box(0.15, 5, 0.15, solidMat(0x777777), fx, gy + 13.5, wz - 0.4, scene);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshLambertMaterial({ map: T('swiss'), side: THREE.DoubleSide }));
    flag.position.set(fx + 1.15, gy + 14.7, wz - 0.4); scene.add(flag);
    (W.flags = W.flags || []).push(flag);
    // 塔樓
    const tx = wp + s * 9;
    box(3.4, 3, 3.4, M('concrete', [2, 1]), tx, gy + 12.7, wz, scene);
    box(1.6, 0.6, 0.1, new THREE.MeshBasicMaterial({ color: 0x202428 }), tx, gy + 13, wz + 1.72, scene);
  }
  // 大門
  const gm = M('metal', [2, 2]);
  W.gateL = box(3.5, 7, 0.5, gm, wp - 1.75, gy + 3.5, wz, scene);
  W.gateR = box(3.5, 7, 0.5, gm, wp + 1.75, gy + 3.5, wz, scene);
  box(7.4, 4.5, 2.4, M('concrete'), wp, gy + 9.25, wz, scene);
  W.gateCol = addCollider(wp, wz, 7, 0.6);
  W.gate = { x: wp, z: wz, y: gy, open: 0 };
  // 水泥路障（中間有缺口）
  const bz = -183;
  for (const o of [-14, -10.5, -7, -3.5, 3.5, 7, 10.5, 14]) {
    const x = pathX(bz) + o, y = H(x, bz);
    const b = new THREE.Group(); b.position.set(x, y, bz); scene.add(b);
    box(2.6, 0.35, 0.75, M('concrete'), 0, 0.17, 0, b); box(2.6, 0.6, 0.4, M('concrete'), 0, 0.6, 0, b);
    addCollider(x, bz, 2.6, 0.75, -99, y + 0.9);
  }
  // 沙包（士兵躲在後面）
  const sbz = -167;
  for (const o of [-1.2, 0, 1.2]) {
    const x = pathX(sbz) + 3.5 + o, y = H(x, sbz);
    box(1.1, 0.4, 0.6, M('sand'), x, y + 0.2, sbz, scene); box(1.1, 0.4, 0.6, M('sand'), x + 0.3, y + 0.6, sbz, scene);
  }
  addCollider(pathX(sbz) + 3.6, sbz, 3.6, 0.7, -99, H(pathX(sbz) + 3.5, sbz) + 0.85);
  // 彈藥箱
  const ax = pathX(-188) - 5, az = -188, ay = H(ax, az);
  box(1.2, 0.7, 0.8, M('crate'), ax, ay + 0.35, az, scene); box(1.0, 0.5, 0.7, M('crate'), ax + 0.1, ay + 0.95, az, scene);
  addCollider(ax, az, 1.2, 0.8);
  W.ammo = new THREE.Vector3(ax, ay, az);
  // 軍用卡車（停在門口，車頭朝北）
  W.truck = buildTruck(scene);
  W.truck.g.position.set(pathX(-196) + 6, H(pathX(-196) + 6, -196), -196);
  W.truckCol = addCollider(W.truck.g.position.x, -196, 2.6, 7.2);
}
function buildTruck(scene) {
  const g = new THREE.Group(), ol = M('olive');
  box(2.4, 0.5, 6.6, solidMat(0x2a2c26), 0, 0.85, 0, g); // 底盤
  box(2.4, 1.7, 1.9, ol, 0, 1.9, -2.3, g); // 車頭
  box(2.2, 0.7, 0.06, new THREE.MeshLambertMaterial({ color: 0x9bb8cc }), 0, 2.3, -3.26, g);
  box(2.5, 0.5, 4.3, ol, 0, 1.35, 1.1, g); // 車斗
  box(0.12, 0.8, 4.3, ol, -1.2, 1.95, 1.1, g); box(0.12, 0.8, 4.3, ol, 1.2, 1.95, 1.1, g);
  // 帆布頂
  box(2.5, 0.12, 4.3, M('canvas'), 0, 3.25, 1.1, g);
  box(0.1, 1.3, 4.3, M('canvas'), -1.22, 2.6, 1.1, g); box(0.1, 1.3, 4.3, M('canvas'), 1.22, 2.6, 1.1, g);
  box(0.5, 0.5, 0.06, new THREE.MeshLambertMaterial({ map: T('swiss') }), 0, 1.9, -3.27, g);
  const wm = solidMat(0x1c1c1c), wheels = [];
  for (const [x, z] of [[-1.2, -2.3], [1.2, -2.3], [-1.2, 1.0], [1.2, 1.0], [-1.2, 2.4], [1.2, 2.4]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10), wm); w.rotation.z = Math.PI / 2; w.position.set(x, 0.55, z); g.add(w); wheels.push(w);
  }
  scene.add(g);
  return { g, wheels };
}
// ---- 牆後面：瑞士村莊 ----
function buildSwissSide(scene) {
  const rr = mulberry32(99);
  for (let i = 0; i < (LOW ? 6 : 12); i++) {
    const z = -235 - i * 18 - rr() * 8, side = i % 2 ? 1 : -1, x = pathX(z) + side * (halfW(z) + 2 + rr() * 6), y = H(x, z);
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rr() * 0.6 - 0.3; scene.add(g);
    const w = 5 + rr() * 2, d = 4 + rr() * 2;
    box(w, 3, d, M('wood', [2, 1]), 0, 1.0, 0, g);
    box(w + 0.3, 6, d + 0.3, M('concrete', [2, 2]), 0, -3.3, 0, g); // 石頭地基，房子不會浮在斜坡上
    const roof = box(w + 1, 0.4, d * 0.62, M('roof'), 0, 3.5, -d * 0.25, g); roof.rotation.x = -0.5;
    const roof2 = box(w + 1, 0.4, d * 0.62, M('roof'), 0, 3.5, d * 0.25, g); roof2.rotation.x = 0.5;
    box(w + 1, 0.25, d * 0.6, solidMat(0xf6f9ff), 0, 3.75, -d * 0.24, g).rotation.x = -0.5;
    box(w + 1, 0.25, d * 0.6, solidMat(0xf6f9ff), 0, 3.75, d * 0.24, g).rotation.x = 0.5;
    for (const s of [-1, 1]) box(0.8, 0.8, 0.06, new THREE.MeshLambertMaterial({ map: T('window') }), s * w * 0.25, 1.6, -side * d / 2 - 0.03, g);
  }
}
// ---- 機場 ----
function buildAirport(scene) {
  const z0 = AIR_Z;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 700), new THREE.MeshLambertMaterial({ color: 0xeef2f8 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.01, z0 - 250); scene.add(ground);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(26, 560), M('asphalt', [4, 80])); rw.rotation.x = -Math.PI / 2; rw.position.set(0, 0.01, z0 - 260); scene.add(rw);
  for (let i = 0; i < 28; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 8), solidMat(0xf0f0f0)); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.02, z0 + 10 - i * 20); scene.add(l); }
  const ap = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), M('asphalt', [6, 9])); ap.rotation.x = -Math.PI / 2; ap.position.set(30, 0.012, z0 + 10); scene.add(ap);
  // 機庫
  const hg = new THREE.Group(); hg.position.set(62, 0, z0 + 5); scene.add(hg);
  box(30, 12, 26, M('metal', [6, 3]), 0, 6, 0, hg); box(31, 1, 27, solidMat(0xf6f9ff), 0, 12.5, 0, hg);
  box(22, 9, 0.2, solidMat(0x2a2e32), -15.1, 4.5, 0, hg).rotation.y = Math.PI / 2;
  addCollider(62, z0 + 5, 30, 26);
  // 塔台
  box(4, 14, 4, M('concrete', [1, 4]), -30, 7, z0 + 20, scene); box(6, 3, 6, new THREE.MeshLambertMaterial({ color: 0x8fb4c8 }), -30, 15.5, z0 + 20, scene); box(6.6, 0.5, 6.6, solidMat(0xf6f9ff), -30, 17.2, z0 + 20, scene);
  addCollider(-30, z0 + 20, 4, 4);
  // 運輸機（機尾的跳板放下來）
  W.plane = buildPlane(scene); W.plane.g.position.set(18, 0, z0 - 20);
  addCollider(18, z0 - 20 - 1, 4.2, 22);
  // 停好的卡車
  const t2 = buildTruck(scene); t2.g.position.set(6, 0, z0 + 22); t2.g.rotation.y = 0.3;
  addCollider(6, z0 + 22, 3.4, 7.2);
  for (let i = 0; i < 4; i++) { box(1.2, 0.8, 0.9, M('crate'), 26 + i * 1.4, 0.4, z0 + 8, scene); }
}
function buildPlane(scene) {
  const g = new THREE.Group(), pm = M('plane', [2, 1]);
  box(4, 4, 22, pm, 0, 3, -1, g); // 機身
  box(3.4, 3, 3, pm, 0, 3.2, -13.4, g); // 機鼻
  box(2.8, 0.9, 0.1, new THREE.MeshLambertMaterial({ color: 0x86a6bc }), 0, 4.2, -14.95, g);
  box(3.4, 3.2, 5, pm, 0, 4.2, 11, g); // 機尾
  box(0.4, 6, 4, pm, 0, 8.6, 12, g); // 垂直尾翼
  box(12, 0.3, 3, pm, 0, 6, 12.6, g); // 水平尾翼
  box(40, 0.5, 4.5, pm, 0, 5.3, -3, g); // 主翼
  const flag = box(0.42, 1.6, 1.6, new THREE.MeshLambertMaterial({ map: T('swiss') }), 0, 9, 12.4, g);
  const props = [];
  for (const x of [-14, -7, 7, 14]) {
    box(1.3, 1.3, 4, solidMat(0x444a46), x, 4.6, -4.8, g);
    const p = new THREE.Group(); p.position.set(x, 4.6, -6.9); g.add(p);
    box(0.25, 4, 0.1, solidMat(0x1a1a1a), 0, 0, 0, p); box(4, 0.25, 0.1, solidMat(0x1a1a1a), 0, 0, 0, p);
    props.push(p);
  }
  for (const [x, z] of [[-2.2, -2], [2.2, -2], [0, -11]]) box(0.6, 1.2, 1.2, solidMat(0x1c1c1c), x, 0.6, z, g);
  // 後方跳板
  const ramp = box(3.6, 0.2, 5, solidMat(0x4c524e), 0, 0.5, 12.2, g); ramp.rotation.x = -0.22;
  scene.add(g);
  return { g, props, ramp };
}

// ---- 下雪 ----
function buildSnow(scene) {
  const n = LOW ? 900 : 2600, geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 60; p[i * 3 + 1] = Math.random() * 30; p[i * 3 + 2] = (Math.random() - 0.5) * 60; }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.9, depthWrite: false }));
  snow.frustumCulled = false; scene.add(snow);
  return snow;
}
function updateSnow(snow, dt, cam, t) {
  const p = snow.geometry.attributes.position, a = p.array;
  for (let i = 0; i < a.length; i += 3) {
    const sp = snow.userData.speed || 1;
    a[i + 1] -= dt * (1.4 + (i % 7) * 0.12) * sp;
    a[i] += (Math.sin(t * 0.7 + i) * dt * 0.4 + dt * 0.6) * sp;
    if (a[i + 1] < 0) a[i + 1] += 30;
    if (a[i] > 30) a[i] -= 60;
  }
  p.needsUpdate = true;
  snow.position.set(cam.position.x, cam.position.y - 12, cam.position.z);
}
