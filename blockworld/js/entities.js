'use strict';
// ===================== 物理 =====================
const EPS = 1e-4;
function boxHits(w, px, py, pz, hw, h) {
  const x0 = Math.floor(px - hw + EPS), x1 = Math.floor(px + hw - EPS);
  const y0 = Math.floor(py + EPS), y1 = Math.floor(py + h - EPS);
  const z0 = Math.floor(pz - hw + EPS), z1 = Math.floor(pz + hw - EPS);
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const b = w.get(x, y, z);
    if (b && BINFO[b].solid && py + EPS < y + BINFO[b].h) return true;
  }
  return false;
}
function hasGroundUnder(w, px, py, pz, hw) {
  const x0 = Math.floor(px - hw + EPS), x1 = Math.floor(px + hw - EPS);
  const z0 = Math.floor(pz - hw + EPS), z1 = Math.floor(pz + hw - EPS);
  const y0 = Math.floor(py - 0.6), y1 = Math.floor(py - EPS);
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const b = w.get(x, y, z);
    if (b && BINFO[b].solid && y + BINFO[b].h > py - 0.6) return true;
  }
  return false;
}
function sweepAxis(w, e, axis, d) {
  if (d === 0) return false;
  const hw = e.hw, h = e.h, p = e.pos;
  p[axis] += d;
  const x0 = Math.floor(p.x - hw + EPS), x1 = Math.floor(p.x + hw - EPS);
  const y0 = Math.floor(p.y + EPS), y1 = Math.floor(p.y + h - EPS);
  const z0 = Math.floor(p.z - hw + EPS), z1 = Math.floor(p.z + hw - EPS);
  let hit = false, lim = d > 0 ? Infinity : -Infinity;
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const b = w.get(x, y, z);
    if (!b || !BINFO[b].solid) continue;
    const top = y + BINFO[b].h;
    if (p.y + EPS >= top) continue;
    hit = true;
    if (axis === 'x') lim = d > 0 ? Math.min(lim, x - hw) : Math.max(lim, x + 1 + hw);
    else if (axis === 'z') lim = d > 0 ? Math.min(lim, z - hw) : Math.max(lim, z + 1 + hw);
    else lim = d > 0 ? Math.min(lim, y - h) : Math.max(lim, top);
  }
  if (hit) p[axis] = lim;
  return hit;
}
function moveEntity(w, e, dt) {
  let dx = e.vel.x * dt, dy = e.vel.y * dt, dz = e.vel.z * dt;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.3));
  dx /= n; dy /= n; dz /= n;
  e.blockedH = false;
  let ground = false;
  e.landVy = 0;
  for (let s = 0; s < n; s++) {
    const vyBefore = e.vel.y;
    if (sweepAxis(w, e, 'y', dy)) { if (dy < 0) { ground = true; e.landVy = vyBefore; } e.vel.y = 0; dy = 0; }
    for (const ax of ['x', 'z']) {
      const d = ax === 'x' ? dx : dz;
      if (!d) continue;
      if (e.sneak && e.onGround && !e.fly) {
        const nx = ax === 'x' ? e.pos.x + d : e.pos.x, nz = ax === 'z' ? e.pos.z + d : e.pos.z;
        if (!hasGroundUnder(w, nx, e.pos.y, nz, e.hw)) { e.vel[ax] = 0; if (ax === 'x') dx = 0; else dz = 0; continue; }
      }
      const oldA = e.pos[ax], oldY = e.pos.y;
      if (sweepAxis(w, e, ax, d)) {
        if ((e.onGround || ground) && e.step !== false) {
          const resolved = e.pos[ax];
          e.pos[ax] = oldA + d; e.pos.y = oldY + 0.6;
          if (!boxHits(w, e.pos.x, e.pos.y, e.pos.z, e.hw, e.h)) continue;
          e.pos[ax] = resolved; e.pos.y = oldY;
        }
        e.blockedH = true;
        e.vel[ax] = 0; if (ax === 'x') dx = 0; else dz = 0;
      }
    }
  }
  e.onGround = ground;
}
// 液體偵測
function liquidAt(w, e) {
  const x = e.pos.x, z = e.pos.z;
  const feet = w.get(x, e.pos.y + 0.1, z), mid = w.get(x, e.pos.y + e.h * 0.5, z), head = w.get(x, e.pos.y + (e.eye || e.h * 0.9), z);
  e.inWater = feet === B_WATER || mid === B_WATER;
  e.inLava = feet === B_LAVA || mid === B_LAVA;
  e.headWater = head === B_WATER;
  e.inPortal = feet === BL.nether_portal || mid === BL.nether_portal;
  e.inEndPortal = feet === BL.end_portal;
  e.onSoul = w.get(x, e.pos.y - 0.1, z) === BL.soul_sand;
  e.inFire = feet === BL.fire;
}

// ===================== 生物 =====================
const MOBS = {
  zombie: { zh: '殭屍', hp: 20, hw: 0.3, h: 1.95, speed: 2.4, hostile: 1, dmg: 3, ai: 'melee', burn: true, drops: [['rotten_flesh', 0, 2]], snd: 'zombie' },
  skeleton: { zh: '骷髏', hp: 20, hw: 0.3, h: 1.99, speed: 2.6, hostile: 1, dmg: 3, ai: 'ranged', burn: true, drops: [['bone', 0, 2], ['arrow', 0, 2]], snd: 'skeleton' },
  creeper: { zh: '苦力怕', hp: 20, hw: 0.3, h: 1.7, speed: 2.3, hostile: 1, ai: 'creeper', drops: [['gunpowder', 0, 2]], snd: 'fuse' },
  spider: { zh: '蜘蛛', hp: 16, hw: 0.65, h: 0.9, speed: 3.3, hostile: 2, dmg: 2, ai: 'melee', climb: true, drops: [['string', 0, 2]] },
  enderman: { zh: '終界使者', hp: 40, hw: 0.3, h: 2.9, speed: 3.6, hostile: 3, dmg: 7, ai: 'enderman', drops: [['ender_pearl', 1, 1, 0.7]], snd: 'enderman' },
  blaze: { zh: '烈焰使者', hp: 20, hw: 0.35, h: 1.8, speed: 2.6, hostile: 1, dmg: 5, ai: 'blaze', fly: true, drops: [['blaze_rod', 1, 1, 0.75]], fireImmune: true },
  pig: { zh: '豬', hp: 10, hw: 0.45, h: 0.9, speed: 1.6, ai: 'passive', drops: [['porkchop', 1, 3]], snd: 'pig' },
  cow: { zh: '牛', hp: 10, hw: 0.45, h: 1.4, speed: 1.4, ai: 'passive', drops: [['beef', 1, 3], ['leather', 0, 2]], snd: 'cow' },
  sheep: { zh: '羊', hp: 8, hw: 0.45, h: 1.3, speed: 1.5, ai: 'passive', drops: [['wool', 1, 1], ['mutton', 1, 2]], snd: 'sheep' },
  chicken: { zh: '雞', hp: 4, hw: 0.2, h: 0.7, speed: 1.5, ai: 'passive', drops: [['chicken', 1, 1], ['feather', 0, 2]], snd: 'chicken', slowFall: true },
  dragon: { zh: '終界龍', hp: 200, hw: 3, h: 3, speed: 14, hostile: 1, dmg: 10, ai: 'dragon', fly: true, fireImmune: true, boss: true },
  crystal: { zh: '終界水晶', hp: 1, hw: 0.7, h: 2, speed: 0, ai: 'static', fireImmune: true },
};
const DIFF_MUL = { easy: 0.5, normal: 1, hard: 1.5 };
const DIFF_ZH = { easy: '簡單', normal: '普通', hard: '困難' };
let NEXT_ID = 1;
const newId = () => (NEXT_ID++).toString(36) + Math.floor(Math.random() * 1296).toString(36);

class Mob {
  constructor(type, dim, x, y, z, id) {
    const D = MOBS[type];
    this.id = id || newId(); this.type = type; this.D = D; this.dim = dim;
    this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3();
    this.netPos = this.pos.clone();
    this.yaw = Math.random() * TAU; this.pitch = 0;
    this.hp = D.hp; this.hw = D.hw; this.h = D.h; this.eye = D.h * 0.85;
    this.onGround = false; this.target = null; this.t = 0; this.cool = 0; this.hurtT = 0; this.fireT = 0;
    this.wander = null; this.fuse = 0; this.angry = 0; this.flee = 0; this.dead = 0; this.model = null; this.age = 0;
    this.step = type !== 'crystal';
  }
  center() { return new THREE.Vector3(this.pos.x, this.pos.y + this.h / 2, this.pos.z); }
}

// 生物模型
function buildMobModel(m) {
  let M;
  switch (m.type) {
    case 'zombie': case 'skeleton': case 'enderman': M = makeHumanoid(m.type, 0); break;
    case 'creeper': case 'pig': case 'cow': case 'sheep': M = makeQuadruped(m.type); break;
    case 'chicken': M = makeChicken(); break;
    case 'spider': M = makeSpider(); break;
    case 'blaze': M = makeBlaze(); break;
    case 'dragon': M = makeDragon(); break;
    case 'crystal': M = makeCrystal(); break;
  }
  if (m.type === 'skeleton') { const bow = makeItemMesh({ id: 'bow', n: 1 }); bow.scale.setScalar(0.6); bow.rotation.set(-Math.PI / 2, 0, -Math.PI / 4 * 3); M.held.add(bow); }
  return M;
}
function animMob(m, dt, t) {
  const M = m.model; if (!M) return;
  const sp = Math.hypot(m.vel.x, m.vel.z);
  switch (m.type) {
    case 'zombie': case 'skeleton': case 'enderman': animHumanoid(M, dt, sp, { zombie: m.type === 'zombie', aim: m.type === 'skeleton' && m.target, swing: m.swing || 0 }); break;
    case 'creeper': case 'pig': case 'cow': case 'sheep': case 'spider': animQuad(M, dt, sp);
      if (m.type === 'creeper') { const s = 1 + Math.max(0, m.fuse) * 0.12 * (1 + Math.sin(t * 30) * 0.3); M.group.scale.set(s, 1 + (s - 1) * 0.5, s); }
      if (m.type === 'spider') M.legs.forEach((l, i) => l.rotation.x = Math.sin(M.phase + i) * 0.4 * Math.min(1, sp));
      break;
    case 'chicken': M.phase += dt * sp * 3; M.legs[0].rotation.x = Math.sin(M.phase) * 0.8; M.legs[1].rotation.x = -Math.sin(M.phase) * 0.8; if (!m.onGround) M.wings.forEach((w, i) => w.rotation.z = (i ? -1 : 1) * (0.5 + Math.sin(t * 25) * 0.4)); else M.wings.forEach(w => w.rotation.z = 0); break;
    case 'blaze': animBlaze(M, t); break;
    case 'dragon': animDragon(M, t); break;
    case 'crystal': M.inner.rotation.set(t * 1.5, t * 2, 0); M.outer.rotation.set(-t, t * 1.2, t * 0.6); M.inner.position.y = M.outer.position.y = 1.4 + Math.sin(t * 2) * 0.2; break;
  }
}

// ===================== 掉落物 =====================
class ItemEnt {
  constructor(stack, dim, x, y, z, vx, vy, vz, id) {
    this.id = id || newId(); this.stack = stack; this.dim = dim;
    this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3(vx || 0, vy || 0, vz || 0);
    this.hw = 0.125; this.h = 0.25; this.age = 0; this.pickDelay = 0.6; this.mesh = null; this.onGround = false;
  }
}
function buildItemEntMesh(it) {
  const g = new THREE.Group();
  const m = makeItemMesh(it.stack);
  if (m.userData.gun) m.scale.setScalar(0.9);
  else if (m.userData.block) m.scale.setScalar(0.7);
  else { m.scale.setScalar(0.42); m.children.forEach(c => c.position.set(0, 0, 0)); }
  g.add(m);
  if (it.stack.n > 1 && !m.userData.gun) { const m2 = m.clone(); m2.position.set(0.06, 0.06, 0.06); g.add(m2); }
  return g;
}

// ===================== 投射物 =====================
const PROJ = {
  arrow: { g: 20, drag: 0.99, size: 0.1, dmg: 3 },
  fireball: { g: 0, drag: 1, size: 0.3, dmg: 5 },
  dfire: { g: 0, drag: 1, size: 0.6, dmg: 6 },
  rocket: { g: 1.5, drag: 1, size: 0.15, dmg: 60 },
  pearl: { g: 20, drag: 0.99, size: 0.12, dmg: 0 },
  eye: { g: 0, drag: 1, size: 0.15, dmg: 0 },
};
class Proj {
  constructor(kind, dim, pos, vel, owner, id) {
    this.id = id || newId(); this.kind = kind; this.dim = dim;
    this.pos = pos.clone(); this.vel = vel.clone(); this.owner = owner; this.age = 0; this.mesh = null; this.dmg = PROJ[kind].dmg;
  }
}
function buildProjMesh(p) {
  const g = new THREE.Group();
  if (p.kind === 'arrow') {
    const shaft = colBox(0.05, 0.05, 0.6, 0x8a6a40); g.add(shaft);
    const tip = colBox(0.08, 0.08, 0.1, 0xcccccc); tip.position.z = -0.32; g.add(tip);
    const f = colBox(0.12, 0.02, 0.12, 0xeeeeee); f.position.z = 0.28; g.add(f);
  } else if (p.kind === 'fireball' || p.kind === 'dfire') {
    const s = p.kind === 'dfire' ? 0.9 : 0.4;
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshBasicMaterial({ color: p.kind === 'dfire' ? 0xc040ff : 0xff8020 }));
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(s * 0.6, s * 0.6, s * 0.6), new THREE.MeshBasicMaterial({ color: p.kind === 'dfire' ? 0xffb0ff : 0xffe080 }));
    g.add(m, m2);
  } else if (p.kind === 'rocket') {
    const r = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.25), gunMat('olive')); r.add(body);
    const cone = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.15), gunMat('olive')); cone.position.z = -0.2; r.add(cone);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.4), gunMat('dgr')); tail.position.z = 0.3; r.add(tail);
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: 0xffb040 })); flame.position.z = 0.55; r.add(flame);
    g.add(r);
  } else {
    const m = new THREE.Mesh(extrudedGeometry(itemArt(p.kind === 'pearl' ? 'ender_pearl' : 'eye_of_ender'), p.kind === 'pearl' ? 'ender_pearl' : 'eye_of_ender'), new THREE.MeshBasicMaterial({ vertexColors: true }));
    m.scale.setScalar(0.4); g.add(m); g.userData.spin = true;
  }
  return g;
}
