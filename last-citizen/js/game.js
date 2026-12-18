'use strict';
// ===================== 遊戲主體：玩家、武器、殭屍 =====================
let renderer, scene, camera, vscene, vcam, snow;
const clock = { t: 0 };
const P = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, vy: 0, onGround: true, hp: 20, lastHurt: -99, control: false, look: true, bob: 0, alive: true, stepT: 0, ride: null, zMin: -9999, zMax: 9999, bounds: null, inv: [], sel: 0, onVehicle: false };
const GUN = { cd: 0, reload: 0, ads: false, adsK: 0, kick: 0, flash: 0, trigger: false, swap: 0, slash: 0, slashKind: 0 };
const IN = { keys: {}, mouseL: false, mouseR: false, locked: false, mx: 0, my: 0, touchMove: { x: 0, y: 0 }, touchFire: false, touchAds: false, touchJump: false };
const ST = { phase: 'title', paused: false, dialog: null, choice: null, lookAt: null, shake: 0, interact: null, fightOn: false, deadResolve: null, allowUnlock: false, wall: null, chapter: 1 };
const zombies = [], soldiers = [], tracers = [], particles = [];
let zombieHit = [], occluders = [];

// ---------- 武器 ----------
// 後座力整體減弱（玩家回饋：太強）；M-16 射速加快
const RECOIL_MUL = 0.45;
GUNS.m16.rate = 0.1;
GUNS.ak47.rate = 0.105;
// 第四章的新槍
GUNS.kar98k = { zh: 'Kar98k', dmg: 14, head: 30, rate: 1.05, bolt: 0.8, reload: 2.0, modes: ['semi'], mag: 5, snd: 'light50', spread: 0.002, recoil: 0.09, range: 180 };
GUNS.m4 = { zh: 'M4', dmg: 4.5, rate: 0.09, reload: 1.2, modes: ['auto', 'semi'], mag: 30, snd: 'm16', spread: 0.011, recoil: 0.024, range: 100 };
// 車頂機槍：用 MG-42 的模型和槍聲，子彈無限、傷害比較高
const TURRET = { zh: '車頂機槍', dmg: 6, rate: 0.09, reload: 0, modes: ['auto'], mag: Infinity, snd: 'mg42', spread: 0.02, recoil: 0.01, range: 140 };
const WEAP = {
  glock17: { id: 'glock17', zh: 'Glock 17', gun: 'glock17', mag: 20, reserve: 80, mode: 0 },
  m16: { id: 'm16', zh: 'M-16', gun: 'm16', mag: 35, reserve: 140, mode: 0 },
  ak47: { id: 'ak47', zh: 'AK-47', gun: 'ak47', mag: 35, reserve: 140, mode: 0 },
  knife: { id: 'knife', zh: 'M9 刺刀', melee: true, dmg: [7, 12], reach: [2.1, 2.4], arc: 0.55, multi: 1, T: [0.42, 0.75] },
  saber: { id: 'saber', zh: '蒙古彎刀', melee: true, dmg: [13, 22], reach: [2.9, 3.2], arc: 0.25, multi: 3, T: [0.45, 0.8] },
  kar98k: { id: 'kar98k', zh: 'Kar98k', gun: 'kar98k', mag: 5, reserve: 40, mode: 0 },
  m4: { id: 'm4', zh: 'M4', gun: 'm4', mag: 30, reserve: 180, mode: 0 },
  turret: { id: 'turret', zh: '車頂機槍', gun: 'mg42', inf: true, mag: Infinity, reserve: Infinity, mode: 0 },
};
const gunStats = w => (w.id === 'turret' ? TURRET : GUNS[w.gun]);
const curW = () => WEAP[P.inv[P.sel]];
const hasWeapon = () => P.inv.length > 0;
function giveWeapon(id) { if (!P.inv.includes(id)) P.inv.push(id); }
function selectWeapon(i) {
  if (i < 0 || i >= P.inv.length || i === P.sel) return;
  P.sel = i; GUN.reload = 0; GUN.swap = 1; GUN.slash = 0; SFX.play('mode');
}
function resetAmmo() { WEAP.glock17.mag = 20; WEAP.glock17.reserve = 80; WEAP.m16.mag = 35; WEAP.m16.reserve = 140; WEAP.ak47.mag = 35; WEAP.ak47.reserve = 140; WEAP.kar98k.mag = 5; WEAP.kar98k.reserve = 40; WEAP.m4.mag = 30; WEAP.m4.reserve = 180; GUN.reload = 0; }
function refillAmmo() { WEAP.glock17.reserve = 120; WEAP.m16.reserve = 210; WEAP.ak47.reserve = 210; WEAP.kar98k.reserve = 60; WEAP.m4.reserve = 240; SFX.play('reload'); toast('子彈補滿了'); }

// ---------- 等待工具（跟著遊戲時間走，暫停時也會停） ----------
const waiters = [], conds = [];
const wait = s => new Promise(r => waiters.push({ t: s, r }));
const waitUntil = fn => new Promise(r => conds.push({ fn, r }));

// ---------- 地面（地形＋平台，例如城牆走道） ----------
const PLATS = [];
function addPlat(x0, x1, z0, z1, y) { const p = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y }; PLATS.push(p); return p; }
function groundAt(x, z, y) {
  let g = H(x, z);
  for (const p of PLATS) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && p.y <= (y == null ? 1e9 : y + 0.7) && p.y > g) g = p.y;
  return g;
}

// ===================== 初始化 =====================
function init() {
  renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: !LOW });
  renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 0.75 : 1.5));
  renderer.setSize(innerWidth, innerHeight);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 1200);
  camera.rotation.order = 'YXZ';
  vscene = new THREE.Scene(); vcam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.01, 10);
  vscene.add(new THREE.AmbientLight(0xffffff, 0.75)); const dl = new THREE.DirectionalLight(0xffffff, 0.5); dl.position.set(1, 2, 1); vscene.add(dl);
  W.vAmb = vscene.children[0];
  buildWorld(scene);
  buildWorld2(scene);
  buildWorld3(scene);
  buildWorld4(scene);
  buildWorld5(scene);
  snow = buildSnow(scene);
  const occ = root => { const L = []; root.traverse(o => { if (o.isMesh && o !== W.terrain && !o.isInstancedMesh && o.geometry.type === 'BoxGeometry' && !o.userData.noHit) L.push(o); }); return L; };
  W.occ1 = [W.terrain, ...occ(W.root1)]; W.occ2 = occ(W2.root); W.occ3 = occ(W3.root); W.occ4 = [W4.terrain, ...occ(W4.root)]; W.occ5 = [W5.terrain, ...occ(W5.root)];
  occluders = W.occ1;
  buildViewmodel();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); vcam.aspect = camera.aspect; vcam.updateProjectionMatrix(); });
  setupInput();
  P.pos.set(pathX(-60) + 2, H(pathX(-60), -60) + 6, -60); P.yaw = Math.PI * 0.95; P.pitch = 0.05;
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); render(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function setChapterWorld(n) {
  W.root1.visible = n === 1; W2.root.visible = n === 2; W3.root.visible = n === 3; W4.root.visible = n === 4; W5.root.visible = n === 5;
  occluders = [null, W.occ1, W.occ2, W.occ3, W.occ4, W.occ5][n];
}
// ---- 天氣和光線 ----
function setAtmos(k) {
  const A = {
    snow: { bg: 0xc8d4e0, fog: [25, LOW ? 120 : 170], hemi: 0.75, sun: 0.55, part: [0xffffff, 0.12, 1], vm: 0.75 },
    dusk: { bg: 0x8a7d78, fog: [30, LOW ? 150 : 230], hemi: 0.6, sun: 0.5, part: [0x8a8a8a, 0.09, 0.35], vm: 0.7, sunCol: 0xffb070 },
    night: { bg: 0x070a12, fog: [15, LOW ? 90 : 130], hemi: 0.32, sun: 0.12, part: [0x555555, 0.08, 0.3], vm: 0.4, sunCol: 0x8090c0 },
    blizzard: { bg: 0xd2d9e2, fog: [12, LOW ? 110 : 150], hemi: 0.8, sun: 0.4, part: [0xffffff, 0.14, 1.8], vm: 0.8 },
    dusk3: { bg: 0x6c6478, fog: [14, LOW ? 100 : 130], hemi: 0.5, sun: 0.35, part: [0xe8e8f0, 0.12, 1.2], vm: 0.6, sunCol: 0xffa070 },
    night3: { bg: 0x0a1020, fog: [12, LOW ? 80 : 110], hemi: 0.3, sun: 0.18, part: [0xc8d0e0, 0.11, 1.4], vm: 0.45, sunCol: 0x9fb4e0 },
    steppe: { bg: 0x8ec4ee, fog: [60, LOW ? 260 : 380], hemi: 0.95, sun: 0.85, part: null, vm: 0.85, sunCol: 0xfff4e0 },
    sunset4: { bg: 0xe8a070, fog: [50, LOW ? 240 : 340], hemi: 0.7, sun: 0.7, part: null, vm: 0.75, sunCol: 0xffa060 },
    border: { bg: 0xcab89a, fog: [50, LOW ? 240 : 330], hemi: 0.85, sun: 0.75, part: null, vm: 0.8, sunCol: 0xffe0b0 },
    beijing: { bg: 0xb4a690, fog: [40, LOW ? 240 : 320], hemi: 0.75, sun: 0.6, part: null, vm: 0.75, sunCol: 0xffd0a0 },
    dawn: { bg: 0xb0a4a8, fog: [30, LOW ? 150 : 230], hemi: 0.65, sun: 0.6, part: [0x9a9a9a, 0.09, 0.3], vm: 0.75, sunCol: 0xffc090 },
  }[k];
  scene.background.setHex(A.bg); scene.fog.color.setHex(A.bg); scene.fog.near = A.fog[0]; scene.fog.far = A.fog[1];
  W.hemi.intensity = A.hemi; W.sun.intensity = A.sun; W.sun.color.setHex(A.sunCol || 0xffffff);
  snow.visible = !!A.part;
  if (A.part) { snow.material.color.setHex(A.part[0]); snow.material.size = A.part[1]; snow.userData.speed = A.part[2]; }
  W.vAmb.intensity = A.vm;
  if (W.night) W.night.forEach(o => (o.visible = k === 'night'));
  if (W3.night) W3.night.forEach(o => (o.visible = k === 'night3' || k === 'dusk3'));
  ST.atmos = k; ST.baseFar = A.fog[1];
}

// ===================== 第一人稱的手和武器 =====================
const GUN_VM_SCALE = 0.4;
let vm, vmArm, vmArm2;
const vmModels = {};
function placeArm(mesh, hand, dir) {
  const d = dir.clone().normalize();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
  mesh.position.copy(hand).addScaledVector(d, -0.34 * mesh.scale.y); // 手掌剛好握在槍上
}
const ARM_TEX = {
  plain: pixTex(8, 24, (x, y) => (y < 20 ? mulC([46, 58, 86], 0.9 + hash3(x, y, 2) * 0.16) : y < 21 ? [30, 36, 52] : mulC([226, 184, 150], 0.94 + hash3(x, y, 5) * 0.1))),
  // 美軍迷彩袖子＋黑色戰術手套
  camo: pixTex(8, 24, (x, y) => { if (y >= 20) return mulC([34, 34, 36], 0.9 + hash3(x, y, 8) * 0.2); const r = hash3(x >> 1, y >> 1, 11); return mulC(r < 0.3 ? [112, 100, 70] : r < 0.5 ? [92, 106, 76] : r < 0.6 ? [70, 60, 46] : [160, 148, 114], 0.92 + hash3(x, y, 3) * 0.12); }),
};
let armMat;
function setArms(k) { armMat.map = ARM_TEX[k]; armMat.needsUpdate = true; }
function buildKnifeModel() {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0xb8bcc4 }), dark = new THREE.MeshLambertMaterial({ color: 0x1e1e20 });
  const add = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  add(0.012, 0.045, 0.19, steel, 0, 0.005, -0.155);        // 刀身
  add(0.013, 0.02, 0.05, steel, 0, 0.02, -0.265);          // 刀尖
  add(0.006, 0.01, 0.14, new THREE.MeshLambertMaterial({ color: 0x70747c }), 0.007, 0.018, -0.15); // 血槽
  add(0.03, 0.06, 0.015, dark, 0, 0, -0.055);              // 護手
  add(0.026, 0.035, 0.11, dark, 0, -0.005, 0.01);          // 握把
  add(0.03, 0.04, 0.02, steel, 0, -0.005, 0.07);           // 柄尾
  return g;
}
function buildSaberModel() {
  // 蒙古彎刀：彎彎的刀身（好幾段斜的方塊）、金色護手、皮革握把
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0xc8ccd4 }), gold = new THREE.MeshLambertMaterial({ color: 0xc8a040 }), lea = new THREE.MeshLambertMaterial({ color: 0x5a3420 });
  const add = (w, h, d, m, x, y, z, rx) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx || 0; g.add(b); return b; };
  for (let i = 0; i < 6; i++) add(0.012, 0.05, 0.15, steel, 0, 0.012 + i * i * 0.006, -0.1 - i * 0.1, -0.06 - i * 0.07);
  add(0.012, 0.03, 0.06, steel, 0, 0.24, -0.71, -0.5);
  add(0.09, 0.03, 0.03, gold, 0, 0, -0.04); add(0.03, 0.03, 0.02, gold, 0, 0.03, -0.04);
  add(0.028, 0.034, 0.13, lea, 0, -0.004, 0.04);
  add(0.035, 0.04, 0.03, gold, 0, -0.004, 0.12);
  return g;
}
function buildViewmodel() {
  vm = new THREE.Group(); vscene.add(vm);
  armMat = new THREE.MeshLambertMaterial({ map: ARM_TEX.plain });
  vmArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.24), armMat); vmArm2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.75, 0.22), armMat);
  vmArm.scale.set(0.6, 0.9, 0.6); vmArm2.scale.set(0.6, 0.9, 0.6);
  for (const [id, key] of [['glock17', 'glock17'], ['m16', 'm16'], ['ak47', 'ak47'], ['kar98k', 'kar98k'], ['m4', 'm4'], ['turret', 'mg42']]) {
    const grp = new THREE.Group(), gm = buildGunModel(key); grp.add(gm); grp.userData.gun = gm; grp.scale.setScalar(GUN_VM_SCALE * (id === 'turret' ? 1.25 : 1));
    grp.visible = false; vm.add(grp); vmModels[id] = grp;
  }
  const kn = new THREE.Group(), km = buildKnifeModel(); km.scale.setScalar(1.6); kn.add(km); kn.visible = false; vm.add(kn); vmModels.knife = kn;
  const sb = new THREE.Group(), sm = buildSaberModel(); sm.scale.setScalar(0.85); sb.add(sm); sb.visible = false; vm.add(sb); vmModels.saber = sb;
  vm.add(vmArm, vmArm2);
  vm.visible = false;
}
const VM_YOFF = { glock17: 2.3, m16: 3.2, ak47: 2.3, kar98k: 2.3, m4: 3.45, turret: 2.3 }, VM_FZ = { glock17: -0.5, m16: -9, ak47: -9, kar98k: -10, m4: -8, turret: -9 };
function animViewmodel(dt) {
  const w = curW();
  vm.visible = !!w && P.alive && (!P.ride || P.control) && ST.phase !== 'end' && !(ST.dialog && !P.control) && !ST.doc;
  if (!vm.visible) return;
  for (const k in vmModels) vmModels[k].visible = k === w.id;
  const moving = P.control && P.onGround && P.moving;
  const bx = moving ? Math.sin(P.bob) * 0.025 : 0, by = moving ? -Math.abs(Math.cos(P.bob)) * 0.02 : 0;
  GUN.swap = Math.max(0, GUN.swap - dt * 2.5);
  vm.position.set(bx, by - GUN.swap * 1.2, 0); vm.rotation.set(0, 0, 0);
  GUN.adsK += ((GUN.ads ? 1 : 0) - GUN.adsK) * Math.min(1, dt * 14);
  const a = GUN.adsK;
  if (w.melee) {
    const kn = vmModels[w.id];
    vmArm2.visible = false;
    let s = 0, k = 0;
    if (GUN.slash > 0) { const T = w.T[GUN.slashKind]; s = 1 - GUN.slash / T; k = Math.sin(s * Math.PI); }
    if (w.id === 'saber') k *= 1.3; // 彎刀揮得比較大
    if (GUN.slashKind === 0) { kn.position.set(0.24 - k * 0.26, -0.2 + k * 0.06, -0.42 - k * 0.08); kn.rotation.set(0.35 - k * 0.2, 0.25 - k * 0.9, -0.4 + k * 1.3); }
    else { kn.position.set(0.16 - k * 0.08, -0.2 + k * 0.04, -0.36 - k * 0.3); kn.rotation.set(0.25 + k * 0.2, 0.15, -0.3); }
    placeArm(vmArm, new THREE.Vector3(kn.position.x + 0.005, kn.position.y - 0.01, kn.position.z + 0.03), new THREE.Vector3(-0.3 - k * 0.3, 0.5, -0.8));
    return;
  }
  vmArm2.visible = true;
  const gm = vmModels[w.id], gun = gm.userData.gun, G = gunStats(w);
  const yOff = VM_YOFF[w.id], sc = gm.scale.x;
  gm.position.set(lerp(0.17, 0, a), lerp(-0.16, -yOff / 16 * sc - 0.004, a), lerp(-0.4, -0.3, a) + GUN.kick * 0.04 + (w.id === 'turret' ? 0.05 : 0));
  gm.rotation.set(GUN.kick * 0.08, 0, 0);
  const mags = gun.userData.mag, base = gun.userData.magBase;
  if (GUN.reload > 0) {
    const r = 1 - GUN.reload / G.reload, k = Math.sin(r * Math.PI);
    gm.rotation.z = k * 0.6; gm.rotation.x = -k * 0.3; gm.position.y -= k * 0.08;
    mags.forEach((m, i) => { m.position.copy(base[i]); m.position.y -= (r < 0.5 ? r * 2 : (1 - r) * 2) * 0.5; m.visible = r < 0.35 || r > 0.55; });
  } else mags.forEach((m, i) => { m.position.copy(base[i]); m.visible = true; });
  if (G.bolt && GUN.cd > 0) { const b = gun.userData.bolt, k = Math.sin(clamp(1 - GUN.cd / G.rate, 0, 1) * Math.PI); b.forEach(m => (m.position.z = (-1 + k * 3) / 16)); gm.rotation.z += k * 0.25; }
  const gp = gm.position;
  placeArm(vmArm, new THREE.Vector3(gp.x + 0.01, gp.y - 0.05, gp.z + 0.04), new THREE.Vector3(lerp(-0.25, -0.1, a), 0.55, -0.8));
  placeArm(vmArm2, new THREE.Vector3(gp.x - 0.01, gp.y - 0.035, gp.z + VM_FZ[w.id] / 16 * sc + (GUN.reload > 0 ? 0.1 : 0)), new THREE.Vector3(lerp(0.6, 0.7, a), 0.5, -0.6));
  vm.position.multiplyScalar(1 - a * 0.8);
  if (!gun.userData.flash) { gun.userData.flash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: 0xffd060 })); gun.add(gun.userData.flash); gun.userData.flash.position.copy(gun.userData.muzzle); }
  const f = gun.userData.flash; f.visible = GUN.flash > 0; f.rotation.z = Math.random() * 3; f.scale.setScalar(1 + Math.random());
}
function muzzleWorld() {
  const w = curW(), gm = vmModels[w.id];
  if (!gm || !gm.userData.gun) return camera.position.clone();
  const g = gm.userData.gun, v = g.userData.muzzle.clone();
  vm.updateMatrixWorld(true); g.localToWorld(v);
  vcam.updateMatrixWorld(); v.applyMatrix4(vcam.matrixWorldInverse); v.applyMatrix4(camera.matrixWorld);
  return v;
}

// ===================== 輸入 =====================
function setupInput() {
  const cv = $('cv');
  addEventListener('keydown', e => {
    if (e.repeat) return;
    IN.keys[e.code] = true;
    SFX.init();
    if (ST.doc) { closeDoc(); return; }
    if (ST.choice) { if (e.code === 'Digit1' || e.code === 'KeyA') pickChoice(0); if (e.code === 'Digit2' || e.code === 'KeyB') pickChoice(1); return; }
    if (ST.dialog && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) { advanceDialog(); return; }
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyE') doInteract();
    if (e.code === 'KeyB') switchMode();
    if (/^Digit[1-4]$/.test(e.code)) { if (P.inv[0] !== 'turret') selectWeapon(+e.code.slice(5) - 1); }
    if (e.code === 'KeyF') toggleMount();
  });
  addEventListener('keyup', e => { IN.keys[e.code] = false; });
  addEventListener('wheel', e => { if (!P.control || P.inv.length < 2 || P.inv[0] === 'turret') return; selectWeapon((P.sel + (e.deltaY > 0 ? 1 : -1) + P.inv.length) % P.inv.length); });
  cv.addEventListener('mousedown', e => {
    SFX.init();
    if (IS_TOUCH) return;
    if (ST.doc) { closeDoc(); return; }
    if (!IN.locked && ST.phase !== 'title' && !ST.choice) { lockPointer(); if (!ST.dialog) return; }
    if (e.button === 0) { if (ST.dialog) advanceDialog(); else IN.mouseL = true; }
    if (e.button === 2) IN.mouseR = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) IN.mouseL = false; if (e.button === 2) IN.mouseR = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => { if (IN.locked) { IN.mx += e.movementX; IN.my += e.movementY; } });
  document.addEventListener('pointerlockchange', () => {
    IN.locked = document.pointerLockElement === cv;
    if (!IN.locked) { IN.mouseL = IN.mouseR = false; }
    const playing = ST.phase !== 'title' && ST.phase !== 'end' && !ST.choice && !ST.allowUnlock && !$('dead').classList.contains('on');
    ST.paused = !IN.locked && playing && !IS_TOUCH;
    $('pause').classList.toggle('on', ST.paused);
  });
  $('pause').addEventListener('click', () => lockPointer());
  $('dlg').addEventListener('click', () => { if (IS_TOUCH) advanceDialog(); });
  $('doc').addEventListener('click', () => closeDoc());
  if (IS_TOUCH) setupTouch();
}
function lockPointer() { if (IS_TOUCH) return; try { const r = $('cv').requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } }
function setupTouch() {
  document.body.classList.add('touch');
  const joy = $('joy'), knob = $('knob');
  let joyId = null, lookId = null, lx = 0, ly = 0, jx = 0, jy = 0;
  const cv = $('cv');
  joy.addEventListener('touchstart', e => { const t = e.changedTouches[0]; joyId = t.identifier; const r = joy.getBoundingClientRect(); jx = r.left + r.width / 2; jy = r.top + r.height / 2; e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchstart', e => { SFX.init(); const t = e.changedTouches[0]; if (ST.doc) { closeDoc(); return; } if (ST.dialog) { advanceDialog(); return; } lookId = t.identifier; lx = t.clientX; ly = t.clientY; e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) { let dx = t.clientX - jx, dy = t.clientY - jy; const l = Math.hypot(dx, dy), m = 50; if (l > m) { dx *= m / l; dy *= m / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; IN.touchMove.x = dx / m; IN.touchMove.y = dy / m; }
      if (t.identifier === lookId) { IN.mx += (t.clientX - lx) * 2.2; IN.my += (t.clientY - ly) * 2.2; lx = t.clientX; ly = t.clientY; }
    }
  }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === joyId) { joyId = null; knob.style.transform = ''; IN.touchMove.x = IN.touchMove.y = 0; } if (t.identifier === lookId) lookId = null; } };
  addEventListener('touchend', end); addEventListener('touchcancel', end);
  const btn = (id, down, up) => { const b = $(id); b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); SFX.init(); down(); }, { passive: false }); b.addEventListener('touchend', e => { e.preventDefault(); if (up) up(); }); };
  btn('tFire', () => { if (ST.dialog) advanceDialog(); else IN.touchFire = true; }, () => { IN.touchFire = false; });
  btn('tAds', () => { if (curW() && curW().melee) { meleeAttack(1); return; } IN.touchAds = !IN.touchAds; $('tAds').classList.toggle('act', IN.touchAds); });
  btn('tReload', () => startReload());
  btn('tUse', () => { if (ST.dialog) advanceDialog(); else doInteract(); });
  btn('tJump', () => { IN.touchJump = true; }, () => { IN.touchJump = false; });
  btn('tSwap', () => { if (P.inv.length > 1 && P.inv[0] !== 'turret') selectWeapon((P.sel + 1) % P.inv.length); });
  btn('tMode', () => switchMode());
  btn('tHorse', () => toggleMount());
}

// ===================== 介面 =====================
function setObj(t) { $('obj').innerHTML = t ? '<b>目標</b>　' + t : ''; }
let toastT = 0;
function toast(t, s = 3) { $('toast').textContent = t; $('toast').classList.add('on'); toastT = s; }
function fadeTo(v, s = 1) { const f = $('fade'); f.style.transition = `opacity ${s}s`; f.style.opacity = v; return wait(s); }
function say(name, text, opt = {}) {
  return new Promise(res => {
    const d = $('dlg'); d.classList.add('on');
    $('dname').textContent = name; $('dname').className = opt.cls || (name === '你' || name === '萊恩' ? 'me' : '');
    $('dtext').textContent = '';
    const voiced = (typeof VO !== 'undefined') && VO.play(text);
    ST.dialog = { text, shown: 0, res, done: false, auto: opt.auto, voiced };
  });
}
function advanceDialog() {
  const d = ST.dialog; if (!d) return;
  if (d.shown < d.text.length) { d.shown = d.text.length; $('dtext').textContent = d.text; return; }
  ST.dialog = null; $('dlg').classList.remove('on'); SFX.play('click');
  if (d.voiced && typeof VO !== 'undefined') VO.stop();
  d.res();
}
function updateDialog(dt) {
  const d = ST.dialog; if (!d) return;
  if (d.shown < d.text.length) {
    const before = Math.floor(d.shown);
    d.shown = Math.min(d.text.length, d.shown + dt * 32);
    if (Math.floor(d.shown) > before) { $('dtext').textContent = d.text.slice(0, Math.floor(d.shown)); if (!d.voiced && Math.floor(d.shown) % 3 === 0) SFX.tone(700, 650, 0.02, 'square', 0.03); }
  } else if (d.auto != null) { if (!(d.voiced && VO.busy())) d.auto -= dt; if (d.auto <= 0) advanceDialog(); }
  $('dmore').style.visibility = d.shown >= d.text.length ? 'visible' : 'hidden';
}
function choose(opts) {
  return new Promise(res => {
    ST.choice = { res }; ST.allowUnlock = true;
    if (document.pointerLockElement) document.exitPointerLock();
    const c = $('choices'); c.innerHTML = '';
    opts.forEach((o, i) => { const b = document.createElement('button'); b.innerHTML = `<span>${'AB'[i]}</span>${o}`; b.onclick = () => pickChoice(i); c.appendChild(b); });
    c.classList.add('on');
  });
}
function pickChoice(i) {
  const c = ST.choice; if (!c || i >= $('choices').children.length) return;
  ST.choice = null; $('choices').classList.remove('on'); SFX.play('click');
  lockPointer(); setTimeout(() => { ST.allowUnlock = false; }, 300);
  c.res(i);
}
// 文件（彩蛋的病歷）
function showDoc(html) { return new Promise(r => { $('docp').innerHTML = html; $('doc').classList.add('on'); ST.doc = r; P.control = false; }); }
function closeDoc() { if (!ST.doc) return; const r = ST.doc; ST.doc = null; $('doc').classList.remove('on'); P.control = true; SFX.play('click'); r(); }
function updateHud() {
  const w = curW();
  $('ammo').style.display = w ? '' : 'none';
  if (w) {
    let mode = '';
    if (w.gun && !w.inf) { const G = gunStats(w); if (G.modes.length > 1) mode = `<i>${MODE_ZH[G.modes[w.mode]]}</i>`; }
    const slots = P.inv.length > 1 ? `<div class="slots">${P.inv.map((id, i) => `<span class="${i === P.sel ? 'on' : ''}">${i + 1} ${WEAP[id].zh}</span>`).join('')}</div>` : '';
    $('ammo').innerHTML = slots + (w.melee ? `<small>${w.zh}</small><b>⚔</b>` : w.inf ? `<small>${w.zh}</small><b>∞</b>` : `<small>${w.zh} ${mode}</small><b>${GUN.reload > 0 ? '…' : w.mag}</b> / ${w.reserve}`);
  }
  $('hpbar').style.width = (P.hp / 20 * 100) + '%';
  $('hp').style.display = ST.fightOn || P.hp < 20 ? '' : 'none';
  $('wallhp').style.display = ST.wall ? '' : 'none';
  if (ST.wall) $('wallbar').style.width = Math.max(0, ST.wall.hp / ST.wall.max * 100) + '%';
  $('cross').style.display = w && P.control && !GUN.ads && !ST.dialog ? '' : 'none';
  $('vig').style.opacity = Math.max(0, (1 - P.hp / 20) * 0.8 - 0.1) + Math.max(0, P.hurtFx || 0);
  $('prompt').textContent = ST.interact && P.control && !ST.dialog ? (IS_TOUCH ? '點「E」' : '按 E ') + ST.interact.text : '';
  $('tUse').style.opacity = ST.interact ? 1 : 0.35;
  $('tSwap').style.display = P.inv.length > 1 && P.inv[0] !== 'turret' ? '' : 'none';
  $('tMode').style.display = w && w.id === 'm16' ? '' : 'none';
  $('tAds').textContent = w && w.melee ? '刺' : '瞄準';
  $('tHorse').style.display = typeof W4 !== 'undefined' && W4.horse && (P.mounted || (W4.horse.usable && P.pos.distanceTo(W4.horse.pos) < 3.5)) ? '' : 'none';
  $('tHorse').textContent = P.mounted ? '下馬' : '上馬';
}
function hitmarker(head) { const h = $('hitm'); h.classList.remove('on', 'head'); void h.offsetWidth; h.classList.add('on'); if (head) h.classList.add('head'); }

// ===================== 槍和刀 =====================
function switchMode() {
  const w = curW(); if (!w || !w.gun || w.inf) return;
  const G = gunStats(w); if (G.modes.length < 2) return;
  w.mode = (w.mode + 1) % G.modes.length; SFX.play('mode'); toast('射擊模式：' + MODE_ZH[G.modes[w.mode]], 1.5);
}
function startReload() {
  const w = curW(); if (!w || w.melee || w.inf || GUN.reload > 0 || !P.control) return;
  const G = gunStats(w);
  if (w.mag >= G.mag) return;
  if (w.reserve <= 0) { toast('沒有子彈了！去彈藥箱拿'); SFX.play('empty'); return; }
  GUN.reload = G.reload; SFX.play('reload');
}
function fire() {
  const w = curW(), G = gunStats(w);
  if (GUN.reload > 0 || GUN.cd > 0) return;
  if (!w.inf && w.mag <= 0) { SFX.play('empty'); startReload(); GUN.trigger = true; return; }
  if (!w.inf) w.mag--;
  GUN.cd = G.rate; GUN.flash = 0.05; GUN.kick = 1;
  if (G.bolt) setTimeout(() => SFX.play('bolt'), 260);
  SFX.play(G.snd, w.inf ? 0.7 : 1);
  const o = camera.position.clone(), d = new THREE.Vector3(); camera.getWorldDirection(d);
  const sp = G.spread * (GUN.ads ? 0.3 : 1) * (P.moving ? 1.6 : 1) * (IS_TOUCH ? 0.6 : 1);
  if (IS_TOUCH) { const t = aimTarget(0.07); if (t) d.copy(t).sub(o).normalize(); } // 手機：子彈稍微吸到準星旁邊的殭屍
  d.x += (Math.random() - 0.5) * sp * 2; d.y += (Math.random() - 0.5) * sp * 2; d.z += (Math.random() - 0.5) * sp * 2; d.normalize();
  const rc = G.recoil * RECOIL_MUL * (GUN.ads ? 0.6 : 1);
  P.pitch = clamp(P.pitch + rc, -1.5, 1.5); P.yaw += (Math.random() - 0.5) * rc * 0.4;
  const ray = new THREE.Raycaster(o, d, 0.1, G.range);
  const hits = ray.intersectObjects(zombieHit.concat(occluders), false);
  let end = o.clone().addScaledVector(d, G.range);
  const h = hits.find(x => x.object.visible !== false && !(P.ride && x.distance < 1.2));
  if (h) {
    end = h.point;
    const z = h.object.userData.z;
    if (z && !z.dead) {
      const head = !!h.object.userData.head;
      hurtZombie(z, head ? (G.head || G.dmg * 1.5) : G.dmg, d);
      burst(end, [0.45, 0.05, 0.05], 7, 2.5);
      SFX.play('hitmark'); hitmarker(head);
    } else burst(end, ST.chapter === 1 ? [0.92, 0.94, 1] : [0.6, 0.6, 0.6], 5, 2);
  }
  addTracer(muzzleWorld(), end);
}
function meleeAttack(kind) {
  const w = curW();
  if (!w || !w.melee || GUN.slash > 0 || !P.control || !P.alive || ST.dialog) return;
  GUN.slashKind = kind; GUN.slash = w.T[kind];
  SFX.noise(0.12, 0.25, kind ? 2500 : 4000);
  const dmg = w.dmg[kind] * (P.mounted && P.speedNow > 7 ? 1.4 : 1), reach = w.reach[kind] + (P.mounted ? 0.8 : 0); // 騎馬衝刺時砍得更痛
  const e = eyePos(), d = new THREE.Vector3(); camera.getWorldDirection(d);
  const hits = [];
  for (const z of zombies) {
    if (z.dead) continue;
    const c = z.pos.clone(); c.y += 1.1 * (z.scale || 1);
    const to = c.sub(e), dist = Math.hypot(to.x, to.z);
    if (dist > reach + (z.scale || 1) * 0.4 || Math.abs(to.y) > (P.mounted ? 3.2 : 2.2)) continue;
    const l = Math.hypot(to.x, to.z) || 1;
    if ((to.x * d.x + to.z * d.z) / l / (Math.hypot(d.x, d.z) || 1) < w.arc) continue;
    hits.push([dist, z]);
  }
  hits.sort((a, b) => a[0] - b[0]);
  const targets = hits.slice(0, w.multi).map(h => h[1]);
  setTimeout(() => {
    let any = false;
    for (const best of targets) {
      if (best.dead) continue;
      hurtZombie(best, dmg, d); any = true;
      const p = best.pos.clone(); p.y += 1.2; burst(p, [0.45, 0.05, 0.05], 9, 2.5);
    }
    if (any) { SFX.play('hit'); hitmarker(false); }
  }, kind ? 180 : 110);
}
function updateGun(dt) {
  GUN.cd -= dt; GUN.flash -= dt; GUN.kick = Math.max(0, GUN.kick - dt * 8); GUN.slash = Math.max(0, GUN.slash - dt);
  const w = curW();
  if (GUN.reload > 0 && w) { GUN.reload -= dt; if (GUN.reload <= 0) { const G = gunStats(w); const n = Math.min(G.mag - w.mag, w.reserve); w.mag += n; w.reserve -= n; } }
  const can = !!w && P.control && P.alive && !ST.dialog && !ST.paused;
  if (w && w.melee) {
    GUN.ads = false;
    if (can && (IN.mouseL || IN.touchFire) && !GUN.trigger) { GUN.trigger = true; meleeAttack(0); }
    if (can && IN.mouseR && !GUN.trigger2) { GUN.trigger2 = true; meleeAttack(1); }
    if (!(IN.mouseL || IN.touchFire)) GUN.trigger = false;
    if (!IN.mouseR) GUN.trigger2 = false;
    return;
  }
  GUN.ads = can && (IN.mouseR || IN.touchAds) && GUN.reload <= 0 && !w.inf;
  const down = can && (IN.mouseL || IN.touchFire);
  if (!down) { GUN.trigger = false; return; }
  const G = gunStats(w), mode = G.modes[w.mode || 0];
  if (mode === 'auto') fire();
  else if (!GUN.trigger) { GUN.trigger = true; fire(); }
}
function addTracer(a, b) {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.85 }));
  scene.add(l); tracers.push({ l, t: 0.06 });
}
const partGeo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
function burst(p, col, n, sp, size) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col[0], col[1], col[2]) });
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(partGeo, m); s.position.copy(p); if (size) s.scale.setScalar(size); scene.add(s);
    particles.push({ s, v: new THREE.Vector3((Math.random() - 0.5) * sp, Math.random() * sp, (Math.random() - 0.5) * sp), t: 0.5 + Math.random() * 0.3 });
  }
}
function explosion(p, r, dmg) {
  burst(p, [1, 0.6, 0.15], 18, 9, 4); burst(p, [0.25, 0.25, 0.25], 12, 5, 5);
  const fl = new THREE.PointLight(0xffa040, 4, 25); fl.position.copy(p); fl.position.y += 2; scene.add(fl);
  setTimeout(() => scene.remove(fl), 160);
  const d = camera.position.distanceTo(p);
  SFX.play('boom', Math.max(0.15, 1 - d / 80)); ST.shake = Math.max(ST.shake, Math.max(0, 0.8 - d / 60));
  if (dmg) for (const z of zombies) if (!z.dead && z.pos.distanceTo(p) < r) hurtZombie(z, dmg);
}
function updateFx(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.t -= dt; if (t.t <= 0) { scene.remove(t.l); t.l.geometry.dispose(); tracers.splice(i, 1); } }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.t -= dt; p.v.y -= 9 * dt; p.s.position.addScaledVector(p.v, dt);
    if (p.t <= 0) { scene.remove(p.s); particles.splice(i, 1); }
  }
}

// ===================== 殭屍 =====================
// kind：normal 普通、runner 跑很快、tank 坦克（很大很肉）、climber 會爬牆
let zSeed = 1;
const ZK = {
  normal: { hp: 14, sp: [1.7, 2.3], dmg: 3, scale: 1, wallDmg: 2 },
  runner: { hp: 10, sp: [4.2, 4.2], dmg: 3, scale: 1, wallDmg: 2 },
  tank: { hp: 110, sp: [1.15, 1.15], dmg: 7, scale: 1.75, wallDmg: 12 },
  climber: { hp: 10, sp: [3.3, 3.6], dmg: 3, scale: 0.95, wallDmg: 0 },
  ice: { hp: 14, sp: [1.4, 1.8], dmg: 4, scale: 1.05, wallDmg: 2, ice: 18 },
  bomber: { hp: 8, sp: [3.6, 4.0], dmg: 0, scale: 1, wallDmg: 0 },
  zhorse: { hp: 30, sp: [6.2, 6.8], dmg: 6, scale: 1, wallDmg: 0 },
};
function spawnZombie(x, z, kind) {
  if (kind === true) kind = 'runner';
  kind = kind || 'normal';
  const K = ZK[kind];
  const h = kind === 'zhorse' ? makeZombieHorse(zSeed++) : makeZombie(zSeed++, kind);
  const y = groundAt(x, z);
  const Z = { h, kind, hp: K.hp, maxHp: K.hp, speed: K.sp[0] + Math.random() * (K.sp[1] - K.sp[0]), dmg: K.dmg, scale: K.scale, atk: 0, dead: false, deadT: 0, phase: Math.random() * 6, pos: new THREE.Vector3(x, y, z), groan: 2 + Math.random() * 5, hitT: 0, climbing: false, over: false, ice: K.ice || 0 };
  h.g.scale.setScalar(K.scale); h.g.rotation.order = 'YXZ';
  h.g.position.copy(Z.pos); scene.add(h.g);
  for (const m of h.parts) m.userData.z = Z;
  zombies.push(Z); refreshHitList();
  return Z;
}
function refreshHitList() { zombieHit = []; for (const z of zombies) if (!z.dead) zombieHit.push(...z.h.parts); }
function hurtZombie(z, dmg, dir) {
  if (z.dead) return;
  if (z.ice > 0) { // 冰凍殭屍：先打冰，冰破之前只受一點傷
    z.ice -= dmg; dmg *= 0.25;
    if (z.ice <= 0) { for (const m of z.h.iceParts || []) m.visible = false; const p = z.pos.clone(); p.y += 1.2 * z.scale; burst(p, [0.7, 0.88, 1], 16, 4); SFX.play('glass'); }
  }
  z.hp -= dmg; z.hitT = z.kind === 'tank' ? 0.05 : 0.15;
  if (dir && z.kind !== 'tank') { z.pos.x += dir.x * 0.25; z.pos.z += dir.z * 0.25; }
  if (z.hp <= 0) {
    // 倒下的方式：往後、往前、往左、往右、跪下再倒、被打飛（大傷害或打頭比較容易被打飛）
    z.deathType = dmg >= 12 && Math.random() < 0.5 ? 5 : (Math.random() * 5) | 0;
    z.knock = dir ? new THREE.Vector3(dir.x, 0, dir.z).normalize() : null;
    z.dead = true; z.deadT = 0; refreshHitList(); if (z.kind === 'bomber') bomberBlow(z); SFX.tone(z.kind === 'tank' ? 90 : 160, 40, z.kind === 'tank' ? 0.9 : 0.4, 'sawtooth', 0.14); if (z.climbing) z.fall = true; }
}
function updateZombies(dt) {
  const WL = ST.wall;
  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i], g = z.h.g;
    if (z.dead) {
      z.deadT += dt;
      if (z.fall) { z.pos.y = Math.max(groundAt(z.pos.x, z.pos.z, z.pos.y - 0.5), z.pos.y - dt * 9); }
      const t = z.deadT, k = Math.min(1, t / 0.45), ease = k * k * (3 - 2 * k);
      let sink = 0;
      if (z.kind === 'zhorse') { g.rotation.x = 0; g.rotation.z = ease * Math.PI / 2; } // 殭屍馬往旁邊倒
      else switch (z.deathType || 0) {
        case 0: g.rotation.x = -ease * Math.PI / 2; break;                       // 往後倒
        case 1: g.rotation.x = ease * Math.PI / 2; break;                        // 往前撲倒
        case 2: g.rotation.z = ease * Math.PI / 2; break;                        // 往左倒
        case 3: g.rotation.z = -ease * Math.PI / 2; break;                       // 往右倒
        case 4: { const k1 = Math.min(1, t / 0.35), k2 = Math.min(1, Math.max(0, t - 0.45) / 0.35); // 先跪下再往前倒
          sink = k1 * 0.55 * z.scale; z.h.legL.rotation.x = z.h.legR.rotation.x = k1 * 1.4; g.rotation.x = k2 * k2 * Math.PI / 2; z.h.armL.rotation.x = z.h.armR.rotation.x = -k1 * 0.4; break; }
        case 5: { if (z.knock && t < 0.35) { z.pos.x += z.knock.x * dt * 7; z.pos.z += z.knock.z * dt * 7; } // 被打飛
          g.rotation.x = -Math.min(1, t / 0.3) * Math.PI / 2; sink = -Math.sin(Math.min(1, t / 0.35) * Math.PI) * 0.5; break; }
      }
      if (z.deathType !== 4 && t < 0.5 && z.kind !== 'zhorse') { const a = Math.sin(t * 20) * (1 - t * 2) * 0.5; z.h.armL.rotation.x = -Math.PI / 2 + a; z.h.armR.rotation.x = -Math.PI / 2 - a; } // 倒下時手亂揮
      g.position.set(z.pos.x, z.pos.y + 0.15 * z.scale * k - sink - Math.max(0, t - 3) * 0.4, z.pos.z);
      if (z.deadT > 5) { scene.remove(g); zombies.splice(i, 1); }
      continue;
    }
    z.hitT -= dt;
    const CT = ST.chaseTarget || P.pos; // 劇情時殭屍可以改追某個地點（例如長城的城門）
    let tx = CT.x - z.pos.x, tz = CT.z - z.pos.z;
    let dist = Math.hypot(tx, tz), dy = P.pos.y - z.pos.y;
    z.ally = null;
    if (ST.allies && ST.allies.length && !WL) { // 第四章：殭屍也會去咬旁邊的騎兵
      let ad = dist * 0.85, al = null;
      for (const a of ST.allies) { const d = Math.hypot(a.pos.x - z.pos.x, a.pos.z - z.pos.z); if (d < ad) { ad = d; al = a; } }
      if (al) { z.ally = al; tx = al.pos.x - z.pos.x; tz = al.pos.z - z.pos.z; dist = ad; dy = 0; }
    }
    const chase = P.alive && ST.fightOn;
    let moving = false, bang = false;
    if (chase && WL && !z.over) {
      // 攻城：往城牆走，普通的敲牆，爬牆的爬上去
      const passed = z.pos.z < WL.face - 0.5; // 爬牆殭屍已經跳過路障
      const atWall = passed ? z.pos.z <= WL.wallFace + 0.45 : z.pos.z <= WL.face + 0.45;
      if (z.climbing) {
        z.pos.y += dt * 2.4; moving = true;
        if (z.pos.y >= WL.top) { z.pos.y = WL.top; z.climbing = false; z.over = true; z.pos.z = WL.walk; }
      } else if (atWall) {
        if (z.kind === 'climber' && !passed) { z.pos.z = WL.hop; z.pos.y += 0.8; SFX.noise(0.15, 0.15, 2000); }
        else if (z.kind === 'climber') { z.climbing = true; SFX.noise(0.2, 0.15, 1500); }
        else { bang = true; WL.hp -= ZK[z.kind].wallDmg * dt; }
        tx = 0; tz = -1;
      } else {
        const gx = clamp(P.pos.x, WL.x0, WL.x1) + (z.phase % 3 - 1.5) * 3;
        const ax = gx - z.pos.x, az = (passed ? WL.wallFace : WL.face) - z.pos.z, l = Math.hypot(ax, az) || 1;
        const sp = z.speed * (z.hitT > 0 ? 0.3 : 1);
        z.pos.x += ax / l * sp * dt; z.pos.z += az / l * sp * dt; z.phase += dt * sp * 2.6; moving = true;
        tx = ax; tz = az;
      }
    } else if (chase && dist > (P.onVehicle || P.mounted || z.ally ? 1.9 : 1.1) * (z.kind === 'tank' ? 1.5 : 1)) {
      const sp = z.speed * (z.hitT > 0 ? 0.3 : 1);
      z.pos.x += tx / dist * sp * dt; z.pos.z += tz / dist * sp * dt;
      z.phase += dt * sp * 2.6; moving = true;
    }
    if (z.onTrain) { z.pos.x = clamp(z.pos.x, TR.x - 1.3, TR.x + 1.3); z.pos.z = clamp(z.pos.z, TR.z0 - 29, TR.z0 - 0.3); z.pos.y = TR.roofY; }
    else if (!z.climbing && !z.over) {
      for (const o of zombies) if (o !== z && !o.dead && !o.climbing) { const dx = z.pos.x - o.pos.x, dz = z.pos.z - o.pos.z, d2 = dx * dx + dz * dz, rr = 0.36 * (z.scale + o.scale); if (d2 < rr * rr && d2 > 1e-4) { const d = Math.sqrt(d2); z.pos.x += dx / d * (rr - d) * 0.5; z.pos.z += dz / d * (rr - d) * 0.5; } }
      collide(z.pos, 0.3 * z.scale);
      z.pos.y = groundAt(z.pos.x, z.pos.z, z.pos.y);
    } else if (z.over) {
      z.pos.z = clamp(z.pos.z, WL.walk - 1, WL.walk + 1); z.pos.x = clamp(z.pos.x, WL.x0, WL.x1); z.pos.y = WL.top;
    }
    g.position.copy(z.pos);
    g.rotation.y = Math.atan2(tx, tz) + (z.kind === 'zhorse' ? Math.PI : 0); // 馬的頭朝 -Z
    g.rotation.x = z.climbing ? -0.25 : 0;
    z.atk -= dt;
    if (z.kind === 'zhorse') { // 殭屍馬：四條腿跑，衝撞
      const sw2 = moving ? Math.sin(z.phase * 1.4) * 0.7 : 0;
      z.h.legs.forEach((lg, j) => (lg.rotation.x = j % 3 === 0 ? sw2 : -sw2));
      z.h.head.rotation.x = 0.3 + Math.sin(z.phase) * 0.15;
      if (chase && !z.ally && dist < 2.4 && z.atk <= 0 && Math.abs(dy) < 2.5) { z.atk = 1.4; hurtPlayer(z.dmg); SFX.noise(0.2, 0.3, 600); }
      continue;
    }
    const sw = moving ? Math.sin(z.phase) * 0.6 : 0;
    z.h.legL.rotation.x = sw; z.h.legR.rotation.x = -sw;
    const swing = z.atk > 0.8 ? Math.sin((1.2 - z.atk) / 0.4 * Math.PI) * 0.6 : bang ? Math.abs(Math.sin(clock.t * 6 + z.phase)) * 0.9 : 0;
    z.h.armL.rotation.x = -Math.PI / 2 + Math.sin(z.phase * 0.5) * 0.08 - swing; z.h.armR.rotation.x = -Math.PI / 2 - Math.sin(z.phase * 0.5) * 0.08 - swing;
    if (z.climbing) { z.h.armL.rotation.x = z.h.armR.rotation.x = -Math.PI + Math.sin(clock.t * 8) * 0.4; }
    const reach = (P.onVehicle || P.mounted ? 2.3 : 1.35) * (z.kind === 'tank' ? 1.5 : 1);
    const canReach = P.onVehicle || Math.abs(dy) < 1.8;
    if (z.kind === 'bomber') { z.h.light.visible = Math.sin(clock.t * (dist < 8 ? 30 : 10)) > 0; if (chase && dist < 2.2 && canReach) { bomberBlow(z); continue; } }
    else if (chase && !z.climbing && (!WL || z.over) && dist < reach && canReach && z.atk <= 0) { z.atk = 1.2; if (!z.ally && !ST.chaseTarget) hurtPlayer(z.dmg); }
    if (bang && Math.random() < dt * 0.6) SFX.noise(0.1, 0.12, 400);
    z.groan -= dt; if (z.groan <= 0) { z.groan = 4 + Math.random() * 6; if (dist < 30) SFX.play('zombie', 1 - dist / 30); }
  }
}
function bomberBlow(z) {
  if (z.blown) return; z.blown = true; z.dead = true; z.deadT = 4.6; z.h.g.visible = false; refreshHitList();
  const p = z.pos.clone(); p.y += 1;
  explosion(p, 3.6, 30);
  const d = p.distanceTo(eyePos()); if (d < 4.5 && P.alive) hurtPlayer(Math.round(12 * (1 - d / 4.5)) + 3);
}
function clearZombies() { for (const z of zombies) scene.remove(z.h.g); zombies.length = 0; refreshHitList(); }
const aliveZombies = () => zombies.filter(z => !z.dead).length;

// ===================== 友軍士兵 =====================
function addSoldier(x, z, yaw, seed, opt = {}) {
  const h = makeSoldier(seed, opt.style, opt.gun);
  const S = { h, pos: new THREE.Vector3(x, opt.y != null ? opt.y : groundAt(x, z), z), yaw, cd: 1 + Math.random() * 2, shoot: !!opt.shoot, name: opt.name, crouch: 0 };
  h.g.position.copy(S.pos); h.g.rotation.y = yaw; scene.add(h.g);
  soldiers.push(S); return S;
}
function removeSoldier(s) { scene.remove(s.h.g); if (s.h.g.parent) s.h.g.parent.remove(s.h.g); soldiers.splice(soldiers.indexOf(s), 1); }
function updateSoldiers(dt) {
  for (const s of soldiers) {
    if (s.ride) continue;
    let target = null, best = s.range || 50;
    if (ST.fightOn && s.shoot) for (const z of zombies) if (!z.dead) { const d = s.pos.distanceTo(z.pos); if (d < best) { best = d; target = z; } }
    if (target) s.yaw = Math.atan2(target.pos.x - s.pos.x, target.pos.z - s.pos.z);
    else if (s.faceP) s.yaw = Math.atan2(P.pos.x - s.pos.x, P.pos.z - s.pos.z);
    s.h.g.rotation.y += Math.atan2(Math.sin(s.yaw - s.h.g.rotation.y), Math.cos(s.yaw - s.h.g.rotation.y)) * Math.min(1, dt * 6);
    s.h.g.position.set(s.pos.x, s.pos.y - s.crouch, s.pos.z);
    if (!s.shoot || !target || !s.h.gun.visible) continue;
    s.cd -= dt;
    if (s.cd <= 0) {
      s.cd = (s.rate || 1.5) + Math.random() * 1.1;
      const mz = new THREE.Vector3(0, 0, GUN_MUZZLE[s.h.gunKey || 'm16'] / 16); s.h.gun.localToWorld(mz);
      const hit = Math.random() < 0.5, tp = target.pos.clone(); tp.y += (hit ? 1.2 : 1.2 + (Math.random() - 0.5) * 1.5) * target.scale; if (!hit) tp.x += (Math.random() - 0.5) * 2;
      addTracer(mz, tp);
      sfxAt(s.snd || 'm16', mz, P.pos, 60);
      if (hit || s.sure) { hurtZombie(target, s.dmg || 4); burst(tp, [0.45, 0.05, 0.05], 4, 2); }
    }
  }
}

// ===================== 手機輔助瞄準 =====================
// 找準星附近（角度 maxA 以內）最近的殭屍，回傳要瞄的點（胸口）
function aimTarget(maxA) {
  const e = eyePos(), f = new THREE.Vector3(); camera.getWorldDirection(f);
  let best = null, bestA = maxA;
  for (const z of zombies) {
    if (z.dead) continue;
    const t = z.pos.clone(); t.y += 1.25 * z.scale;
    const v = t.clone().sub(e), d = v.length();
    if (d > 60 || d < 0.5) continue;
    const a = Math.acos(clamp(v.dot(f) / d, -1, 1)) * Math.min(1.6, 0.6 + d / 25); // 越近的殭屍範圍越大
    if (a < bestA) { bestA = a; best = t; }
  }
  return best;
}
function aimAssist(dt) {
  const w = curW();
  if (!IS_TOUCH || !w || w.melee || !P.control || !P.alive || ST.dialog || !ST.fightOn) return;
  const firing = IN.touchFire || GUN.ads;
  const t = aimTarget(firing ? 0.32 : 0.18); if (!t) return;
  const e = eyePos(), dx = t.x - e.x, dy = t.y - e.y, dz = t.z - e.z;
  const ty = Math.atan2(-dx, -dz), tp = Math.atan2(dy, Math.hypot(dx, dz));
  const k = Math.min(1, dt * (firing ? 6 : 1.5)); // 開槍時拉得比較快，平常只是輕輕黏住
  P.yaw += Math.atan2(Math.sin(ty - P.yaw), Math.cos(ty - P.yaw)) * k;
  P.pitch += (tp - P.pitch) * k;
}

// ===================== 玩家 =====================
function hurtPlayer(d) {
  if (!P.alive) return;
  P.hp -= d; P.lastHurt = clock.t; P.hurtFx = 0.5; ST.shake = 0.5; SFX.play('hurt');
  if (P.hp <= 0) { P.hp = 0; playerDie(); }
}
function playerDie(title, msg) {
  P.alive = false; P.control = false; ST.fightOn = false;
  SFX.play('death');
  $('deadT').textContent = title || '你被咬了……';
  $('deadM').textContent = msg || ST.deadMsg || '殭屍突破了防線。';
  ST.allowUnlock = true; if (document.pointerLockElement) document.exitPointerLock();
  $('dead').classList.add('on');
}
function updatePlayer(dt) {
  P.hurtFx = Math.max(0, (P.hurtFx || 0) - dt);
  if (P.alive && P.hp < 20 && clock.t - P.lastHurt > 5) P.hp = Math.min(20, P.hp + dt * 2);
  const sens = 0.0022 * (GUN.ads ? 0.6 : 1);
  if (P.look && !ST.lookAt) { P.yaw -= IN.mx * sens; P.pitch = clamp(P.pitch - IN.my * sens, -1.5, 1.5); }
  IN.mx = IN.my = 0;
  if (ST.lookAt) {
    const t = ST.lookAt, e = eyePos(), dx = t.x - e.x, dy = t.y - e.y, dz = t.z - e.z;
    const ty = Math.atan2(-dx, -dz), tp = Math.atan2(dy, Math.hypot(dx, dz));
    P.yaw += Math.atan2(Math.sin(ty - P.yaw), Math.cos(ty - P.yaw)) * Math.min(1, dt * 4);
    P.pitch += (tp - P.pitch) * Math.min(1, dt * 4);
  }
  aimAssist(dt);
  if (P.ride) { P.ride(dt); P.moving = false; return; }
  let fx = 0, fz = 0;
  const k = IN.keys, ctl = P.control && P.alive && !ST.dialog;
  if (ctl) {
    if (k.KeyW || k.ArrowUp) fz -= 1; if (k.KeyS || k.ArrowDown) fz += 1; if (k.KeyA || k.ArrowLeft) fx -= 1; if (k.KeyD || k.ArrowRight) fx += 1;
    fx += IN.touchMove.x; fz += IN.touchMove.y;
  }
  const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; }
  const sprint = ctl && (k.ShiftLeft || k.ShiftRight || (IS_TOUCH && P.mounted && Math.hypot(fx, fz) > 0.9)) && fz < 0 && !GUN.ads;
  const sp = P.mounted ? (sprint ? 13 : 7) : (sprint ? 6.2 : 4.0) * (GUN.ads ? 0.55 : 1);
  P.speedNow = l > 0.1 ? sp : 0;
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw);
  // 前 = (-sin, -cos)：fz=-1 時要往前
  P.pos.x += ((-fz) * -s + fx * c) * sp * dt; P.pos.z += ((-fz) * -c + fx * -s) * sp * dt;
  P.moving = l > 0.1;
  if (P.bounds) { const b = P.bounds; P.pos.x = clamp(P.pos.x, b.x0, b.x1); P.pos.z = clamp(P.pos.z, b.z0, b.z1); }
  else if (P.pos.z > -800) { const px = pathX(P.pos.z), w = halfW(P.pos.z) + 3; P.pos.x = clamp(P.pos.x, px - w, px + w); P.pos.z = clamp(P.pos.z, P.zMin, P.zMax); }
  else { P.pos.x = clamp(P.pos.x, -60, 80); P.pos.z = clamp(P.pos.z, P.zMin, P.zMax); }
  collide(P.pos, P.mounted ? 0.7 : 0.32);
  if (P.mounted) updateMountedHorse(dt, l > 0.1, sp);
  const gy = P.floorY != null ? P.floorY : groundAt(P.pos.x, P.pos.z, P.pos.y);
  if (ctl && P.onGround && (k.Space || IN.touchJump)) { P.vy = 7; P.onGround = false; }
  P.vy -= 22 * dt; P.pos.y += P.vy * dt;
  if (P.pos.y <= gy) { if (!P.onGround && P.vy < -6) SFX.noise(0.08, 0.2, 700); P.pos.y = gy; P.vy = 0; P.onGround = true; }
  if (P.moving && P.onGround) {
    P.bob += dt * sp * 2.2; P.stepT -= dt * sp;
    if (P.stepT <= 0) { P.stepT = 2.2; SFX.noise(0.07, 0.12, ST.chapter === 1 ? 900 : 1600); }
  }
}
function eyePos() { return new THREE.Vector3(P.pos.x, P.pos.y + 1.62 + (P.mounted ? 1.25 : 0), P.pos.z); }
function doInteract() { if (ST.interact && P.control && !ST.dialog && P.alive) { const f = ST.interact.fn; f(); } }

// ===================== 主迴圈 =====================
function update(dt) {
  if (ST.paused) return;
  clock.t += dt;
  for (let i = waiters.length - 1; i >= 0; i--) { waiters[i].t -= dt; if (waiters[i].t <= 0) { const w = waiters.splice(i, 1)[0]; w.r(); } }
  for (let i = conds.length - 1; i >= 0; i--) if (conds[i].fn()) { const c = conds.splice(i, 1)[0]; c.r(); }
  updateDialog(dt);
  updatePlayer(dt);
  updateGun(dt);
  updateZombies(dt);
  updateSoldiers(dt);
  updateFx(dt);
  for (const f of ticks.slice()) f(dt);
  if (W.flags) W.flags.forEach((f, i) => { f.rotation.y = Math.sin(clock.t * 2 + i) * 0.25; });
  if (ST.phase === 'pod') drawPodScreen(clock.t);
  toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on');
  ST.shake = Math.max(0, ST.shake - dt * 1.5);
  ST.interact = null;
  for (const it of interactables) if (it.on && P.pos.distanceTo(it.pos) < it.r) { ST.interact = it; break; }
  updateHud();
}
const ticks = [], interactables = [];
function addInteract(pos, r, text, fn) { const it = { pos, r, text, fn, on: true }; interactables.push(it); return it; }
function removeTick(f) { const i = ticks.indexOf(f); if (i >= 0) ticks.splice(i, 1); }
function render(dt) {
  const e = eyePos();
  camera.position.copy(e);
  if (P.moving && P.onGround && P.control) camera.position.y += Math.abs(Math.sin(P.bob)) * 0.04;
  if (ST.shake > 0) { camera.position.x += (Math.random() - 0.5) * ST.shake * 0.12; camera.position.y += (Math.random() - 0.5) * ST.shake * 0.12; }
  if (ST.camOverride) ST.camOverride(camera);
  else camera.rotation.set(P.pitch, P.yaw, 0);
  const fov = GUN.ads ? 56 : 72;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 14); camera.updateProjectionMatrix(); }
  updateSnow(snow, dt, camera, clock.t);
  renderer.autoClear = true;
  renderer.render(scene, camera);
  if (!ST.camOverride) {
    animViewmodel(dt);
    if (vm.visible) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(vscene, vcam); }
  }
}
