'use strict';
// ===================== 載具（GTA 模式） =====================
// L 長、W 寬、H 高（格）；maxSpd 最高速（格/秒）；acc 加速；turn 轉彎
const VEH = {
  sedan: { zh: '轎車', L: 4.4, W: 2.0, H: 1.6, hp: 100, maxSpd: 24, acc: 10, turn: 1.7, price: 3000, sell: 600, kind: 'car' },
  sports: { zh: '跑車', L: 4.4, W: 2.0, H: 1.25, hp: 90, maxSpd: 38, acc: 18, turn: 2.0, price: 15000, sell: 3000, kind: 'car' },
  police: { zh: '警車', L: 4.6, W: 2.0, H: 1.7, hp: 140, maxSpd: 31, acc: 14, turn: 1.8, price: 0, sell: 1500, kind: 'car' },
  truck: { zh: '卡車', L: 6.6, W: 2.4, H: 3.0, hp: 220, maxSpd: 18, acc: 6, turn: 1.2, price: 6000, sell: 1200, kind: 'car' },
  moto: { zh: '機車', L: 2.2, W: 0.8, H: 1.3, hp: 60, maxSpd: 33, acc: 16, turn: 2.4, price: 2500, sell: 500, kind: 'bike' },
  heli: { zh: '直升機', L: 6.5, W: 2.4, H: 2.6, hp: 160, maxSpd: 26, acc: 8, turn: 1.4, price: 40000, sell: 8000, kind: 'heli' },
  plane: { zh: '飛機', L: 9, W: 10, H: 2.6, hp: 160, maxSpd: 55, acc: 9, turn: 0.9, price: 60000, sell: 12000, kind: 'plane' },
  jumbo: { zh: '波音 747', L: 26, W: 24, H: 7, hp: 500, maxSpd: 72, acc: 5, turn: 0.45, price: 800000, sell: 100000, kind: 'plane', vr: 34 },
};
const CAR_COLORS = [0xc8302c, 0x2c5ac8, 0xe8e8e8, 0x202024, 0x2c9a48, 0xe8b830, 0x8a8a90, 0xe07020, 0x6a2c9a];
class Vehicle {
  constructor(type, dim, x, y, z, yaw, id) {
    const D = VEH[type];
    this.id = id || newId(); this.type = type; this.D = D; this.dim = dim;
    this.pos = new THREE.Vector3(x, y, z); this.vel = new THREE.Vector3(); this.netPos = this.pos.clone();
    this.yaw = yaw || 0; this.pitch = 0; this.roll = 0; this.spd = 0; this.hp = D.hp;
    this.hw = D.kind === 'bike' ? 0.5 : type === 'jumbo' ? 2.4 : D.kind === 'plane' ? 1.6 : Math.min(1.2, D.W / 2 + 0.1); this.h = Math.min(D.H, 2.4);
    this.driver = null; this.npc = null; this.owner = null; this.color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    this.model = null; this.onGround = false; this.fireT = 0; this.rotor = 0; this.siren = false; this.wheel = 0; this.ai = null; this.age = 0; this.step = true;
  }
  fwd(out) { return (out || new THREE.Vector3()).set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
}

// ---- 模型 ----
const vehMatCache = {};
function vehMat(col, kind) {
  const key = col + ':' + (kind || '');
  if (vehMatCache[key]) return vehMatCache[key];
  const c = new THREE.Color(col), base = [c.r * 255, c.g * 255, c.b * 255];
  let m;
  if (kind === 'glass') m = new THREE.MeshLambertMaterial({ color: 0x1c2a3a, transparent: true, opacity: 0.82 });
  else if (kind === 'emit') { m = new THREE.MeshBasicMaterial({ color: col }); m.userData.keep = true; }
  else {
    const tex = pixTex(8, 8, (x, y) => mulC(base, (0.92 + hash3(x, y, col & 255) * 0.1) * (y === 0 ? 1.15 : 1)));
    m = new THREE.MeshLambertMaterial({ map: tex });
  }
  return (vehMatCache[key] = m);
}
function vbox(g, x, y, z, w, h, d, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }
function buildVehicleModel(v) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const P = vehMat(v.type === 'police' ? 0xf0f0f0 : v.color), K = vehMat(0x1a1a1c), Dg = vehMat(0x4a4c52), Gl = vehMat(0, 'glass'), Ch = vehMat(0xc8ccd2);
  const HL = vehMat(0xfff4c0, 'emit'), TL = vehMat(0xd02020, 'emit');
  const wheels = [];
  const wheel = (x, y, z, r, w) => { const wg = new THREE.Group(); wg.position.set(x, y, z); const t = vbox(wg, 0, 0, 0, w, r * 2, r * 2, K); vbox(wg, 0, 0, 0, w + 0.02, r, r, Ch); body.add(wg); wheels.push(wg); };
  const extra = {};
  switch (v.type) {
    case 'sedan': case 'police': case 'sports': {
      const low = v.type === 'sports';
      const h0 = low ? 0.5 : 0.6, cab = low ? 0.42 : 0.58;
      vbox(body, 0, 0.35 + h0 / 2, 0, 2.0, h0, 4.4, P);
      vbox(body, 0, 0.35 + h0 + cab / 2, low ? 0.35 : 0.15, 1.78, cab, low ? 1.8 : 2.3, P);
      vbox(body, 0, 0.35 + h0 + cab / 2, (low ? 0.35 : 0.15) - (low ? 0.92 : 1.17), 1.66, cab * 0.85, 0.06, Gl);
      vbox(body, 0, 0.35 + h0 + cab / 2, (low ? 0.35 : 0.15) + (low ? 0.92 : 1.17), 1.66, cab * 0.85, 0.06, Gl);
      for (const s of [-1, 1]) vbox(body, s * 0.9, 0.35 + h0 + cab / 2, low ? 0.35 : 0.15, 0.04, cab * 0.8, low ? 1.6 : 2.1, Gl);
      for (const s of [-1, 1]) { vbox(body, s * 0.65, 0.35 + h0 * 0.7, -2.21, 0.45, 0.18, 0.04, HL); vbox(body, s * 0.7, 0.35 + h0 * 0.7, 2.21, 0.4, 0.16, 0.04, TL); }
      vbox(body, 0, 0.42, -2.22, 2.02, 0.2, 0.08, Dg); vbox(body, 0, 0.42, 2.22, 2.02, 0.2, 0.08, Dg);
      for (const [x, z] of [[-0.95, -1.4], [0.95, -1.4], [-0.95, 1.45], [0.95, 1.45]]) wheel(x, 0.36, z, 0.36, 0.3);
      if (v.type === 'police') {
        for (const s of [-1, 1]) vbox(body, s * 1.005, 0.35 + h0 / 2, 0.2, 0.02, h0 * 0.8, 1.8, K);
        vbox(body, 0, 0.35 + h0 + cab + 0.06, 0.15, 1.3, 0.12, 0.35, Dg);
        extra.red = vbox(body, -0.35, 0.35 + h0 + cab + 0.16, 0.15, 0.5, 0.14, 0.3, vehMat(0xff2020, 'emit'));
        extra.blue = vbox(body, 0.35, 0.35 + h0 + cab + 0.16, 0.15, 0.5, 0.14, 0.3, vehMat(0x2050ff, 'emit'));
      }
      if (low) { vbox(body, 0, 1.05, 2.05, 1.9, 0.08, 0.35, K); for (const s of [-0.7, 0.7]) vbox(body, s, 0.95, 2.05, 0.08, 0.22, 0.1, K); }
      break;
    }
    case 'truck': {
      vbox(body, 0, 1.2, -2.3, 2.3, 1.7, 1.9, P);
      vbox(body, 0, 1.6, -3.26, 2.0, 0.7, 0.05, Gl);
      for (const s of [-1, 1]) vbox(body, s * 1.16, 1.6, -2.3, 0.04, 0.6, 1.4, Gl);
      vbox(body, 0, 1.75, 0.9, 2.4, 2.5, 4.4, vehMat(0xe8e8e8));
      vbox(body, 0, 0.45, 0, 2.2, 0.3, 6.4, Dg);
      for (const s of [-1, 1]) vbox(body, s * 0.75, 0.9, -3.27, 0.4, 0.2, 0.04, HL);
      for (const [x, z] of [[-1.1, -2.3], [1.1, -2.3], [-1.1, 1.4], [1.1, 1.4], [-1.1, 2.4], [1.1, 2.4]]) wheel(x, 0.45, z, 0.45, 0.35);
      break;
    }
    case 'moto': {
      vbox(body, 0, 0.75, 0, 0.35, 0.35, 1.3, P);
      vbox(body, 0, 0.98, 0.25, 0.32, 0.12, 0.7, K);
      vbox(body, 0, 1.0, -0.62, 0.08, 0.6, 0.08, Ch);
      vbox(body, 0, 1.3, -0.62, 0.7, 0.06, 0.06, K);
      vbox(body, 0, 0.9, -0.78, 0.2, 0.15, 0.05, HL);
      wheel(0, 0.34, -0.75, 0.34, 0.12); wheel(0, 0.34, 0.75, 0.34, 0.14);
      break;
    }
    case 'heli': {
      const C = v.owner ? P : vehMat(0x203060);
      vbox(body, 0, 1.3, 0, 2.2, 1.9, 3.4, C);
      vbox(body, 0, 1.4, -1.75, 1.9, 1.3, 0.2, Gl);
      for (const s of [-1, 1]) vbox(body, s * 1.11, 1.5, -0.6, 0.04, 0.9, 1.4, Gl);
      vbox(body, 0, 1.6, 3.4, 0.45, 0.45, 3.8, C);
      vbox(body, 0, 2.1, 5.1, 0.1, 1.1, 0.7, C);
      for (const s of [-1, 1]) { vbox(body, s * 0.95, 0.12, 0, 0.12, 0.12, 3.6, K); for (const z of [-0.9, 0.9]) vbox(body, s * 0.95, 0.35, z, 0.08, 0.45, 0.08, K); }
      vbox(body, 0, 2.35, 0, 0.3, 0.3, 0.3, K);
      const rot = new THREE.Group(); rot.position.set(0, 2.55, 0); body.add(rot);
      vbox(rot, 0, 0, 0, 0.3, 0.06, 8, K); vbox(rot, 0, 0, 0, 8, 0.06, 0.3, K);
      const tr = new THREE.Group(); tr.position.set(0.3, 2.1, 5.2); body.add(tr);
      vbox(tr, 0, 0, 0, 0.05, 1.4, 0.15, K);
      extra.rotor = rot; extra.tail = tr;
      break;
    }
    case 'jumbo': {
      // 波音 747：白色機身、藍色線條、上層的「駝峰」、四具引擎
      const Wt = vehMat(0xf4f4f6), Bl = vehMat(0x1c4fa8), Gy = vehMat(0xb8bcc4), Rd = vehMat(0xc8302c), Eng = vehMat(0x8a8e96);
      vbox(body, 0, 3.4, 0, 3.4, 3.4, 22, Wt);                 // 機身
      vbox(body, 0, 2.0, 0, 3.0, 0.6, 21, Gy);                 // 機腹
      vbox(body, 0, 3.2, -11.6, 2.8, 2.8, 1.4, Wt);            // 機頭
      vbox(body, 0, 3.0, -12.6, 2.0, 2.0, 0.8, Wt);
      vbox(body, 0, 5.3, -6.5, 2.8, 1.2, 8, Wt);               // 上層駝峰
      vbox(body, 0, 5.4, -10.4, 2.2, 0.8, 0.6, Gl);            // 駕駛艙窗
      for (const s of [-1, 1]) { vbox(body, s * 1.71, 3.2, 0, 0.04, 0.35, 20, Bl); for (let k = -9; k <= 9; k += 1.2) vbox(body, s * 1.72, 4.1, k, 0.04, 0.3, 0.4, Gl); for (let k = -10; k <= -3; k += 1.2) vbox(body, s * 1.42, 5.4, k, 0.04, 0.3, 0.4, Gl); }
      // 機翼（後掠）
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const span = 1.9 + i * 1.75; vbox(body, s * (1.7 + i * 1.75 + 0.87), 2.6 + i * 0.12, -1.5 + i * 1.1, 1.8, 0.3, 5.2 - i * 0.6, Wt); if (i === 5) vbox(body, s * (1.7 + i * 1.75 + 1.6), 3.1 + i * 0.12, -1.5 + i * 1.1, 0.2, 1.1, 1.6, Bl); }
      // 引擎
      for (const s of [-1, 1]) for (const d of [4.2, 8.0]) { vbox(body, s * d, 1.75, -3.2 + d * 0.55, 1.2, 1.2, 2.8, Eng); vbox(body, s * d, 1.75, -4.65 + d * 0.55, 0.9, 0.9, 0.1, vehMat(0x202024)); vbox(body, s * d, 2.35, -3.0 + d * 0.55, 0.3, 0.4, 1.6, Wt); }
      // 尾翼
      vbox(body, 0, 7.0, 9.6, 0.35, 5.6, 3.2, Bl);
      vbox(body, 0, 9.4, 10.6, 0.36, 1.2, 1.6, Rd);
      for (const s of [-1, 1]) vbox(body, s * 3.2, 3.9, 10.2, 5.2, 0.25, 2.2, Wt);
      // 起落架
      for (const [x, z] of [[0, -9.5], [-2.2, 1.5], [2.2, 1.5], [-1.2, 2.5], [1.2, 2.5]]) { vbox(body, x, 1.1, z, 0.25, 1.6, 0.25, Gy); wheel(x, 0.45, z, 0.45, 0.5); }
      break;
    }
    case 'plane': {
      const C = vehMat(v.color === 0x202024 ? 0xe8e8e8 : v.color);
      vbox(body, 0, 1.4, 0, 1.6, 1.6, 8.5, vehMat(0xf0f0f0));
      vbox(body, 0, 1.4, -4.4, 1.2, 1.2, 0.5, C);
      vbox(body, 0, 1.9, -2.6, 1.3, 0.6, 1.4, Gl);
      vbox(body, 0, 1.35, -0.6, 10.5, 0.18, 2.0, C);
      vbox(body, 0, 1.7, 3.8, 3.6, 0.12, 1.2, C);
      vbox(body, 0, 2.6, 3.9, 0.15, 1.8, 1.2, C);
      const prop = new THREE.Group(); prop.position.set(0, 1.4, -4.75); body.add(prop);
      vbox(prop, 0, 0, 0, 2.6, 0.2, 0.06, K); vbox(prop, 0, 0, 0, 0.2, 2.6, 0.06, K);
      for (const s of [-1, 1]) { vbox(body, s * 1.4, 0.55, -0.6, 0.1, 0.9, 0.1, K); wheel(s * 1.4, 0.3, -0.6, 0.3, 0.2); }
      vbox(body, 0, 0.4, -3.6, 0.1, 0.8, 0.1, K); wheel(0, 0.25, -3.6, 0.25, 0.16);
      extra.prop = prop;
      break;
    }
  }
  return { group: g, body, wheels, extra };
}

// ---- 物理（開車的人的電腦負責） ----
// inp：{ thr -1..1, steer -1..1, up, down, brake }
function stepVehicle(game, v, dt, inp) {
  const w = game.worlds[v.dim]; if (!w) return;
  const D = v.D;
  inp = inp || { thr: 0, steer: 0 };
  v.age += dt;
  if (v.hp <= 0) inp = { thr: 0, steer: 0 };
  if (D.kind === 'car' || D.kind === 'bike') {
    const ground = w.get(v.pos.x, v.pos.y - 0.2, v.pos.z);
    const offroad = ground === BL.grass || ground === BL.sand || ground === BL.dirt || ground === BL.snowy_grass;
    const max = D.maxSpd * (offroad ? 0.65 : 1);
    if (inp.thr) {
      if (Math.sign(inp.thr) !== Math.sign(v.spd) && Math.abs(v.spd) > 0.5) v.spd += inp.thr * D.acc * 2.2 * dt;
      else v.spd += inp.thr * D.acc * dt;
    } else v.spd *= Math.pow(0.45, dt);
    if (inp.brake) v.spd *= Math.pow(0.02, dt);
    v.spd = clamp(v.spd, -max * 0.4, max);
    if (Math.abs(v.spd) > max) v.spd *= 0.97;
    const grip = clamp(v.spd / 6, -1, 1);
    v.yaw += inp.steer * D.turn * dt * grip * (v.onGround ? 1 : 0.3);
    const f = v.fwd();
    if (v.onGround) { v.vel.x = f.x * v.spd; v.vel.z = f.z * v.spd; }
    if (w.get(v.pos.x, v.pos.y + 0.5, v.pos.z) === B_WATER) { v.spd *= Math.pow(0.1, dt); v.vel.y = Math.max(v.vel.y - 6 * dt, -2); v.hp -= dt * 10; }
    else v.vel.y -= GRAV * dt;
    const before = v.spd;
    moveEntity(w, v, dt);
    if (v.blockedH && Math.abs(before) > 3) { const imp = Math.abs(before); if (imp > 9) { v.hp -= imp * 1.1; game.vehFx(v, 'crash', imp); } v.spd = -before * 0.25; }
    v.wheel += v.spd * dt / 0.36;
    v.roll = D.kind === 'bike' ? lerp(v.roll, -inp.steer * clamp(v.spd / D.maxSpd, 0, 1) * 0.5, Math.min(1, dt * 6)) : 0;
    v.pitch = 0;
  } else if (D.kind === 'heli') {
    const driven = !!v.driver || !!v.npc;
    v.rotor = lerp(v.rotor, driven && v.hp > 0 ? 1 : 0, Math.min(1, dt * 0.8));
    const lift = v.rotor > 0.8;
    const f = v.fwd();
    const tgt = lift ? inp.thr * D.maxSpd : 0;
    v.spd = lerp(v.spd, tgt, Math.min(1, dt * 1.2));
    v.yaw += inp.steer * D.turn * dt * (lift ? 1 : 0);
    const side = lift ? (inp.strafe || 0) * 8 : 0;
    v.vel.x = f.x * v.spd + Math.cos(v.yaw) * side; v.vel.z = f.z * v.spd - Math.sin(v.yaw) * side;
    if (lift) v.vel.y = lerp(v.vel.y, ((inp.up ? 1 : 0) - (inp.down ? 1 : 0)) * 9, Math.min(1, dt * 2.5));
    else v.vel.y -= GRAV * 0.6 * dt;
    if (v.hp <= 0) v.vel.y -= GRAV * dt;
    v.pitch = lerp(v.pitch, -v.spd / D.maxSpd * 0.25, Math.min(1, dt * 3));
    v.roll = lerp(v.roll, -inp.steer * 0.2 * (lift ? 1 : 0), Math.min(1, dt * 3));
    const vy = v.vel.y;
    moveEntity(w, v, dt);
    if (v.blockedH && Math.abs(v.spd) > 12) { v.hp -= Math.abs(v.spd) * 2; game.vehFx(v, 'crash', 20); v.spd *= -0.3; }
    if (v.onGround && vy < -10) { v.hp -= -vy * 3; game.vehFx(v, 'crash', 20); }
    if (v.pos.y > w.SY + 30) v.pos.y = w.SY + 30;
  } else if (D.kind === 'plane') {
    const driven = !!v.driver;
    v.throttle = clamp((v.throttle || 0) + (driven ? inp.thr : -1) * dt * 0.5, 0, 1);
    const target = v.throttle * D.maxSpd;
    v.spd = lerp(v.spd, target, Math.min(1, dt * 0.35 * (D.vr ? 0.6 : 1)));
    if (inp.brake && v.onGround) v.spd *= Math.pow(0.1, dt);
    const VR = D.vr || 24, flying = v.spd > VR;
    // 仰角：空白鍵拉起、Shift 壓下
    let pi = (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
    if (v.onGround && !flying) pi = Math.max(0, pi) * 0;
    v.pitch = clamp(v.pitch + pi * dt * 0.8, -0.6, 0.6);
    if (!flying && v.onGround) v.pitch = lerp(v.pitch, 0, Math.min(1, dt * 3));
    if (!pi && !v.onGround) v.pitch = lerp(v.pitch, 0, dt * 0.3);
    v.roll = lerp(v.roll, -inp.steer * 0.6 * (flying ? 1 : 0.1), Math.min(1, dt * 2));
    v.yaw += inp.steer * D.turn * dt * (flying ? 1 : 0.6) * clamp(v.spd / 10, 0, 1);
    const f = new THREE.Vector3(-Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), -Math.cos(v.yaw) * Math.cos(v.pitch));
    v.vel.x = f.x * v.spd; v.vel.z = f.z * v.spd;
    const liftF = clamp((v.spd - VR + 6) / 12, 0, 1);
    v.vel.y = flying ? f.y * v.spd - (1 - liftF) * 4 : v.vel.y - GRAV * dt * (1 - liftF);
    if (!flying && v.onGround && v.pitch > 0) v.vel.y = Math.max(v.vel.y, 0);
    if (flying && v.pitch > 0.05 && v.onGround) v.vel.y = 4;
    const vy = v.vel.y, sp = v.spd;
    moveEntity(w, v, dt);
    if (v.blockedH && sp > 10) { v.hp = 0; game.vehFx(v, 'crash', 40); v.spd = 0; }
    if (v.onGround && vy < -9) { v.hp -= -vy * 6; game.vehFx(v, 'crash', 30); }
    v.rotor = v.throttle;
    if (v.pos.y > w.SY + 60) v.pos.y = w.SY + 60;
  }
  v.pos.x = clamp(v.pos.x, 1, w.SX - 1); v.pos.z = clamp(v.pos.z, 1, w.SZ - 1);
  if (v.pos.y < -10) v.hp = 0;
}
function animVehicle(v, dt, t) {
  const M = v.model; if (!M) return;
  M.group.position.copy(v.pos);
  M.group.rotation.set(0, v.yaw, 0);
  M.body.rotation.set(v.pitch, 0, v.roll, 'YXZ');
  for (const wh of M.wheels) wh.rotation.x = -v.wheel;
  if (M.extra.rotor) { M.extra.rotor.rotation.y += dt * 30 * v.rotor; M.extra.tail.rotation.x += dt * 40 * v.rotor; }
  if (M.extra.prop) M.extra.prop.rotation.z += dt * 40 * (v.rotor || 0);
  if (M.extra.red) { const on = v.siren && Math.floor(t * 6) % 2 === 0; M.extra.red.visible = !v.siren || on; M.extra.blue.visible = !v.siren || !on; }
}
