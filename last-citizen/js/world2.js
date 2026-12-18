'use strict';
// ===================== 第二章的世界：紐約（JFK 機場 → 皇后區 → 布魯克林大橋 → 曼哈頓基地） =====================
const OX = 3000;                 // 第二章整個放在 x=3000 附近，跟第一章分開
const BR0 = -395, BR1 = -650;    // 大橋的頭尾
const WALL_Z = -672;             // 曼哈頓城牆
function bridgeY(z) {
  if (z > BR0 - 30) return Math.max(0, (BR0 - z) / 30) * 9;
  if (z < BR1 + 30) return Math.max(0, (z - BR1) / 30) * 9;
  return 9;
}
function H2(x, z) {
  if (z < BR0 && z > BR1) return Math.abs(x - OX) <= 8.6 ? bridgeY(z) : -4;
  return 0;
}
const W2 = { cars: [], smoke: [], fires: [] };

// ---- 建築材質：窗戶格子 ----
const BLDG = [
  { base: [150, 84, 62], frame: [120, 64, 48] },   // 紅磚
  { base: [150, 148, 140], frame: [118, 116, 110] }, // 水泥
  { base: [110, 124, 138], frame: [80, 92, 104] },  // 玻璃大樓
  { base: [184, 168, 140], frame: [150, 136, 110] }, // 米色石頭
];
const bldgMats = {};
function bldgMat(t, rx, ry, burnt) {
  rx = Math.max(1, Math.round(rx)); ry = Math.max(1, Math.round(ry));
  const k = t + ':' + rx + ':' + ry + (burnt ? 'b' : '');
  if (bldgMats[k]) return bldgMats[k];
  const B = BLDG[t];
  const tex = pixTex(16, 16, (x, y) => {
    const r = hash3(x, y, t * 7 + (burnt ? 3 : 0));
    if (y < 2 || x < 2 || x > 13) return mulC(B.frame, 0.9 + r * 0.15);
    const win = y >= 4 && y <= 12 && x >= 4 && x <= 11;
    if (win) {
      const lit = hash3(t, rx, ry) < 0.35;
      if (burnt) return [20, 18, 16];
      return lit ? mulC([250, 214, 130], 0.9 + r * 0.1) : mulC([40, 46, 56], 0.9 + r * 0.2);
    }
    return mulC(burnt ? [60, 54, 50] : B.base, 0.9 + r * 0.14);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry);
  return (bldgMats[k] = new THREE.MeshLambertMaterial({ map: tex }));
}
function building(scene, x, z, w, d, h, t, burnt) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const m = bldgMat(t, w / 4, h / 4, burnt);
  box(w, h, d, m, 0, h / 2, 0, g);
  box(w + 0.6, 0.8, d + 0.6, solidMat(burnt ? 0x2a2624 : 0x55565a), 0, h + 0.4, 0, g);
  if (!burnt && hash3(x, z, 5) < 0.4) { box(3, 2.4, 3, solidMat(0x5a5650), w * 0.2, h + 1.6, d * 0.1, g); box(0.3, 4, 0.3, solidMat(0x333333), -w * 0.3, h + 2.8, 0, g); }
  if (burnt) { box(w * 0.5, 3, d * 0.5, solidMat(0x1e1c1a), w * 0.2, h + 1.5, 0, g); }
  addCollider(x, z, w, d);
  // 面向馬路的店面招牌（英文）和屋頂廣告
  if (!burnt && Math.abs(x - OX) < 40 && z > BR0) {
    const side = Math.sign(x - OX), fx = x - side * w / 2;
    const n = d > 14 ? 2 : 1;
    for (let i = 0; i < n; i++) { const k = (Math.abs(Math.round(x * 3 + z * 7)) + i) | 0; shopFront(scene, fx, z + (n === 2 ? (i ? -d / 4 : d / 4) : 0), side, US_SHOPS[k % US_SHOPS.length], k); }
    if (hash3(Math.round(x), Math.round(z), 9) < 0.35) { const k = Math.abs(Math.round(z)) | 0; billboard(scene, fx + side * 2, h + 0.8, z, side, US_ADS[k % US_ADS.length], k + 2); }
  }
  return g;
}
const US_SHOPS = ['PIZZA', 'DELI', 'PHARMACY', 'BAR & GRILL', 'SUPER MART', 'COFFEE', 'HOTEL', 'BOOKS', 'LAUNDRY', 'BURGERS', 'DINER', 'HARDWARE', 'BAKERY', 'NAILS', 'LIQUOR', '24H MARKET'];
const US_ADS = ['MEGA BURGER  $5', 'NYC TAXI 24/7', 'BIG SALE 50% OFF', 'VISIT NEW YORK', 'FRESH COFFEE', 'THE ARMY NEEDS YOU', 'ICE COLD SODA', 'BROADWAY TONIGHT'];
// ---- 車子 ----
const CAR_COLS = [0xb03030, 0x2a5aa0, 0xd8d8d8, 0x303034, 0xd8b040, 0x2e6a3e, 0xf0c020];
function buildCar(col, taxi) {
  const g = new THREE.Group(), m = solidMat(taxi ? 0xf0c020 : col), gl = solidMat(0x40505e), bk = solidMat(0x161616);
  box(1.9, 0.7, 4.3, m, 0, 0.65, 0, g); box(1.7, 0.6, 2.3, m, 0, 1.3, 0.2, g);
  box(1.72, 0.45, 2.1, gl, 0, 1.3, 0.2, g);
  for (const [x, z] of [[-0.9, -1.4], [0.9, -1.4], [-0.9, 1.4], [0.9, 1.4]]) box(0.3, 0.6, 0.6, bk, x, 0.3, z, g);
  if (taxi) box(0.6, 0.2, 0.3, solidMat(0xfafafa), 0, 1.7, 0.2, g);
  return g;
}
// ---- 裝甲車（八輪裝甲運兵車） ----
function buildAPC(scene, opt = {}) {
  const g = new THREE.Group();
  const tan = new THREE.MeshLambertMaterial({ map: noiseTex(opt.col || [128, 118, 86], 0.14) }), dk = solidMat(0x1c1c1c), dk2 = solidMat(0x3e3a30);
  box(3, 1.4, 7.4, tan, 0, 1.5, 0, g);
  box(2.8, 1.0, 6.4, tan, 0, 2.7, 0.3, g);
  const nose = box(2.9, 1.2, 1.6, tan, 0, 2.1, -3.9, g); nose.rotation.x = 0.5;
  box(2.6, 0.1, 0.6, dk2, 0, 3.22, -2.2, g);
  // 輪子
  const wheels = [];
  for (const x of [-1.5, 1.5]) for (const z of [-2.7, -0.9, 0.9, 2.7]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 10), dk); w.rotation.z = Math.PI / 2; w.position.set(x, 0.62, z); g.add(w); wheels.push(w);
  }
  // 側面的白色星星
  const star = opt.mark || textTex(64, 64, (c) => { c.fillStyle = '#80765a'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#e8e4d8'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 26; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.fill(); });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshLambertMaterial({ map: star })); p.position.set(s * 1.51, 1.6, 0.4); p.rotation.y = s * Math.PI / 2; g.add(p); }
  // 車頂機槍
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 12), dk2); ring.position.set(0, 3.32, 0.4); g.add(ring);
  const mg = buildGunModel('mg42'); mg.scale.setScalar(0.85); mg.position.set(0, 3.85, 0.2); g.add(mg);
  box(0.12, 0.5, 0.12, dk, 0, 3.55, 0.1, g);
  // 車內（從裡面看出去有窗戶）
  const inTex = pixTex(8, 16, (x, y) => (y >= 6 && y <= 7 ? null : mulC([58, 60, 52], 0.85 + hash3(x, y, 21) * 0.2)));
  inTex.magFilter = THREE.NearestFilter;
  const sideM = new THREE.MeshLambertMaterial({ map: inTex, side: THREE.BackSide, alphaTest: 0.5, transparent: false });
  const plainM = new THREE.MeshLambertMaterial({ color: 0x3a3c34, side: THREE.BackSide });
  const inner = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.75, 5.6), [sideM, sideM, plainM, plainM, plainM, plainM]);
  inner.position.set(0, 2.3, 0.4); inner.userData.noHit = true; g.add(inner);
  box(0.5, 0.45, 5, solidMat(0x2a2c26), -1.0, 1.65, 0.4, g).userData.noHit = true;
  box(0.5, 0.45, 5, solidMat(0x2a2c26), 1.0, 1.65, 0.4, g).userData.noHit = true;
  const lamp = new THREE.PointLight(0xff5040, 0, 4); lamp.position.set(0, 2.9, 0.4); g.add(lamp);
  scene.add(g);
  return { g, wheels, mg, lamp, inner };
}
function buildHeli(scene, x, z) {
  const g = new THREE.Group(), m = solidMat(0x3a4034), dk = solidMat(0x1a1a1a);
  box(2.4, 2.2, 5, m, 0, 2, 0, g); box(1.6, 1.4, 2, solidMat(0x4a5a64), 0, 2.2, -2.8, g);
  box(0.7, 0.7, 6, m, 0, 2.6, 5, g); box(0.2, 2, 1.2, m, 0, 3.4, 7.8, g);
  box(0.12, 0.12, 14, dk, 0, 3.5, 0, g); box(14, 0.12, 0.12, dk, 0, 3.5, 0, g);
  for (const s of [-1, 1]) box(0.15, 0.15, 4, dk, s * 1.1, 0.5, 0, g);
  g.position.set(x, 0, z); g.rotation.y = 0.6; scene.add(g);
  addCollider(x, z, 3, 6);
}
function buildTank(scene, x, z, ry) {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ map: noiseTex([120, 112, 82], 0.12) }), dk = solidMat(0x222220);
  box(3.6, 1.0, 7.5, m, 0, 1.3, 0, g); box(1.0, 1.1, 7.8, dk, -1.85, 0.6, 0, g); box(1.0, 1.1, 7.8, dk, 1.85, 0.6, 0, g);
  box(2.6, 0.9, 3.4, m, 0, 2.25, 0.4, g);
  const gun = box(0.3, 0.3, 5, m, 0, 2.3, -3.6, g);
  g.position.set(x, 0, z); g.rotation.y = ry || 0; scene.add(g);
  addCollider(x, z, 4.2, 8);
}
function tent(scene, x, z, w, d, col, mark) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const m = new THREE.MeshLambertMaterial({ map: noiseTex(col, 0.1) });
  box(w, 2.4, d, m, 0, 1.2, 0, g);
  const r1 = box(w + 0.4, 0.2, d * 0.62, m, 0, 3.0, -d * 0.24, g); r1.rotation.x = -0.6;
  const r2 = box(w + 0.4, 0.2, d * 0.62, m, 0, 3.0, d * 0.24, g); r2.rotation.x = 0.6;
  box(w * 0.4, 2.0, 0.05, solidMat(0x1c1c18), 0, 1.0, d / 2 + 0.02, g); // 門口
  if (mark) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshLambertMaterial({ map: mark })); p.position.set(w * 0.3, 1.6, d / 2 + 0.03); g.add(p); }
  addCollider(x, z, w, d);
  return g;
}
function mapTex() {
  return textTex(1024, 560, (c, w, h) => {
    c.fillStyle = '#0d2236'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,170,210,.15)'; for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    const land = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
    const red = '#8a2a26', org = '#a8622a', yel = '#9a8a3a', grn = '#3c6a48';
    land([[90, 90], [300, 70], [340, 140], [290, 200], [250, 250], [200, 260], [150, 220], [110, 160]], red); // 北美
    land([[230, 280], [300, 300], [320, 360], [290, 470], [260, 470], [240, 380]], red);   // 南美
    land([[470, 90], [560, 80], [570, 150], [520, 175], [480, 170], [460, 130]], yel);    // 歐洲
    land([[480, 200], [580, 190], [600, 280], [560, 400], [520, 400], [490, 300]], grn);  // 非洲
    land([[570, 70], [900, 70], [940, 130], [880, 170], [700, 150], [580, 140]], org);     // 俄羅斯
    land([[620, 160], [860, 160], [870, 260], [790, 300], [700, 260], [640, 230]], org);   // 亞洲
    land([[820, 360], [900, 360], [910, 420], [840, 430]], grn);                           // 澳洲
    c.font = 'bold 26px sans-serif'; c.fillStyle = '#fff';
    const pin = (x, y, t, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillText(t, x + 14, y + 9); };
    pin(300, 150, '紐約（美軍總部）', '#4fc3ff'); pin(505, 125, '瑞士', '#ffffff');
    pin(860, 110, '俄羅斯東部 — 求救', '#ff5040'); pin(760, 210, '亞洲 — 求救', '#ff5040'); pin(480, 100, '歐洲', '#ff5040');
    c.font = 'bold 30px sans-serif'; c.fillStyle = '#ffcf6a'; c.fillText('全球感染狀況　2069 / 01', 28, 44);
    c.font = '20px sans-serif'; c.fillStyle = '#ddd';
    [['#8a2a26', '已淪陷'], ['#a8622a', '正在被攻擊'], ['#9a8a3a', '危險'], ['#3c6a48', '情況不明']].forEach(([col, t], i) => { c.fillStyle = col; c.fillRect(30, 470 + i * 0 , 0, 0); c.fillRect(30 + i * 170, 500, 26, 26); c.fillStyle = '#ddd'; c.fillText(t, 64 + i * 170, 520); });
  });
}

function buildWorld2(scene) {
  const real = scene; scene = new THREE.Group(); real.add(scene); W2.root = scene; scene.visible = false;
  // 地面和河
  const gm = new THREE.MeshLambertMaterial({ map: (() => { const t = noiseTex([96, 96, 94], 0.12); t.repeat.set(60, 60); return t; })() });
  const g1 = new THREE.Mesh(new THREE.PlaneGeometry(400, 470), gm); g1.rotation.x = -Math.PI / 2; g1.position.set(OX, -0.01, -160); scene.add(g1);
  const g2 = new THREE.Mesh(new THREE.PlaneGeometry(400, 500), gm); g2.rotation.x = -Math.PI / 2; g2.position.set(OX, -0.01, BR1 - 250); scene.add(g2);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(400, BR0 - BR1), new THREE.MeshLambertMaterial({ color: 0x2c3c48 })); water.rotation.x = -Math.PI / 2; water.position.set(OX, -4, (BR0 + BR1) / 2); scene.add(water);
  W2.water = water;
  // 河岸
  box(400, 5, 2, M('concrete', [40, 1]), OX, -1.5, BR0 - 1, scene); box(400, 5, 2, M('concrete', [40, 1]), OX, -1.5, BR1 + 1, scene);

  // ---- JFK 機場 ----
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(30, 120), M('asphalt', [4, 16])); rw.rotation.x = -Math.PI / 2; rw.position.set(OX - 18, 0.01, -10); scene.add(rw);
  const pl = buildPlane(scene); pl.g.position.set(OX - 18, 0, -20); W2.plane = pl;
  addCollider(OX - 18, -21, 4.2, 22);
  // 貨櫃和鐵絲網圍牆
  const cont = [0x8a3a2a, 0x2a5a8a, 0x5a6a3a, 0x9a7a2a];
  for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, z = 25 - i * 6; box(2.6, 2.8, 6, solidMat(cont[i % 4]), OX + s * 40, 1.4, z, scene); if (i % 3 === 0) box(2.6, 2.8, 6, solidMat(cont[(i + 1) % 4]), OX + s * 40, 4.2, z, scene); }
  for (let i = 0; i < 6; i++) box(14, 0.15, 0.15, solidMat(0x555555), OX - 30 + i * 12, 2.5, 30, scene);
  W2.apc = buildAPC(scene); W2.apc.g.position.set(OX, 0, -32);
  W2.apc.g.traverse(o => { o.userData.noHit = true; });
  W2.apcCol = addCollider(OX, -32, 3.2, 7.6);
  for (let i = 0; i < 4; i++) box(1.2, 0.8, 0.9, M('crate'), OX + 6, 0.4, -18 - i * 1.4, scene);

  // ---- 皇后區街道 ----
  const road = new THREE.Mesh(new THREE.PlaneGeometry(16, 340), M('asphalt', [2, 40])); road.rotation.x = -Math.PI / 2; road.position.set(OX, 0.02, -225); scene.add(road);
  for (let i = 0; i < 34; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 4), solidMat(0xd8c050)); l.rotation.x = -Math.PI / 2; l.position.set(OX, 0.03, -60 - i * 10); scene.add(l); }
  const rr = mulberry32(2069);
  for (const s of [-1, 1]) {
    let z = -62;
    while (z > BR0 + 12) {
      const d = 10 + rr() * 8, w = 10 + rr() * 10, h = 10 + rr() * (z < -200 ? 34 : 18);
      const burnt = rr() < 0.18;
      building(scene, OX + s * (11 + w / 2 + rr() * 3), z - d / 2, w, d, h, (rr() * 4) | 0, burnt);
      if (burnt && W2.fires.length < (LOW ? 2 : 4)) W2.fires.push({ x: OX + s * 10.5, z: z - d / 2, y: 0.5 });
      z -= d + 1 + rr() * 3;
    }
  }
  // 路上的廢棄車子
  for (let i = 0; i < 20; i++) {
    const c = buildCar(CAR_COLS[i % CAR_COLS.length], i % 5 === 0);
    const z = -75 - rr() * 310, s = rr() < 0.5 ? -1 : 1;
    c.position.set(OX + s * (5.5 + rr() * 2), 0, z); c.rotation.y = (rr() - 0.5) * 1.2;
    if (rr() < 0.2) { c.rotation.z = Math.PI / 2 * s; c.position.y = 0.9; }
    scene.add(c);
  }
  // 路燈
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const z = -70 - i * 21; box(0.2, 6, 0.2, solidMat(0x333333), OX + s * 9, 3, z, scene); box(1.4, 0.15, 0.3, solidMat(0x333333), OX + s * 8.4, 6, z, scene); }

  // ---- 布魯克林大橋 ----
  const deck = new THREE.PlaneGeometry(17, BR0 - BR1, 1, 60); deck.rotateX(-Math.PI / 2); deck.translate(OX, 0, (BR0 + BR1) / 2);
  const dp = deck.attributes.position; for (let i = 0; i < dp.count; i++) dp.setY(i, bridgeY(dp.getZ(i)) + 0.02); deck.computeVertexNormals();
  scene.add(new THREE.Mesh(deck, M('asphalt', [2, 30])));
  const under = deck.clone(); const up = under.attributes.position; for (let i = 0; i < up.count; i++) up.setY(i, up.getY(i) - 1.2); under.computeVertexNormals();
  scene.add(new THREE.Mesh(under, new THREE.MeshLambertMaterial({ color: 0x4a4440, side: THREE.BackSide })));
  const stone = new THREE.MeshLambertMaterial({ map: noiseTex([176, 150, 116], 0.14, 16, (x, y) => (y % 5 === 0 ? [140, 118, 90] : null)) });
  // 欄杆
  for (let z = BR0; z > BR1; z -= 6) for (const s of [-1, 1]) box(0.25, 1.1, 6, solidMat(0x6e5a48), OX + s * 8.4, bridgeY(z - 3) + 0.55, z - 3, scene);
  // 兩座石塔（尖拱門）
  const cables = [];
  for (const tz of [-470, -575]) {
    const y0 = 9;
    for (const s of [-1, 1]) box(3, 44, 6, stone, OX + s * 9.5, y0 + 22 - 26, tz, scene);
    box(22, 6, 6, stone, OX, y0 + 18, tz, scene); box(22, 4, 6.4, stone, OX, y0 + 30, tz, scene); box(23, 1, 7, stone, OX, y0 + 32.5, tz, scene);
    for (const s of [-1, 1]) { const a = box(2.6, 3, 6, stone, OX + s * 4.5, y0 + 14, tz, scene); a.rotation.z = s * 0.5; }
    addCollider(OX - 9.5, tz, 3, 6); addCollider(OX + 9.5, tz, 3, 6);
    for (const s of [-1, 1]) for (let k = 1; k <= 8; k++) for (const dir of [-1, 1]) {
      const zz = tz + dir * k * 6.5;
      if (zz > BR0 || zz < BR1) continue;
      cables.push(new THREE.Vector3(OX + s * 8.6, y0 + 31, tz), new THREE.Vector3(OX + s * 8.6, bridgeY(zz) + 1.2, zz));
    }
  }
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cables), new THREE.LineBasicMaterial({ color: 0x3a3632 })));
  // 橋上塞住的車（裝甲車會推開）
  const br = mulberry32(77);
  for (let i = 0; i < 14; i++) {
    const z = -445 - i * 13 - br() * 5, x = OX + (br() - 0.5) * 11;
    const c = buildCar(CAR_COLS[i % CAR_COLS.length], i % 4 === 0); c.position.set(x, bridgeY(z), z); c.rotation.y = (br() - 0.5) * 1.6; scene.add(c);
    const col = addCollider(x, z, 2.2, 4.4);
    W2.cars.push({ g: c, col, x, z, pushed: 0 });
  }

  // ---- 曼哈頓城牆和基地 ----
  const conc = M('concrete', [30, 2]);
  box(150, 7, 2, conc, OX, 3.5, WALL_Z, scene);                       // 城牆
  box(150, 7, 3, M('concrete', [30, 2]), OX, 3.5, WALL_Z - 2.5, scene); // 城牆走道（實心）
  box(150, 0.8, 0.4, M('concrete', [30, 1]), OX, 7.4, WALL_Z + 0.8, scene); // 很薄的胸牆，站在牆邊看得到下面
  addCollider(OX, WALL_Z - 1.5, 150, 4, -99, 6.9);
  addCollider(OX, WALL_Z + 0.8, 150, 0.4);
  addPlat(OX - 74, OX + 74, WALL_Z + 0.6, WALL_Z - 4, 7);
  // 外面的防線：水泥路障＋鐵絲網（殭屍會先敲這裡）
  const BZ = WALL_Z + 11;
  for (let x = -72; x <= 72; x += 3) {
    box(2.8, 0.35, 0.8, M('concrete'), OX + x, 0.17, BZ, scene); box(2.8, 0.7, 0.4, M('concrete'), OX + x, 0.7, BZ, scene);
  }
  const wire = [];
  for (let x = -72; x < 72; x += 1.5) { wire.push(new THREE.Vector3(OX + x, 1.3, BZ + 0.6), new THREE.Vector3(OX + x + 1.5, 1.7, BZ + 0.6), new THREE.Vector3(OX + x, 1.7, BZ + 0.6), new THREE.Vector3(OX + x + 1.5, 1.3, BZ + 0.6)); }
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x8a8a8a })));
  for (let x = -70; x <= 70; x += 7) box(0.12, 1.6, 0.12, solidMat(0x444444), OX + x, 0.8, BZ + 0.6, scene);
  W2.barCol = addCollider(OX, BZ, 150, 0.9);
  W.night = W.night || [];
  for (const x of [-30, 0, 30]) { const l = new THREE.PointLight(0xfff0d0, 1.4, 40); l.position.set(OX + x, 8, BZ + 4); l.visible = false; scene.add(l); W.night.push(l); }
  W2.BZ = BZ;
  // 大門（外面看的）
  box(8, 6.5, 0.3, M('metal', [2, 2]), OX, 3.25, WALL_Z + 1.1, scene);
  // 塔樓
  W.night = W.night || [];
  for (const tx of [-50, -25, 25, 50]) {
    box(5, 13, 5, M('concrete', [1, 3]), OX + tx, 6.5, WALL_Z - 1.5, scene);
    box(5.6, 0.5, 5.6, solidMat(0x404040), OX + tx, 13.2, WALL_Z - 1.5, scene);
    addCollider(OX + tx, WALL_Z - 1.5, 5, 5);
    // 探照燈（晚上才有）
    const lamp = box(0.9, 0.7, 1.2, solidMat(0x202020), OX + tx, 13.8, WALL_Z - 0.5, scene);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(7, 70, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    cone.geometry.translate(0, -35, 0); cone.geometry.rotateX(-Math.PI / 2 - 0.0); cone.userData.noHit = true;
    const piv = new THREE.Group(); piv.position.set(OX + tx, 13.8, WALL_Z - 0.5); piv.add(cone); scene.add(piv);
    cone.rotation.x = 0.22;
    piv.userData.phase = tx * 0.1; W2.lights = W2.lights || []; W2.lights.push(piv);
    piv.visible = false; W.night.push(piv);
  }
  // 樓梯（從基地上城牆）
  for (let i = 0; i < 7; i++) box(3, 1, 1.1, M('concrete'), OX - 12, 0.5 + i, WALL_Z - 4.5 - (6 - i) * 1.1, scene);
  W2.stairs = new THREE.Vector3(OX - 12, 0, WALL_Z - 12);
  // 基地地面
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(150, 130), M('concrete', [20, 18])); pad.rotation.x = -Math.PI / 2; pad.position.set(OX, 0.02, WALL_Z - 69); scene.add(pad);
  // 軍械庫帳篷
  const gunTex = textTex(64, 64, c => { c.fillStyle = '#5a6a40'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#e8e0c0'; c.font = 'bold 22px sans-serif'; c.fillText('軍械', 10, 40); });
  tent(scene, OX - 22, -690, 9, 7, [96, 106, 70], gunTex);
  for (let i = 0; i < 4; i++) { const r = buildGunModel('m16'); r.rotation.set(0, Math.PI / 2, -1.35); r.position.set(OX - 25 + i * 0.6, 1.2, -686.1); scene.add(r); }
  box(3, 0.9, 1.2, M('wood'), OX - 19, 0.45, -685.6, scene);
  W2.armory = new THREE.Vector3(OX - 21, 0, -684.5);
  // 醫務帳篷（紅十字）
  const crossTex = pixTex(10, 10, (x, y) => ((x >= 4 && x <= 5 && y >= 2 && y <= 7) || (y >= 4 && y <= 5 && x >= 2 && x <= 7) ? [200, 30, 30] : [240, 240, 236]));
  tent(scene, OX + 24, -692, 9, 7, [228, 228, 222], crossTex);
  box(1.6, 0.8, 0.9, solidMat(0xcfd2d4), OX + 21, 0.4, -687.8, scene);
  box(0.5, 0.05, 0.7, solidMat(0xf4f0e0), OX + 21, 0.83, -687.8, scene); // 病歷夾
  W2.records = new THREE.Vector3(OX + 21, 0, -686.8);
  // 總部大樓＋作戰簡報區
  building(scene, OX, -760, 30, 14, 16, 1);
  box(14, 0.3, 6, solidMat(0x4a5040), OX, 5.4, -750, scene);
  for (const s of [-1, 1]) box(0.3, 5.4, 0.3, solidMat(0x333333), OX + s * 6.8, 2.7, -747.2, scene);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.4), new THREE.MeshBasicMaterial({ map: mapTex() }));
  board.position.set(OX, 2.6, -752.6); scene.add(board);
  box(8.4, 4.8, 0.3, solidMat(0x222222), OX, 2.6, -752.8, scene);
  box(5, 0.9, 2.2, M('wood'), OX, 0.45, -747, scene);
  W2.brief = new THREE.Vector3(OX, 0, -744);
  // 國旗
  box(0.2, 12, 0.2, solidMat(0x999999), OX, 6, -705, scene);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2), new THREE.MeshLambertMaterial({ map: T('usflag'), side: THREE.DoubleSide })); flag.position.set(OX + 1.75, 11, -705); scene.add(flag); (W.flags = W.flags || []).push(flag);
  buildHeli(scene, OX + 34, -725);
  const hp = new THREE.Mesh(new THREE.CircleGeometry(7, 24), solidMat(0x3a3a3a)); hp.rotation.x = -Math.PI / 2; hp.position.set(OX + 34, 0.03, -725); scene.add(hp);
  buildTank(scene, OX - 40, -722, 0.3); buildTank(scene, OX - 48, -740, -0.2);
  for (let i = 0; i < 8; i++) box(1.2, 0.45, 0.6, M('sand'), OX - 8 + i * 1.2, 0.22, -686, scene);
  // 曼哈頓天際線
  const sr = mulberry32(5);
  for (let i = 0; i < (LOW ? 24 : 46); i++) {
    const x = OX + (sr() - 0.5) * 300, z = -800 - sr() * 180, w = 14 + sr() * 16, h = 40 + sr() * 120;
    const b = box(w, h, w, bldgMat((sr() * 4) | 0, w / 4, h / 4), x, h / 2, z, scene);
  }
  // 帝國大廈
  const es = bldgMat(3, 6, 40);
  box(26, 90, 26, es, OX + 10, 45, -880, scene); box(20, 50, 20, bldgMat(3, 5, 12), OX + 10, 115, -880, scene); box(12, 30, 12, bldgMat(3, 3, 7), OX + 10, 155, -880, scene);
  box(5, 20, 5, solidMat(0x8a8478), OX + 10, 180, -880, scene); box(0.8, 22, 0.8, solidMat(0x666666), OX + 10, 201, -880, scene);
  // 火和濃煙
  for (const f of W2.fires) {
    const fg = new THREE.Group(); fg.position.set(f.x, 0, f.z); scene.add(fg);
    const fm = [new THREE.MeshBasicMaterial({ color: 0xff7a20 }), new THREE.MeshBasicMaterial({ color: 0xffc040 })];
    for (let k = 0; k < 6; k++) { const b = box(0.6 + Math.random() * 0.6, 0.6, 0.6 + Math.random() * 0.6, fm[k % 2], (Math.random() - 0.5) * 1.5, 0.3, (Math.random() - 0.5) * 1.5, fg); b.userData.noHit = true; }
    const l = new THREE.PointLight(0xff8030, 1.6, 18); l.position.y = 2; fg.add(l);
    f.g = fg; f.l = l;
  }
  const smokeM = new THREE.MeshLambertMaterial({ color: 0x2a2a2c, transparent: true, opacity: 0.55, depthWrite: false });
  const smokeSrc = [[OX - 40, -150], [OX + 60, -280], [OX - 90, -520], [OX + 120, -60], [OX + 30, -830], [OX - 70, -900]];
  for (const [x, z] of smokeSrc) {
    const parts = [];
    for (let k = 0; k < 12; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), smokeM); b.userData.noHit = true; b.userData.t = k / 12; scene.add(b); parts.push(b); }
    W2.smoke.push({ x, z, parts });
  }
}
function updateWorld2(dt, t) {
  if (!W2.smoke) return;
  for (const s of W2.smoke) for (const b of s.parts) {
    b.userData.t = (b.userData.t + dt * 0.03) % 1; const k = b.userData.t;
    b.position.set(s.x + Math.sin(k * 6 + s.z) * 3 + k * 20, 6 + k * 90, s.z + Math.cos(k * 5) * 3);
    b.scale.setScalar(1 + k * 4); b.rotation.set(k * 3, k * 2, 0);
  }
  for (const f of W2.fires) if (f.g) { f.g.children.forEach((b, i) => { if (b.isMesh) { b.scale.y = 1 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 2.2; b.position.y = b.scale.y * 0.3; } }); f.l.intensity = 1.3 + Math.sin(t * 17) * 0.4; }
  if (W2.lights) W2.lights.forEach(p => { p.rotation.y = Math.sin(t * 0.35 + p.userData.phase) * 0.9; });
  if (W2.apc && W2.apc.prop) W2.apc.prop(dt);
}
