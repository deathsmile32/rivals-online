'use strict';
// ===================== 劇情：第二章 美國本土 =====================
const RN = '雷諾茲上尉', ME = '萊恩';
let rey, apcT = null;

function chapterCard(a, b) {
  const d = document.createElement('div'); d.className = 'chcard';
  d.innerHTML = `<div>${a}</div><small>${b}</small>`; document.body.appendChild(d);
  setTimeout(() => d.classList.add('on'), 50);
  return wait(3.2).then(() => { d.classList.remove('on'); return wait(0.8); }).then(() => d.remove());
}

// ---------- 回憶畫面（模糊、閃爍） ----------
function drawMemory(i, t) {
  const cv = $('flash'), c = cv.getContext('2d'), w = cv.width = 320, h = cv.height = 180;
  const g = (a, b) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); c.fillStyle = gr; c.fillRect(0, 0, w, h); };
  const sil = (x, y, s, col) => { c.fillStyle = col; c.fillRect(x - 5 * s, y - 34 * s, 10 * s, 10 * s); c.fillRect(x - 6 * s, y - 24 * s, 12 * s, 16 * s); c.fillRect(x - 6 * s, y - 8 * s, 5 * s, 14 * s); c.fillRect(x + 1 * s, y - 8 * s, 5 * s, 14 * s); };
  if (i === 0) { // 夜裡的直升機
    g('#05070e', '#141c2c');
    c.fillStyle = '#000'; c.fillRect(110, 60, 90, 30); c.fillRect(195, 68, 70, 8); c.fillRect(260, 58, 6, 22); c.fillRect(60, 52, 200, 3); c.fillRect(140, 90, 4, 10); c.fillRect(170, 90, 4, 10);
    c.fillStyle = 'rgba(255,240,200,.18)'; c.beginPath(); c.moveTo(140, 90); c.lineTo(90, 180); c.lineTo(210, 180); c.fill();
  } else if (i === 1) { // 槍火和爆炸
    g('#0c0604', '#2a1208');
    const r = c.createRadialGradient(200, 110, 5, 200, 110, 90); r.addColorStop(0, '#fff6c0'); r.addColorStop(0.3, '#ff9a30'); r.addColorStop(1, 'rgba(120,30,0,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 6; k++) { c.fillStyle = '#ffd060'; c.fillRect(30 + k * 40 + Math.sin(t * 40 + k) * 5, 120 + (k % 2) * 20, 6, 3); }
    sil(80, 160, 1.6, '#000');
  } else if (i === 2) { // 倒在地上，雷諾茲大喊
    g('#3a3a40', '#18181c');
    sil(160, 190, 3.2, '#0a0a0a'); c.fillStyle = '#0a0a0a'; c.fillRect(126, 66, 68, 12);
    c.fillStyle = 'rgba(140,0,0,.45)'; c.fillRect(0, 0, w, h);
  } else if (i === 3) { // 醫院天花板
    g('#d8dde0', '#aab2b8');
    for (let k = 0; k < 4; k++) { const s = 1 - k * 0.22; c.fillStyle = '#fff'; c.fillRect(160 - 50 * s, 20 + k * 34, 100 * s, 12 * s); }
  } else { // 醫生（看不清楚）
    g('#e8ecee', '#c8d0d4');
    c.fillStyle = '#f8f8f8'; c.fillRect(120, 70, 80, 110); c.fillStyle = '#d0b8a0'; c.fillRect(138, 30, 44, 42);
    c.fillStyle = '#556'; c.fillRect(144, 46, 12, 5); c.fillRect(164, 46, 12, 5); c.fillRect(156, 47, 8, 2);
    c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, 0, w, h);
  }
  // 雜訊和掃描線
  const id = c.getImageData(0, 0, w, h), d = id.data;
  for (let p = 0; p < d.length; p += 4) { const n = (Math.random() - 0.5) * 70; d[p] += n; d[p + 1] += n; d[p + 2] += n; }
  c.putImageData(id, 0, 0);
  c.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
}
async function flashback() {
  const cv = $('flash');
  SFX.tone(3200, 3000, 2.8, 'sine', 0.05);
  const beat = setInterval(() => { SFX.tone(60, 40, 0.14, 'sine', 0.5); setTimeout(() => SFX.tone(55, 38, 0.12, 'sine', 0.4), 180); }, 800);
  for (let i = 0; i < 5; i++) {
    cv.style.transition = 'opacity .08s'; cv.style.opacity = 1;
    const t0 = clock.t; const tk = () => drawMemory(i, clock.t); ticks.push(tk);
    if (i === 1) { SFX.play('boom', 0.5); ST.shake = 0.6; }
    await wait(0.65);
    removeTick(tk); void t0;
    cv.style.opacity = 0; await wait(0.18);
  }
  clearInterval(beat);
  cv.style.opacity = 0;
}

// ---------- 裝甲車 ----------
function apcSeat(local) { return () => { W2.apc.g.updateMatrixWorld(true); const v = local.clone(); W2.apc.g.localToWorld(v); P.pos.set(v.x, v.y - 1.62, v.z); }; }
function placeAPC(z, x) {
  const g = W2.apc.g, y = groundAt(x, z), y2 = groundAt(x, z - 3);
  g.position.set(x, y, z); g.rotation.x = Math.atan2(y2 - y, 3);
  W2.apcCol.x0 = x - 1.6; W2.apcCol.x1 = x + 1.6; W2.apcCol.z0 = z - 3.8; W2.apcCol.z1 = z + 3.8;
}

// ===================== 開始第二章 =====================
async function startChapter2() {
  SFX.init(); startWind(); if (wind) wind.g.gain.value = 0.1 * SFX.vol;
  $('title').classList.remove('on');
  ST.chapter = 2; ST.phase = 'ch2'; setChapterWorld(2);
  $('fade').style.transition = 'none'; $('fade').style.opacity = 1;
  setAtmos('dusk');
  P.inv = []; P.sel = 0; setArms('plain'); resetAmmo();
  P.bounds = { x0: OX - 36, x1: OX + 36, z0: -60, z1: 28 };
  P.pos.set(OX - 18, 0, -4); P.yaw = -1.1; P.pitch = 0; P.control = false;
  rey = addSoldier(OX - 7, -13, 0, 11, { style: 'officer' }); rey.faceP = true;
  const g1 = addSoldier(OX - 3, -16, 0, 12, { style: 'us' }); g1.faceP = true;
  const g2 = addSoldier(OX + 4, -26, 0, 13, { style: 'us' }); g2.faceP = true;
  const ticker = dt => updateWorld2(dt, clock.t); ticks.push(ticker);
  lockPointer();
  await wait(0.5);
  await chapterCard('第二章　美國本土', '2069 年 1 月 15 日　紐約・甘迺迪機場');
  await fadeTo(0, 1.5);
  P.control = true;
  setObj('走向跑道上等你的美軍');
  await waitUntil(() => P.pos.distanceTo(rey.pos) < 4.5);
  P.control = false; ST.lookAt = new THREE.Vector3(rey.pos.x, 1.7, rey.pos.z);
  await say(RN, '孤狼……真的是你。');
  await say(RN, '歡迎回家，萊恩・哈特。');
  await say('你', '……你認識我？');
  await say(RN, '認識？我是你的長官，雷諾茲。……看來你什麼都不記得了。');
  await say(RN, '上車再說。天快黑了，這裡不安全。');
  ST.lookAt = null; P.control = true;
  setObj('上裝甲車（從車尾上去）');
  await new Promise(res => { const it = addInteract(new THREE.Vector3(OX, 0, -32 + 4.6), 2.4, '上車', () => { it.on = false; res(); }); });
  await apcRide();
  let r; do { r = await bridgeFight(); } while (r === 'dead');
  await baseVisit();
  do { r = await wallBattle(); } while (r === 'dead');
  // ---- 天亮 ----
  ST.fightOn = false; ST.wall = null; setObj('');
  await fadeTo(1, 1.5);
  clearZombies(); setAtmos('dawn');
  stopAlarm();
  rey.pos.set(P.pos.x + 2, 7, P.pos.z); rey.shoot = false; rey.faceP = true;
  await fadeTo(0, 1.5);
  P.control = false; ST.lookAt = new THREE.Vector3(rey.pos.x, 8.7, rey.pos.z);
  await say(RN, '……撐住了。好樣的，孤狼。');
  await say(RN, '跟 10 年前一樣，你還是我見過最強的士兵。');
  await say(RN, '天亮了。俄羅斯那邊在等我們——準備出發吧。');
  await say(ME, '是，長官。');
  ST.lookAt = null;
  await fadeTo(1, 1.5);
  endChapter('第二章　美國本土　完', '特遣隊準備出發……', '下一章：俄羅斯東部', 3);
}

// ---------- 坐裝甲車：皇后區 ----------
async function apcRide() {
  await fadeTo(1, 0.6);
  W2.apcCol.on = false;
  const g = W2.apc.g;
  rey.ride = true; scene.remove(rey.h.g); g.add(rey.h.g);
  rey.h.g.position.set(-0.85, 1.13, 0.6); rey.h.g.rotation.set(0, Math.PI / 2, 0);
  poseSit(rey.h);
  P.ride = apcSeat(new THREE.Vector3(0.85, 2.4, 0.6));
  P.yaw = Math.PI / 2; P.pitch = -0.05; P.control = false; P.bounds = null;
  W2.apc.lamp.intensity = 1.1;
  document.body.classList.add('ride'); setObj('');
  // 街上的殭屍（從窗戶看得到）
  for (let i = 0; i < 18; i++) { const z = -70 - Math.random() * 320, s = Math.random() < 0.5 ? -1 : 1; spawnZombie(OX + s * (6 + Math.random() * 3), z); }
  engineSound(true);
  await fadeTo(0, 0.8);
  let z = -32, sp = 0;
  apcT = dt => {
    sp = Math.min(11, sp + dt * 2.5); z -= sp * dt;
    placeAPC(z, OX);
    for (const w of W2.apc.wheels) w.rotation.x -= sp * dt / 0.62;
    // 經過的殭屍會轉頭追一下
    for (const zz of zombies) if (!zz.dead && Math.abs(zz.pos.z - z) < 12) { const dx = OX - zz.pos.x, dz = z - zz.pos.z, l = Math.hypot(dx, dz) || 1; zz.pos.x += dx / l * dt * 2; zz.pos.z += dz / l * dt * 2; zz.h.g.rotation.y = Math.atan2(dx, dz); zz.phase += dt * 6; zz.h.legL.rotation.x = Math.sin(zz.phase) * 0.6; zz.h.legR.rotation.x = -Math.sin(zz.phase) * 0.6; }
    if (z < -436) { sp = 0; }
  };
  ticks.push(apcT);
  await wait(2.5);
  await say(RN, '10 年前，你是我們特種部隊最好的士兵。代號——孤狼。');
  await say(RN, '那天晚上，我們的直升機在敵區被打下來。你為了把我拖出來……');
  await flashback();
  await say(RN, '……孤狼？你還好嗎？');
  await say(ME, '我……看到一些畫面。直升機……爆炸……還有你在對我大喊。');
  await say(RN, '你傷得很重，在醫院躺了好幾年。後來殭屍打過來，醫院也撐不住了。');
  await say(RN, '我們只能把你和其他還活著的人，用彈射艙送出美國。');
  await say(RN, '說真的……我沒想到你還能活著回來。');
  // 對話講完就跳到大橋，不用一直等車開
  if (z > -400) { await wait(1); await fadeTo(1, 0.6); z = -400; sp = 11; await fadeTo(0, 0.6); }
  await waitUntil(() => z < -436);
  // ---- 橋上撞到東西 ----
  SFX.play('boom', 0.7); ST.shake = 1.2; SFX.noise(0.6, 0.5, 900);
  engineSound(false);
  await wait(0.6);
  await say(RN, '怎麼了？！');
  await say('駕駛（無線電）', '長官！橋上全是車和殭屍，過不去！');
  await say(RN, '孤狼，上去用機槍！我們推開一條路！', { cls: 'loud' });
  removeTick(apcT);
  for (const zz of zombies) scene.remove(zz.h.g); zombies.length = 0; refreshHitList();
}

// ---------- 布魯克林大橋：車頂機槍 ----------
const CAR0 = [];
async function bridgeFight() {
  const g = W2.apc.g;
  if (!CAR0.length) W2.cars.forEach(c => CAR0.push({ x: c.x, ry: c.g.rotation.y }));
  W2.cars.forEach((c, i) => { c.x = CAR0[i].x; c.pushed = 0; c.g.position.x = c.x; c.g.rotation.y = CAR0[i].ry; c.col.x0 = c.x - 1.1; c.col.x1 = c.x + 1.1; });
  let z = -436; placeAPC(z, OX);
  W2.apc.mg.visible = false; W2.apc.lamp.intensity = 0;
  P.inv = ['turret']; P.sel = 0; GUN.swap = 1;
  P.ride = apcSeat(new THREE.Vector3(0, 4.15, 0.4)); P.onVehicle = true;
  P.yaw = 0; P.pitch = -0.08; P.hp = 20; P.alive = true; P.control = true;
  W2.apcCol.on = true;
  document.body.classList.remove('ride');
  ST.fightOn = true; ST.deadMsg = '殭屍爬上了裝甲車。';
  ST.onRetry = () => { };
  setObj('用機槍掩護裝甲車衝過布魯克林大橋');
  engineSound(true);
  const id = ++roundId;
  let spawnT = 1, tankDone = false, sp = 0, crashCd = 0;
  for (let i = 0; i < 3; i++) spawnZombie(OX + (Math.random() - 0.5) * 12, z - 15 - Math.random() * 20);
  const tk = dt => {
    if (!P.alive) return;
    // 有坦克殭屍擋在前面就停下來
    const block = zombies.some(q => !q.dead && q.kind === 'tank' && q.pos.z < z && z - q.pos.z < 9 && Math.abs(q.pos.x - OX) < 4);
    sp = block ? Math.max(0, sp - dt * 6) : Math.min(3.6, sp + dt * 1.5);
    z -= sp * dt; placeAPC(z, OX);
    for (const w of W2.apc.wheels) w.rotation.x -= sp * dt / 0.62;
    // 推開擋路的車
    crashCd -= dt;
    for (const c of W2.cars) {
      const dx = c.x - OX, dz = z - c.g.position.z;
      if (dz > -1 && dz < 5.2 && Math.abs(dx) < 3.4) {
        const s = dx >= 0 ? 1 : -1; c.x += s * dt * 7; c.g.position.x = c.x; c.g.rotation.y += s * dt * 2; c.col.x0 = c.x - 1.1; c.col.x1 = c.x + 1.1;
        if (crashCd <= 0) { crashCd = 0.8; SFX.noise(0.4, 0.45, 1100); ST.shake = 0.5; }
      }
    }
    // 生殭屍
    spawnT -= dt;
    if (spawnT <= 0 && z > -615) {
      spawnT = 3.6 + Math.random() * 1.2;
      const n = 1 + (Math.random() < 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) spawnZombie(OX + (Math.random() - 0.5) * 13, z - 28 - Math.random() * 22, Math.random() < 0.2 ? 'runner' : 'normal');
      if (Math.random() < 0.2) spawnZombie(OX + (Math.random() - 0.5) * 10, z + 18, 'runner');
    }
    if (!tankDone && z < -525) { tankDone = true; spawnZombie(OX + 0.5, z - 24, 'tank'); toast('坦克殭屍擋在路中間！集中火力！', 4); SFX.play('dragon', 0.6); }
  };
  ticks.push(tk);
  await waitUntil(() => !P.alive || z < -646);
  removeTick(tk); engineSound(false);
  if (!P.alive) {
    await new Promise(r => { ST.deadResolve = r; });
    clearZombies();
    return 'dead';
  }
  ST.fightOn = false;
  return 'win';
}

// ---------- 曼哈頓基地 ----------
async function baseVisit() {
  await fadeTo(1, 1);
  clearZombies();
  P.ride = null; P.onVehicle = false; P.inv = []; W2.apc.mg.visible = true;
  placeAPC(-686, OX + 9); W2.apc.g.rotation.set(0, 0.4, 0);
  W2.apcCol.x0 = OX + 7.4; W2.apcCol.x1 = OX + 10.6; W2.apcCol.z0 = -689.8; W2.apcCol.z1 = -682.2;
  W2.apc.g.remove(rey.h.g); scene.add(rey.h.g); rey.ride = false;
  poseStand(rey.h);
  rey.pos.set(OX + 3, 0, -684); rey.faceP = true;
  P.pos.set(OX + 5, 0, -680); P.yaw = 0.3; P.pitch = 0;
  P.bounds = { x0: OX - 68, x1: OX + 68, z0: -790, z1: WALL_Z - 4.3 };
  // 基地裡的士兵
  const extra = [[OX - 6, -678, 0], [OX + 14, -700, 2], [OX - 30, -705, 1], [OX + 6, -742, 3]];
  extra.forEach(([x, z, k]) => { const s = addSoldier(x, z, k, 20 + k, { style: 'us' }); s.faceP = k % 2 === 0; });
  const gen = addSoldier(OX + 3.2, -749.5, 0, 30, { style: 'general' }); poseRest(gen.h); gen.faceP = true;
  setAtmos('dusk');
  await fadeTo(0, 1.2);
  P.control = false; ST.lookAt = new THREE.Vector3(rey.pos.x, 1.7, rey.pos.z);
  await say(RN, '到了。這裡是曼哈頓——美國最後的據點。');
  await say(RN, '先去軍械庫拿裝備，然後去作戰簡報區，將軍在等你。');
  ST.lookAt = null; P.control = true;
  // 彩蛋：醫務帳篷裡的病歷
  const egg = addInteract(W2.records, 2, '看病歷', async () => {
    egg.on = false;
    await showDoc(`<h3>紐約陸軍醫院　病歷</h3>
      姓名：萊恩・哈特（Ryan Hart）<br>軍階：上士　單位：美國陸軍特種部隊<br>代號：孤狼<br>
      入院：2059 / 03 / 02　直升機墜毀，重傷昏迷<br>
      主治醫師：<mark>Dr. Daneis</mark><br>
      備註：2062 / 12 / 31　病毒爆發，醫院撤離。<br>病患已列入「彈射計畫」，送往歐洲。<br>
      <span class="st">機密</span>`);
    toast('🥚 你找到彩蛋了：寫信給你的 Dr. Daneis，就是當年的主治醫師', 6);
  });
  setObj('去軍械庫拿裝備');
  await new Promise(res => { const it = addInteract(W2.armory, 2.4, '拿裝備', () => { it.on = false; res(); }); });
  P.inv = ['m16', 'glock17', 'knife']; P.sel = 0; resetAmmo(); GUN.swap = 1; setArms('camo');
  SFX.play('reload');
  await say('軍需官', 'M-16 步槍、Glock 17 手槍、M9 刺刀，還有你的防彈背心和頭盔。');
  await say('軍需官', '歡迎歸隊，孤狼。');
  toast(IS_TOUCH ? '「換武器」切換武器，「連/單」切換射擊模式；拿刀時「射擊」揮砍、「刺」用力刺' : '1、2、3 換武器（滾輪也可以），B 切換連發／單發；刀：左鍵揮砍、右鍵用力刺', 8);
  setObj('去作戰簡報區見將軍');
  await new Promise(res => { const it = addInteract(W2.brief, 3, '聽簡報', () => { it.on = false; res(); }); });
  P.control = false; ST.lookAt = new THREE.Vector3(OX, 2.6, -752.6);
  await say('哈里斯將軍', '萊恩・哈特。雷諾茲跟我說過你的事。');
  await say('哈里斯將軍', '看看這張地圖。北美已經淪陷，我們只剩下紐約。');
  await say('哈里斯將軍', '俄羅斯東部、亞洲、歐洲的軍隊都在跟殭屍打，他們都在求救。');
  ST.lookAt = new THREE.Vector3(gen.pos.x, 1.7, gen.pos.z);
  await say('哈里斯將軍', '我們要組一支特遣隊，去支援各國的軍隊。孤狼，我要你加入。');
  await say(ME, '……我加入。');
  await say('哈里斯將軍', '很好。今晚先休息，明天一早出發去俄羅斯。');
  ST.lookAt = null;
  // ---- 晚上 ----
  egg.on = false;
  await fadeTo(1, 1.5);
  setAtmos('night');
  await wait(0.8);
  startAlarm();
  P.pos.set(OX - 8, 0, -682); P.yaw = 0; P.pitch = 0; P.hp = 20;
  rey.pos.set(OX - 6, 0, -679.5);
  await fadeTo(0, 1);
  P.control = false; ST.lookAt = new THREE.Vector3(rey.pos.x, 1.7, rey.pos.z);
  await say(RN, '孤狼，醒醒！殭屍攻城了！', { cls: 'loud' });
  await say(RN, '數量比以前都多……所有人上城牆！');
  ST.lookAt = null; P.control = true;
  setObj('從樓梯上城牆');
  await new Promise(res => { const it = addInteract(W2.stairs, 3, '上城牆', () => { it.on = false; res(); }); });
}

// ---------- 晚上：守城牆 ----------
let alarmT = null;
function startAlarm() { stopAlarm(); SFX.play('alarm'); alarmT = setInterval(() => SFX.play('alarm'), 2400); }
function stopAlarm() { if (alarmT) clearInterval(alarmT); alarmT = null; }
const WAVES2 = [ // [秒數, 普通, 爬牆, 坦克, 跑者]
  [0, 6, 0, 0, 0], [10, 6, 2, 0, 0], [22, 7, 0, 1, 2], [36, 6, 3, 0, 2], [50, 8, 3, 2, 0], [64, 6, 2, 0, 4],
];
let wallSoldiers = [];
async function wallBattle() {
  await fadeTo(1, 0.5);
  clearZombies();
  const WY = 7, WZ = WALL_Z - 1.5;
  P.bounds = { x0: OX - 70, x1: OX + 70, z0: WALL_Z - 3.6, z1: WALL_Z + 0.25 };
  P.pos.set(OX - 12, WY, WALL_Z - 0.3); P.yaw = Math.PI; P.pitch = -0.15; P.hp = 20; P.alive = true; P.vy = 0;
  resetAmmo(); WEAP.m16.reserve = 210; P.sel = 0;
  ST.wall = { face: W2.BZ + 0.4, hop: W2.BZ - 0.85, wallFace: WALL_Z + 1.3, top: WY, walk: WZ, x0: OX - 70, x1: OX + 70, hp: 500, max: 500 };
  if (!wallSoldiers.length) {
    for (const x of [-40, -20, -4, 8, 20, 40]) { const s = addSoldier(OX + x, WZ - 0.6, 0, 40 + x, { style: 'us', shoot: true, y: WY }); s.range = 70; s.rate = 1.3; wallSoldiers.push(s); }
    rey.pos.set(OX - 8, WY, WZ - 0.6); rey.shoot = true; rey.range = 70; rey.faceP = false; rey.yaw = 0;
    const crate = new THREE.Vector3(OX - 15, WY, WZ);
    box(1.2, 0.7, 0.8, M('crate'), crate.x, WY + 0.35, WZ - 0.6, scene);
    W2.wallAmmo = addInteract(crate, 2.2, '補充子彈', () => refillAmmo());
  }
  ST.fightOn = true; ST.deadMsg = '城牆上的殭屍把你拖了下去。';
  ST.onRetry = () => { };
  const id = ++roundId;
  let spawned = 0, total = 0;
  for (const w of WAVES2) total += w[1] + w[2] + w[3] + w[4];
  const label = () => setObj(`守住城牆，撐到天亮　剩下 <b>${total - spawned + aliveZombies()}</b> 隻殭屍`);
  const spot = () => { const r = Math.random(); if (r < 0.5) return [OX + (Math.random() - 0.5) * 14, BR1 + 6 + Math.random() * 10]; const s = Math.random() < 0.5 ? -1 : 1; return [OX + s * (20 + Math.random() * 45), W2.BZ + 3 + Math.random() * 5]; };
  let mortarT = 6;
  const tk = dt => {
    label();
    if (!P.alive) return;
    if (ST.wall.hp <= 0) { ST.wall.hp = 0; playerDie('防線被攻破了……', '殭屍衝破路障，湧進了曼哈頓。'); return; }
    // 迫擊砲支援
    mortarT -= dt;
    if (mortarT <= 0) {
      mortarT = 6 + Math.random() * 3;
      const out = zombies.filter(q => !q.dead && !q.over && !q.climbing && q.pos.z > W2.BZ + 0.5);
      if (out.length) { const t = out[(Math.random() * out.length) | 0].pos.clone(); SFX.tone(1400, 300, 0.9, 'sine', 0.08); setTimeout(() => explosion(t, 3.6, 25), 900); }
    }
  };
  ticks.push(tk);
  await fadeTo(0, 0.6);
  toast('殭屍會敲外面的路障，防線被敲壞就輸了；爬牆殭屍會跳過路障爬上城牆！', 6);
  (async () => {
    let tPrev = 0;
    for (const [t, n, c, tk2, run] of WAVES2) {
      await wait(t - tPrev); tPrev = t;
      if (roundId !== id || !P.alive) return;
      for (let i = 0; i < n; i++) { const [x, z] = spot(); spawnZombie(x, z, 'normal'); spawned++; }
      for (let i = 0; i < c; i++) { const [x, z] = spot(); spawnZombie(x, z, 'climber'); spawned++; }
      for (let i = 0; i < run; i++) { const [x, z] = spot(); spawnZombie(x, z, 'runner'); spawned++; }
      for (let i = 0; i < tk2; i++) { spawnZombie(OX + (Math.random() - 0.5) * 6, BR1 + 12, 'tank'); spawned++; }
      if (c) toast('爬牆殭屍來了！', 2.5);
      if (tk2) { toast('坦克殭屍！牠敲牆很痛！', 3); SFX.play('dragon', 0.5); }
    }
  })();
  await waitUntil(() => !P.alive || (spawned >= total && aliveZombies() === 0));
  removeTick(tk);
  if (P.alive) return 'win';
  await new Promise(r => { ST.deadResolve = r; });
  return 'dead';
}
