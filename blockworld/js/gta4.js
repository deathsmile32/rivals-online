'use strict';
// ===================== 第四版：大城市、國際機場（747）、學校、生活模擬目標 =====================
SHOP_ZH.school = '🏫 學校'; SHOP_ZH.mall = '🛍️ 百貨公司';
SHOP_ZH_LIFE.mall = '🛍️ 百貨公司';

// 舊存檔的城市是 256×256，換成 384×384 的位置
const _getWorld4 = Game.prototype.getWorld;
Game.prototype.getWorld = function (dim) {
  if (dim === 'gta' && !this.worlds.gta && this.isHost) {
    const S = this.save, I = this.info;
    if (!I.gta384) {
      const conv = i => { const x = i % 256, z = Math.floor(i / 256) % 256, y = Math.floor(i / 65536); return (y * 384 + z) * 384 + x; };
      const ch = S.changes && S.changes.gta;
      if (ch && ch.length) { const a = new Int32Array(ch.length); for (let k = 0; k < ch.length; k += 2) { a[k] = conv(ch[k]); a[k + 1] = ch[k + 1]; } S.changes.gta = a; }
      const tl = S.tiles && S.tiles.gta;
      if (tl) S.tiles.gta = tl.map(([i, o]) => [conv(i), o]);
      I.gta384 = true;
    }
  }
  return _getWorld4.call(this, dim);
};
const _initGTA4 = Game.prototype.initGTA;
Game.prototype.initGTA = function () {
  _initGTA4.call(this);
  const w = this.worlds.gta;
  if (this.isHost && w && w.info.airport.jumbo && ![...this.vehicles.values()].some(v => v.type === 'jumbo')) {
    const J = w.info.airport.jumbo; this.spawnVehicle('jumbo', 'gta', J[0], J[1] + 0.05, J[2], J[3]);
  }
  this.info.gta384 = true;
};
const _gtaReq4 = Game.prototype.gtaReq;
Game.prototype.gtaReq = function (pid, m) {
  if (m.t === 'vbuy' && m.type === 'jumbo') {
    const J = this.worlds.gta.info.airport.jumbo;
    for (const [, v] of this.vehicles) if (v.type === 'jumbo' && !v.driver && !v.owner && Math.hypot(v.pos.x - J[0], v.pos.z - J[2]) < 10) { this.removeVehicle(v); }
    const v = this.spawnVehicle('jumbo', 'gta', J[0], J[1] + 0.05, J[2], J[3]); v.owner = m.owner || null; return true;
  }
  return _gtaReq4.call(this, pid, m);
};
// 存檔時把 747 也存起來
const _save4 = Game.prototype.saveWorld;
Game.prototype.saveWorld = async function () {
  await _save4.call(this);
  if (this.gta && this.isHost && this.save) {
    const extra = [...this.vehicles.values()].filter(v => v.type === 'jumbo' && v.hp > 0 && !(this.save.vehicles || []).some(a => a[0] === 'jumbo' && Math.abs(a[1] - v.pos.x) < 0.1));
    if (extra.length) { this.save.vehicles = (this.save.vehicles || []).concat(extra.map(v => [v.type, +v.pos.x.toFixed(2), +v.pos.y.toFixed(2), +v.pos.z.toFixed(2), +v.yaw.toFixed(3), v.owner, v.color])); await Store.put('w_' + this.meta.id, this.save); }
  }
};

// ---------- 商店：學校、百貨公司、機場的 747 ----------
const _shopHTML4 = UI.shopHTML;
UI.shopHTML = function () {
  const g = game, p = g.me, t = this.shopType, money = p.money || 0;
  const row = (icon, name, desc, price, act) => `<div class="sitem${money >= price || g.creative ? '' : ' poor'}">${icon}<div class="sinfo"><b>${name}</b><span>${desc}</span></div><button class="mc sm green" onclick="${act}">${price ? '$' + price.toLocaleString() : '開始'}</button></div>`;
  if (t === 'mall') {
    let h = `<div class="shopmoney">你的錢：<b>$${Math.floor(money).toLocaleString()}</b></div><div class="shop">`;
    for (const [id, price] of LIFE_SHOP) if (IT[id]) h += row(`<img src="${itemIconURL(id)}">`, IT[id].zh, '', price, `game.buyItem('${id}',${price})`);
    return h + '</div>';
  }
  if (t === 'school') {
    let h = `<div class="shopmoney">你的錢：<b>$${Math.floor(money).toLocaleString()}</b></div><div class="shop">`;
    if (!g.life) return h + '<div class="sub">學校只有在「生活模擬」裡才能上課喔</div></div>';
    const st = g.m3.stage || 0;
    h += row('<span class="vicon">📚</span>', '上數學課', st < 1 ? '嬰兒還不能上學（小孩以上）' : '答對越多題，零用錢越多（每題 $15）', 0, "game.startSchool()");
    return h + '</div>';
  }
  let h = _shopHTML4.call(this);
  if (t === 'airport') {
    const extra = row('<span class="vicon">🛫</span>', '租波音 747', '停在國際機場的空橋旁邊（往南走，過了舊機場就到）', Math.round(VEH.jumbo.price / 80), "game.buyVehicle('jumbo',true)") + row('<span class="vicon">🛫</span>', '買波音 747', '屬於你的超大客機', VEH.jumbo.price, "game.buyVehicle('jumbo',false)");
    h = h.replace(/<\/div>$/, extra + '</div>');
  }
  return h;
};
const _gtaE4 = Game.prototype.gtaE;
Game.prototype.gtaE = function () {
  const s = this.nearShop();
  if (s && s.type === 'mall' && this.life) { UI.openShop('mall'); return true; }
  return _gtaE4.call(this);
};

// ---------- 學校（數學小遊戲） ----------
Object.assign(Game.prototype, {
  startSchool() {
    if ((this.m3.stage || 0) < 1) { UI.toast('嬰兒還不能上學'); return; }
    this.school = { n: 0, ok: 0, earned: 0 };
    this.nextQuestion();
    UI.openScreen('school');
  },
  nextQuestion() {
    const S = this.school; if (!S) return;
    if (S.n >= 8) {
      this.me.money = (this.me.money || 0) + S.earned;
      const st = this.lifeStats(); st.school = (st.school || 0) + S.earned;
      UI.closeScreen(); UI.toast(`下課了！答對 ${S.ok}／8 題，零用錢 +$${S.earned}`); SFX.play('win');
      this.me.needs.energy = Math.max(0, this.me.needs.energy - 8); this.school = null; return;
    }
    S.n++;
    const hard = (this.m3.stage || 0) >= 2;
    const a = 2 + Math.floor(Math.random() * (hard ? 40 : 12)), b = 2 + Math.floor(Math.random() * (hard ? 12 : 9));
    const op = Math.random() < 0.5 ? '+' : hard ? '×' : '-';
    const ans = op === '+' ? a + b : op === '×' ? a * b : Math.max(a, b) - Math.min(a, b);
    S.q = op === '-' ? `${Math.max(a, b)} − ${Math.min(a, b)}` : `${a} ${op} ${b}`; S.ans = ans;
    const opts = new Set([ans]); while (opts.size < 4) opts.add(Math.max(0, ans + Math.floor(Math.random() * 11) - 5));
    S.opts = [...opts].sort(() => Math.random() - 0.5);
    UI.render();
  },
  answerQ(v) {
    const S = this.school; if (!S) return;
    if (v === S.ans) { S.ok++; S.earned += 15; SFX.play('pickup'); } else { SFX.play('empty'); UI.toast('答案是 ' + S.ans); }
    this.nextQuestion();
  },
  lifeStats() { const p = this.me; if (!p.lifeStats) p.lifeStats = {}; return p.lifeStats; },
});
const _render4 = UI.render;
UI.render = function () {
  if (this.screen === 'school' && game && game.school) {
    const S = game.school;
    $('panel').innerHTML = `<div class="phead"><span>🏫 數學課</span><button class="mc sm" data-close>✕</button></div><div class="cash3"><div>第 ${S.n}／8 題　答對 ${S.ok} 題　零用錢 <b>$${S.earned}</b></div><div class="want" style="font-size:30px">${S.q} = ？</div><div class="qopts">${S.opts.map(o => `<button class="mc" onclick="game.answerQ(${o})">${o}</button>`).join('')}</div></div>`;
    return;
  }
  return _render4.call(this);
};
const _closeScreen4 = UI.closeScreen;
UI.closeScreen = function () { if (game && game.school && this.screen === 'school') game.school = null; return _closeScreen4.call(this); };

// ---------- 生活模擬：人生目標 ----------
const LIFE_GOALS = [
  { t: '🎈 去公園玩一下', h: '跟著綠色光柱走到公園', go: g => g.nearestPark(), done: (g, p, s) => s.park, pay: 50 },
  { t: '🎂 長大成小孩', h: '到處逛逛、玩一玩，時間到就會長大', done: g => g.m3.stage >= 1, pay: 50 },
  { t: '🏫 去學校上課', h: '到學校門口按 E 上數學課，賺零用錢', go: g => g.shopPos('school'), done: (g, p, s) => (s.school || 0) > 0, pay: 100 },
  { t: '🛒 去超市買東西', h: '到超市按 E 買任何一樣東西', go: g => g.shopPos('gun'), done: (g, p, s) => s.bought, pay: 50 },
  { t: '🧑 長大成青少年', h: '多上幾次課存錢，時間到就會長大', done: g => g.m3.stage >= 2, pay: 100 },
  { t: '🍕 做一次披薩外送', h: '到 💼 找工作，選披薩外送，騎機車送到三戶人家', go: g => g.shopPos('mission'), done: (g, p, s) => s.pizza, pay: 300 },
  { t: '💰 存到 $20,000', h: '一直打工：披薩外送、超商店員、上課都能賺錢', done: (g, p) => (p.money || 0) >= 20000 || p.house != null, pay: 500 },
  { t: '🏠 買一間房子', h: '到 🏠 房屋仲介買房子', go: g => g.shopPos('estate'), done: (g, p) => p.house != null, pay: 1000 },
  { t: '🛏️ 在自己家睡一覺', h: '走到你家門口按 E，選睡覺', go: g => g.myHousePos(), done: (g, p, s) => s.slept, pay: 200 },
  { t: '🧔 長大成大人', h: '大人才能開車', done: g => g.m3.stage >= 3, pay: 500 },
  { t: '🚗 買一台車', h: '到 🚗 車行買一台車', go: g => g.shopPos('cars'), done: (g, p, s) => s.car, pay: 500 },
  { t: '🚕 當一次計程車司機', h: '到 💼 找工作，選計程車司機', go: g => g.shopPos('mission'), done: (g, p, s) => s.taxi, pay: 800 },
  { t: '✈️ 開波音 747 飛上天', h: '到 ✈️ 機場服務租 747，到南邊的國際機場起飛', go: g => g.jumboPos(), done: (g, p, s) => s.flew, pay: 3000 },
  { t: '🏖️ 買海邊豪宅', h: '存到 $120,000，到房屋仲介買海邊豪宅', go: g => g.shopPos('estate'), done: (g, p) => { const h = g.worlds.gta.info.houses.find(x => x.id === p.house); return h && h.name === '海邊豪宅'; }, pay: 10000 },
];
Object.assign(Game.prototype, {
  shopPos(type) { const w = this.worlds.gta, p = this.me; let best = null, bd = 1e9; for (const s of w.info.shops) if (s.type === type) { const d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); if (d < bd) { bd = d; best = s; } } return best && new THREE.Vector3(best.x, best.y, best.z); },
  nearestPark() { const p = this.me; let best = null, bd = 1e9; for (const [x, z] of this.worlds.gta.info.parks) { const d = Math.hypot(x - p.pos.x, z - p.pos.z); if (d < bd) { bd = d; best = [x, z]; } } return best && new THREE.Vector3(best[0], CITY_G, best[1]); },
  myHousePos() { const h = this.worlds.gta.info.houses.find(x => x.id === this.me.house); return h && new THREE.Vector3(h.x, h.y, h.z); },
  jumboPos() { for (const [, v] of this.vehicles) if (v.type === 'jumbo') return v.pos.clone(); const J = this.worlds.gta.info.airport.jumbo; return new THREE.Vector3(J[0], J[1], J[2]); },
  updateGoals(dt) {
    const p = this.me, s = this.lifeStats();
    if (p.lifeGoal == null) p.lifeGoal = 0;
    // 記錄做過的事
    if (this.worlds.gta.info.parks.some(([x, z]) => Math.hypot(x - p.pos.x, z - p.pos.z) < 9)) s.park = 1;
    const v = this.vehicles.get(p.veh);
    if (v && v.type === 'jumbo' && !v.onGround && v.pos.y > CITY_G + 8) s.flew = 1;
    let G = LIFE_GOALS[p.lifeGoal];
    while (G && G.done(this, p, s)) {
      p.money = (p.money || 0) + G.pay;
      UI.toast('🎯 目標完成：' + G.t.slice(G.t.indexOf(' ') + 1) + '　+$' + G.pay); SFX.play('levelup');
      this.chatMsg(null, '🎯 人生目標完成：' + G.t + '（獎勵 $' + G.pay + '）', '#80ffd0');
      p.lifeGoal++; G = LIFE_GOALS[p.lifeGoal];
    }
    const el = $('goal');
    if (!G) { el.innerHTML = '<b>🎉 所有人生目標都完成了！</b><span>你是方塊城市的人生贏家</span>'; el.style.display = 'block'; if (this._gbeam) this._gbeam.visible = false; return; }
    const tgt = G.go && G.go(this);
    const dist = tgt ? Math.round(Math.hypot(tgt.x - p.pos.x, tgt.z - p.pos.z)) : null;
    const html = `<small>人生目標 ${p.lifeGoal + 1}／${LIFE_GOALS.length}</small><b>${G.t}</b><span>${G.h}${dist != null ? '（' + dist + ' 格，跟著綠色光柱）' : ''}</span><small>完成獎勵 $${G.pay}</small>`;
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
    el.style.display = 'block';
    // 綠色光柱（有工作任務時讓給任務的黃色光柱）
    if (!this._gbeam) { this._gbeam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 70, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x40ff80, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.scene.add(this._gbeam); }
    this._gbeam.visible = !!tgt && !this.mission && this.world.dim === 'gta' && dist > 4;
    if (tgt) this._gbeam.position.set(tgt.x, tgt.y + 35, tgt.z);
  },
});
const _updLife4 = Game.prototype.updateLife;
Game.prototype.updateLife = function (dt) { _updLife4.call(this, dt); if (this.worlds.gta) this.updateGoals(dt); };
const _upd4b = Game.prototype.update;
Game.prototype.update = function (dt) { _upd4b.call(this, dt); if (!this.life) { const el = $('goal'); if (el.style.display !== 'none') el.style.display = 'none'; } };
// 記錄：買東西、買車、睡覺、外送、計程車
const _buyItem4 = Game.prototype.buyItem;
Game.prototype.buyItem = function (id, price) { const m0 = this.me.money; _buyItem4.call(this, id, price); if (this.me.money !== m0 || this.creative) this.lifeStats().bought = 1; };
const _buyVeh4 = Game.prototype.buyVehicle;
Game.prototype.buyVehicle = function (type, rent) { const m0 = this.me.money; _buyVeh4.call(this, type, rent); if ((this.me.money !== m0 || this.creative) && !rent && VEH[type].kind === 'car') this.lifeStats().car = 1; };
const _house4 = Game.prototype.houseAction;
Game.prototype.houseAction = function (a) { if (a === 'sleep') this.lifeStats().slept = 1; _house4.call(this, a); };
const _endMission4 = Game.prototype.endMission;
Game.prototype.endMission = function (ok, why) {
  const ms = this.mission;
  if (ok && ms && this.life) { if (ms.pizza && (!ms.stops || !ms.stops.length)) this.lifeStats().pizza = 1; if (ms.k === 'taxi') this.lifeStats().taxi = 1; }
  _endMission4.call(this, ok, why);
};
const _pData4 = Player.prototype.data, _pLoad4 = Player.prototype.load;
Player.prototype.data = function () { return Object.assign(_pData4.call(this), { lifeGoal: this.lifeGoal, lifeStats: this.lifeStats }); };
Player.prototype.load = function (d) { _pLoad4.call(this, d); if (d) { if (d.lifeGoal != null) this.lifeGoal = d.lifeGoal; if (d.lifeStats) this.lifeStats = d.lifeStats; } };
