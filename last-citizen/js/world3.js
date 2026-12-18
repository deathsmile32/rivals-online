'use strict';
// ===================== 第三章的世界：海參崴（直升機場 → 蘇聯公寓街道 → 火車站 → 西伯利亞雪原） =====================
const OX3 = 6000;
const TX = OX3 + 7;          // 鐵軌的 x
const ROAD_END = -300;       // 街道盡頭＝車站廣場
const W3 = { night: [] };
// 火車：TR.z0 是最後一節車廂的尾巴，車頭朝 -Z（往莫斯科）
const TR = { x: TX, z0: -355, roofY: 4.3, sp: 0 };

function panelBlock(scene, x, z, w, d, h, seed) {
  // 蘇聯式的灰色組合屋公寓
  const r = mulberry32(seed);
  const tex = pixTex(16, 16, (px, py) => {
    const v = hash3(px, py, seed % 7);
    if (py % 8 === 0 || px % 8 === 0) return mulC([120, 122, 124], 0.9 + v * 0.1);
    const win = px % 8 >= 2 && px % 8 <= 5 && py % 8 >= 2 && py % 8 <= 6;
    if (win) return hash3(px >> 3, py >> 3, seed) < 0.3 ? mulC([250, 210, 140], 0.9 + v * 0.1) : mulC([46, 52, 60], 0.9 + v * 0.2);
    return mulC([168, 166, 160], 0.92 + v * 0.1);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(Math.round(w / 6), Math.round(h / 6));
  const m = new THREE.MeshLambertMaterial({ map: tex });
  box(w, h, d, m, x, h / 2, z, scene);
  box(w + 0.6, 0.6, d + 0.6, solidMat(0xf2f6fa), x, h + 0.3, z, scene); // 屋頂的雪
  addCollider(x, z, w, d);
  // 一樓的俄文商店招牌
  const side = Math.sign(x - OX3), fx = x - side * w / 2;
  const n = d > 15 ? 2 : 1;
  for (let i = 0; i < n; i++) { const k = (seed + i * 7) % 1000; shopFront(scene, fx, z + (n === 2 ? (i ? -d / 4 : d / 4) : 0), side, RU_SHOPS[k % RU_SHOPS.length], k); }
  if (seed % 3 === 0) billboard(scene, fx + side * 2, h + 0.8, z, side, RU_ADS[seed % RU_ADS.length], seed + 1);
}
const RU_SHOPS = ['ПРОДУКТЫ', 'АПТЕКА', 'ХЛЕБ', 'КАФЕ', 'МАГАЗИН', 'КНИГИ', 'ОБУВЬ', 'ПОЧТА', 'РЕСТОРАН', 'ЦВЕТЫ', 'ГАСТРОНОМ', 'ПАРИКМАХЕРСКАЯ'];
const RU_ADS = ['ВЛАДИВОСТОК', 'СЛАВА РОССИИ', 'ПЕЛЬМЕНИ 24/7', 'ЧАЙ И КОФЕ', 'БАНК ВОСТОК'];
function frozenCar(scene, x, z, ry, col) {
  const c = buildCar(col, false); c.position.set(x, 0, z); c.rotation.y = ry; scene.add(c);
  box(1.9, 0.25, 2.2, solidMat(0xf4f8fc), 0, 1.72, 0.2, c); box(1.9, 0.2, 1.6, solidMat(0xf4f8fc), 0, 1.08, -1.4, c);
  addCollider(x, z, 2.2, 4.4);
}
function buildT90(scene) {
  const g = new THREE.Group();
  const camo = new THREE.MeshLambertMaterial({ map: pixTex(16, 16, (x, y) => { const r = hash3(x >> 2, y >> 2, 31); return mulC(r < 0.35 ? [70, 84, 56] : r < 0.6 ? [210, 214, 210] : [96, 108, 78], 0.92 + hash3(x, y, 2) * 0.1); }) });
  const dk = solidMat(0x1e201c);
  box(3.4, 1.0, 7.0, camo, 0, 1.25, 0, g);
  const front = box(3.4, 0.7, 1.2, camo, 0, 1.0, -3.9, g); front.rotation.x = 0.5;
  box(1.0, 1.1, 7.4, dk, -1.75, 0.55, 0, g); box(1.0, 1.1, 7.4, dk, 1.75, 0.55, 0, g);
  box(3.6, 0.12, 7.2, camo, 0, 1.12, 0, g);
  const tur = new THREE.Group(); tur.position.set(0, 1.75, -0.4); g.add(tur);
  box(2.6, 0.75, 2.8, camo, 0, 0.35, 0, tur); box(2.2, 0.3, 2.2, camo, 0, 0.85, 0.2, tur);
  const barrel = box(0.22, 0.22, 4.6, dk, 0, 0.4, -3.6, tur);
  box(0.4, 0.4, 0.6, dk, 0, 0.4, -1.5, tur);
  box(0.12, 0.12, 0.8, dk, 0.7, 1.15, -0.2, tur); // 車長機槍
  box(0.5, 0.4, 0.5, solidMat(0x2a2c28), 0, 1.75, 2.9, g); // 後面的油桶
  box(0.6, 0.06, 0.5, new THREE.MeshLambertMaterial({ map: T('ruflag') }), -1.0, 1.77, 3.2, g);
  scene.add(g);
  return { g, tur, barrel };
}
function buildTrain(scene) {
  const g = new THREE.Group();
  const green = new THREE.MeshLambertMaterial({ map: noiseTex([58, 96, 72], 0.1, 16, (x, y) => (y === 3 ? [200, 60, 50] : null)) });
  const winM = new THREE.MeshBasicMaterial({ color: 0xf0d080 }), dk = solidMat(0x1c1c1c), roof = solidMat(0x4a4e4c), snowM = solidMat(0xf2f6fa);
  const cars = [];
  for (let i = 0; i < 5; i++) {
    const loco = i === 4, cz = -7 - i * 15;
    const c = new THREE.Group(); c.position.z = cz; g.add(c);
    box(3.2, 3.0, 14, loco ? new THREE.MeshLambertMaterial({ map: noiseTex([150, 40, 36], 0.1) }) : green, 0, 2.1, 0, c);
    box(3.3, 0.3, 14.1, roof, 0, 3.75, 0, c);
    box(3.0, 0.1, 13, snowM, 0, 3.93, 0, c);
    for (let k = -5; k <= 5; k += 1.4) for (const sx of [-1.61, 1.61]) box(0.04, 0.8, 0.9, winM, sx, 2.5, k, c);
    for (const zz of [-5, 5]) for (const sx of [-1.2, 1.2]) box(0.3, 0.8, 1.6, dk, sx, 0.4, zz, c);
    if (loco) { box(3.0, 1.6, 2.4, new THREE.MeshLambertMaterial({ color: 0x8aa0b0 }), 0, 2.7, -6.2, c); const l = new THREE.PointLight(0xffe0a0, 1.4, 40); l.position.set(0, 2.5, -8); c.add(l); }
    cars.push(c);
  }
  // 最後一節車廂的梯子和燈
  for (let k = 0; k < 6; k++) box(0.6, 0.06, 0.06, dk, 1.1, 0.7 + k * 0.55, 0.05, g);
  const lamp = new THREE.PointLight(0xffd8a0, 0, 16); lamp.position.set(0, 5.5, -8); g.add(lamp);
  g.position.set(TX, 0, TR.z0); scene.add(g);
  g.traverse(o => { o.userData.noHit = true; });
  return { g, cars, lamp };
}

function buildWorld3(scene) {
  const real = scene; scene = new THREE.Group(); real.add(scene); W3.root = scene; scene.visible = false;
  // 雪地
  const snowTex = noiseTex([232, 238, 246], 0.06); snowTex.repeat.set(80, 300);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 1800), new THREE.MeshLambertMaterial({ map: snowTex }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(OX3, -0.01, -700); scene.add(ground);
  // ---- 直升機場 ----
  buildHeli(scene, OX3 - 9, 8);
  tent(scene, OX3 + 14, 6, 8, 6, [150, 156, 140]); tent(scene, OX3 + 14, -6, 8, 6, [150, 156, 140]);
  for (let i = 0; i < 5; i++) box(1.2, 0.8, 0.9, M('crate'), OX3 - 16, 0.4, 2 - i * 1.4, scene);
  W3.tank = buildT90(scene); W3.tank.g.position.set(OX3, 0, -32);
  W3.tankCol = addCollider(OX3, -32, 3.6, 7.6);
  // ---- 街道（蘇聯公寓） ----
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 270), new THREE.MeshLambertMaterial({ map: (() => { const t = noiseTex([200, 204, 210], 0.08); t.repeat.set(2, 40); return t; })() }));
  road.rotation.x = -Math.PI / 2; road.position.set(OX3, 0.02, -175); scene.add(road);
  const rr = mulberry32(318);
  for (const s of [-1, 1]) {
    let z = -45;
    while (z > ROAD_END + 10) {
      const d = 12 + rr() * 6, w = 14 + rr() * 8, h = 15 + rr() * 14;
      panelBlock(scene, OX3 + s * (11 + w / 2 + rr() * 3), z - d / 2, w, d, h, (rr() * 1e6) | 0);
      z -= d + 4 + rr() * 6;
    }
  }
  for (let i = 0; i < 14; i++) frozenCar(scene, OX3 + (rr() < 0.5 ? -1 : 1) * (4.5 + rr() * 2), -50 - rr() * 240, (rr() - 0.5) * 1.4, CAR_COLS[i % CAR_COLS.length]);
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const z = -50 - i * 21; box(0.2, 6, 0.2, solidMat(0x333333), OX3 + s * 8, 3, z, scene); box(1.2, 0.15, 0.3, solidMat(0x333333), OX3 + s * 7.5, 6, z, scene); }
  for (let i = 0; i < 30; i++) { const b = box(2 + rr() * 4, 0.5 + rr() * 0.6, 2 + rr() * 3, solidMat(0xf0f4f8), OX3 + (rr() - 0.5) * 18, 0.2, -50 - rr() * 240, scene); b.userData.noHit = true; }
  // ---- 火車站 ----
  const sq = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshLambertMaterial({ color: 0xc8ccd2 })); sq.rotation.x = -Math.PI / 2; sq.position.set(OX3, 0.02, ROAD_END - 20); scene.add(sq);
  // 月台（0.6 高，殭屍走得上來）
  const plat = box(10.4, 0.6, 115, M('concrete', [2, 20]), OX3 + 0.4, 0.3, -390, scene);
  addPlat(OX3 - 4.8, OX3 + 5.6, -332.5, -447.5, 0.6);
  box(0.3, 0.05, 115, solidMat(0xe8c020), OX3 + 5.3, 0.62, -390, scene);
  // 月台的雨棚
  for (let z = -340; z > -445; z -= 12) { box(0.3, 4, 0.3, solidMat(0x3c4a40), OX3 + 1, 2.6, z, scene); addCollider(OX3 + 1, z, 0.3, 0.3); }
  box(8, 0.3, 112, solidMat(0x3c5244), OX3 + 1, 4.7, -390, scene);
  // 車站大樓（俄羅斯風，有鐘塔）
  const sb = new THREE.MeshLambertMaterial({ map: noiseTex([226, 214, 190], 0.08, 16, (x, y) => (y % 6 === 0 ? [190, 178, 156] : null)) });
  box(12, 10, 100, sb, OX3 - 11, 5, -390, scene); addCollider(OX3 - 11, -390, 12, 100);
  box(13, 1.4, 101, solidMat(0x3e6a52), OX3 - 11, 10.7, -390, scene);
  box(6, 14, 6, sb, OX3 - 11, 7, -370, scene); box(6.6, 4, 6.6, solidMat(0x3e6a52), OX3 - 11, 15.6, -370, scene);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20), new THREE.MeshBasicMaterial({ map: textTex(64, 64, c => { c.fillStyle = '#f4f0e4'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 4; c.beginPath(); c.moveTo(32, 32); c.lineTo(32, 10); c.moveTo(32, 32); c.lineTo(48, 36); c.stroke(); }) }));
  clock.position.set(OX3 - 7.95, 11.5, -370); clock.rotation.y = Math.PI / 2; scene.add(clock);
  const doorM = solidMat(0x2a1e16); W3.doors = [];
  for (const z of [-360, -392, -424]) { box(0.2, 3, 2.4, doorM, OX3 - 4.95, 1.5, z, scene); W3.doors.push(new THREE.Vector3(OX3 - 4.4, 0.6, z)); }
  const nameT = textTex(512, 64, c => { c.fillStyle = '#3e6a52'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#f4e8c8'; c.font = 'bold 40px serif'; c.fillText('ВЛАДИВОСТОК', 90, 46); });
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.25), new THREE.MeshLambertMaterial({ map: nameT })); nm.position.set(OX3 - 4.95, 8.5, -392); nm.rotation.y = Math.PI / 2; scene.add(nm);
  // 天橋（跨過鐵軌）
  const fb = solidMat(0x5a6660);
  box(26, 0.4, 3, fb, OX3 + 10, 6.4, -405, scene);
  for (const s of [-1, 1]) box(26, 1, 0.15, fb, OX3 + 10, 7.1, -405 + s * 1.45, scene);
  for (const x of [OX3 + 3, OX3 + 22]) box(0.6, 6.4, 0.6, fb, x, 3.2, -405, scene);
  for (let i = 0; i < 10; i++) box(2.6, 0.25, 0.9, fb, OX3 + 2.5, 0.6 + i * 0.6, -395 - i * 0.95, scene);
  W3.stairFoot = new THREE.Vector3(OX3 + 2.5, 0.6, -394.5);
  W3.bridgeTop = new THREE.Vector3(OX3 + 6, 6.6, -405);
  // 鐵軌（從車站一路往西伯利亞）
  const railM = solidMat(0x4a4440), tieM = solidMat(0x5a4632);
  for (const tx of [TX, TX + 5]) {
    for (const s of [-0.72, 0.72]) box(0.12, 0.16, 1500, railM, tx + s, 0.1, -980, scene);
  }
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.1, 0.3), tieM, 1600), mx = new THREE.Matrix4();
  let n = 0; for (let z = -232; z > -1728 && n < 1600; z -= 1.9) { mx.makeTranslation(TX, 0.03, z); ties.setMatrixAt(n++, mx); mx.makeTranslation(TX + 5, 0.03, z); if (n < 1600) ties.setMatrixAt(n++, mx); }
  ties.count = n; scene.add(ties);
  // 另一條軌道上停著的貨車
  for (let i = 0; i < 4; i++) { box(3, 2.8, 12, solidMat([0x6a3a2a, 0x3a4a5a, 0x5a5a4a, 0x6a3a2a][i]), TX + 5, 1.8, -360 - i * 13, scene); addCollider(TX + 5, -360 - i * 13, 3, 12); }
  // 火車
  W3.train = buildTrain(scene);
  W3.trainCols = [0, 1, 2, 3, 4].map(i => addCollider(TX, TR.z0 - 7 - i * 15, 3.2, 14.2));
  // 雪原上的樹（車站以後）
  const nT = LOW ? 120 : 260;
  const trunk = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 1.8, 0.45), M('wood'), nT);
  const leafs = [new THREE.BoxGeometry(2.8, 1.1, 2.8), new THREE.BoxGeometry(2.0, 1.1, 2.0), new THREE.BoxGeometry(1.1, 1.1, 1.1)].map(gm => new THREE.InstancedMesh(gm, solidMat(0x2a4434), nT));
  const caps = [new THREE.BoxGeometry(2.6, 0.3, 2.6), new THREE.BoxGeometry(1.8, 0.3, 1.8), new THREE.BoxGeometry(0.9, 0.3, 0.9)].map(gm => new THREE.InstancedMesh(gm, solidMat(0xf6f9ff), nT));
  const tr = mulberry32(1918);
  for (let i = 0; i < nT; i++) {
    const z = -460 - tr() * 1200, s = tr() < 0.5 ? -1 : 1, x = TX + s * (12 + tr() * 90), k = 0.8 + tr() * 0.8;
    mx.makeScale(k, k, k).setPosition(x, 0.9 * k, z); trunk.setMatrixAt(i, mx);
    for (let j = 0; j < 3; j++) { mx.makeScale(k, k, k).setPosition(x, (1.9 + j * 1.05) * k, z); leafs[j].setMatrixAt(i, mx); mx.makeScale(k, k, k).setPosition(x, (2.5 + j * 1.05) * k, z); caps[j].setMatrixAt(i, mx); }
  }
  for (const m of [trunk, ...leafs, ...caps]) scene.add(m);
  // 遠山
  const mtM = new THREE.MeshPhongMaterial({ color: 0xe6ecf4, flatShading: true, shininess: 0 });
  for (let i = 0; i < 18; i++) { const z = -200 - i * 80, s = i % 2 ? 1 : -1; const c = new THREE.Mesh(new THREE.ConeGeometry(50 + (i * 37) % 40, 60 + (i * 53) % 50, 6), mtM); c.position.set(TX + s * (170 + (i * 29) % 60), 25, z); scene.add(c); }
  // 車站的探照燈（傍晚以後）
  for (const z of [-350, -400, -440]) { const l = new THREE.PointLight(0xfff0d0, 1.3, 34); l.position.set(OX3 + 1, 6, z); l.visible = false; scene.add(l); W3.night.push(l); }
}
function placeTrain() {
  W3.train.g.position.z = TR.z0;
  W3.trainCols.forEach((c, i) => { const cz = TR.z0 - 7 - i * 15; c.z0 = cz - 7.1; c.z1 = cz + 7.1; });
}
