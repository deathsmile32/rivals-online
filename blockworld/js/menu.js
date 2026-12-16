'use strict';
// ===================== 世界存檔清單 =====================
const Saves = {
  kindOf(w) { return w.kind || (w.gta ? 'gta' : w.gun ? 'gun' : ''); },
  list() { return lsGet('bwd_worlds', []); },
  write(l) { lsSet('bwd_worlds', l); },
  create(o) {
    const id = Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    const meta = { id, name: o.name || '新的世界', mode: o.mode || 'survival', diff: o.diff || 'normal', gun: !!o.gun, gta: !!o.gta || o.kind === 'life', kind: o.kind || '', seed: o.seed != null && o.seed !== '' ? strSeed(o.seed) : Math.floor(Math.random() * 2e9), created: Date.now(), played: Date.now(), cheats: o.mode === 'creative', inf: !!o.inf };
    const l = this.list(); l.unshift(meta); this.write(l);
    return meta;
  },
  get(id) { return this.list().find(w => w.id === id); },
  touch(id) { const l = this.list(); const w = l.find(x => x.id === id); if (w) { w.played = Date.now(); l.sort((a, b) => b.played - a.played); this.write(l); } },
  async deleteWorld(id) { this.write(this.list().filter(w => w.id !== id)); await Store.del('w_' + id); },
};

// ===================== 選單 =====================
const MODE_NAME = { survival: '生存', creative: '創造', hardcore: '極限' };
const Menu = {
  gunFilter: false, newMode: 'survival', newDiff: 'normal',
  show(id) {
    document.querySelectorAll('.mscreen').forEach(el => el.classList.toggle('hidden', el.id !== id));
    $('menu').classList.remove('hidden');
    if (id === 'mPlay') this.renderWorlds();
    if (id === 'mFriends') { this.renderFriends(); if (Cloud.S) Cloud.poll(); }
    if (id === 'mOptions') this.renderOptions();
    if (id === 'mKeys') this.renderKeys();
    this.renderAccount();
  },
  playerName() {
    if (Cloud.S) return Cloud.S.name;
    let n = ($('pname') && $('pname').value || '').trim().slice(0, 16) || lsGet('bwd_name', '');
    if (!n) n = '玩家' + Math.floor(Math.random() * 900 + 100);
    lsSet('bwd_name', n);
    return n;
  },
  status(msg, err) {
    $('statusText').textContent = msg; $('statusText').className = err ? 'err' : '';
    $('statusBack').style.display = err ? '' : 'none';
    if (!game) this.show('mStatus');
  },
  // ---------- 世界清單 ----------
  openPlay(kind) { if (kind === true) kind = 'gun'; this.kind = kind || ''; this.gunFilter = this.kind; $('playTitle').textContent = { gun: '🔫 槍戰模式', gta: '🚗 GTA 模式', life: '🏡 生活模擬', horror: '👻 恐怖模式', ai: '🤖 AI 夥伴模式', oneblock: '🟫 OneBlock', island: '⚔️ 方塊島 PVP 冠軍賽' }[this.kind] || '選擇世界'; $('playSub').textContent = { gun: '跟生存一樣，但是沒有劍和弓，只能用鋼做的槍（鐵錠放進熔爐 → 鋼錠）', gta: '方塊城市：搶車、開飛機、賺錢、躲警察（F 上下車，E 打開商店）', life: '在方塊城市從嬰兒慢慢長大：找工作、賺錢、買房子，照顧精力、衛生和心情', horror: '一般的生存世界……但是霧裡好像有什麼東西。越晚越可怕', ai: '一個會幫你的 AI 夥伴 ECHO 跟著你。第 4 天之後，它開始不太對勁', oneblock: '整個世界只有腳下一個方塊，挖掉它會變出新的方塊', island: '在方塊島上打 8 場單挑、2 場團隊戰，最後打倒虛空王。可以開房間和朋友一起挑戰（最多 8 人）！' }[this.kind] || '單人玩，或開房間讓朋友加入（最多 8 人）'; this.show('mPlay'); },
  renderWorlds() {
    const l = Saves.list().filter(w => Saves.kindOf(w) === (this.kind || ''));
    let h = '';
    if (!l.length) h = '<div class="empty">還沒有世界，按下面的「建立新世界」</div>';
    for (const w of l) {
      const d = new Date(w.played);
      h += `<div class="world"><div class="wicon">${{ life: '🏡', horror: '👻', ai: '🤖', oneblock: '🟫', island: '⚔️' }[w.kind] || (w.gta ? '🚗' : w.gun ? '🔫' : w.mode === 'creative' ? '🧱' : w.mode === 'hardcore' ? '💀' : '⛏️')}</div><div class="winfo"><b>${escapeHtml(w.name)}</b><span>${MODE_NAME[w.mode]}・${DIFF_ZH[w.diff]}・${w.inf ? '♾️ 無限・' : ''}${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}</span></div>
        <div class="wbtn"><button class="mc green" onclick="Menu.playWorld('${w.id}')">開始</button><button class="mc blue" onclick="Menu.hostWorld('${w.id}')">開房間</button><button class="mc red sm" onclick="Menu.delWorld('${w.id}')">🗑</button></div></div>`;
    }
    $('worldList').innerHTML = h;
    $('pname').value = Cloud.S ? Cloud.S.name : lsGet('bwd_name', '');
    $('pname').disabled = !!Cloud.S;
  },
  async delWorld(id) {
    const w = Saves.get(id); if (!w) return;
    if (!confirm('確定要刪除「' + w.name + '」嗎？刪掉就救不回來了')) return;
    await Saves.deleteWorld(id); this.renderWorlds();
  },
  openCreate() {
    $('newName').value = { gun: '槍戰世界', gta: '方塊城市', life: '我的人生', horror: '迷霧世界', ai: 'ECHO 的世界', oneblock: 'OneBlock', island: '方塊島' }[this.kind] || '新的世界'; $('newSeed').value = '';
    this.newMode = 'survival'; this.newDiff = 'normal'; this.newSize = 'inf';
    this.renderCreate();
    this.show('mCreate');
  },
  renderCreate() {
    document.querySelectorAll('[data-nm]').forEach(b => b.classList.toggle('on', b.dataset.nm === this.newMode));
    document.querySelectorAll('[data-nd]').forEach(b => b.classList.toggle('on', b.dataset.nd === this.newDiff));
    document.querySelectorAll('[data-ns]').forEach(b => b.classList.toggle('on', b.dataset.ns === this.newSize));
    $('sizeRow').style.display = ['gta', 'life', 'oneblock', 'island'].includes(this.kind) ? 'none' : '';
    $('modeHint').textContent = { survival: '會餓、會受傷，要收集資源才能做東西', creative: '可以飛、方塊無限，不會受傷', hardcore: '跟生存一樣，但是死掉時如果沒有床，世界就會被刪除' }[this.newMode];
    $('createTitle').textContent = ({ gun: '建立槍戰世界', gta: '建立 GTA 城市' }[this.kind] || (KIND_ZH[this.kind] ? '建立' + KIND_ZH[this.kind] + '世界' : '')) || '建立新世界';
    document.querySelector('[data-nm=hardcore]').style.display = this.kind === 'gta' || this.kind === 'life' || this.kind === 'island' ? 'none' : '';
  },
  createWorld(host) {
    const meta = Saves.create({ name: $('newName').value.trim().slice(0, 24) || '新的世界', mode: this.newMode, diff: this.newDiff, gun: this.kind === 'gun', gta: this.kind === 'gta', kind: ['life', 'horror', 'ai', 'oneblock', 'island'].includes(this.kind) ? this.kind : '', seed: $('newSeed').value.trim(), inf: this.newSize === 'inf' && !['gta', 'life', 'oneblock', 'island'].includes(this.kind) });
    if (host) this.hostWorld(meta.id); else this.playWorld(meta.id);
  },
  async loadSave(id) { const s = await Store.get('w_' + id); return s || {}; },
  async playWorld(id) {
    SFX.init();
    const meta = Saves.get(id); if (!meta) return;
    this.status('正在載入世界…');
    const save = await this.loadSave(id);
    setTimeout(() => startGame({ mode: 'solo', meta, save, name: this.playerName() }), 30);
  },
  async hostWorld(id) {
    SFX.init();
    const meta = Saves.get(id); if (!meta) return;
    const save = await this.loadSave(id);
    Net.host(this.playerName(), meta, save);
  },
  joinRoom(code) {
    SFX.init();
    code = String(code || $('joinCode').value || '').trim().toUpperCase();
    if (code.length < 4) { UI.toast('請輸入房號'); return; }
    Net.join(this.playerName(), code);
  },
  // ---------- 其他模式 ----------
  otherGame(k) {
    switch (k) {
      case 'gun': this.openPlay(true); break;
      case 'bedwars': location.href = '../bedwars/'; break;
      case 'gta': this.openPlay('gta'); break;
      case 'life': case 'horror': case 'ai': case 'oneblock': this.openPlay(k); break;
      case 'ytpvp': this.openPlay('island'); break;
      default: UI.toast('這個模式會在之後的版本加入'); break;
    }
  },
  // ---------- 選項 ----------
  renderOptions() {
    const S = SET;
    $('oAi').value = S.aiUrl || '';
    $('oCoords').checked = S.coords !== false;
    $('oSens').value = S.sens; $('oVol').value = S.vol; $('oBright').value = S.bright; $('oFov').value = S.fov; $('oDist').value = S.dist; $('oFps').checked = !!S.fps; $('oQuality').value = S.quality;
    this.optLabels();
  },
  optLabels() {
    $('lSens').textContent = SET.sens; $('lVol').textContent = SET.vol + '%'; $('lBright').textContent = SET.bright < 20 ? '暗' : SET.bright > 80 ? '超亮' : SET.bright + '%';
    $('lFov').textContent = SET.fov; $('lDist').textContent = SET.dist + ' 區塊';
  },
  setOpt(k, v) {
    SET[k] = v; saveSettings(); this.optLabels();
    if (k === 'dist' && game) { game.mesher.dist = v; game.mesher._lastC = null; }
    if (k === 'quality') applyQuality();
  },
  renderKeys() {
    let h = '';
    const name = a => KEY_ACTIONS.find(k => k[0] === a)[1];
    for (const [g, list] of KEY_GROUPS) {
      h += `<div class="kgroup">${g}</div>`;
      for (const a of list) h += `<div class="krow${SET.keys[a] ? ' changed' : ''}"><span>${name(a)}</span><button class="mc sm${this.rebind === a ? ' wait' : ''}" data-rebind onclick="Menu.startRebind('${a}')">${this.rebind === a ? '按下新按鍵或滑鼠…' : keyLabel(keyOf(a))}</button></div>`;
    }
    h += '<div class="krow"><span>滾輪</span><b>切換物品</b></div>';
    if (this.keyMsg) h = `<div class="kmsg">${this.keyMsg}</div>` + h;
    $('keyList').innerHTML = h;
  },
  startRebind(a) { this.rebind = this.rebind === a ? null : a; this.keyMsg = this.rebind ? '按 Esc 取消' : ''; this.renderKeys(); },
  finishRebind(code) {
    const a = this.rebind; this.rebind = null; this.keyMsg = '';
    if (code === 'Escape' && a !== 'pause') { this.renderKeys(); return; }
    // 這個按鍵如果已經有別的功能，就跟它交換
    const old = keyOf(a), other = KEY_ACTIONS.find(k => k[0] !== a && keyOf(k[0]) === code);
    if (other) { SET.keys[other[0]] = old; this.keyMsg = `「${keyLabel(code)}」本來是「${other[1]}」，已經跟它交換成「${keyLabel(old)}」`; }
    SET.keys[a] = code;
    for (const k of KEY_ACTIONS) if (SET.keys[k[0]] === k[2]) delete SET.keys[k[0]];
    saveSettings();
    this.renderKeys();
  },
  resetKeys() { SET.keys = {}; this.keyMsg = '已經恢復預設'; saveSettings(); this.renderKeys(); },
  // ---------- 好友 ----------
  renderAccount() {
    const el = $('acct'); if (!el) return;
    const online = Cloud.friends.filter(f => Cloud.isOnline(f.uid)).length;
    el.innerHTML = Cloud.S ? `👤 ${escapeHtml(Cloud.S.name)}` : '👤 未登入';
    $('friendBadge').textContent = online ? online : '';
    $('friendBadge').style.display = online || Cloud.invites.length ? '' : 'none';
    if (Cloud.invites.length) $('friendBadge').textContent = '!';
  },
  renderFriends() {
    const el = $('friendBody'); if (!el) return;
    if (!Cloud.S) {
      el.innerHTML = `<div class="sub">用<b>競技對決 ARENA</b> 的帳號登入（同一組名稱和密碼），就可以加好友、看誰在線上、邀請朋友進房間。</div>
        <label>名稱 <input id="lgName" maxlength="16" autocomplete="username"></label><label>密碼 <input id="lgPw" type="password" maxlength="64" autocomplete="current-password"></label>
        <div class="row"><button class="mc green" onclick="Menu.doLogin(false)">登入</button><button class="mc" onclick="Menu.doLogin(true)">註冊新帳號</button></div><div id="lgErr" class="err"></div>`;
      return;
    }
    let h = `<div class="acc">已登入：<b>${escapeHtml(Cloud.S.name)}</b> <button class="mc sm" onclick="Cloud.logout()">登出</button></div>`;
    if (Cloud.err) h += `<div class="err">${escapeHtml(Cloud.err)}</div>`;
    h += '<div class="row"><input id="addName" placeholder="輸入朋友的名稱" maxlength="16"><button class="mc green" onclick="Menu.doAdd()">加好友</button></div><div id="addErr" class="err"></div>';
    if (Cloud.invites.length) {
      h += '<div class="sec">通知</div>';
      for (const i of Cloud.invites) h += `<div class="inv">${i.kind === 'room' ? `🎮 <b>${escapeHtml(i.fromName)}</b> 邀請你加入房間 <b>${escapeHtml(i.code)}</b>` : `👋 <b>${escapeHtml(i.fromName)}</b> 想加你好友`}<span><button class="mc sm green" onclick="Cloud.acceptInvite('${i.doc}')">${i.kind === 'room' ? '加入' : '接受'}</button><button class="mc sm" onclick="Cloud.dismiss('${i.doc}')">✕</button></span></div>`;
    }
    h += `<div class="sec">好友（${Cloud.friends.length}）</div>`;
    if (!Cloud.friends.length) h += '<div class="empty">還沒有好友</div>';
    const sorted = Cloud.friends.slice().sort((a, b) => Cloud.isOnline(b.uid) - Cloud.isOnline(a.uid));
    for (const f of sorted) {
      const on = Cloud.isOnline(f.uid), d = Cloud.online[f.uid] || {};
      const icon = `<img src="${steveHead(f.name)}">`;
      h += `<div class="friend"><div class="fhead">${icon}${on ? '<i class="dot"></i>' : ''}</div><div class="finfo"><b>${escapeHtml(f.name)}</b><span>${on ? (d.room ? '在房間 ' + escapeHtml(d.room) + ' 裡' : '在線上') : '離線'}</span></div><div class="fbtn">`;
      if (on && d.room) h += `<button class="mc sm green" onclick="Menu.joinRoom('${escapeHtml(d.room)}')">加入</button>`;
      if (Cloud.room) h += `<button class="mc sm blue" onclick="Menu.doInvite('${f.uid}')">邀請</button>`;
      h += `<button class="mc sm red" onclick="if(confirm('刪除好友？'))Cloud.removeFriend('${f.uid}')">✕</button></div></div>`;
    }
    el.innerHTML = h;
  },
  async doLogin(signup) {
    $('lgErr').textContent = signup ? '正在註冊…' : '正在登入…';
    try { await Cloud.login($('lgName').value, $('lgPw').value, signup); this.renderFriends(); this.renderAccount(); }
    catch (e) { $('lgErr').textContent = Cloud.errText(e); }
  },
  async doAdd() {
    $('addErr').textContent = '';
    try { await Cloud.addFriend($('addName').value); }
    catch (e) { const el = $('addErr'); if (el) el.textContent = Cloud.errText(e); }
  },
  async doInvite(uid) { try { await Cloud.invite(uid); UI.toast('邀請送出了！'); } catch (e) { UI.toast(Cloud.errText(e)); } },
};
// 好友頭像（像素臉）
const headCache = {};
function steveHead(name) {
  if (headCache[name]) return headCache[name];
  const v = Math.abs(strSeed(name)) % 64;
  const tex = playerSkin('face', v);
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(tex.image, 0, 0, 32, 32);
  return (headCache[name] = cv.toDataURL());
}

// ===================== 暫停選單 =====================
const Pause = {
  open() {
    if (!game) return;
    $('pause').classList.remove('hidden');
    game.paused = true;
    let h = '';
    if (Net.role === 'host') h += `<div class="code">房號 <b>${Net.code}</b><button class="mc sm" onclick="Pause.copy()">複製邀請連結</button></div>`;
    else if (Net.role === 'client') h += `<div class="code">在房間 <b>${Net.code}</b> 裡</div>`;
    $('pauseInfo').innerHTML = h;
    $('pauseFriends').style.display = Net.role === 'host' && Cloud.S ? '' : 'none';
    $('pauseOpen').style.display = game.mode === 'solo' && !game.hardcore ? '' : 'none';
  },
  close() { $('pause').classList.add('hidden'); $('pauseOpt').classList.add('hidden'); if (game) game.paused = false; requestLock(); },
  copy() { const url = Net.inviteLink(); try { navigator.clipboard.writeText(url); UI.toast('已複製！把連結傳給朋友'); } catch (e) { UI.toast(url); } },
  options() { Menu.show('mOptions'); $('menu').classList.add('ingame'); },
  backFromOptions() { if (game) { $('menu').classList.add('hidden'); $('menu').classList.remove('ingame'); } else Menu.show('mTitle'); },
  async openToLan() {
    if (!game || game.mode !== 'solo') return;
    await game.saveWorld();
    const meta = game.meta, save = game.save;
    toMenu(true);
    Net.host(Menu.playerName(), meta, save);
  },
  async quit() { toMenu(); },
};
