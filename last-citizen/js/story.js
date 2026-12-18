'use strict';
// ===================== 劇情：第一章 瑞士 =====================
const LETTER = [
  '假如你正在看這則訊息，代表這一切都已經發生了。讓我告訴你，這些看似平淡無奇的日子，都發生了什麼。',
  '25 年前，我國的科學家於一處洞穴找到了一種病毒。他們研究了許久，正當他們準備放棄時，可怕的事發生了——一位科學家被病毒感染。',
  '很快的，他們注意到了不對勁。他的皮膚漸漸變綠，雙眼發白。這一切都來得太快，沒有人反應過來。一天後，全部爆發了。沒錯，這就是……殭屍病毒。',
  '美國軍方雖然強勢壓制，但終究抵不過。很快的，病毒衝破了邊境，加拿大、墨西哥很快地被入侵。現在也漸漸在向亞洲邁進，俄羅斯東部已傳出消息……',
  '而你，是美國現在少數尚未被感染的公民。軍方將你們彈射到了世界各處，不過等你們醒來後，世界說不定也已經毀滅了。',
];
let luca;

function showLetter() {
  return new Promise(res => {
    const L = $('letter'), body = $('lbody');
    body.innerHTML = LETTER.map((p, i) => `<p style="animation-delay:${0.4 + i * 2.2}s">${p}</p>`).join('') +
      `<p class="sign" style="animation-delay:${0.4 + LETTER.length * 2.2}s">活下去吧。<br><span>Dr. Daneis　2062 / 12 / 31</span></p>`;
    L.classList.add('on');
    const total = 0.4 + LETTER.length * 2.2 + 1;
    let t0 = clock.t;
    const go = () => {
      if (clock.t - t0 < total) { L.classList.add('all'); t0 = -99; $('lhint').textContent = '點一下繼續'; return; }
      removeEventListener('mousedown', go); removeEventListener('touchstart', go); removeEventListener('keydown', key);
      L.classList.remove('on', 'all'); res();
    };
    const key = e => { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') go(); };
    addEventListener('mousedown', go); addEventListener('touchstart', go); addEventListener('keydown', key);
    $('lhint').textContent = '點一下顯示全部';
  });
}

let wind = null;
function startWind() {
  const c = SFX.ctx; if (!c || wind) return;
  const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < n; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; d[i] = last * 6; }
  const s = c.createBufferSource(); s.buffer = b; s.loop = true;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
  const g = c.createGain(); g.gain.value = 0.18 * SFX.vol;
  s.connect(f); f.connect(g); g.connect(c.destination); s.start();
  wind = { s, g };
}
function engineSound(on) {
  const c = SFX.ctx; if (!c) return;
  if (on && !engineSound.o) {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 48;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
    g.gain.value = 0.06 * SFX.vol; o.connect(f); f.connect(g); g.connect(c.destination); o.start(); engineSound.o = o; engineSound.g = g;
  } else if (!on && engineSound.o) { engineSound.o.stop(); engineSound.o = null; }
}

// ---------- 開始 ----------
async function startGame() {
  SFX.init(); startWind();
  $('title').classList.remove('on');
  ST.chapter = 1; setAtmos('snow');
  ST.phase = 'letter';
  $('fade').style.transition = 'none'; $('fade').style.opacity = 1;
  lockPointer();
  await wait(0.6);
  await showLetter();
  await wait(0.8);
  await say('你', '怪了……真是個奇怪的夢。');
  // 在彈射艙裡醒來
  ST.phase = 'pod';
  P.pos.set(W.pod.x, W.pod.y, W.pod.z); P.yaw = 0; P.pitch = -0.08;
  P.control = true; P.zMin = -205; P.zMax = 14;
  await fadeTo(0, 2);
  setObj('打開艙門');
  await new Promise(res => {
    const it = addInteract(new THREE.Vector3(W.pod.x, W.pod.y, W.pod.z), 2.2, '打開艙門', () => { it.on = false; res(); });
  });
  SFX.noise(1.2, 0.4, 3000); SFX.tone(300, 80, 0.8, 'sawtooth', 0.12);
  let t = 0;
  const open = dt => { t += dt; W.pod.hinge.rotation.y = Math.min(1, t / 1.2) ** 0.7 * 1.9; W.podLight.intensity = Math.max(0, 0.9 - t); if (t > 1.3) ticks.splice(ticks.indexOf(open), 1); };
  ticks.push(open);
  W.hatchCol.on = false;
  ST.phase = 'walk';
  if (wind) wind.g.gain.value = 0.3 * SFX.vol;
  await wait(1.2);
  await say('你', '唔……好冷……');
  toast('口袋裡有一張紙條……跟夢裡的一模一樣。', 5);
  setObj('沿著山路走');
  // 瑞士士兵（先躲在沙包後面）
  const sbz = -168.4;
  luca = addSoldier(pathX(sbz) + 3.5, sbz, 0, 1, { name: '盧卡' }); luca.crouch = 1.35;
  luca.yaw = 0; luca.faceP = false;
  const others = [[-9, -184.2], [2.5, -184.2], [9.5, -184.2], [-5, -192]];
  others.forEach(([o, z], i) => addSoldier(pathX(z) + o, z, 0, i + 2, { shoot: true }));
  await waitUntil(() => P.pos.z < -132);
  ST.lookAt = new THREE.Vector3(pathX(-205), H(pathX(-205), -205) + 7, -205);
  await say('你', '哇……', { auto: 1.2 });
  ST.lookAt = null;
  setObj('走到那道牆');
  await waitUntil(() => P.pos.z < -159);
  // ---- 別動！ ----
  ST.phase = 'meet';
  P.control = false;
  let ct = 0; const up = dt => { ct += dt; luca.crouch = Math.max(0, 1.35 - ct * 6); if (ct > 0.3) ticks.splice(ticks.indexOf(up), 1); }; ticks.push(up);
  luca.faceP = true;
  SFX.play('bolt'); ST.shake = 0.6;
  ST.lookAt = new THREE.Vector3(luca.pos.x, luca.pos.y + 1.6, luca.pos.z);
  setObj('');
  await say('???', '別動！！！', { cls: 'loud' });
  await say('你', '啊！！');
  await say('???', '你是誰？！');
  const c = await choose(['給他看紙條', '問他自己在哪']);
  if (c === 1) {
    await say('你', '我……我在哪裡？');
    await say('???', '這裡是瑞士，全球唯一還沒被入侵的國家。你要幹嘛？！');
  }
  await say('', '（你拿出口袋裡的紙條給他看）', { cls: 'narr' });
  await say('???', '……Dr. Daneis？你是美國人？');
  await say('???', '美國的彈射艙……那已經是好幾年前的事了。你睡了很久吧。');
  await say('???', '喔……給你把手槍，跟我們走吧。');
  P.inv = ['glock17']; P.sel = 0; resetAmmo(); GUN.swap = 1; SFX.play('reload');
  toast('獲得：Glock 17 手槍', 3);
  await say('瑞士士兵 盧卡', '我叫盧卡。' + (IS_TOUCH ? '會用槍吧？右邊「射擊」開槍、「瞄準」瞄準、「換彈」換子彈。' : '會用槍吧？左鍵射擊、右鍵瞄準、R 換彈。'));
  // ---- 殭屍來了 ----
  SFX.play('zombie'); await wait(0.5); SFX.play('zombie', 0.7);
  await say('瑞士士兵 盧卡', '等等……你聽到了嗎？');
  ST.lookAt = new THREE.Vector3(pathX(-120), H(pathX(-120), -120) + 1.5, -120);
  spawnZombie(pathX(-112) - 2, -112); spawnZombie(pathX(-110) + 1, -110); spawnZombie(pathX(-114) + 4, -114);
  await wait(1.2);
  SFX.play('alarm');
  await say('瑞士士兵 盧卡', '牠們跟著你的腳印來了！所有人，準備！');
  ST.lookAt = null;
  // 盧卡退到路障後面
  luca.pos.set(pathX(-185) - 2, H(pathX(-185) - 2, -185), -185); luca.shoot = true; luca.faceP = false;
  while ((await fightRound()) === 'dead') { }
  // ---- 打完了 ----
  ST.fightOn = false; P.control = true; setObj('');
  for (const s of soldiers) s.faceP = false;
  luca.faceP = true;
  await wait(1);
  await say('瑞士士兵 盧卡', '……清空了。幹得好，美國人。');
  await say('瑞士士兵 盧卡', '這裡不能久待，牠們還會再來。卡車會載你去機場——上車吧！');
  setObj('上卡車（從車斗後面上去）');
  const tp = W.truck.g.position;
  await new Promise(res => { const it = addInteract(new THREE.Vector3(tp.x, tp.y, tp.z + 3.6), 2.2, '上車', () => { it.on = false; res(); }); });
  await truckRide();
  await airport();
}

// ---------- 打一波殭屍 ----------
let roundId = 0;
const WAVE = [[0, 0, 0], [5, 3, 0], [8, 4, 0], [8, 4, 0], [8, 2, 3]];
async function fightRound() {
  const id = ++roundId;
  ST.fightOn = true; P.control = true; P.zMin = -197; P.zMax = -100;
  const ammo = addInteract(W.ammo, 2.2, '補充子彈', () => refillAmmo());
  ST.onRetry = () => { const z = -176; P.pos.set(pathX(z), H(pathX(z), z), z); P.yaw = Math.PI; P.pitch = 0; };
  let spawned = 0, total = 0; for (const w of WAVE) total += w[1] + w[2];
  total += 3; spawned = 3; // 一開始的 3 隻已經出現了
  if (!zombies.some(z => !z.dead)) { spawnZombie(pathX(-112) - 2, -112); spawnZombie(pathX(-110) + 1, -110); spawnZombie(pathX(-114) + 4, -114); }
  const alive = () => zombies.filter(z => !z.dead).length;
  const label = () => setObj(`守住檢查站　剩下 <b>${total - spawned + alive()}</b> 隻殭屍`);
  const tk = () => label(); ticks.push(tk);
  (async () => {
    for (const [delay, n, runners] of WAVE.slice(1)) {
      await wait(delay);
      if (roundId !== id || !P.alive) return;
      for (let i = 0; i < n + runners; i++) {
        const runner = i >= n, fromSlope = !runner && Math.random() < 0.35;
        let x, z;
        if (fromSlope) { z = -142 - Math.random() * 22; const s = Math.random() < 0.5 ? -1 : 1; x = pathX(z) + s * (halfW(z) + 5 + Math.random() * 6); }
        else { z = -102 - Math.random() * 14; x = pathX(z) + (Math.random() - 0.5) * 2 * (halfW(z) - 1); }
        spawnZombie(x, z, runner); spawned++;
      }
      if (runners) toast('有跑得很快的殭屍！');
    }
  })();
  await waitUntil(() => !P.alive || (spawned >= total && alive() === 0));
  ticks.splice(ticks.indexOf(tk), 1); ammo.on = false;
  interactables.splice(interactables.indexOf(ammo), 1);
  if (P.alive) return 'win';
  await new Promise(r => { ST.deadResolve = r; });
  return 'dead';
}
function retry() {
  $('dead').classList.remove('on');
  roundId++; clearZombies();
  P.hp = 20; P.alive = true; P.lastHurt = -99; resetAmmo();
  if (ST.onRetry) ST.onRetry();
  lockPointer(); setTimeout(() => { ST.allowUnlock = false; }, 300);
  if (ST.deadResolve) { const r = ST.deadResolve; ST.deadResolve = null; r(); }
}

// ---------- 坐卡車去機場 ----------
async function truckRide() {
  await fadeTo(1, 0.6);
  document.body.classList.add('ride');
  const T = W.truck, g = T.g;
  W.truckCol.on = false;
  // 盧卡坐上車
  luca.ride = true; scene.remove(luca.h.g); g.add(luca.h.g);
  luca.h.g.position.set(-0.75, 1.3, 1.4); luca.h.g.rotation.set(0, Math.PI / 2, 0);
  poseSit(luca.h);
  const seat = new THREE.Vector3(0.65, 2.75, 2.7);
  P.ride = () => { const v = seat.clone(); g.localToWorld(v); P.pos.set(v.x, v.y - 1.62, v.z); };
  P.yaw = Math.PI - 0.5; P.pitch = -0.05; P.control = false; P.look = true;
  ST.phase = 'ride';
  engineSound(true);
  await fadeTo(0, 0.8);
  // 開門
  let gt = 0;
  const gate = dt => { gt += dt; const k = Math.min(1, gt / 3); W.gateL.position.x = W.gate.x - 1.75 - k * 3.6; W.gateR.position.x = W.gate.x + 1.75 + k * 3.6; if (k >= 1) { W.gateCol.on = false; ticks.splice(ticks.indexOf(gate), 1); } };
  ticks.push(gate); SFX.noise(2.5, 0.25, 400);
  await wait(1.5);
  // 開車
  const x0 = g.position.x;
  let z = g.position.z, sp = 0, dist = 0;
  const drive = dt => {
    sp = Math.min(9, sp + dt * 2.2); z -= sp * dt; dist += sp * dt;
    const k = Math.min(1, dist / 14), tx = lerp(x0, pathX(z), k * k * (3 - 2 * k));
    const nx = lerp(x0, pathX(z - 2), Math.min(1, (dist + 2) / 14));
    g.position.set(tx, H(tx, z) + Math.sin(clock.t * 18) * 0.02, z);
    g.rotation.y = Math.atan2(-(nx - tx), 2);
    for (const w of T.wheels) w.rotation.x -= sp * dt / 0.55;
  };
  ticks.push(drive);
  setObj('');
  await wait(4);
  await say('瑞士士兵 盧卡', '你運氣很好。全世界只剩瑞士還守得住，靠的就是那道牆。');
  await say('瑞士士兵 盧卡', '機場有一架運輸機，今天要飛去美國。');
  await say('你', '美國……那邊還有人嗎？');
  await say('瑞士士兵 盧卡', '只剩軍方還在撐。他們在找每一個還能拿槍的人。');
  await say('瑞士士兵 盧卡', '回去服役吧，美國人。各國的軍隊都在跟殭屍打，都需要幫手。');
  await say('你', '……好。');
  await wait(1.5); // 對話講完就直接到機場，不用一直等車開
  await fadeTo(1, 1.2);
  ticks.splice(ticks.indexOf(drive), 1);
  engineSound(false);
}

// ---------- 機場 ----------
async function airport() {
  ST.phase = 'airport';
  document.body.classList.remove('ride');
  P.ride = null;
  P.pos.set(12, 0, AIR_Z + 15); P.yaw = 0.15; P.pitch = 0; P.zMin = -2000; P.zMax = -900;
  // 盧卡下車，站在旁邊
  W.truck.g.remove(luca.h.g); scene.add(luca.h.g); luca.ride = false;
  poseStand(luca.h);
  luca.pos.set(9.5, 0, AIR_Z + 13); luca.shoot = false; luca.faceP = true;
  const pilot = addSoldier(21, AIR_Z - 2.5, 0, 9); pilot.faceP = true; poseRest(pilot.h);
  for (const s of soldiers) if (s !== luca && s !== pilot) s.h.g.visible = false;
  const props = dt => { for (const p of W.plane.props) p.rotation.z += dt * (ST.phase === 'takeoff' ? 40 : 6); };
  ticks.push(props);
  await fadeTo(0, 1.2);
  P.control = true;
  setObj('走到運輸機後面的跳板');
  await new Promise(res => { const it = addInteract(new THREE.Vector3(18, 0, AIR_Z - 4), 3.2, '登機', () => { it.on = false; res(); }); });
  P.control = false;
  ST.lookAt = new THREE.Vector3(pilot.pos.x, 1.6, pilot.pos.z);
  await say('機長', '你就是那個美國人？上來吧，我們要起飛了。');
  ST.lookAt = new THREE.Vector3(luca.pos.x, 1.6, luca.pos.z);
  await say('瑞士士兵 盧卡', '保重，美國人。');
  await say('瑞士士兵 盧卡', '活下去。');
  await say('你', '你也是。');
  ST.lookAt = null;
  await fadeTo(1, 1);
  // ---- 起飛 ----
  ST.phase = 'takeoff';
  document.body.classList.add('ride');
  const pg = W.plane.g; W.plane.ramp.rotation.x = 0.6; W.plane.ramp.position.y = 2.2; W.plane.ramp.position.z = 10.4;
  let v = 0, t = 0;
  ST.camOverride = cam => { cam.position.set(46, 5, AIR_Z - 120); cam.lookAt(pg.position.x, pg.position.y + 4, pg.position.z); };
  const fly = dt => {
    t += dt; v = Math.min(60, v + dt * 9); pg.position.z -= v * dt;
    if (v > 32) { pg.position.y += (v - 32) * dt * 0.5; pg.rotation.x = Math.min(0.18, pg.rotation.x + dt * 0.06); }
  };
  ticks.push(fly);
  SFX.noise(6, 0.35, 500);
  await fadeTo(0, 1);
  await wait(7.5);
  await fadeTo(1, 1.5);
  ticks.splice(ticks.indexOf(fly), 1);
  endChapter('第一章　瑞士　完', '運輸機正飛往美國……', '下一章：美國本土', 2);
}

// ---------- 標題畫面 ----------
function setupTitle() {
  $('title').classList.add('on');
  $('low').checked = LOW;
  $('low').onchange = e => { try { localStorage.setItem('lc_low', e.target.checked ? '1' : '0'); } catch (er) { } location.reload(); };
  $('play').onclick = () => startGame();
  $('play2').onclick = () => startChapter2();
  $('play3').onclick = () => startChapter3();
  $('play4').onclick = () => startChapter4();
  $('play5').onclick = () => startChapter5();
  $('retry').onclick = () => retry();
  $('help').innerHTML = IS_TOUCH ? '左下搖桿移動・右半邊滑動轉視角<br>射擊・瞄準・換彈・E 互動・跳' : 'WASD 移動・Shift 跑步・空白鍵跳<br>滑鼠看・左鍵射擊・右鍵瞄準・R 換彈・E 互動';
  ticks.push(dt => { if (ST.phase === 'title') P.yaw += dt * 0.03; });
}
function endChapter(t, sub, next, nextCh) {
  ST.phase = 'end'; ST.camOverride = null; ST.fightOn = false; if (typeof VO !== 'undefined') VO.stop();
  ST.allowUnlock = true; if (document.pointerLockElement) document.exitPointerLock();
  $('endT').textContent = t; $('endS').textContent = sub; $('endN').textContent = next;
  try { localStorage.setItem('lc_ch', Math.max(+localStorage.getItem('lc_ch') || 1, nextCh)); } catch (e) { }
  $('nextBtn').style.display = nextCh <= 5 ? '' : 'none';
  $('nextBtn').onclick = () => { location.hash = 'ch' + nextCh; location.reload(); };
  $('end').classList.add('on');
  SFX.play('win');
}
