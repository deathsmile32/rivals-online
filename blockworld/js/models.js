'use strict';
// ===================== 3D 模型：玩家、生物、槍 =====================
function skinBox(w, h, d, tex, pivotTop, faceTex, topTex) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (pivotTop) g.translate(0, -h / 2, 0);
  const mk = t => new THREE.MeshLambertMaterial({ map: t });
  const base = mk(tex);
  const mats = [base, base, topTex ? mk(topTex) : base, base, base, faceTex ? mk(faceTex) : base];
  return new THREE.Mesh(g, mats);
}
function colBox(w, h, d, color, pivotTop) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (pivotTop) g.translate(0, -h / 2, 0);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color }));
}
function makeNameTag(text, css) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, 256, 48);
  ctx.font = 'bold 28px "Microsoft JhengHei","PingFang TC",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = css || '#fff';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(1.5, 0.28, 1); sp.renderOrder = 10;
  return sp;
}
function collectMats(g) { const mats = []; g.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!mats.includes(m)) mats.push(m); }); }); return mats; }
function flashModel(model, on) {
  if (!model.mats) model.mats = collectMats(model.group);
  for (const m of model.mats) { if (!m.emissive) continue; m.emissive.setHex(on ? 0x770000 : 0x000000); }
}
function setModelLight(model, v) {
  if (!model.mats) model.mats = collectMats(model.group);
  if (model._lv === v) return; model._lv = v;
  for (const m of model.mats) if (m.color && !m.userData.keep) { if (m.userData.base == null) m.userData.base = m.color.getHex(); m.color.setHex(m.userData.base).multiplyScalar(v); }
}

// ---- 人形（玩家、殭屍、骷髏、終界使者） ----
function makeHumanoid(kind, variant, name, css) {
  const g = new THREE.Group();
  const T = part => (kind === 'player' ? playerSkin(part, variant) : mobSkin(kind, part === 'top' ? 'head' : part));
  const thin = kind === 'skeleton' ? 0.13 : kind === 'enderman' ? 0.12 : 0.25;
  const tall = kind === 'enderman' ? 1.5 : 1;
  const legH = 0.75 * (kind === 'enderman' ? 1.6 : 1), armH = 0.75 * (kind === 'enderman' ? 1.6 : 1);
  const legTex = kind === 'enderman' ? mobSkin('enderman', 'body') : T('leg');
  const legL = skinBox(thin, legH, thin, legTex, true); legL.position.set(-0.125, legH, 0);
  const legR = skinBox(thin, legH, thin, legTex, true); legR.position.set(0.125, legH, 0);
  const bodyTex = kind === 'enderman' ? mobSkin('enderman', 'body') : T('shirt');
  const body = skinBox(0.5, 0.75, kind === 'enderman' ? 0.22 : 0.26, bodyTex); body.position.set(0, legH + 0.375, 0);
  const armTex = kind === 'enderman' ? mobSkin('enderman', 'body') : T('arm');
  const armL = skinBox(thin * 0.96, armH, thin * 0.96, armTex, true); armL.position.set(-0.25 - thin * 0.5, legH + 0.75, 0);
  const armR = skinBox(thin * 0.96, armH, thin * 0.96, armTex, true); armR.position.set(0.25 + thin * 0.5, legH + 0.75, 0);
  const head = new THREE.Group(); head.position.set(0, legH + 0.75, 0);
  const faceTex = kind === 'enderman' ? mobSkin('enderman', 'face') : T('face');
  const headM = skinBox(0.5, 0.5, 0.5, kind === 'enderman' ? mobSkin('enderman', 'body') : T('head'), false, faceTex, kind === 'player' ? T('top') : null);
  headM.position.y = 0.25; head.add(headM);
  const held = new THREE.Group(); held.position.set(0, -armH + 0.08, -0.06); armR.add(held);
  g.add(legL, legR, body, armL, armR, head);
  // 盔甲
  const armor = [
    colBox(0.56, 0.56, 0.56, 0xdddddd), colBox(0.56, 0.8, 0.32, 0xdddddd), colBox(0.54, 0.5, 0.3, 0xdddddd), colBox(0.54, 0.22, 0.3, 0xdddddd),
  ];
  armor[0].position.y = 0.25; head.add(armor[0]);
  armor[1].position.y = legH + 0.38; g.add(armor[1]);
  armor[2].position.y = legH - 0.2; g.add(armor[2]);
  armor[3].position.y = 0.1; g.add(armor[3]);
  for (const a of armor) { a.visible = false; a.material.transparent = false; }
  let tag = null;
  if (name) { tag = makeNameTag(name, css); tag.position.y = legH + 1.55; g.add(tag); }
  const H = { group: g, legL, legR, body, armL, armR, head, held, tag, armor, heldKey: '', kind, phase: 0 };
  return H;
}
function animHumanoid(H, dt, speed, opts) {
  H.phase += dt * speed * 1.6;
  const sw = Math.sin(H.phase) * Math.min(1, speed / 3) * 0.9;
  H.legL.rotation.x = sw; H.legR.rotation.x = -sw;
  if (opts && opts.zombie) { H.armL.rotation.x = -1.45 + sw * 0.1; H.armR.rotation.x = -1.45 - sw * 0.1; }
  else {
    H.armL.rotation.x = -sw * 0.8;
    H.armR.rotation.x = opts && opts.aim ? -1.45 : sw * 0.8;
  }
  if (opts && opts.swing > 0) H.armR.rotation.x = -1.2 * Math.sin(opts.swing * Math.PI);
  if (opts && opts.sneak) { H.body.rotation.x = 0.4; H.head.position.z = -0.1; } else { H.body.rotation.x = 0; H.head.position.z = 0; }
  if (opts && opts.pitch != null) H.head.rotation.x = opts.pitch;
}
const ARMOR_COLORS = { iron: 0xd8d8d8, gold: 0xf2cf3a, diamond: 0x4ce2da };
function setHumanoidArmor(H, armorIds) {
  for (let s = 0; s < 4; s++) {
    const id = armorIds[s], D = id && IT[id];
    H.armor[s].visible = !!D;
    if (D) H.armor[s].material.color.setHex(ARMOR_COLORS[D.mat] || 0xffffff);
  }
}

// ---- 四腳動物 ----
function makeQuadruped(kind) {
  const g = new THREE.Group();
  const S = { pig: [0.6, 0.5, 0.9, 0.35, 0.5], cow: [0.75, 0.6, 1.1, 0.6, 0.55], sheep: [0.7, 0.6, 1.0, 0.55, 0.5], creeper: [0.5, 1.0, 0.3, 0.4, 0.5] }[kind];
  const [bw, bh, bd, lh, hs] = S;
  const bodyTex = mobSkin(kind, 'body'), faceTex = mobSkin(kind, 'face');
  const legs = [];
  if (kind === 'creeper') {
    const body = skinBox(0.5, 0.75, 0.3, bodyTex); body.position.y = 0.375 + 0.4; g.add(body);
    for (const [x, z] of [[-0.13, -0.18], [0.13, -0.18], [-0.13, 0.18], [0.13, 0.18]]) { const l = skinBox(0.25, 0.4, 0.25, bodyTex, true); l.position.set(x, 0.4, z); g.add(l); legs.push(l); }
    const head = skinBox(0.5, 0.5, 0.5, bodyTex, false, faceTex); head.position.y = 0.4 + 0.75 + 0.25; g.add(head);
    return { group: g, legs, head, kind, phase: 0 };
  }
  const body = skinBox(bw, bh, bd, kind === 'sheep' ? mobSkin('sheep', 'body') : bodyTex); body.position.y = lh + bh / 2; g.add(body);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = skinBox(0.22, lh, 0.22, kind === 'sheep' ? mobSkin('sheep', 'skin') : bodyTex, true); l.position.set(x * (bw / 2 - 0.12), lh, z * (bd / 2 - 0.14)); g.add(l); legs.push(l); }
  const head = new THREE.Group(); head.position.set(0, lh + bh * 0.75, -bd / 2);
  const hm = skinBox(hs, hs, hs * 0.8, kind === 'sheep' ? mobSkin('sheep', 'skin') : bodyTex, false, faceTex); hm.position.set(0, 0.05, -hs * 0.35); head.add(hm);
  if (kind === 'pig') { const sn = colBox(0.26, 0.18, 0.08, 0xf4a0a0); sn.position.set(0, -0.02, -hs * 0.8); head.add(sn); }
  if (kind === 'cow') for (const x of [-1, 1]) { const h = colBox(0.08, 0.16, 0.08, 0xe8e0d0); h.position.set(x * hs * 0.55, hs * 0.5, -hs * 0.3); head.add(h); }
  g.add(head);
  return { group: g, legs, head, kind, phase: 0 };
}
function animQuad(Q, dt, speed) {
  Q.phase += dt * speed * 2;
  const sw = Math.sin(Q.phase) * Math.min(1, speed / 2) * 0.7;
  Q.legs.forEach((l, i) => l.rotation.x = (i === 0 || i === 3) ? sw : -sw);
}
function makeChicken() {
  const g = new THREE.Group(), body = mobSkin('chicken', 'body');
  const b = skinBox(0.38, 0.38, 0.5, body); b.position.y = 0.42; g.add(b);
  const head = skinBox(0.26, 0.34, 0.2, body, false, mobSkin('chicken', 'face')); head.position.set(0, 0.72, -0.28); g.add(head);
  const legs = [];
  for (const x of [-0.08, 0.08]) { const l = colBox(0.05, 0.25, 0.05, 0xe8a020, true); l.position.set(x, 0.25, 0); g.add(l); legs.push(l); }
  const wings = [];
  for (const x of [-1, 1]) { const w = skinBox(0.06, 0.24, 0.36, body, true); w.position.set(x * 0.22, 0.58, 0); g.add(w); wings.push(w); }
  return { group: g, legs, head, wings, kind: 'chicken', phase: 0 };
}
function makeSpider() {
  const g = new THREE.Group(), body = mobSkin('spider', 'body');
  const ab = skinBox(0.9, 0.7, 0.9, body); ab.position.set(0, 0.55, 0.45); g.add(ab);
  const th = skinBox(0.5, 0.45, 0.5, body); th.position.set(0, 0.5, -0.1); g.add(th);
  const head = skinBox(0.6, 0.55, 0.5, body, false, mobSkin('spider', 'face')); head.position.set(0, 0.55, -0.55); g.add(head);
  const legs = [];
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, k = i % 4;
    const l = colBox(0.9, 0.1, 0.1, 0x2a2420); l.geometry.translate(side * 0.45, 0, 0);
    l.position.set(side * 0.2, 0.5, -0.3 + k * 0.2); l.rotation.y = (k - 1.5) * 0.35 * side; l.rotation.z = side * -0.4;
    g.add(l); legs.push(l);
  }
  return { group: g, legs, head, kind: 'spider', phase: 0 };
}
function makeBlaze() {
  const g = new THREE.Group();
  const head = skinBox(0.5, 0.5, 0.5, mobSkin('blaze', 'body'), false, mobSkin('blaze', 'face')); head.position.y = 1.4; g.add(head);
  const rods = [];
  for (let i = 0; i < 12; i++) { const r = colBox(0.12, 0.5, 0.12, i % 2 ? 0xffc030 : 0xffe070); g.add(r); rods.push(r); }
  const smoke = colBox(0.2, 0.5, 0.2, 0x403020); smoke.position.y = 0.4; g.add(smoke);
  return { group: g, head, rods, kind: 'blaze', phase: 0 };
}
function animBlaze(M, t) {
  M.rods.forEach((r, i) => {
    const ring = Math.floor(i / 4), a = t * (1.2 - ring * 0.3) * (ring % 2 ? -1 : 1) + (i % 4) / 4 * TAU;
    const rad = 0.6 - ring * 0.12;
    r.position.set(Math.cos(a) * rad, 1.1 - ring * 0.45 + Math.sin(t * 3 + i) * 0.05, Math.sin(a) * rad);
  });
}
function makeDragon() {
  const g = new THREE.Group();
  const B = mobSkin('dragon', 'body'), F = mobSkin('dragon', 'face'), W = mobSkin('dragon', 'wing');
  const body = skinBox(3, 2.4, 8, B); body.position.set(0, 0, 0); g.add(body);
  for (let i = 0; i < 5; i++) { const sp = colBox(0.3, 0.6, 0.8, 0x50505a); sp.position.set(0, 1.4, -3 + i * 1.5); g.add(sp); }
  const neck = new THREE.Group(); neck.position.set(0, 0.6, -4); g.add(neck);
  const segs = [];
  for (let i = 0; i < 4; i++) { const s = skinBox(1.1, 1.1, 1.2, B); s.position.set(0, 0, -0.6 - i * 1.15); neck.add(s); segs.push(s); }
  const head = new THREE.Group(); head.position.set(0, 0.2, -5.5); neck.add(head);
  const skull = skinBox(1.8, 1.4, 1.8, B, false, F); head.add(skull);
  const jaw = skinBox(1.4, 0.4, 2, B); jaw.position.set(0, -0.75, -1.4); head.add(jaw);
  const snout = skinBox(1.3, 0.7, 1.8, B, false, F); snout.position.set(0, -0.1, -1.6); head.add(snout);
  for (const x of [-0.5, 0.5]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.05), new THREE.MeshBasicMaterial({ color: 0xd060ff })); e.material.userData.keep = true; e.position.set(x, 0.25, -0.91); head.add(e); }
  const tail = new THREE.Group(); tail.position.set(0, 0.4, 4); g.add(tail);
  for (let i = 0; i < 8; i++) { const s = skinBox(1 - i * 0.08, 1 - i * 0.08, 1.3, B); s.position.set(0, 0, 0.7 + i * 1.25); tail.add(s); }
  const wings = [];
  for (const side of [-1, 1]) {
    const wg = new THREE.Group(); wg.position.set(side * 1.5, 0.8, -1.5); g.add(wg);
    const bone = colBox(7, 0.4, 0.4, 0x2a282e); bone.geometry.translate(side * 3.5, 0, 0); wg.add(bone);
    const mem = new THREE.Mesh(new THREE.BoxGeometry(7, 0.08, 5), new THREE.MeshLambertMaterial({ map: W, side: THREE.DoubleSide })); mem.geometry.translate(side * 3.5, 0, 2.4); wg.add(mem);
    const tip = new THREE.Group(); tip.position.set(side * 7, 0, 0); wg.add(tip);
    const bone2 = colBox(6, 0.3, 0.3, 0x2a282e); bone2.geometry.translate(side * 3, 0, 0); tip.add(bone2);
    const mem2 = new THREE.Mesh(new THREE.BoxGeometry(6, 0.08, 4), new THREE.MeshLambertMaterial({ map: W, side: THREE.DoubleSide })); mem2.geometry.translate(side * 3, 0, 1.9); tip.add(mem2);
    wings.push({ wg, tip, side });
  }
  for (const [x, z] of [[-1.2, -2.5], [1.2, -2.5], [-1.2, 2.5], [1.2, 2.5]]) { const l = skinBox(0.7, 2, 0.7, B, true); l.position.set(x, -0.8, z); l.rotation.x = 0.6; g.add(l); }
  return { group: g, wings, neck, head, jaw, tail, kind: 'dragon', phase: 0 };
}
function animDragon(D, t) {
  const f = Math.sin(t * 2.2);
  for (const w of D.wings) { w.wg.rotation.z = w.side * f * 0.55; w.tip.rotation.z = w.side * Math.sin(t * 2.2 - 0.7) * 0.5; }
  D.jaw.rotation.x = Math.max(0, Math.sin(t * 1.3)) * 0.3;
  D.tail.rotation.y = Math.sin(t * 0.9) * 0.2; D.neck.rotation.x = Math.sin(t * 0.7) * 0.1;
}
function makeCrystal() {
  const g = new THREE.Group();
  const base = colBox(1.4, 0.4, 1.4, 0x404040); base.position.y = 0.2; g.add(base);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshBasicMaterial({ color: 0xff70d0 }));
  const outer = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xc0a0ff, wireframe: true }));
  inner.position.y = outer.position.y = 1.4; g.add(inner, outer);
  inner.material.userData.keep = outer.material.userData.keep = true;
  return { group: g, inner, outer, kind: 'crystal', phase: 0 };
}

// ===================== 槍的模型（像槍械模組那樣：精緻的像素風零件，不是方塊堆的） =====================
const GUN_MAT_COL = { blk: [38, 38, 42], dgr: [72, 74, 80], wood: [150, 86, 44], tan: [190, 160, 110], olive: [96, 110, 70], sage: [120, 140, 110], gold: [220, 180, 70], lens: [60, 120, 200], smoke: [90, 110, 130], silver: [170, 172, 178] };
const gunMatCache = {};
function gunMat(k) {
  if (gunMatCache[k]) return gunMatCache[k];
  const c = GUN_MAT_COL[k];
  const tex = pixTex(8, 8, (x, y) => {
    let v = 0.9 + hash3(x, y, k.length) * 0.18;
    if (k === 'wood' && y % 3 === 0) v *= 0.82;
    if ((k === 'blk' || k === 'dgr') && (x === 0 || y === 0)) v *= 1.25;
    return mulC(c, v);
  });
  const m = new THREE.MeshLambertMaterial({ map: tex, transparent: k === 'smoke' || k === 'lens', opacity: k === 'smoke' ? 0.75 : 1 });
  if (k === 'lens') { m.emissive = new THREE.Color(0x103050); }
  return (gunMatCache[k] = m);
}
// [cx, cy, cz, w, h, d, 材質, 標記]（單位：像素，1/16 格；槍口朝 -Z、握把在原點）
const GUN_PARTS = {
  glock17: [[0, 1.4, -2.5, 2, 1.6, 8, 'blk'], [0, 0.25, -2.4, 1.8, 0.9, 7.2, 'dgr'], [0, -1.8, 0.7, 1.8, 3.6, 2.2, 'blk', 'mag'], [0, -0.55, -1.5, 0.5, 1, 1.4, 'blk'], [0, 1.4, -6.6, 1.1, 1, 0.3, 'dgr'], [0, 2.35, -6, 0.4, 0.35, 0.4, 'silver'], [0, 2.35, 1.1, 1, 0.35, 0.4, 'blk'], [0, -3.75, 0.7, 1.9, 0.35, 2.3, 'dgr', 'mag'], [0.95, 1.5, -1, 0.1, 0.8, 2, 'dgr']],
  mp5: [[0, 1, -3, 2, 2.4, 10, 'blk'], [0, 0.5, -9.8, 2.3, 2, 4.6, 'dgr'], [0, 1, -13, 0.8, 0.8, 2, 'blk'], [0, 2.6, -11.6, 0.8, 1, 0.8, 'blk'], [0, 2.5, 1, 1, 0.9, 1, 'blk'], [0, -2, 0.9, 1.6, 3.6, 2, 'blk'], [0, -0.5, -1, 0.5, 1, 1.6, 'blk'], [0, -1.8, -4.4, 1.4, 3, 1.6, 'blk', 'mag'], [0, -4.3, -3.9, 1.4, 2.2, 1.5, 'blk', 'mag'], [0, 1, 4, 0.8, 0.8, 5, 'dgr'], [0, 0.3, 6.7, 1.6, 3, 0.6, 'blk'], [0, 2.4, -7.6, 1, 0.8, 5.5, 'dgr']],
  ak47: [[0, 1, -2.5, 2, 2.2, 9, 'dgr'], [0, 2.25, -2.6, 1.8, 0.4, 8.4, 'blk'], [0, 0.6, -9.5, 2.2, 1.9, 5, 'wood'], [0, 1.85, -9.6, 1.6, 0.8, 4.4, 'wood'], [0, 2.2, -12.4, 1, 0.8, 2.4, 'blk'], [0, 1, -15, 0.8, 0.8, 7, 'blk'], [0, 2.1, -17.4, 0.6, 1.6, 0.6, 'blk'], [0, 1, -18.7, 1, 1, 1, 'blk'], [0, -2, 1.3, 1.6, 3.4, 1.8, 'wood'], [0, -0.4, -0.6, 0.5, 1, 1.6, 'blk'], [0, -1.5, -4.3, 1.4, 2.4, 2, 'blk', 'mag'], [0, -3.6, -3.5, 1.4, 2.2, 1.9, 'blk', 'mag'], [0, -5.4, -2.5, 1.4, 1.8, 1.8, 'blk', 'mag'], [0, 0.4, 5, 1.6, 2, 6, 'wood'], [0, -0.4, 7.6, 1.6, 3.2, 1.2, 'wood'], [1.05, 1.6, -1, 0.15, 0.6, 3, 'silver']],
  m16: [[0, 1.2, -2, 2, 2, 9, 'blk'], [0, 3, -1.2, 0.8, 1.2, 6, 'blk'], [0, 3.8, 1.4, 1, 0.6, 1, 'blk'], [0, -0.2, -1.5, 1.8, 1.4, 6, 'dgr'], [0, 1, -9, 2.4, 2.2, 6, 'blk'], [0, 1, -14.2, 0.7, 0.7, 5.6, 'blk'], [0, 2.6, -12.5, 0.6, 2.2, 0.8, 'blk'], [0, 1, -17.4, 0.9, 0.9, 1, 'blk'], [0, -2, 1.6, 1.5, 3, 1.8, 'blk'], [0, -2.8, -3.6, 1.4, 4.2, 2, 'dgr', 'mag'], [0, 0.6, 5.5, 1.6, 2.4, 6, 'blk'], [0, 0.1, 8.8, 1.8, 3.4, 0.6, 'blk']],
  p90: [[0, 0.5, -3, 2.6, 3.2, 14, 'blk'], [0, 2.6, -4, 2.2, 0.9, 10, 'smoke', 'mag'], [0, 2.6, -4, 1.2, 0.5, 9.6, 'gold', 'mag'], [0, 0.8, -10.8, 0.8, 0.8, 1.6, 'blk'], [0, -1.6, -1, 1.8, 1.8, 4, 'blk'], [0, -0.6, 3.6, 2.4, 3.4, 1, 'blk'], [0, 3.6, -6, 1.2, 1, 3, 'dgr'], [0, 3.6, -7.55, 1, 0.8, 0.1, 'lens'], [0, -1.4, -6, 1.6, 1.4, 1.4, 'dgr']],
  mg42: [[0, 1, -2, 2.2, 2.4, 10, 'blk'], [0, 1.2, -11, 2.2, 2.2, 9, 'dgr'], [0, 1.2, -16.2, 1, 1, 1.5, 'blk'], [-0.8, -1.4, -14, 0.4, 4, 0.4, 'blk'], [0.8, -1.4, -14, 0.4, 4, 0.4, 'blk'], [0, -2, 1.3, 1.5, 3.2, 1.8, 'blk'], [0, 0.4, 6, 1.6, 2.4, 6, 'wood'], [0, -0.2, 8.6, 1.7, 3.2, 1, 'wood'], [1.9, -1, -3, 1.6, 3, 3, 'olive', 'mag'], [1.1, 0.7, -3, 0.6, 0.6, 3, 'gold', 'mag'], [0, 2.5, -2, 1.8, 0.6, 7, 'blk'], [0, 3, 1, 0.8, 0.8, 0.8, 'blk'], [0, 2.8, -14.5, 0.5, 1, 0.5, 'blk']],
  light50: [[0, 1, -2, 2.4, 2.6, 11, 'sage'], [0, 1.4, -14, 1, 1, 14, 'blk'], [0, 1.4, -21.4, 1.8, 1.4, 2, 'blk'], [0, 4, -3, 1.4, 1.4, 8, 'blk'], [0, 4, -7.6, 2, 2, 1.6, 'blk'], [0, 4, 1.4, 1.8, 1.8, 1.4, 'blk'], [0, 4, -8.45, 1.6, 1.6, 0.1, 'lens'], [0, 2.9, -5, 0.8, 1, 0.8, 'dgr'], [0, 2.9, -1, 0.8, 1, 0.8, 'dgr'], [0, -2, 1.6, 1.5, 3, 1.8, 'blk'], [0, -1.6, -3, 1.6, 2.4, 2.4, 'blk', 'mag'], [0, 0.8, 6.5, 1.8, 2.6, 7, 'sage'], [0, 0.2, 10.2, 2, 3.6, 0.8, 'blk'], [0, 2.4, 6, 1.2, 0.6, 3, 'blk'], [0, 0, -9, 1.2, 0.6, 4, 'blk'], [1.4, 1.6, 0, 0.8, 0.3, 0.3, 'silver', 'bolt']],
  rpg7: [[0, 1, -2, 1.8, 1.8, 24, 'dgr'], [0, 1, -1, 2.4, 2.4, 5, 'wood'], [0, 1, 10.6, 2.8, 2.8, 2, 'dgr'], [0, 1, -15.4, 3.2, 3.2, 4, 'olive', 'mag'], [0, 1, -18.4, 1.8, 1.8, 2.2, 'olive', 'mag'], [0, 1, -19.9, 0.6, 0.6, 1, 'gold', 'mag'], [0, 1, -12.6, 1.6, 1.6, 1.6, 'olive', 'mag'], [0, -1.8, -2, 1.4, 3, 1.8, 'wood'], [0, -1.6, 3, 1.4, 2.6, 1.6, 'blk'], [1.4, 2.6, -3, 0.8, 1.4, 2, 'blk'], [1.4, 2.6, -4.05, 0.6, 0.6, 0.1, 'lens']],
};
const GUN_MUZZLE = { glock17: -6.8, mp5: -14, ak47: -19.2, m16: -17.9, p90: -11.6, mg42: -17, light50: -22.4, rpg7: -20.4 };
function buildGunModel(key) {
  const g = new THREE.Group(), mag = [], bolt = [];
  for (const [cx, cy, cz, w, h, d, m, tag] of GUN_PARTS[key]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w / 16, h / 16, d / 16), gunMat(m));
    mesh.position.set(cx / 16, cy / 16, cz / 16);
    g.add(mesh);
    if (tag === 'mag') mag.push(mesh);
    if (tag === 'bolt') bolt.push(mesh);
  }
  g.userData = { mag, bolt, muzzle: new THREE.Vector3(0, (key === 'light50' ? 1.4 : 1) / 16, GUN_MUZZLE[key] / 16), magBase: mag.map(m => m.position.clone()) };
  return g;
}
function gunIconCanvas(key) {
  const parts = GUN_PARTS[key];
  let z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of parts) { z0 = Math.min(z0, p[2] - p[5] / 2); z1 = Math.max(z1, p[2] + p[5] / 2); y0 = Math.min(y0, p[1] - p[4] / 2); y1 = Math.max(y1, p[1] + p[4] / 2); }
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const sc = Math.min((S - 4) / (z1 - z0), (S - 4) / (y1 - y0));
  const ox = (S - (z1 - z0) * sc) / 2, oy = (S - (y1 - y0) * sc) / 2;
  const sorted = parts.slice().sort((a, b) => a[0] - b[0]);
  for (const [cx, cy, cz, w, h, d, m] of sorted) {
    const c = GUN_MAT_COL[m];
    const x = ox + (z1 - (cz + d / 2)) * sc, y = oy + (y1 - (cy + h / 2)) * sc;
    ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(d * sc)), Math.max(1, Math.round(h * sc)));
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(d * sc)), 1);
  }
  return cv;
}

// ---- 手上拿的東西 ----
function makeItemMesh(stack, basic) {
  const g = new THREE.Group();
  if (!stack) return g;
  const D = IT[stack.id];
  if (!D) return g;
  if (D.gun) { const m = buildGunModel(D.gun); g.add(m); g.userData.gun = m; return g; }
  if (D.block != null) {
    const info = BINFO[D.block];
    if (info.render === 'cross' || info.render === 'torch') {
      const geo = extrudedGeometry(tileArt(info.key === 'torch' ? 'torch' : info.tex.side), 'tile' + info.key);
      const m = new THREE.Mesh(geo, basic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.position.set(0.4, 0.38, 0); g.add(m); g.userData.flat = true; return g;
    }
    const cube = texturedCube(info); cube.scale.setScalar(0.32); g.add(cube); g.userData.block = true;
    return g;
  }
  const art = itemArt(stack.id);
  if (!art) return g;
  const m = new THREE.Mesh(extrudedGeometry(art, stack.id), basic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.scale.setScalar(0.85); m.position.set(0.4, 0.38, 0);
  g.add(m); g.userData.flat = true;
  return g;
}
function heldKey(stack) { return stack ? stack.id + (IT[stack.id] && IT[stack.id].gun ? ':' + (stack.a > 0 ? 1 : 0) : '') : ''; }
function updateHeld(H, stack) {
  const key = heldKey(stack);
  if (H.heldKey === key) return;
  H.heldKey = key;
  while (H.held.children.length) H.held.remove(H.held.children[0]);
  if (!stack) return;
  const m = makeItemMesh(stack);
  if (m.userData.gun) {
    m.scale.setScalar(1.3);
    const mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));
    m.setRotationFromMatrix(mx); m.position.set(0, 0, -0.05);
  } else if (m.userData.block) { m.scale.setScalar(0.75); m.position.set(0, -0.05, -0.12); }
  else { m.scale.setScalar(0.62); m.rotation.set(-Math.PI / 2, 0, -Math.PI / 4 * 3); }
  H.held.add(m);
}
