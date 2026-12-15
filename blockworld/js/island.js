'use strict';
// ===================== 方塊島 PVP 冠軍賽（方塊風格＋線上一起打） =====================
DIM_SIZE.isl = [192, 48, 192];
DIM_ZH.isl = '方塊島';
const ISL_C = 96, ISL_SEA = 17, ISL_R = 92;
const ISL_ARENAS = {
  single: { x: 51, z: 66, r: 14, name: '單挑擂台', color: '#4fc3f7' },
  team: { x: 141, z: 66, r: 16, name: '團隊擂台', color: '#ffb74d' },
  boss: { x: 96, z: 26, r: 18, name: '虛空神殿', color: '#b388ff' },
};
const ISL_SPAWN = [96.5, 0, 128.5];
function islRaw(x, z) {
  const dx = x - ISL_C, dz = z - ISL_C, d = Math.hypot(dx, dz);
  let h = Math.sin(dx * 0.06) * 2.2 + Math.cos(dz * 0.05) * 2.0 + Math.sin((dx + dz) * 0.11) * 0.9 + 2;
  const edge = Math.max(0, (d - (ISL_R - 25)) / 25);
  h -= edge * edge * 10;
  return 20 + h;
}
function islHeight(x, z) {
  let h = islRaw(x, z);
  for (const k in ISL_ARENAS) {
    const a = ISL_ARENAS[k], d = Math.hypot(x - a.x, z - a.z);
    if (d < a.r + 6) { const t = clamp((d - a.r) / 6, 0, 1); h = (islRaw(a.x, a.z) + 0.3) * (1 - t) + h * t; }
  }
  if (Math.hypot(x - ISL_SPAWN[0], z - ISL_SPAWN[2]) < 8) h = Math.max(h, ISL_SEA + 2);
  return Math.floor(h);
}
function genIsland(w) {
  const rng = mulberry32(w.seed + 77);
  for (let z = 0; z < w.SZ; z++) for (let x = 0; x < w.SX; x++) {
    const h = islHeight(x, z);
    w.g(x, 0, z, BL.bedrock);
    for (let y = 1; y <= h; y++) w.g(x, y, z, y < h - 3 ? BL.stone : y < h ? (h <= ISL_SEA + 1 ? BL.sand : BL.dirt) : (h <= ISL_SEA + 1 ? BL.sand : BL.grass));
    for (let y = h + 1; y <= ISL_SEA; y++) w.g(x, y, z, B_WATER);
  }
  // 擂台
  for (const k in ISL_ARENAS) {
    const a = ISL_ARENAS[k], y = Math.floor(islRaw(a.x, a.z) + 0.3);
    a.y = y + 1;
    const floor = k === 'boss' ? BL.obsidian : k === 'team' ? BL.sandstone : BL.stone_bricks;
    const ring = k === 'boss' ? BL.blackstone_bricks : k === 'team' ? BL.gold_block : BL.blue_concrete;
    for (let z = Math.floor(a.z - a.r - 2); z <= a.z + a.r + 2; z++) for (let x = Math.floor(a.x - a.r - 2); x <= a.x + a.r + 2; x++) {
      const d = Math.hypot(x + 0.5 - a.x, z + 0.5 - a.z);
      if (d > a.r + 0.5) continue;
      for (let yy = y - 2; yy <= y; yy++) w.g(x, yy, z, d > a.r - 1.2 ? ring : floor);
      for (let yy = y + 1; yy < y + 12; yy++) w.g(x, yy, z, 0);
    }
    const n = k === 'boss' ? 10 : 8, ph = k === 'boss' ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const an = i / n * TAU, px = Math.floor(a.x + Math.cos(an) * (a.r + 1.5)), pz = Math.floor(a.z + Math.sin(an) * (a.r + 1.5));
      const gy = islHeight(px, pz);
      for (let yy = gy + 1; yy <= y + ph; yy++) w.g(px, yy, pz, k === 'boss' ? BL.blackstone : BL.white_concrete);
      w.g(px, y + ph + 1, pz, k === 'boss' ? BL.glowstone : k === 'team' ? BL.gold_block : BL.blue_concrete);
    }
    if (k === 'boss') for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; w.g(Math.floor(a.x + Math.cos(an) * 7), y, Math.floor(a.z + Math.sin(an) * 7), BL.glowstone); }
  }
  // 出生點旗子
  const sy = islHeight(ISL_SPAWN[0], ISL_SPAWN[2]);
  for (let y = sy + 1; y <= sy + 6; y++) w.g(100, y, 128, BL.white_concrete);
  for (let y = sy + 4; y <= sy + 6; y++) for (let x = 101; x <= 103; x++) w.g(x, y, 128, BL.red_concrete);
  // 樹和石頭
  const near = (x, z, pad) => { for (const k in ISL_ARENAS) { const a = ISL_ARENAS[k]; if (Math.hypot(x - a.x, z - a.z) < a.r + pad) return true; } return Math.hypot(x - ISL_SPAWN[0], z - ISL_SPAWN[2]) < 10; };
  for (let i = 0; i < 110; i++) {
    const an = rng() * TAU, rr = rng() * 70, x = Math.floor(ISL_C + Math.cos(an) * rr), z = Math.floor(ISL_C + Math.sin(an) * rr);
    if (near(x, z, 6)) continue;
    const h = islHeight(x, z); if (h <= ISL_SEA + 1) continue;
    oakTree(w, x, h + 1, z, rng, rng() < 0.25);
  }
  for (let i = 0; i < 30; i++) {
    const an = rng() * TAU, rr = rng() * 75, x = Math.floor(ISL_C + Math.cos(an) * rr), z = Math.floor(ISL_C + Math.sin(an) * rr);
    if (near(x, z, 4)) continue;
    const h = islHeight(x, z), s = 1 + Math.floor(rng() * 2);
    for (let dz = -s; dz <= s; dz++) for (let dx = -s; dx <= s; dx++) for (let dy = 0; dy <= s; dy++) if (dx * dx + dz * dz + dy * dy * 1.5 <= s * s + 0.5) w.g(x + dx, h + 1 + dy, z + dz, rng() < 0.3 ? BL.cobblestone : BL.stone);
  }
  for (let i = 0; i < 400; i++) { const x = Math.floor(rng() * w.SX), z = Math.floor(rng() * w.SZ), h = islHeight(x, z); if (w.gget(x, h, z) === BL.grass && w.gget(x, h + 1, z) === 0) w.g(x, h + 1, z, rng() < 0.85 ? BL.tall_grass : rng() < 0.5 ? BL.poppy : BL.dandelion); }
  w.info.spawn = [ISL_SPAWN[0], sy + 1, ISL_SPAWN[2]];
  w.info.arenas = ISL_ARENAS;
  w.info.animals = [];
}

// ---------- 對手 ----------
const ISL_SINGLE = [
  { name: '疾風・小林', type: 'fast', hp: 60, dmg: 6, speed: 7.5, look: { body: 0x29b6f6, legs: 0x0d47a1, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0x0288d1, weapon: 'sword' } },
  { name: '神射手・艾蘿', type: 'ranged', hp: 60, dmg: 9, speed: 4.0, look: { body: 0x558b2f, legs: 0x33691e, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0x2e7d32, weapon: 'bow' } },
  { name: '鐵壁・巴克', type: 'tank', hp: 150, dmg: 12, speed: 3.0, size: 1.25, look: { body: 0x757575, legs: 0x424242, skin: 0x9e9e9e, head: 0xbdbdbd, helmet: 0x616161, weapon: 'axe', shield: 0x455a64 } },
  { name: '跳跳蛙・霍普', type: 'hopper', hp: 80, dmg: 10, speed: 5.0, look: { body: 0x66bb6a, legs: 0x388e3c, skin: 0x81c784, head: 0x7cc576, eye: 0xffeb3b, weapon: 'sword' } },
  { name: '火花・史帕克', type: 'ranged', hp: 90, dmg: 12, speed: 4.5, fire: true, look: { body: 0xff7043, legs: 0xbf360c, skin: 0xffcc80, head: 0xffcc80, helmet: 0xff3d00, weapon: 'bow' } },
  { name: '暗影・夏德', type: 'teleport', hp: 90, dmg: 11, speed: 5.5, look: { body: 0x37474f, legs: 0x263238, skin: 0x546e7a, head: 0x455a64, eye: 0xe040fb, weapon: 'sword', cape: 0x212121 } },
  { name: '爆破王・布姆', type: 'bomber', hp: 100, dmg: 18, speed: 4.0, look: { body: 0xd32f2f, legs: 0x212121, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0xfafafa, weapon: null } },
  { name: '劍聖・健次', type: 'melee', hp: 160, dmg: 14, speed: 5.8, look: { body: 0xeceff1, legs: 0x263238, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0x212121, weapon: 'sword', blade: 1, cape: 0x8e24aa } },
];
const ISL_TEAMS = [
  { title: '熔岩幫', foes: [
    { name: '熔岩幫・烈焰', type: 'melee', hp: 90, dmg: 9, speed: 5.2, look: { body: 0xe65100, legs: 0x3e2723, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0xff6f00, weapon: 'axe' } },
    { name: '熔岩幫・灰燼', type: 'ranged', hp: 70, dmg: 8, speed: 4.2, fire: true, look: { body: 0x6d4c41, legs: 0x3e2723, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0x4e342e, weapon: 'bow' } },
    { name: '熔岩幫・岩漿', type: 'tank', hp: 140, dmg: 11, speed: 3.2, size: 1.2, look: { body: 0xbf360c, legs: 0x3e2723, skin: 0x8d6e63, head: 0x8d6e63, weapon: 'axe', shield: 0xff3d00 } },
  ] },
  { title: '追獵隊', foes: [
    { name: '追獵隊・隊長', type: 'melee', hp: 110, dmg: 10, speed: 6.0, look: { body: 0x1565c0, legs: 0x0d47a1, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0xffd600, weapon: 'sword', cape: 0x1565c0 } },
    { name: '追獵隊・獵犬', type: 'fast', hp: 70, dmg: 7, speed: 8.0, look: { body: 0x90a4ae, legs: 0x455a64, skin: 0xbcaaa4, head: 0xbcaaa4, ears: true, snout: 0xd7ccc8, weapon: 'sword' } },
    { name: '追獵隊・鷹眼', type: 'ranged', hp: 70, dmg: 10, speed: 4.5, look: { body: 0x1b5e20, legs: 0x0d47a1, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0x1b5e20, weapon: 'bow' } },
    { name: '追獵隊・炸彈', type: 'bomber', hp: 80, dmg: 15, speed: 4.5, look: { body: 0xc62828, legs: 0x0d47a1, skin: 0xf2c9a0, head: 0xf2c9a0, helmet: 0xc62828, weapon: null } },
  ] },
];
const ISL_BOSS = { name: '虛空王・沃雷克斯', type: 'boss', hp: 900, dmg: 18, speed: 4.8, size: 1.9, look: { body: 0x311b92, legs: 0x1a0f3d, skin: 0x4527a0, head: 0x1a0f3d, eye: 0xff1744, horns: 0xe1bee7, cape: 0x6a1b9a, weapon: 'sword', blade: 2 } };
const ISL_MINIONS = [
  { name: '虛空僕從', type: 'fast', hp: 50, dmg: 6, speed: 7, look: { body: 0x4a148c, legs: 0x1a0f3d, skin: 0x7e57c2, head: 0x311b92, eye: 0xff1744, weapon: 'sword', blade: 2 } },
  { name: '虛空僕從', type: 'ranged', hp: 50, dmg: 7, speed: 4.5, look: { body: 0x4a148c, legs: 0x1a0f3d, skin: 0x7e57c2, head: 0x311b92, eye: 0xff1744, weapon: 'bow' } },
];
// 每個對手都是一種生物（線上的朋友才看得到一樣的樣子）
const ISL_TYPES = [];
function islDef(def, key) {
  const t = 'isl_' + key;
  MOBS[t] = { zh: def.name, hp: Math.round(def.hp / 2.5), hw: 0.3 * (def.size || 1), h: 1.9 * (def.size || 1), speed: def.speed * 0.62, hostile: 1, dmg: Math.max(1, Math.round(def.dmg / 5 * 2) / 2), ai: 'isl', isl: def, fireImmune: true, drops: [], snd: 'zombie' };
  ISL_TYPES.push(t);
  return t;
}
ISL_SINGLE.forEach((d, i) => d.t = islDef(d, 's' + i));
ISL_TEAMS.forEach((T, i) => T.foes.forEach((d, j) => d.t = islDef(d, 't' + i + j)));
ISL_BOSS.t = islDef(ISL_BOSS, 'boss');
ISL_MINIONS.forEach((d, i) => d.t = islDef(d, 'm' + i));
PROJ.isl_orb = { g: 0, drag: 1, size: 0.4, dmg: 3 };
PROJ.isl_bomb = { g: 20, drag: 1, size: 0.3, dmg: 3 };

// ---------- 模型（Minecraft 風格的人） ----------
const _mobSkinIsl = mobSkin;
mobSkin = function (kind, part) {
  const D = MOBS[kind];
  if (!D || !D.isl) return _mobSkinIsl(kind, part);
  const key = kind + '_' + part;
  if (skinCache[key]) return skinCache[key];
  const L = D.isl.look, rng = mulberry32(key.length * 97 + kind.charCodeAt(kind.length - 1));
  const rgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const N = (c, v = 0.14) => mulC(c, 1 - v / 2 + rng() * v);
  let fn;
  if (part === 'face') fn = (x, y) => ((y === 4 && (x === 1 || x === 2 || x === 5 || x === 6)) ? ((x === 2 || x === 5) ? rgb(L.eye || 0x111111) : [245, 245, 245]) : (L.helmet && y < 2) ? N(rgb(L.helmet)) : y === 6 && x >= 3 && x <= 4 ? mulC(rgb(L.head), 0.75) : N(rgb(L.head)));
  else if (part === 'head') fn = (x, y) => (L.helmet && y < 3 ? N(rgb(L.helmet)) : N(rgb(L.head)));
  else if (part === 'leg') fn = (x, y) => (y > 6 ? [40, 34, 30] : N(rgb(L.legs)));
  else if (part === 'arm') fn = (x, y) => (y < 3 ? N(rgb(L.body)) : N(rgb(L.skin)));
  else fn = (x, y) => (y === 5 ? mulC(rgb(L.body), 0.6) : N(rgb(L.body)));
  return (skinCache[key] = pixTex(8, 8, fn));
};
const _buildMobIsl = buildMobModel;
buildMobModel = function (m) {
  const D = m.D || MOBS[m.type];
  if (!D || !D.isl) return _buildMobIsl(m);
  const L = D.isl.look, s = D.isl.size || 1;
  const M = makeHumanoid(m.type, 0);
  if (L.ears) for (const x of [-1, 1]) { const e = colBox(0.14, 0.2, 0.08, L.head); e.position.set(x * 0.18, 0.55, 0); M.head.add(e); }
  if (L.snout) { const sn = colBox(0.24, 0.16, 0.14, L.snout); sn.position.set(0, 0.16, -0.3); M.head.add(sn); }
  if (L.horns) for (const x of [-1, 1]) { const h = colBox(0.09, 0.32, 0.09, L.horns); h.position.set(x * 0.22, 0.62, 0); h.rotation.z = -x * 0.3; M.head.add(h); }
  if (L.cape) { const c = colBox(0.5, 0.85, 0.05, L.cape); c.position.set(0, 1.05, 0.2); M.group.add(c); }
  const wid = L.weapon === 'sword' ? (L.blade === 1 ? 'gold_sword' : L.blade === 2 ? 'diamond_sword' : 'iron_sword') : L.weapon === 'axe' ? 'iron_axe' : L.weapon === 'bow' ? 'bow' : null;
  if (wid && IT[wid]) { const it = makeItemMesh({ id: wid, n: 1 }); it.scale.setScalar(0.6); it.rotation.set(-Math.PI / 2, 0, -Math.PI / 4 * 3); M.held.add(it); }
  if (L.weapon === null) { const t = colBox(0.3, 0.3, 0.3, 0xd32f2f); t.position.set(0, -0.1, -0.1); M.held.add(t); }
  if (L.shield) { const sh = colBox(0.06, 0.55, 0.45, L.shield); sh.position.set(-0.36, 0.95, -0.12); M.group.add(sh); }
  M.group.scale.setScalar(s);
  return M;
};
const _animMobIsl = animMob;
animMob = function (m, dt, t) {
  if (m.D && m.D.isl && m.model) { animHumanoid(m.model, dt, Math.hypot(m.vel.x, m.vel.z), { aim: m.D.isl.type === 'ranged' && m.target, swing: m.swing || 0 }); return; }
  _animMobIsl(m, dt, t);
};
const _buildProjIsl = buildProjMesh;
buildProjMesh = function (p) {
  if (p.kind === 'isl_orb') { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: p.col || 0xd500f9 })); g.add(b); g.userData.spin = true; return g; }
  if (p.kind === 'isl_bomb') { const g = new THREE.Group(); g.add(colBox(0.45, 0.45, 0.45, 0xd32f2f)); const w = colBox(0.47, 0.12, 0.47, 0xeeeeee); g.add(w); g.userData.spin = true; return g; }
  return _buildProjIsl(p);
};

// ---------- 遊戲流程 ----------
Object.assign(Game.prototype, {
  islInit() {
    const I = this.info;
    if (this.isHost) {
      if (!I.isl) I.isl = { single: 0, team: 0, boss: 0 };
      I.rules = Object.assign({ day: true, keepInv: true, noHunger: true }, I.rules || {});
    }
    this.islF = null; this.islWaves = []; this.islStT = 0;
    const p = this.me;
    if (!p.inv.some(Boolean)) { p.inv[0] = newStack('diamond_sword', 1); p.inv[1] = newStack('cooked_beef', 16); p.inv[2] = newStack('golden_apple', 2); }
    // 擂台的名字
    this.islLabels = [];
    for (const k in ISL_ARENAS) {
      const a = ISL_ARENAS[k], cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      const g = cv.getContext('2d'); g.font = 'bold 60px "Microsoft JhengHei","PingFang TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 12; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(a.name, 256, 64); g.fillStyle = a.color; g.fillText(a.name, 256, 64);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, fog: false }));
      sp.scale.set(22, 5.5, 1); sp.position.set(a.x, (a.y || 22) + 13, a.z); this.scene.add(sp); this.islLabels.push(sp);
    }
    $('islhud').style.display = 'block';
  },
  islArenaAt(pos) { for (const k in ISL_ARENAS) { const a = ISL_ARENAS[k]; if (Math.hypot(pos.x - a.x, pos.z - a.z) < a.r && Math.abs(pos.y - (a.y || pos.y)) < 4) return k; } return null; },
  islNext(k) {
    const P = this.info.isl || { single: 0, team: 0, boss: 0 };
    if (k === 'single') return P.single < 8 ? `第 ${P.single + 1}/8 戰：${ISL_SINGLE[P.single].name}` : null;
    if (k === 'team') { if (P.single < 8) return 'LOCK:先打完單挑擂台全部 8 位對手'; return P.team < 2 ? `團隊戰 ${P.team + 1}/2：${ISL_TEAMS[P.team].title}` : null; }
    if (k === 'boss') { if (P.team < 2) return 'LOCK:先打贏團隊擂台的兩支隊伍'; return P.boss < 1 ? `最終決戰：${ISL_BOSS.name}` : null; }
  },
  islE() {
    if (this.kind !== 'island' || this.world.dim !== 'isl') return false;
    const k = this.islArenaAt(this.me.pos);
    if (!k || this.islF) return false;
    const n = this.islNext(k);
    if (!n) { UI.toast('這個擂台已經全破了'); return true; }
    if (n.startsWith('LOCK:')) { UI.toast('🔒 ' + n.slice(5)); return true; }
    this.req({ t: 'islstart', a: k });
    return true;
  },
  islMsg(a, b, ms) {
    const el = $('islmsg'); el.innerHTML = escapeHtml(a) + (b ? '<small>' + escapeHtml(b) + '</small>' : ''); el.style.opacity = 1;
    clearTimeout(this._imt); this._imt = setTimeout(() => el.style.opacity = 0, ms || 2600);
  },
  islSay(a, b, ms) { this.islMsg(a, b, ms); this.broadcast({ t: 'islmsg', a, b, ms }); },
  // 房主：開始挑戰
  islStart(k, pid) {
    if (this.islF) return;
    const n = this.islNext(k); if (!n || n.startsWith('LOCK')) return;
    const a = ISL_ARENAS[k], P = this.info.isl;
    const parts = [];
    for (const [, p] of this.players) if (p.dim === 'isl' && p.alive && Math.hypot(p.pos.x - a.x, p.pos.z - a.z) < a.r + 3) parts.push(p.id);
    if (!parts.includes(pid)) parts.push(pid);
    const defs = k === 'single' ? [ISL_SINGLE[P.single]] : k === 'team' ? ISL_TEAMS[P.team].foes : [ISL_BOSS];
    const F = this.islF = { a: k, ids: new Set(), parts: new Set(parts), phase: 1, t: 0 };
    const mul = 1 + 0.5 * (parts.length - 1);
    defs.forEach((d, i) => this.islSpawn(d, a, i, defs.length, mul));
    for (const id of parts) this.islHeal(id);
    this.islSay('開戰！', n + (parts.length > 1 ? `（${parts.length} 人一起挑戰）` : ''), 1800);
    this.broadcastFx({ k: 'snd', s: 'levelup', p: [a.x, a.y, a.z], d: 'isl' });
  },
  islSpawn(d, a, i, total, mul) {
    const an = Math.PI * 0.5 + (i - (total - 1) / 2) * 0.5;
    const x = a.x + Math.cos(an) * a.r * 0.6, z = a.z - Math.sin(an) * a.r * 0.6;
    const m = this.spawnMob(d.t, 'isl', x, a.y + 0.2, z);
    m.hp = Math.round(m.hp * (mul || 1)); m.maxHp = m.hp; m.special = 3 + Math.random() * 2; m.strafe = Math.random() < 0.5 ? 1 : -1; m.cool = 1 + Math.random();
    this.islF.ids.add(m.id);
    return m;
  },
  islHeal(id) { if (id === this.me.id) { const p = this.me; p.hp = 20; p.food = 20; p.fireT = 0; } else if (this.net) this.net.to(id, { t: 'islheal' }); },
  islEnd(win) {
    const F = this.islF; if (!F) return;
    for (const id of F.ids) { const m = this.mobs.get(id); if (m) { this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y + 1, m.pos.z], c: [0.7, 0.3, 1], n: 16, d: 'isl' }); this.removeMob(m); } }
    for (const [, pr] of this.projs) if (pr.dim === 'isl' && F.ids.has(pr.owner)) this.removeProj(pr);
    this.islF = null; this.islWaves = [];
    const P = this.info.isl;
    if (!win) { this.islSay('挑戰失敗！', '大家都倒下了，回到擂台按 E 再試一次', 3000); return; }
    if (F.a === 'single') { P.single++; if (P.single >= 8) this.islSay('單挑擂台全破！', '團隊擂台（橘色）已解鎖', 3500); else this.islSay('勝利！', `下一位：${ISL_SINGLE[P.single].name}（按 E）`, 2800); }
    else if (F.a === 'team') { P.team++; if (P.team >= 2) this.islSay('團隊擂台全破！', '虛空神殿（紫色）已開啟……', 3500); else this.islSay('打敗熔岩幫！', '下一隊：追獵隊（按 E）', 2800); }
    else { P.boss = 1; this.islSay('🏆 你們是方塊島冠軍！', '虛空王被打倒了！謝謝遊玩', 8000); this.broadcastFx({ k: 'snd', s: 'win', p: [ISL_ARENAS.boss.x, ISL_ARENAS.boss.y, ISL_ARENAS.boss.z], d: 'isl' }); }
    for (const id of F.parts) this.islHeal(id);
    this.saveWorld && this.saveWorld();
  },
  // 每一格時間
  updateIsland(dt) {
    const p = this.me;
    // 舉盾
    this.islBlock = !!(this.input.mouseR && p.alive && !UI.screen && this.world.dim === 'isl');
    $('shieldfx').style.display = this.islBlock ? 'block' : 'none';
    if (this.isHost) this.islHost(dt);
    this.islHud();
  },
  islHost(dt) {
    const F = this.islF;
    // 衝擊波
    for (let i = this.islWaves.length - 1; i >= 0; i--) {
      const s = this.islWaves[i]; s.r += dt * 14;
      for (const [, pl] of this.players) {
        if (pl.dim !== 'isl' || !pl.alive || s.hit.has(pl.id)) continue;
        const pd = Math.hypot(pl.pos.x - s.c[0], pl.pos.z - s.c[2]);
        if (Math.abs(pd - s.r) < 1.2 && pl.pos.y - s.c[1] < 0.8) { s.hit.add(pl.id); this.hurtPlayerId(pl.id, s.dmg * DIFF_MUL[this.diff], 'mob', '虛空王', [(pl.pos.x - s.c[0]) / pd * 0.8, (pl.pos.z - s.c[2]) / pd * 0.8]); }
      }
      if (s.r >= s.max) this.islWaves.splice(i, 1);
    }
    if (F) {
      F.t += dt;
      for (const id of [...F.ids]) { const m = this.mobs.get(id); if (!m || m.dead > 0) F.ids.delete(id); }
      if (!F.ids.size) { this.islEnd(true); return; }
      const a = ISL_ARENAS[F.a];
      let alive = 0;
      for (const id of F.parts) { const pl = this.players.get(id); if (pl && pl.alive && pl.dim === 'isl' && Math.hypot(pl.pos.x - a.x, pl.pos.z - a.z) < a.r + 25) alive++; }
      if (!alive) { this.islEnd(false); return; }
    }
    this.islStT -= dt;
    if (this.islStT <= 0 && this.net) { this.islStT = 0.4; this.broadcast({ t: 'islst', p: this.info.isl, f: F ? { a: F.a, ids: [...F.ids], mx: [...F.ids].map(id => { const m = this.mobs.get(id); return m ? m.maxHp || m.D.hp : 1; }) } : null }); }
  },
  islTargets(m) {
    const F = this.islF; let best = null, bd = 1e9;
    for (const [, pl] of this.players) {
      if (pl.dim !== 'isl' || !pl.alive || pl.spectator || (F && !F.parts.has(pl.id) && Math.hypot(pl.pos.x - m.pos.x, pl.pos.z - m.pos.z) > 12)) continue;
      const d = pl.pos.distanceTo(m.pos); if (d < bd) { bd = d; best = pl; }
    }
    return best;
  },
  islShoot(m, from, to, dmg, o) {
    const v = to.clone().sub(from).normalize().multiplyScalar(o.speed || 22);
    const pr = new Proj(o.kind || 'arrow', 'isl', from.clone().addScaledVector(v.clone().normalize(), 0.6), v, m.id);
    pr.dmg = dmg; pr.ownerName = m.D.zh; if (o.col) pr.col = o.col;
    this.addProj(pr);
  },
  // 對手的 AI（從原本的方塊島移植過來）
  islAI(m, dt) {
    const w = this.worlds[m.dim], D = m.D, def = D.isl, F = this.islF, a = F ? ISL_ARENAS[F.a] : null;
    if (m.dead > 0) { m.dead -= dt; m.vel.x *= 0.8; m.vel.z *= 0.8; if (m.dead <= 0) { this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y + 1, m.pos.z], c: [1, 1, 1], n: 18, d: m.dim }); this.removeMob(m); } return; }
    if (!F || !F.ids.has(m.id)) { this.removeMob(m); return; }
    m.hurtT -= dt; m.cool -= dt; m.special -= dt;
    const T = m.target = this.islTargets(m), diff = DIFF_MUL[this.diff];
    let mx = 0, mz = 0, speed = D.speed;
    const size = def.size || 1;
    // 虛空王第二階段
    if (def.type === 'boss' && (m.phase || 1) === 1 && m.hp < (m.maxHp || D.hp) * 0.5) {
      m.phase = 2;
      this.islSay('虛空王憤怒了！', '第二階段：召喚手下＋連續衝擊波', 2200);
      const mul = 1 + 0.5 * (F.parts.size - 1);
      ISL_MINIONS.forEach((d, i) => this.islSpawn(d, a, i, 2, mul));
    }
    if (def.type === 'boss' && m.phase === 2) speed *= 1.25;
    if (T) {
      const dx = T.pos.x - m.pos.x, dz = T.pos.z - m.pos.z, dist = Math.hypot(dx, dz) || 0.01, ux = dx / dist, uz = dz / dist;
      const go = (x, z) => { mx = x; mz = z; };
      switch (def.type) {
        case 'ranged':
          if (dist < 7) go(-ux, -uz); else if (dist > 13) go(ux, uz); else go(-uz * m.strafe, ux * m.strafe);
          if (m.special < 0) { m.strafe *= -1; m.special = 2 + Math.random() * 2; }
          if (m.cool <= 0 && dist < 26) {
            m.cool = def.fire ? 1.4 : 1.6; m.swing = 1;
            const from = new THREE.Vector3(m.pos.x, m.pos.y + 1.5 * size, m.pos.z), to = new THREE.Vector3(T.pos.x, T.pos.y + 1.1, T.pos.z);
            if (T.vel) to.addScaledVector(T.vel, dist / 24);
            if (def.fire) this.islShoot(m, from, to, D.dmg * diff, { kind: 'isl_orb', speed: 15, col: 0xff6d00 });
            else this.islShoot(m, from, to.add(new THREE.Vector3(0, dist * 0.03, 0)), D.dmg * diff, { speed: 26 });
          }
          break;
        case 'hopper':
          if (dist > 1.5) go(ux, uz);
          if (m.special < 0 && m.onGround) { m.vel.y = 10; m.special = 2.2; m.vel.x += ux * 5; m.vel.z += uz * 5; m.hop = true; }
          if (m.hop && m.onGround && m.vel.y <= 0 && m.airT > 0.2) { m.hop = false; if (dist < 3) this.hurtPlayerId(T.id, D.dmg * diff, 'mob', D.zh, [ux * 0.6, uz * 0.6]); this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y, m.pos.z], c: [0.4, 0.8, 0.4], n: 12, d: 'isl' }); }
          break;
        case 'teleport':
          if (dist > 1.5) go(ux, uz);
          if (m.special < 0) {
            m.special = 4 + Math.random() * 2;
            this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y + 1, m.pos.z], c: [0.9, 0.25, 1], n: 16, d: 'isl' });
            const yaw = T.yaw || 0, bx = T.pos.x + Math.sin(yaw) * 2.2, bz = T.pos.z + Math.cos(yaw) * 2.2;
            if (!boxHits(w, bx, T.pos.y, bz, m.hw, m.h)) { m.pos.set(bx, T.pos.y, bz); m.vel.set(0, 0, 0); }
            this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y + 1, m.pos.z], c: [0.9, 0.25, 1], n: 16, d: 'isl' });
            this.broadcastFx({ k: 'snd', s: 'pearl', p: [m.pos.x, m.pos.y, m.pos.z], d: 'isl' });
            m.cool = 0.45;
          }
          break;
        case 'bomber':
          if (dist < 7) go(-ux, -uz); else if (dist > 12) go(ux, uz); else go(-uz * m.strafe, ux * m.strafe);
          if (m.cool <= 0 && dist < 20) {
            m.cool = 2.3; m.swing = 1;
            const t = 1.1, from = new THREE.Vector3(m.pos.x, m.pos.y + 1.8, m.pos.z);
            const v = new THREE.Vector3((T.pos.x - from.x) / t, 0, (T.pos.z - from.z) / t); v.y = (T.pos.y - from.y) / t + 0.5 * 20 * t;
            const pr = new Proj('isl_bomb', 'isl', from, v, m.id); pr.dmg = D.dmg * diff; pr.ownerName = D.zh; this.addProj(pr);
          }
          break;
        case 'boss':
          if (dist > 3) go(ux, uz);
          if (m.special < 0) {
            m.special = m.phase === 2 ? 3.2 : 5;
            if (Math.random() < 0.45 && m.onGround) { m.vel.y = 11; m.slam = true; }
            else {
              const from = new THREE.Vector3(m.pos.x, m.pos.y + 3.2, m.pos.z), n = m.phase === 2 ? 7 : 5;
              for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 0.18, c = Math.cos(off), s = Math.sin(off); const dxr = ux * c - uz * s, dzr = ux * s + uz * c; this.islShoot(m, from, new THREE.Vector3(from.x + dxr * 10, T.pos.y + 1.2, from.z + dzr * 10), 2 * diff, { kind: 'isl_orb', speed: 14 }); }
              this.broadcastFx({ k: 'snd', s: 'blaze', p: [m.pos.x, m.pos.y, m.pos.z], d: 'isl' });
            }
          }
          if (m.slam && m.onGround && m.airT > 0.25) {
            m.slam = false;
            this.islWave([m.pos.x, m.pos.y, m.pos.z], m.phase === 2 ? 16 : 12, 3);
            if (m.phase === 2) setTimeout(() => { if (this.mobs.has(m.id)) this.islWave([m.pos.x, m.pos.y, m.pos.z], 18, 2.5); }, 400);
          }
          break;
        default:
          if (dist > 1.6 * size) go(ux, uz); else if (def.type === 'fast') go(-uz * m.strafe * 0.5, ux * m.strafe * 0.5);
          if (def.type === 'melee' && m.special < 0 && dist < 9 && dist > 4) { m.special = 4; m.vel.x += ux * 14; m.vel.z += uz * 14; m.dash = 0.35; }
      }
      // 近戰攻擊
      const range = 1.9 * size + 0.4;
      if (['melee', 'fast', 'tank', 'hopper', 'teleport', 'boss'].includes(def.type) && dist < range && Math.abs(T.pos.y - m.pos.y) < 2.2 && m.cool <= 0) {
        m.cool = def.type === 'fast' ? 0.7 : def.type === 'tank' ? 1.6 : def.type === 'boss' ? 1.2 : 1.0; m.swing = 1;
        this.hurtPlayerId(T.id, D.dmg * diff, 'mob', D.zh, [ux * 0.7, uz * 0.7]);
      }
      m.yaw = Math.atan2(-dx, -dz);
    }
    // 移動
    const k = m.onGround ? 10 : 2;
    if ((m.dash || 0) > 0) m.dash -= dt;
    else { m.vel.x += (mx * speed - m.vel.x) * Math.min(1, k * dt); m.vel.z += (mz * speed - m.vel.z) * Math.min(1, k * dt); }
    if (m.blockedH && m.onGround && (mx || mz)) m.vel.y = 8.6;
    if (m.swing > 0) m.swing -= dt * 3;
    m.vel.y -= GRAV * dt;
    m.airT = m.onGround ? 0 : (m.airT || 0) + dt;
    moveEntity(w, m, dt);
    // 不要離開擂台太遠
    if (a) { const ax = m.pos.x - a.x, az = m.pos.z - a.z, ad = Math.hypot(ax, az); if (ad > a.r + 6) { m.pos.x = a.x + ax / ad * (a.r + 6); m.pos.z = a.z + az / ad * (a.r + 6); } }
    if (m.pos.y < 5) m.pos.set(a ? a.x : m.pos.x, a ? a.y + 1 : 30, a ? a.z : m.pos.z);
  },
  islWave(c, max, dmg) {
    this.islWaves.push({ c, r: 1, max, dmg, hit: new Set() });
    this.broadcastFx({ k: 'islring', p: c, m: max, d: 'isl' });
    this.broadcastFx({ k: 'part', p: [c[0], c[1] + 0.5, c[2]], c: [0.85, 0.2, 1], n: 30, v: 8, d: 'isl' });
    this.broadcastFx({ k: 'snd', s: 'explode', p: c, d: 'isl' });
  },
  // 畫面
  islHud() {
    const P = this.info.isl || { single: 0, team: 0, boss: 0 };
    let h = '<h3>🏆 冠軍之路</h3>';
    h += `<div class="${P.single >= 8 ? 'done' : 'cur'}">🔵 單挑擂台 ${P.single}/8</div>`;
    h += `<div class="${P.team >= 2 ? 'done' : P.single >= 8 ? 'cur' : 'lock'}">🟠 團隊擂台 ${P.team}/2</div>`;
    h += `<div class="${P.boss ? 'done' : P.team >= 2 ? 'cur' : 'lock'}">🟣 虛空神殿 ${P.boss}/1</div>`;
    const el = $('islprog'); if (el._h !== h) { el._h = h; el.innerHTML = h; }
    // 對手血條
    const F = this.isHost ? (this.islF ? { ids: [...this.islF.ids], mx: [...this.islF.ids].map(id => { const m = this.mobs.get(id); return m ? m.maxHp || m.D.hp : 1; }) } : null) : this.islFc;
    let b = '';
    if (F) F.ids.forEach((id, i) => { const m = this.mobs.get(id); if (!m) return; const max = (F.mx && F.mx[i]) || MOBS[m.type].hp; b += `<div class="ebar">${escapeHtml(m.D.zh)}<i><b style="width:${clamp(m.hp / Math.max(max, m.hp) * 100, 0, 100)}%"></b></i></div>`; });
    const eb = $('islbars'); if (eb._h !== b) { eb._h = b; eb.innerHTML = b; }
    // 提示
    const pr = $('islprompt');
    const k = !F && this.world.dim === 'isl' && this.islArenaAt(this.me.pos);
    let t = '';
    if (k) { const n = this.islNext(k); t = !n ? '✔ 這個擂台已經全破' : n.startsWith('LOCK:') ? '🔒 ' + n.slice(5) : `按 <b>${document.body.classList.contains('touch') ? '物品欄' : 'E'}</b> 開始 — ${escapeHtml(n)}`; }
    if (pr._h !== t) { pr._h = t; pr.innerHTML = t; pr.style.display = t ? 'block' : 'none'; }
  },
});
// 用 initMode3 / updateMode3 接起來
const _initM3Isl = Game.prototype.initMode3;
Game.prototype.initMode3 = function () { _initM3Isl.call(this); if (this.kind === 'island') this.islInit(); };
const _updM3Isl = Game.prototype.updateMode3;
Game.prototype.updateMode3 = function (dt) { _updM3Isl.call(this, dt); if (this.kind === 'island') this.updateIsland(dt); };
const _upMobIsl = Game.prototype.updateMob;
Game.prototype.updateMob = function (m, dt) { if (m.D && m.D.isl) return this.islAI(m, dt); return _upMobIsl.call(this, m, dt); };
const _handleReqIsl = Game.prototype.handleReq;
Game.prototype.handleReq = function (pid, m) { if (m.t === 'islstart') { if (this.kind === 'island') this.islStart(m.a, pid); return; } return _handleReqIsl.call(this, pid, m); };
const _onHostIsl = Game.prototype.onHostMsg;
Game.prototype.onHostMsg = function (m) {
  if (m.t === 'islst') { this.info.isl = m.p; this.islFc = m.f; return; }
  if (m.t === 'islmsg') { this.islMsg(m.a, m.b, m.ms); return; }
  if (m.t === 'islheal') { const p = this.me; p.hp = 20; p.food = 20; p.fireT = 0; return; }
  return _onHostIsl.call(this, m);
};
const _doFxIsl = Game.prototype.doFx;
Game.prototype.doFx = function (fx) {
  if (fx.k === 'islring') {
    if (this.world.dim !== 'isl') return;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.4, 40), new THREE.MeshBasicMaterial({ color: 0xd500f9, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(fx.p[0], fx.p[1] + 0.15, fx.p[2]); this.scene.add(ring);
    let r = 1; const t0 = performance.now();
    const tick = () => { r = 1 + (performance.now() - t0) / 1000 * 14; ring.scale.setScalar(r); ring.material.opacity = 0.85 * (1 - r / fx.m); if (r < fx.m) requestAnimationFrame(tick); else { this.scene.remove(ring); ring.geometry.dispose(); } };
    tick(); return;
  }
  return _doFxIsl.call(this, fx);
};
// 擋箭牌：舉盾減傷 75%，而且走比較慢
const _hurtIsl = Game.prototype.hurtLocal;
Game.prototype.hurtLocal = function (dmg, cause, from, kb) {
  if (this.kind === 'island' && this.islBlock && cause !== 'void' && cause !== 'fall') { dmg *= 0.25; SFX.play('hit', 0.6); if (kb) kb = [kb[0] * 0.4, kb[1] * 0.4]; }
  return _hurtIsl.call(this, dmg, cause, from, kb);
};
const _updPlIsl = Game.prototype.updatePlayer;
Game.prototype.updatePlayer = function (dt) {
  _updPlIsl.call(this, dt);
  if (this.kind === 'island' && this.islBlock && !this.me.veh) { const p = this.me; p.pos.x -= p.vel.x * dt * 0.55; p.pos.z -= p.vel.z * dt * 0.55; }
};
// 鐵壁：35% 機率擋住
const _dmgMobIsl = Game.prototype.damageMob;
Game.prototype.damageMob = function (m, dmg, pid, kb, cause) {
  if (m.D && m.D.isl && m.D.isl.type === 'tank' && Math.random() < 0.35) { dmg *= 0.3; this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y + 1.2, m.pos.z], c: [0.8, 0.8, 0.8], n: 6, d: m.dim }); this.broadcastFx({ k: 'snd', s: 'hit', p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim }); }
  if (m.D && m.D.isl && kb) kb = [kb[0] / (m.D.isl.size || 1), kb[1] / (m.D.isl.size || 1)];
  return _dmgMobIsl.call(this, m, dmg, pid, kb, cause);
};
// 子彈：虛空球、炸彈（不會炸壞方塊）
const _projHitIsl = Game.prototype.projHit, _projBlkIsl = Game.prototype.projHitBlock;
Game.prototype.projHit = function (pr, h) {
  if (pr.kind === 'isl_orb') { if (h.kind !== 'mob') this.hurtPlayerId(h.e.id, pr.dmg, 'mob', pr.ownerName); this.removeProj(pr); return; }
  if (pr.kind === 'isl_bomb') { this.islBomb(pr); return; }
  return _projHitIsl.call(this, pr, h);
};
Game.prototype.projHitBlock = function (pr, blk) {
  if (pr.kind === 'isl_orb') { this.broadcastFx({ k: 'part', p: [pr.pos.x, pr.pos.y, pr.pos.z], c: [0.85, 0.3, 1], n: 6, d: pr.dim }); this.removeProj(pr); return; }
  if (pr.kind === 'isl_bomb') { this.islBomb(pr); return; }
  return _projBlkIsl.call(this, pr, blk);
};
Game.prototype.islBomb = function (pr) {
  this.broadcastFx({ k: 'boom', p: [pr.pos.x, pr.pos.y, pr.pos.z], r: 3, d: pr.dim });
  this.broadcastFx({ k: 'snd', s: 'explode', p: [pr.pos.x, pr.pos.y, pr.pos.z], d: pr.dim });
  for (const [, pl] of this.players) if (pl.dim === pr.dim && pl.alive && pl.pos.distanceTo(pr.pos) < 3.4) { const d = Math.max(0.3, pl.pos.distanceTo(pr.pos)); this.hurtPlayerId(pl.id, pr.dmg, 'mob', pr.ownerName, [(pl.pos.x - pr.pos.x) / d, (pl.pos.z - pr.pos.z) / d]); }
  this.removeProj(pr);
};
// 方塊島不能挖、不能放方塊、不會自己生怪
const _breakInfoIsl = breakInfo;
breakInfo = function (bid, held, creative) { const r = _breakInfoIsl(bid, held, creative); if (typeof game !== 'undefined' && game && game.kind === 'island' && game.world && game.world.dim === 'isl' && !creative) return Object.assign({}, r, { time: Infinity }); return r; };
const _placeIsl = Game.prototype.placeBlock;
Game.prototype.placeBlock = function (hit, st) { if (this.kind === 'island' && this.world.dim === 'isl' && !this.creative) return false; return _placeIsl.call(this, hit, st); };
const _spawnTickIsl = Game.prototype.spawnTick;
Game.prototype.spawnTick = function (dt) { if (this.kind === 'island') return; return _spawnTickIsl.call(this, dt); };
// 死掉以後回到出生點，戰鬥中的對手先離開那個人
const _upd5 = Game.prototype.update;
Game.prototype.update = function (dt) { _upd5.call(this, dt); if (this.kind !== 'island') { const h = $('islhud'); if (h.style.display !== 'none') h.style.display = 'none'; } };
