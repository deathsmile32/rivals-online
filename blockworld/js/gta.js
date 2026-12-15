'use strict';
// ===================== GTA 模式 =====================
defI('cash', '現金', { stack: 1e9, cat: 'mat', art: P => { P.rect(1, 4, 14, 11, (x, y) => (x === 1 || x === 14 || y === 4 || y === 11 ? [40, 120, 50] : [110, 190, 110])); P.disc(7.5, 7.5, 2, () => [40, 120, 50]); P.set(7, 7, [200, 240, 200]); } });
Object.assign(MOBS, {
  citizen: { zh: '市民', hp: 12, hw: 0.3, h: 1.9, speed: 1.5, ai: 'citizen', gta: true, drops: [] },
  cop: { zh: '警察', hp: 24, hw: 0.3, h: 1.9, speed: 3.6, ai: 'cop', gta: true, drops: [['mag_pistol', 0, 1]], gun: 'glock17', dmg: 3, rate: 1.0, acc: 0.45 },
  soldier: { zh: '軍人', hp: 40, hw: 0.3, h: 1.9, speed: 3.8, ai: 'cop', gta: true, drops: [['mag_rifle', 0, 1]], gun: 'ak47', dmg: 4, rate: 0.35, acc: 0.35 },
  pheli: { zh: '警用直升機', hp: 160, hw: 1.6, h: 2.6, speed: 12, ai: 'pheli', gta: true, fly: true, fireImmune: true, gun: 'm16', dmg: 3, rate: 0.5, acc: 0.3, drops: [] },
});
const OUTFITS = [0, 6, 10, 2, 14, 12, 4, 8];
const OUTFIT_ZH = ['青綠 T 恤', '紅色上衣', '藍色上衣', '綠色上衣', '黃色上衣', '紫色上衣', '橘色上衣', '黑色上衣'];

// 警察、軍人皮膚
const _mobSkin = mobSkin;
mobSkin = function (kind, part) {
  if (kind !== 'cop' && kind !== 'soldier') return _mobSkin(kind, part);
  const key = kind + '_' + part;
  if (skinCache[key]) return skinCache[key];
  const rng = mulberry32(key.length * 31 + part.length);
  const N = (c, v = 0.14) => mulC(c, 1 - v / 2 + rng() * v);
  const SK = [214, 170, 130];
  const cloth = kind === 'cop' ? [36, 52, 110] : [84, 100, 60];
  const camo = (x, y) => (kind === 'soldier' && hash3(x, y, part.length) < 0.35 ? [60, 74, 40] : null);
  let fn;
  switch (part) {
    case 'face': fn = (x, y) => (y < 2 ? N(cloth) : y === 2 && x < 8 && kind === 'cop' ? [20, 20, 30] : y === 4 && (x === 2 || x === 5) ? [40, 40, 60] : y === 6 && x >= 3 && x <= 4 ? mulC(SK, 0.75) : N(SK, 0.06)); break;
    case 'head': fn = (x, y) => (y < 3 ? N(cloth) : N(SK, 0.06)); break;
    case 'top': fn = () => N(cloth); break;
    case 'shirt': fn = (x, y) => camo(x, y) || (kind === 'cop' && x === 5 && y === 2 ? [230, 200, 60] : N(cloth)); break;
    case 'arm': fn = (x, y) => (y < 5 ? camo(x, y) || N(cloth) : N(SK, 0.06)); break;
    case 'leg': fn = (x, y) => (y > 6 ? [30, 30, 30] : camo(x, y) || N(mulC(cloth, 0.7))); break;
  }
  return (skinCache[key] = pixTex(8, 8, fn));
};
const _buildMobModel = buildMobModel;
buildMobModel = function (m) {
  if (m.type === 'citizen') { const H = makeHumanoid('player', Math.abs(strSeed(m.id)) % 64); return H; }
  if (m.type === 'cop' || m.type === 'soldier') { const H = makeHumanoid(m.type, 0); updateHeld(H, { id: m.D.gun, n: 1, a: 1 }); if (m.type === 'cop') { const cap = colBox(0.54, 0.12, 0.6, 0x1c2850); cap.position.set(0, 0.52, -0.04); H.head.add(cap); } else { const helm = colBox(0.56, 0.2, 0.56, 0x4a5a34); helm.position.y = 0.5; H.head.add(helm); } return H; }
  if (m.type === 'pheli') { const M = buildVehicleModel({ type: 'heli', color: 0x203060, owner: null }); M.kind = 'pheli'; return M; }
  return _buildMobModel(m);
};
const _animMob = animMob;
animMob = function (m, dt, t) {
  if (m.type === 'pheli') { const M = m.model; if (M) { M.extra.rotor.rotation.y += dt * 30; M.extra.tail.rotation.x += dt * 40; M.body.rotation.set(m.pitch || 0, 0, 0); } return; }
  if (m.D && m.D.gta) { const M = m.model; if (!M) return; animHumanoid(M, dt, Math.hypot(m.vel.x, m.vel.z), { aim: m.type !== 'citizen' && !!m.target, swing: m.swing || 0 }); if (m.type === 'citizen' && m.flee > 0) { M.armL.rotation.x = -2.6; M.armR.rotation.x = -2.6; } return; }
  _animMob(m, dt, t);
};

// 玩家資料：錢、房子、通緝、衣服
const _pData = Player.prototype.data, _pLoad = Player.prototype.load, _pAdd = Player.prototype.add;
Player.prototype.data = function () { return Object.assign(_pData.call(this), { money: this.money || 0, house: this.house == null ? null : this.house, outfit: this.outfit == null ? null : this.outfit }); };
Player.prototype.load = function (d) { _pLoad.call(this, d); if (!d) return; this.money = d.money || 0; this.house = d.house == null ? null : d.house; this.outfit = d.outfit == null ? null : d.outfit; if (this.outfit != null) this.variant = OUTFITS[this.outfit] + (this.variant & 1) * 0 + 16 * ((this.variant >> 4) & 3); };
Player.prototype.add = function (stack) { if (stack && stack.id === 'cash') { this.money = (this.money || 0) + stack.n; if (this.local) UI.cashFx(stack.n); return 0; } return _pAdd.call(this, stack); };

// 道路的路口表
const ROAD_X = CITY_ROADS.map(r => {
  const list = [];
  CITY_ROADS.forEach((q, qi) => {
    if (q.ax === r.ax) return;
    if (q.c >= r.a - 1 && q.c <= r.b + 1 && r.c >= q.a - 1 && r.c <= q.b + 1) list.push({ t: q.c, q: qi });
  });
  return list.sort((a, b) => a.t - b.t);
});
const laneOff = (r, dir) => (r.ax === 'x' ? dir : -dir) * 2.2;
const wrapA = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

const GUN_SHOP = [['glock17', 500], ['mp5', 1500], ['ak47', 3000], ['m16', 3500], ['p90', 5000], ['mg42', 9000], ['light50', 12000], ['rpg7', 15000],
  ['mag_pistol', 40], ['mag_smg', 60], ['mag_rifle', 80], ['mag_fast', 100], ['ammo_box', 300], ['mag_sniper', 150], ['rocket', 400],
  ['iron_helmet', 600], ['iron_chestplate', 1200], ['iron_leggings', 900], ['iron_boots', 500], ['golden_apple', 250], ['cooked_beef', 20]];
const MISSIONS = [
  { k: 'deliver', zh: '送貨', desc: '開貨車把貨送到指定地點（限時）', pay: 1200 },
  { k: 'hit', zh: '暗殺', desc: '找到目標並解決他（會被通緝）', pay: 2000 },
  { k: 'taxi', zh: '計程車', desc: '開車去載客人，送到目的地', pay: 600 },
  { k: 'flight', zh: '飛行挑戰', desc: '開飛機穿過天上的 6 個圓圈', pay: 3000 },
];

Object.assign(Game.prototype, {
  initGTA() {
    this.vehicles = new Map();
    const w = this.getWorld('gta');
    if (this.isHost) {
      const sv = this.save.vehicles;
      if (sv) for (const a of sv) { const v = this.spawnVehicle(a[0], 'gta', a[1], a[2], a[3], a[4]); v.owner = a[5] || null; if (a[6] != null) v.color = a[6]; }
      else {
        for (const [t, x, y, z, yaw] of w.info.cars) this.spawnVehicle(t, 'gta', x, y, z, yaw);
        const A = w.info.airport;
        this.spawnVehicle('plane', 'gta', A.plane[0], A.plane[1], A.plane[2], A.plane[3]);
        this.spawnVehicle('heli', 'gta', A.heli[0], A.heli[1], A.heli[2], A.heli[3]);
      }
      if (!this.pdata[this.me.name] && !this.save.owner) this.starterKit(this.me);
    }
    this.markers = []; this.mission = null; this.buildMinimap(w);
    this.me.wanted = this.me.wanted || 0; this.me.lostT = 0;
  },
  starterKit(p) {
    p.money = 500;
    const g = newStack('glock17'); g.a = 20; p.inv[0] = g; p.inv[1] = newStack('mag_pistol', 3); p.inv[2] = newStack('cooked_beef', 5);
  },
  gtaSpawn(p) {
    const w = this.worlds.gta;
    if (p.house != null) { const h = w.info.houses.find(x => x.id === p.house); if (h) return [h.x, h.y, h.z]; }
    return w.info.hospital || w.info.spawn;
  },
  // ---------- 載具 ----------
  spawnVehicle(type, dim, x, y, z, yaw, id) {
    const v = new Vehicle(type, dim, x, y, z, yaw, id);
    this.vehicles.set(v.id, v);
    return v;
  },
  removeVehicle(v) {
    if (v.model) this.entGroup.remove(v.model.group);
    this.vehicles.delete(v.id);
    if (this.me.veh === v.id) this.exitVehicle(true);
  },
  vehFx(v, kind, n) {
    if (kind === 'crash') { this.particles.burst(v.pos.x, v.pos.y + 1, v.pos.z, [0.7, 0.7, 0.7], 8, 4, 0.5); sfxAt('hit', v.pos, this.me.pos, 40); if (v.id === this.me.veh) this.shake = Math.max(this.shake, Math.min(0.6, n / 40)); }
  },
  nearVehicle(p, maxD) {
    let best = null, bd = 1e9;
    for (const [, v] of this.vehicles) {
      if (v.dim !== p.dim || v.hp <= 0) continue;
      const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) - v.D.L / 2;
      if (d < (maxD || 1.8) && Math.abs(v.pos.y - p.pos.y) < 3 && d < bd) { bd = d; best = v; }
    }
    return best;
  },
  tryEnterExit() {
    const p = this.me;
    if (!p.alive) return;
    if (p.veh) { this.exitVehicle(); return; }
    const v = this.nearVehicle(p);
    if (!v) { UI.toast('附近沒有車'); return; }
    if (v.driver && v.driver !== p.id) { UI.toast('有人在開這台車'); return; }
    if (v.npc) {
      // 搶車
      if (v.npc === 'cop') this.onCrime('copcar'); else this.onCrime('jack');
      this.req({ t: 'jack', id: v.id });
    }
    v.npc = null; v.driver = p.id; v.ai = null;
    p.veh = v.id; p.camOff = 0; p.camPitch = 0.25;
    if (this.mode === 'client') this.send({ t: 'enter', id: v.id });
    SFX.play('door');
    if (TOUCH) UI.toast('上車：' + v.D.zh + (v.D.kind === 'plane' ? '（搖桿往前加油門、左右轉彎，跳＝拉起、蹲＝壓下）' : v.D.kind === 'heli' ? '（搖桿前後左右，跳＝上升、蹲＝下降）' : '（搖桿開車，跳＝手剎車）'));
    else     UI.toast('上車：' + v.D.zh + (v.D.kind === 'plane' ? '（W 加油門、A/D 轉彎、空白鍵拉起、Shift 壓下）' : v.D.kind === 'heli' ? '（W/S 前後、A/D 轉向、空白鍵上升、Shift 下降）' : '（W 油門、S 剎車／倒車、A/D 轉彎、空白鍵手剎車）'));
  },
  exitVehicle(silent) {
    const p = this.me, v = this.vehicles.get(p.veh);
    p.veh = null;
    if (!v) return;
    v.driver = null;
    const left = new THREE.Vector3(-Math.cos(v.yaw), 0, Math.sin(v.yaw));
    const w = this.world;
    const tryPos = [left.clone().multiplyScalar(v.D.W / 2 + 0.7), left.clone().multiplyScalar(-(v.D.W / 2 + 0.7)), v.fwd().multiplyScalar(v.D.L / 2 + 0.8)];
    let placed = false;
    for (const o of tryPos) {
      const x = v.pos.x + o.x, z = v.pos.z + o.z;
      let y = Math.floor(v.pos.y);
      for (let k = 0; k < 4 && boxHits(w, x, y, z, p.hw, p.h); k++) y++;
      if (!boxHits(w, x, y, z, p.hw, p.h)) { p.pos.set(x, y, z); placed = true; break; }
    }
    if (!placed) p.pos.set(v.pos.x, v.pos.y + v.D.H + 0.1, v.pos.z);
    p.vel.set(v.vel.x * 0.5, 0, v.vel.z * 0.5);
    p.yaw = v.yaw;
    if (this.mode === 'client') this.send({ t: 'exit', id: v.id, s: this.vstate(v) });
    if (!silent) SFX.play('door');
  },
  vstate(v) { return [v.id, +v.pos.x.toFixed(2), +v.pos.y.toFixed(2), +v.pos.z.toFixed(2), +v.yaw.toFixed(3), +v.pitch.toFixed(3), +v.roll.toFixed(3), +v.spd.toFixed(2), Math.ceil(v.hp), +(v.throttle || 0).toFixed(2), +(v.rotor || 0).toFixed(2)]; },
  applyVState(v, s) {
    v.netPos.set(s[1], s[2], s[3]); v.netYaw = s[4]; v.pitch = s[5]; v.roll = s[6]; v.spd = s[7]; if (s[8] != null) v.hp = s[8]; v.throttle = s[9]; v.rotor = s[10];
    if (v.pos.distanceToSquared(v.netPos) > 400) v.pos.copy(v.netPos);
  },
  updateDriving(dt) {
    const p = this.me, v = this.vehicles.get(p.veh);
    if (!v) { p.veh = null; return; }
    const ui = !!UI.screen || UI.chatOpen;
    const k = a => !ui && this.keyDown(a);
    let thr = (k('fwd') ? 1 : 0) - (k('back') ? 1 : 0) - (ui ? 0 : this.touchMove.y);
    let steer = (k('left') ? 1 : 0) - (k('right') ? 1 : 0) - (ui ? 0 : this.touchMove.x);
    const up = k('jump') || this.touchJump, down = k('sneak') || this.touchSneak;
    thr = clamp(thr, -1, 1); steer = clamp(steer, -1, 1);
    const inp = { thr, steer, up, down, brake: (v.D.kind === 'car' || v.D.kind === 'bike') && up };
    stepVehicle(this, v, dt, inp);
    if (v.D.kind === 'heli' && (v.driver)) v.rotor = Math.max(v.rotor, 0.01);
    p.pos.set(v.pos.x, v.pos.y + 0.3, v.pos.z); p.vel.copy(v.vel); p.onGround = true; p.fallTop = null;
    // 車子壞掉起火
    if (v.hp <= 0) { v.fireT = (v.fireT || 0) + dt; if (v.fireT > 3) { this.req({ t: 'vboom', id: v.id }); } }
    if (v.D.kind === 'bike' || v.hp < v.D.hp * 0.3) { /* 機車沒有保護 */ }
    if (!this.creative) { liquidAt(this.world, p); if (p.headWater && v.D.kind !== 'plane') { /* 沉車 */ } }
    if (Math.floor(this.t * 10) !== Math.floor((this.t - dt) * 10) && Math.abs(v.spd) > 1 && Math.random() < 0.3) sfxAt('dig', v.pos, null);
  },
  chaseCam(cam, dt) {
    const p = this.me, v = this.vehicles.get(p.veh);
    if (!v) return;
    p.camOff = (p.camOff || 0) * Math.pow(Math.abs(v.spd) > 3 && !this._camDrag ? 0.2 : 1, dt);
    const yaw = v.yaw + (p.camOff || 0), pitch = clamp(p.camPitch == null ? 0.25 : p.camPitch, -0.3, 1.2);
    const dist = v.D.L * 0.9 + 4.5 + Math.abs(v.spd) * 0.05;
    const tgt = new THREE.Vector3(v.pos.x, v.pos.y + v.D.H * 0.8 + 0.6, v.pos.z);
    const back = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const hit = this.world.raycast(tgt, back, dist, id => BINFO[id].opaque);
    const d = hit ? Math.max(1, hit.dist - 0.3) : dist;
    const want = tgt.clone().addScaledVector(back, d);
    if (!this._camPos || this._camPos.distanceTo(want) > 30) this._camPos = want.clone();
    this._camPos.lerp(want, Math.min(1, dt * 8));
    cam.position.copy(this._camPos);
    cam.lookAt(tgt);
  },
  // 子彈打到車
  rayVehicle(o, d, maxD) {
    let best = null;
    for (const [, v] of this.vehicles) {
      if (v.dim !== this.world.dim || v.id === this.me.veh) continue;
      const c = new THREE.Vector3(v.pos.x, v.pos.y + v.D.H / 2, v.pos.z), r = Math.min(v.D.L, Math.max(v.D.W, 2)) * 0.45 + 0.3;
      const oc = o.clone().sub(c), b = oc.dot(d), cc = oc.lengthSq() - r * r, disc = b * b - cc;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < maxD && (!best || t < best.dist)) best = { v, dist: t };
    }
    return best;
  },
  // ---------- 房主：載具更新 ----------
  updateVehiclesHost(dt) {
    for (const [, v] of this.vehicles) {
      if (v.driver === this.me.id) { /* 本地開 */ }
      else if (v.driver) { v.pos.lerp(v.netPos, Math.min(1, dt * 10)); if (v.netYaw != null) v.yaw += wrapA(v.netYaw - v.yaw) * Math.min(1, dt * 10); }
      else if (v.npc === 'traffic') this.trafficAI(v, dt);
      else if (v.npc === 'cop') this.copCarAI(v, dt);
      else if (Math.abs(v.spd) > 0.05 || !v.onGround || v.age < 2 || (v.D.kind === 'heli' && v.rotor > 0.01) || (v.D.kind === 'plane' && v.spd > 0.1)) stepVehicle(this, v, dt, { thr: 0, steer: 0 });
      // 起火爆炸
      if (v.hp <= 0 && !v.driver) { v.fireT = (v.fireT || 0) + dt; if (v.fireT > 3.5) { this.vehicleBoom(v); continue; } }
      if (v.hp <= 0 && Math.random() < 0.5) this.broadcastFx({ k: 'part', p: [v.pos.x, v.pos.y + v.D.H, v.pos.z], c: [1, 0.5, 0.1], n: 2, v: 2, d: v.dim });
      // 撞到人
      const sp = Math.abs(v.spd);
      if (sp > 5 && v.D.kind !== 'plane' || (v.D.kind === 'plane' && v.onGround && sp > 5)) {
        const f = v.fwd();
        for (const h of this.entityHitboxes(v.dim, v.driver)) {
          const e = h.e;
          if (e.type === 'pheli' || e.type === 'dragon' || e.veh) continue;
          const dx = e.pos.x - v.pos.x, dz = e.pos.z - v.pos.z;
          const along = dx * f.x + dz * f.z, lat = Math.abs(dx * f.z - dz * f.x);
          if (Math.abs(along) < v.D.L / 2 + 0.4 && lat < v.D.W / 2 + 0.4 && Math.abs(e.pos.y - v.pos.y) < 2) {
            if (e._hitBy === v.id && this.t - e._hitT < 0.6) continue;
            e._hitBy = v.id; e._hitT = this.t;
            const dmg = sp * 0.9, kb = [f.x * sp * 0.12, f.z * sp * 0.12];
            if (h.kind === 'mob') this.damageMob(e, dmg, v.driver, kb, 'car');
            else this.hurtPlayerId(e.id, dmg, 'car', v.driver ? (this.players.get(v.driver) || {}).name : '車子', kb);
            if (v.driver !== this.me.id || true) v.spd *= 0.85;
          }
        }
      }
    }
    // 車子互相推開
    const arr = [...this.vehicles.values()];
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
      const a = arr[i], b = arr[j];
      if (a.dim !== b.dim || a.D.kind === 'plane' || b.D.kind === 'plane') continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), r = (Math.min(a.D.L, 3) + Math.min(b.D.L, 3)) * 0.38;
      if (d < r && d > 0.01 && Math.abs(a.pos.y - b.pos.y) < 2) {
        const push = (r - d) * 0.5;
        const rel = Math.abs(a.spd - b.spd);
        if (!a.driver || a.driver === this.me.id) { a.pos.x -= dx / d * push; a.pos.z -= dz / d * push; }
        if (!b.driver || b.driver === this.me.id) { b.pos.x += dx / d * push; b.pos.z += dz / d * push; }
        if (rel > 8 && this.t - (a._crash || 0) > 0.5) { a._crash = b._crash = this.t; a.hp -= rel * 0.8; b.hp -= rel * 0.8; a.spd *= 0.4; b.spd *= 0.4; this.vehFx(a, 'crash', rel); }
      }
    }
  },
  vehicleBoom(v) {
    const c = new THREE.Vector3(v.pos.x, v.pos.y + 1, v.pos.z);
    const drv = v.driver;
    this.vehicles.delete(v.id); if (v.model) this.entGroup.remove(v.model.group);
    this.broadcast({ t: 'vrm', id: v.id });
    if (this.me.veh === v.id) this.exitVehicle(true);
    this.explode(v.dim, c, 3.5, drv, false, 'tnt');
  },
  trafficAI(v, dt) {
    const A = v.ai;
    if (!A) { stepVehicle(this, v, dt, { thr: 0, steer: 0 }); return; }
    const r = CITY_ROADS[A.r];
    const t = r.ax === 'x' ? v.pos.x : v.pos.z;
    // 下一個路口
    if (A.next == null) {
      const xs = ROAD_X[A.r].filter(c => (A.dir > 0 ? c.t > t + 1 : c.t < t - 1));
      A.next = xs.length ? (A.dir > 0 ? xs[0] : xs[xs.length - 1]) : { t: A.dir > 0 ? r.b : r.a, q: -1 };
    }
    if (Math.abs(t - A.next.t) < 1.6) {
      const opts = [];
      const beyond = ROAD_X[A.r].some(c => (A.dir > 0 ? c.t > A.next.t + 1 : c.t < A.next.t - 1)) || (A.dir > 0 ? r.b > A.next.t + 4 : r.a < A.next.t - 4);
      if (beyond) opts.push([A.r, A.dir], [A.r, A.dir]);
      if (A.next.q >= 0) { const q = CITY_ROADS[A.next.q]; if (q.b > r.c + 4) opts.push([A.next.q, 1]); if (q.a < r.c - 4) opts.push([A.next.q, -1]); }
      if (!opts.length) opts.push([A.r, -A.dir]);
      const [nr, nd] = opts[Math.floor(Math.random() * opts.length)];
      A.r = nr; A.dir = nd; A.next = null;
      return;
    }
    const along = A.dir > 0 ? Math.min(t + 7, A.next.t) : Math.max(t - 7, A.next.t);
    const off = r.c + laneOff(r, A.dir);
    const px = r.ax === 'x' ? along : off, pz = r.ax === 'x' ? off : along;
    const want = Math.atan2(-(px - v.pos.x), -(pz - v.pos.z));
    const diff = wrapA(want - v.yaw);
    let steer = clamp(diff * 2.5, -1, 1);
    const cruise = Math.abs(diff) > 0.4 ? 4 : 8.5;
    let thr = clamp((cruise - v.spd) * 0.4, -1, 1);
    // 前面有東西就剎車
    const f = v.fwd();
    const blocked = (e, extra) => { const dx = e.pos.x - v.pos.x, dz = e.pos.z - v.pos.z, al = dx * f.x + dz * f.z, la = Math.abs(dx * f.z - dz * f.x); return al > 0 && al < 7 + (extra || 0) && la < 1.7 && Math.abs(e.pos.y - v.pos.y) < 2.5; };
    let stop = false;
    for (const [, o] of this.vehicles) if (o !== v && o.dim === v.dim && blocked(o, 1)) { stop = true; break; }
    if (!stop) for (const [, p] of this.players) if (p.dim === v.dim && p.alive && blocked(p)) { stop = true; break; }
    if (!stop) for (const [, m] of this.mobs) if (m.dim === v.dim && m.D.gta && m.type !== 'pheli' && blocked(m)) { stop = true; break; }
    if (stop) { thr = v.spd > 0.5 ? -1 : 0; if (Math.random() < 0.004) this.broadcastFx({ k: 'snd', s: 'mode', p: [v.pos.x, v.pos.y, v.pos.z], d: v.dim }); }
    stepVehicle(this, v, dt, { thr, steer });
  },
  copCarAI(v, dt) {
    v.siren = true;
    const T = v.target && this.players.get(v.target);
    if (!T || !(T.wanted > 0) || T.dim !== v.dim) { v.npc = null; v.siren = false; stepVehicle(this, v, dt, { thr: 0, steer: 0 }); return; }
    const dx = T.pos.x - v.pos.x, dz = T.pos.z - v.pos.z, dist = Math.hypot(dx, dz);
    const want = Math.atan2(-dx, -dz), diff = wrapA(want - v.yaw);
    let steer = clamp(diff * 2.2, -1, 1), thr = dist > 14 ? 1 : (v.spd > 1 ? -1 : 0);
    v.stuck = (v.stuck || 0) + (Math.abs(v.spd) < 1 && dist > 14 ? dt : -dt);
    v.stuck = Math.max(0, v.stuck);
    if (v.rev > 0) { v.rev -= dt; thr = -1; steer = -steer; }
    else if (v.stuck > 1.2) { v.rev = 1.2; v.stuck = 0; }
    stepVehicle(this, v, dt, { thr, steer });
    if (dist < 16 && Math.abs(v.spd) < 2 && !v.unloaded) {
      v.unloaded = true;
      for (let k = 0; k < 2; k++) { const s = k ? 1 : -1; const c = this.spawnMob('cop', v.dim, v.pos.x + Math.cos(v.yaw) * s * 1.8, v.pos.y, v.pos.z - Math.sin(v.yaw) * s * 1.8); c.target = T; }
      v.npc = null; v.siren = true;
    }
  },
  // ---------- 生成市民、車流、警察 ----------
  gtaSpawnTick(w, ps) {
    const counts = { citizen: 0, traffic: 0 };
    for (const [, m] of this.mobs) if (m.dim === 'gta' && m.type === 'citizen') counts.citizen++;
    for (const [, v] of this.vehicles) if (v.npc === 'traffic') counts.traffic++;
    const P = ps[Math.floor(Math.random() * ps.length)];
    const near = (pos, r) => ps.some(p => Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < r);
    // 太遠的消失
    for (const [, m] of this.mobs) if (m.dim === 'gta' && m.D.gta && !m.mission && !near(m.pos, m.type === 'citizen' ? 95 : 130)) this.removeMob(m);
    for (const [, v] of this.vehicles) if ((v.npc === 'traffic' || (v.npc === 'cop')) && !v.driver && !near(v.pos, 120)) this.removeVehicle(v);
    for (const [, v] of this.vehicles) if (!v.npc && !v.driver && !v.owner && v.type === 'police' && !near(v.pos, 140)) this.removeVehicle(v);
    const randRoadPt = (minD, maxD) => {
      for (let k = 0; k < 12; k++) {
        const ri = Math.floor(Math.random() * CITY_ROADS.length), r = CITY_ROADS[ri];
        const t = r.a + Math.random() * (r.b - r.a), dir = Math.random() < 0.5 ? 1 : -1;
        const x = r.ax === 'x' ? t : r.c + laneOff(r, dir), z = r.ax === 'x' ? r.c + laneOff(r, dir) : t;
        const d = Math.hypot(x - P.pos.x, z - P.pos.z);
        if (d < minD || d > maxD) continue;
        let ok = true; for (const [, v] of this.vehicles) if (Math.hypot(v.pos.x - x, v.pos.z - z) < 7) { ok = false; break; }
        if (!ok) continue;
        const yaw = r.ax === 'x' ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (dir > 0 ? Math.PI : 0);
        return { x, z, yaw, ri, dir };
      }
      return null;
    };
    const sidewalkPt = (minD, maxD) => {
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * TAU, d = minD + Math.random() * (maxD - minD);
        const x = Math.floor(P.pos.x + Math.cos(a) * d), z = Math.floor(P.pos.z + Math.sin(a) * d);
        const top = w.get(x, CITY_G - 1, z);
        if ((top === BL.sidewalk || top === BL.concrete || top === BL.white_concrete || top === BL.grass) && w.get(x, CITY_G, z) === 0 && w.get(x, CITY_G + 1, z) === 0) return [x + 0.5, CITY_G, z + 0.5];
      }
      return null;
    };
    if (counts.citizen < 18 * ps.length) { const s = sidewalkPt(22, 55); if (s) this.spawnMob('citizen', 'gta', ...s); }
    if (counts.traffic < 9 * ps.length && Math.random() < 0.5) {
      const s = randRoadPt(35, 75);
      if (s) { const types = ['sedan', 'sedan', 'sedan', 'sports', 'truck', 'moto']; const v = this.spawnVehicle(types[Math.floor(Math.random() * types.length)], 'gta', s.x, CITY_G + 0.05, s.z, s.yaw); v.npc = 'traffic'; v.ai = { r: s.ri, dir: s.dir, next: null }; }
    }
    // 警察
    for (const p of ps) {
      const W = p.wanted || 0;
      if (W <= 0) continue;
      let cops = 0, cars = 0, helis = 0, soldiers = 0;
      for (const [, m] of this.mobs) if (m.dim === 'gta' && m.target === p) { if (m.type === 'cop') cops++; else if (m.type === 'pheli') helis++; else if (m.type === 'soldier') soldiers++; }
      for (const [, v] of this.vehicles) if (v.npc === 'cop' && v.target === p.id) cars++;
      const P0 = P;
      if (cops < Math.min(1 + W, 5) && Math.random() < 0.22) {
        for (let k = 0; k < 10; k++) {
          const a = Math.random() * TAU, d = 28 + Math.random() * 18, x = Math.floor(p.pos.x + Math.cos(a) * d), z = Math.floor(p.pos.z + Math.sin(a) * d);
          if (w.get(x, CITY_G, z) === 0 && w.get(x, CITY_G + 1, z) === 0 && BINFO[w.get(x, CITY_G - 1, z)].solid) { const c = this.spawnMob('cop', 'gta', x + 0.5, CITY_G, z + 0.5); c.target = p; break; }
        }
      }
      if (W >= 2 && cars < Math.floor(W / 2) && Math.random() < 0.15) {
        const save = P;
        const s = (() => { for (let k = 0; k < 12; k++) { const ri = Math.floor(Math.random() * CITY_ROADS.length), r = CITY_ROADS[ri]; const t = r.a + Math.random() * (r.b - r.a); const x = r.ax === 'x' ? t : r.c, z = r.ax === 'x' ? r.c : t; const d = Math.hypot(x - p.pos.x, z - p.pos.z); if (d > 45 && d < 80) return [x, z]; } return null; })();
        if (s) { const v = this.spawnVehicle('police', 'gta', s[0], CITY_G + 0.05, s[1], Math.atan2(-(p.pos.x - s[0]), -(p.pos.z - s[1]))); v.npc = 'cop'; v.target = p.id; v.siren = true; }
      }
      if (W >= 4 && helis < 1 && Math.random() < 0.06) { const a = Math.random() * TAU; const h = this.spawnMob('pheli', 'gta', p.pos.x + Math.cos(a) * 50, CITY_G + 26, p.pos.z + Math.sin(a) * 50); h.target = p; }
      if (W >= 5 && soldiers < 3 && Math.random() < 0.15) {
        const a = Math.random() * TAU, d = 30 + Math.random() * 10, x = Math.floor(p.pos.x + Math.cos(a) * d), z = Math.floor(p.pos.z + Math.sin(a) * d);
        if (w.get(x, CITY_G, z) === 0 && w.get(x, CITY_G + 1, z) === 0) { const s = this.spawnMob('soldier', 'gta', x + 0.5, CITY_G, z + 0.5); s.target = p; }
      }
    }
  },
  // ---------- 市民和警察的 AI ----------
  updateCitizen(m, dt) {
    const w = this.worlds[m.dim], D = m.D;
    m.age += dt; m.hurtT -= dt; m.cool -= dt; m.flee -= dt; m.swing = Math.max(0, (m.swing || 0) - dt * 3);
    liquidAt(w, m);
    if (D.ai === 'pheli') { this.updatePoliceHeli(m, dt); return; }
    let speed = D.speed;
    if (D.ai === 'citizen') {
      // 聽到槍聲就逃跑
      if (this.shots) for (const s of this.shots) if (this.t - s.t < 1 && Math.hypot(s.x - m.pos.x, s.z - m.pos.z) < 26) { m.flee = 6; m.from = [s.x, s.z]; }
      if (m.flee > 0 && m.from) {
        speed = 4.6;
        const dx = m.pos.x - m.from[0], dz = m.pos.z - m.from[1], d = Math.hypot(dx, dz) || 1;
        this.steer(m, m.pos.x + dx / d * 10, m.pos.z + dz / d * 10, speed, dt);
      } else {
        if (!m.wander || Math.random() < 0.006) m.wander = Math.random() < 0.8 ? [m.pos.x + (Math.random() - 0.5) * 16, m.pos.z + (Math.random() - 0.5) * 16] : [m.pos.x, m.pos.z];
        // 不要走到馬路中間
        if (m.wander) { const top = w.get(m.wander[0], CITY_G - 1, m.wander[1]); if (top === BL.asphalt || top === BL.road_line) m.wander = [m.pos.x, m.pos.z]; }
        this.steer(m, m.wander[0], m.wander[1], speed, dt);
        if (m.wander && Math.hypot(m.wander[0] - m.pos.x, m.wander[1] - m.pos.z) < 0.6) m.wander = [m.pos.x, m.pos.z];
      }
    } else {
      // 警察／軍人
      let T = m.target;
      if (!T || !T.alive || T.dim !== m.dim || !(T.wanted > 0)) { T = null; m.target = null; for (const [, p] of this.players) if (p.dim === m.dim && p.alive && p.wanted > 0 && p.pos.distanceTo(m.pos) < 50) { T = m.target = p; break; } }
      if (T) {
        const tp = T.veh && this.vehicles.get(T.veh) ? this.vehicles.get(T.veh).pos : T.pos;
        const dist = Math.hypot(tp.x - m.pos.x, tp.z - m.pos.z);
        m.yaw = Math.atan2(-(tp.x - m.pos.x), -(tp.z - m.pos.z));
        const eye = new THREE.Vector3(m.pos.x, m.pos.y + 1.6, m.pos.z), tgt = new THREE.Vector3(tp.x, tp.y + 1.2, tp.z);
        const see = dist < 45 && w.lineClear(eye, tgt);
        if (dist > (see ? 11 : 2)) this.steer(m, tp.x, tp.z, speed, dt); else { this.steer(m, m.pos.x, m.pos.z, 0, dt); m.yaw = Math.atan2(-(tp.x - m.pos.x), -(tp.z - m.pos.z)); }
        if (see && m.cool <= 0 && dist < 40) { m.cool = D.rate * (0.8 + Math.random() * 0.5); this.npcShoot(m, T, eye, tgt, dist); }
      } else {
        if (!m.wander || Math.random() < 0.005) m.wander = [m.pos.x + (Math.random() - 0.5) * 14, m.pos.z + (Math.random() - 0.5) * 14];
        this.steer(m, m.wander[0], m.wander[1], speed * 0.4, dt);
      }
    }
    if (m.inWater) m.vel.y = Math.min(m.vel.y + 14 * dt, 2.5); else m.vel.y -= GRAV * dt;
    moveEntity(w, m, dt);
    m.pos.x = clamp(m.pos.x, 0.5, w.SX - 0.5); m.pos.z = clamp(m.pos.z, 0.5, w.SZ - 0.5);
    if (m.pos.y < -10) this.removeMob(m);
  },
  npcShoot(m, T, eye, tgt, dist) {
    const D = m.D, diff = DIFF_MUL[this.diff];
    const acc = D.acc * (this.diff === 'easy' ? 0.7 : this.diff === 'hard' ? 1.3 : 1) * (dist > 25 ? 0.6 : 1);
    const hit = Math.random() < acc;
    const end = tgt.clone().add(new THREE.Vector3((Math.random() - 0.5) * (hit ? 0.3 : 3), (Math.random() - 0.5) * (hit ? 0.3 : 2), (Math.random() - 0.5) * (hit ? 0.3 : 3)));
    this.broadcastFx({ k: 'tr', a: [eye.x, eye.y - 0.2, eye.z], b: [end.x, end.y, end.z], s: D.gun, d: m.dim });
    m.swing = 0.3;
    if (!hit) return;
    if (T.veh && this.vehicles.get(T.veh)) { const v = this.vehicles.get(T.veh); this.damageVehicle(v, D.dmg * diff * 1.5); if (v.D.kind !== 'bike' && Math.random() > 0.25) return; }
    this.hurtPlayerId(T.id, D.dmg * diff, 'gun', D.zh);
  },
  updatePoliceHeli(m, dt) {
    const w = this.worlds[m.dim];
    let T = m.target;
    if (!T || !T.alive || !(T.wanted >= 4) || T.dim !== m.dim) { T = null; m.target = null; }
    const tp = T ? (T.veh && this.vehicles.get(T.veh) ? this.vehicles.get(T.veh).pos : T.pos) : new THREE.Vector3(m.pos.x + 30, CITY_G + 40, m.pos.z);
    m.ang = (m.ang || Math.random() * TAU) + dt * 0.35;
    const goal = new THREE.Vector3(tp.x + Math.cos(m.ang) * 14, Math.max(tp.y + 16, CITY_G + 18), tp.z + Math.sin(m.ang) * 14);
    const dir = goal.clone().sub(m.pos), d = dir.length();
    if (m.hp <= 0) { m.vel.y -= GRAV * dt; }
    else m.vel.lerp(dir.normalize().multiplyScalar(Math.min(m.D.speed, d * 1.5)), Math.min(1, dt * 1.5));
    m.pos.addScaledVector(m.vel, dt);
    m.yaw = Math.atan2(-(tp.x - m.pos.x), -(tp.z - m.pos.z)); m.pitch = -0.12;
    if (T && m.cool <= 0) {
      const eye = m.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), tgt = new THREE.Vector3(tp.x, tp.y + 1, tp.z);
      if (w.lineClear(eye, tgt)) { m.cool = m.D.rate; this.npcShoot(m, T, eye, tgt, eye.distanceTo(tgt)); }
    }
    if (!T && !this.players.size) this.removeMob(m);
    if (!T && m.age > 5 && Math.random() < 0.002) this.removeMob(m);
    if (m.pos.y < 0) this.removeMob(m);
  },
  damageVehicle(v, dmg) {
    if (v.driver && v.driver !== this.me.id) { this.net && this.net.to(v.driver, { t: 'vdmg', id: v.id, dmg }); return; }
    v.hp -= dmg;
  },
  // ---------- 通緝 ----------
  gtaCrime(pid, kind) {
    if (!pid) return;
    if (pid === this.me.id) this.onCrime(kind);
    else if (this.net && this.players.has(pid)) this.net.to(pid, { t: 'crime', k: kind });
  },
  copNear(r) { for (const [, m] of this.mobs) if ((m.type === 'cop' || m.type === 'soldier' || m.type === 'pheli') && m.dim === this.world.dim && m.pos.distanceTo(this.me.pos) < r) return true; for (const [, v] of this.vehicles) if (v.type === 'police' && v.npc && v.pos.distanceTo(this.me.pos) < r) return true; return false; },
  onCrime(kind) {
    if (!this.gta || this.creative) return;
    const p = this.me, before = p.wanted || 0;
    let w = before;
    switch (kind) {
      case 'hit': if (this.copNear(30)) w = Math.max(w, 1); break;
      case 'kill': w = Math.max(w + (w < 2 ? 1 : 0), 1); if (this.copNear(30)) w = Math.max(w, 2); break;
      case 'copkill': w = Math.max(w + 1, 2); break;
      case 'jack': if (this.copNear(35)) w = Math.max(w, 1); break;
      case 'copcar': w = Math.max(w, 2); break;
      case 'shoot': if (this.copNear(25)) w = Math.max(w, 1); break;
      case 'hitjob': w = Math.max(w, 2); break;
      case 'army': w = Math.max(w + 1, 4); break;
    }
    w = Math.min(5, w);
    if (w > before) { p.wanted = w; p.lostT = 0; SFX.play('alarm'); UI.toast('通緝 ' + '★'.repeat(w)); }
    if (kind === 'copkill' && (p.copKills = (p.copKills || 0) + 1) >= 8 && p.wanted < 5) { p.wanted = 5; UI.toast('軍隊出動了！★★★★★'); }
  },
  updateWanted(dt) {
    const p = this.me;
    if (!(p.wanted > 0)) { p.wanted = 0; return; }
    if (this.copNear(48)) { p.lostT = 0; p.seen = true; }
    else { p.seen = false; p.lostT = (p.lostT || 0) + dt; if (p.lostT > 8 + p.wanted * 4) { p.wanted--; p.lostT = 0; if (!p.wanted) { p.copKills = 0; UI.toast('擺脫通緝了！'); } } }
  },
  // ---------- 商店 ----------
  nearShop() {
    if (!this.gta || this.world.dim !== 'gta') return null;
    const p = this.me;
    for (const s of this.worlds.gta.info.shops) if (Math.hypot(s.x - p.pos.x, s.z - p.pos.z) < 2.6 && Math.abs(s.y - p.pos.y) < 2.5) return s;
    return null;
  },
  gtaE() {
    const s = this.nearShop(); if (!s) return false;
    if (s.type === 'chop') { this.sellCar(); return true; }
    UI.openShop(s.type); return true;
  },
  buy(price) { const p = this.me; if (this.creative) return true; if ((p.money || 0) < price) { UI.toast('錢不夠！'); SFX.play('empty'); return false; } p.money -= price; SFX.play('craft'); return true; },
  buyItem(id, price) {
    if (!this.buy(price)) return;
    const s = newStack(id, IT[id].mag ? 1 : 1); if (IT[id].gun) s.a = GUNS[id].mag;
    const left = this.me.add(s); if (left) this.req({ t: 'drop', s, d: this.world.dim, p: [this.me.pos.x, this.me.pos.y + 1, this.me.pos.z], v: [0, 1, 0] });
    UI.toast('買了 ' + IT[id].zh); UI.render();
  },
  buyVehicle(type, rent) {
    const D = VEH[type], price = rent ? Math.round(D.price / 40) : D.price;
    if (!this.buy(price)) return;
    this.req({ t: 'vbuy', type, owner: rent ? null : this.me.name, color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)] });
    UI.toast((rent ? '租了 ' : '買了 ') + D.zh + (D.kind === 'plane' ? '，在機場跑道上' : D.kind === 'heli' ? '，在機場停機坪' : '，停在車行前面'));
    UI.closeScreen();
  },
  sellCar() {
    const p = this.me, v = this.vehicles.get(p.veh);
    if (!v) { UI.toast('把偷來的車開進改裝廠才能賣'); return; }
    if (v.owner === p.name) { UI.toast('這是你自己的車，不能賣'); return; }
    if (v.hp <= 0) { UI.toast('這台車已經壞了'); return; }
    const price = Math.round(v.D.sell * clamp(v.hp / v.D.hp, 0.3, 1));
    this.exitVehicle(true);
    this.req({ t: 'vsell', id: v.id });
    p.money = (p.money || 0) + price; SFX.play('craft'); UI.toast('賣掉 ' + v.D.zh + '，拿到 $' + price);
  },
  buyHouse(id) {
    const h = this.worlds.gta.info.houses.find(x => x.id === id); if (!h) return;
    if (this.me.house === id) { UI.toast('你已經有這間房子了'); return; }
    if (!this.buy(h.price)) return;
    this.me.house = id; UI.toast('買了 ' + h.name + '！死掉之後會在這裡重生'); UI.render();
  },
  buyOutfit(i) {
    if (!this.buy(150)) return;
    this.me.outfit = i; this.me.variant = OUTFITS[i] + 16 * ((this.me.variant >> 4) & 3);
    if (this.me.model) { this.entGroup.remove(this.me.model.group); this.me.model = null; }
    this.vmKey = null; UI.toast('換上 ' + OUTFIT_ZH[i]); UI.render();
  },
  // ---------- 任務 ----------
  startMission(k) {
    const w = this.worlds.gta, info = w.info, p = this.me;
    const M = MISSIONS.find(x => x.k === k);
    const farPt = () => { const pts = [...info.shops, ...info.houses].filter(s => Math.hypot(s.x - p.pos.x, s.z - p.pos.z) > 70); const s = pts[Math.floor(Math.random() * pts.length)] || info.shops[0]; return new THREE.Vector3(s.x, s.y, s.z); };
    this.mission = { k, zh: M.zh, pay: M.pay, stage: 0, t: 0 };
    const ms = this.mission;
    if (k === 'deliver') { ms.limit = 150; ms.target = farPt(); this.req({ t: 'vbuy', type: 'truck', owner: null, mission: p.name, at: [p.pos.x, p.pos.z] }); ms.text = '開旁邊的貨車，把貨送到黃色光柱'; }
    if (k === 'taxi') { ms.limit = 140; const s = info.shops[Math.floor(Math.random() * info.shops.length)]; ms.pick = new THREE.Vector3(s.x + 3, s.y, s.z); ms.target = farPt(); ms.text = '開車去綠色光柱載客人'; }
    if (k === 'hit') { ms.limit = 240; this.req({ t: 'mspawn', at: [p.pos.x, p.pos.z] }); ms.text = '找到紅色光柱上的目標並解決他'; }
    if (k === 'flight') {
      ms.limit = 240; ms.rings = [];
      const cx = 129, cz = 120;
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ms.rings.push(new THREE.Vector3(cx + Math.cos(a) * 70, CITY_G + 34 + (i % 2) * 10, cz + Math.sin(a) * 70)); }
      ms.text = '去機場開飛機，穿過天上的 6 個圓圈';
    }
    UI.closeScreen(); UI.toast('任務開始：' + M.zh); SFX.play('levelup');
  },
  endMission(ok, why) {
    const ms = this.mission; if (!ms) return;
    this.mission = null;
    for (const mk of this.markers) this.scene.remove(mk);
    this.markers = [];
    if (ok) { this.me.money = (this.me.money || 0) + ms.pay; SFX.play('win'); UI.toast('任務完成！獲得 $' + ms.pay); if (ms.k === 'hit') this.onCrime('hitjob'); }
    else { SFX.play('death'); UI.toast('任務失敗' + (why ? '：' + why : '')); }
  },
  updateMission(dt) {
    const ms = this.mission; if (!ms) return;
    const p = this.me, v = this.vehicles.get(p.veh);
    ms.t += dt;
    if (ms.t > ms.limit) { this.endMission(false, '時間到了'); return; }
    if (!p.alive) { this.endMission(false, '你死了'); return; }
    let goal = null, color = 0xffd030;
    const near = (pt, r) => Math.hypot(pt.x - p.pos.x, pt.z - p.pos.z) < r && Math.abs(pt.y - p.pos.y) < 6;
    if (ms.k === 'deliver') {
      goal = ms.target;
      if (v && v.mission && near(goal, 7)) { this.req({ t: 'vsell', id: v.id }); this.exitVehicle(true); this.endMission(true); return; }
      if (!v || !v.mission) { const truck = [...this.vehicles.values()].find(x => x.mission === p.name); if (truck) { goal = truck.pos; color = 0x40a0ff; ms.text = ms.pizza ? '騎上藍色光柱的機車' : '坐上藍色光柱的貨車'; } else if (ms.t > 3) { this.endMission(false, '貨車不見了'); return; } }
      else ms.text = ms.pizza ? '把披薩送到黃色光柱（還有 ' + (ms.stops.length + 1) + ' 份）' : '把貨送到黃色光柱';
    } else if (ms.k === 'taxi') {
      if (ms.stage === 0) { goal = ms.pick; color = 0x40ff60; if (v && near(goal, 6) && Math.abs(v.spd) < 2) { ms.stage = 1; UI.toast('客人上車了！'); SFX.play('door'); } else if (!v) ms.text = '先找一台車，再去綠色光柱載客人'; else ms.text = '開到綠色光柱停下來'; }
      else { goal = ms.target; ms.text = '把客人送到黃色光柱'; if (!v) { this.endMission(false, '客人下車了'); return; } if (near(goal, 7) && Math.abs(v.spd) < 3) { this.endMission(true); return; } }
    } else if (ms.k === 'hit') {
      const m = ms.targetId && this.mobs.get(ms.targetId);
      if (ms.targetId && (!m || m.dead > 0 || m.hp <= 0)) { this.endMission(true); return; }
      if (m) { goal = m.pos; color = 0xff3030; } else if (ms.t > 6) { this.endMission(false, '找不到目標'); return; }
    } else if (ms.k === 'flight') {
      if (ms.stage >= ms.rings.length) { this.endMission(true); return; }
      goal = ms.rings[ms.stage]; color = 0x40e0ff;
      if (!v || v.D.kind !== 'plane') ms.text = '去機場坐上飛機（跑道上）';
      else ms.text = '穿過圓圈 ' + (ms.stage + 1) + '／' + ms.rings.length;
      if (v && v.D.kind === 'plane' && p.pos.distanceTo(goal) < 8) { ms.stage++; SFX.play('levelup'); }
    }
    ms.goal = goal;
    // 光柱
    if (!this._beam) {
      const g = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd030, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.y = 30; g.add(beam);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(6, 0.5, 8, 24), new THREE.MeshBasicMaterial({ color: 0x40e0ff, fog: false }));
      g.add(ring); g.userData = { beam, ring };
      this._beam = g; this.scene.add(g);
    }
    const B = this._beam;
    B.visible = !!goal && this.world.dim === 'gta';
    if (goal) {
      B.position.set(goal.x, goal.y, goal.z);
      const isRing = ms.k === 'flight' && v && v.D.kind === 'plane';
      B.userData.ring.visible = isRing; B.userData.beam.visible = !isRing;
      if (isRing) B.userData.ring.lookAt(this.camera.position);
      B.userData.beam.material.color.setHex(color);
    }
  },
  // ---------- 小地圖 ----------
  buildMinimap(w) {
    const cv = document.createElement('canvas'); cv.width = w.SX; cv.height = w.SZ;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(w.SX, w.SZ);
    const col = { asphalt: [52, 54, 60], road_line: [52, 54, 60], road_white: [200, 200, 200], sidewalk: [150, 150, 150], water: [40, 90, 190], sand: [220, 205, 150], grass: [80, 140, 60], helipad: [210, 60, 60] };
    for (let z = 0; z < w.SZ; z++) for (let x = 0; x < w.SX; x++) {
      const h = w.hm[z * w.SX + x];
      let id = 0, y = Math.min(w.SY - 1, h);
      for (; y >= 0; y--) { id = w.data[w.idx(x, y, z)]; if (id && id !== BL.tall_grass && id !== BL.poppy && id !== BL.dandelion) break; }
      const k = BINFO[id].key;
      let c = col[k] || (y > CITY_G + 1 ? mulC([170, 160, 150], 0.7 + Math.min(1, (y - CITY_G) / 30) * 0.5) : (k.includes('leaves') ? [50, 110, 40] : [120, 120, 120]));
      const o = (z * w.SX + x) * 4; img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    this.mapImg = cv;
  },
  drawMinimap() {
    const cv = $('minimap'); if (!cv || !this.mapImg) return;
    const ctx = cv.getContext('2d'), S = cv.width, p = this.me, sc = 1.4;
    const v = this.vehicles.get(p.veh);
    const yaw = v ? v.yaw : p.yaw;
    ctx.save();
    ctx.fillStyle = '#203018'; ctx.fillRect(0, 0, S, S);
    ctx.translate(S / 2, S / 2); ctx.rotate(yaw); ctx.scale(sc, sc); ctx.translate(-p.pos.x, -p.pos.z);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(this.mapImg, 0, 0);
    const dot = (x, z, c, r) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, z, r / sc, 0, TAU); ctx.fill(); };
    const icon = (x, z, t) => { ctx.save(); ctx.translate(x, z); ctx.rotate(-yaw); ctx.font = (14 / sc) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0); ctx.restore(); };
    const info = this.worlds.gta.info;
    const SI = { school: '🏫', mall: '🛍️', gun: this.life ? '🛒' : '🔫', cars: '🚗', clothes: '👕', estate: '🏠', mission: '⭐', chop: '🔧', airport: '✈️' };
    for (const s of info.shops) icon(s.x, s.z, SI[s.type] || '•');
    if (info.hospital) icon(info.hospital[0], info.hospital[2], '🏥');
    if (p.house != null) { const h = info.houses.find(x => x.id === p.house); if (h) icon(h.x, h.z, '🏡'); }
    for (const [, m] of this.mobs) if (m.dim === 'gta' && (m.type === 'cop' || m.type === 'soldier' || m.type === 'pheli')) dot(m.pos.x, m.pos.z, Math.floor(this.t * 4) % 2 ? '#3050ff' : '#ff3030', 3);
    for (const [, vv] of this.vehicles) { if (vv.owner === p.name) dot(vv.pos.x, vv.pos.z, '#40ff80', 3); else if (vv.npc === 'cop') dot(vv.pos.x, vv.pos.z, '#ff4040', 3.5); }
    for (const [, o] of this.players) if (o !== p && o.dim === 'gta') dot(o.pos.x, o.pos.z, '#ffe040', 3.5);
    if (this.mission && this.mission.goal) dot(this.mission.goal.x, this.mission.goal.z, '#ffd030', 5);
    ctx.restore();
    // 任務方向箭頭（目標在地圖外）
    if (this.mission && this.mission.goal) {
      const g = this.mission.goal, dx = g.x - p.pos.x, dz = g.z - p.pos.z;
      const a = Math.atan2(dz, dx) + yaw, d = Math.hypot(dx, dz) * sc;
      if (d > S / 2 - 8) { ctx.fillStyle = '#ffd030'; ctx.beginPath(); ctx.arc(S / 2 + Math.cos(a) * (S / 2 - 8), S / 2 + Math.sin(a) * (S / 2 - 8), 5, 0, TAU); ctx.fill(); }
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(S / 2, S / 2 - 7); ctx.lineTo(S / 2 - 5, S / 2 + 5); ctx.lineTo(S / 2 + 5, S / 2 + 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
  },
  // ---------- 每幀 ----------
  updateGTA(dt) {
    const p = this.me;
    this.updateWanted(dt);
    this.updateMission(dt);
    if (this.isHost) {
      this.updateVehiclesHost(dt);
      if (this.shots) this.shots = this.shots.filter(s => this.t - s.t < 1.2);
    } else {
      for (const [, v] of this.vehicles) {
        if (v.id === p.veh) continue;
        v.pos.lerp(v.netPos, Math.min(1, dt * 10));
        if (v.netYaw != null) v.yaw += wrapA(v.netYaw - v.yaw) * Math.min(1, dt * 10);
        v.wheel += v.spd * dt / 0.36;
        if (v.D.kind === 'heli' && v.driver) v.rotor = 1;
      }
    }
    // 開車的人的電腦負責同步
    if (p.veh && this.mode === 'client') { this._vT = (this._vT || 0) + dt; if (this._vT > 0.08) { this._vT = 0; const v = this.vehicles.get(p.veh); if (v) this.send({ t: 'vst', s: this.vstate(v) }); } }
    this.drawMinimap();
  },
  // ---------- 房主處理 GTA 請求 ----------
  gtaReq(pid, m) {
    const p = this.players.get(pid);
    switch (m.t) {
      case 'enter': { const v = this.vehicles.get(m.id); if (!v) return true; if (v.driver && v.driver !== pid) { this.net.to(pid, { t: 'kick', id: v.id }); return true; } v.driver = pid; v.npc = null; v.ai = null; return true; }
      case 'exit': { const v = this.vehicles.get(m.id); if (v && v.driver === pid) { v.driver = null; if (m.s) { this.applyVState(v, m.s); v.pos.copy(v.netPos); v.yaw = m.s[4]; } } return true; }
      case 'vst': { const v = this.vehicles.get(m.s[0]); if (v && v.driver === pid) this.applyVState(v, m.s); return true; }
      case 'jack': { const v = this.vehicles.get(m.id); if (v) { const left = new THREE.Vector3(-Math.cos(v.yaw), 0, Math.sin(v.yaw)); if (v.npc === 'traffic') { const c = this.spawnMob('citizen', v.dim, v.pos.x + left.x * 2, v.pos.y + 0.2, v.pos.z + left.z * 2); c.flee = 8; c.from = [v.pos.x, v.pos.z]; } v.npc = null; v.siren = false; } return true; }
      case 'vdmg': { const v = this.vehicles.get(m.id); if (v) this.damageVehicle(v, m.dmg); return true; }
      case 'vboom': { const v = this.vehicles.get(m.id); if (v) this.vehicleBoom(v); return true; }
      case 'vsell': { const v = this.vehicles.get(m.id); if (v) { this.vehicles.delete(v.id); if (v.model) this.entGroup.remove(v.model.group); this.broadcast({ t: 'vrm', id: v.id }); } return true; }
      case 'vbuy': {
        const info = this.worlds.gta.info, D = VEH[m.type];
        let s;
        if (m.mission && m.at) { const best = CITY_ROADS.map(r => { const x = r.ax === 'x' ? clamp(m.at[0], r.a, r.b) : r.c + 2.2, z = r.ax === 'x' ? r.c + 2.2 : clamp(m.at[1], r.a, r.b); return [Math.hypot(x - m.at[0], z - m.at[1]), x, z, r.ax === 'x' ? -Math.PI / 2 : Math.PI]; }).sort((a, b) => a[0] - b[0])[0]; s = [best[1], CITY_G + 0.05, best[2], best[3]]; }
        else if (D.kind === 'plane') s = info.airport.plane;
        else if (D.kind === 'heli') s = info.airport.heli;
        else s = info.dealerSpot;
        const v = this.spawnVehicle(m.type, 'gta', s[0], s[1] + 0.05, s[2], s[3]);
        v.owner = m.owner || null; if (m.color != null) v.color = m.color; if (m.mission) v.mission = m.mission;
        return true;
      }
      case 'mspawn': {
        const w = this.worlds.gta;
        for (let k = 0; k < 40; k++) {
          const x = Math.floor(30 + Math.random() * 200), z = Math.floor(20 + Math.random() * 140);
          if (Math.hypot(x - m.at[0], z - m.at[1]) < 60) continue;
          if (w.get(x, CITY_G - 1, z) === BL.sidewalk && w.get(x, CITY_G, z) === 0) {
            const c = this.spawnMob('citizen', 'gta', x + 0.5, CITY_G, z + 0.5); c.mission = true; c.hp = 20;
            if (pid === this.me.id) { if (this.mission) this.mission.targetId = c.id; } else this.net.to(pid, { t: 'mtarget', id: c.id });
            break;
          }
        }
        return true;
      }
    }
    return false;
  },
});

// ===================== 掛到原本的遊戲流程上 =====================
const _handleReq = Game.prototype.handleReq;
Game.prototype.handleReq = function (pid, m) { if (this.gta && this.gtaReq(pid, m)) return; _handleReq.call(this, pid, m); };
const _onNet = Game.prototype.onNet;
Game.prototype.onNet = function (cid, m) { if (this.gta && (m.t === 'vst' || m.t === 'enter' || m.t === 'exit')) { this.gtaReq(cid, m); return; } _onNet.call(this, cid, m); };
const _onHostMsg = Game.prototype.onHostMsg;
Game.prototype.onHostMsg = function (m) {
  if (this.gta) switch (m.t) {
    case 'vs': {
      const seen = new Set();
      for (const a of m.vs) {
        const [id, type, x, y, z, yaw, pitch, roll, spd, hp, driver, npc, owner, color, siren] = a;
        seen.add(id);
        let v = this.vehicles.get(id);
        if (!v) { v = new Vehicle(type, m.d, x, y, z, yaw, id); v.color = color; v.owner = owner; this.vehicles.set(id, v); }
        if (id === this.me.veh) { if (driver && driver !== this.me.id) this.exitVehicle(true); continue; }
        v.netPos.set(x, y, z); v.netYaw = yaw; v.pitch = pitch; v.roll = roll; v.spd = spd; v.hp = hp; v.driver = driver || null; v.npc = npc || null; v.owner = owner; v.siren = !!siren; v.mission = a[15] || null;
        if (v.pos.distanceToSquared(v.netPos) > 400) v.pos.copy(v.netPos);
      }
      for (const [id, v] of this.vehicles) if (!seen.has(id) && id !== this.me.veh) { if (v.model) this.entGroup.remove(v.model.group); this.vehicles.delete(id); }
      return;
    }
    case 'vrm': { const v = this.vehicles.get(m.id); if (v) this.removeVehicle(v); return; }
    case 'vdmg': { const v = this.vehicles.get(m.id); if (v) v.hp -= m.dmg; return; }
    case 'crime': this.onCrime(m.k); return;
    case 'kick': if (this.me.veh === m.id) { this.exitVehicle(true); UI.toast('有人先上車了'); } return;
    case 'mtarget': if (this.mission) this.mission.targetId = m.id; return;
  }
  _onHostMsg.call(this, m);
};
const _netTick = Game.prototype.netTick;
Game.prototype.netTick = function (dt) {
  const send = this.lastNet + dt >= 0.1;
  _netTick.call(this, dt);
  if (!this.gta || !send || this.mode !== 'host' || !this.net) return;
  for (const id of this.net.ids()) {
    const p = this.players.get(id); if (!p) continue;
    const vs = [];
    for (const [, v] of this.vehicles) if (v.dim === p.dim && v.pos.distanceToSquared(p.pos) < 150 * 150) vs.push([v.id, v.type, +v.pos.x.toFixed(2), +v.pos.y.toFixed(2), +v.pos.z.toFixed(2), +v.yaw.toFixed(3), +v.pitch.toFixed(3), +v.roll.toFixed(3), +v.spd.toFixed(1), Math.ceil(v.hp), v.driver || 0, v.npc || 0, v.owner || 0, v.color, v.siren ? 1 : 0, v.mission || 0]);
    this.net.to(id, { t: 'vs', d: p.dim, vs });
  }
};
const _applyPState = Game.prototype.applyPState;
Game.prototype.applyPState = function (p, s) { _applyPState.call(this, p, s); p.wanted = s[15] || 0; if (s[16] != null && s[16] !== p.variant) { p.variant = s[16]; if (p.model) { this.entGroup.remove(p.model.group); p.model = null; } } p.veh = s[17] || null; };
const _damageMob = Game.prototype.damageMob;
Game.prototype.damageMob = function (m, dmg, pid, kb, cause) {
  const wasAlive = !m.dead && m.hp > 0;
  _damageMob.call(this, m, dmg, pid, kb, cause);
  if (!m.D.gta || !pid) return;
  if (m.type === 'citizen') { m.flee = 8; m.from = [m.pos.x - (kb ? kb[0] : 0), m.pos.z - (kb ? kb[1] : 0)]; }
  const dead = m.hp <= 0 && wasAlive;
  if (m.type === 'citizen') this.gtaCrime(pid, dead ? 'kill' : 'hit');
  else if (m.type === 'cop' || m.type === 'soldier' || m.type === 'pheli') { this.gtaCrime(pid, dead ? 'copkill' : 'kill'); if (m.type === 'soldier') this.gtaCrime(pid, 'army'); }
  if (dead) {
    const cash = m.type === 'citizen' ? 5 + Math.floor(Math.random() * 60) : m.type === 'cop' ? 20 + Math.floor(Math.random() * 60) : m.type === 'soldier' ? 50 + Math.floor(Math.random() * 100) : 300;
    this.spawnItem(newStack('cash', cash), m.dim, m.pos.x, m.pos.y + 0.5, m.pos.z, 0, 3, 0, 0.3);
    if (m.type === 'pheli') { this.explode(m.dim, m.pos.clone(), 3, pid, false, 'tnt'); this.removeMob(m); }
  }
};
const _addTracer = Game.prototype.addTracer;
Game.prototype.addTracer = function (a, b) { _addTracer.call(this, a, b); if (this.gta && this.isHost) { (this.shots = this.shots || []).push({ x: a.x, z: a.z, t: this.t }); } };
const _explode = Game.prototype.explode;
Game.prototype.explode = function (dim, c, power, src, breakBlocks, kind, noEntDmg) {
  _explode.call(this, dim, c, power, src, breakBlocks, kind, noEntDmg);
  if (!this.gta) return;
  (this.shots = this.shots || []).push({ x: c.x, z: c.z, t: this.t });
  for (const [, v] of this.vehicles) { if (v.dim !== dim) continue; const d = v.pos.distanceTo(c); if (d < power * 2.2) this.damageVehicle(v, (1 - d / (power * 2.2)) * power * 30); }
};
const _die = Game.prototype.die;
Game.prototype.die = function (cause, from) {
  if (!this.gta) return _die.call(this, cause, from);
  const p = this.me;
  if (p.veh) this.exitVehicle(true);
  p.hp = 0; p.alive = false; SFX.play('death');
  const fee = Math.min(p.money || 0, Math.max(100, Math.floor((p.money || 0) * 0.1)));
  p.money = (p.money || 0) - fee;
  const was = p.wanted; p.wanted = 0; p.lostT = 0; p.copKills = 0;
  if (this.mission) this.endMission(false, '你死了');
  const text = p.name + ' ' + (cause === 'gun' ? '被 ' + (from || '某人') + ' 射殺了' : cause === 'car' ? '被車撞死了' : cause === 'explode' ? '被炸死了' : cause === 'fall' ? '摔死了' : cause === 'drown' ? '溺死了' : '死了');
  this.chatMsg(null, text, '#ff8080'); this.send({ t: 'chat', text, col: '#ff8080', sys: true });
  UI.showDeath(text + '　醫藥費 -$' + fee + (was ? '　通緝已解除' : ''), 'respawn');
};
const _respawnPos = Game.prototype.respawnPos;
Game.prototype.respawnPos = function (p, noReset) { if (!this.gta) return _respawnPos.call(this, p, noReset); if (this.world.dim !== 'gta') this.setDim('gta'); this.placeAtSpawn(p); return true; };
const _saveWorld = Game.prototype.saveWorld;
Game.prototype.saveWorld = async function () {
  if (this.gta && this.isHost) this.save.vehicles = [...this.vehicles.values()].filter(v => !v.npc && !v.mission && v.hp > 0 && (v.owner || v.type === 'plane' || v.type === 'heli' || !v.driver)).map(v => [v.type, +v.pos.x.toFixed(2), +v.pos.y.toFixed(2), +v.pos.z.toFixed(2), +v.yaw.toFixed(2), v.owner, v.color]);
  const vs = this.save.vehicles;
  await _saveWorld.call(this);
  if (this.gta && this.save && vs) { this.save.vehicles = vs; await Store.put('w_' + this.meta.id, this.save); }
};
const _updateModels = Game.prototype.updateModels;
Game.prototype.updateModels = function (dt) {
  _updateModels.call(this, dt);
  if (!this.gta) return;
  const dim = this.world.dim, me = this.me;
  for (const [, v] of this.vehicles) {
    if (v.dim !== dim) { if (v.model) { this.entGroup.remove(v.model.group); v.model = null; } continue; }
    if (!v.model) { v.model = buildVehicleModel(v); this.entGroup.add(v.model.group); }
    animVehicle(v, dt, this.t);
    if (v.hp <= 0 && Math.random() < 0.4) this.particles.add(v.pos.x + (Math.random() - 0.5), v.pos.y + v.D.H, v.pos.z + (Math.random() - 0.5), 0, 2, 0, 0.25, 0.25, 0.25, 1.2, -0.5);
  }
  // 坐在車上：藏起人物（機車除外）
  for (const [, p] of this.players) if (p.model && p.veh) { const v = this.vehicles.get(p.veh); if (v && v.D.kind !== 'bike') p.model.group.visible = false; else if (v) { p.model.group.visible = true; p.model.group.position.set(v.pos.x, v.pos.y + 0.35, v.pos.z); p.model.group.rotation.y = v.yaw; p.model.legL.rotation.x = p.model.legR.rotation.x = -1.3; p.model.armL.rotation.x = p.model.armR.rotation.x = -1.2; } }
};
