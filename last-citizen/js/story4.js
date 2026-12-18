'use strict';
// ===================== 劇情：第四章 蒙古 =====================
const BT = '巴特爾';
let batar = null, riders = [];

// ---------- 蒙古騎兵 AI ----------
function addRider(x, z, seed, leader) {
  const r = makeRider(seed, leader);
  const o = { r, pos: new THREE.Vector3(x, H4(x, z), z), yaw: Math.PI, phase: Math.random() * 6, atk: Math.random(), mode: 'saber', home: null, swing: 0, leader };
  r.horse.g.position.copy(o.pos); scene.add(r.horse.g);
  riders.push(o); return o;
}
function setRiderMode(o, mode) {
  o.mode = mode;
  o.r.saber.visible = mode === 'saber';
  if (mode === 'gun') { o.r.man.gun.visible = true; poseRifle(o.r.man); }
}
function updateRiders(dt) {
  for (const o of riders) {
    let tx = null, tz = null, tgt = null, best = o.leash || 120;
    if (ST.fightOn) for (const z of zombies) if (!z.dead) { const d = Math.hypot(z.pos.x - o.pos.x, z.pos.z - o.pos.z); if (d < best) { best = d; tgt = z; } }
    let speed = 0;
    if (tgt) {
      const want = o.mode === 'gun' ? 13 : 1.8;
      const dx = tgt.pos.x - o.pos.x, dz = tgt.pos.z - o.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d > want + 1) { tx = tgt.pos.x; tz = tgt.pos.z; speed = d > 12 ? 9 : 5; }
      else if (o.mode === 'gun' && d < want - 5) { tx = o.pos.x - dx; tz = o.pos.z - dz; speed = 5; }
      o.yawTo = Math.atan2(-dx, -dz);
      o.atk -= dt;
      if (o.atk <= 0) {
        if (o.mode === 'saber' && d < 3) { o.atk = 0.9 + Math.random() * 0.4; o.swing = 0.35; setTimeout(() => { if (!tgt.dead) { hurtZombie(tgt, 9); const p = tgt.pos.clone(); p.y += 1.2; burst(p, [0.45, 0.05, 0.05], 6, 2.5); } }, 150); SFX.noise(0.08, 0.12, 3500); }
        else if (o.mode === 'gun' && d < 40) {
          o.atk = 0.25 + Math.random() * 0.3; o.burst = (o.burst || 0) + 1; if (o.burst > 4) { o.burst = 0; o.atk = 1.2; }
          const mz = new THREE.Vector3(0, 0, GUN_MUZZLE.m4 / 16); o.r.man.gun.localToWorld(mz);
          const tp = tgt.pos.clone(); tp.y += 1.1 * tgt.scale; const hit = Math.random() < 0.55; if (!hit) tp.x += (Math.random() - 0.5) * 2;
          addTracer(mz, tp); sfxAt('m16', mz, P.pos, 50); if (hit) hurtZombie(tgt, 4.5);
        }
      }
    } else if (o.home) {
      const dx = o.home.x - o.pos.x, dz = o.home.z - o.pos.z, d = Math.hypot(dx, dz);
      if (d > 2) { tx = o.home.x; tz = o.home.z; speed = d > 15 ? 10 : 4; }
      else if (o.homeYaw != null) o.yawTo = o.homeYaw;
    }
    if (tx != null) {
      const dx = tx - o.pos.x, dz = tz - o.pos.z, d = Math.hypot(dx, dz) || 1;
      o.pos.x += dx / d * speed * dt; o.pos.z += dz / d * speed * dt;
      if (!tgt || o.mode !== 'gun') o.yawTo = Math.atan2(-dx, -dz);
    }
    // 互相推開
    for (const q of riders) if (q !== o) { const dx = o.pos.x - q.pos.x, dz = o.pos.z - q.pos.z, d = Math.hypot(dx, dz); if (d < 2.2 && d > 0.01) { o.pos.x += dx / d * (2.2 - d) * 0.5; o.pos.z += dz / d * (2.2 - d) * 0.5; } }
    { const dx = o.pos.x - P.pos.x, dz = o.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d < 3 && d > 0.01) { o.pos.x += dx / d * (3 - d) * 0.6; o.pos.z += dz / d * (3 - d) * 0.6; } } // 不要撞進玩家
    o.pos.y = H4(o.pos.x, o.pos.z);
    if (o.yawTo != null) o.yaw += Math.atan2(Math.sin(o.yawTo - o.yaw), Math.cos(o.yawTo - o.yaw)) * Math.min(1, dt * 6);
    const g = o.r.horse.g; g.position.copy(o.pos); g.rotation.y = o.yaw;
    o.phase += dt * speed * 1.1;
    const k = speed > 0 ? (speed > 7 ? 0.9 : 0.5) : 0;
    o.r.horse.legs.forEach((lg, j) => (lg.rotation.x = Math.sin(o.phase + (j % 3 === 0 ? 0 : Math.PI)) * k));
    g.position.y += speed > 0 ? Math.abs(Math.sin(o.phase)) * 0.12 : 0;
    o.swing = Math.max(0, o.swing - dt);
    if (o.mode === 'saber') o.r.man.armR.rotation.x = o.swing > 0 ? -2.4 + Math.sin((0.35 - o.swing) / 0.35 * Math.PI) * 1.8 : -2.4;
  }
}
function clearRiders() { for (const o of riders) scene.remove(o.r.horse.g); riders = []; batar = null; ST.allies = null; }

// ===================== 開始第四章 =====================
async function startChapter4() {
  SFX.init(); startWind(); if (wind) wind.g.gain.value = 0.12 * SFX.vol;
  $('title').classList.remove('on');
  ST.chapter = 4; ST.phase = 'ch4'; setChapterWorld(4);
  $('fade').style.transition = 'none'; $('fade').style.opacity = 1;
  setAtmos('steppe');
  ticks.push(dt => updateWorld4(dt, clock.t));
  ticks.push(updateRiders);
  P.inv = ['ak47', 'glock17', 'knife']; P.sel = 0; setArms('camo'); resetAmmo();
  P.bounds = { x0: OX4 - 330, x1: OX4 + 330, z0: -600, z1: 120 };
  P.pos.set(OX4 + 1, H4(OX4 + 1, 2), 2); P.yaw = 0; P.pitch = 0; P.control = false;
  lockPointer();
  await wait(0.4);
  await chapterCard('第四章　蒙古', '2069 年 1 月 21 日　白天　蒙古大草原');
  await fadeTo(0, 1.5);
  await say('運輸機駕駛（無線電）', '孤狼，50 把 M4 已經空投下去了。蒙古人說他們會來接你。');
  await say('運輸機駕駛（無線電）', '……雷達上有東西往你那邊移動。守住貨箱，祝你好運。');
  let r; do { r = await dropDefense(); } while (r === 'dead');
  await meetBatar();
  do { r = await rideToCamp(); } while (r === 'dead');
  await campTalk();
  do { r = await steppeBattle(); } while (r === 'dead');
  // ---- 結尾：送你去中國 ----
  ST.fightOn = false; setObj('');
  await fadeTo(1, 1.5);
  clearZombies(); setAtmos('sunset4');
  P.mounted = false; W4.horse.g.position.set(CAMP.x + 6, H4(CAMP.x + 6, CAMP.z - 8), CAMP.z - 8); W4.horse.neck.rotation.x = 0;
  P.pos.set(CAMP.x + 2, H4(CAMP.x + 2, CAMP.z - 10), CAMP.z - 10); P.yaw = 0.6; P.pitch = 0;
  riders.forEach((o, i) => { o.pos.set(CAMP.x - 14 + (i % 6) * 5, 0, CAMP.z - 30 - Math.floor(i / 6) * 5); o.home = o.pos.clone(); o.homeYaw = Math.PI; o.yaw = Math.PI; });
  batar.pos.set(CAMP.x - 1, 0, CAMP.z - 15); batar.home = batar.pos.clone(); batar.homeYaw = Math.atan2(-(P.pos.x - batar.pos.x), -(P.pos.z - batar.pos.z));
  await fadeTo(0, 1.5);
  P.control = false; ST.lookAt = new THREE.Vector3(batar.pos.x, H4(batar.pos.x, batar.pos.z) + 3.2, batar.pos.z);
  await say(BT, '……我們贏了。');
  await say(BT, '你的英勇值得敬佩，孤狼。讓我們送您回去吧。');
  ST.lookAt = null;
  SFX.tone(900, 900, 0.08, 'square', 0.08); await wait(0.15); SFX.tone(900, 900, 0.08, 'square', 0.08);
  await say(RN + '（無線電）', '孤狼！！中國需要援助！你要去嗎？', { cls: 'loud' });
  await say(ME, '為什麼不！');
  await chinaJourney();
  endChapter('第四章　蒙古　完', '運兵車開進了萬里長城……', '下一章：中國・天安門', 5);
}

// ---------- 第四章後段：邊境 → 運兵車 → 萬里長城 ----------
function standingMongol(seed, leader) {
  const r = makeRider(seed, leader), m = r.man;
  r.horse.g.remove(m.g); m.legL.rotation.set(0, 0, 0); m.legR.rotation.set(0, 0, 0); m.armR.rotation.set(0, 0, 0); m.armL.rotation.set(0, 0, 0); r.saber.visible = false;
  return m;
}
async function chinaJourney() {
  await fadeTo(1, 1.2);
  clearRiders(); clearZombies();
  ticks.length = 0; ticks.push(dt => updateWorld5(dt, clock.t));
  setChapterWorld(5); setAtmos('border'); ST.chapter = 5;
  W4.horse.usable = false;
  // 坐在蒙古卡車的車斗上開到邊境
  const T = W5.mtruck.g; let tz = 60; T.position.set(OX5 - 1, 0, tz); T.rotation.y = 0;
  P.ride = () => { T.updateMatrixWorld(true); const v = new THREE.Vector3(0.6, 2.75, 1.8); T.localToWorld(v); P.pos.set(v.x, v.y - 1.62, v.z); };
  P.yaw = 0; P.pitch = 0; P.control = false; document.body.classList.add('ride');
  P.bounds = { x0: OX5 - 14, x1: OX5 + 14, z0: -40, z1: 30 };
  engineSound(true);
  await chapterCard('中蒙邊境', '蒙古卡車載你到中國邊境');
  await fadeTo(0, 1);
  const drive = dt => { if (tz > 14) { tz = Math.max(14, tz - dt * 7); T.position.z = tz; } };
  ticks.push(drive);
  await waitUntil(() => tz <= 14);
  engineSound(false); removeTick(drive);
  await fadeTo(1, 0.5);
  document.body.classList.remove('ride');
  P.ride = null; P.pos.set(OX5 + 1.5, 0, 4); P.yaw = 0; P.pitch = 0;
  const bm = standingMongol(1, true); bm.g.position.set(OX5 - 1, 0, 3); bm.g.rotation.y = Math.PI; scene.add(bm.g);
  const guard = addSoldier(OX5 + 2, -5, 0, 61, { style: 'cn' }); guard.faceP = true;
  const guard2 = addSoldier(OX5 - 4, -6, 0, 62, { style: 'cn' }); guard2.faceP = true;
  await fadeTo(0, 0.8);
  ST.lookAt = new THREE.Vector3(OX5 - 1, 1.7, 3);
  await say(BT, '美國軍精英在此，請求入境。');
  ST.lookAt = new THREE.Vector3(guard.pos.x, 1.7, guard.pos.z);
  await say('中國守衛', '是的，我們有運兵車載他去北京。辛苦了。');
  ST.lookAt = new THREE.Vector3(OX5 - 1, 1.7, 3);
  await say(BT, '好的。祝好運，兄弟。蒙古同胞會永遠記得你的幫助。');
  await say(ME, '你也是。');
  ST.lookAt = null;
  // 欄杆升起，上運兵車
  let up = 0; const lift = dt => { up = Math.min(1, up + dt); W5.barrier.rotation.z = up * 1.3; W5.barrier.position.x = OX5 - up * 4; }; ticks.push(lift);
  P.control = true;
  setObj('上中國的運兵車（從車尾上去）');
  await new Promise(res => { const it = addInteract(new THREE.Vector3(OX5 + 1, 0, -26 + 4.6), 2.6, '上車', () => { it.on = false; res(); }); });
  removeTick(lift);
  // ---- 運兵車：管制區，槍聲不斷 ----
  await fadeTo(1, 0.6);
  scene.remove(bm.g); removeSoldier(guard); removeSoldier(guard2);
  const A = W5.apc, g = A.g;
  const cnSeat = addSoldier(0, 0, 0, 63, { style: 'cn' }); cnSeat.ride = true; scene.remove(cnSeat.h.g); g.add(cnSeat.h.g);
  cnSeat.h.g.position.set(-0.85, 1.13, 0.6); cnSeat.h.g.rotation.set(0, Math.PI / 2, 0); poseSit(cnSeat.h);
  P.ride = () => { g.updateMatrixWorld(true); const v = new THREE.Vector3(0.85, 2.4, 0.6); g.localToWorld(v); P.pos.set(v.x, v.y - 1.62, v.z); };
  P.yaw = Math.PI / 2; P.control = false; A.lamp.intensity = 1.1; document.body.classList.add('ride'); setObj('');
  P.bounds = { x0: OX5 - 30, x1: OX5 + 30, z0: -600, z1: 40 };
  engineSound(true);
  await fadeTo(0, 0.8);
  let z = -26, sp = 0, fireT = 0.5;
  const ride = dt => {
    sp = Math.min(14, sp + dt * 3); z -= sp * dt; g.position.set(OX5 + 1, 0, z);
    for (const w of A.wheels) w.rotation.x -= sp * dt / 0.62;
    // 遠處的槍聲、曳光彈和爆炸
    fireT -= dt;
    if (fireT <= 0) {
      fireT = 0.3 + Math.random() * 0.8;
      const s = Math.random() < 0.5 ? -1 : 1, x = OX5 + s * (25 + Math.random() * 60), zz = z - 20 - Math.random() * 60, y = H5(x, zz) + 1.5;
      if (Math.random() < 0.25) explosion(new THREE.Vector3(x, y, zz), 0, 0);
      else { const a = new THREE.Vector3(x, y, zz), b = a.clone().add(new THREE.Vector3(-s * (10 + Math.random() * 20), Math.random() * 3, (Math.random() - 0.5) * 20)); addTracer(a, b); sfxAt(Math.random() < 0.5 ? 'ak47' : 'm16', a, P.pos, 120); }
    }
  };
  ticks.push(ride);
  await wait(2);
  await say('中國士兵', '這裡是管制區，到處都是殭屍……抓緊了！');
  await say('中國士兵', '前面就是長城。過了城門，就安全了。');
  await waitUntil(() => z < GW_Z + 90);
  // ---- 萬里長城：從城門裡面看 ----
  for (let i = 0; i < 16; i++) spawnZombie(OX5 + (Math.random() - 0.5) * 10, GW_Z + 10 + Math.random() * 26, Math.random() < 0.4 ? 'runner' : 'normal');
  const gateMen = [];
  for (const dx of [-3.5, -2, 2, 3.5]) { const s = addSoldier(OX5 + dx, GW_Z - 4.5, 0, 70 + gateMen.length, { style: 'cn' }); gateMen.push(s); s.lunge = 0; }
  ST.fightOn = true; ST.chaseTarget = new THREE.Vector3(OX5, 0, GW_Z + 4.5);
  ST.camOverride = cam => { cam.position.set(OX5 + 7, 5, GW_Z - 16); cam.lookAt(OX5, 2.5, GW_Z + 4); };
  document.body.classList.add('ride');
  await waitUntil(() => z < GW_Z - 14);
  sp = 0; removeTick(ride); g.position.set(OX5 + 1, 0, GW_Z - 30); engineSound(false);
  // 關城門，士兵用刺槍刺擠進來的殭屍
  let close = 0, stabT = 0;
  const gate = dt => {
    close = Math.min(1, close + dt * 0.35);
    W5.gateL.position.x = OX5 - 1.5 - (1 - close) * 3; W5.gateR.position.x = OX5 + 1.5 + (1 - close) * 3;
    stabT -= dt;
    for (const s of gateMen) {
      s.lunge = Math.max(0, s.lunge - dt * 3);
      s.h.g.position.z = s.pos.z + Math.sin(s.lunge * Math.PI) * 0.7;
    }
    if (stabT <= 0) {
      stabT = 0.45;
      const s = gateMen[(Math.random() * gateMen.length) | 0];
      let best = null, bd = 9; for (const zz of zombies) if (!zz.dead) { const d = zz.pos.distanceTo(s.pos); if (d < bd) { bd = d; best = zz; } }
      if (best) { s.lunge = 1; SFX.noise(0.08, 0.2, 2500); setTimeout(() => { if (!best.dead) { hurtZombie(best, 99); const p = best.pos.clone(); p.y += 1.2; burst(p, [0.45, 0.05, 0.05], 8, 3); } }, 120); }
    }
  };
  ticks.push(gate);
  await wait(7);
  await fadeTo(1, 1.5);
  removeTick(gate); ST.camOverride = null; ST.fightOn = false; ST.chaseTarget = null;
  clearZombies(); gateMen.forEach(removeSoldier); removeSoldier(cnSeat);
  document.body.classList.remove('ride'); P.ride = null;
}

// ---------- 守住空投貨箱 ----------
async function dropDefense() {
  clearZombies();
  const id = ++roundId;
  ST.fightOn = true; ST.deadMsg = '殭屍搶走了貨箱。'; ST.onRetry = () => { P.pos.set(OX4 + 1, H4(OX4 + 1, 2), 2); P.yaw = 0; };
  P.control = true; P.hp = 20; P.alive = true;
  const T = 45;
  let t = 0, spawnT = 1, horseDone = false;
  const tk = dt => {
    if (!P.alive) return;
    t += dt;
    setObj(`守住空投的 M4 貨箱　蒙古騎兵 <b>${Math.max(0, Math.ceil(T - t))}</b> 秒後到`);
    spawnT -= dt;
    if (spawnT <= 0 && t < T) {
      spawnT = 3.2 + Math.random();
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, R = 50 + Math.random() * 15;
      for (let i = 0; i < 2; i++) spawnZombie(OX4 + Math.cos(a) * R + i * 2, Math.sin(a) * R, Math.random() < 0.2 ? 'runner' : 'normal');
    }
    if (!horseDone && t > 18) { horseDone = true; spawnZombie(OX4 + 40, -45, 'zhorse'); spawnZombie(OX4 - 44, -40, 'zhorse'); toast('殭屍馬！牠們跑得很快，會衝撞你！', 4); }
  };
  ticks.push(tk);
  await waitUntil(() => !P.alive || t >= T);
  removeTick(tk);
  if (!P.alive) { await new Promise(r => { ST.deadResolve = r; }); return 'dead'; }
  // 騎兵從南邊衝過來
  SFX.tone(110, 100, 1.6, 'sawtooth', 0.18); setTimeout(() => SFX.tone(146, 140, 1.4, 'sawtooth', 0.16), 900); // 號角
  toast('號角聲……蒙古騎兵來了！', 4);
  batar = addRider(OX4 - 6, 110, 1, true);
  for (let i = 0; i < 11; i++) addRider(OX4 - 40 + i * 8, 100 + (i % 3) * 8, i + 2);
  riders.forEach(o => (o.leash = 200));
  ST.allies = riders;
  setObj('和蒙古騎兵一起清掉剩下的殭屍');
  let w = 0; const tk2 = dt => { w += dt; }; ticks.push(tk2);
  await waitUntil(() => aliveZombies() === 0 || w > 25 || !P.alive);
  removeTick(tk2);
  if (!P.alive) { clearRiders(); await new Promise(r => { ST.deadResolve = r; }); return 'dead'; }
  for (const z of zombies) if (!z.dead) hurtZombie(z, 999);
  ST.fightOn = false;
  return 'win';
}

// ---------- 見到巴特爾 ----------
async function meetBatar() {
  setObj('');
  riders.forEach((o, i) => { const a = Math.PI * (0.2 + i / 12 * 1.6); o.home = new THREE.Vector3(OX4 + Math.cos(a) * 16, 0, -Math.sin(a) * 16 + 2); o.homeYaw = null; });
  batar.home = new THREE.Vector3(P.pos.x, 0, P.pos.z - 4.5);
  await waitUntil(() => Math.hypot(batar.pos.x - batar.home.x, batar.pos.z - batar.home.z) < 2.5);
  batar.homeYaw = Math.atan2(-(P.pos.x - batar.pos.x), -(P.pos.z - batar.pos.z));
  P.control = false; ST.lookAt = new THREE.Vector3(batar.pos.x, batar.pos.y + 3.2, batar.pos.z);
  await say(BT, '你就是美國人送來的？');
  await say(ME, '萊恩・哈特，代號孤狼。50 把 M4，一把都沒少。');
  await say(BT, '我是巴特爾。在我們的話裡，巴特爾就是「英雄」。');
  await say(BT, '槍很好……可是在草原上，子彈會打完，馬不會。');
  await say(BT, '拿著。這是我祖父的 Kar98k，打一槍要拉一次槍栓，但一槍就能打穿殭屍的腦袋。');
  await say(BT, '還有這把彎刀。在馬上，刀比槍好用。');
  P.inv = ['kar98k', 'glock17', 'saber']; P.sel = 0; resetAmmo(); GUN.swap = 1; SFX.play('reload');
  toast('獲得：Kar98k（取代 AK-47）、蒙古彎刀（取代 M9 刺刀）', 5);
  await say(BT, '那匹棕色的馬是你的。上馬，我們回營地！');
  ST.lookAt = null; P.control = true;
  W4.horse.usable = true;
  setObj(IS_TOUCH ? '走到馬旁邊，點「上馬」' : '走到馬旁邊，按 F 上馬');
  await waitUntil(() => P.mounted);
  toast(IS_TOUCH ? '搖桿推到底就會衝刺。在馬上揮刀範圍更大，衝刺時砍得更痛！' : 'WASD 騎馬、Shift 衝刺、F 下馬。在馬上揮刀範圍更大，衝刺時砍得更痛！', 7);
}

// ---------- 騎馬去營地 ----------
async function rideToCamp() {
  ST.fightOn = true; ST.deadMsg = '你從馬上被拖了下來。';
  ST.onRetry = () => { P.pos.set(OX4 + 4, H4(OX4 + 4, -2), -2); P.mounted = true; W4.horse.pos.set(P.pos.x, P.pos.y, P.pos.z); };
  P.hp = 20; P.alive = true; P.control = true;
  setObj('騎馬跟著騎兵隊去營地（往北，看那面大旗）');
  const packs = [[-90, 'normal', 4], [-160, 'zhorse', 1], [-170, 'normal', 5], [-230, 'runner', 3]];
  let next = 0;
  const tk = dt => {
    // 騎兵在玩家前面帶路
    const dx = CAMP.x - P.pos.x, dz = CAMP.z - P.pos.z, d = Math.hypot(dx, dz) || 1, ahead = Math.min(18, d);
    riders.forEach((o, i) => { o.home = new THREE.Vector3(P.pos.x + dx / d * ahead + ((i % 4) - 1.5) * 5, 0, P.pos.z + dz / d * ahead + Math.floor(i / 4) * 4); o.homeYaw = null; o.leash = 30; });
    while (next < packs.length && P.pos.z < packs[next][0] + 70) {
      const [pz, kind, n] = packs[next++];
      for (let i = 0; i < n; i++) spawnZombie(CAMP.x - 20 + Math.random() * 40, pz - Math.random() * 10, kind);
    }
  };
  ticks.push(tk);
  await waitUntil(() => !P.alive || Math.hypot(P.pos.x - CAMP.x, P.pos.z - CAMP.z) < 28);
  removeTick(tk);
  if (!P.alive) { await new Promise(r => { ST.deadResolve = r; }); return 'dead'; }
  for (const z of zombies) if (!z.dead) hurtZombie(z, 999);
  ST.fightOn = false;
  return 'win';
}

// ---------- 營地 ----------
async function campTalk() {
  setObj('');
  riders.forEach((o, i) => { o.home = new THREE.Vector3(CAMP.x - 22 + (i % 6) * 8, 0, CAMP.z - 30 - Math.floor(i / 6) * 6); o.homeYaw = 0; o.leash = 120; });
  batar.home = new THREE.Vector3(P.pos.x + 3, 0, P.pos.z - 3);
  await wait(2);
  P.control = false; ST.lookAt = new THREE.Vector3(batar.pos.x, batar.pos.y + 3.2, batar.pos.z);
  await say(BT, '這裡是我們的營地。女人和小孩都在蒙古包裡。');
  await say(BT, '斥候回報了……一大群殭屍正往這裡來。比你今天看到的多十倍。');
  await say(BT, '我們沒有坦克，也沒有大砲。但我們有馬，有刀。');
  await say(BT, '就像八百年前我們的祖先一樣——我們會衝向牠們。');
  ST.lookAt = null; P.control = true;
  setObj('到營地北邊和騎兵隊列隊');
  await waitUntil(() => P.pos.z < CAMP.z - 22);
}

// ---------- 草原大會戰 ----------
async function steppeBattle() {
  clearZombies();
  const id = ++roundId;
  P.inv = ['kar98k', 'glock17', 'saber']; P.sel = 0; resetAmmo();
  P.hp = 20; P.alive = true; P.control = true;
  if (!P.mounted) { P.mounted = true; W4.horse.pos.copy(P.pos); }
  riders.forEach(o => setRiderMode(o, 'saber'));
  riders.forEach((o, i) => { o.pos.set(CAMP.x - 26 + (i % 6) * 9, 0, CAMP.z - 34 - Math.floor(i / 6) * 5); o.home = o.pos.clone(); o.homeYaw = 0; o.yaw = 0; o.leash = 260; });
  P.pos.set(CAMP.x - 4, 0, CAMP.z - 32); P.yaw = 0; P.pitch = 0;
  ST.onRetry = () => { };
  ST.deadMsg = '你倒在了草原上。';
  // 殭屍大軍出現在北邊
  const LINE = CAMP.z - 170;
  const wave = (nN, nH, nT, nR, spread) => { for (let i = 0; i < nN; i++) spawnZombie(CAMP.x + (Math.random() - 0.5) * spread, LINE - Math.random() * 20, Math.random() < nR ? 'runner' : 'normal'); for (let i = 0; i < nH; i++) spawnZombie(CAMP.x + (Math.random() - 0.5) * spread, LINE - 10, 'zhorse'); for (let i = 0; i < nT; i++) spawnZombie(CAMP.x + (Math.random() - 0.5) * 30, LINE - 25, 'tank'); };
  wave(26, 3, 1, 0.1, 110);
  ST.fightOn = false;
  setObj('等巴特爾下令');
  ST.lookAt = new THREE.Vector3(CAMP.x, 2, LINE);
  await wait(2.5);
  ST.lookAt = new THREE.Vector3(batar.pos.x, batar.pos.y + 3.2, batar.pos.z);
  await say(BT, '牠們來了！', { auto: 1.2 });
  SFX.tone(110, 100, 1.8, 'sawtooth', 0.2); setTimeout(() => SFX.tone(146, 140, 1.6, 'sawtooth', 0.18), 1000);
  await say(BT, '為了草原——衝鋒！！', { cls: 'loud', auto: 1.5 });
  ST.lookAt = null;
  ST.fightOn = true; ST.allies = riders;
  let phase = 1, spawned2 = false;
  const tk = dt => {
    if (!P.alive) return;
    const n = aliveZombies();
    setObj(phase === 1 ? `衝進殭屍大軍！　剩下 <b>${n}</b> 隻` : `第二波！用 M4 打爆牠們　剩下 <b>${n}</b> 隻`);
    if (phase === 1 && n <= 6) {
      phase = 2;
      toast('巴特爾：「第二波來了，比剛才多一倍！打開美國人的箱子——發槍！」', 6);
      P.inv = ['m4', 'kar98k', 'glock17', 'saber']; P.sel = 0; GUN.swap = 1; WEAP.m4.mag = 30; WEAP.m4.reserve = 300; SFX.play('reload');
      riders.forEach(o => setRiderMode(o, 'gun'));
      setTimeout(() => { if (roundId !== id || !P.alive) return; wave(30, 5, 2, 0.2, 130); spawned2 = true; }, 2500);
    }
  };
  ticks.push(tk);
  await waitUntil(() => !P.alive || (phase === 2 && spawned2 && aliveZombies() === 0));
  removeTick(tk);
  if (!P.alive) { await new Promise(r => { ST.deadResolve = r; }); return 'dead'; }
  return 'win';
}
