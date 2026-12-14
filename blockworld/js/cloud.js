'use strict';
// ===================== 好友系統（用競技對決 ARENA 的 Firebase 帳號） =====================
const FB_CFG = { apiKey: 'AIzaSyDCvPT1HVRj6dc8wtkkFKPlulUjHIpWlCA', projectId: 'rivals-online' };
const NAME_RE = /^[A-Za-z0-9_㐀-鿿]{3,16}$/;
const FB_ERR = {
  EMAIL_EXISTS: '這個名稱已經有人用了', INVALID_LOGIN_CREDENTIALS: '帳號或密碼錯誤', INVALID_PASSWORD: '帳號或密碼錯誤', EMAIL_NOT_FOUND: '帳號或密碼錯誤',
  WEAK_PASSWORD: '密碼至少 6 個字', TOO_MANY_ATTEMPTS_TRY_LATER: '嘗試太多次，請稍後再試', USER_DISABLED: '這個帳號已被停用', PERMISSION_DENIED: '雲端規則還沒設定好（請看說明檔）',
};
async function sha256hex(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function fbEmail(k) { k = String(k).toLowerCase(); const h = [...new TextEncoder().encode(k)].map(b => b.toString(16).padStart(2, '0')).join(''); return (h.length <= 62 ? 'u' + h : 'h' + (await sha256hex(k)).slice(0, 60)) + '@rivals-arena.app'; }
const fbPw = pw => { pw = String(pw); return pw.length < 6 ? pw + '·rvl-legacy' : pw; };
async function fbFetch(url, opt) {
  let r;
  try { r = await fetch(url, opt); } catch (e) { throw { net: 1 }; }
  let j = {}; try { j = await r.json(); } catch (e) { }
  if (!r.ok) { const er = (Array.isArray(j) ? j[0] && j[0].error : j.error) || {}; const m = String(er.message || ''); const code = /^[A-Z_]+(\s|:|$)/.test(m) ? m.split(/[\s:]/)[0] : (er.status || 'HTTP_' + r.status); throw { code, status: r.status }; }
  return j;
}
const fbKey = () => '?key=' + encodeURIComponent(FB_CFG.apiKey);
const FS = 'https://firestore.googleapis.com/v1/projects/' + FB_CFG.projectId + '/databases/(default)/documents';
const fsVal = v => (typeof v === 'number' ? { integerValue: String(Math.round(v)) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) });
const fsFields = o => { const f = {}; for (const k in o) f[k] = fsVal(o[k]); return f; };
const fsRead = doc => { const o = {}; const f = (doc && doc.fields) || {}; for (const k in f) o[k] = f[k].stringValue != null ? f[k].stringValue : f[k].integerValue != null ? +f[k].integerValue : f[k].booleanValue; return o; };

const Cloud = {
  S: lsGet('bwd_cloud', null), friends: [], invites: [], online: {}, room: '', timer: null, err: '',
  get name() { return this.S && this.S.name; },
  errText(e) { if (e && e.net) return '無法連線到雲端，請檢查網路'; if (typeof e === 'string') return e; return FB_ERR[e && e.code] || ('雲端錯誤：' + ((e && e.code) || e)); },
  async token(force) {
    const S = this.S; if (!S) throw '請先登入';
    if (!force && S.id && Date.now() < S.exp) return S.id;
    const j = await fbFetch('https://securetoken.googleapis.com/v1/token' + fbKey(), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(S.rt) });
    S.id = j.id_token; S.rt = j.refresh_token; S.exp = Date.now() + (+j.expires_in || 3600) * 1000 - 60000; S.uid = j.user_id;
    lsSet('bwd_cloud', { uid: S.uid, rt: S.rt, name: S.name });
    return S.id;
  },
  async fs(method, path, body) {
    for (let i = 0; ; i++) {
      const tok = await this.token(i > 0);
      try { return await fbFetch(FS + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + tok }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined }); }
      catch (e) { if (e && e.status === 401 && i === 0) continue; throw e; }
    }
  },
  async login(name, pw, signup) {
    name = String(name || '').trim();
    if (!NAME_RE.test(name)) throw '名稱要 3–16 個字（英文、數字、底線或中文）';
    if (signup && String(pw).length < 6) throw '密碼至少 6 個字';
    const email = await fbEmail(name);
    const j = await fbFetch('https://identitytoolkit.googleapis.com/v1/accounts:' + (signup ? 'signUp' : 'signInWithPassword') + fbKey(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: signup ? pw : fbPw(pw), returnSecureToken: true }) });
    this.S = { uid: j.localId, id: j.idToken, rt: j.refreshToken, exp: Date.now() + (+j.expiresIn || 3600) * 1000 - 60000, name };
    lsSet('bwd_cloud', { uid: this.S.uid, rt: this.S.rt, name });
    if (signup) { try { await this.fs('PATCH', '/names/' + encodeURIComponent(name.toLowerCase()), { fields: fsFields({ uid: this.S.uid, email }) }); } catch (e) { } }
    await this.loadMe();
    this.start();
  },
  logout() { this.stop(); this.S = null; this.friends = []; this.invites = []; lsSet('bwd_cloud', null); Menu.renderFriends(); Menu.renderAccount(); },
  async loadMe() {
    try {
      const d = fsRead(await this.fs('GET', '/mc/' + this.S.uid));
      try { this.friends = JSON.parse(d.friends || '[]'); } catch (e) { this.friends = []; }
    } catch (e) { if (e && e.status === 404) this.friends = []; else throw e; }
    await this.pushMe();
  },
  async pushMe() {
    if (!this.S) return;
    await this.fs('PATCH', '/mc/' + this.S.uid, { fields: fsFields({ name: this.S.name, ts: Date.now(), room: this.room || '', friends: JSON.stringify(this.friends) }) });
  },
  setRoom(code) { this.room = code || ''; if (this.S) this.pushMe().catch(() => { }); },
  start() { this.stop(); this.poll(); this.timer = setInterval(() => this.poll(), 25000); },
  stop() { clearInterval(this.timer); this.timer = null; },
  async poll() {
    if (!this.S) return;
    try {
      await this.pushMe();
      // 好友狀態
      if (this.friends.length) {
        const docs = this.friends.map(f => 'projects/' + FB_CFG.projectId + '/databases/(default)/documents/mc/' + f.uid);
        const tok = await this.token();
        const res = await fbFetch(FS + ':batchGet' + '', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ documents: docs }) });
        this.online = {};
        for (const r of res) if (r.found) { const uid = r.found.name.split('/').pop(); this.online[uid] = fsRead(r.found); }
      }
      // 邀請和好友申請
      const tok = await this.token();
      const q = { structuredQuery: { from: [{ collectionId: 'mcinv' }], where: { fieldFilter: { field: { fieldPath: 'toUid' }, op: 'EQUAL', value: { stringValue: this.S.uid } } }, limit: 20 } };
      const rows = await fbFetch(FS + ':runQuery', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(q) });
      const inv = [];
      for (const r of rows) if (r.document) { const d = fsRead(r.document); d.doc = r.document.name.split('/documents')[1]; inv.push(d); }
      const fresh = inv.filter(i => !this.invites.find(o => o.doc === i.doc) && Date.now() - i.ts < 10 * 60000);
      this.invites = inv;
      for (const i of fresh) {
        if (i.kind === 'room') UI.toast(i.fromName + ' 邀請你加入房間 ' + i.code + '（打開好友頁面）');
        else UI.toast(i.fromName + ' 想加你好友');
      }
      this.err = '';
    } catch (e) { this.err = this.errText(e); }
    Menu.renderFriends(); Menu.renderAccount();
  },
  isOnline(uid) { const d = this.online[uid]; return d && Date.now() - d.ts < 70000; },
  async addFriend(name) {
    name = String(name || '').trim();
    if (!this.S) throw '請先登入';
    if (name.toLowerCase() === this.S.name.toLowerCase()) throw '不能加自己';
    if (this.friends.find(f => f.name.toLowerCase() === name.toLowerCase())) throw '已經是好友了';
    let uid;
    try { uid = fsRead(await this.fs('GET', '/names/' + encodeURIComponent(name.toLowerCase()))).uid; } catch (e) { if (e && e.status === 404) throw '找不到「' + name + '」這個玩家'; throw e; }
    if (!uid) throw '找不到「' + name + '」這個玩家';
    this.friends.push({ uid, name });
    await this.pushMe();
    await this.fs('POST', '/mcinv', { fields: fsFields({ toUid: uid, fromUid: this.S.uid, fromName: this.S.name, kind: 'friend', code: '', ts: Date.now() }) }).catch(() => { });
    await this.poll();
  },
  async removeFriend(uid) { this.friends = this.friends.filter(f => f.uid !== uid); await this.pushMe(); Menu.renderFriends(); },
  async acceptInvite(doc) {
    const i = this.invites.find(x => x.doc === doc); if (!i) return;
    if (i.kind === 'friend' && !this.friends.find(f => f.uid === i.fromUid)) { this.friends.push({ uid: i.fromUid, name: i.fromName }); await this.pushMe(); }
    await this.fs('DELETE', doc).catch(() => { });
    this.invites = this.invites.filter(x => x.doc !== doc);
    if (i.kind === 'room') { Menu.joinRoom(i.code); return; }
    Menu.renderFriends();
  },
  async dismiss(doc) { await this.fs('DELETE', doc).catch(() => { }); this.invites = this.invites.filter(x => x.doc !== doc); Menu.renderFriends(); },
  async invite(uid) {
    if (!this.room) throw '要先開一個房間（多人遊戲 → 開房間）';
    await this.fs('POST', '/mcinv', { fields: fsFields({ toUid: uid, fromUid: this.S.uid, fromName: this.S.name, kind: 'room', code: this.room, ts: Date.now() }) });
  },
};
