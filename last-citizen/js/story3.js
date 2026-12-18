'use strict';
// ===================== 劇情：第三章 俄羅斯東部（海參崴） =====================
const IV = '伊凡少校', SA = '狙擊手 薩沙';
let ivan, sasha, ruMen = [];

// 暴風雪：一陣一陣的，來的時候看不遠
function blizzardTick(dt) {
  if (ST.atmos !== 'blizzard') return;
  const gust = Math.sin(clock.t * 0.24) > 0.35;
  const far = gust ? 42 : ST.baseFar;
  scene.fog.far += (far - scene.fog.far) * Math.min(1, dt * 0.8);
  snow.userData.speed = gust ? 3.2 : 1.8; snow.material.size = gust ? 0.2 : 0.14;
  if (wind) wind.g.gain.value = (gust ? 0.45 : 0.22) * SFX.vol;
  ST.gust = gust;
}
// 狙擊手薩沙：每隔一段時間打掉一隻殭屍（從他的位置畫一條彈道）
function sashaShot(from) {
  let best = null, bd = 70;
  for (const z of zombies) if (!z.dead) { const d = z.pos.distanceTo(from); if (d < bd) { bd = d; best = z; } }
  if (!best) return;
  const tp = best.pos.clone(); tp.y += 1.5 * best.scale;
  addTracer(from, tp); sfxAt('light50', from, P.pos, 90);
  hurtZombie(best, 16); burst(tp, [0.45, 0.05, 0.05], 8, 3);
}

async function startChapter3() {
  SFX.init(); startWind();
  $('title').classList.remove('on');
  ST.chapter = 3; ST.phase = 'ch3'; setChapterWorld(3);
  $('fade').style.transition = 'none'; $('fade').style.opacity = 1;
  setAtmos('blizzard');
  ticks.push(blizzardTick);
  P.inv = ['m16', 'glock17', 'knife']; P.sel = 0; setArms('camo'); resetAmmo();
  P.bounds = { x0: OX3 - 22, x1: OX3 + 22, z0: -40, z1: 22 };
  P.pos.set(OX3 - 5, 0, 4); P.yaw = -0.4; P.pitch = 0; P.control = false;
  ivan = addSoldier(OX3 + 1, -8, Math.PI, 51, { style: 'ruofficer' }); ivan.faceP = true;
  sasha = addSoldier(OX3 + 3.2, -10, Math.PI, 52, { style: 'sniper', gun: 'light50' }); sasha.faceP = true;
  ruMen = [addSoldier(OX3 - 3, -24, 0, 53, { style: 'ru' }), addSoldier(OX3 + 5, -26, 0, 54, { style: 'ru' })];
  ruMen.forEach(s => (s.faceP = true));
  lockPointer();
  await wait(0.4);
  await chapterCard('第三章　俄羅斯東部', '2069 年 1 月 18 日　中午　海參崴');
  await fadeTo(0, 1.5);
  P.control = true;
  setObj('去找俄軍指揮官');
  await waitUntil(() => P.pos.distanceTo(ivan.pos) < 5);
  P.control = false; ST.lookAt = new THREE.Vector3(ivan.pos.x, 1.7, ivan.pos.z);
  await say(IV, '美國人？我以為你們不會來了。');
  await say(ME, '美軍特遣隊，萊恩・哈特，代號孤狼。');
  await say(IV, '我是伊凡・彼得羅夫少校。');
  ST.lookAt = new THREE.Vector3(sasha.pos.x, 1.7, sasha.pos.z);
  await say(IV, '這是薩沙，我們最好的狙擊手。');
  await say(SA, '……歡迎來到地獄，孤狼。');
  ST.lookAt = new THREE.Vector3(ivan.pos.x, 1.7, ivan.pos.z);
  await say(IV, '你的美國槍在這裡不好用，零下三十度會卡彈。拿這個。');
  P.inv = ['ak47', 'glock17', 'knife']; P.sel = 0; GUN.swap = 1; resetAmmo(); SFX.play('reload');
  toast('獲得：AK-47（取代 M-16）', 4);
  await say(IV, '火車站還有幾千個難民，在等最後一班開往莫斯科的火車。');
  await say(IV, '我們要護送坦克過去。上坦克，抓緊了！');
  ST.lookAt = null; P.control = true;
  setObj('爬上 T-90 坦克（從車尾上去）');
  await new Promise(res => { const it = addInteract(new THREE.Vector3(OX3, 0, -32 + 4.6), 2.6, '爬上坦克', () => { it.on = false; res(); }); });
  let r; do { r = await tankRide(); } while (r === 'dead');
  await stationDefense();
  do { r = await trainRide(); } while (r === 'dead');
  // ---- 結尾 ----
  ST.fightOn = false; setObj('');
  await fadeTo(1, 1.5);
  clearZombies();
  TR.sp = 0; W3.train.lamp.intensity = 1.2;
  ivan.h.g.visible = true; ivan.shoot = false; ivan.pos.set(TX + 0.6, TR.roofY, TR.z0 - 6); ivan.faceP = true;
  P.pos.set(TX - 0.4, TR.roofY, TR.z0 - 3); P.yaw = Math.PI; P.pitch = 0;
  await fadeTo(0, 1.2);
  P.control = false; ST.lookAt = new THREE.Vector3(ivan.pos.x, ivan.pos.y + 1.7, ivan.pos.z);
  await say(IV, '我們衝出城市了……火車會一路開到莫斯科。');
  await say(IV, '謝謝你，美國人。沒有你，這些人一個都走不了。');
  await say(IV, '南邊的蒙古已經好幾天沒有消息了……那裡需要你。');
  await say(ME, '我會去的。');
  await say(SA, '（無線電）下次見，孤狼。別死了。');
  ST.lookAt = null;
  await fadeTo(1, 1.5);
  endChapter('第三章　俄羅斯東部　完', '火車在黑夜中開往莫斯科……', '下一章：蒙古', 4);
}

// ---------- 坐在坦克上護送 ----------
async function tankRide() {
  await fadeTo(1, 0.5);
  clearZombies();
  const T = W3.tank, g = T.g;
  W3.tankCol.on = false;
  let z = -32; g.position.set(OX3, 0, z);
  sasha.ride = true; scene.remove(sasha.h.g); g.add(sasha.h.g);
  sasha.h.g.position.set(-0.9, 1.45, 2.6); sasha.h.g.rotation.set(0, Math.PI * 0.85, 0); sasha.h.legL.rotation.x = sasha.h.legR.rotation.x = -Math.PI / 2; poseRifle(sasha.h); // 坐著舉槍瞄準
  ivan.h.g.visible = false; ruMen.forEach(s => (s.h.g.visible = false));
  P.ride = () => { g.updateMatrixWorld(true); const v = new THREE.Vector3(0.7, 3.95, 1.6); g.localToWorld(v); P.pos.set(v.x, v.y - 1.62, v.z); };
  P.yaw = Math.PI * 0.75; P.pitch = -0.05; P.onVehicle = true; P.control = true; P.hp = 20; P.alive = true;
  ST.fightOn = true; ST.deadMsg = '殭屍把你從坦克上拖了下去。'; ST.onRetry = () => { };
  setObj('坐在坦克上，掩護它開到火車站');
  engineSound(true);
  await fadeTo(0, 0.6);
  const id = ++roundId;
  let spawnT = 2, cannonT = 5, sashaT = 3, sp = 0;
  for (let i = 0; i < 2; i++) spawnZombie(OX3 + (Math.random() < 0.5 ? -1 : 1) * 6, z - 30 - i * 8);
  const tk = dt => {
    if (!P.alive) return;
    sp = Math.min(4.6, sp + dt * 1.2); z -= sp * dt; g.position.set(OX3, Math.sin(clock.t * 12) * 0.02, z);
    // 生殭屍：從兩邊的公寓和前面衝出來；暴風雪時會更靠近才出現
    spawnT -= dt;
    if (spawnT <= 0 && z > ROAD_END + 30) {
      spawnT = 2.6 + Math.random() * 1.2;
      const near = ST.gust ? 14 : 28, n = 1 + (Math.random() < 0.45 ? 1 : 0);
      for (let i = 0; i < n; i++) spawnZombie(OX3 + (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 4), z - near - Math.random() * 14, Math.random() < 0.2 ? 'runner' : 'normal');
      if (Math.random() < 0.25) spawnZombie(OX3 + (Math.random() - 0.5) * 6, z + 16, 'runner');
    }
    // 坦克開砲轟前面的殭屍群
    cannonT -= dt;
    if (cannonT <= 0) {
      let tgt = null; for (const q of zombies) if (!q.dead && q.pos.z < z - 8 && q.pos.z > z - 45) { tgt = q; break; }
      if (tgt) {
        cannonT = 6 + Math.random() * 2;
        T.tur.rotation.y = Math.atan2(-(tgt.pos.x - OX3), -(tgt.pos.z - z));
        const mz = new THREE.Vector3(0, 0.4, -6); T.tur.localToWorld(mz);
        burst(mz, [1, 0.8, 0.4], 10, 6, 3); ST.shake = 0.7;
        const tp = tgt.pos.clone(); setTimeout(() => explosion(tp, 4.5, 40), 120);
      } else cannonT = 1;
    }
    sashaT -= dt;
    if (sashaT <= 0) { sashaT = 2.6 + Math.random(); const v = new THREE.Vector3(0, 1.6, 0); sasha.h.g.localToWorld(v); sashaShot(v); }
  };
  ticks.push(tk);
  await waitUntil(() => !P.alive || z < ROAD_END + 6);
  removeTick(tk); engineSound(false);
  if (!P.alive) { await new Promise(r => { ST.deadResolve = r; }); return 'dead'; }
  return 'win';
}

// ---------- 傍晚：守住火車站月台 ----------
const STATION_TIME = 100, REFUGEES = 30;
async function stationDefense() {
  await fadeTo(1, 1);
  clearZombies();
  ST.fightOn = false; P.ride = null; P.onVehicle = false;
  removeTick(blizzardTick); setAtmos('dusk3'); if (wind) wind.g.gain.value = 0.15 * SFX.vol;
  W3.tank.g.position.set(OX3 - 2, 0, ROAD_END - 8); W3.tank.tur.rotation.y = 0;
  W3.tankCol.x0 = OX3 - 3.8; W3.tankCol.x1 = OX3 - 0.2; W3.tankCol.z0 = ROAD_END - 11.8; W3.tankCol.z1 = ROAD_END - 4.2; W3.tankCol.on = true;
  W3.tank.g.remove(sasha.h.g); scene.add(sasha.h.g); sasha.ride = false; poseStand(sasha.h);
  sasha.pos.copy(W3.bridgeTop); sasha.shoot = false;
  ivan.h.g.visible = true; ivan.pos.set(OX3 + 2, 0.6, -352); ivan.faceP = true; ivan.shoot = false; ivan.snd = 'ak47';
  ruMen.forEach((s, i) => { s.h.g.visible = true; s.pos.set(OX3 - 2 + i * 5, 0.6, -346 - i * 3); s.faceP = false; s.snd = 'ak47'; });
  P.bounds = { x0: OX3 - 4.5, x1: OX3 + 5.2, z0: -446, z1: -334 };
  P.pos.set(OX3 + 1, 0.6, -345); P.yaw = 0; P.pitch = 0; P.hp = 20;
  await fadeTo(0, 1.2);
  P.control = false; ST.lookAt = new THREE.Vector3(ivan.pos.x, 2.3, ivan.pos.z);
  await say(IV, '到了。火車再過兩分鐘就要開。');
  await say(IV, '守住月台，讓所有人都上車！一個都不能少！');
  ST.lookAt = new THREE.Vector3(W3.bridgeTop.x, W3.bridgeTop.y + 1.6, W3.bridgeTop.z);
  await say(SA, '我在天橋上掩護你。殭屍會從鐵軌、天橋樓梯和車站大廳過來，小心。');
  ST.lookAt = null; P.control = true;
  let r; do { r = await stationFight(); } while (r === 'dead');
}
function makeCivilian(seed) {
  const r = mulberry32(seed), coats = [[120, 60, 50], [60, 70, 100], [90, 90, 80], [150, 120, 70], [70, 90, 70]];
  const skin = [[236, 200, 170], [214, 172, 140]][seed % 2], coat = coats[seed % coats.length];
  const h = buildHuman({ skin, hair: [80, 60, 40], face: faceTex(skin, [60, 80, 100]), shirtTex: pixTex(8, 12, () => mulC(coat, 0.9 + r() * 0.15)), pantsTex: pixTex(8, 12, () => mulC([50, 50, 56], 0.9 + r() * 0.2)) });
  box(0.56, 0.2, 0.56, new THREE.MeshLambertMaterial({ map: noiseTex([110, 84, 60], 0.25, 8) }), 0, 2.05, 0, h.g);
  if (seed % 3 === 0) box(0.4, 0.5, 0.3, solidMat(0x5a4632), 0.3, 0.9, 0.2, h.g); // 行李
  return h;
}
async function stationFight() {
  clearZombies();
  const id = ++roundId;
  ST.fightOn = true; ST.deadMsg = '月台失守了。'; ST.onRetry = () => { P.pos.set(OX3 + 1, 0.6, -345); P.yaw = 0; };
  sasha.shoot = true; sasha.range = 80; sasha.rate = 2.2; sasha.dmg = 16; sasha.snd = 'light50'; sasha.sure = true;
  ivan.shoot = true; ivan.range = 50; ruMen.forEach(s => { s.shoot = true; s.range = 50; });
  P.hp = 20; P.alive = true;
  const crate = addInteract(new THREE.Vector3(OX3 - 3, 0.6, -362), 2.2, '補充子彈', () => refillAmmo());
  if (!W3.crate) { W3.crate = box(1.2, 0.7, 0.8, M('crate'), OX3 - 3.6, 0.95, -362, scene); }
  let t = 0, boarded = 0, civT = 0, spawnT = 2, iceShown = false;
  const civs = [];
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const C1 = new THREE.Color(0x6c6478), C2 = new THREE.Color(0x0a1020);
  const tk = dt => {
    if (!P.alive) return;
    t += dt;
    const left = Math.max(0, STATION_TIME - t);
    setObj(`守住月台　火車開車倒數 <b>${fmt(left)}</b>　難民上車 <b>${boarded}</b> / ${REFUGEES}`);
    // 天慢慢變黑
    const k = Math.min(1, t / STATION_TIME);
    scene.background.copy(C1).lerp(C2, k); scene.fog.color.copy(scene.background); W.hemi.intensity = lerp(0.5, 0.3, k);
    // 難民從車站大廳走到火車
    civT -= dt;
    if (civT <= 0 && boarded + civs.length < REFUGEES && left > 6) {
      civT = (STATION_TIME - 12) / REFUGEES;
      const d = W3.doors[(Math.random() * W3.doors.length) | 0], h = makeCivilian((Math.random() * 1e5) | 0);
      h.g.position.copy(d); scene.add(h.g);
      civs.push({ h, x: d.x, z: d.z, tz: TR.z0 - 7 - ((Math.random() * 4) | 0) * 15 + (Math.random() - 0.5) * 6, ph: 0 });
    }
    for (let i = civs.length - 1; i >= 0; i--) {
      const c = civs[i]; c.ph += dt * 9;
      const dx = OX3 + 5.2 - c.x, dz = c.tz - c.z, l = Math.hypot(dx, dz);
      if (l < 0.4) { scene.remove(c.h.g); civs.splice(i, 1); boarded++; continue; }
      c.x += dx / l * 3.2 * dt; c.z += dz / l * 3.2 * dt;
      c.h.g.position.set(c.x, 0.6, c.z); c.h.g.rotation.y = Math.atan2(dx, dz);
      c.h.legL.rotation.x = Math.sin(c.ph) * 0.6; c.h.legR.rotation.x = -Math.sin(c.ph) * 0.6;
    }
    // 殭屍從三個方向來
    spawnT -= dt;
    if (spawnT <= 0 && left > 0) {
      spawnT = Math.max(1.6, 3.2 - t / 60);
      const n = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const dir = Math.random();
        const kind = t > 25 && Math.random() < 0.3 ? 'ice' : Math.random() < 0.15 ? 'runner' : 'normal';
        if (kind === 'ice' && !iceShown) { iceShown = true; toast('冰凍殭屍！先把牠身上的冰打碎！', 4); }
        if (dir < 0.4) spawnZombie(OX3 - 2 + Math.random() * 6, -330 + Math.random() * 4, kind);           // 鐵軌那頭（南邊）
        else if (dir < 0.7) spawnZombie(W3.stairFoot.x, W3.stairFoot.z - Math.random(), kind);          // 天橋樓梯
        else { const d = W3.doors[(Math.random() * W3.doors.length) | 0]; spawnZombie(d.x + 0.5, d.z + (Math.random() - 0.5) * 2, kind); } // 車站大廳
      }
    }
  };
  ticks.push(tk);
  await waitUntil(() => !P.alive || t >= STATION_TIME);
  removeTick(tk); crate.on = false;
  for (const c of civs) scene.remove(c.h.g);
  if (!P.alive) { await new Promise(r => { ST.deadResolve = r; }); return 'dead'; }
  setAtmos('night3');
  SFX.tone(520, 500, 1.2, 'square', 0.12); setTimeout(() => SFX.tone(440, 430, 1.4, 'square', 0.12), 1300);
  setObj('火車要開了！上最後一節車廂');
  ST.lookAt = new THREE.Vector3(ivan.pos.x, 2.3, ivan.pos.z);
  await say(IV, '火車要開了！孤狼，上最後一節車廂，我去車頭！', { cls: 'loud' });
  ST.lookAt = null;
  await new Promise(res => { const it = addInteract(new THREE.Vector3(OX3 + 4.8, 0.6, TR.z0 - 2), 3, '跳上火車', () => { it.on = false; res(); }); });
  return 'win';
}

// ---------- 深夜：火車車頂 ----------
async function trainRide() {
  await fadeTo(1, 0.6);
  clearZombies();
  TR.z0 = -355; TR.sp = 0; placeTrain();
  W3.trainCols.forEach(c => (c.on = false));
  W3.train.lamp.intensity = 1.3;
  sasha.shoot = false; ivan.shoot = false; ruMen.forEach(s => (s.shoot = false));
  ivan.h.g.visible = false;
  P.ride = null; P.onVehicle = true; P.floorY = TR.roofY;
  P.pos.set(TX, TR.roofY, TR.z0 - 3); P.yaw = Math.PI; P.pitch = -0.1; P.hp = 20; P.alive = true; P.control = true; P.vy = 0;
  const bnd = () => (P.bounds = { x0: TX - 1.3, x1: TX + 1.3, z0: TR.z0 - 28.5, z1: TR.z0 - 0.4 });
  bnd();
  ST.fightOn = true; ST.deadMsg = '你被殭屍從火車上拖了下去。'; ST.onRetry = () => { };
  await fadeTo(0, 0.8);
  await say(IV, '（無線電）火車開了！牠們在追火車，守住車頂！', { auto: 2.5 });
  setObj('守住火車車頂，撐到衝出城市');
  toast('自爆殭屍會衝過來爆炸，要在遠處先打掉！', 5);
  engineSound(true);
  const id = ++roundId;
  let t = 0, spawnT = 1.5;
  const RIDE = 70;
  const tk = dt => {
    if (!P.alive) return;
    t += dt;
    TR.sp = Math.min(6.5, TR.sp + dt * 0.8);
    const dz = TR.sp * dt;
    TR.z0 -= dz; placeTrain(); P.pos.z -= dz; bnd();
    for (const z of zombies) if (z.onTrain && !z.dead) z.pos.z -= dz; else if (z.onTrain && z.dead) z.pos.z -= dz;
    setObj(`守住火車車頂　離開城市還有 <b>${Math.max(0, Math.ceil(RIDE - t))}</b> 秒`);
    // 殭屍跳上車
    for (const z of zombies) if (!z.dead && !z.onTrain && Math.abs(z.pos.x - TX) < 2.8 && z.pos.z < TR.z0 + 1 && z.pos.z > TR.z0 - 29) {
      z.onTrain = true; z.pos.x = TX + Math.sign(z.pos.x - TX) * 1.1; z.pos.y = TR.roofY; SFX.noise(0.15, 0.2, 900);
    }
    spawnT -= dt;
    if (spawnT <= 0 && t < RIDE - 6) {
      spawnT = 4 + Math.random() * 1.5;
      const n = 1 + (Math.random() < 0.2 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const kind = Math.random() < 0.25 ? 'bomber' : Math.random() < 0.2 ? 'ice' : Math.random() < 0.4 ? 'runner' : 'normal';
        const s = Math.random() < 0.5 ? -1 : 1;
        spawnZombie(TX + s * (9 + Math.random() * 10), TR.z0 - 30 - Math.random() * 40, kind);
      }
      if (Math.random() < 0.08) { const zz = spawnZombie(TX + 1, TR.z0 - 1, 'normal'); zz.onTrain = true; } // 從車尾爬上來
    }
    // 跟不上的殭屍就不管了
    for (const z of zombies) if (!z.dead && !z.onTrain && z.pos.z > TR.z0 + 25) { z.dead = true; z.deadT = 5; z.h.g.visible = false; }
  };
  ticks.push(tk);
  await waitUntil(() => !P.alive || t >= RIDE);
  removeTick(tk);
  if (!P.alive) { engineSound(false); P.floorY = null; await new Promise(r => { ST.deadResolve = r; }); return 'dead'; }
  // 最後衝出去
  let k = 0; const fast = dt => { k += dt; TR.sp = Math.min(18, TR.sp + dt * 4); const dz = TR.sp * dt; TR.z0 -= dz; placeTrain(); P.pos.z -= dz; bnd(); for (const z of zombies) if (z.onTrain) z.pos.z -= dz; };
  ticks.push(fast);
  for (const z of zombies) if (z.onTrain && !z.dead) hurtZombie(z, 999);
  await wait(2);
  removeTick(fast); engineSound(false);
  ST.fightOn = false;
  return 'win';
}
