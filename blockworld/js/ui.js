'use strict';
// ===================== 介面：HUD、物品欄、合成 =====================
const ICON_PAT = {
  heart: ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
  food: ['....XX.', '...XXXX', '..XXXXX', '.XXXXX.', 'XXXX...', 'XX.....', 'X......'],
  armor: ['XX...XX', 'XXXXXXX', '.XXXXX.', '.XXXXX.', '.XXXXX.', '..XXX..'],
  bubble: ['.XXXX.', 'XX..XX', 'X....X', 'X....X', 'XX..XX', '.XXXX.'],
};
const hudIconCache = {};
function hudIcon(kind, state) {
  const k = kind + state;
  if (hudIconCache[k]) return hudIconCache[k];
  const pat = ICON_PAT[kind], w = pat[0].length, h = pat.length, S = 3;
  const cv = document.createElement('canvas'); cv.width = (w + 2) * S; cv.height = (h + 2) * S;
  const c = cv.getContext('2d');
  const col = {
    heart: ['#3a0b0b', '#e8262a', '#ff8a8a'], food: ['#2a1a0c', '#b8722c', '#e8c07a'], armor: ['#222', '#c8c8d0', '#fff'], bubble: ['#123', '#6ac8ff', '#fff'],
  }[kind];
  pat.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== 'X') return;
    c.fillStyle = '#000'; c.fillRect(x * S, y * S, S * 3, S * 3);
  }));
  pat.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== 'X') return;
    let f = col[1];
    if (state === 'empty') f = col[0];
    if (state === 'half' && x >= w / 2) f = col[0];
    if (state !== 'empty' && y === 1 && x <= 2 && !(state === 'half' && x >= w / 2)) f = col[2];
    c.fillStyle = f; c.fillRect((x + 1) * S, (y + 1) * S, S, S);
  }));
  return (hudIconCache[k] = cv.toDataURL());
}

const UI = {
  screen: null, cursor: null, tilePos: null, chatOpen: false, portalFx: 0, oneMode: false, quickMode: false,
  grid2: new Array(4).fill(null), grid3: new Array(9).fill(null), smith: [null, null, null], creTab: 'all', bookTab: 'all',
  toast(msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(this._tt); this._tt = setTimeout(() => el.classList.remove('show'), 1800);
  },
  hitmarker(head) { const el = $('hitmark'); el.className = head ? 'show head' : 'show'; clearTimeout(this._hm); this._hm = setTimeout(() => el.className = '', 140); },
  sleepFade() { const el = $('sleepfade'); el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2500); },
  // ---------- 每幀 HUD ----------
  update(dt) {
    const g = game; if (!g) return;
    const p = g.me;
    // 生命、飢餓、盔甲、氧氣
    const surv = !g.creative && !p.spectator;
    $('stats').style.display = surv ? '' : 'none';
    if (surv) {
      const key = Math.ceil(p.hp) + '|' + p.food + '|' + p.armorPts() + '|' + Math.ceil(p.air) + '|' + (p.headWater ? 1 : 0);
      if (key !== this._sk) {
        this._sk = key;
        let h = '';
        for (let i = 0; i < 10; i++) h += `<img src="${hudIcon('heart', p.hp >= i * 2 + 2 ? 'full' : p.hp >= i * 2 + 1 ? 'half' : 'empty')}">`;
        $('hearts').innerHTML = h;
        let f = '';
        for (let i = 9; i >= 0; i--) f += `<img src="${hudIcon('food', p.food >= i * 2 + 2 ? 'full' : p.food >= i * 2 + 1 ? 'half' : 'empty')}">`;
        $('food').innerHTML = f;
        const ap = p.armorPts();
        let a = '';
        if (ap > 0) for (let i = 0; i < 10; i++) a += `<img src="${hudIcon('armor', ap >= i * 2 + 2 ? 'full' : ap >= i * 2 + 1 ? 'half' : 'empty')}">`;
        $('armorbar').innerHTML = a;
        let b = '';
        if (p.headWater || p.air < 10) for (let i = 9; i >= 0; i--) b += `<img src="${hudIcon('bubble', p.air >= i + 1 ? 'full' : 'empty')}">`;
        $('air').innerHTML = b;
      }
      $('hearts').classList.toggle('low', p.hp <= 4);
    }
    // 快捷欄
    const hk = p.inv.slice(0, 9).map(s => s ? s.id + s.n + '/' + (s.d || 0) + '/' + (s.a != null ? s.a : '') : '').join(',') + '|' + p.sel;
    if (hk !== this._hk) {
      this._hk = hk;
      let h = '';
      for (let i = 0; i < 9; i++) h += `<div class="slot${i === p.sel ? ' sel' : ''}" data-i="${i}">${this.stackHTML(p.inv[i])}</div>`;
      $('hotbar').innerHTML = h;
      const st = p.held();
      $('itemName').textContent = st ? stackName(st) : '';
      $('itemName').classList.remove('fade'); void $('itemName').offsetWidth; $('itemName').classList.add('fade');
    }
    // 子彈
    const st = p.held(), G = st && GUNS[st.id];
    if (G && !p.veh) {
      const res = g.creative ? '∞' : p.count(G.ammo);
      $('ammo').style.display = 'block';
      $('ammo').innerHTML = `<div class="big">${st.a}<span>/${G.mag}</span></div><div class="mode">${MODE_ZH[G.modes[st.m || 0]]}</div><div class="res">備用 ${IT[G.ammo].zh.replace(/（.*）/, '')} × ${res}</div>` + (g.gun.reload > 0 ? `<div class="rl"><i style="width:${(1 - g.gun.reload / g.gun.reloadMax) * 100}%"></i></div>` : '') + `<div class="dur">耐用 ${G.dur - (st.d || 0)}/${G.dur}</div>`;
    } else $('ammo').style.display = 'none';
    // 狙擊鏡
    $('scope').style.display = g.gun.ads && G && G.scope && g.view === 0 ? 'block' : 'none';
    $('crosshair').style.display = (g.gun.ads && G && G.scope) || g.view !== 0 || p.veh ? 'none' : '';
    $('crosshair').classList.toggle('gun', !!G && !g.gun.ads);
    // 弓
    // Boss 血條
    let boss = null;
    for (const [, m] of g.mobs) if (m.type === 'dragon' && m.dim === g.world.dim) boss = m;
    $('boss').style.display = boss ? 'block' : 'none';
    if (boss) $('bossfill').style.width = Math.max(0, boss.hp / 200 * 100) + '%';
    // 受傷、傳送門
    $('hurt').style.opacity = g.dmgFlash > 0 ? g.dmgFlash * 1.5 : (surv && p.hp <= 4 ? 0.25 + Math.sin(g.t * 6) * 0.1 : 0);
    $('portalfx').style.opacity = this.portalFx * 0.8;
    $('loading').style.display = g.loadingT > 0.3 ? 'flex' : 'none';
    $('firefx').style.display = p.fireT > 0 && surv ? 'block' : 'none';
    // 除錯資訊
    if (this.debug || SET.fps) {
      this._fc = (this._fc || 0) + 1; this._ft = (this._ft || 0) + dt;
      if (this._ft > 0.5) { this._fps = Math.round(this._fc / this._ft); this._fc = 0; this._ft = 0; }
      $('debug').style.display = 'block';
      $('debug').textContent = this.debug ? `FPS ${this._fps || 0}　${DIM_ZH[g.world.dim]}　XYZ ${p.pos.x.toFixed(1)} / ${p.pos.y.toFixed(1)} / ${p.pos.z.toFixed(1)}　生物 ${g.mobs.size}　掉落物 ${g.items.size}　區塊 ${g.mesher.meshes.size}　第 ${Math.floor(g.time / DAY_LEN) + 1} 天` : `FPS ${this._fps || 0}`;
    } else $('debug').style.display = 'none';
    this.updateGTAHud(g);
    if (g.kind !== 'oneblock' && g.kind !== 'life') $('modeinfo').style.display = 'none';
    // 聊天淡出
    const now = performance.now();
    document.querySelectorAll('#chatlog .msg').forEach(el => el.classList.toggle('old', !this.chatOpen && now - (+el.dataset.t) > 9000));
    // 暫停按鈕顯示房號
    if (this.screen === 'creative' || this.screen) { /* 開著畫面 */ }
  },
  stackHTML(s) {
    if (!s) return '';
    const D = IT[s.id];
    let h = `<img src="${itemIconURL(s.id)}" draggable="false">`;
    if (s.n > 1) h += `<b>${s.n}</b>`;
    if (D && D.dur && s.d > 0) { const f = 1 - s.d / D.dur; h += `<i class="dur"><i style="width:${f * 100}%;background:hsl(${f * 120},90%,45%)"></i></i>`; }
    if (D && D.gun) h += `<em>${s.a}</em>`;
    return h;
  },
  // ---------- 聊天 ----------
  renderChat() {
    if (!game) return;
    const el = $('chatlog');
    el.innerHTML = game.chat.slice(-10).map(c => `<div class="msg" data-t="${c.t}" style="${c.col ? 'color:' + c.col : ''}">${c.name ? '&lt;' + escapeHtml(c.name) + '&gt; ' : ''}${escapeHtml(c.text)}</div>`).join('');
  },
  openChat() {
    if (!game || this.screen) return;
    this.chatOpen = true; $('chatin').style.display = 'block'; $('chatin').value = ''; setTimeout(() => $('chatin').focus(), 0);
    if (document.pointerLockElement) document.exitPointerLock();
    game.input.keys = {};
  },
  closeChat(send) {
    if (send && game) game.sendChat($('chatin').value);
    this.chatOpen = false; $('chatin').style.display = 'none'; $('chatin').blur();
    if (!TOUCH) requestLock();
  },
  // ---------- 死亡、通關 ----------
  showDeath(text, kind) {
    const el = $('death'); el.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
    $('deathText').textContent = text;
    let b = '';
    if (kind === 'respawn') b = '<button class="mc" onclick="game.respawn();requestLock()">重生</button>';
    else if (kind === 'spectate') b = '<div class="sub">極限模式：你沒有床，不能重生了</div><button class="mc" onclick="game.spectate();requestLock()">旁觀</button>';
    else b = '<div class="sub">極限模式：你沒有床，這個世界已經被刪除了</div>';
    b += '<button class="mc" onclick="toMenu()">回到主選單</button>';
    $('deathBtns').innerHTML = b;
    $('deathTitle').textContent = kind === 'respawn' ? '你死了！' : '遊戲結束！';
  },
  hideDeath() { $('death').classList.add('hidden'); },
  showCredits() {
    const el = $('credits'); el.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
    SFX.play('win');
    el.querySelector('.roll').style.animation = 'none'; void el.offsetWidth; el.querySelector('.roll').style.animation = '';
  },
  hideCredits() { $('credits').classList.add('hidden'); requestLock(); },

  // ===================== 物品欄畫面 =====================
  openScreen(kind, pos) {
    if (!game) return;
    if (kind === 'inv' && game.creative) kind = 'creative';
    this.screen = kind; this.tilePos = pos || null;
    if (document.pointerLockElement) document.exitPointerLock();
    game.input.keys = {}; game.input.mouseL = game.input.mouseR = false;
    $('screen').classList.remove('hidden');
    this.render();
    SFX.play('click');
  },
  closeScreen() {
    if (!this.screen || !game) return;
    if (game.cashier) game.cashier = null;
    const p = game.me;
    const back = [...this.grid2, ...this.grid3, ...this.smith, this.cursor];
    this.grid2.fill(null); this.grid3.fill(null); this.smith = [null, null, null]; this.cursor = null;
    for (const s of back) if (s) { const left = p.add(s); if (left) game.req({ t: 'drop', s: Object.assign({}, s, { n: left }), d: game.world.dim, p: [p.pos.x, p.pos.y + 1.3, p.pos.z], v: [p.look().x * 3, 2, p.look().z * 3] }); }
    if (this.tilePos && !game.isHost) game.send({ t: 'close', d: this.tilePos.dim, x: this.tilePos.x, y: this.tilePos.y, z: this.tilePos.z });
    this.screen = null; this.tilePos = null;
    $('screen').classList.add('hidden');
    $('cursor').innerHTML = '';
    requestLock();
  },
  tile() { if (!this.tilePos || !game) return null; const w = game.worlds[this.tilePos.dim]; return w && w.tiles.get(w.idx(this.tilePos.x, this.tilePos.y, this.tilePos.z)); },
  getSlot(ref) {
    const [k, i] = ref.split(':'), p = game.me, n = +i;
    switch (k) {
      case 'inv': return p.inv[n];
      case 'arm': return p.armor[n];
      case 'cg': return (this.screen === 'craft' ? this.grid3 : this.grid2)[n];
      case 'ch': { const t = this.tile(); return t && t.items ? t.items[n] : null; }
      case 'fu': { const t = this.tile(); return t && t.slots ? t.slots[n] : null; }
      case 'sm': return this.smith[n];
    }
    return null;
  },
  setSlot(ref, s) {
    if (s && s.n <= 0) s = null;
    const [k, i] = ref.split(':'), p = game.me, n = +i;
    switch (k) {
      case 'inv': p.inv[n] = s; break;
      case 'arm': p.armor[n] = s; break;
      case 'cg': (this.screen === 'craft' ? this.grid3 : this.grid2)[n] = s; break;
      case 'ch': { const t = this.tile(); if (t) { t.items[n] = s; game.tileChanged(this.tilePos); } break; }
      case 'fu': { const t = this.tile(); if (t) { t.slots[n] = s; game.tileChanged(this.tilePos); } break; }
      case 'sm': this.smith[n] = s; break;
    }
  },
  allowed(ref, s) {
    if (!s) return true;
    const [k, i] = ref.split(':');
    if (k === 'arm') return IT[s.id].armor === +i;
    if (k === 'fu' && +i === 1) return fuelValue(s.id) > 0;
    if (k === 'fu' && +i === 2) return false;
    if (k === 'sm') { if (+i === 0) return s.id.endsWith('_template'); if (+i === 2) return s.id === 'diamond'; return !!IT[s.id].gun; }
    return true;
  },
  clickSlot(ref, right, shift) {
    if (this.oneMode) right = !right ? true : right;
    if (this.quickMode) shift = true;
    if (ref === 'co') { this.takeCraft(shift); return; }
    if (ref === 'so') { this.takeSmith(shift); return; }
    if (ref.startsWith('cr:')) { this.takeCreative(ref.slice(3), right); return; }
    if (ref === 'trash') { this.cursor = null; this.render(); return; }
    const cur = this.cursor, s = this.getSlot(ref);
    if (ref === 'fu:2') { // 熔爐輸出：只能拿
      if (!s) return;
      if (shift) { const left = game.me.add(s); this.setSlot(ref, left ? Object.assign({}, s, { n: left }) : null); }
      else if (!cur) { this.cursor = s; this.setSlot(ref, null); }
      else if (sameKind(cur, s) && cur.n + s.n <= maxStack(s.id)) { cur.n += s.n; this.setSlot(ref, null); }
      SFX.play('click'); this.render(); return;
    }
    if (shift && s) { this.quickMove(ref, s); this.render(); return; }
    if (!cur) {
      if (!s) return;
      if (right) { const half = Math.ceil(s.n / 2); this.cursor = Object.assign({}, s, { n: half }); s.n -= half; this.setSlot(ref, s.n > 0 ? s : null); }
      else { this.cursor = s; this.setSlot(ref, null); }
    } else {
      if (!this.allowed(ref, cur)) return;
      if (!s) {
        if (right) { this.setSlot(ref, Object.assign({}, cur, { n: 1 })); cur.n--; if (cur.n <= 0) this.cursor = null; }
        else { this.setSlot(ref, cur); this.cursor = null; }
      } else if (sameKind(cur, s)) {
        const ms = maxStack(s.id);
        if (right) { if (s.n < ms) { s.n++; cur.n--; if (cur.n <= 0) this.cursor = null; this.setSlot(ref, s); } }
        else { const k = Math.min(cur.n, ms - s.n); s.n += k; cur.n -= k; if (cur.n <= 0) this.cursor = null; this.setSlot(ref, s); }
      } else { this.setSlot(ref, cur); this.cursor = s; }
    }
    SFX.play('click', 0.5);
    this.render();
  },
  dragOK(ref) {
    if (!/^(inv|cg|ch|fu|sm|arm):/.test(ref) || ref === 'fu:2') return false;
    const cur = this.cursor; if (!cur) return false;
    const s = this.getSlot(ref);
    return this.allowed(ref, cur) && (!s || (sameKind(cur, s) && s.n < maxStack(s.id)));
  },
  dropOne(ref) {
    const cur = this.cursor; if (!cur || !this.dragOK(ref)) return;
    const s = this.getSlot(ref);
    if (s) { s.n++; this.setSlot(ref, s); } else this.setSlot(ref, Object.assign({}, cur, { n: 1 }));
    cur.n--; if (cur.n <= 0) this.cursor = null;
    SFX.play('click', 0.35); this.render();
  },
  quickMove(ref, s) {
    const p = game.me, [k, i] = ref.split(':'), n = +i;
    const intoInv = (st, from, to) => {
      const ms = maxStack(st.id);
      if (!IT[st.id].dur) for (let j = from; j < to && st.n > 0; j++) { const t = p.inv[j]; if (t && t.id === st.id && t.n < ms) { const q = Math.min(st.n, ms - t.n); t.n += q; st.n -= q; } }
      for (let j = from; j < to && st.n > 0; j++) if (!p.inv[j]) { p.inv[j] = Object.assign({}, st); st.n = 0; }
      return st.n;
    };
    if (k === 'inv') {
      const D = IT[s.id];
      if (this.screen === 'chest') {
        const t = this.tile(); if (!t) return;
        const ms = maxStack(s.id);
        if (!D.dur) for (let j = 0; j < 27 && s.n > 0; j++) { const c = t.items[j]; if (c && c.id === s.id && c.n < ms) { const q = Math.min(s.n, ms - c.n); c.n += q; s.n -= q; } }
        for (let j = 0; j < 27 && s.n > 0; j++) if (!t.items[j]) { t.items[j] = Object.assign({}, s); s.n = 0; }
        p.inv[n] = s.n > 0 ? s : null; game.tileChanged(this.tilePos); return;
      }
      if (this.screen === 'furnace') {
        const t = this.tile(); if (!t) return;
        const slot = smeltResult(s.id, game.gunMode) ? 0 : fuelValue(s.id) ? 1 : -1;
        if (slot < 0) return;
        const c = t.slots[slot];
        if (!c) { t.slots[slot] = s; p.inv[n] = null; }
        else if (c.id === s.id) { const q = Math.min(s.n, maxStack(s.id) - c.n); c.n += q; s.n -= q; p.inv[n] = s.n > 0 ? s : null; }
        game.tileChanged(this.tilePos); return;
      }
      if (this.screen === 'smith') {
        const slot = s.id.endsWith('_template') ? 0 : D.gun ? 1 : s.id === 'diamond' ? 2 : -1;
        if (slot >= 0 && !this.smith[slot]) { this.smith[slot] = Object.assign({}, s, { n: 1 }); s.n--; p.inv[n] = s.n > 0 ? s : null; }
        return;
      }
      if (D.armor != null && !p.armor[D.armor]) { p.armor[D.armor] = s; p.inv[n] = null; return; }
      // 快捷欄 ↔ 背包
      const left = n < 9 ? intoInv(s, 9, 36) : intoInv(s, 0, 9);
      p.inv[n] = left > 0 ? s : null;
      return;
    }
    // 從容器或合成格移到物品欄
    const left = intoInv(s, 9, 36) && intoInv(s, 0, 9);
    this.setSlot(ref, left > 0 ? s : null);
  },
  // ---- 合成 ----
  craftGrid() { return this.screen === 'craft' ? this.grid3 : this.grid2; },
  craftResult() {
    const g = this.craftGrid(), w = this.screen === 'craft' ? 3 : 2;
    return matchRecipe(g.map(s => s && s.id), w, game.gunMode);
  },
  takeCraft(shift) {
    let r = this.craftResult(); if (!r) return;
    const p = game.me;
    let times = 0;
    do {
      const out = newStack(r.out, r.n);
      if (shift) { if (!game.canFit(out)) break; p.add(out); }
      else {
        if (this.cursor && !(sameKind(this.cursor, out) && this.cursor.n + out.n <= maxStack(out.id))) break;
        if (this.cursor) this.cursor.n += out.n; else this.cursor = out;
      }
      const g = this.craftGrid();
      for (let i = 0; i < g.length; i++) if (g[i]) { g[i].n--; if (g[i].n <= 0) g[i] = null; }
      times++;
      r = shift ? this.craftResult() : null;
    } while (shift && r && times < 64);
    if (times) SFX.play('craft');
    this.render();
  },
  // 配方書：一鍵合成
  bookCraft(ri, all) {
    const r = RECIPES[ri], p = game.me;
    let times = 0;
    while (times < (all ? 64 : 1)) {
      const needs = recipeNeeds(r);
      // 檢查材料
      const use = [];
      let ok = true;
      for (const nd of needs) {
        let left = nd.n;
        const opts = Array.isArray(nd.k) ? nd.k : [nd.k];
        for (const id of opts) { const have = p.count(id) - use.filter(u => u[0] === id).reduce((a, u) => a + u[1], 0); const q = Math.min(have, left); if (q > 0) { use.push([id, q]); left -= q; } if (!left) break; }
        if (left) { ok = false; break; }
      }
      if (!ok) { if (!times) { UI.toast('材料不夠'); SFX.play('empty'); } break; }
      const out = newStack(r.out, r.n);
      for (const [id, q] of use) p.remove(id, q);
      const left = p.add(out);
      if (left) game.req({ t: 'drop', s: Object.assign({}, out, { n: left }), d: game.world.dim, p: [p.pos.x, p.pos.y + 1.3, p.pos.z], v: [0, 1, 0] });
      times++;
    }
    if (times) { SFX.play('craft'); this.toast('做好了：' + IT[r.out].zh + (r.n * times > 1 ? ' × ' + r.n * times : '')); }
    this.render();
  },
  takeSmith(shift) {
    const [tpl, base, add] = this.smith;
    const r = tpl && base && add && SMITHING.find(s => s.tpl === tpl.id && s.base === base.id && s.add === add.id);
    if (!r || this.cursor) return;
    const out = newStack(r.out);
    if (shift) { if (!game.canFit(out)) return; game.me.add(out); } else this.cursor = out;
    this.smith = [null, null, null];
    SFX.play('craft');
    this.toast('鍛造完成：' + IT[r.out].zh);
    this.render();
  },
  takeCreative(id, right) {
    if (this.cursor) { this.cursor = null; this.render(); return; }
    this.cursor = newStack(id, right ? 1 : maxStack(id));
    if (IT[id].gun) this.cursor.a = GUNS[id].mag;
    this.render();
  },
  // ---- 畫出畫面 ----
  slotHTML(ref, s, cls) { return `<div class="slot ${cls || ''}" data-s="${ref}">${this.stackHTML(s)}</div>`; },
  invHTML() {
    const p = game.me;
    let h = '<div class="sec">物品欄</div><div class="grid g9">';
    for (let i = 9; i < 36; i++) h += this.slotHTML('inv:' + i, p.inv[i]);
    h += '</div><div class="grid g9 hb">';
    for (let i = 0; i < 9; i++) h += this.slotHTML('inv:' + i, p.inv[i]);
    return h + '</div>';
  },
  bookHTML(size) {
    const p = game.me;
    const tabs = [['all', '全部'], ['tool', '工具'], ['combat', game.gunMode ? '槍械' : '戰鬥'], ['build', '方塊'], ['other', '其他']];
    let h = '<div class="book"><div class="sec">配方書 <small>點一下就能做（按住 Shift 做最多）</small></div><div class="tabs">';
    for (const [k, n] of tabs) h += `<button class="${this.bookTab === k ? 'on' : ''}" data-book="${k}">${n}</button>`;
    h += '</div><div class="blist">';
    const list = [];
    RECIPES.forEach((r, i) => {
      if (r.hidden || !recipeAllowed(r, game.gunMode)) return;
      const D = IT[r.out];
      const cat = D.cat === 'tool' ? 'tool' : D.cat === 'combat' ? 'combat' : (D.cat === 'build' || D.cat === 'deco') ? 'build' : 'other';
      if (this.bookTab !== 'all' && cat !== this.bookTab) return;
      if (game.gunMode && this.bookTab === 'combat' && !D.gunOnly) return;
      const sz = recipeSize(r);
      const needs = recipeNeeds(r);
      const can = needs.every(nd => (Array.isArray(nd.k) ? nd.k : [nd.k]).reduce((a, id) => a + p.count(id), 0) >= nd.n) || game.creative;
      list.push({ i, r, can, big: sz > size });
    });
    list.sort((a, b) => (b.can && !b.big) - (a.can && !a.big));
    for (const it of list) h += `<div class="rec${it.can && !it.big ? ' can' : ''}${it.big ? ' big' : ''}" data-rec="${it.i}" title="${IT[it.r.out].zh}"><img src="${itemIconURL(it.r.out)}">${it.r.n > 1 ? '<b>' + it.r.n + '</b>' : ''}</div>`;
    h += '</div><div class="rdetail" id="rdetail">滑鼠移到配方上可以看做法</div></div>';
    return h;
  },
  recipeDetail(ri) {
    const r = RECIPES[ri], sz = recipeSize(r);
    const name = k => IT[Array.isArray(k) ? k[0] : k].zh;
    let h = `<b>${IT[r.out].zh}${r.n > 1 ? ' × ' + r.n : ''}</b>`;
    if (sz > (this.screen === 'craft' ? 3 : 2)) h += ' <span class="warn">要用工作台</span>';
    h += '<div class="pat">';
    if (r.shape) {
      const w = Math.max(...r.shape.map(s => s.length));
      h += `<div class="pg" style="grid-template-columns:repeat(${w},24px)">`;
      for (const row of r.shape) for (let x = 0; x < w; x++) { const ch = row[x] || ' '; const k = ch !== ' ' ? r.key[ch] : null; h += `<div class="ps">${k ? `<img src="${itemIconURL(Array.isArray(k) ? k[0] : k)}" title="${name(k)}">` : ''}</div>`; }
      h += '</div>';
    } else h += '<div class="pg" style="grid-template-columns:repeat(3,24px)">' + r.list.map(k => `<div class="ps"><img src="${itemIconURL(Array.isArray(k) ? k[0] : k)}"></div>`).join('') + '</div>';
    h += '</div><div class="needs">' + recipeNeeds(r).map(nd => name(nd.k) + ' × ' + nd.n).join('、') + '</div>';
    $('rdetail').innerHTML = h;
  },
  render() {
    if (!this.screen || !game) return;
    const p = game.me;
    let h = '';
    const touchTools = TOUCH ? `<div class="ttools"><button data-tt="one" class="${this.oneMode ? 'on' : ''}">拿一個</button><button data-tt="quick" class="${this.quickMode ? 'on' : ''}">快速移動</button></div>` : '';
    const title = this.screen === 'cashier' ? '🏪 超商店員' : this.screen === 'shop' ? ((game.life && SHOP_ZH_LIFE[this.shopType]) || SHOP_ZH[this.shopType]) : { inv: '物品欄', craft: '工作台', chest: '箱子', furnace: '熔爐', smith: '鍛造台', creative: '創造模式物品' }[this.screen];
    h += `<div class="phead"><span>${title}</span>${touchTools}<button class="x" data-close="1">✕</button></div>`;
    if (this.screen === 'inv' || this.screen === 'craft') {
      const size = this.screen === 'craft' ? 3 : 2, g = this.craftGrid(), r = this.craftResult();
      h += '<div class="row2"><div class="colL"><div class="left">';
      if (this.screen === 'inv') {
        h += '<div class="armorcol">';
        for (let s = 0; s < 4; s++) h += this.slotHTML('arm:' + s, p.armor[s], 'arm a' + s);
        h += '</div>';
      }
      h += `<div class="craft"><div class="grid g${size}">`;
      for (let i = 0; i < size * size; i++) h += this.slotHTML('cg:' + i, g[i]);
      h += `</div><div class="arrow">➜</div>${this.slotHTML('co', r ? newStack(r.out, r.n) : null, 'out')}</div>`;
      h += '</div>' + this.invHTML() + '</div>' + this.bookHTML(size) + '</div>';
    } else if (this.screen === 'chest') {
      const t = this.tile();
      h += '<div class="grid g9">';
      for (let i = 0; i < 27; i++) h += this.slotHTML('ch:' + i, t && t.items ? t.items[i] : null);
      h += '</div>' + this.invHTML();
    } else if (this.screen === 'furnace') {
      const t = this.tile() || { slots: [null, null, null], burn: 0, burnMax: 1, cook: 0 };
      const fl = t.burnMax ? clamp(t.burn / t.burnMax, 0, 1) : 0, ck = clamp(t.cook / SMELT_TIME, 0, 1);
      h += `<div class="furn"><div class="fcol">${this.slotHTML('fu:0', t.slots[0])}<div class="flame"><i style="height:${fl * 100}%"></i></div>${this.slotHTML('fu:1', t.slots[1])}</div><div class="prog"><i style="width:${ck * 100}%"></i></div>${this.slotHTML('fu:2', t.slots[2], 'out')}</div>`;
      h += `<div class="hint">上面放要燒的東西（礦石、生肉、沙子${game.gunMode ? '、<b>鐵錠 → 鋼錠</b>' : ''}），下面放燃料（煤炭、木頭）</div>`;
      h += this.invHTML();
    } else if (this.screen === 'smith') {
      const [tpl, base, add] = this.smith;
      const r = tpl && base && add && SMITHING.find(s => s.tpl === tpl.id && s.base === base.id && s.add === add.id);
      h += `<div class="smith">${this.slotHTML('sm:0', tpl, 'tpl')}<span>+</span>${this.slotHTML('sm:1', base, 'base')}<span>+</span>${this.slotHTML('sm:2', add, 'add')}<div class="arrow">➜</div>${this.slotHTML('so', r ? newStack(r.out) : null, 'out')}</div>`;
      h += '<div class="hint">巴雷特鍛造模組 ＋ P-90 ＋ 鑽石 → Light-50 巴雷特<br>RPG-7 鍛造模組 ＋ MG-42 ＋ 鑽石 → RPG-7 火箭筒<br>（鍛造模組：打怪物或開箱子有機會拿到）</div>';
      h += this.invHTML();
    } else if (this.screen === 'cashier') {
      const C = game.cashier;
      if (C) h += `<div class="cash3"><div>客人 ${C.n}／10　賺了 <b>$${C.earned}</b></div><div class="want">客人要：<img src="${itemIconURL(C.want)}"> <b>${IT[C.want].zh}</b>　<span id="ctimer">${Math.ceil(C.t)}</span> 秒</div><div class="opts3">${C.opts.map(id => `<button class="slot" onclick="game.cashierPick('${id}')"><img src="${itemIconURL(id)}"></button>`).join('')}</div></div>`;
    } else if (this.screen === 'shop') {
      h += this.shopHTML();
    } else if (this.screen === 'creative') {
      const tabs = [['all', '全部'], ['build', '建築'], ['deco', '裝飾'], ['tool', '工具'], ['combat', game.gunMode ? '戰鬥／槍械' : '戰鬥'], ['food', '食物'], ['mat', '材料']];
      h += '<div class="tabs">' + tabs.map(([k, n]) => `<button class="${this.creTab === k ? 'on' : ''}" data-cre="${k}">${n}</button>`).join('') + '</div><div class="grid g9 cre">';
      for (const id in IT) {
        const D = IT[id];
        if (D.gunOnly && !game.gunMode) continue;
        if (D.noGun && game.gunMode) continue;
        if (this.creTab !== 'all' && D.cat !== this.creTab) continue;
        h += `<div class="slot" data-s="cr:${id}" title="${D.zh}"><img src="${itemIconURL(id)}"></div>`;
      }
      h += '</div><div class="sec">物品欄 <span class="trash slot" data-s="trash">🗑</span></div><div class="grid g9 hb">';
      for (let i = 0; i < 9; i++) h += this.slotHTML('inv:' + i, p.inv[i]);
      h += '</div><div class="grid g9">';
      for (let i = 9; i < 36; i++) h += this.slotHTML('inv:' + i, p.inv[i]);
      h += '</div>';
    }
    $('panel').innerHTML = h;
    $('cursor').innerHTML = this.cursor ? `<div class="slot">${this.stackHTML(this.cursor)}</div>` : '';
  },
};

// 物品欄畫面的滑鼠／觸控
function setupScreenInput() {
  const panel = $('panel');
  panel.addEventListener('pointerdown', e => {
    if (!game || !UI.screen) return;
    const c = e.target.closest('[data-close]'); if (c) { UI.closeScreen(); return; }
    const tt = e.target.closest('[data-tt]'); if (tt) { if (tt.dataset.tt === 'one') UI.oneMode = !UI.oneMode; else UI.quickMode = !UI.quickMode; UI.render(); return; }
    const cre = e.target.closest('[data-cre]'); if (cre) { UI.creTab = cre.dataset.cre; UI.render(); return; }
    const bk = e.target.closest('[data-book]'); if (bk) { UI.bookTab = bk.dataset.book; UI.render(); return; }
    const rec = e.target.closest('[data-rec]');
    if (rec) {
      const r = RECIPES[+rec.dataset.rec];
      if (recipeSize(r) > (UI.screen === 'craft' ? 3 : 2)) { UI.recipeDetail(+rec.dataset.rec); UI.toast('這個要用工作台做'); return; }
      UI.recipeDetail(+rec.dataset.rec);
      UI.bookCraft(+rec.dataset.rec, e.shiftKey || UI.quickMode); return;
    }
    const s = e.target.closest('[data-s]');
    if (!s) return;
    e.preventDefault();
    const ref = s.dataset.s;
    // 手上有東西：先等等看是不是要拖曳（拖過去的格子各放一個）
    if (UI.cursor && !e.shiftKey && !UI.quickMode && UI.dragOK(ref)) { UI.drag = { start: ref, right: e.button === 2, moved: false, done: new Set() }; return; }
    UI.clickSlot(ref, e.button === 2, e.shiftKey);
  });
  addEventListener('pointermove', e => {
    const D = UI.drag; if (!D || !UI.cursor) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), s = el && el.closest && el.closest('[data-s]');
    if (!s) return;
    const ref = s.dataset.s;
    if (ref === D.start && !D.moved) return;
    if (!D.moved) { D.moved = true; UI.dropOne(D.start); D.done.add(D.start); }
    if (!D.done.has(ref) && UI.dragOK(ref)) { D.done.add(ref); UI.dropOne(ref); }
  });
  addEventListener('pointerup', () => {
    const D = UI.drag; if (!D) return;
    UI.drag = null;
    if (!D.moved) UI.clickSlot(D.start, D.right, false);
  });
  panel.addEventListener('pointerover', e => { const rec = e.target.closest('[data-rec]'); if (rec) UI.recipeDetail(+rec.dataset.rec); });
  addEventListener('pointermove', e => { const c = $('cursor'); c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; });
  $('screen').addEventListener('pointerdown', e => {
    if (e.target.id !== 'screen' || !UI.cursor || !game) return;
    // 點到外面 → 丟出去
    const p = game.me, d = p.look();
    game.req({ t: 'drop', s: UI.cursor, d: game.world.dim, p: [p.pos.x, p.pos.y + 1.3, p.pos.z], v: [d.x * 4, 2, d.z * 4] });
    UI.cursor = null; UI.render();
  });
  $('screen').addEventListener('contextmenu', e => e.preventDefault());
}

// ===================== GTA 介面 =====================
const SHOP_ZH_LIFE = { gun: '🛒 超市', mission: '💼 找工作' };
const SHOP_ZH = { home: '🏡 我的家', gun: '🔫 槍店', cars: '🚗 車行', clothes: '👕 服裝店', estate: '🏠 房屋仲介', mission: '⭐ 任務板', airport: '✈️ 機場服務', chop: '🔧 改裝廠' };
Object.assign(UI, {
  updateGTAHud(g) {
    const on = g.gta && g.world.dim === 'gta';
    $('gtahud').style.display = on ? 'block' : 'none';
    if (!on) { $('vehhud').style.display = $('shophint').style.display = $('mission').style.display = 'none'; return; }
    const p = g.me;
    $('money').textContent = '$' + Math.floor(p.money || 0).toLocaleString();
    const W = p.wanted || 0;
    let st = '';
    for (let i = 0; i < 5; i++) st += `<i class="${i < W ? 'on' : ''}${i < W && !p.seen && Math.floor(g.t * 3) % 2 ? ' blink' : ''}">★</i>`;
    $('stars').innerHTML = st; $('stars').style.display = g.life ? 'none' : '';
    const v = g.vehicles && g.vehicles.get(p.veh);
    if (v) {
      $('vehhud').style.display = 'block';
      const kmh = Math.round(Math.abs(v.spd) * 3.6 * (v.D.kind === 'plane' ? 1.6 : 1.2));
      $('vehhud').innerHTML = `<b>${v.D.zh}</b>${v.owner === p.name ? ' <small>（你的）</small>' : ''}<div class="spd">${kmh}<small> km/h</small></div>` + (v.D.kind === 'plane' ? `<div class="sub">油門 ${Math.round((v.throttle || 0) * 100)}%　高度 ${Math.max(0, Math.round(v.pos.y - CITY_G))}</div>` : v.D.kind === 'heli' ? `<div class="sub">高度 ${Math.max(0, Math.round(v.pos.y - CITY_G))}</div>` : '') + `<div class="vhp"><i style="width:${clamp(v.hp / v.D.hp, 0, 1) * 100}%"></i></div>${v.hp <= 0 ? '<div class="fire">🔥 快下車！要爆炸了（F）</div>' : ''}`;
    } else $('vehhud').style.display = 'none';
    const s = g.nearShop();
    let hint = '';
    const hh = g.nearHouse && g.nearHouse();
    if (hh && g.life) hint = g.me.house === hh.id ? '按 E 回家（睡覺、洗澡、看電視）' : hh.name + '（$' + hh.price.toLocaleString() + '，去房屋仲介買）';
    else if (s) hint = s.type === 'chop' ? (v ? '按 E 把這台車賣掉' : '把偷來的車開進來，按 E 賣掉') : '按 E 打開 ' + ((g.life && SHOP_ZH_LIFE[s.type]) || SHOP_ZH[s.type]);
    else if (!v && g.nearVehicle(p)) { const nv = g.nearVehicle(p); hint = (TOUCH ? '按「上下車」' : '按 ' + keyLabel(keyOf('enter'))) + (nv.npc ? ' 搶車：' : ' 上車：') + nv.D.zh; }
    $('shophint').style.display = hint ? 'block' : 'none'; $('shophint').textContent = hint;
    const ms = g.mission;
    $('mission').style.display = ms ? 'block' : 'none';
    if (ms) $('mission').innerHTML = `<b>${ms.zh}</b>　${ms.text || ''}　<span>${Math.max(0, Math.ceil(ms.limit - ms.t))} 秒</span>`;
  },
  cashFx(n) {
    const el = $('cashfx'); el.textContent = '+$' + n; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    SFX.play('pickup');
  },
  openShop(type) { this.shopType = type; this.openScreen('shop'); },
  modeInfo(text, needs) {
    const el = $('modeinfo'); el.style.display = 'block';
    let h = escapeHtml(text);
    if (needs) h += '<div class="needs3">' + [['😴', '精力', needs.energy], ['🧼', '衛生', needs.hygiene], ['🎈', '開心', needs.fun]].map(([e, n, v]) => `<span>${e} ${n}<i><b style="width:${v}%;background:${v < 20 ? '#e44' : v < 50 ? '#eb4' : '#5d5'}"></b></i></span>`).join('') + '</div>';
    if (h !== this._mi) { this._mi = h; el.innerHTML = h; }
  },
  jumpscare() {
    const el = $('scare'); el.style.backgroundImage = `url(${scareFaceURL()})`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    SFX.noise(1.2, 0.9, 3000); SFX.tone(900, 120, 1, 'sawtooth', 0.4);
    if (game) game.shake = 1;
  },
  fakeDisconnect() {
    const el = $('fakedc'); el.classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => { el.classList.add('hidden'); if (game) { game.chatMsg('???', '你回來了', '#aa4444'); requestLock(); } }, 3500);
  },
  shopHTML() {
    const g = game, p = g.me, t = this.shopType, money = p.money || 0;
    let h = `<div class="shopmoney">你的錢：<b>$${Math.floor(money).toLocaleString()}</b></div><div class="shop">`;
    const row = (icon, name, desc, price, act, owned) => `<div class="sitem${money >= price || g.creative ? '' : ' poor'}">${icon}<div class="sinfo"><b>${name}</b><span>${desc}</span></div><button class="mc sm ${owned ? '' : 'green'}" ${owned ? 'disabled' : `onclick="${act}"`}>${owned ? '已擁有' : price ? '$' + price.toLocaleString() : '開始'}</button></div>`;
    if (t === 'gun' && g.life) for (const [id, price] of LIFE_SHOP) h += row(`<img src="${itemIconURL(id)}">`, IT[id].zh, '', price, `game.buyItem('${id}',${price})`);
    else if (t === 'gun') for (const [id, price] of GUN_SHOP) { const G = GUNS[id]; h += row(`<img src="${itemIconURL(id)}">`, IT[id].zh, G ? `傷害 ${G.dmg}・彈匣 ${G.mag}・${G.modes.map(m => MODE_ZH[m]).join('／')}` : '', price, `game.buyItem('${id}',${price})`); }
    if (t === 'cars') for (const k of ['sedan', 'sports', 'truck', 'moto', 'heli', 'plane']) { const D = VEH[k]; h += row(`<span class="vicon">${{ sedan: '🚗', sports: '🏎️', truck: '🚚', moto: '🏍️', heli: '🚁', plane: '✈️' }[k]}</span>`, D.zh, `極速 ${Math.round(D.maxSpd * 3.6 * 1.2)} km/h・耐久 ${D.hp}${D.kind === 'plane' || D.kind === 'heli' ? '・送到機場' : ''}`, D.price, `game.buyVehicle('${k}')`); }
    if (t === 'airport') { h += row('<span class="vicon">✈️</span>', '租飛機', '停在跑道上（不是你的，可以隨便開）', Math.round(VEH.plane.price / 40), "game.buyVehicle('plane',true)"); h += row('<span class="vicon">🚁</span>', '租直升機', '停在停機坪上', Math.round(VEH.heli.price / 40), "game.buyVehicle('heli',true)"); }
    if (t === 'clothes') OUTFITS.forEach((v, i) => { const c = SHIRTS[(v >> 1) % SHIRTS.length]; h += row(`<span class="swatch" style="background:rgb(${c})"></span>`, OUTFIT_ZH[i], '換一套衣服', 150, `game.buyOutfit(${i})`, p.outfit === i); });
    if (t === 'estate') for (const ho of g.worlds.gta.info.houses) h += row('<span class="vicon">🏡</span>', ho.name, '買了之後死掉會在這裡重生', ho.price, `game.buyHouse(${ho.id})`, p.house === ho.id);
    if (t === 'home') { for (const [k, n, d] of [['sleep', '😴 睡覺', '精力回滿（晚上會直接到早上）'], ['shower', '🚿 洗澡', '衛生回滿'], ['tv', '📺 看電視', '開心 +45'], ['eat', '🍲 吃飯', '飽食度回滿']]) h += row('<span class="vicon">' + n.split(' ')[0] + '</span>', n.split(' ')[1], d, 0, `game.houseAction('${k}')`); return h + '</div>'; }
    if (t === 'mission' && g.life) { if (g.mission) h += `<div class="sub">你正在工作：${g.mission.zh}　<button class="mc sm red" onclick="game.endMission(false,'放棄');UI.render()">放棄</button></div>`; else for (const J of LIFE_JOBS) h += row('<span class="vicon">💼</span>', J.zh + (J.pay ? '（$' + J.pay + '）' : ''), J.desc, 0, `game.startMission('${J.k}')`); return h + '</div>'; }
    if (t === 'mission') { if (g.mission) h += `<div class="sub">你正在做任務：${g.mission.zh}　<button class="mc sm red" onclick="game.endMission(false,'放棄');UI.render()">放棄</button></div>`; else for (const M of MISSIONS) h += row('<span class="vicon">⭐</span>', M.zh + '（$' + M.pay + '）', M.desc, 0, `game.startMission('${M.k}')`); }
    return h + '</div>';
  },
});
