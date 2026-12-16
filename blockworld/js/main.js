'use strict';
// ===================== 啟動、輸入、主迴圈 =====================
const TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
if (TOUCH) document.body.classList.add('touch');
const canvas = $('c');
let lastT = 0;

function applyQuality() {
  if (!renderer) return;
  const q = SET.quality === 'auto' ? (TOUCH ? 'low' : 'mid') : SET.quality;
  renderer.setPixelRatio(q === 'low' ? Math.min(devicePixelRatio, 0.75) : q === 'mid' ? Math.min(devicePixelRatio, 1) : Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
}
function initRenderer() {
  THREE.ColorManagement.enabled = false;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.useLegacyLights = true;
  applyQuality();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); });
}
function requestLock() {
  if (TOUCH || !game || game.over || UI.screen || UI.chatOpen) return;
  if (!$('death').classList.contains('hidden') || !$('credits').classList.contains('hidden') || !$('pause').classList.contains('hidden')) return;
  const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { });
}
function startGame(opts) {
  $('menu').classList.add('hidden');
  $('loadingGen').classList.remove('hidden');
  setTimeout(() => {
    try {
      if (game) disposeGame();
      game = new Game(opts);
      window.game = game;
    } catch (e) {
      console.error(e);
      $('loadingGen').classList.add('hidden');
      Menu.status('載入失敗：' + e.message, true);
      return;
    }
    $('loadingGen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    UI._hk = UI._sk = null;
    UI.renderChat();
    if (TOUCH) { $('touch').classList.remove('hidden'); resetTouch(); const el = document.documentElement; if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => { }); try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { } }
    const mode = game.gunMode ? '槍戰模式' : MODE_NAME[game.meta.mode] + '模式';
    UI.toast(game.meta.name + '・' + mode);
    if (!game.save.animalsSpawned && game.isHost) {
      if (game.kind === 'life') game.chatMsg(null, '你出生了！慢慢長大吧。去 💼 找工作賺錢、🏠 買房子，記得照顧精力、衛生和心情', '#80ffd0'); else if (game.kind === 'horror') game.chatMsg(null, '……你不是一個人。', '#aa4444'); else if (game.kind === 'island') game.chatMsg(null, '歡迎來到方塊島！先到藍色的「單挑擂台」，站上去按 E 開始挑戰。右鍵舉盾', '#ffd54a'); else if (game.kind === 'oneblock') game.chatMsg(null, '挖掉腳下的方塊，會變出新的。小心不要掉下去！', '#80ffd0'); else if (game.kind === 'ai') game.chatMsg(null, '按 T 可以跟 ECHO 說話', '#70e8ff'); else
      if (game.gta) game.chatMsg(null, '歡迎來到方塊城市！' + (TOUCH ? '「上下車」按鈕開車' : 'F 上下車') + '，站在商店門口的地上按 E。地圖上的 ⭐ 是任務板', '#80ffd0'); else
      game.chatMsg(null, game.gunMode ? '槍戰模式：鐵錠放進熔爐會變成鋼錠，用鋼做槍！按 E 打開物品欄看配方書' : '提示：按 E 打開物品欄，右邊的配方書點一下就能合成', '#80ffd0');
      game.saveWorld();
    }
    requestLock();
    if (opts.onReady) opts.onReady();
  }, 40);
}
function disposeGame() {
  if (!game) return;
  try { game.mesher.dispose(); } catch (e) { }
  game.scene.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); });
}
async function toMenu(keepNet) {
  if (document.pointerLockElement) document.exitPointerLock();
  if (game && game.isHost && !game.over) await game.saveWorld();
  if (game && game.mode === 'client' && Net.tr) try { Net.tr.send({ t: 'pdata', data: game.me.data() }); } catch (e) { }
  if (!keepNet && Net.role) Net.leave();
  disposeGame();
  game = null; window.game = null;
  UI.screen = null; UI.cursor = null;
  ['hud', 'touch', 'pause', 'pauseOpt', 'death', 'credits', 'screen'].forEach(id => $(id).classList.add('hidden'));
  Menu.show('mTitle');
}

// ---------- 鍵盤滑鼠 ----------
const sens = () => 0.0006 + SET.sens * 0.00006;
document.addEventListener('pointerlockchange', () => {
  if (!game || TOUCH) return;
  if (document.pointerLockElement === canvas) { $('pause').classList.add('hidden'); game.paused = false; }
  else if (!UI.screen && !UI.chatOpen && !game.over && $('death').classList.contains('hidden') && $('credits').classList.contains('hidden')) { Pause.open(); game.input.keys = {}; game.input.mouseL = game.input.mouseR = false; }
});
canvas.addEventListener('mousedown', e => {
  if (!game || TOUCH || Menu.rebind) return;
  if (document.pointerLockElement !== canvas) { requestLock(); return; }
  e.preventDefault();
  pressCode('Mouse' + e.button, e);
});
addEventListener('mouseup', e => { if (!game) return; releaseCode('Mouse' + e.button); });
// 設定按鍵時，滑鼠按鍵也可以設定
addEventListener('mousedown', e => { if (Menu.rebind && !e.target.closest('[data-rebind]')) { e.preventDefault(); e.stopPropagation(); Menu.finishRebind('Mouse' + e.button); } }, true);
addEventListener('auxclick', e => { if (game || Menu.rebind) e.preventDefault(); });
addEventListener('contextmenu', e => { if (game) e.preventDefault(); });
addEventListener('mousemove', e => {
  if (!game || document.pointerLockElement !== canvas) return;
  const p = game.me, z = game.gun.ads ? (game.camera.fov / SET.fov) : 1;
  if (p.veh) { p.camOff = (p.camOff || 0) - e.movementX * sens(); p.camPitch = clamp((p.camPitch == null ? 0.25 : p.camPitch) + e.movementY * sens(), -0.3, 1.2); game._camDrag = true; clearTimeout(game._cdT); game._cdT = setTimeout(() => { if (game) game._camDrag = false; }, 1200); return; }
  p.yaw -= e.movementX * sens() * z;
  p.pitch = clamp(p.pitch - e.movementY * sens() * z, -1.55, 1.55);
});
addEventListener('wheel', e => {
  if (!game || document.pointerLockElement !== canvas) return;
  game.me.sel = (game.me.sel + (e.deltaY > 0 ? 1 : 8)) % 9;
}, { passive: true });
function pickBlock() {
  // 創造模式：滑鼠中鍵拿方塊
  if (!game || !game.creative || !game.curHit) return;
  const info = BINFO[game.curHit.id], id = IT[info.key] ? info.key : info.drop;
  if (!IT[id]) return;
  const p = game.me;
  for (let i = 0; i < 9; i++) if (p.inv[i] && p.inv[i].id === id) { p.sel = i; return; }
  p.inv[p.sel] = newStack(id, maxStack(id));
}
addEventListener('keydown', e => {
  if (Menu.rebind) { e.preventDefault(); Menu.finishRebind(e.code); return; }
  if (!game) return;
  if (UI.chatOpen) { if (e.code === 'Enter') UI.closeChat(true); else if (e.code === 'Escape') UI.closeChat(false); return; }
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.repeat && (e.code === keyOf('attack') || e.code === keyOf('use'))) return;
  pressCode(e.code, e);
});
function pressCode(code, e) {
  if (code === 'Tab' || code === 'Space' || code === 'F3' || code === 'F5' || (code === 'KeyQ' && e.ctrlKey)) e.preventDefault();
  if (UI.screen) {
    if (code === keyOf('inv') || code === 'Escape') { e.preventDefault(); UI.closeScreen(); }
    else if (code.startsWith('Digit') && UI.hoverRef) { /* 數字鍵換快捷欄 */ }
    return;
  }
  if (!$('death').classList.contains('hidden') || !$('pause').classList.contains('hidden')) return;
  game.input.keys[code] = true;
  if (code === keyOf('attack')) { game.input.mouseL = true; game.input.lPressed = true; }
  if (code === keyOf('use')) { game.input.mouseR = true; game.input.rPressed = true; }
  if (code === keyOf('pick')) pickBlock();
  for (let n = 1; n <= 9; n++) if (code === keyOf('hot' + n)) game.me.sel = n - 1;
  if (code === keyOf('enter') && game.gta) game.tryEnterExit();
  else if (code === keyOf('inv') && game.me.alive) { if (!(game.islE && game.islE()) && !(game.gta && game.gtaE())) UI.openScreen('inv'); }
  else if (code === keyOf('chat') || code === 'Slash') { e.preventDefault(); UI.openChat(); if (code === 'Slash') setTimeout(() => $('chatin').value = '/', 10); }
  else if (code === keyOf('reload')) game.startReload();
  else if (code === keyOf('firemode')) game.switchFireMode();
  else if (code === keyOf('view') || code === 'F5') game.view = (game.view + 1) % 3;
  else if (code === keyOf('debug')) UI.debug = !UI.debug;
  else if (code === keyOf('drop')) dropHeld(e.ctrlKey);
  else if (code === keyOf('sprint')) game.autoSprint = true;
}
function releaseCode(code) {
  if (!game) return;
  game.input.keys[code] = false;
  if (code === keyOf('sprint')) game.autoSprint = false;
  if (code === keyOf('attack')) game.input.mouseL = false;
  if (code === keyOf('use')) game.input.mouseR = false;
}
addEventListener('keyup', e => releaseCode(e.code));
addEventListener('blur', () => { if (game) { game.input.keys = {}; game.input.mouseL = game.input.mouseR = false; } });
function dropHeld(all) {
  const p = game.me, st = p.held(); if (!st || !p.alive) return;
  const n = all ? st.n : 1;
  const s = Object.assign({}, st, { n });
  st.n -= n; if (st.n <= 0) p.inv[p.sel] = null;
  const d = p.look(), o = p.eyePos();
  game.req({ t: 'drop', s, d: game.world.dim, p: [o.x, o.y - 0.3, o.z], v: [d.x * 5, d.y * 5 + 2, d.z * 5] });
  SFX.play('throw');
}
$('chatin').addEventListener('keydown', e => { if (e.code === 'Enter') { e.preventDefault(); UI.closeChat(true); } else if (e.code === 'Escape') UI.closeChat(false); e.stopPropagation(); });

// ---------- 主迴圈 ----------
let lastUpd = 0;
function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  if (!game) { renderMenuBg(dt); return; }
  game.update(dt); lastUpd = performance.now();
  game.render(dt);
  UI.update(dt);
}
// 房主的分頁在背景時繼續跑（不然大家會卡住）
try {
  const tw = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], { type: 'text/javascript' })));
  tw.onmessage = () => {
    if (!game || game.mode !== 'host') return;
    const now = performance.now();
    if (now - lastUpd < 80) return;
    let dt = Math.min(0.25, (now - lastUpd) / 1000);
    lastUpd = now;
    while (dt > 0) { const s = Math.min(0.05, dt); game.update(s); dt -= s; }
  };
} catch (e) { }

// ---------- 主選單背景 ----------
let menuBg = null;
function renderMenuBg(dt) {
  if ($('menu').classList.contains('hidden')) return;
  if (!menuBg) {
    const w = generateWorld('menu', 5);
    const scene = new THREE.Scene();
    const mesher = new Mesher(w, scene); mesher.dist = 4;
    const cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 300); cam.rotation.order = 'YXZ';
    scene.background = new THREE.Color(0x8fc4ff);
    mesher.uni.fogNear.value = 40; mesher.uni.fogFar.value = 70;
    menuBg = { w, scene, mesher, cam, a: 0 };
  }
  const M = menuBg;
  M.a += dt * 0.04;
  M.cam.position.set(40, 46, 40); M.cam.rotation.set(-0.25, M.a, 0);
  M.cam.aspect = innerWidth / innerHeight; M.cam.updateProjectionMatrix();
  M.mesher.update(M.cam.position, 12);
  renderer.autoClear = true;
  renderer.render(M.scene, M.cam);
}

// ---------- 手機觸控 ----------
const touchState = { joyId: null, joyX: 0, joyY: 0, lookId: null, lookX: 0, lookY: 0, lookStart: 0, lookMoved: 0 };
function resetTouch() {
  touchState.joyId = touchState.lookId = null;
  $('joyBase').style.display = 'none';
  $('tSneak').classList.remove('on');
  if (game) { game.touchMove = { x: 0, y: 0 }; game.touchSneak = false; game.touchJump = false; }
}
function setupTouch() {
  const zone = $('touch'), joyR = 55;
  zone.addEventListener('pointerdown', e => {
    if (!game || e.target.closest('button') || e.target.closest('.slot')) return;
    e.preventDefault();
    if (e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.3 && touchState.joyId == null) {
      touchState.joyId = e.pointerId; touchState.joyX = e.clientX; touchState.joyY = e.clientY;
      const b = $('joyBase'); b.style.display = 'block'; b.style.left = e.clientX + 'px'; b.style.top = e.clientY + 'px';
      $('joyKnob').style.transform = 'translate(-50%,-50%)';
    } else if (touchState.lookId == null) {
      touchState.lookId = e.pointerId; touchState.lookX = e.clientX; touchState.lookY = e.clientY; touchState.lookStart = performance.now(); touchState.lookMoved = 0;
    }
  });
  zone.addEventListener('pointermove', e => {
    if (!game) return;
    if (e.pointerId === touchState.joyId) {
      let dx = e.clientX - touchState.joyX, dy = e.clientY - touchState.joyY;
      const l = Math.hypot(dx, dy);
      if (l > joyR) { dx *= joyR / l; dy *= joyR / l; }
      $('joyKnob').style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      let x = dx / joyR, y = dy / joyR;
      if (Math.hypot(x, y) < 0.15) x = y = 0;
      game.touchMove = { x, y };
      game.autoSprint = y < -0.95;
    } else if (e.pointerId === touchState.lookId) {
      const p = game.me, z = game.gun.ads ? (game.camera.fov / SET.fov) : 1, s = sens() * 2.6 * z;
      const dx = e.clientX - touchState.lookX, dy = e.clientY - touchState.lookY;
      touchState.lookMoved += Math.abs(dx) + Math.abs(dy);
      if (p.veh) { p.camOff = (p.camOff || 0) - dx * s; p.camPitch = clamp((p.camPitch == null ? 0.25 : p.camPitch) + dy * s, -0.3, 1.2); }
      else { p.yaw -= dx * s; p.pitch = clamp(p.pitch - dy * s, -1.55, 1.55); }
      touchState.lookX = e.clientX; touchState.lookY = e.clientY;
    }
  });
  const end = e => {
    if (e.pointerId === touchState.joyId) { touchState.joyId = null; $('joyBase').style.display = 'none'; if (game) { game.touchMove = { x: 0, y: 0 }; game.autoSprint = false; } }
    if (e.pointerId === touchState.lookId) {
      // 輕點畫面 = 放方塊／使用
      if (game && touchState.lookMoved < 10 && performance.now() - touchState.lookStart < 250) { game.input.rPressed = true; }
      touchState.lookId = null;
    }
  };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  const hold = (id, down, up) => {
    const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('press'); if (game) down(); });
    const u = () => { b.classList.remove('press'); if (game) up(); };
    b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u);
  };
  hold('tAtk', () => { game.input.mouseL = true; game.input.lPressed = true; }, () => { game.input.mouseL = false; });
  hold('tUse', () => { game.input.mouseR = true; game.input.rPressed = true; }, () => { game.input.mouseR = false; });
  hold('tJump', () => { game.touchJump = true; }, () => { game.touchJump = false; });
  const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (game) fn(); });
  tap('tSneak', () => { game.touchSneak = !game.touchSneak; $('tSneak').classList.toggle('on', game.touchSneak); });
  tap('tInv', () => { if (game.me.alive && !(game.islE && game.islE()) && !(game.gta && game.gtaE())) UI.openScreen('inv'); });
  tap('tEnter', () => { if (game.gta) game.tryEnterExit(); else UI.toast('這個模式沒有車'); });
  tap('tReload', () => game.startReload());
  tap('tMode', () => game.switchFireMode());
  tap('tDrop', () => dropHeld(false));
  tap('tView', () => { game.view = (game.view + 1) % 3; });
  tap('tChat', () => UI.openChat());
  tap('tPause', () => { Pause.open(); resetTouch(); });
  $('hotbar').addEventListener('pointerdown', e => {
    const s = e.target.closest('.slot'); if (!s || !game) return;
    e.preventDefault(); e.stopPropagation();
    game.me.sel = +s.dataset.i;
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game && game.mode === 'solo') { Pause.open(); resetTouch(); } });
}

document.addEventListener('visibilitychange', () => { if (document.hidden && game && game.isHost) game.saveWorld(); });
addEventListener('pagehide', () => { if (game && game.isHost) game.saveWorld(); });
// ---------- 開始 ----------
initRenderer();
setupScreenInput();
if (TOUCH) setupTouch();
$('hotbar').addEventListener('click', e => { const s = e.target.closest('.slot'); if (s && game) game.me.sel = +s.dataset.i; });
// 選單按鈕
document.querySelectorAll('[data-nm]').forEach(b => b.onclick = () => { Menu.newMode = b.dataset.nm; Menu.renderCreate(); });
document.querySelectorAll('[data-nd]').forEach(b => b.onclick = () => { Menu.newDiff = b.dataset.nd; Menu.renderCreate(); });
document.querySelectorAll('[data-ns]').forEach(b => b.onclick = () => { Menu.newSize = b.dataset.ns; Menu.renderCreate(); });
for (const [id, k, f] of [['oSens', 'sens', v => +v], ['oVol', 'vol', v => +v], ['oBright', 'bright', v => +v], ['oFov', 'fov', v => +v], ['oDist', 'dist', v => +v]]) $(id).oninput = e => Menu.setOpt(k, f(e.target.value));
$('oFps').onchange = e => Menu.setOpt('fps', e.target.checked);
$('oCoords').onchange = e => Menu.setOpt('coords', e.target.checked);
$('oAi').onchange = e => Menu.setOpt('aiUrl', e.target.value.trim());
$('oQuality').onchange = e => Menu.setOpt('quality', e.target.value);
$('pname').value = lsGet('bwd_name', '');
$('friendIcon').src = steveHead(Cloud.name || 'Steve');
document.addEventListener('click', () => SFX.init(), { once: true });
Menu.show('mTitle');
if (Cloud.S) Cloud.loadMe().then(() => Cloud.start()).catch(e => { Cloud.err = Cloud.errText(e); Cloud.start(); });
if (QP.join) setTimeout(() => { Menu.show('mJoin'); $('joinCode').value = QP.join; }, 0);
requestAnimationFrame(loop);
