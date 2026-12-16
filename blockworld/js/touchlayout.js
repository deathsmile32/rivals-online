'use strict';
// ===================== 手機按鍵配置：拖曳移動、大小、透明度 =====================
const TL_IDS = ['tAtk', 'tUse', 'tJump', 'tSneak', 'ttop'];
const TL_ZH = { tAtk: '挖／打', tUse: '放／用', tJump: '跳', tSneak: '蹲', ttop: '上方按鈕列' };
const TouchLayout = {
  editing: false, drag: null,
  get L() { if (!SET.touchLay || typeof SET.touchLay !== 'object') SET.touchLay = {}; return SET.touchLay; },
  apply() {
    const L = this.L, s = (SET.touchSize || 100) / 100, op = (SET.touchAlpha || 100) / 100;
    document.documentElement.style.setProperty('--tAlpha', op);
    for (const id of TL_IDS) {
      const el = $(id); if (!el) continue;
      const p = L[id], sc = id === 'ttop' ? Math.min(1.3, s) : s;
      if (p) { el.style.left = p.x + '%'; el.style.top = p.y + '%'; el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.transform = `translate(-50%,-50%) scale(${sc})`; el.style.transformOrigin = 'center'; }
      else { el.style.left = el.style.top = el.style.right = el.style.bottom = ''; el.style.transform = sc !== 1 ? `scale(${sc})` : ''; el.style.transformOrigin = id === 'ttop' ? 'top right' : 'center'; }
    }
  },
  open() {
    this.editing = true;
    $('menu').classList.add('hidden');
    this.pauseWas = !$('pause').classList.contains('hidden'); $('pause').classList.add('hidden');
    const t = $('touch'); this.wasHidden = t.classList.contains('hidden'); t.classList.remove('hidden');
    document.body.classList.add('tedit');
    $('tedit').classList.remove('hidden');
    $('tSize').value = SET.touchSize || 100; $('tAlpha').value = SET.touchAlpha || 100;
    this.labels();
    if (document.pointerLockElement) document.exitPointerLock();
  },
  close() {
    this.editing = false;
    document.body.classList.remove('tedit');
    $('tedit').classList.add('hidden');
    if (this.wasHidden && !(game && TOUCH)) $('touch').classList.add('hidden');
    saveSettings();
    if (this.pauseWas) $('pause').classList.remove('hidden');
    $('menu').classList.remove('hidden');
    Menu.show('mOptions'); $('menu').classList.toggle('ingame', !!game);
  },
  reset() { SET.touchLay = {}; SET.touchSize = 100; SET.touchAlpha = 100; $('tSize').value = 100; $('tAlpha').value = 100; this.apply(); this.labels(); saveSettings(); },
  labels() { $('tSizeL').textContent = (SET.touchSize || 100) + '%'; $('tAlphaL').textContent = (SET.touchAlpha || 100) + '%'; },
  start(e) {
    const el = e.target.closest('#tAtk,#tUse,#tJump,#tSneak,#ttop');
    if (!el) return;
    const r = el.getBoundingClientRect();
    this.drag = { id: el.id, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2), pid: e.pointerId };
    el.classList.add('tdrag');
  },
  move(e) {
    const D = this.drag; if (!D || e.pointerId !== D.pid) return;
    const el = $(D.id), r = el.getBoundingClientRect();
    const hw = r.width / 2, hh = r.height / 2;
    const cx = clamp(e.clientX - D.dx, hw, innerWidth - hw), cy = clamp(e.clientY - D.dy, hh, innerHeight - hh);
    this.L[D.id] = { x: +(cx / innerWidth * 100).toFixed(2), y: +(cy / innerHeight * 100).toFixed(2) };
    this.apply();
  },
  end(e) { const D = this.drag; if (!D || e.pointerId !== D.pid) return; $(D.id).classList.remove('tdrag'); this.drag = null; saveSettings(); },
};
// 編輯的時候：攔下所有按鈕的動作，只拿來拖曳
for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'mousedown', 'click']) {
  addEventListener(ev, e => {
    if (!TouchLayout.editing || e.target.closest('#tedit')) return;
    e.stopPropagation(); if (ev !== 'pointermove' && e.cancelable) e.preventDefault();
    if (ev === 'pointerdown') TouchLayout.start(e);
    else if (ev === 'pointermove') TouchLayout.move(e);
    else if (ev === 'pointerup' || ev === 'pointercancel') TouchLayout.end(e);
  }, { capture: true, passive: false });
}
$('tSize').oninput = e => { SET.touchSize = +e.target.value; TouchLayout.apply(); TouchLayout.labels(); };
$('tAlpha').oninput = e => { SET.touchAlpha = +e.target.value; TouchLayout.apply(); TouchLayout.labels(); };
addEventListener('resize', () => TouchLayout.apply());
TouchLayout.apply();
