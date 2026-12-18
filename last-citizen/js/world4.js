'use strict';
// ===================== 第四章的世界：蒙古大草原 =====================
const OX4 = 9000;
const CAMP = { x: OX4 + 20, z: -300 };   // 蒙古包營地
const W4 = { night: [] };
function H4(x, z) {
  const dx = x - OX4, dz = z;
  let h = Math.sin(dx * 0.018 + 1) * Math.cos(dz * 0.015) * 3 + Math.sin(dx * 0.045 + dz * 0.03) * 1.2 + Math.sin(dz * 0.06) * 0.4;
  // 空投點和營地附近比較平
  const f1 = Math.min(1, Math.hypot(dx, dz) / 40), f2 = Math.min(1, Math.hypot(x - CAMP.x, z - CAMP.z) / 60);
  h *= Math.min(f1, f2);
  // 遠處的山丘
  const r = Math.hypot(dx, dz + 250);
  if (r > 330) h += (r - 330) * 0.35;
  return h;
}

// ---- 馬 ----
function horseTex(base, spots, seed) {
  const r = mulberry32(seed);
  return pixTex(8, 8, () => (spots && r() < 0.22 ? mulC(spots[(r() * spots.length) | 0], 0.95 + r() * 0.1) : mulC(base, 0.9 + r() * 0.15)));
}
function buildHorse(opt = {}) {
  const g = new THREE.Group(), parts = [];
  const coat = new THREE.MeshLambertMaterial({ map: opt.tex || horseTex(opt.col || [120, 80, 50], null, opt.seed || 1) });
  const dark = new THREE.MeshLambertMaterial({ color: opt.mane || 0x2a1c14 });
  const add = (w, h, d, m, x, y, z, par) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); (par || g).add(b); parts.push(b); return b; };
  add(0.85, 0.9, 1.9, coat, 0, 1.45, 0);                     // 身體
  const neck = new THREE.Group(); neck.position.set(0, 1.7, -0.85); g.add(neck);
  const nk = add(0.45, 1.0, 0.5, coat, 0, 0.35, -0.15, neck); nk.rotation.x = 0.55;
  const head = new THREE.Group(); head.position.set(0, 0.85, -0.45); neck.add(head);
  const hd = add(0.4, 0.42, 0.9, coat, 0, 0, -0.3, head); hd.userData.head = true;
  add(0.12, 0.2, 0.1, coat, -0.13, 0.28, 0.05, head); add(0.12, 0.2, 0.1, coat, 0.13, 0.28, 0.05, head); // 耳朵
  const eyeM = new THREE.MeshBasicMaterial({ color: opt.eye || 0x111111 });
  add(0.42, 0.08, 0.08, eyeM, 0, 0.06, -0.2, head);
  add(0.1, 0.5, 0.75, dark, 0, 0.55, 0.05, neck).rotation.x = 0.55;   // 鬃毛
  const tail = add(0.14, 0.8, 0.14, dark, 0, 1.45, 1.05); tail.rotation.x = 0.5;
  const legs = [];
  for (const [x, z] of [[-0.28, -0.7], [0.28, -0.7], [-0.28, 0.7], [0.28, 0.7]]) {
    const lg = new THREE.Group(); lg.position.set(x, 1.05, z); g.add(lg);
    add(0.22, 1.05, 0.24, coat, 0, -0.52, 0, lg); add(0.24, 0.15, 0.26, dark, 0, -1.0, 0, lg);
    legs.push(lg);
  }
  if (opt.saddle) { // 馬鞍
    add(0.9, 0.15, 0.7, new THREE.MeshLambertMaterial({ color: opt.saddle }), 0, 1.95, -0.05);
    add(0.95, 0.4, 0.5, new THREE.MeshLambertMaterial({ color: 0xc83a2a }), 0, 1.7, -0.05);
  }
  return { g, parts, legs, neck, head };
}
function makeZombieHorse(seed) {
  // 殭屍馬：灰綠色的腐爛皮膚、露出肋骨、紅色眼睛
  const tex = pixTex(8, 8, (x, y) => { const r = hash3(x, y, seed); if (y >= 3 && y <= 5 && x % 2 === 0 && r < 0.7) return [226, 220, 200]; if (r < 0.12) return [110, 20, 20]; return mulC([96, 112, 84], 0.85 + r * 0.25); });
  const h = buildHorse({ tex, mane: 0x1c241a, eye: 0xff2a20, seed });
  h.g.rotation.order = 'YXZ';
  return h;
}
// 蒙古騎兵：穿蒙古袍、戴尖頂毛帽，拿彎刀（之後換 M4）
const DEEL = [[40, 70, 140], [130, 30, 40], [200, 120, 40], [40, 110, 90], [90, 50, 120]];
function makeRider(seed, leader) {
  const horse = buildHorse({ col: [[120, 80, 50], [60, 44, 34], [170, 140, 100], [220, 214, 200], [90, 60, 40]][seed % 5], mane: seed % 5 === 3 ? 0x888070 : 0x1e140e, saddle: 0x5a3420, seed });
  const skin = [[210, 160, 120], [196, 146, 106], [220, 172, 130]][seed % 3], deel = leader ? [150, 30, 30] : DEEL[seed % DEEL.length];
  const man = buildHuman({ skin, hair: [30, 24, 20], face: faceTex(skin, [40, 30, 20]), shirtTex: pixTex(8, 12, (x, y) => (y === 6 ? [220, 180, 60] : mulC(deel, 0.9 + hash3(x, y, seed) * 0.15))), pantsTex: pixTex(8, 12, (x, y) => (y > 8 ? [50, 36, 26] : mulC(deel, 0.85))) });
  const fur = new THREE.MeshLambertMaterial({ map: noiseTex([110, 84, 60], 0.25, 8) });
  box(0.6, 0.2, 0.6, fur, 0, 2.05, 0, man.g); const tip = box(0.3, 0.3, 0.3, new THREE.MeshLambertMaterial({ color: leader ? 0xc8a040 : deel[0] * 65536 + deel[1] * 256 + deel[2] }), 0, 2.25, 0, man.g); tip.rotation.y = 0.78;
  man.g.position.set(0, 1.25, 0.05); horse.g.add(man.g);
  man.legL.rotation.set(-1.3, 0, 0.35); man.legR.rotation.set(-1.3, 0, -0.35);
  const saber = buildSaberModel(); saber.scale.setScalar(1.7); saber.rotation.set(-1.2, 0, 0); saber.position.set(0, -0.65, -0.05); man.armR.add(saber);
  man.armR.rotation.x = -2.4; man.armL.rotation.x = -0.6;
  const gun = buildGunModel('m4'); gun.scale.setScalar(0.62); gun.rotation.y = Math.PI; gun.position.set(0.08, 1.36, 0.4); gun.visible = false; man.g.add(gun); man.gun = gun; man.gunKey = 'm4';
  return { horse, man, saber };
}

function ger(scene, x, z, r) {
  // 蒙古包：白色毛氈圓牆＋圓錐屋頂＋橘色木門
  const g = new THREE.Group(); g.position.set(x, H4(x, z), z); scene.add(g);
  const felt = new THREE.MeshLambertMaterial({ map: noiseTex([236, 232, 220], 0.08) });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.2, 14), felt); wall.position.y = 1.1; g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, 1.6, 14), felt); roof.position.y = 3.0; g.add(roof);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.25, 14), new THREE.MeshLambertMaterial({ color: 0x2a4a9a })); band.position.y = 1.9; g.add(band);
  box(1.0, 1.7, 0.2, solidMat(0xd86a20), 0, 0.85, r, g);
  addCollider(x, z, r * 1.6, r * 1.6);
}

function buildWorld4(scene) {
  const real = scene; scene = new THREE.Group(); real.add(scene); W4.root = scene; scene.visible = false;
  // 草原地形
  const S = LOW ? 70 : 120;
  const geo = new THREE.PlaneGeometry(900, 1000, S, S); geo.rotateX(-Math.PI / 2); geo.translate(OX4, 0, -250);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = H4(x, z); pos.setY(i, y);
    const v = hash3(Math.round(x / 3), Math.round(z / 3), 4) * 0.08, far = Math.hypot(x - OX4, z + 250) > 330;
    const c = far ? [0.5 + v, 0.52 + v, 0.42] : [0.46 + v, 0.62 + v, 0.28 + v * 0.5];
    cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
  W4.terrain = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0 }));
  scene.add(W4.terrain);
  // 遠山（藍灰色，有雪頂）
  const mt = new THREE.MeshPhongMaterial({ color: 0x8a9aa8, flatShading: true, shininess: 0 }), cap = new THREE.MeshPhongMaterial({ color: 0xf0f4f8, flatShading: true, shininess: 0 });
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU, R = 520 + (i * 37) % 80, x = OX4 + Math.cos(a) * R, z = -250 + Math.sin(a) * R, h = 90 + (i * 53) % 70;
    const m = new THREE.Mesh(new THREE.ConeGeometry(90, h, 6), mt); m.position.set(x, h / 2 - 10, z); scene.add(m);
    const c = new THREE.Mesh(new THREE.ConeGeometry(30, h * 0.33, 6), cap); c.position.set(x, h - 10 - h * 0.165 + 2, z); scene.add(c);
  }
  // 草叢和石頭
  const tufts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.35, 0.5), solidMat(0x6a8a3a), LOW ? 300 : 700), mx = new THREE.Matrix4(), tr = mulberry32(44);
  for (let i = 0; i < tufts.count; i++) { const x = OX4 + (tr() - 0.5) * 600, z = -250 + (tr() - 0.5) * 600; mx.makeTranslation(x, H4(x, z) + 0.15, z); tufts.setMatrixAt(i, mx); }
  scene.add(tufts);
  for (let i = 0; i < 30; i++) { const x = OX4 + (tr() - 0.5) * 500, z = -250 + (tr() - 0.5) * 500, s = 0.6 + tr() * 1.6; const b = box(s, s * 0.7, s * 1.2, solidMat(0x8a8680), x, H4(x, z) + s * 0.3, z, scene); b.rotation.y = tr() * 3; }
  // ---- 空投點：5 個貨箱＋降落傘 ----
  W4.crates = [];
  const cm = new THREE.MeshLambertMaterial({ map: textTex(64, 64, c => { c.fillStyle = '#4a5a34'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#2a3420'; c.lineWidth = 4; c.strokeRect(2, 2, 60, 60); c.fillStyle = '#e8e0b0'; c.font = 'bold 14px sans-serif'; c.fillText('M4 x10', 8, 28); c.fillText('U.S.', 18, 48); }) });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU, x = OX4 + Math.cos(a) * 5, z = Math.sin(a) * 5;
    box(1.6, 1.1, 1.1, cm, x, H4(x, z) + 0.55, z, scene).rotation.y = a;
    const chute = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.5), new THREE.MeshLambertMaterial({ color: i % 2 ? 0xe8e4d8 : 0x6a7a50, side: THREE.DoubleSide }));
    chute.position.set(x + Math.cos(a) * 3, 0.15, z + Math.sin(a) * 3); chute.rotation.set(-Math.PI / 2 + 0.1, 0, a); scene.add(chute);
    addCollider(x, z, 1.4, 1.4);
    W4.crates.push(new THREE.Vector3(x, 0, z));
  }
  // ---- 營地：蒙古包、營火、旗子 ----
  const gp = [[0, 0, 4], [12, -6, 3.5], [-12, -4, 3.5], [8, 12, 3], [-10, 12, 3.2], [22, 8, 3], [-22, 6, 3]];
  for (const [dx, dz, r] of gp) ger(scene, CAMP.x + dx, CAMP.z + dz, r);
  // 外圈再一圈蒙古包，草原上也散落幾個
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + 0.2, R = 34 + (i % 3) * 6; if (Math.sin(a) < -0.6) continue; ger(scene, CAMP.x + Math.cos(a) * R, CAMP.z + Math.sin(a) * R * 0.8 + 6, 2.8 + (i % 3) * 0.4); }
  for (const [x, z] of [[-90, -120], [110, -60], [-140, -260], [150, -330], [70, -420], [-60, 40]]) ger(scene, OX4 + x, z, 3.2);
  for (const [dx, dz] of [[0, 9], [-4, -14]]) {
    const x = CAMP.x + dx, z = CAMP.z + dz, y = H4(x, z);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; box(0.4, 0.3, 0.4, solidMat(0x666260), x + Math.cos(a) * 0.8, y + 0.15, z + Math.sin(a) * 0.8, scene); }
    const fire = new THREE.Group(); fire.position.set(x, y, z); scene.add(fire);
    for (let k = 0; k < 4; k++) { const b = box(0.4, 0.5, 0.4, new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff8a20 : 0xffd040 }), (Math.random() - 0.5) * 0.5, 0.3, (Math.random() - 0.5) * 0.5, fire); b.userData.noHit = true; }
    (W4.fires = W4.fires || []).push(fire);
  }
  // 營地的大旗（從很遠就看得到，當成路標）
  const fy = H4(CAMP.x, CAMP.z - 20);
  box(0.25, 14, 0.25, solidMat(0x5a3a20), CAMP.x, fy + 7, CAMP.z - 20, scene);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.6), new THREE.MeshLambertMaterial({ map: pixTex(9, 6, (x, y) => (x < 3 || x > 5 ? (x < 3 && y > 0 && y < 5 && x === 1 ? [240, 200, 60] : [200, 30, 40]) : [30, 80, 170])), side: THREE.DoubleSide }));
  flag.position.set(CAMP.x + 2.1, fy + 12.6, CAMP.z - 20); scene.add(flag); (W.flags = W.flags || []).push(flag);
  // 營地的炊煙
  W4.smoke = [];
  const sm = new THREE.MeshLambertMaterial({ color: 0xd8d8d8, transparent: true, opacity: 0.5, depthWrite: false });
  for (let k = 0; k < 10; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), sm); b.userData.noHit = true; b.userData.t = k / 10; scene.add(b); W4.smoke.push(b); }
  // 牛羊（營地旁邊）
  for (let i = 0; i < 8; i++) { const x = CAMP.x - 40 + (i % 4) * 3, z = CAMP.z + 20 + (i >> 2) * 3, y = H4(x, z); box(0.6, 0.55, 0.9, solidMat(0xf0ece0), x, y + 0.55, z, scene); box(0.35, 0.35, 0.35, solidMat(0x2a2a2a), x, y + 0.75, z - 0.55, scene); }
  // 玩家的馬
  const hh = buildHorse({ col: [86, 56, 36], saddle: 0x3a2414, seed: 77 });
  hh.g.position.set(OX4 + 8, H4(OX4 + 8, -8), -8); scene.add(hh.g);
  W4.horse = { ...hh, pos: hh.g.position, yaw: 0, phase: 0, usable: false };
}
function updateWorld4(dt, t) {
  if (W4.fires) W4.fires.forEach(f => f.children.forEach((b, i) => { b.scale.y = 1 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 1.6; b.position.y = b.scale.y * 0.25; }));
  if (W4.smoke) W4.smoke.forEach(b => { b.userData.t = (b.userData.t + dt * 0.04) % 1; const k = b.userData.t; b.position.set(CAMP.x + k * 12, H4(CAMP.x, CAMP.z) + 3 + k * 40, CAMP.z + 9); b.scale.setScalar(0.6 + k * 3); b.material.opacity = 0.5 * (1 - k); });
}

// ---- 騎馬 ----
function toggleMount() {
  const H = W4.horse; if (!H || !H.usable || !P.alive || ST.dialog || P.ride) return;
  if (P.mounted) {
    P.mounted = false; SFX.play('click'); H.neck.rotation.x = 0;
    const s = Math.sin(H.yaw), c = Math.cos(H.yaw);
    P.pos.x += c * 1.3; P.pos.z -= s * 1.3; // 從馬的右邊下來
    return;
  }
  if (P.pos.distanceTo(H.pos) > 3.5) return;
  P.mounted = true; P.pos.x = H.pos.x; P.pos.z = H.pos.z; SFX.tone(300, 200, 0.2, 'sawtooth', 0.08);
  if (ST.onMount) ST.onMount();
}
function updateMountedHorse(dt, moving, sp) {
  const H = W4.horse;
  H.pos.set(P.pos.x, H4(P.pos.x, P.pos.z), P.pos.z);
  if (moving) {
    // 馬頭轉向移動的方向
    const dx = P.pos.x - (H.lx ?? P.pos.x), dz = P.pos.z - (H.lz ?? P.pos.z);
    if (Math.hypot(dx, dz) > 0.001) { const ty = Math.atan2(-dx, -dz); H.yaw += Math.atan2(Math.sin(ty - H.yaw), Math.cos(ty - H.yaw)) * Math.min(1, dt * 8); }
    H.phase += dt * sp * 1.1;
    H.stepT = (H.stepT || 0) - dt * sp;
    if (H.stepT <= 0) { H.stepT = sp > 9 ? 3.2 : 4; SFX.noise(0.05, 0.18, 500); }
  }
  H.lx = P.pos.x; H.lz = P.pos.z;
  H.g.rotation.y = H.yaw;
  H.neck.rotation.x = -0.75; // 騎在馬上時把馬頭壓低，才不會擋住準星
  const k = moving ? (sp > 9 ? 0.9 : 0.5) : 0;
  H.legs.forEach((lg, j) => (lg.rotation.x = Math.sin(H.phase + (j % 3 === 0 ? 0 : Math.PI)) * k));
  H.g.position.y = H.pos.y + (moving ? Math.abs(Math.sin(H.phase)) * 0.12 : 0);
}
