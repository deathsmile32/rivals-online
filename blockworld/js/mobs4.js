'use strict';
// ===================== 第四版：更多生物 =====================
Object.assign(MOBS, {
  wolf: { zh: '狼', hp: 16, hw: 0.3, h: 0.85, speed: 2.6, ai: 'passive', neutral: true, dmg: 3, drops: [], snd: 'mobhurt' },
  fox: { zh: '狐狸', hp: 10, hw: 0.3, h: 0.7, speed: 3, ai: 'passive', drops: [['leather', 0, 1]] },
  rabbit: { zh: '兔子', hp: 3, hw: 0.2, h: 0.5, speed: 2.4, ai: 'passive', hop: true, drops: [['leather', 0, 1]] },
  goat: { zh: '山羊', hp: 10, hw: 0.4, h: 1.3, speed: 1.6, ai: 'passive', drops: [['mutton', 0, 2]], snd: 'sheep' },
  horse: { zh: '馬', hp: 22, hw: 0.6, h: 1.6, speed: 2.4, ai: 'passive', drops: [['leather', 0, 2]] },
  slime: { zh: '史萊姆', hp: 12, hw: 0.5, h: 1, speed: 2.2, hostile: 2, dmg: 2, ai: 'melee', hop: true, drops: [['string', 0, 2]] },
  witch: { zh: '女巫', hp: 26, hw: 0.3, h: 2.1, speed: 2.2, hostile: 1, ai: 'ranged', burn: false, drops: [['redstone', 0, 3], ['gunpowder', 0, 2], ['glowstone', 0, 1]] },
  husk: { zh: '屍殼', hp: 20, hw: 0.3, h: 1.95, speed: 2.4, hostile: 1, dmg: 3, ai: 'melee', drops: [['rotten_flesh', 0, 2]], snd: 'zombie' },
  piglin: { zh: '豬布林', hp: 16, hw: 0.3, h: 1.95, speed: 3, ai: 'passive', neutral: true, dmg: 5, drops: [['gold_ingot', 0, 2]], fireImmune: true },
  zpiglin: { zh: '殭屍化豬布林', hp: 20, hw: 0.3, h: 1.95, speed: 2.2, ai: 'passive', neutral: true, dmg: 5, drops: [['rotten_flesh', 0, 1], ['gold_ingot', 0, 1]], fireImmune: true, snd: 'zombie' },
  hoglin: { zh: '疣豬獸', hp: 32, hw: 0.7, h: 1.4, speed: 2.4, hostile: 1, dmg: 5, ai: 'melee', drops: [['porkchop', 2, 4], ['leather', 0, 1]], fireImmune: true, snd: 'pig' },
  ghast: { zh: '地獄幽靈', hp: 10, hw: 1.6, h: 3.2, speed: 1.6, hostile: 1, dmg: 4, ai: 'blaze', fly: true, ghast: true, drops: [['gunpowder', 0, 2]], fireImmune: true },
  wither_skeleton: { zh: '凋零骷髏', hp: 20, hw: 0.35, h: 2.4, speed: 2.6, hostile: 1, dmg: 6, ai: 'melee', drops: [['coal', 0, 1], ['bone', 0, 2]], fireImmune: true, snd: 'skeleton' },
});
// 中立生物：被打才會生氣
for (const k in MOBS) {
  const D = MOBS[k];
  if (!D.neutral) continue;
  D.calmD = D;
  D.angryD = Object.assign({}, D, { ai: 'melee', hostile: 1 });
  D.angryD.calmD = D; D.angryD.angryD = D.angryD; D.angryD.neutral = true;
}
PROJ.potion = { g: 16, drag: 0.99, size: 0.15, dmg: 4 };
PROJ.gfire = { g: 0, drag: 1, size: 0.5, dmg: 5 };

// ---------- 皮膚 ----------
const SK4 = {
  wolf: { body: [200, 196, 190], face: (x, y, N) => (y === 3 && (x === 1 || x === 6) ? [30, 30, 30] : y >= 5 && x >= 3 && x <= 4 ? [40, 34, 34] : N([200, 196, 190])) },
  fox: { body: [226, 128, 50], face: (x, y, N) => (y === 3 && (x === 1 || x === 6) ? [30, 30, 30] : y >= 5 ? [245, 240, 230] : N([226, 128, 50])) },
  rabbit: { body: [150, 116, 84], face: (x, y, N) => (y === 3 && (x === 2 || x === 5) ? [20, 20, 20] : y === 5 && x >= 3 && x <= 4 ? [230, 150, 160] : N([150, 116, 84])) },
  goat: { body: [232, 228, 218], face: (x, y, N) => (y === 3 && (x === 1 || x === 6) ? [190, 150, 40] : y >= 6 ? [210, 200, 190] : N([232, 228, 218])) },
  horse: { body: [128, 82, 46], face: (x, y, N) => (y === 2 && (x === 1 || x === 6) ? [20, 20, 20] : x >= 3 && x <= 4 && y < 5 ? [240, 236, 228] : N([128, 82, 46])) },
  hoglin: { body: [196, 120, 96], face: (x, y, N) => (y === 2 && (x === 1 || x === 6) ? [20, 20, 20] : y >= 5 && x >= 2 && x <= 5 ? [230, 160, 140] : N([196, 120, 96])) },
};
const HUM4 = {
  witch: { head: [120, 150, 110], shirt: [80, 40, 100], leg: [60, 30, 80], face: (x, y, N) => (y === 3 && (x === 1 || x === 6) ? [60, 200, 60] : y >= 4 && y <= 6 && x >= 3 && x <= 4 ? [100, 140, 90] : y < 1 ? [40, 30, 40] : N([150, 170, 130])) },
  husk: { head: [160, 140, 100], shirt: [120, 104, 80], leg: [100, 86, 64], face: (x, y, N) => (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6) ? [40, 30, 20] : N([160, 140, 100])) },
  piglin: { head: [232, 160, 150], shirt: [120, 90, 50], leg: [90, 60, 30], face: (x, y, N) => (y === 3 && (x === 1 || x === 6) ? [255, 255, 255] : y >= 5 && x >= 2 && x <= 5 ? (y === 6 && (x === 3 || x === 4) ? [120, 60, 60] : [240, 180, 170]) : N([232, 160, 150])) },
  zpiglin: { head: [220, 150, 150], shirt: [110, 150, 90], leg: [120, 80, 60], face: (x, y, N) => (y === 3 && (x === 1 || x === 6) ? [30, 30, 30] : x >= 4 && y >= 1 && y <= 5 ? [120, 160, 100] : y >= 5 && x >= 1 && x <= 3 ? [240, 180, 170] : N([220, 150, 150])) },
  wither_skeleton: { head: [40, 40, 44], shirt: [36, 36, 40], leg: [36, 36, 40], face: (x, y, N) => ((y === 3 || y === 4) && (x === 1 || x === 2 || x === 5 || x === 6) ? [10, 10, 10] : y === 6 && x > 0 && x < 7 ? (x % 2 ? [10, 10, 10] : [60, 60, 64]) : N([44, 44, 48])) },
};
const _mobSkin4 = mobSkin;
mobSkin = function (kind, part) {
  const A = SK4[kind], H = HUM4[kind];
  if (!A && !H) return _mobSkin4(kind, part);
  const key = kind + '_' + part;
  if (skinCache[key]) return skinCache[key];
  const rng = mulberry32(key.length * 131 + kind.charCodeAt(1) * 7 + part.charCodeAt(0));
  const N = (c, v = 0.16) => mulC(c, 1 - v / 2 + rng() * v);
  let fn;
  if (A) fn = part === 'face' ? (x, y) => A.face(x, y, N) : () => N(A.body, 0.18);
  else if (part === 'face') fn = (x, y) => H.face(x, y, N);
  else if (part === 'leg') fn = () => N(H.leg);
  else if (part === 'shirt' || part === 'arm') fn = (x, y) => (part === 'arm' && y > 4 ? N(H.head) : N(H.shirt));
  else fn = () => N(H.head);
  return (skinCache[key] = pixTex(8, 8, fn));
};

// ---------- 模型 ----------
const QUAD4 = { wolf: [0.42, 0.42, 0.9, 0.42, 0.42], fox: [0.38, 0.32, 0.7, 0.28, 0.38], rabbit: [0.3, 0.28, 0.42, 0.14, 0.3], goat: [0.5, 0.55, 0.9, 0.55, 0.42], horse: [0.62, 0.7, 1.4, 0.8, 0.5], hoglin: [0.9, 0.85, 1.4, 0.5, 0.7] };
function makeQuad4(kind) {
  const g = new THREE.Group();
  const [bw, bh, bd, lh, hs] = QUAD4[kind];
  const bodyTex = mobSkin(kind, 'body'), faceTex = mobSkin(kind, 'face');
  const body = skinBox(bw, bh, bd, bodyTex); body.position.y = lh + bh / 2; g.add(body);
  const legs = [];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = skinBox(Math.min(0.22, bw * 0.4), lh, Math.min(0.22, bw * 0.4), bodyTex, true); l.position.set(x * (bw / 2 - 0.1), lh, z * (bd / 2 - 0.12)); g.add(l); legs.push(l); }
  const head = new THREE.Group(); head.position.set(0, lh + bh * (kind === 'horse' ? 1.2 : 0.75), -bd / 2);
  const hm = skinBox(hs, hs, hs * (kind === 'horse' ? 1.6 : 0.9), bodyTex, false, faceTex); hm.position.set(0, 0.05, -hs * 0.4); head.add(hm);
  const dark = c => colBox(0.08, 0.16, 0.08, c);
  if (kind === 'wolf' || kind === 'fox') { for (const x of [-1, 1]) { const e = dark(kind === 'fox' ? 0xd06a20 : 0xb0aca6); e.position.set(x * hs * 0.3, hs * 0.55, -hs * 0.2); head.add(e); } const sn = colBox(hs * 0.45, hs * 0.35, hs * 0.4, kind === 'fox' ? 0xf0ece0 : 0xc8c4bc); sn.position.set(0, -hs * 0.12, -hs * 0.95); head.add(sn); const tail = colBox(0.14, 0.14, 0.5, kind === 'fox' ? 0xe88a3a : 0xc8c4bc); tail.position.set(0, lh + bh * 0.8, bd / 2 + 0.2); tail.rotation.x = 0.5; g.add(tail); }
  if (kind === 'rabbit') for (const x of [-1, 1]) { const e = colBox(0.06, 0.24, 0.04, 0x96745a); e.position.set(x * 0.07, hs * 0.75, -hs * 0.3); head.add(e); }
  if (kind === 'goat') for (const x of [-1, 1]) { const e = colBox(0.07, 0.24, 0.07, 0x8a8070); e.position.set(x * hs * 0.25, hs * 0.7, -hs * 0.2); e.rotation.x = 0.4; head.add(e); }
  if (kind === 'horse') { const mane = colBox(0.1, 0.5, 0.7, 0x3a2414); mane.position.set(0, 0.25, 0.1); head.add(mane); head.rotation.x = 0.35; const tail = colBox(0.12, 0.6, 0.12, 0x3a2414); tail.position.set(0, lh + bh * 0.6, bd / 2 + 0.06); tail.rotation.x = 0.3; g.add(tail); }
  if (kind === 'hoglin') for (const x of [-1, 1]) { const t = colBox(0.08, 0.3, 0.08, 0xeee8d8); t.position.set(x * hs * 0.4, -hs * 0.1, -hs * 1.0); head.add(t); }
  g.add(head);
  return { group: g, legs, head, kind, phase: 0 };
}
function makeSlime() {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x6fd860, transparent: true, opacity: 0.72 }));
  outer.position.y = 0.5; g.add(outer);
  const inner = colBox(0.6, 0.6, 0.6, 0x4aa83e); inner.position.y = 0.5; g.add(inner);
  for (const x of [-0.2, 0.2]) { const e = colBox(0.14, 0.14, 0.04, 0x1a3a18); e.position.set(x, 0.62, -0.51); g.add(e); }
  const m = colBox(0.1, 0.06, 0.04, 0x1a3a18); m.position.set(0.05, 0.38, -0.51); g.add(m);
  return { group: g, legs: [], kind: 'slime', phase: 0, outer };
}
function makeGhast() {
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), white); body.position.y = 2.2; g.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: pixTex(8, 8, (x, y) => ((y === 3 && (x === 1 || x === 2 || x === 5 || x === 6)) || (y === 6 && x >= 3 && x <= 4) ? [40, 40, 40] : y === 4 && (x === 2 || x === 5) ? [180, 180, 180] : [242, 242, 242])) }));
  face.position.set(0, 2.2, -1.51); face.rotation.y = Math.PI; g.add(face);
  const tents = [];
  for (let i = 0; i < 9; i++) { const t = colBox(0.22, 1.6, 0.22, 0xe0e0e0, true); t.position.set(-1 + (i % 3), 0.7, -1 + Math.floor(i / 3)); g.add(t); tents.push(t); }
  return { group: g, legs: tents, kind: 'ghast', phase: 0, face };
}
const _buildMobModel4 = buildMobModel;
buildMobModel = function (m) {
  if (QUAD4[m.type]) return makeQuad4(m.type);
  if (m.type === 'slime') return makeSlime();
  if (m.type === 'ghast') return makeGhast();
  if (HUM4[m.type]) {
    const M = makeHumanoid(m.type, 0);
    if (m.type === 'wither_skeleton') M.group.scale.setScalar(1.2);
    if (m.type === 'witch') { const hat = colBox(0.6, 0.1, 0.6, 0x2a1a30); hat.position.y = 0.52; M.head.add(hat); const cone = colBox(0.36, 0.4, 0.36, 0x2a1a30); cone.position.y = 0.75; M.head.add(cone); const tip = colBox(0.16, 0.2, 0.16, 0x2a1a30); tip.position.set(0.05, 1.02, 0.05); M.head.add(tip); }
    if (m.type === 'piglin' || m.type === 'zpiglin') { for (const x of [-1, 1]) { const e = colBox(0.1, 0.22, 0.05, m.type === 'piglin' ? 0xe8a098 : 0xd09090); e.position.set(x * 0.3, 0.35, 0); e.rotation.z = x * 0.5; M.head.add(e); } const sn = colBox(0.24, 0.16, 0.08, 0xf0b0a0); sn.position.set(0, 0.16, -0.28); M.head.add(sn); }
    const sw = m.type === 'witch' ? null : m.type === 'husk' ? null : (IT.gold_sword && m.type !== 'wither_skeleton' ? 'gold_sword' : IT.stone_sword ? 'stone_sword' : null);
    if (sw && m.type !== 'husk') { const it = makeItemMesh({ id: sw, n: 1 }); it.scale.setScalar(0.6); it.rotation.set(-Math.PI / 2, 0, -Math.PI / 4 * 3); M.held.add(it); }
    return M;
  }
  return _buildMobModel4(m);
};
const _animMob4 = animMob;
animMob = function (m, dt, t) {
  const M = m.model; if (!M) return;
  if (QUAD4[m.type]) { animQuad(M, dt, Math.hypot(m.vel.x, m.vel.z)); return; }
  if (m.type === 'slime') { const s = m.onGround ? 1 : 1.15; M.group.scale.set(2 - s, s, 2 - s); return; }
  if (m.type === 'ghast') { M.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 2 + i) * 0.3); M.group.position.y += Math.sin(t * 1.5) * 0.1; return; }
  if (HUM4[m.type]) { animHumanoid(M, dt, Math.hypot(m.vel.x, m.vel.z), { zombie: m.type === 'husk', aim: m.type === 'witch' && m.target, swing: m.swing || 0 }); return; }
  _animMob4(m, dt, t);
};

// ---------- AI ----------
const _updMob4 = Game.prototype.updateMob;
Game.prototype.updateMob = function (m, dt) {
  const D0 = m.D;
  if (D0.neutral && !m.dead) {
    // 豬布林：沒穿金裝備就會攻擊（在堡壘附近）
    if (m.type === 'piglin' && m.angry <= 0) {
      for (const [, p] of this.players) if (p.dim === m.dim && p.alive && !p.spectator && p.pos.distanceTo(m.pos) < 10 && !p.armor.some(a => a && IT[a.id] && IT[a.id].mat === 'gold')) { m.angry = 20; m.target = p; break; }
    }
    m.D = m.angry > 0 ? D0.angryD : D0.calmD;
    if (m.angry <= 0) m.target = null;
  }
  if (m.D.ghast) m.burst = 2;
  if (m.D.hop && !m.dead && m.onGround && (Math.hypot(m.vel.x, m.vel.z) > 0.4) && Math.random() < dt * 3) m.vel.y = m.type === 'slime' ? 6.5 : 5;
  _updMob4.call(this, m, dt);
};
const _dmgMob4 = Game.prototype.damageMob;
Game.prototype.damageMob = function (m, dmg, pid, kb, cause) {
  if (m.D.neutral && pid) {
    const p = this.players.get(pid);
    if (p) { m.angry = 30; m.target = p; m.D = m.D.angryD; m.flee = 0; }
    // 殭屍化豬布林：一隻生氣，附近全部生氣
    if (m.type === 'zpiglin' && p) for (const [, o] of this.mobs) if (o.type === 'zpiglin' && o.dim === m.dim && o.pos.distanceTo(m.pos) < 16) { o.angry = 30; o.target = p; }
  }
  _dmgMob4.call(this, m, dmg, pid, kb, cause);
};
const _addProj4 = Game.prototype.addProj;
Game.prototype.addProj = function (pr) {
  const o = this.mobs.get(pr.owner);
  if (o && o.type === 'witch' && pr.kind === 'arrow') { pr.kind = 'potion'; pr.vel.multiplyScalar(0.55); pr.vel.y += 3; pr.dmg = 4 * DIFF_MUL[this.diff]; pr.ownerName = '女巫'; }
  if (o && o.type === 'ghast' && pr.kind === 'fireball') { pr.kind = 'gfire'; pr.vel.multiplyScalar(0.9); pr.ownerName = '地獄幽靈'; }
  _addProj4.call(this, pr);
};
Game.prototype.splashPotion = function (pr) {
  for (const [, p] of this.players) if (p.dim === pr.dim && p.alive && p.pos.distanceTo(pr.pos) < 2.8) this.hurtPlayerId(p.id, pr.dmg, 'mob', '女巫');
  this.broadcastFx({ k: 'part', p: [pr.pos.x, pr.pos.y, pr.pos.z], c: [0.6, 0.2, 0.8], n: 24, d: pr.dim });
  this.broadcastFx({ k: 'snd', s: 'glass', p: [pr.pos.x, pr.pos.y, pr.pos.z], d: pr.dim });
  this.removeProj(pr);
};
const _projHit4 = Game.prototype.projHit, _projHitBlock4 = Game.prototype.projHitBlock;
Game.prototype.projHit = function (pr, h) {
  if (pr.kind === 'potion') return this.splashPotion(pr);
  if (pr.kind === 'gfire') { this.explode(pr.dim, pr.pos.clone(), 1.6, pr.owner, true, 'fireball'); this.removeProj(pr); return; }
  _projHit4.call(this, pr, h);
};
Game.prototype.projHitBlock = function (pr, blk) {
  if (pr.kind === 'potion') return this.splashPotion(pr);
  if (pr.kind === 'gfire') { this.explode(pr.dim, pr.pos.clone(), 1.6, pr.owner, true, 'fireball'); this.removeProj(pr); return; }
  _projHitBlock4.call(this, pr, blk);
};
const _buildProj4 = buildProjMesh;
buildProjMesh = function (p) {
  if (p.kind === 'potion') { const g = new THREE.Group(); g.add(colBox(0.2, 0.26, 0.2, 0x9040c0)); const n = colBox(0.08, 0.1, 0.08, 0xd0d0e0); n.position.y = 0.18; g.add(n); g.userData.spin = true; return g; }
  if (p.kind === 'gfire') return _buildProj4({ kind: 'fireball' });
  return _buildProj4(p);
};

// ---------- 生怪 ----------
const _spawnTick4 = Game.prototype.spawnTick;
Game.prototype.spawnTick = function (dt) {
  _spawnTick4.call(this, dt);
  this.spawn4T = (this.spawn4T || 0) - dt;
  if (this.spawn4T > 0) return;
  this.spawn4T = 1.5;
  if (this.rule && this.rule('peace')) return;
  const di = this.dayInfo();
  const byDim = {};
  for (const [, p] of this.players) if (p.alive) (byDim[p.dim] = byDim[p.dim] || []).push(p);
  for (const dim in byDim) {
    const w = this.worlds[dim]; if (!w || dim === 'gta' || dim === 'ob') continue;
    const ps = byDim[dim], P = ps[Math.floor(Math.random() * ps.length)];
    const count = t => { let n = 0; for (const [, m] of this.mobs) if (m.dim === dim && t.includes(m.type)) n++; return n; };
    const a = Math.random() * TAU, r = 22 + Math.random() * 22;
    const x = Math.floor(P.pos.x + Math.cos(a) * r), z = Math.floor(P.pos.z + Math.sin(a) * r);
    if (dim === 'ow') {
      const y = w.topY(x, z), below = w.get(x, y - 1, z);
      if (w.get(x, y, z) !== 0) continue;
      const bio = w.biomeAt ? w.biomeAt(x, z) : (w.biome ? w.biome[clamp(z, 0, w.SZ - 1) * w.SX + clamp(x, 0, w.SX - 1)] : 0);
      if (!di.night && count(['wolf', 'fox', 'rabbit', 'goat', 'horse']) < 10 && Math.random() < 0.5) {
        let type = null;
        if (below === BL.grass) type = bio === 1 ? (Math.random() < 0.5 ? 'wolf' : 'fox') : (Math.random() < 0.5 ? 'horse' : 'rabbit');
        else if (below === BL.snowy_grass || below === BL.snow) type = Math.random() < 0.5 ? 'fox' : 'rabbit';
        else if (below === BL.stone && y > 60) type = 'goat';
        else if (below === BL.sand && bio === 2) type = 'rabbit';
        if (type) { const n = type === 'wolf' ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2); for (let k = 0; k < n; k++) this.spawnMob(type, dim, x + 0.5 + k * 0.7, y, z + 0.5); }
      }
      if (di.night && count(['slime', 'witch', 'husk']) < 4 && Math.random() < 0.35 && (BINFO[below].solid) && this.blockLight(w, x, y, z) < 0.35) {
        const type = bio === 2 ? 'husk' : Math.random() < 0.55 ? 'slime' : 'witch';
        this.spawnMob(type, dim, x + 0.5, y, z + 0.5);
      }
    } else if (dim === 'nether') {
      const B = w.info.bastion;
      if (B && count(['piglin', 'hoglin']) < 8 && ps.some(p => Math.hypot(p.pos.x - B.x, p.pos.z - B.z) < 50)) {
        const sx = B.x + (Math.random() - 0.5) * (B.r * 1.4), sz = B.z + (Math.random() - 0.5) * (B.r * 1.4), sy = w.groundBelow(sx, B.y + 10, sz);
        if (sy > 0 && !boxHits(w, sx, sy, sz, 0.4, 2)) this.spawnMob(Math.random() < 0.75 ? 'piglin' : 'hoglin', dim, sx, sy, sz);
      }
      const F = w.info.fortress;
      if (F && count(['wither_skeleton']) < 3 && Math.random() < 0.3) { const room = F.rooms[Math.floor(Math.random() * F.rooms.length)]; if (ps.some(p => Math.hypot(p.pos.x - room[0], p.pos.z - room[2]) < 40)) this.spawnMob('wither_skeleton', dim, room[0] + (Math.random() - 0.5) * 6, room[1], room[2] + (Math.random() - 0.5) * 6); }
      if (count(['zpiglin']) < 6 && Math.random() < 0.4) { const y = w.groundBelow(x, 60, z); if (y > 22 && w.get(x, y, z) === 0 && w.get(x, y + 1, z) === 0 && w.get(x, y + 2, z) === 0) { const n = 1 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) this.spawnMob('zpiglin', dim, x + 0.5 + k * 0.6, y, z + 0.5); } }
      if (count(['ghast']) < 2 && Math.random() < 0.12) { const gy = 34 + Math.random() * 12; if (w.get(x, gy, z) === 0 && w.get(x, gy + 3, z) === 0 && w.get(x + 2, gy, z) === 0) { const g = this.spawnMob('ghast', dim, x + 0.5, gy, z + 0.5); g.home = gy; } }
    }
  }
};
