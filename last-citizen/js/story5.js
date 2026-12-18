'use strict';
// ===================== 劇情：第五章 中國・天安門 =====================
const SG = '中國士官', ANV = '鐵砧', VIP = '毒蛇', RAV = '渡鴉', RAD = '電波', ALL = '全體士兵';
// 灰狼小隊（12 人，孤狼是其中一個）
const SQUAD = [
  ['鐵砧', '馬庫斯・里德'], ['毒蛇', '迪亞哥・羅培茲'], ['渡鴉', '艾蜜莉・陳'], ['火花', '泰勒・布魯克斯'], ['醫生', '歐文・克拉克'],
  ['電波', '傑森・金'], ['重錘', '安德烈・瓦格納'], ['幸運', '山姆・奧康納'], ['鬼影', '魯本・桑托斯'], ['鋼盔', '康納・赫斯特'], ['夜鶯', '黛娜・懷特'],
];
let squad = [], cnTroops = [], sergeant = null;

async function startChapter5() {
  SFX.init(); startWind(); if (wind) wind.g.gain.value = 0.08 * SFX.vol;
  $('title').classList.remove('on');
  ST.chapter = 5; ST.phase = 'ch5'; setChapterWorld(5);
  $('fade').style.transition = 'none'; $('fade').style.opacity = 1;
  setAtmos('beijing');
  ticks.push(dt => updateWorld5(dt, clock.t));
  P.inv = ['m4', 'kar98k', 'glock17', 'saber']; P.sel = 0; setArms('camo'); resetAmmo();
  P.bounds = { x0: OX5 - 100, x1: OX5 + 100, z0: TAM_Z - 140, z1: TAM_Z + 128 };
  P.pos.set(OX5 + 22, 0, TAM_Z - 100); P.yaw = Math.PI; P.pitch = 0; P.control = false;
  // 運兵車停在廣場南邊
  W5.apc.g.position.set(OX5 + 26, 0, TAM_Z - 108); W5.apc.g.rotation.y = Math.PI; W5.apc.lamp.intensity = 0;
  // 灰狼小隊
  squad = SQUAD.map(([code], i) => { const s = addSoldier(OX5 + 16 + (i % 4) * 2.2, TAM_Z - 96 - Math.floor(i / 4) * 2.2, Math.PI, 80 + i, { style: 'us' }); s.code = code; return s; });
  // 中國士兵的方陣（面向北邊的講台）
  cnTroops = [];
  const blocks = LOW ? [-18, 18] : [-36, -12, 12, 36], rows = LOW ? 3 : 4, colsN = 3;
  for (const bx of blocks) for (let r = 0; r < rows; r++) for (let c = 0; c < colsN; c++) {
    const s = addSoldier(OX5 + bx + (c - 1) * 2.4, TAM_Z + 58 - r * 2.6, 0, 100 + cnTroops.length, { style: 'cn' });
    s.yaw = 0; cnTroops.push(s);
  }
  sergeant = addSoldier(W5.stage.x, W5.stage.z, Math.PI, 99, { style: 'cnofficer', y: 1.4 }); sergeant.yaw = Math.PI;
  lockPointer();
  await wait(0.4);
  await chapterCard('第五章　中國', '2069 年 1 月 23 日　北京・天安門廣場');
  await fadeTo(0, 1.5);
  ST.lookAt = new THREE.Vector3(squad[0].pos.x, 1.7, squad[0].pos.z);
  await say(ANV, '灰狼小隊，下車！孤狼，跟緊我。');
  ST.lookAt = new THREE.Vector3(OX5, 15, TAM_Z + 150);
  await say(VIP, '哇……這就是天安門？比照片上大多了。');
  await say(RAV, '安靜。他們要開始了。');
  ST.lookAt = null; P.control = true;
  squad.forEach((s, i) => { s.faceP = false; s.yaw = 0; });
  setObj('走到廣場北邊，站到方陣後面');
  await waitUntil(() => P.pos.z > TAM_Z + 30);
  setObj('');
  // 小隊跟到旁邊
  squad.forEach((s, i) => { s.pos.set(OX5 + 52 + (i % 4) * 2.2, 0, TAM_Z + 40 - Math.floor(i / 4) * 2.4); s.yaw = -0.4; });
  // ---- 士官演講 ----
  P.control = false; ST.lookAt = new THREE.Vector3(sergeant.pos.x, sergeant.pos.y + 1.9, sergeant.pos.z);
  await say(SG, '各位大陸同胞，你們是中國各省的精英部隊。');
  await say(SG, '天安門，象徵著中國的不屈，中華民族的精神。');
  await say(SG, '如今全中國都被殭屍入侵，而北京，正是重災區。');
  await say(SG, '現在整個北京都被殭屍吞噬，就剩下天安門這一帶。');
  await say(SG, '看著你們肩上的臂章——你們是全中國的榮耀！');
  for (const [a, b] of [['努力不懈！', '努力不懈！！'], ['永不放棄！', '永不放棄！！'], ['戰至死！', '戰至死！！！']]) {
    await say(SG, a, { cls: 'loud' });
    cnTroops.forEach(s => (s.salute = 0.6)); ST.shake = 0.3;
    await say(ALL, b, { cls: 'loud' });
  }
  // ---- 士官注意到你 ----
  sergeant.yaw = Math.atan2(P.pos.x - sergeant.pos.x, P.pos.z - sergeant.pos.z);
  await wait(0.8);
  await say(SG, '（士官注意到了你）', { cls: 'narr' });
  await say(SG, '嘿，你也看到了……現在是一片狼藉……');
  await say(ME, '所以我們來幫你們了。');
  await say(SG, '……好。各就各位！殭屍隨時會從長安街和前門湧過來！');
  ST.lookAt = new THREE.Vector3(squad[0].pos.x, 1.7, squad[0].pos.z);
  await say(ANV, '灰狼小隊，散開！守住廣場，一隻都不准放過去！');
  ST.lookAt = null;
  let r; do { r = await tiananmenFight(); } while (r === 'dead');
  // ---- 結尾 ----
  ST.fightOn = false; setObj('');
  await fadeTo(1, 1.5);
  clearZombies(); setAtmos('sunset4');
  sergeant.pos.set(P.pos.x + 2.5, 0, P.pos.z + 1.5); sergeant.faceP = true;
  squad[0].pos.set(P.pos.x - 2.5, 0, P.pos.z + 1); squad[0].faceP = true; squad[0].shoot = false;
  squad[2].pos.set(P.pos.x - 1, 0, P.pos.z + 2.8); squad[2].faceP = true; squad[2].shoot = false;
  squad[5].pos.set(P.pos.x + 0.5, 0, P.pos.z - 2.8); squad[5].faceP = true; squad[5].shoot = false;
  await fadeTo(0, 1.5);
  P.control = false; ST.lookAt = new THREE.Vector3(sergeant.pos.x, 1.7, sergeant.pos.z);
  await say(SG, '……我們守住了。天安門還在。');
  await say(SG, '謝謝你們，美國朋友。');
  ST.lookAt = new THREE.Vector3(squad[2].pos.x, 1.7, squad[2].pos.z);
  await say(RAV, '不客氣，這是我們應該做的。');
  ST.lookAt = new THREE.Vector3(squad[5].pos.x, 1.7, squad[5].pos.z);
  await say(RAD, '孤狼，南韓傳來求救訊號。南北韓的軍隊……聯手了。他們需要我們。');
  ST.lookAt = new THREE.Vector3(squad[0].pos.x, 1.7, squad[0].pos.z);
  await say(ANV, '灰狼小隊，準備出發。下一站——首爾。');
  await say(ME, '走吧。');
  ST.lookAt = null;
  await fadeTo(1, 1.5);
  endChapter('第五章　中國　完', '天安門守住了……', '下一章：南韓（製作中）', 6);
}

// ---------- 守住天安門 ----------
const SPAWNS5 = () => [
  [OX5 - 160, TAM_Z + 125, 12], [OX5 + 160, TAM_Z + 125, 12],    // 長安街東西兩邊
  [OX5, TAM_Z - 165, 40],                                         // 南邊的前門
  [OX5 - 95, TAM_Z - 120, 10], [OX5 + 95, TAM_Z - 120, 10],       // 東南、西南角
];
const WAVES5 = [ // 普通, 跑者, 坦克, 自爆
  [20, 4, 0, 0], [26, 6, 1, 3], [30, 8, 2, 4],
];
async function tiananmenFight() {
  clearZombies();
  const id = ++roundId;
  P.inv = ['m4', 'kar98k', 'glock17', 'saber']; P.sel = 0; resetAmmo(); WEAP.m4.reserve = 300;
  P.hp = 20; P.alive = true; P.control = true;
  ST.onRetry = () => { P.pos.set(OX5 + 4, 0, TAM_Z + 70); P.yaw = Math.PI; };
  ST.deadMsg = '天安門廣場失守了。';
  // 中國士兵散到沙包防線後面，灰狼小隊守在講台附近
  const posts = [];
  for (let i = 0; i < cnTroops.length; i++) {
    const k = i % 6, line = [[-60, 58, 0], [60, 58, 0], [-40, -58, Math.PI], [40, -58, Math.PI], [-76, 10, -Math.PI / 2], [76, 10, Math.PI / 2]][k];
    const n = Math.floor(i / 6);
    posts.push([OX5 + line[0] + (line[2] === 0 || line[2] === Math.PI ? (n - 3) * 2.4 : 0), TAM_Z + line[1] - (line[2] === 0 ? 1.5 : line[2] === Math.PI ? -1.5 : 0) + (line[2] === 0 || line[2] === Math.PI ? 0 : (n - 3) * 2.4) + (line[2] === -Math.PI / 2 || line[2] === Math.PI / 2 ? 0 : 0), line[2]]);
  }
  cnTroops.forEach((s, i) => { const [x, z, y] = posts[i]; s.pos.set(x + (s.pos.x > OX5 && Math.abs(y) === Math.PI / 2 ? 0 : 0), 0, z); s.yaw = y; s.shoot = true; s.range = 70; s.rate = 1.9; s.snd = 'ak47'; s.faceP = false; });
  squad.forEach((s, i) => { const a = i / squad.length * TAU; s.pos.set(OX5 + Math.cos(a) * 12, 0, TAM_Z + 40 + Math.sin(a) * 7); s.shoot = true; s.range = 75; s.rate = 1.6; s.faceP = false; });
  sergeant.pos.set(W5.stage.x, 1.4, W5.stage.z); sergeant.faceP = false;
  P.pos.set(OX5 + 4, 0, TAM_Z + 70); P.yaw = Math.PI; P.pitch = 0;
  const ammo = addInteract(W5.ammo, 2.4, '補充子彈', () => refillAmmo());
  ST.fightOn = true;
  let wave = 0, spawned = 0, total = 0, done = false;
  for (const w of WAVES5) total += w[0] + w[1] + w[2] + w[3];
  const tk = dt => {
    if (!P.alive) return;
    setObj(`守住天安門　第 <b>${Math.min(wave, 3)}</b> / 3 波　剩下 <b>${total - spawned + aliveZombies()}</b> 隻`);
  };
  ticks.push(tk);
  (async () => {
    for (let w = 0; w < WAVES5.length; w++) {
      if (w > 0) await waitUntil(() => roundId !== id || !P.alive || aliveZombies() <= 4);
      if (roundId !== id || !P.alive) return;
      wave = w + 1;
      toast(['電波：「第一波！長安街兩邊都有！」', '電波：「第二波，有坦克殭屍和自爆殭屍！」', '電波：「最後一波……數量太多了，撐住！」'][w], 4);
      SFX.play('alarm');
      const [nN, nR, nT, nB] = WAVES5[w], sp = SPAWNS5();
      const list = [];
      for (let i = 0; i < nN; i++) list.push('normal'); for (let i = 0; i < nR; i++) list.push('runner'); for (let i = 0; i < nT; i++) list.push('tank'); for (let i = 0; i < nB; i++) list.push('bomber');
      list.sort(() => Math.random() - 0.5);
      for (let i = 0; i < list.length; i++) {
        if (roundId !== id || !P.alive) return;
        const [x, z, spr] = sp[(Math.random() * sp.length) | 0];
        spawnZombie(x + (Math.random() - 0.5) * spr, z + (Math.random() - 0.5) * 8, list[i]); spawned++;
        if (i % 4 === 3) await wait(1.2);
      }
    }
    done = true;
  })();
  await waitUntil(() => !P.alive || (done && aliveZombies() === 0));
  removeTick(tk); ammo.on = false;
  if (!P.alive) { await new Promise(r => { ST.deadResolve = r; }); return 'dead'; }
  return 'win';
}
