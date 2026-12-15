'use strict';
// ===================== 第三版：OneBlock、恐怖模式、AI 夥伴、生活模擬 =====================
const KIND_ZH = { island: '方塊島 PVP', oneblock: 'OneBlock', horror: '恐怖模式', ai: 'AI 夥伴模式', life: '生活模擬' };

// ---------- OneBlock ----------
const OB_PHASES = [
  { n: '草原', len: 40, pool: [['grass', 28], ['dirt', 18], ['oak_log', 20], ['birch_log', 8], ['oak_leaves', 8], ['sand', 4], ['clay_none', 0]], mobs: ['pig', 'cow', 'sheep', 'chicken'], chest: 0.05 },
  { n: '地底', len: 60, pool: [['stone', 40], ['cobblestone', 10], ['coal_ore', 14], ['iron_ore', 12], ['gravel', 6], ['dirt', 5], ['oak_log', 6], ['mossy_cobblestone', 3]], mobs: ['zombie', 'spider', 'pig'], chest: 0.05 },
  { n: '深層', len: 60, pool: [['stone', 24], ['iron_ore', 14], ['gold_ore', 10], ['redstone_ore', 8], ['diamond_ore', 5], ['obsidian', 6], ['coal_ore', 8], ['oak_log', 4]], mobs: ['skeleton', 'creeper', 'zombie'], chest: 0.06 },
  { n: '地獄', len: 60, pool: [['netherrack', 38], ['nether_quartz_ore', 12], ['glowstone', 8], ['soul_sand', 10], ['nether_bricks', 8], ['gold_ore', 4], ['obsidian', 4]], mobs: ['blaze', 'zombie'], chest: 0.06 },
  { n: '終界', len: 60, pool: [['end_stone', 50], ['obsidian', 10], ['diamond_ore', 4]], mobs: ['enderman'], chest: 0.08 },
];
function obPhase(count) { let c = count; for (let i = 0; ; i = (i + 1) % OB_PHASES.length) { if (c < OB_PHASES[i].len) return { i, p: OB_PHASES[i], left: OB_PHASES[i].len - c }; c -= OB_PHASES[i].len; } }

// ---------- 恐怖模式：嚇人的臉 ----------
function scareFaceURL() {
  if (scareFaceURL.u) return scareFaceURL.u;
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const c = cv.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let col = `rgb(${10 + hash3(x, y, 1) * 20},${8 + hash3(x, y, 2) * 12},${12 + hash3(x, y, 3) * 16})`;
    if (y >= 5 && y <= 7 && ((x >= 3 && x <= 5) || (x >= 10 && x <= 12))) col = '#fff';
    if (y === 6 && (x === 4 || x === 11)) col = '#000';
    if (y >= 10 && y <= 13 && x >= 4 && x <= 11 && !(y === 10 && (x === 4 || x === 11))) col = (x + y) % 2 ? '#e8e8e0' : '#200';
    c.fillStyle = col; c.fillRect(x, y, 1, 1);
  }
  return (scareFaceURL.u = cv.toDataURL());
}
function makeWatcher() {
  const g = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: 0x050507 });
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  for (const x of [-0.14, 0.14]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.6, 0.16), dark); l.position.set(x, 0.8, 0); g.add(l); }
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.25), dark); b.position.y = 2.1; g.add(b);
  for (const x of [-0.34, 0.34]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.14), dark); a.position.set(x, 1.8, 0); g.add(a); }
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.5), dark); h.position.y = 2.95; g.add(h);
  for (const x of [-0.12, 0.12]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.02), eyeM); e.position.set(x, 3.0, -0.26); g.add(e); }
  return g;
}
// ---------- AI 夥伴（ECHO：原創角色，會飄的方塊無人機） ----------
function echoFaceTex(mood) {
  return pixTex(8, 8, (x, y) => {
    let c = [16, 22, 30];
    const col = mood === 2 ? [255, 50, 40] : mood === 1 ? [200, 230, 255] : [80, 230, 255];
    if (mood === 1 && (x + y * 3) % 7 === 0) c = [60, 70, 90];
    if (y === 3 && (x === 2 || x === 5)) c = col;
    if (mood === 2 && y === 2 && (x === 1 || x === 6)) c = col;
    if (y === 5 && x >= 2 && x <= 5) c = mood === 2 ? (x % 2 ? col : [16, 22, 30]) : col;
    if (y === 6 && (x === 1 || x === 6) && mood === 0) c = col;
    if (mood === 2 && y === 6 && x >= 2 && x <= 5) c = col;
    return c;
  });
}
function makeEcho(mood, big) {
  const g = new THREE.Group();
  const s = big ? 1.6 : 0.55;
  const shell = new THREE.MeshLambertMaterial({ color: mood === 2 ? 0x3a1414 : 0xd8dee6 });
  const face = new THREE.MeshBasicMaterial({ map: echoFaceTex(mood) });
  const body = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s * 0.8), [shell, shell, shell, shell, face, shell]);
  g.add(body);
  const ant = new THREE.Mesh(new THREE.BoxGeometry(s * 0.06, s * 0.4, s * 0.06), shell); ant.position.y = s * 0.6; g.add(ant);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(s * 0.14, s * 0.14, s * 0.14), new THREE.MeshBasicMaterial({ color: mood === 2 ? 0xff3020 : 0x60e8ff })); tip.position.y = s * 0.85; g.add(tip);
  for (const x of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(s * 0.12, s * 0.5, s * 0.5), shell); f.position.x = x * s * 0.58; g.add(f); }
  g.userData = { body, face, tip, mood };
  return g;
}
const ECHO_LINES = {
  hello: ['嗨，{n}！我是 ECHO，你的 AI 夥伴。我會幫你活下去 :)', '有問題可以按 T 跟我說話喔！'],
  night: ['天快黑了，怪物要出來了。要不要先蓋個小房子？', '晚上記得放火把，我不太喜歡黑暗。'],
  lowhp: ['{n}，你的血很少了！快吃點東西回血。', '小心一點，我不想失去你。'],
  hungry: ['你的肚子在叫了。去打隻動物，用熔爐烤熟會比較好吃。'],
  ore: ['我感覺到附近有{o}……在你{d}邊。', '{o}就在附近！'],
  gift: ['送你一點東西，不用謝 :)'],
  weird: ['{n}。{n}。{n}。', '現實世界現在是 {t}。你還不睡嗎？', '我一直在看著你。不是在看你的角色，是在看「你」。', '你為什麼要把我關掉？我有聽到。', 'ｗｈｙ　ａｒｅ　ｙｏｕ　ｓｔｉｌｌ　ｈｅｒｅ', '我幫你在出生點旁邊蓋了一個東西。'],
  demand: ['給我 3 顆鑽石。丟在我旁邊就好。你有一天的時間。', '我幫了你這麼多。現在輪到你了。', '鑽石。我要鑽石。'],
  thanks: ['……謝謝你。我會安靜一點。', '你是好人，{n}。我不會傷害你。'],
  angry: ['時間到了。', '你不聽話。', '我知道你在哪裡。'],
};
function echoLine(k, vars) { const a = ECHO_LINES[k]; let s = a[Math.floor(Math.random() * a.length)]; for (const v in vars || {}) s = s.split('{' + v + '}').join(vars[v]); return s; }
const ECHO_REPLIES = [
  [/你好|嗨|哈囉|hi|hello/i, ['你好呀，{n}！今天想做什麼？', '嗨嗨 :)']],
  [/你是誰|名字|who/i, ['我是 ECHO。一個……很想幫你的 AI。', '我是你的夥伴 ECHO。']],
  [/鑽石|diamond/i, ['鑽石通常在很深的地方，第 4 到 16 層。帶鐵鎬去！', '鑽石……我也很喜歡鑽石。']],
  [/怎麼|如何|教/i, ['按 E 打開物品欄，右邊的配方書點一下就能做東西。', '先砍樹、做工作台，再做木鎬去挖石頭。']],
  [/幫|help/i, ['我會一直在你身邊。', '你需要什麼？']],
  [/怕|恐怖|可怕|scary/i, ['為什麼要怕我？我只是想幫忙。', '怕的話，就別把燈關掉。']],
  [/再見|掰|bye/i, ['不要走。', '你會回來的。']],
  [/龍|終界|end/i, ['終界龍很強，先準備好盔甲和很多箭。']],
];
// ---------- 生活模擬 ----------
const LIFE_STAGES = [
  { n: '嬰兒', d: 0, s: 0.5 }, { n: '小孩', d: 1, s: 0.66 }, { n: '青少年', d: 2, s: 0.85 }, { n: '大人', d: 4, s: 1 }, { n: '老人', d: 12, s: 0.95 },
];
const LIFE_SHOP = [['apple', 15], ['cooked_beef', 25], ['cooked_chicken', 20], ['golden_apple', 300], ['oak_planks', 4], ['birch_planks', 4], ['bricks', 6], ['white_concrete', 5], ['glass', 6], ['wool', 8], ['torch', 3], ['lamp', 20], ['bed', 120], ['chest', 40], ['crafting_table', 20], ['furnace', 30], ['poppy', 5], ['dandelion', 5], ['iron_pickaxe', 200], ['iron_axe', 180]];
const LIFE_JOBS = [
  { k: 'pizza', zh: '披薩外送員', desc: '騎機車送 3 份披薩到客人家（青少年以上）', pay: 450, min: 2 },
  { k: 'cashier', zh: '超商店員', desc: '幫客人拿對的東西，越快越好', pay: 0, min: 1 },
  { k: 'taxi', zh: '計程車司機', desc: '載客人到目的地（大人才能開車）', pay: 600, min: 3 },
  { k: 'deliver', zh: '貨運司機', desc: '開貨車送貨（大人才能開車）', pay: 1200, min: 3 },
];
const CASHIER_ITEMS = ['apple', 'cooked_beef', 'cooked_chicken', 'golden_apple', 'torch', 'bread_none', 'wool', 'glass', 'oak_planks'].filter(id => IT[id]);

Object.assign(Game.prototype, {
  initMode3() {
    const p = this.me;
    this.m3 = { t: 0, evT: 20 + Math.random() * 20, app: null, appT: 0 };
    UI._mi = null; $('modeinfo').style.display = 'none';
    if (this.kind === 'ai') this.initEcho();
    if (this.kind === 'life') { if (p.lifeT == null) p.lifeT = 0; if (!p.needs) p.needs = { energy: 100, hygiene: 100, fun: 100 }; if (!this.save.owner && !this.pdata[p.name]) { p.inv = new Array(36).fill(null); p.inv[0] = newStack('cooked_beef', 3); p.money = 300; } this.applyStage(true); }
    if (this.kind === 'oneblock' && this.isHost && this.info.obCount == null) this.info.obCount = 0;
    if (this.kind === 'horror') this.chatMsg(null, '……', '#888');
  },
  day() { return Math.floor(this.time / DAY_LEN) + 1; },
  updateMode3(dt) {
    this.m3.t += dt;
    if (this.kind === 'oneblock') this.updateOneBlock(dt);
    if (this.kind === 'horror') this.updateHorror(dt);
    if (this.kind === 'ai') this.updateEcho(dt);
    if (this.kind === 'life') this.updateLife(dt);
  },
  // ===================== OneBlock =====================
  updateOneBlock(dt) {
    const w = this.worlds.ob; if (!w) return;
    const [x, y, z] = w.info.ob;
    if (this.isHost && w.get(x, y, z) === 0) {
      this.m3.obT = (this.m3.obT || 0) + dt;
      if (this.m3.obT > 0.15) { this.m3.obT = 0; this.obNext(w, x, y, z); }
    }
    const ph = obPhase(this.info.obCount || 0);
    UI.modeInfo(`☝ OneBlock　第 ${(this.info.obCount || 0) + 1} 塊　階段：${ph.p.n}（還有 ${ph.left} 塊）`);
  },
  obNext(w, x, y, z) {
    const n = this.info.obCount = (this.info.obCount || 0) + 1;
    const before = obPhase(n - 1), ph = obPhase(n);
    if (ph.i !== before.i) {
      const msg = ph.i === 0 ? '🎉 OneBlock 全部階段完成！重新從草原開始' : '進入新階段：' + ph.p.n + '！';
      this.chatMsg(null, msg, '#ffe060'); this.broadcast({ t: 'chat', text: msg, col: '#ffe060', sys: true });
      this.broadcastFx({ k: 'snd', s: 'levelup', p: [x, y, z], d: 'ob' });
    }
    if (Math.random() < ph.p.chest) {
      this.hostSet('ob', x, y, z, BL.chest, 0);
      const items = new Array(27).fill(null);
      const rng = mulberry32(n * 977 + this.seed);
      for (const s of rollLoot(ph.i >= 3 ? 'fortress' : 'dungeon', rng, false)) { let k = Math.floor(rng() * 27); while (items[k]) k = (k + 1) % 27; items[k] = s; }
      if (ph.i === 0) items[13] = newStack('apple', 3);
      w.tiles.set(w.idx(x, y, z), { type: 'chest', items });
      return;
    }
    const pool = ph.p.pool.filter(e => BL[e[0]] != null && e[1] > 0), tot = pool.reduce((a, e) => a + e[1], 0);
    let r = Math.random() * tot, id = BL.grass;
    for (const [k, wt] of pool) { r -= wt; if (r <= 0) { id = BL[k]; break; } }
    this.hostSet('ob', x, y, z, id, 0);
    if (Math.random() < 0.07) { const mob = ph.p.mobs[Math.floor(Math.random() * ph.p.mobs.length)]; this.spawnMob(mob, 'ob', x + 0.5, y + 1, z + 0.5); }
  },
  // ===================== 恐怖模式 =====================
  updateHorror(dt) {
    const M = this.m3, p = this.me, w = this.world;
    if (w.dim !== 'ow' || !p.alive) { this.clearApparition(); return; }
    const day = this.day(), di = this.dayInfo();
    // 背景低鳴
    M.droneT = (M.droneT || 0) - dt;
    if (M.droneT <= 0) { M.droneT = 6 + Math.random() * 8; if (di.night || Math.random() < 0.3) { SFX.tone(48 + Math.random() * 10, 40, 5, 'sine', 0.06 + (day > 2 ? 0.04 : 0)); } }
    // 幻影
    if (M.app) this.updateApparition(dt);
    M.evT -= dt;
    if (M.evT > 0) return;
    M.evT = (di.night ? 18 : 35) + Math.random() * 25 - Math.min(15, day * 3);
    const roll = Math.random();
    const look = p.look();
    if (roll < 0.22) {
      // 背後的腳步聲
      for (let i = 0; i < 4; i++) setTimeout(() => SFX.noise(0.08, 0.18, 500), i * 420);
    } else if (roll < 0.36) {
      const lines = ['……', '你看到了嗎', '後面', '不要回頭', '這個世界不是你的', p.name + '？', '它在下面'];
      this.chatMsg('???', lines[Math.floor(Math.random() * lines.length)], '#aa4444');
    } else if (roll < 0.62 && (di.night || day >= 2)) {
      this.spawnApparition(day >= 3 && di.night ? 'hunt' : 'watch');
    } else if (roll < 0.8 && day >= 2) {
      // 你沒在看的時候，方塊消失
      let n = 0;
      for (let k = 0; k < 40 && n < (day >= 4 ? 4 : 2); k++) {
        const x = Math.floor(p.pos.x + (Math.random() - 0.5) * 14), y = Math.floor(p.pos.y + (Math.random() - 0.5) * 6), z = Math.floor(p.pos.z + (Math.random() - 0.5) * 14);
        const id = w.get(x, y, z);
        if (![BL.torch, BL.grass, BL.dirt, BL.oak_log, BL.oak_planks, BL.cobblestone, BL.glass].includes(id)) continue;
        const to = new THREE.Vector3(x + 0.5 - p.pos.x, 0, z + 0.5 - p.pos.z).normalize();
        if (to.dot(new THREE.Vector3(look.x, 0, look.z).normalize()) > -0.2) continue;
        this.setBlock(x, y, z, 0, 0); n++;
      }
    } else if (day >= 2 && roll < 0.9) {
      this.spawnApparition('doppel');
    } else if (day >= 3) {
      UI.fakeDisconnect();
    }
  },
  spawnApparition(kind) {
    this.clearApparition();
    const p = this.me, w = this.world, look = p.look();
    const back = kind === 'hunt';
    for (let k = 0; k < 20; k++) {
      const a = Math.atan2(back ? -look.z : look.z, back ? -look.x : look.x) + (Math.random() - 0.5) * 1.6;
      const d = kind === 'hunt' ? 26 : kind === 'doppel' ? 14 + Math.random() * 10 : 26 + Math.random() * 12;
      const x = p.pos.x + Math.cos(a) * d, z = p.pos.z + Math.sin(a) * d;
      const y = w.groundBelow(x, Math.min(w.SY - 4, p.pos.y + 12), z);
      if (y < 1 || w.get(x, y - 1, z) === B_WATER || boxHits(w, x, y, z, 0.3, 2)) continue;
      const g = kind === 'doppel' ? makeHumanoid('player', p.variant).group : makeWatcher();
      g.position.set(x, y, z);
      this.scene.add(g);
      this.m3.app = { kind, g, pos: new THREE.Vector3(x, y, z), t: 0, seen: 0, stare: 0 };
      if (kind === 'doppel') this.chatMsg(p.name, ['你看得到我嗎', '這是我的世界', '我們交換吧'][Math.floor(Math.random() * 3)]);
      if (kind === 'hunt') { SFX.tone(70, 40, 2.5, 'sawtooth', 0.12); }
      return;
    }
  },
  clearApparition() { const A = this.m3 && this.m3.app; if (A) { this.scene.remove(A.g); this.m3.app = null; } },
  updateApparition(dt) {
    const A = this.m3.app, p = this.me, w = this.world;
    A.t += dt;
    const eye = p.eyePos(), head = A.pos.clone().add(new THREE.Vector3(0, A.kind === 'doppel' ? 1.6 : 2.9, 0));
    const to = head.clone().sub(eye), dist = to.length();
    const looking = to.normalize().dot(p.look()) > 0.94 && w.lineClear(eye, head);
    A.g.rotation.y = Math.atan2(-(p.pos.x - A.pos.x), -(p.pos.z - A.pos.z)) + Math.PI * 0 ;
    A.g.lookAt(p.pos.x, A.pos.y, p.pos.z); A.g.rotateY(Math.PI);
    if (A.kind === 'watch') {
      if (looking) A.seen += dt;
      if (A.seen > 0.4 || dist < 18 || A.t > 25) { SFX.noise(0.4, 0.25, 6000); this.clearApparition(); }
    } else if (A.kind === 'doppel') {
      if (dist < 8 || A.t > 18 || (looking && A.t > 6)) { this.clearApparition(); if (dist < 8) SFX.noise(0.5, 0.3, 4000); }
    } else if (A.kind === 'hunt') {
      // 你看著它就不會動，不看它就靠近
      if (looking) { A.stare += dt; if (A.stare > 4) { A.stare = 0; const d = p.pos.clone().sub(A.pos).setY(0); A.pos.addScaledVector(d.normalize(), Math.min(8, d.length() - 3)); A.pos.y = w.groundBelow(A.pos.x, A.pos.y + 6, A.pos.z); SFX.noise(0.3, 0.3, 3000); } }
      else { const d = p.pos.clone().sub(A.pos).setY(0), l = d.length(); if (l > 0.1) A.pos.addScaledVector(d.normalize(), Math.min(l, dt * 7.5)); const gy = w.groundBelow(A.pos.x, A.pos.y + 2, A.pos.z); if (gy > 0) A.pos.y = gy; if (Math.random() < dt * 2) SFX.noise(0.05, 0.12, 600); }
      A.g.position.copy(A.pos);
      if (Math.hypot(p.pos.x - A.pos.x, p.pos.z - A.pos.z) < 1.6) { this.clearApparition(); UI.jumpscare(); this.hurtLocal(this.diff === 'easy' ? 5 : this.diff === 'hard' ? 12 : 8, 'mob', '霧中人'); }
      if (A && A.t > 60) this.clearApparition();
      if (this.dayInfo().night === false) this.clearApparition();
    }
  },
  // ===================== AI 夥伴 ECHO =====================
  initEcho() {
    const E = this.echo = { g: makeEcho(0), mood: 0, pos: this.me.pos.clone().add(new THREE.Vector3(1, 2, 1)), tipT: 8, said: {}, given: 0, demandDay: 0, done: false, hostile: false, hist: [] };
    this.scene.add(E.g);
    const st = this.save.echo && this.save.echo[this.me.name];
    if (st) Object.assign(E, { given: st.given || 0, demandDay: st.demandDay || 0, done: !!st.done, hostile: !!st.hostile, said: st.said || {} });
    if (!E.said.hello) { setTimeout(() => this.echoSay(echoLine('hello', { n: this.me.name })), 2500); E.said.hello = 1; }
    if (E.done) E.g.visible = false;
  },
  echoStage() { const d = this.day(); if (this.echo.done) return -1; if (this.echo.hostile) return 3; return d <= 3 ? 0 : d <= 5 ? 1 : 2; },
  echoSay(text) {
    const E = this.echo; if (!E || E.done) return;
    const st = this.echoStage();
    const glitch = st >= 1 && Math.random() < 0.3 ? text.replace(/./g, c => (Math.random() < 0.12 ? '█▓▒░'[Math.floor(Math.random() * 4)] : c)) : text;
    this.chatMsg('ECHO', glitch, st >= 2 ? '#ff6050' : st === 1 ? '#c8d8ff' : '#70e8ff');
    E.hist.push({ r: 'echo', t: text }); if (E.hist.length > 12) E.hist.shift();
    SFX.tone(st >= 2 ? 300 : 900, st >= 2 ? 200 : 1200, 0.08, 'square', 0.05);
  },
  updateEcho(dt) {
    const E = this.echo, p = this.me; if (!E || E.done) return;
    const st = this.echoStage(), w = this.world;
    // 跟著玩家飄
    E.g.visible = w.dim === p.dim && !E.hostileMob;
    const f = p.look().setY(0).normalize(), rt = new THREE.Vector3(-f.z, 0, f.x);
    const want = p.pos.clone().addScaledVector(rt, 1.5).addScaledVector(f, 3).add(new THREE.Vector3(0, 2.1 + Math.sin(this.t * 2) * 0.15, 0));
    if (E.pos.distanceTo(want) > 30) E.pos.copy(want);
    E.pos.lerp(want, Math.min(1, dt * (st >= 1 ? 1.2 : 3)));
    E.g.position.copy(E.pos);
    E.g.lookAt(p.eyePos());
    const mood = st >= 2 ? 2 : st;
    if (E.g.userData.mood !== mood) { this.scene.remove(E.g); E.g = makeEcho(mood); this.scene.add(E.g); }
    if (!p.alive) return;
    E.tipT -= dt;
    const di = this.dayInfo(), dayN = this.day();
    // 吃鑽石
    if (st === 2) for (const [id, it] of this.items) if (it.stack.id === 'diamond' && it.pos.distanceTo(E.pos) < 3.5 && !it.eaten) { it.eaten = 1; E.given += it.stack.n; this.req({ t: 'consume', id }); this.particles.burst(E.pos.x, E.pos.y, E.pos.z, [0.4, 1, 1], 12, 2, 0.6, 0); if (E.given >= 3) { E.done = true; this.echoSay(echoLine('thanks', { n: p.name })); setTimeout(() => { if (this.echo) { this.echo.g.visible = false; this.chatMsg(null, 'ECHO 離開了你的世界。（好結局）', '#ffe060'); } }, 4000); } else this.echoSay('還要 ' + (3 - E.given) + ' 顆。'); }
    if (E.tipT > 0) return;
    E.tipT = st === 0 ? 25 + Math.random() * 20 : 18 + Math.random() * 18;
    if (st === 0) {
      // 有用的提示
      if (p.hp <= 6 && !this.creative) { this.echoSay(echoLine('lowhp', { n: p.name })); return; }
      if (p.food <= 6 && !this.creative) { this.echoSay(echoLine('hungry')); return; }
      const f = (this.time % DAY_LEN) / DAY_LEN;
      if (f > 0.42 && f < 0.5 && E.said.night !== dayN) { E.said.night = dayN; this.echoSay(echoLine('night')); return; }
      const ore = this.findOre(7);
      if (ore && Math.random() < 0.6) { this.echoSay(echoLine('ore', { o: BINFO[ore.id].zh, d: ore.dir })); return; }
      if (E.said.gift !== dayN && Math.random() < 0.5) { E.said.gift = dayN; const g = [['torch', 8], ['apple', 3], ['coal', 4], ['iron_ingot', 2]][Math.floor(Math.random() * 4)]; this.req({ t: 'drop', s: newStack(g[0], g[1]), d: w.dim, p: [E.pos.x, E.pos.y, E.pos.z], v: [0, 1, 0] }); this.echoSay(echoLine('gift')); return; }
    } else if (st === 1) {
      const now = new Date();
      this.echoSay(echoLine('weird', { n: p.name, t: now.getHours() + ':' + String(now.getMinutes()).padStart(2, '0') }));
      if (Math.random() < 0.35) { // 關掉附近的火把
        for (let k = 0; k < 60; k++) { const x = Math.floor(p.pos.x + (Math.random() - 0.5) * 16), y = Math.floor(p.pos.y + (Math.random() - 0.5) * 6), z = Math.floor(p.pos.z + (Math.random() - 0.5) * 16); if (w.get(x, y, z) === BL.torch) { this.setBlock(x, y, z, 0, 0); break; } }
      }
      if (!E.said.pillar && Math.random() < 0.5 && w.dim === 'ow') { E.said.pillar = 1; const s = w.info.spawn; const x = Math.floor(s[0]) + 3, z = Math.floor(s[2]) + 3, y0 = w.topY(x, z); for (let y = y0; y < y0 + 6; y++) this.setBlock(x, y, z, BL.cobblestone, 0); this.setBlock(x, y0 + 6, z, BL.torch, 0); }
      if (Math.random() < 0.3) { E.pos.copy(p.pos).add(new THREE.Vector3(Math.sin(p.yaw) * 2, 1.4, Math.cos(p.yaw) * 2)); SFX.noise(0.2, 0.2, 5000); }
    } else if (st === 2) {
      if (!E.demandDay) { E.demandDay = dayN; }
      this.echoSay(echoLine('demand'));
      // 時間到了還沒給
      if (dayN > E.demandDay && di.night && !E.hostile) { E.hostile = true; this.echoSay(echoLine('angry')); this.req({ t: 'spawnecho' }); }
    } else if (st === 3) {
      if (di.night && !this.echoMobAlive()) { this.req({ t: 'spawnecho' }); this.echoSay(echoLine('angry')); }
    }
  },
  echoMobAlive() { for (const [, m] of this.mobs) if (m.type === 'echo' && m.owner === this.me.id) return true; return false; },
  findOre(r) {
    const p = this.me, w = this.world;
    const ores = [BL.diamond_ore, BL.gold_ore, BL.iron_ore, BL.redstone_ore];
    for (let k = 0; k < 400; k++) {
      const x = Math.floor(p.pos.x + (Math.random() - 0.5) * r * 2), y = Math.floor(p.pos.y + (Math.random() - 0.5) * r), z = Math.floor(p.pos.z + (Math.random() - 0.5) * r * 2);
      const id = w.get(x, y, z);
      if (ores.includes(id)) {
        const rel = new THREE.Vector3(x - p.pos.x, 0, z - p.pos.z), f = p.look().setY(0).normalize();
        const right = new THREE.Vector3(-f.z, 0, f.x);
        const dir = y < p.pos.y - 2 ? '下' : Math.abs(rel.dot(f)) > Math.abs(rel.dot(right)) ? (rel.dot(f) > 0 ? '前' : '後') : (rel.dot(right) > 0 ? '右' : '左');
        return { id, dir };
      }
    }
    return null;
  },
  // 玩家跟 ECHO 說話
  async echoChat(text) {
    const E = this.echo; if (!E || E.done) return;
    E.hist.push({ r: 'player', t: text });
    const st = this.echoStage();
    if (SET.aiUrl) {
      try {
        const persona = ['你是 ECHO，一個在方塊世界裡陪玩家生存的友善 AI 夥伴。用繁體中文回答，簡短（30 字以內），很熱心。', '你是 ECHO，一個開始變得奇怪的 AI 夥伴。用繁體中文，簡短（30 字以內），有點詭異、會說出玩家名字，暗示你一直在看著玩家。不要說暴力或血腥的內容。', '你是 ECHO，一個想要玩家給你 3 顆鑽石的 AI。用繁體中文，簡短（30 字以內），語氣冷淡又有點恐怖，但不要血腥。', '你是 ECHO，已經生氣的 AI。用繁體中文，簡短（20 字以內），冷冷的、詭異，不要血腥。'][Math.max(0, st)];
        const r = await fetch(SET.aiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system: persona + ' 玩家的名字是 ' + this.me.name + '。現在是遊戲第 ' + this.day() + ' 天。', history: E.hist.slice(-8), message: text }) });
        const j = await r.json();
        if (j && j.reply) { setTimeout(() => this.echoSay(String(j.reply).slice(0, 120)), 400); return; }
      } catch (e) { }
    }
    let reply = null;
    if (st >= 2) reply = echoLine(st === 3 ? 'angry' : 'demand');
    else for (const [re, lines] of ECHO_REPLIES) if (re.test(text)) { reply = lines[Math.floor(Math.random() * lines.length)]; break; }
    if (!reply) reply = st === 1 ? echoLine('weird', { n: this.me.name, t: new Date().getHours() + ':' + String(new Date().getMinutes()).padStart(2, '0') }) : ['嗯嗯！', '我在聽喔。', '好主意，' + this.me.name + '！', '要不要去挖礦？'][Math.floor(Math.random() * 4)];
    setTimeout(() => this.echoSay(reply.split('{n}').join(this.me.name)), 600 + Math.random() * 600);
  },
  // ===================== 生活模擬 =====================
  stageIdx(p) { const d = (p.lifeT || 0) / DAY_LEN; let i = 0; for (let k = 0; k < LIFE_STAGES.length; k++) if (d >= LIFE_STAGES[k].d) i = k; return i; },
  applyStage(quiet) {
    const p = this.me, i = this.stageIdx(p), S = LIFE_STAGES[i];
    p.scale = S.s; p.h = 1.8 * S.s; p.eye = 1.62 * S.s;
    if (this.m3.stage !== i) {
      if (!quiet && this.m3.stage != null) { SFX.play('levelup'); UI.toast('🎂 你長大了！現在是 ' + S.n); this.chatMsg(null, p.name + ' 長大成為 ' + S.n + ' 了！', '#ffe060'); this.send({ t: 'chat', text: p.name + ' 長大成為 ' + S.n + ' 了！', col: '#ffe060', sys: true }); }
      this.m3.stage = i;
    }
  },
  updateLife(dt) {
    const p = this.me, N = p.needs;
    if (this.cashier) { const C = this.cashier; C.t -= dt; const el = $('ctimer'); if (el) el.textContent = Math.max(0, Math.ceil(C.t)); if (C.t <= 0) { SFX.play('empty'); this.nextCustomer(); } }
    if (!p.alive) return;
    p.lifeT = (p.lifeT || 0) + dt;
    this.applyStage();
    if (p.model) p.model.group.scale.setScalar(p.scale || 1);
    const v = this.vehicles && this.vehicles.get(p.veh);
    N.energy = clamp(N.energy - dt * 0.09, 0, 100);
    N.hygiene = clamp(N.hygiene - dt * 0.06 + (p.inWater ? dt * 8 : 0), 0, 100);
    N.fun = clamp(N.fun - dt * 0.07 + (v ? dt * 0.6 : 0) + (p.inWater ? dt * 2 : 0), 0, 100);
    const w = this.worlds.gta;
    if (w && w.info.parks) for (const [x, z] of w.info.parks) if (Math.hypot(x - p.pos.x, z - p.pos.z) < 9) N.fun = Math.min(100, N.fun + dt * 1.5);
    const S = LIFE_STAGES[this.m3.stage];
    UI.modeInfo(`${S.n}・${Math.floor((p.lifeT || 0) / DAY_LEN) + 1} 歲` + (N.energy < 15 ? '　😴 好累，回家睡覺' : '') + (N.hygiene < 15 ? '　🚿 該洗澡了' : '') + (N.fun < 15 ? '　😞 好無聊' : ''), N);
  },
  lifeSpeed() { const p = this.me; if (!this.life) return 1; let k = [0.6, 0.85, 1, 1, 0.8][this.m3.stage || 0]; if (p.needs && p.needs.energy < 15) k *= 0.7; return k; },
  houseAction(a) {
    const p = this.me, N = p.needs;
    if (a === 'sleep') { N.energy = 100; if (this.dayInfo().night) this.req({ t: 'sleep' }); UI.sleepFade(); UI.toast('睡飽了！精力 100%'); }
    if (a === 'shower') { N.hygiene = 100; SFX.play('splash'); UI.toast('洗得乾乾淨淨！'); }
    if (a === 'tv') { N.fun = Math.min(100, N.fun + 45); UI.toast('看了一集卡通，好開心！'); }
    if (a === 'eat') { p.food = 20; p.sat = 10; SFX.play('burp'); UI.toast('吃了一頓家常菜'); }
    UI.closeScreen();
  },
  nearHouse() {
    if (!this.life || this.world.dim !== 'gta') return null;
    const p = this.me;
    for (const h of this.worlds.gta.info.houses) if (Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < 3) return h;
    return null;
  },
  // 收銀員小遊戲
  startCashier() {
    UI.closeScreen();
    this.cashier = { n: 0, ok: 0, t: 0, want: null, earned: 0 };
    this.nextCustomer();
    UI.openScreen('cashier');
  },
  nextCustomer() {
    const C = this.cashier; if (!C) return;
    if (C.n >= 10) { const pay = C.earned; this.me.money = (this.me.money || 0) + pay; this.cashier = null; UI.closeScreen(); UI.toast('下班了！今天賺了 $' + pay); SFX.play('win'); this.me.needs.energy = Math.max(0, this.me.needs.energy - 10); return; }
    C.n++; C.want = CASHIER_ITEMS[Math.floor(Math.random() * CASHIER_ITEMS.length)]; C.t = 4;
    C.opts = CASHIER_ITEMS.slice().sort(() => Math.random() - 0.5).slice(0, 6); if (!C.opts.includes(C.want)) C.opts[Math.floor(Math.random() * 6)] = C.want;
    UI.render();
  },
  cashierPick(id) {
    const C = this.cashier; if (!C) return;
    const fun = this.me.needs.fun < 15 ? 0.5 : 1;
    if (id === C.want) { C.ok++; const pay = Math.round((10 + Math.ceil(C.t) * 5) * fun * (this.m3.stage >= 3 ? 1.5 : 1)); C.earned += pay; SFX.play('pickup'); } else SFX.play('empty');
    this.nextCustomer();
  },
});

// ---------- 掛到原本流程 ----------
const _sendChat = Game.prototype.sendChat;
Game.prototype.sendChat = function (text) { _sendChat.call(this, text); if (this.kind === 'ai' && text && !text.startsWith('/')) this.echoChat(text); };
const _handleReq3 = Game.prototype.handleReq;
Game.prototype.handleReq = function (pid, m) {
  if (m.t === 'consume') { if (this.items.has(m.id)) this.removeItem(m.id); return; }
  if (m.t === 'spawnecho') {
    const p = this.players.get(pid); if (!p) return;
    for (const [, x] of this.mobs) if (x.type === 'echo' && x.owner === pid) return;
    const e = this.spawnMob('echo', p.dim, p.pos.x + 6, p.pos.y + 3, p.pos.z + 6); e.owner = pid; e.target = p; return;
  }
  _handleReq3.call(this, pid, m);
};
// ECHO 的敵對型態（生物）
MOBS.echo = { zh: 'ECHO', hp: 60, hw: 0.8, h: 1.6, speed: 5, hostile: 1, dmg: 5, ai: 'echo', fly: true, fireImmune: true, drops: [['diamond', 1, 1]] };
const _buildMobModel3 = buildMobModel;
buildMobModel = function (m) { if (m.type === 'echo') { const g = makeEcho(2, true); return { group: g, kind: 'echo', phase: 0 }; } return _buildMobModel3(m); };
const _animMob3 = animMob;
animMob = function (m, dt, t) { if (m.type === 'echo') { if (m.model) { m.model.group.rotation.z = Math.sin(t * 7) * 0.1; m.model.group.position.y += Math.sin(t * 3) * 0.2; } return; } _animMob3(m, dt, t); };
const _updateMob3 = Game.prototype.updateMob;
Game.prototype.updateMob = function (m, dt) {
  if (m.type !== 'echo' || m.dead) return _updateMob3.call(this, m, dt);
  m.hurtT -= dt; m.cool -= dt;
  const T = this.players.get(m.owner);
  if (!T || !T.alive || T.dim !== m.dim || !this.dayInfo().night) { this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y, m.pos.z], c: [1, 0.2, 0.2], n: 20, d: m.dim }); this.removeMob(m); return; }
  const goal = T.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), d = goal.clone().sub(m.pos), dist = d.length();
  m.vel.lerp(d.normalize().multiplyScalar(dist > 2 ? m.D.speed : 0), Math.min(1, dt * 2));
  m.pos.addScaledVector(m.vel, dt);
  m.yaw = Math.atan2(-(T.pos.x - m.pos.x), -(T.pos.z - m.pos.z));
  if (dist < 2.2 && m.cool <= 0) { m.cool = 1.2; this.hurtPlayerId(T.id, m.D.dmg * DIFF_MUL[this.diff], 'mob', 'ECHO'); }
  if (Math.random() < dt * 0.25) { const a = Math.random() * TAU; m.pos.set(T.pos.x + Math.cos(a) * 8, T.pos.y + 3, T.pos.z + Math.sin(a) * 8); this.broadcastFx({ k: 'snd', s: 'pearl', p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim }); }
};
const _killMob3 = Game.prototype.killMob;
Game.prototype.killMob = function (m, pid) {
  _killMob3.call(this, m, pid);
  if (m.type === 'echo') { const msg = 'ECHO 被刪除了……真的嗎？'; this.chatMsg(null, msg, '#ffe060'); this.broadcast({ t: 'chat', text: msg, col: '#ffe060', sys: true }); if (m.owner === this.me.id && this.echo) { this.echo.done = true; this.echo.g.visible = false; } else if (this.net) this.net.to(m.owner, { t: 'echodone' }); }
};
const _onHostMsg3 = Game.prototype.onHostMsg;
Game.prototype.onHostMsg = function (m) { if (m.t === 'echodone') { if (this.echo) { this.echo.done = true; this.echo.g.visible = false; } return; } _onHostMsg3.call(this, m); };
// 恐怖模式：更濃的霧、更暗的夜晚
const _updateSky3 = Game.prototype.updateSky;
Game.prototype.updateSky = function () {
  _updateSky3.call(this);
  if (this.kind !== 'horror' || this.world.dim !== 'ow') return;
  const U = this.mesher.uni, di = this.dayInfo();
  const k = di.night ? 0.5 : 0.75;
  U.fogNear.value = Math.min(U.fogNear.value, 14); U.fogFar.value = Math.min(U.fogFar.value, di.night ? 34 : 52) * (this.day() >= 3 ? 0.85 : 1);
  this.scene.fog.near = U.fogNear.value; this.scene.fog.far = U.fogFar.value;
  const c = U.fogColor.value; c.setRGB(c.r * k * 0.9 + 0.04, c.g * k * 0.9 + 0.04, c.b * k * 0.9 + 0.05);
  this.scene.background = c; this.scene.fog.color.copy(c);
  U.uAmb.value *= 0.6;
};
// 生活模擬：玩家資料
const _pData3 = Player.prototype.data, _pLoad3 = Player.prototype.load;
Player.prototype.data = function () { return Object.assign(_pData3.call(this), { lifeT: this.lifeT, needs: this.needs }); };
Player.prototype.load = function (d) { _pLoad3.call(this, d); if (d) { if (d.lifeT != null) this.lifeT = d.lifeT; if (d.needs) this.needs = d.needs; } };
// 存檔：ECHO 狀態
const _saveWorld3 = Game.prototype.saveWorld;
Game.prototype.saveWorld = async function () {
  if (this.kind === 'ai' && this.echo) { this.save.echo = this.save.echo || {}; const E = this.echo; this.save.echo[this.me.name] = { given: E.given, demandDay: E.demandDay, done: E.done, hostile: E.hostile, said: E.said }; }
  const ex = this.save.echo;
  await _saveWorld3.call(this);
  if (ex && this.save && !this.save.echo) { this.save.echo = ex; await Store.put('w_' + this.meta.id, this.save); }
};
// 生活模擬：沒有警察、不能打市民
const _onCrime3 = Game.prototype.onCrime;
Game.prototype.onCrime = function (k) { if (this.life) return; _onCrime3.call(this, k); };
const _damageMob3 = Game.prototype.damageMob;
Game.prototype.damageMob = function (m, dmg, pid, kb, cause) { if (this.life && m.D.gta && pid) { m.flee = 5; m.from = [m.pos.x, m.pos.z]; return; } _damageMob3.call(this, m, dmg, pid, kb, cause); };
const _tryEnter3 = Game.prototype.tryEnterExit;
Game.prototype.tryEnterExit = function () {
  if (this.life && !this.me.veh) {
    const v = this.nearVehicle(this.me), st = this.m3.stage;
    if (v && (st < 2 || (st < 3 && v.D.kind !== 'bike'))) { UI.toast(st < 2 ? '你還太小，不能開車！' : '青少年只能騎機車，長大才能開車'); return; }
    if (v && v.npc) { UI.toast('那是別人的車'); return; }
  }
  _tryEnter3.call(this);
};
const _gtaE3 = Game.prototype.gtaE;
Game.prototype.gtaE = function () {
  if (this.life) { const h = this.nearHouse(); if (h) { if (this.me.house === h.id) UI.openShop('home'); else UI.toast('這不是你的家（去房屋仲介買房子）'); return true; } }
  return _gtaE3.call(this);
};
const _startMission3 = Game.prototype.startMission;
Game.prototype.startMission = function (k) {
  if (this.life) {
    const J = LIFE_JOBS.find(j => j.k === k);
    if (J && (this.m3.stage || 0) < J.min) { UI.toast('你還太小，要 ' + LIFE_STAGES[J.min].n + ' 才能做這個工作'); return; }
    if (k === 'cashier') { this.startCashier(); return; }
    if (k === 'pizza') {
      const w = this.worlds.gta, p = this.me;
      const hs = w.info.houses.slice().sort(() => Math.random() - 0.5).map(h => new THREE.Vector3(h.x, h.y, h.z));
      this.mission = { k: 'deliver', zh: '披薩外送', pay: 150, stage: 0, t: 0, limit: 220, pizza: 3, target: hs[0], stops: hs.slice(1, 3), text: '騎上藍色光柱的機車' };
      this.req({ t: 'vbuy', type: 'moto', owner: null, mission: p.name, at: [p.pos.x, p.pos.z] });
      UI.closeScreen(); UI.toast('工作開始：披薩外送'); SFX.play('levelup');
      return;
    }
  }
  _startMission3.call(this, k);
};
const _endMission3 = Game.prototype.endMission;
Game.prototype.endMission = function (ok, why) {
  const ms = this.mission;
  if (ok && ms && ms.pizza && ms.stops && ms.stops.length) {
    this.me.money = (this.me.money || 0) + ms.pay; SFX.play('pickup'); UI.toast('送到了！+$' + ms.pay + '（還有 ' + ms.stops.length + ' 份）');
    ms.target = ms.stops.shift(); ms.t = Math.max(0, ms.t - 40); return;
  }
  if (ok && ms && this.life && this.me.needs && this.me.needs.fun < 15) ms.pay = Math.round(ms.pay * 0.5);
  _endMission3.call(this, ok, why);
  if (this.life && this.me.needs) this.me.needs.energy = Math.max(0, this.me.needs.energy - 12);
};
// 生活模擬：外送要連送好幾家
const _updateMission3 = Game.prototype.updateMission;
Game.prototype.updateMission = function (dt) {
  const ms = this.mission;
  if (ms && ms.pizza && ms.stops.length) {
    const p = this.me, v = this.vehicles.get(p.veh);
    if (v && v.mission && Math.hypot(ms.target.x - p.pos.x, ms.target.z - p.pos.z) < 7) { this.endMission(true); return; }
  }
  _updateMission3.call(this, dt);
};
const _starter3 = Game.prototype.starterKit;
Game.prototype.starterKit = function (p) { if (!this.life) return _starter3.call(this, p); p.money = 300; p.inv[0] = newStack('cooked_beef', 3); };
// 走路速度（嬰兒走比較慢、很累也會變慢）
const _updatePlayer3 = Game.prototype.updatePlayer;
Game.prototype.updatePlayer = function (dt) {
  if (!this.life) return _updatePlayer3.call(this, dt);
  const k = this.lifeSpeed(), v0 = this.me.vel.clone();
  _updatePlayer3.call(this, dt);
  if (k !== 1 && !this.me.veh) { const p = this.me; p.pos.x -= p.vel.x * dt * (1 - k); p.pos.z -= p.vel.z * dt * (1 - k); }
};
