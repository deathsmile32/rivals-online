// ===================== 角色配音 =====================
// 每句字幕對應 voice/vNNN.mp3（Speko 合成，各國語言）。用 HTMLAudio，file:// 也能播。
const VO = {
  on: true, cur: null, ended: true,
  init() {
    try { const v = localStorage.getItem('lc_voice'); if (v != null) this.on = v === '1'; } catch (e) {}
    const cb = document.getElementById('voiceOn');
    if (cb) { cb.checked = this.on; cb.onchange = () => { this.on = cb.checked; try { localStorage.setItem('lc_voice', this.on ? '1' : '0'); } catch (e) {} if (!this.on) this.stop(); }; }
  },
  idFor(text) { return (typeof VOICE_LINES !== 'undefined' && text in VOICE_LINES) ? VOICE_LINES[text] : null; },
  play(text) {
    this.stop();
    if (!this.on) return false;
    const id = this.idFor(text); if (id == null) return false;
    const a = new Audio('voice/v' + String(id).padStart(3, '0') + '.mp3');
    a.volume = 1; this.cur = a; this.ended = false;
    a.onended = a.onerror = () => { if (this.cur === a) this.ended = true; };
    const p = a.play(); if (p && p.catch) p.catch(() => { if (this.cur === a) this.ended = true; });
    return true;
  },
  stop() { if (this.cur) { try { this.cur.pause(); } catch (e) {} this.cur = null; } this.ended = true; },
  busy() { return !!this.cur && !this.ended; },
};
