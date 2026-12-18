'use strict';
// ===================== 第五章（和第四章結尾）的世界：中蒙邊境 → 管制區公路 → 萬里長城 → 天安門廣場 =====================
const OX5 = 12000;
const GW_Z = -520;          // 萬里長城的城門
const TAM_Z = -2000;        // 天安門廣場中心
const W5 = { night: [] };
function H5(x, z) {
  if (z < -1500) return 0;
  const d = Math.abs(x - OX5);
  return d < 14 ? 0 : Math.pow(d - 14, 1.2) * 0.12 + Math.sin(x * 0.03) * Math.cos(z * 0.02) * 2 * Math.min(1, (d - 14) / 20);
}
const CN_FLAG = () => pixTex(15, 10, (x, y) => ((x === 2 && y === 2) || (x >= 1 && x <= 3 && y === 2) || (x === 2 && y >= 1 && y <= 3) || (x === 5 && y === 1) || (x === 6 && y === 3) || (x === 6 && y === 5) || (x === 5 && y === 7) ? [255, 222, 0] : [222, 41, 16]));

// 中國解放軍：綠色數位迷彩、綠頭盔；士官戴大盤帽
function makeChinese(seed, style, gunKey) {
  const skins = [[226, 186, 150], [214, 172, 134], [232, 194, 160]], skin = skins[seed % 3];
  const dig = [[70, 96, 62], [110, 130, 86], [46, 62, 42], [150, 156, 120]];
  const camo = s => pixTex(8, 12, (x, y) => mulC(dig[(hash3(x, y, s) * 4) | 0], 0.95 + hash3(y, x, s) * 0.1));
  const h = buildHuman({ skin, hair: [26, 22, 20], face: faceTex(skin, [40, 30, 24]), shirtTex: camo(seed * 3 + 1), pantsTex: camo(seed * 3 + 2) });
  if (style === 'cnofficer') {
    const cm = solidMat(0x4a5a3a);
    box(0.58, 0.18, 0.6, cm, 0, 2.08, 0.02, h.g); box(0.56, 0.08, 0.56, solidMat(0xc02020), 0, 2.0, 0.02, h.g);
    box(0.5, 0.04, 0.22, solidMat(0x1e1e1e), 0, 1.98, 0.32, h.g); box(0.1, 0.1, 0.02, solidMat(0xe8c040), 0, 2.12, 0.32, h.g);
  } else {
    const hm = solidMat(0x56663e), helm = box(0.58, 0.28, 0.58, hm, 0, 1.98, 0, h.g); h.parts.push(helm);
    box(0.6, 0.06, 0.62, hm, 0, 1.86, 0.02, h.g);
    box(0.54, 0.5, 0.32, solidMat(0x3e4a30), 0, 1.15, 0, h.g);
  }
  box(0.27, 0.16, 0.27, new THREE.MeshLambertMaterial({ map: CN_FLAG() }), 0, -0.05, 0, h.armL);
  gunKey = gunKey || 'ak47';
  const gun = buildGunModel(gunKey); gun.scale.setScalar(0.62); gun.rotation.y = Math.PI; gun.position.set(0.08, 1.36, 0.4); h.g.add(gun);
  h.gun = gun; h.gunKey = gunKey;
  if (style === 'cnofficer') poseRest(h); else poseRifle(h);
  return h;
}

function cnRoof(scene, x, y, z, w, d, col) {
  // 中國式的屋頂：兩層、往外翹
  const m = solidMat(col || 0xd8a020);
  const a = box(w + 3, 0.6, d + 3, m, x, y, z, scene);
  const b = box(w + 1, 1.4, d + 1, m, x, y + 1, z, scene);
  const c = box(w - 2, 0.8, d - 2, m, x, y + 2.1, z, scene);
  box(w + 3.4, 0.25, 0.4, m, x, y + 0.4, z - (d + 3) / 2, scene); box(w + 3.4, 0.25, 0.4, m, x, y + 0.4, z + (d + 3) / 2, scene);
  return [a, b, c];
}

function buildWorld5(scene) {
  const real = scene; scene = new THREE.Group(); real.add(scene); W5.root = scene; scene.visible = false;
  // ---- 邊境和公路：黃土地＋遠山 ----
  const S = LOW ? 60 : 100;
  const geo = new THREE.PlaneGeometry(400, 700, S, S * 2); geo.rotateX(-Math.PI / 2); geo.translate(OX5, 0, -300);
  const p = geo.attributes.position, cols = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = H5(x, z); p.setY(i, y); const v = hash3(Math.round(x / 3), Math.round(z / 3), 8) * 0.06, road = Math.abs(x - OX5) < 5; const c = road ? [0.36, 0.36, 0.38] : [0.62 + v, 0.54 + v, 0.38 + v]; cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
  W5.terrain = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0 })); scene.add(W5.terrain);
  // 邊境檢查站
  const bz = -10;
  for (const s of [-1, 1]) { box(3, 3, 3, M('concrete'), OX5 + s * 8, 1.5, bz, scene); box(3.4, 0.4, 3.4, solidMat(0x3a5a3a), OX5 + s * 8, 3.2, bz, scene); }
  W5.barrier = box(12, 0.25, 0.25, new THREE.MeshLambertMaterial({ map: pixTex(8, 1, x => (x % 2 ? [240, 240, 240] : [200, 30, 30])) }), OX5, 1.1, bz, scene);
  box(0.3, 9, 0.3, solidMat(0x888888), OX5 - 11, 4.5, bz, scene);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshLambertMaterial({ map: CN_FLAG(), side: THREE.DoubleSide })); fl.position.set(OX5 - 9.4, 8, bz); scene.add(fl); (W.flags = W.flags || []).push(fl);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), new THREE.MeshBasicMaterial({ map: signTex('中華人民共和國　邊境檢查站', '#b01e1e', '#ffe060', 900, 144) }));
  sign.position.set(OX5, 5.6, bz + 1.6); sign.rotation.y = 0; scene.add(sign);
  box(16, 0.6, 3.4, M('concrete'), OX5, 5.0, bz, scene);
  W5.mtruck = buildTruck(scene); W5.mtruck.g.position.set(OX5 - 1, 0, 14);
  W5.apc = buildAPC(scene, { col: [74, 96, 64], mark: textTex(64, 64, c => { c.fillStyle = '#4a6040'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#d82a20'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 26; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.fill(); c.fillStyle = '#ffe060'; c.font = 'bold 12px sans-serif'; c.fillText('八一', 21, 37); }) });
  W5.apc.g.position.set(OX5 + 1, 0, -26); W5.apc.g.traverse(o => { o.userData.noHit = true; });
  // 公路兩邊：燒毀的車、坦克殘骸
  const rr = mulberry32(555);
  for (let i = 0; i < 14; i++) { const z = -60 - rr() * 420, s = rr() < 0.5 ? -1 : 1; const c = buildCar(0x3a3836, false); c.position.set(OX5 + s * (6 + rr() * 4), 0, z); c.rotation.y = rr() * 3; if (rr() < 0.3) { c.rotation.z = Math.PI / 2; c.position.y = 0.9; } scene.add(c); }
  for (let i = 0; i < 18; i++) { const z = -80 - i * 24, x = OX5 + (i % 2 ? 1 : -1) * (30 + rr() * 70); box(2, 0.6, 2, solidMat(0x2a2624), x, H5(x, z) + 0.3, z, scene); }
  // ---- 萬里長城 ----
  const brick = new THREE.MeshLambertMaterial({ map: noiseTex([150, 138, 112], 0.14, 16, (x, y) => (y % 4 === 0 || (x + (y >> 2) * 4) % 8 === 0 ? [112, 102, 84] : null)) });
  for (const s of [-1, 1]) {
    for (let k = 0; k < 14; k++) {
      const x = OX5 + s * (9 + k * 12), y = H5(x, GW_Z);
      box(12.2, 9, 7, brick, x, y + 2.5, GW_Z, scene);
      for (let c = -5; c <= 5; c += 2) box(1, 1.2, 0.8, brick, x + c, y + 7.6, GW_Z + 3.1, scene);
      if (k % 4 === 2) { box(7, 5, 9, brick, x, y + 9.5, GW_Z, scene); cnRoof(scene, x, y + 12.6, GW_Z, 6, 8, 0x5a4a3a); }
    }
    addCollider(OX5 + s * 90, GW_Z, 165, 7);
  }
  // 城門樓
  box(6, 3, 7, brick, OX5, 7.5, GW_Z, scene);
  box(16, 4, 7.4, M('concrete'), OX5, 9.5 + 1, GW_Z, scene);
  for (let c = -6; c <= 6; c += 3) box(0.6, 3, 0.6, solidMat(0xa02a20), OX5 + c, 13.5, GW_Z + 3, scene);
  cnRoof(scene, OX5, 15.5, GW_Z, 15, 7, 0x6a5040);
  W5.gateL = box(3, 6, 0.4, solidMat(0x5a2a1a), OX5 - 1.5, 3, GW_Z + 3.3, scene);
  W5.gateR = box(3, 6, 0.4, solidMat(0x5a2a1a), OX5 + 1.5, 3, GW_Z + 3.3, scene);
  W5.gateOpen = 1; // 一開始是開的
  // ---- 天安門廣場 ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 520), new THREE.MeshLambertMaterial({ map: (() => { const t = pixTex(16, 16, (x, y) => (x === 0 || y === 0 ? [150, 150, 146] : mulC([196, 194, 188], 0.95 + hash3(x, y, 2) * 0.08))); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(140, 170); return t; })() }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(OX5, 0.01, TAM_Z - 20); scene.add(ground);
  const ave = new THREE.Mesh(new THREE.PlaneGeometry(420, 22), M('asphalt', [60, 3])); ave.rotation.x = -Math.PI / 2; ave.position.set(OX5, 0.02, TAM_Z + 125); scene.add(ave);
  // 天安門城樓（北邊）
  const red = new THREE.MeshLambertMaterial({ map: noiseTex([170, 40, 34], 0.1) });
  const gz = TAM_Z + 150;
  box(100, 13, 20, red, OX5, 6.5, gz, scene); box(102, 1.2, 22, solidMat(0x8a8a86), OX5, 13.6, gz, scene);
  for (const dx of [-30, -15, 0, 15, 30]) box(dx === 0 ? 6 : 4.5, dx === 0 ? 8 : 6.5, 0.3, solidMat(0x2a1612), OX5 + dx, dx === 0 ? 4 : 3.25, gz - 10.1, scene);
  box(70, 8, 14, red, OX5, 18, gz, scene);
  for (let c = -32; c <= 32; c += 4) box(0.8, 8, 0.8, solidMat(0xb02a20), OX5 + c, 18, gz - 7.4, scene);
  cnRoof(scene, OX5, 22.6, gz, 70, 14); cnRoof(scene, OX5, 26.5, gz, 62, 10);
  addCollider(OX5, gz, 100, 20);
  for (const dx of [-12, 12]) { box(1.6, 10, 1.6, solidMat(0xe8e4dc), OX5 + dx, 5, gz - 18, scene); box(4, 0.6, 1, solidMat(0xe8e4dc), OX5 + dx, 9.5, gz - 18, scene); } // 華表
  // 金水橋前的欄杆
  box(80, 1, 0.5, solidMat(0xe8e4dc), OX5, 0.5, gz - 14, scene);
  // 人民英雄紀念碑（中間）
  box(16, 1.5, 16, solidMat(0xd8d4cc), OX5, 0.75, TAM_Z - 10, scene); box(10, 1.5, 10, solidMat(0xd8d4cc), OX5, 2.25, TAM_Z - 10, scene);
  box(4, 34, 2.4, solidMat(0xe0dcd4), OX5, 20, TAM_Z - 10, scene); box(5, 2, 3.4, solidMat(0xd8d4cc), OX5, 38, TAM_Z - 10, scene);
  addCollider(OX5, TAM_Z - 10, 16, 16);
  // 東西兩邊的大樓（列柱）
  for (const s of [-1, 1]) {
    const x = OX5 + s * 120;
    box(30, 26, 170, M('concrete', [6, 6]), x, 13, TAM_Z - 10, scene);
    for (let z = -80; z <= 80; z += 6) box(1.6, 22, 1.6, solidMat(0xe0dcd0), x - s * 16, 11, TAM_Z - 10 + z, scene);
    box(32, 1.6, 172, solidMat(0xc8c0a8), x, 26.8, TAM_Z - 10, scene);
  }
  // 升旗台＋國旗
  box(0.4, 30, 0.4, solidMat(0xcccccc), OX5, 15, TAM_Z + 112, scene);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshLambertMaterial({ map: CN_FLAG(), side: THREE.DoubleSide })); flag.position.set(OX5 + 4.7, 27, TAM_Z + 112); scene.add(flag); W.flags.push(flag);
  // 講台（北邊，面向南邊的方陣）
  box(12, 1.4, 6, solidMat(0x8a2a24), OX5, 0.7, TAM_Z + 82, scene);
  box(2, 1.3, 1, solidMat(0x6a1e1a), OX5, 2.05, TAM_Z + 80.5, scene);
  addCollider(OX5, TAM_Z + 82, 12, 6, -99, 1.3);
  addPlat(OX5 - 6, OX5 + 6, TAM_Z + 79, TAM_Z + 85, 1.4);
  W5.stage = new THREE.Vector3(OX5, 1.4, TAM_Z + 82);
  // 沙包防線（演講後就是防線）
  for (const [x, z, w, r] of [[-60, 60, 20, 0], [60, 60, 20, 0], [-40, -60, 24, 0], [40, -60, 24, 0], [-78, 10, 22, 1], [78, 10, 22, 1]]) {
    const n = Math.round(w / 1.2);
    for (let i = 0; i < n; i++) { const o = -w / 2 + i * 1.2; const bx = r ? x : x + o, bz = r ? z + o : z; box(1.2, 0.5, 0.7, M('sand'), OX5 + bx, 0.25, TAM_Z + bz, scene); box(1.2, 0.5, 0.7, M('sand'), OX5 + bx, 0.75, TAM_Z + bz, scene); }
  }
  W5.ammo = new THREE.Vector3(OX5 + 8, 0, TAM_Z + 70);
  box(1.2, 0.7, 0.8, M('crate'), OX5 + 8, 0.35, TAM_Z + 70, scene); box(1.2, 0.7, 0.8, M('crate'), OX5 + 9.4, 0.35, TAM_Z + 70, scene);
  // 遠方的北京：冒煙的高樓
  const sr = mulberry32(2008);
  for (let i = 0; i < (LOW ? 30 : 60); i++) {
    const a = sr() * TAU, R = 230 + sr() * 150, x = OX5 + Math.cos(a) * R, z = TAM_Z + Math.sin(a) * R, w = 16 + sr() * 20, h = 30 + sr() * 100;
    box(w, h, w, bldgMat((sr() * 4) | 0, w / 4, h / 4, sr() < 0.25), x, h / 2, z, scene);
  }
  W5.smoke = [];
  const smM = new THREE.MeshLambertMaterial({ color: 0x2a2a2c, transparent: true, opacity: 0.5, depthWrite: false });
  for (const [x, z] of [[-200, -150], [220, 80], [-160, 200], [180, -220], [40, -300]]) { const parts = []; for (let k = 0; k < 10; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 6), smM); b.userData.noHit = true; b.userData.t = k / 10; scene.add(b); parts.push(b); } W5.smoke.push({ x: OX5 + x, z: TAM_Z + z, parts }); }
}
function updateWorld5(dt, t) {
  for (const s of W5.smoke) for (const b of s.parts) { b.userData.t = (b.userData.t + dt * 0.03) % 1; const k = b.userData.t; b.position.set(s.x + k * 30, 10 + k * 110, s.z + Math.sin(k * 5) * 4); b.scale.setScalar(1 + k * 4); }
}
