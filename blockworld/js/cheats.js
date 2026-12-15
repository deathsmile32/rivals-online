'use strict';
// ===================== 作弊（遊戲規則）、座標與天數 =====================
const CHEATS = [
  ['day', '☀️ 永遠白天', '太陽不會下山（天數還是會增加）'],
  ['keepInv', '🎒 死亡保留物品欄', '死掉東西不會掉'],
  ['noHunger', '🍗 不會餓', '飽食度永遠是滿的'],
  ['god', '🛡️ 無敵', '不會受傷'],
  ['fly', '🕊️ 可以飛', '連按兩下跳開關飛行'],
  ['fastMine', '⛏️ 快速挖掘', '挖東西快很多'],
  ['peace', '🕊 和平（不生怪物）', '敵對生物不會出現'],
];
Object.assign(Game.prototype, {
  rule(k) { return !!(this.info && this.info.rules && this.info.rules[k]); },
  setRule(k, v) {
    if (!this.isHost) { UI.toast('只有房主可以改作弊設定'); return; }
    this.info.rules = Object.assign({}, this.info.rules || {}, { [k]: v });
    if (this.net) this.broadcast({ t: 'rules', r: this.info.rules });
    this.chatMsg(null, '作弊：' + CHEATS.find(c => c[0] === k)[1] + (v ? ' 開啟' : ' 關閉'), '#ffe060');
  },
  cheatAction(a) {
    const p = this.me;
    if (!this.isHost && a !== 'coords') { UI.toast('只有房主可以用作弊'); return; }
    if (a === 'noon') this.time = Math.floor(this.time / DAY_LEN) * DAY_LEN + DAY_LEN * 0.05;
    if (a === 'night') this.time = Math.floor(this.time / DAY_LEN) * DAY_LEN + DAY_LEN * 0.6;
    if (a === 'heal') { p.hp = 20; p.food = 20; p.sat = 10; p.air = 10; p.fireT = 0; }
    if (a === 'spawn') { this.respawnPos(p, true); }
    if (a === 'kit') {
      const kit = this.gunMode ? ['ak47', 'mag_rifle', 'mag_rifle', 'diamond_helmet', 'diamond_chestplate', 'diamond_leggings', 'diamond_boots', 'cooked_beef'] : ['diamond_sword', 'diamond_pickaxe', 'diamond_axe', 'diamond_shovel', 'bow', 'arrow', 'cooked_beef', 'torch', 'diamond_helmet', 'diamond_chestplate', 'diamond_leggings', 'diamond_boots'];
      for (const id of kit) if (IT[id]) { const s = newStack(id, IT[id].tool || IT[id].armor || IT[id].gun ? 1 : maxStack(id)); if (IT[id].gun) s.a = GUNS[id].mag; const slot = IT[id].armor; if (slot != null && typeof slot === 'number' && !p.armor[slot]) p.armor[slot] = s; else p.add(s); }
    }
    if (a === 'diamonds') p.add(newStack('diamond', 64));
    if (a === 'more') { const s = p.held(); if (s) s.n = maxStack(s.id); }
    if (a === 'money' && this.gta) { p.money = (p.money || 0) + 10000; }
    if (a !== 'spawn') SFX.play('levelup');
    if (this.net && (a === 'noon' || a === 'night')) this.broadcast({ t: 'chat', text: '時間已改變', col: '#ffe060', sys: true });
    UI.toast('完成！');
    Pause.cheats();
  },
  hudInfo() {
    const el = $('coords');
    if (!SET.coords || !this.me || UI.screen === 'x') { el.style.display = 'none'; return; }
    const p = this.me, f = p.look();
    const dir = Math.abs(f.x) > Math.abs(f.z) ? (f.x > 0 ? '東' : '西') : (f.z > 0 ? '南' : '北');
    const day = Math.floor(this.time / DAY_LEN) + 1, f2 = (this.time % DAY_LEN) / DAY_LEN;
    const hh = Math.floor((f2 * 24 + 6) % 24), mm = Math.floor((f2 * 24 * 60) % 60);
    const cx = this.world.info.center || 0;
    const t = `📍 ${Math.floor(p.pos.x - cx)}, ${Math.floor(p.pos.y)}, ${Math.floor(p.pos.z - cx)}　🧭 ${dir}　📅 第 ${day} 天 ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` + (this.kind !== 'island' && this.info.rules && Object.values(this.info.rules).some(Boolean) ? '　⚙️作弊中' : '');
    if (el._t !== t) { el._t = t; el.textContent = t; }
    el.style.display = 'block';
  },
});
const _dayInfo4 = Game.prototype.dayInfo;
Game.prototype.dayInfo = function () { if (this.rule('day')) return { f: 0.25, sunH: 1, light: 1, night: false }; return _dayInfo4.call(this); };
const _hurt4 = Game.prototype.hurtLocal;
Game.prototype.hurtLocal = function (dmg, cause, from, kb) { if (this.rule('god') && cause !== 'void') return; _hurt4.call(this, dmg, cause, from, kb); };
const _die4 = Game.prototype.die;
Game.prototype.die = function (cause, from) {
  if (!this.rule('keepInv') || this.creative) return _die4.call(this, cause, from);
  const p = this.me, inv = p.inv, armor = p.armor;
  p.inv = new Array(36).fill(null); p.armor = [null, null, null, null];
  _die4.call(this, cause, from);
  p.inv = inv; p.armor = armor;
};
const _upd4 = Game.prototype.update;
Game.prototype.update = function (dt) {
  _upd4.call(this, dt);
  if (!this.me) return;
  if (this.rule('noHunger')) { this.me.food = 20; this.me.sat = Math.max(this.me.sat, 5); }
  if (this.isHost && this.rule('peace')) for (const [, m] of this.mobs) if (m.D.hostile && !m.D.boss && !m.D.gta && m.type !== 'echo' && !m.dead) this.removeMob(m);
  this.hudInfo();
  const ow = this.worlds.ow;
  if (ow && ow.cols && (this._evT = (this._evT || 0) - dt) <= 0) { this._evT = 4; const pts = []; for (const [, p] of this.players) if (p.dim === 'ow') pts.push({ x: Math.floor(p.pos.x), z: Math.floor(p.pos.z) }); pts.push({ x: Math.floor(this.camera.position.x), z: Math.floor(this.camera.position.z) }); ow.evict(pts, (this.mesher ? this.mesher.dist : 6) + 5); }
};
const _onHost4 = Game.prototype.onHostMsg;
Game.prototype.onHostMsg = function (m) { if (m.t === 'rules') { this.info.rules = m.r; return; } _onHost4.call(this, m); };

// 暫停選單裡的作弊頁
Object.assign(Pause, {
  cheats() {
    if (!game) return;
    const R = game.info.rules || {}, host = game.isHost;
    let h = '<div class="pbox cheatbox"><h2>⚙️ 作弊／遊戲規則</h2>';
    if (!host) h += '<div class="sub">只有房主可以改作弊設定</div>';
    if (game.hardcore) h += '<div class="sub">極限模式開作弊也還是會刪世界喔</div>';
    h += '<div class="cheats">' + CHEATS.map(([k, n, d]) => `<label class="chk"><input type="checkbox" ${R[k] ? 'checked' : ''} ${host ? '' : 'disabled'} onchange="game.setRule('${k}',this.checked)"> <b>${n}</b> <small>${d}</small></label>`).join('') + '</div>';
    h += '<div class="cbtns">' + [['noon', '☀️ 變白天'], ['night', '🌙 變晚上'], ['heal', '❤️ 回滿血'], ['kit', '💎 鑽石裝備'], ['diamonds', '💎 64 顆鑽石'], ['more', '✋ 手上的東西變一整組'], ['spawn', '🏠 回出生點']].concat(game.gta ? [['money', '💵 +$10000']] : []).map(([a, n]) => `<button class="mc sm" ${host ? '' : 'disabled'} onclick="game.cheatAction('${a}')">${n}</button>`).join('') + '</div>';
    h += `<label class="chk"><input type="checkbox" ${SET.coords ? 'checked' : ''} onchange="Menu.setOpt('coords',this.checked)"> 📍 顯示座標和天數</label>`;
    h += '<button class="mc" onclick="Pause.closeCheats()">返回</button></div>';
    const el = $('pauseOpt'); el.innerHTML = h; el.classList.remove('hidden'); $('pause').classList.add('hidden');
  },
  closeCheats() { $('pauseOpt').classList.add('hidden'); $('pause').classList.remove('hidden'); },
});
