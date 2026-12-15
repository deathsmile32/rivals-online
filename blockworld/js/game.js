'use strict';
// ===================== 遊戲主體 =====================
const GRAV = 32, JUMP_V = 9.2, WALK = 4.3, SPRINT = 5.6, SNEAK = 1.3, FLY = 10.9, REACH = 5;
const DAY_LEN = 600;
let renderer = null, game = null;

const GUN_VM_SCALE = 0.4;
function placeArm(mesh, hand, dir) {
  const d = dir.clone().normalize();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
  mesh.position.copy(hand).addScaledVector(d, -0.72 * mesh.scale.y);
}
class Player {
  constructor(id, name, local) {
    this.id = id; this.name = name; this.local = !!local;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.netPos = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.hw = 0.3; this.h = 1.8; this.eye = 1.62;
    this.onGround = false; this.sneak = false; this.sprint = false; this.fly = false;
    this.hp = 20; this.food = 20; this.sat = 5; this.exh = 0; this.air = 10;
    this.inv = new Array(36).fill(null); this.armor = [null, null, null, null]; this.sel = 0;
    this.dim = 'ow'; this.spawn = null; this.alive = true; this.fireT = 0; this.hurtT = 0; this.invT = 0;
    this.fallTop = null; this.model = null; this.swing = 0; this.heldId = ''; this.sleeping = 0; this.armorIds = [null, null, null, null];
    this.portalT = 0; this.regenT = 0; this.starveT = 0; this.drownT = 0; this.lavaT = 0; this.gapT = 0;
    this.variant = Math.abs(strSeed(name)) % 64;
  }
  held() { return this.inv[this.sel]; }
  look(out) { const cp = Math.cos(this.pitch); return (out || new THREE.Vector3()).set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); }
  eyePos(out) { return (out || new THREE.Vector3()).set(this.pos.x, this.pos.y + (this.sneak ? this.eye - 0.25 : this.eye), this.pos.z); }
  center() { return new THREE.Vector3(this.pos.x, this.pos.y + 0.9, this.pos.z); }
  count(id) { let n = 0; for (const s of this.inv) if (s && s.id === id) n += s.n; return n; }
  remove(id, n) {
    for (let i = 0; i < 36 && n > 0; i++) { const s = this.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (s.n <= 0) this.inv[i] = null; } }
    return n <= 0;
  }
  // 放進物品欄，傳回放不下的數量
  add(stack) {
    if (!stack) return 0;
    let n = stack.n;
    const ms = maxStack(stack.id);
    if (!IT[stack.id].dur) for (let i = 0; i < 36 && n > 0; i++) { const s = this.inv[i]; if (s && s.id === stack.id && s.n < ms) { const k = Math.min(n, ms - s.n); s.n += k; n -= k; } }
    for (let i = 0; i < 36 && n > 0; i++) if (!this.inv[i]) { const k = Math.min(n, ms); this.inv[i] = Object.assign({}, stack, { n: k }); n -= k; }
    return n;
  }
  armorPts() { let p = 0; for (const a of this.armor) if (a) p += IT[a.id].pts || 0; return p; }
  data() { return { pos: [this.pos.x, this.pos.y, this.pos.z], dim: this.dim, yaw: this.yaw, pitch: this.pitch, hp: this.hp, food: this.food, sat: this.sat, inv: this.inv, armor: this.armor, sel: this.sel, spawn: this.spawn, fly: this.fly }; }
  load(d) {
    if (!d) return;
    this.pos.set(d.pos[0], d.pos[1], d.pos[2]); this.dim = d.dim || 'ow'; this.yaw = d.yaw || 0; this.pitch = d.pitch || 0;
    this.hp = d.hp > 0 ? d.hp : 20; this.food = d.food != null ? d.food : 20; this.sat = d.sat || 0;
    this.inv = (d.inv || []).slice(0, 36); while (this.inv.length < 36) this.inv.push(null);
    this.inv = this.inv.map(s => (s && IT[s.id] ? s : null));
    this.armor = (d.armor || [null, null, null, null]).map(s => (s && IT[s.id] ? s : null)); this.sel = d.sel || 0; this.spawn = d.spawn || null; this.fly = !!d.fly;
  }
}

// ===================== 粒子 =====================
class Particles {
  constructor(scene, max) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.grav = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = g;
    this.mesh = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, sizeAttenuation: true }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  add(x, y, z, vx, vy, vz, r, gg, b, life, grav) {
    let i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = r; this.col[i * 3 + 1] = gg; this.col[i * 3 + 2] = b;
    this.life[i] = life; this.grav[i] = grav == null ? 14 : grav;
  }
  burst(x, y, z, rgb, n, spd, life, grav) {
    for (let k = 0; k < n; k++) this.add(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6,
      (Math.random() - 0.5) * spd, Math.random() * spd * 0.8, (Math.random() - 0.5) * spd, rgb[0] * (0.8 + Math.random() * 0.3), rgb[1] * (0.8 + Math.random() * 0.3), rgb[2] * (0.8 + Math.random() * 0.3), life * (0.6 + Math.random() * 0.6), grav);
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const j = --this.n;
        for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] = this.pos[j * 3 + k]; this.vel[i * 3 + k] = this.vel[j * 3 + k]; this.col[i * 3 + k] = this.col[j * 3 + k]; }
        this.life[i] = this.life[j]; this.grav[i] = this.grav[j]; i--; continue;
      }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
  clear() { this.n = 0; }
}

class Game {
  constructor(opts) {
    this.opts = opts;
    this.mode = opts.mode || 'solo';
    this.isHost = this.mode !== 'client';
    this.meta = opts.meta;
    this.gta = !!this.meta.gta;
    this.home = this.gta ? 'gta' : 'ow';
    this.kind = this.meta.kind || '';
    this.life = this.kind === 'life';
    if (this.kind === 'oneblock') this.home = 'ob';
    if (this.kind === 'island') this.home = 'isl';
    this.gunMode = !!this.meta.gun || this.gta;
    this.creative = this.meta.mode === 'creative';
    this.hardcore = this.meta.mode === 'hardcore';
    this.diff = this.meta.diff || 'normal';
    this.net = opts.net || null;
    this.seed = this.meta.seed;
    this.worlds = {};
    this.save = opts.save || {};
    this.info = Object.assign({ links: [], dragonDead: false, crystals: null, dragonHp: 200, won: {} }, this.save.info || {});
    this.time = this.save.time != null ? this.save.time : 30;
    this.players = new Map(); this.mobs = new Map(); this.items = new Map(); this.projs = new Map(); this.tnts = [];
    this.pdata = this.save.players || {};
    this.paused = false; this.over = false; this.t = 0; this.chat = [];
    this.input = { keys: {}, mouseL: false, mouseR: false, lPressed: false, rPressed: false };
    this.touchMove = { x: 0, y: 0 }; this.touchJump = false; this.touchSneak = false;
    this.view = 0; // 0 第一人稱 1 第三人稱背後 2 前面
    this.mine = null; this.useT = 0; this.atkCD = 0; this.bowT = 0; this.eatT = 0;
    this.gun = { cd: 0, burst: 0, reload: 0, bolt: 0, ads: false, kick: 0, flash: 0, trigger: false };
    this.shake = 0; this.dmgFlash = 0; this.bob = 0; this.swingT = 0; this.vmSwap = 0;
    this.lastNet = 0; this.lastSave = 0; this.spawnT = 0;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(SET.fov, innerWidth / innerHeight, 0.05, 500);
    this.camera.rotation.order = 'YXZ';
    this.amb = new THREE.AmbientLight(0xffffff, 0.7); this.scene.add(this.amb);
    this.sunL = new THREE.DirectionalLight(0xffffff, 0.55); this.sunL.position.set(0.4, 1, 0.3); this.scene.add(this.sunL);
    this.particles = new Particles(this.scene, 900);
    this.entGroup = new THREE.Group(); this.scene.add(this.entGroup);
    this.buildSky();
    this.buildHighlight();
    this.buildViewmodel();
    this.tracers = [];
    // 本地玩家
    const myName = opts.name || '玩家';
    this.me = new Player(opts.localId || 'H', myName, true);
    this.players.set(this.me.id, this.me);
    if (this.isHost) {
      const ow = this.getWorld(this.home);
      let pd = this.pdata[myName];
      if (!pd && this.save.owner && this.pdata[this.save.owner] && this.mode === 'solo') { pd = this.pdata[this.save.owner]; delete this.pdata[this.save.owner]; }
      if (pd) this.me.load(pd);
      else this.placeAtSpawn(this.me);
      if (!this.save.animalsSpawned) { for (const [type, x, y, z] of ow.info.animals || []) this.spawnMob(type, this.home, x, y, z); }
      if (this.creative) this.me.fly = this.me.fly || false;
    } else {
      this.applyInit(opts.init);
    }
    this.setDim(this.me.dim, true);
    if (this.isHost) this.ensureDragon();
    if (this.gta) this.initGTA();
    if (this.kind) this.initMode3();
  }

  // ---------- 世界與維度 ----------
  getWorld(dim) {
    if (this.worlds[dim]) return this.worlds[dim];
    const w = generateWorld(dim, this.seed + (dim === 'nether' ? 1000 : dim === 'end' ? 2000 : 0), this.gunMode, !!this.meta.inf);
    const ch = this.save.changes && this.save.changes[dim];
    if (ch) w.importChanges(ch);
    const tl = this.save.tiles && this.save.tiles[dim];
    if (tl) { for (const [i, obj] of tl) w.tiles.set(i, obj); }
    if (!this.isHost) { if (this.pendingDim && this.pendingDim[dim]) this.applyPending(w); else this.send({ t: 'dimreq', d: dim }); }
    w.onChange = (x, y, z, id, old, light, hm) => this.onBlockChange(w, x, y, z, id, old, light, hm);
    this.worlds[dim] = w;
    if (dim === 'end' && this.info.dragonDead) this.openExitPortal(w, true);
    return w;
  }
  placeAtSpawn(p) {
    const w = this.getWorld(this.home);
    const s = (this.gta && this.gtaSpawn) ? this.gtaSpawn(p) : w.info.spawn;
    p.dim = this.home;
    let y = s[1];
    while (y < w.SY - 2 && (BINFO[w.get(s[0], y, s[2])].solid || BINFO[w.get(s[0], y + 1, s[2])].solid)) y++;
    p.pos.set(s[0], y, s[2]); p.vel.set(0, 0, 0);
  }
  setDim(dim, first) {
    const p = this.me;
    if (this.mesher) this.mesher.dispose();
    for (const [, m] of this.mobs) this.removeModel(m);
    for (const [, it] of this.items) if (it.mesh) { this.entGroup.remove(it.mesh); it.mesh = null; }
    for (const [, pr] of this.projs) if (pr.mesh) { this.entGroup.remove(pr.mesh); pr.mesh = null; }
    p.dim = dim;
    this.world = this.getWorld(dim);
    this.mesher = new Mesher(this.world, this.scene);
    this.mesher.dist = clamp(SET.dist, 2, 12);
    this.particles.clear();
    this.applyDimLook();
    this.loadingT = 1.2;
    if (!first) SFX.play('portal');
  }
  applyDimLook() {
    const d = this.world.dim;
    this.clouds.visible = this.stars.visible = this.sun.visible = this.moon.visible = SKY_DIMS.includes(d);
    this.endSky.visible = d === 'end';
  }
  onBlockChange(w, x, y, z, id, old, light, hm) {
    if (w === this.world && this.mesher) this.mesher.onBlock(x, y, z, light, hm);
  }

  // ---------- 天空 ----------
  buildSky() {
    const sunTex = pixTex(16, 16, (x, y) => (x > 2 && x < 13 && y > 2 && y < 13 ? (x > 4 && x < 11 && y > 4 && y < 11 ? [255, 255, 210] : [255, 236, 120]) : null));
    const moonTex = pixTex(16, 16, (x, y) => (x > 3 && x < 12 && y > 3 && y < 12 ? ((x + y) % 5 === 0 ? [180, 180, 200] : [230, 230, 240]) : null));
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false })); this.sun.scale.set(40, 40, 1);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false })); this.moon.scale.set(30, 30, 1);
    this.scene.add(this.sun, this.moon);
    const sp = [];
    const r = mulberry32(7);
    for (let i = 0; i < 600; i++) { const a = r() * TAU, b = Math.acos(r() * 2 - 1); if (Math.cos(b) < 0.05) continue; sp.push(Math.sin(b) * Math.cos(a) * 300, Math.cos(b) * 300, Math.sin(b) * Math.sin(a) * 300); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.scene.add(this.stars);
    const cc = document.createElement('canvas'); cc.width = cc.height = 64;
    const cx = cc.getContext('2d'); const cr = mulberry32(11);
    for (let i = 0; i < 70; i++) { const x = Math.floor(cr() * 64), y = Math.floor(cr() * 64), w = 2 + Math.floor(cr() * 6), h = 1 + Math.floor(cr() * 3); cx.fillStyle = '#fff'; cx.fillRect(x, y, w, h); }
    const ct = new THREE.CanvasTexture(cc); ct.magFilter = ct.minFilter = THREE.NearestFilter; ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(4, 4);
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
    this.clouds.rotation.x = -Math.PI / 2; this.clouds.position.y = 110; this.scene.add(this.clouds);
    const et = pixTex(16, 16, (x, y) => mulC([40, 30, 48], 0.7 + hash3(x, y, 3) * 0.6));
    et.wrapS = et.wrapT = THREE.RepeatWrapping; et.repeat.set(30, 30);
    this.endSky = new THREE.Mesh(new THREE.SphereGeometry(300, 16, 12), new THREE.MeshBasicMaterial({ map: et, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.scene.add(this.endSky);
    this.scene.background = new THREE.Color(0x8fc4ff);
  }
  dayInfo() {
    const f = (this.time % DAY_LEN) / DAY_LEN;
    const sunH = Math.sin(f * TAU);
    const light = clamp(sunH * 2.2 + 0.45, 0.2, 1);
    return { f, sunH, light, night: sunH < -0.12 };
  }
  updateSky() {
    const d = this.world.dim, cam = this.camera.position;
    const U = this.mesher.uni;
    const bright = SET.bright / 100;
    U.uGamma.value = lerp(1.25, 0.62, bright);
    let sky, fogN, fogF, amb = lerp(0.03, 0.12, bright), day = 1;
    const far = this.mesher.dist * CS;
    if (SKY_DIMS.includes(d)) {
      const di = this.dayInfo(); day = di.light;
      const dayC = new THREE.Color(0x8fc4ff), nightC = new THREE.Color(0x0a0d1a), dusk = new THREE.Color(0xf08a50);
      sky = nightC.clone().lerp(dayC, clamp((day - 0.14) / 0.86, 0, 1));
      const duskK = Math.max(0, 1 - Math.abs(di.sunH) * 4) * 0.5;
      sky.lerp(dusk, duskK);
      fogN = far * 0.55; fogF = far * 0.95;
      const a = di.f * TAU;
      this.sun.position.set(cam.x + Math.cos(a) * 250, cam.y + Math.sin(a) * 250, cam.z + 30);
      this.moon.position.set(cam.x - Math.cos(a) * 250, cam.y - Math.sin(a) * 250, cam.z - 30);
      this.stars.position.copy(cam); this.stars.material.opacity = clamp(1 - day * 1.6, 0, 1);
      this.clouds.position.x = cam.x + ((this.t * 1.2) % 200) - 100; this.clouds.position.z = cam.z; this.clouds.material.opacity = 0.75 * clamp(day, 0.2, 1);
    } else if (d === 'nether') { sky = new THREE.Color(0x3a0e0a); fogN = 14; fogF = Math.min(far, 64); amb = lerp(0.3, 0.45, bright); day = 0; U.uGamma.value = lerp(1.1, 0.75, bright); }
    else { sky = new THREE.Color(0x120d18); fogN = far * 0.5; fogF = far; amb = lerp(0.42, 0.56, bright); day = 0; this.endSky.position.copy(cam); }
    // 水裡、岩漿裡
    const headId = this.world.get(cam.x, cam.y, cam.z);
    if (headId === B_WATER) { sky = new THREE.Color(0x1c3c8c).multiplyScalar(Math.max(0.25, day)); fogN = 1; fogF = 16; }
    else if (headId === B_LAVA) { sky = new THREE.Color(0xd05010); fogN = 0.2; fogF = 2.5; }
    this.scene.background = sky;
    U.fogColor.value.copy(sky); U.fogNear.value = fogN; U.fogFar.value = fogF; U.uDay.value = day; U.uAmb.value = amb;
    if (!this.scene.fog) this.scene.fog = new THREE.Fog(sky, fogN, fogF);
    this.scene.fog.color.copy(sky); this.scene.fog.near = fogN; this.scene.fog.far = fogF;
    // 給模型用的光
    const lv = SKY_DIMS.includes(d) ? Math.max(0.25, day) : d === 'nether' ? 0.6 : 0.75;
    this.amb.intensity = 0.45 + lv * 0.45; this.sunL.intensity = lv * 0.5;
  }
  // 實體所在位置的亮度（讓晚上和洞穴裡的生物變暗）
  lightAt(pos) {
    const w = this.world;
    let s = w.sky(pos.x, pos.y + 1, pos.z) * (SKY_DIMS.includes(w.dim) ? this.mesher.uni.uDay.value : 0);
    s = Math.max(s, this.mesher.uni.uAmb.value * 1.4);
    // 附近的火把
    const k = w.lights.get(w.ckey(clamp(pos.x | 0, 0, w.SX - 1), clamp(pos.y | 0, 0, w.SY - 1), clamp(pos.z | 0, 0, w.SZ - 1)));
    if (k) for (const i of k) { const [x, y, z] = w.xyz(i); const d = Math.abs(x - pos.x) + Math.abs(y - pos.y) + Math.abs(z - pos.z); s = Math.max(s, 1 - d / 13); }
    return Math.pow(clamp(s, 0.08, 1), this.mesher.uni.uGamma.value);
  }

  // ---------- 方塊框、裂痕 ----------
  buildHighlight() {
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.hl = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
    this.hl.visible = false; this.scene.add(this.hl);
    this.crackMats = [];
    for (let i = 0; i < 10; i++) this.crackMats.push(new THREE.MeshBasicMaterial({ map: tileTexture('crack' + i), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), this.crackMats[0]);
    this.crack.visible = false; this.scene.add(this.crack);
  }
  // ---------- 第一人稱手和物品 ----------
  buildViewmodel() {
    this.vscene = new THREE.Scene();
    this.vcam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.01, 10);
    this.vscene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const l = new THREE.DirectionalLight(0xffffff, 0.6); l.position.set(0.5, 1, 0.8); this.vscene.add(l);
    this.vm = new THREE.Group(); this.vscene.add(this.vm);
    this.vmArm = null; this.vmItem = null; this.vmKey = null;
  }
  refreshViewmodel() {
    const st = this.me.held();
    const key = heldKey(st) + '|' + this.me.variant;
    if (key === this.vmKey) return;
    this.vmKey = key;
    while (this.vm.children.length) this.vm.remove(this.vm.children[0]);
    this.vmArm = skinBox(0.24, 0.75, 0.24, playerSkin('arm', this.me.variant), true);
    this.vmArm2 = null; this.vmItem = null;
    this.vm.add(this.vmArm);
    if (st) {
      const m = makeItemMesh(st);
      this.vmItem = m;
      if (m.userData.gun) {
        m.scale.setScalar(GUN_VM_SCALE);
        this.vmArm2 = skinBox(0.22, 0.75, 0.22, playerSkin('arm', this.me.variant), true);
        this.vmArm.scale.setScalar(0.55); this.vmArm2.scale.setScalar(0.55);
        this.vm.add(this.vmArm2);
      } else if (m.userData.block) { m.scale.setScalar(0.4); m.rotation.set(0.15, 0.75, 0); }
      else { m.scale.setScalar(0.5); m.rotation.set(0.6, 1.2, 0.4); }
      this.vm.add(m);
    }
    this.vmSwap = 0.25;
  }
  // ---------- 方塊互動 ----------
  targetBlock() {
    const p = this.me, o = p.eyePos(), d = p.look();
    const reach = this.creative ? 6 : REACH;
    return this.world.raycast(o, d, reach, id => !BINFO[id].liquid && id !== BL.fire && (BINFO[id].solid || BINFO[id].render !== 'cube' || BINFO[id].key === 'nether_portal'));
  }
  entityHitboxes(dim, excludeId) {
    const list = [];
    for (const [, m] of this.mobs) if (m.dim === dim && !m.dead) list.push({ kind: 'mob', e: m });
    for (const [, p] of this.players) if (p.dim === dim && p.alive && p.id !== excludeId && !p.spectator) list.push({ kind: 'player', e: p });
    return list;
  }
  // 射線打生物／玩家（最近的一個）
  rayEntity(o, d, maxD, excludeId) {
    let best = null;
    for (const h of this.entityHitboxes(this.world.dim, excludeId)) {
      const e = h.e;
      if (e.type === 'dragon') {
        for (const [c, r, part] of this.dragonSpheres(e)) {
          const oc = new THREE.Vector3().subVectors(o, c), b = oc.dot(d), cc = oc.lengthSq() - r * r, disc = b * b - cc;
          if (disc < 0) continue;
          const t = -b - Math.sqrt(disc);
          if (t > 0 && t < maxD && (!best || t < best.dist)) best = { kind: h.kind, e, dist: t, head: part === 'head' };
        }
        continue;
      }
      const hw = e.hw + 0.05, ex = e.netPos && !this.isHost && h.kind === 'mob' ? e.pos : e.pos;
      const min = [ex.x - hw, ex.y, ex.z - hw], max = [ex.x + hw, ex.y + e.h, ex.z + hw];
      let t0 = 0, t1 = maxD;
      const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
      let ok = true;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(dd[i]) < 1e-9) { if (oo[i] < min[i] || oo[i] > max[i]) { ok = false; break; } continue; }
        let a = (min[i] - oo[i]) / dd[i], b = (max[i] - oo[i]) / dd[i];
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && (!best || t0 < best.dist)) {
        const hy = o.y + d.y * t0;
        const headY = e.pos.y + e.h - (e.type === 'spider' || e.type === 'pig' || e.type === 'cow' || e.type === 'sheep' || e.type === 'chicken' || e.type === 'creeper' ? 0.45 : 0.5);
        best = { kind: h.kind, e, dist: t0, head: hy >= headY && e.type !== 'crystal' };
      }
    }
    return best;
  }
  canPlaceAt(x, y, z) {
    const w = this.world;
    if (!w.inB(x, y, z)) return false;
    if (!BINFO[w.get(x, y, z)].replace) return false;
    for (const h of this.entityHitboxes(w.dim)) {
      const e = h.e;
      if (e.type === 'crystal' || e.type === 'dragon') continue;
      if (x + 1 > e.pos.x - e.hw && x < e.pos.x + e.hw && y + 1 > e.pos.y && y < e.pos.y + e.h && z + 1 > e.pos.z - e.hw && z < e.pos.z + e.hw) return false;
    }
    return true;
  }
  // 放置／破壞（本地先做，再通知房主）
  setBlock(x, y, z, id, m, drops) {
    const w = this.world;
    w.set(x, y, z, id, m || 0);
    if (this.isHost) {
      this.broadcast({ t: 'blk', d: w.dim, x, y, z, id, m: m || 0 });
      if (drops) for (const s of drops) this.spawnItem(s, w.dim, x + 0.5, y + 0.3, z + 0.5, (Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2);
    } else this.send({ t: 'blk', d: w.dim, x, y, z, id, m: m || 0, drops });
  }
  blockDrops(bid, x, y, z, held) {
    const info = BINFO[bid], out = [];
    const r = Math.random();
    switch (info.key) {
      case 'oak_leaves': case 'birch_leaves': if (r < 0.05 && info.key === 'oak_leaves') out.push(newStack('apple')); else if (r < 0.08) out.push(newStack('stick', 1 + Math.floor(Math.random() * 2))); return out;
      case 'gravel': out.push(newStack(r < 0.12 ? 'flint' : 'gravel')); return out;
      case 'redstone_ore': out.push(newStack('redstone', 4 + Math.floor(Math.random() * 2))); return out;
      case 'glowstone': out.push(newStack('glowstone_dust', 2 + Math.floor(Math.random() * 3))); return out;
      case 'lit_furnace': case 'furnace': out.push(newStack('furnace')); break;
      case 'tall_grass': if (r < 0.04) out.push(newStack('apple')); return out;
      default: if (info.drop && IT[info.drop]) out.push(newStack(info.drop));
    }
    // 箱子／熔爐裡的東西
    const t = this.world.tiles.get(this.world.idx(x, y, z));
    if (t) { if (t.items) for (const s of t.items) if (s) out.push(s); if (t.slots) for (const s of t.slots) if (s) out.push(s); }
    return out;
  }
  breakBlock(hit) {
    const w = this.world, { x, y, z } = hit, bid = w.get(x, y, z);
    if (!bid) return;
    const info = BINFO[bid], held = this.me.held();
    const bi = breakInfo(bid, held, this.creative);
    const drops = !this.creative && bi.drop ? this.blockDrops(bid, x, y, z, held) : null;
    // 床：另一半也拆掉
    if (info.key === 'bed') {
      const m = w.getMeta(x, y, z), dv = DIR_VEC[m & 3], s = (m & 4) ? -1 : 1;
      const ox = x + dv[0] * s, oz = z + dv[2] * s;
      if (w.get(ox, y, oz) === BL.bed) this.setBlock(ox, y, oz, 0, 0);
      if (this.me.spawn && Math.abs(this.me.spawn.x - x) < 2 && Math.abs(this.me.spawn.z - z) < 2) { /* 保留重生點直到下次死亡才檢查 */ }
    }
    this.setBlock(x, y, z, 0, 0, drops);
    this.blockFx(bid, x, y, z);
    if (info.key === 'glass' || info.key === 'ice') SFX.play('glass'); else SFX.play('break');
    // 傳送門的框被拆掉 → 傳送門消失
    if (info.key === 'obsidian') this.checkPortalBreak(x, y, z);
    if (held && IT[held.id].tool && !this.creative && info.hard > 0) this.useDurability(this.me.sel, 1);
    this.addExh(0.005);
  }
  blockFx(bid, x, y, z) {
    const info = BINFO[bid];
    const avg = tileAvg[info.tex.side] || [128, 128, 128];
    this.particles.burst(x + 0.5, y + 0.5, z + 0.5, [avg[0] / 255, avg[1] / 255, avg[2] / 255], 14, 4, 0.7);
  }
  useDurability(slot, n) {
    const s = this.me.inv[slot]; if (!s || !IT[s.id].dur) return;
    s.d = (s.d || 0) + n;
    if (s.d >= IT[s.id].dur) { this.me.inv[slot] = null; SFX.play('break'); UI.toast(IT[s.id].zh + ' 壞掉了！'); }
  }
  placeBlock(hit, st) {
    const w = this.world, p = this.me, D = IT[st.id];
    let x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    // 可以直接取代的方塊（草、水）
    if (BINFO[w.get(hit.x, hit.y, hit.z)].replace && hit.id !== BL.nether_portal) { x = hit.x; y = hit.y; z = hit.z; }
    if (!this.canPlaceAt(x, y, z)) return false;
    const bid = D.block, info = BINFO[bid];
    // 需要下面有支撐的
    if ((info.render === 'cross' && info.key !== 'torch') && ![BL.grass, BL.dirt, BL.snowy_grass, BL.sand].includes(w.get(x, y - 1, z))) return false;
    if (info.key === 'torch' && !BINFO[w.get(x, y - 1, z)].solid && !(hit.ny === 0 && BINFO[hit.id].solid)) return false;
    if (info.key === 'cactus' && ![BL.sand, BL.cactus].includes(w.get(x, y - 1, z))) return false;
    let m = 0;
    if (info.dir) {
      const d = p.look(); let best = 0, bv = -9;
      for (let i = 0; i < 4; i++) { const v = -(DIR_VEC[i][0] * d.x + DIR_VEC[i][2] * d.z); if (v > bv) { bv = v; best = i; } }
      m = best;
    }
    if (info.key === 'bed') {
      const d = p.look(); let best = 0, bv = -9;
      for (let i = 0; i < 4; i++) { const v = DIR_VEC[i][0] * d.x + DIR_VEC[i][2] * d.z; if (v > bv) { bv = v; best = i; } }
      const hx = x + DIR_VEC[best][0], hz = z + DIR_VEC[best][2];
      if (!this.canPlaceAt(hx, y, hz) || !BINFO[w.get(x, y - 1, z)].solid) return false;
      this.setBlock(x, y, z, bid, best);
      this.setBlock(hx, y, hz, bid, best | 4);
    } else {
      this.setBlock(x, y, z, bid, m);
      if (info.key === 'chest') { const t = { type: 'chest', items: new Array(27).fill(null) }; w.tiles.set(w.idx(x, y, z), t); if (!this.isHost) this.send({ t: 'tileset', d: w.dim, x, y, z, data: t }); }
      if (info.key === 'furnace') { const t = { type: 'furnace', slots: [null, null, null], burn: 0, burnMax: 0, cook: 0 }; w.tiles.set(w.idx(x, y, z), t); if (!this.isHost) this.send({ t: 'tileset', d: w.dim, x, y, z, data: t }); }
    }
    if (!this.creative) { st.n--; if (st.n <= 0) p.inv[p.sel] = null; }
    SFX.play('place');
    this.swingT = 0.3;
    return true;
  }
  // 右鍵點方塊（工作台、箱子、熔爐、床…）
  interactBlock(hit) {
    const w = this.world, info = BINFO[hit.id], st = this.me.held();
    switch (info.key) {
      case 'crafting_table': UI.openScreen('craft'); return true;
      case 'chest': case 'furnace': case 'lit_furnace': {
        const i = w.idx(hit.x, hit.y, hit.z);
        if (!w.tiles.get(i)) w.tiles.set(i, info.key === 'chest' ? { type: 'chest', items: new Array(27).fill(null) } : { type: 'furnace', slots: [null, null, null], burn: 0, burnMax: 0, cook: 0 });
        UI.openScreen(info.key === 'chest' ? 'chest' : 'furnace', { x: hit.x, y: hit.y, z: hit.z, dim: w.dim });
        if (!this.isHost) this.send({ t: 'open', d: w.dim, x: hit.x, y: hit.y, z: hit.z });
        return true;
      }
      case 'smithing_table': UI.openScreen('smith'); return true;
      case 'bed': this.trySleep(hit); return true;
      case 'tnt': if (st && st.id === 'flint_and_steel') { this.req({ t: 'ignite', d: w.dim, x: hit.x, y: hit.y, z: hit.z }); this.useDurability(this.me.sel, 1); return true; } return false;
      case 'end_portal_frame':
        if (st && st.id === 'eye_of_ender') {
          this.setBlock(hit.x, hit.y, hit.z, BL.end_portal_frame_eye, 0);
          if (!this.creative) { st.n--; if (st.n <= 0) this.me.inv[this.me.sel] = null; }
          SFX.play('portal');
          this.req({ t: 'checkend', x: hit.x, y: hit.y, z: hit.z });
          return true;
        }
        return false;
    }
    return false;
  }
  trySleep(hit) {
    const p = this.me;
    p.spawn = { dim: this.world.dim, x: hit.x + 0.5, y: hit.y + 0.6, z: hit.z + 0.5 };
    if (this.world.dim !== this.home) { this.explode(this.world.dim, new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), 4, p.id, true); UI.toast('在這個維度不能睡覺！床爆炸了'); p.spawn = null; return; }
    if (!this.dayInfo().night) { UI.toast('重生點已設定。只有晚上才能睡覺'); return; }
    for (const [, m] of this.mobs) if (m.dim === this.home && m.D.hostile && m.D.ai !== 'cop' && m.pos.distanceTo(p.pos) < 8) { UI.toast('附近有怪物，現在不能睡覺'); return; }
    p.sleeping = 3;
    UI.toast('重生點已設定。晚安…');
    UI.sleepFade();
    this.req({ t: 'sleep' });
  }

  // ---------- 使用物品 ----------
  useItem(fresh) {
    const p = this.me, st = p.held();
    const hit = this.targetBlock();
    if (fresh && hit && !(p.sneak && st)) { if (this.interactBlock(hit)) { this.swingT = 0.3; return; } }
    if (!st) return;
    const D = IT[st.id];
    if (D.gun) return; // 槍的右鍵是瞄準
    if (D.armor != null) { if (fresh) { const s = D.armor, old = p.armor[s]; p.armor[s] = st; p.inv[p.sel] = old; SFX.play('place'); } return; }
    if (D.block != null) { if (hit && (fresh || this.useT <= 0)) { if (this.placeBlock(hit, st)) this.useT = 0.2; } return; }
    if (D.food) { if (p.food < 20 || D.gold || this.creative) this.eatT += 0; return; }
    if (D.use === 'throw' && fresh) { this.throwProj('pearl'); if (!this.creative) { st.n--; if (st.n <= 0) p.inv[p.sel] = null; } return; }
    if (D.use === 'eye' && fresh) {
      if (hit && hit.id === BL.end_portal_frame) return;
      this.throwProj('eye'); if (!this.creative) { st.n--; if (st.n <= 0) p.inv[p.sel] = null; } return;
    }
    if (D.use === 'ignite' && fresh && hit) {
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      if (this.world.get(x, y, z) === 0) {
        this.req({ t: 'fire', d: this.world.dim, x, y, z });
        this.useDurability(p.sel, 1); SFX.play('fire'); this.swingT = 0.3;
      }
      return;
    }
  }
  throwProj(kind) {
    const p = this.me, d = p.look(), o = p.eyePos().addScaledVector(d, 0.4);
    const v = d.clone().multiplyScalar(kind === 'pearl' ? 24 : 12);
    this.req({ t: 'proj', kind, d: this.world.dim, p: [o.x, o.y, o.z], v: [v.x, v.y, v.z] });
    SFX.play('throw'); this.swingT = 0.3;
  }

  // ---------- 攻擊 ----------
  meleeDamage(st) {
    if (!st) return 1;
    const D = IT[st.id];
    return D.dmg || 1;
  }
  attack(target) {
    const p = this.me, st = p.held();
    if (this.atkCD > 0) return;
    const D = st && IT[st.id];
    this.atkCD = D && D.tool === 'sword' ? 0.55 : D && D.tool === 'axe' ? 0.9 : 0.4;
    let dmg = this.meleeDamage(st);
    const crit = !p.onGround && p.vel.y < 0 && !p.inWater;
    if (crit) dmg *= 1.5;
    const d = p.look(); const kb = [d.x * (p.sprint ? 1.6 : 1), d.z * (p.sprint ? 1.6 : 1)];
    if (target.kind === 'mob') this.req({ t: 'hitm', id: target.e.id, dmg, kb, cause: 'melee' });
    else this.req({ t: 'hitp', id: target.e.id, dmg, kb, cause: 'melee', from: p.name });
    if (crit) this.particles.burst(target.e.pos.x, target.e.pos.y + target.e.h * 0.6, target.e.pos.z, [1, 1, 0.8], 8, 3, 0.4);
    SFX.play('hit');
    if (D && D.tool) this.useDurability(p.sel, D.tool === 'sword' ? 1 : 2);
    this.addExh(0.1);
  }
  addExh(v) { if (!this.creative) this.me.exh += v; }

  // ---------- 槍 ----------
  findMag(ammo) { const p = this.me; for (let i = 0; i < 36; i++) if (p.inv[i] && p.inv[i].id === ammo) return i; return -1; }
  startReload() {
    const st = this.me.held(); if (!st || !IT[st.id].gun) return;
    const G = GUNS[st.id];
    if (this.gun.reload > 0 || st.a >= G.mag) return;
    if (!this.creative && this.findMag(G.ammo) < 0) { UI.toast('沒有 ' + IT[G.ammo].zh); SFX.play('empty'); return; }
    this.gun.reload = G.reload; this.gun.reloadMax = G.reload; this.gun.reloadSlot = this.me.sel;
    SFX.play('reload');
  }
  finishReload() {
    const p = this.me, st = p.inv[this.gun.reloadSlot]; if (!st || !IT[st.id].gun) return;
    const G = GUNS[st.id];
    if (!this.creative) { const i = this.findMag(G.ammo); if (i < 0) return; p.inv[i].n--; if (p.inv[i].n <= 0) p.inv[i] = null; }
    st.a = G.mag;
    this.vmKey = null;
  }
  switchFireMode() {
    const st = this.me.held(); if (!st || !IT[st.id].gun) return;
    const G = GUNS[st.id];
    st.m = ((st.m || 0) + 1) % G.modes.length;
    SFX.play('mode');
    UI.toast('射擊模式：' + MODE_ZH[G.modes[st.m]]);
  }
  fireGun(dt) {
    const p = this.me, st = p.held(); if (!st) return;
    const G = GUNS[st.id], mode = G.modes[st.m || 0];
    if (this.gun.reload > 0 || this.gun.bolt > 0) return;
    if (st.a <= 0) { if (this.gun.trigger !== 'empty') { SFX.play('empty'); this.gun.trigger = 'empty'; this.startReload(); } return; }
    // 射擊
    st.a--;
    if (!this.creative) { st.d = (st.d || 0) + 1; }
    this.gun.cd = G.rate;
    if (G.bolt) this.gun.bolt = G.bolt;
    const ads = this.gun.ads;
    const o = p.eyePos(), d = p.look();
    const moving = Math.hypot(p.vel.x, p.vel.z) > 1;
    const spread = G.spread * (ads ? 0.3 : 1) * (moving ? 1.6 : 1) * (p.onGround || p.fly ? 1 : 2);
    d.x += (Math.random() - 0.5) * spread * 2; d.y += (Math.random() - 0.5) * spread * 2; d.z += (Math.random() - 0.5) * spread * 2; d.normalize();
    sfxAt(G.snd, o, null); this.gun.flash = 0.05; this.gun.kick = 1;
    p.pitch = clamp(p.pitch + G.recoil * (ads ? 0.6 : 1), -1.55, 1.55); p.yaw += (Math.random() - 0.5) * G.recoil * 0.4;
    if (G.rocket) {
      const v = d.clone().multiplyScalar(40), oo = o.clone().addScaledVector(d, 0.8);
      this.req({ t: 'proj', kind: 'rocket', d: this.world.dim, p: [oo.x, oo.y, oo.z], v: [v.x, v.y, v.z] });
      this.vmKey = null;
    } else {
      const blk = this.world.raycast(o, d, G.range, id => BINFO[id].solid || id === BL.glass);
      const maxD = blk ? blk.dist : G.range;
      const ent0 = this.rayEntity(o, d, maxD, p.id);
      const vh = this.gta ? this.rayVehicle(o, d, ent0 ? ent0.dist : maxD) : null;
      const ent = vh ? null : ent0;
      if (this.gta) this.onCrime('shoot');
      let end;
      if (vh) { end = o.clone().addScaledVector(d, vh.dist); this.req({ t: 'vdmg', id: vh.v.id, dmg: G.dmg }); this.particles.burst(end.x, end.y, end.z, [1, 0.85, 0.4], 4, 3, 0.2, 0); SFX.play('hitmark'); }
      else if (ent) {
        end = o.clone().addScaledVector(d, ent.dist);
        let dmg = G.dmg;
        if (ent.head) dmg = G.head || G.dmg * 1.5;
        const kb = [d.x * 0.3, d.z * 0.3];
        if (ent.kind === 'mob') this.req({ t: 'hitm', id: ent.e.id, dmg, kb, cause: 'gun' });
        else this.req({ t: 'hitp', id: ent.e.id, dmg, kb, cause: 'gun', from: p.name });
        this.particles.burst(end.x, end.y, end.z, ent.e.type === 'crystal' ? [1, 0.6, 1] : ent.e.type === 'skeleton' ? [0.9, 0.9, 0.9] : [0.75, 0.05, 0.05], 6, 2.5, 0.35);
        SFX.play('hitmark');
        UI.hitmarker(ent.head);
      } else if (blk) {
        end = o.clone().addScaledVector(d, blk.dist);
        const info = BINFO[blk.id];
        if (info.key === 'glass' || info.key === 'ice') { this.setBlock(blk.x, blk.y, blk.z, 0, 0); SFX.play('glass'); this.blockFx(blk.id, blk.x, blk.y, blk.z); }
        else { const avg = tileAvg[info.tex.side] || [128, 128, 128]; this.particles.burst(end.x, end.y, end.z, [avg[0] / 255, avg[1] / 255, avg[2] / 255], 5, 2, 0.4); this.particles.burst(end.x, end.y, end.z, [1, 0.9, 0.5], 2, 3, 0.15, 0); }
      } else end = o.clone().addScaledVector(d, G.range);
      const muz = this.muzzleWorld();
      this.addTracer(muz, end);
      this.send({ t: 'fx', k: 'tr', a: [muz.x, muz.y, muz.z], b: [end.x, end.y, end.z], s: G.snd });
    }
    if (!this.creative && st.d >= G.dur) { p.inv[p.sel] = null; UI.toast(G.zh + ' 壞掉了！'); SFX.play('break'); }
  }
  muzzleWorld() {
    const g = this.vmItem && this.vmItem.userData.gun;
    if (g && this.view === 0) {
      const v = g.userData.muzzle.clone();
      g.localToWorld(v);
      // 視角模型 → 世界：用相機轉換
      v.applyMatrix4(this.vcam.matrixWorldInverse);
      v.applyMatrix4(this.camera.matrixWorld);
      return v;
    }
    const p = this.me, d = p.look();
    return p.eyePos().addScaledVector(d, 0.6).add(new THREE.Vector3(Math.cos(p.yaw) * 0.25, -0.2, -Math.sin(p.yaw) * 0.25));
  }
  addTracer(a, b) {
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.85 }));
    this.scene.add(l); this.tracers.push({ l, t: 0.06 });
  }
  updateGun(dt) {
    const p = this.me, st = p.held(), G = st && GUNS[st.id];
    const g = this.gun;
    g.cd -= dt; g.flash -= dt; g.kick = Math.max(0, g.kick - dt * 8);
    if (g.bolt > 0) { const b0 = g.bolt; g.bolt -= dt; if (b0 > 0.6 && g.bolt <= 0.6) SFX.play('bolt'); }
    if (g.reload > 0) {
      if (p.sel !== g.reloadSlot || !G) g.reload = 0;
      else { g.reload -= dt; if (g.reload <= 0) this.finishReload(); }
    }
    g.ads = !!(G && this.input.mouseR && g.reload <= 0 && p.alive && !UI.screen && !p.veh);
    if (!G || !p.alive || UI.screen || p.veh) { g.burst = 0; return; }
    const mode = G.modes[st.m || 0];
    const down = this.input.mouseL;
    if (!down) { if (g.trigger === 'empty' || g.trigger) g.trigger = false; }
    if (g.cd > 0) return;
    if (g.burst > 0) { this.fireGun(dt); g.burst--; if (st.a <= 0) g.burst = 0; return; }
    if (!down) return;
    if (mode === 'auto') this.fireGun(dt);
    else if (!g.trigger) {
      g.trigger = true;
      if (mode === 'burst') { this.fireGun(dt); g.burst = 2; }
      else this.fireGun(dt);
    }
  }

  // ---------- 每幀：本地玩家 ----------
  keyDown(a) { return !!this.input.keys[keyOf(a)]; }
  updatePlayer(dt) {
    const p = this.me, w = this.world;
    if (!p.alive) return;
    if (p.veh) { this.updateDriving(dt); return; }
    const ui = !!UI.screen || UI.chatOpen;
    let fx = 0, fz = 0;
    if (!ui) {
      if (this.keyDown('fwd')) fz -= 1; if (this.keyDown('back')) fz += 1;
      if (this.keyDown('left')) fx -= 1; if (this.keyDown('right')) fx += 1;
      fx += this.touchMove.x; fz += this.touchMove.y;
    }
    const jump = !ui && (this.keyDown('jump') || this.touchJump);
    p.sneak = !ui && !p.fly && (this.keyDown('sneak') || this.touchSneak);
    if (!ui && (this.keyDown('sprint') || this.autoSprint) && fz < -0.5 && !p.sneak && (p.food > 6 || this.creative)) p.sprint = true;
    if (fz > -0.3 || p.sneak || (p.blockedH && !p.fly)) p.sprint = false;
    if (this.gun.ads && !p.fly) p.sprint = false;
    // 創造模式：連按兩下跳 → 飛行
    if (this.creative || this.rule('fly')) {
      if (jump && !this._jumpHeld) { if (this.t - (this._lastJump || 0) < 0.3) { p.fly = !p.fly; p.vel.y = 0; } this._lastJump = this.t; }
      if (p.fly && p.onGround && this.keyDown('sneak')) p.fly = false;
    } else p.fly = false;
    this._jumpHeld = jump;
    liquidAt(w, p);
    const len = Math.hypot(fx, fz);
    if (len > 1) { fx /= len; fz /= len; }
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    let speed = p.fly ? (p.sprint ? FLY * 2 : FLY) : p.sneak ? SNEAK : p.sprint ? SPRINT : WALK;
    if (this.eatT > 0 || this.bowT > 0) speed *= 0.35;
    if (this.gun.ads) speed *= 0.6;
    if (p.inWater && !p.fly) speed *= 0.55;
    if (p.inLava && !p.fly) speed *= 0.4;
    if (p.onSoul && p.onGround) speed *= 0.5;
    const wx = (fx * cy + fz * sy) * speed, wz = (-fx * sy + fz * cy) * speed;
    const k = p.fly ? 8 : p.onGround ? 14 : (p.inWater ? 4 : 3);
    p.vel.x += (wx - p.vel.x) * Math.min(1, k * dt);
    p.vel.z += (wz - p.vel.z) * Math.min(1, k * dt);
    if (p.fly) {
      const up = (jump ? 1 : 0) - (!ui && this.keyDown('sneak') ? 1 : 0);
      p.vel.y += (up * FLY - p.vel.y) * Math.min(1, 10 * dt);
    } else if (p.inWater || p.inLava) {
      p.vel.y -= (p.inLava ? 4 : 6) * dt;
      p.vel.y *= Math.pow(0.3, dt);
      if (jump) p.vel.y = Math.min(p.vel.y + 22 * dt, p.inLava ? 2 : 3.6);
      if (p.vel.y < -4) p.vel.y = -4;
    } else {
      p.vel.y -= GRAV * dt;
      if (p.vel.y < -60) p.vel.y = -60;
      if (jump && p.onGround && this.jumpCD <= 0) { p.vel.y = JUMP_V; this.jumpCD = 0.08; this.addExh(p.sprint ? 0.2 : 0.05); if (p.sprint) { p.vel.x -= sy * 2; p.vel.z -= cy * 2; } }
    }
    this.jumpCD = (this.jumpCD || 0) - dt;
    const wasGround = p.onGround, y0 = p.pos.y;
    moveEntity(w, p, dt);
    // 摔落傷害
    if (!p.onGround && !p.fly && !p.inWater) { if (p.fallTop == null || p.pos.y > p.fallTop) p.fallTop = p.pos.y; }
    if (p.inWater || p.fly || p.inLava) p.fallTop = null;
    if (p.onGround && !wasGround && p.fallTop != null) {
      const fall = p.fallTop - p.pos.y;
      if (fall > 3.4 && !this.creative) { this.hurtLocal(Math.floor(fall - 3), 'fall'); SFX.play('hit'); }
      p.fallTop = null;
    }
    if (p.onGround) p.fallTop = null;
    // 世界邊界
    const m = 0.5;
    p.pos.x = clamp(p.pos.x, m, w.SX - m); p.pos.z = clamp(p.pos.z, m, w.SZ - m);
    if (p.pos.y > w.SY + 20) p.pos.y = w.SY + 20;
    // 掉進虛空
    if (p.pos.y < -30) { if (this.creative) { p.pos.y = w.SY; p.vel.y = 0; } else this.hurtLocal(100, 'void'); }
    const moved = Math.hypot(p.pos.x - (this._lx || p.pos.x), p.pos.z - (this._lz || p.pos.z));
    if (p.sprint) this.addExh(0.1 * moved);
    this._lx = p.pos.x; this._lz = p.pos.z;
    this.bob += moved * 1.8 * (p.onGround ? 1 : 0);
    this.updateSurvival(dt);
    this.updatePortals(dt);
  }
  updateSurvival(dt) {
    const p = this.me;
    if (this.creative) { p.hp = 20; p.food = 20; p.air = 10; p.fireT = 0; return; }
    // 飢餓
    if (p.exh >= 4) { p.exh -= 4; if (p.sat > 0) p.sat = Math.max(0, p.sat - 1); else p.food = Math.max(0, p.food - 1); }
    p.regenT += dt;
    if (p.food >= 18 && p.hp < 20 && p.regenT > 4) { p.regenT = 0; p.hp = Math.min(20, p.hp + 1); p.exh += 6; }
    if (p.food <= 0) { p.starveT += dt; if (p.starveT > 4) { p.starveT = 0; const lim = this.diff === 'easy' ? 10 : this.diff === 'normal' ? 1 : 0; if (p.hp > lim) this.hurtLocal(1, 'starve'); } }
    if (p.gapT > 0) { p.gapT -= dt; if (Math.floor(p.gapT * 0.8) !== Math.floor((p.gapT + dt) * 0.8)) p.hp = Math.min(20, p.hp + 1); }
    // 溺水
    if (p.headWater) { p.air -= dt; if (p.air < 0) { p.drownT += dt; if (p.drownT > 1) { p.drownT = 0; this.hurtLocal(2, 'drown'); } } }
    else p.air = Math.min(10, p.air + dt * 5);
    // 岩漿、火
    if (p.inLava) { p.fireT = 8; p.lavaT += dt; if (p.lavaT > 0.5) { p.lavaT = 0; this.hurtLocal(4, 'lava'); } }
    if (p.inFire) p.fireT = Math.max(p.fireT, 4);
    if (p.inWater) p.fireT = 0;
    if (p.fireT > 0) { const before = Math.floor(p.fireT); p.fireT -= dt; if (Math.floor(p.fireT) !== before && !p.inLava) this.hurtLocal(1, 'fire'); }
    // 仙人掌
    const w = this.world;
    for (const [dx, dz] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) if (w.get(p.pos.x + dx, p.pos.y + 0.5, p.pos.z + dz) === BL.cactus) { if (p.invT <= 0) this.hurtLocal(1, 'cactus'); break; }
  }
  updatePortals(dt) {
    const p = this.me;
    if (p.inEndPortal && this.world.dim === 'ow') { this.travel('end'); return; }
    if (p.inEndPortal && this.world.dim === 'end') { this.travel('ow'); return; }
    if (p.inPortal) { p.portalT += dt; UI.portalFx = Math.min(1, p.portalT / 3); if (p.portalT > (this.creative ? 0.3 : 3)) { p.portalT = -3; this.travel(this.world.dim === 'nether' ? this.home : 'nether'); } }
    else { if (p.portalT > 0) p.portalT = 0; if (p.portalT < 0) p.portalT = Math.min(0, p.portalT + dt); UI.portalFx = 0; }
  }
  // 到另一個維度
  travel(to) {
    const p = this.me, from = this.world.dim;
    if (!this.isHost) {
      if (this.pendingTravel) return;
      this.pendingTravel = to;
      if (from === 'end') this.info.won[p.name] = this.info.won[p.name] || 0.5;
      this.send({ t: 'travel', from, to, x: Math.floor(p.pos.x), y: Math.floor(p.pos.y), z: Math.floor(p.pos.z) });
      setTimeout(() => { this.pendingTravel = null; }, 4000);
      return;
    }
    if (to === 'end') {
      const e = this.getWorld('end');
      this.setDim('end');
      p.pos.set(...e.info.spawn); p.vel.set(0, 0, 0);
      UI.toast('你進入了終界！打倒終界龍');
      if (this.isHost) this.ensureDragon();
      return;
    }
    if (from === 'end') {
      const first = !this.info.won[p.name];
      this.info.won[p.name] = 1;
      this.setDim('ow');
      this.respawnPos(p, true);
      if (first) UI.showCredits();
      return;
    }
    // 地獄傳送門
    const target = this.portalTarget(from, to, Math.floor(p.pos.x), Math.floor(p.pos.y), Math.floor(p.pos.z));
    this.setDim(to);
    p.pos.set(target[0] + 0.5, target[1], target[2] + 0.5); p.vel.set(0, 0, 0);
  }
  respawnPos(p, noReset) {
    const s = p.spawn;
    if (s) {
      const w = this.getWorld(s.dim);
      if (w.get(s.x, s.y, s.z) === BL.bed || w.get(s.x, s.y - 0.5, s.z) === BL.bed) {
        if (this.world.dim !== s.dim) this.setDim(s.dim);
        let y = Math.floor(s.y) + 1;
        p.pos.set(s.x, y, s.z);
        while (boxHits(w, p.pos.x, p.pos.y, p.pos.z, p.hw, p.h) && y < w.SY) p.pos.y = ++y;
        return true;
      }
      p.spawn = null;
      if (!noReset) UI.toast('你的床不見了或被擋住了');
    }
    if (this.world.dim !== this.home) this.setDim(this.home);
    this.placeAtSpawn(p);
    return false;
  }

  // ---------- 受傷與死亡（本地玩家） ----------
  hurtLocal(dmg, cause, from, kb) {
    const p = this.me;
    if (!p.alive || this.creative || p.spectator) return;
    if (cause !== 'gun' && cause !== 'starve' && cause !== 'drown' && cause !== 'void' && cause !== 'fire' && cause !== 'lava' && cause !== 'explode') { if (p.invT > 0) return; p.invT = 0.5; }
    if (['melee', 'mob', 'gun', 'arrow', 'explode', 'fireball', 'dragon'].includes(cause)) {
      const pts = p.armorPts();
      dmg *= 1 - Math.min(20, pts) * 0.04;
      for (let s = 0; s < 4; s++) { const a = p.armor[s]; if (a) { a.d = (a.d || 0) + 1; if (a.d >= IT[a.id].dur) { p.armor[s] = null; UI.toast(IT[a.id].zh + ' 壞掉了！'); } } }
    }
    if (dmg <= 0) return;
    p.hp -= dmg; this.dmgFlash = 0.4; this.shake = 0.25;
    this.addExh(0.1);
    if (kb) { p.vel.x += kb[0] * 7; p.vel.z += kb[1] * 7; if (p.onGround) p.vel.y = Math.max(p.vel.y, 5); }
    SFX.play('hurt');
    if (p.hp <= 0) this.die(cause, from);
  }
  die(cause, from) {
    const p = this.me;
    p.hp = 0; p.alive = false;
    SFX.play('death');
    const msg = { fall: '摔死了', lava: '試圖在岩漿裡游泳', fire: '被燒死了', drown: '溺死了', starve: '餓死了', void: '掉出了世界', explode: '被炸飛了', cactus: '被仙人掌刺死了', dragon: '被終界龍殺死了', gun: '被 ' + (from || '某人') + ' 射殺了', arrow: '被 ' + (from || '骷髏') + ' 射死了', melee: '被 ' + (from || '某人') + ' 殺死了', mob: '被 ' + (from || '怪物') + ' 殺死了', fireball: '被火球燒死了' }[cause] || '死了';
    const text = p.name + ' ' + msg;
    this.chatMsg(null, text, '#ff8080');
    this.send({ t: 'chat', text, col: '#ff8080', sys: true });
    // 掉落物品
    if (!this.creative) {
      const drops = [...p.inv, ...p.armor].filter(Boolean);
      p.inv = new Array(36).fill(null); p.armor = [null, null, null, null];
      for (const s of drops) this.req({ t: 'drop', s, d: this.world.dim, p: [p.pos.x, p.pos.y + 1, p.pos.z], v: [(Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6] });
    }
    const bed = p.spawn && this.getWorld(p.spawn.dim).get(p.spawn.x, p.spawn.y, p.spawn.z) === BL.bed;
    if (this.hardcore && !bed) {
      if (this.isHost) { UI.showDeath(text, 'hardcore'); this.over = true; if (this.mode === 'solo' || this.mode === 'host') Saves.deleteWorld(this.meta.id); }
      else UI.showDeath(text, 'spectate');
      return;
    }
    UI.showDeath(text, 'respawn');
  }
  respawn() {
    const p = this.me;
    p.alive = true; p.hp = 20; p.food = 20; p.sat = 5; p.air = 10; p.fireT = 0; p.exh = 0; p.vel.set(0, 0, 0);
    this.respawnPos(p);
    UI.hideDeath();
    SFX.play('click');
  }
  spectate() { const p = this.me; p.spectator = true; p.alive = true; p.fly = true; this.creative = true; UI.hideDeath(); UI.toast('你成為了旁觀者'); }

  // ---------- 吃東西 ----------
  updateEating(dt) {
    const p = this.me, st = p.held(), D = st && IT[st.id];
    const want = this.input.mouseR && D && D.food && p.alive && !UI.screen && (p.food < 20 || D.gold || this.creative);
    if (!want) { this.eatT = 0; return; }
    this.eatT += dt;
    if (Math.floor(this.eatT * 5) !== Math.floor((this.eatT - dt) * 5)) { SFX.play('eat'); this.particles.burst(p.pos.x - Math.sin(p.yaw) * 0.4, p.pos.y + 1.4, p.pos.z - Math.cos(p.yaw) * 0.4, [0.8, 0.6, 0.4], 3, 2, 0.4); }
    if (this.eatT >= 1.6) {
      p.food = Math.min(20, p.food + D.food); p.sat = Math.min(p.food, p.sat + D.sat);
      if (D.gold) p.gapT = 5;
      if (st.id === 'rotten_flesh' && Math.random() < 0.8) p.food = Math.max(0, p.food - 1);
      st.n--; if (st.n <= 0) p.inv[p.sel] = null;
      SFX.play('burp'); this.eatT = 0;
    }
  }
  // ---------- 弓 ----------
  updateBow(dt) {
    const p = this.me, st = p.held();
    const isBow = st && st.id === 'bow';
    if (isBow && this.input.mouseR && !UI.screen && p.alive && (this.creative || p.count('arrow') > 0)) { this.bowT += dt; return; }
    if (this.bowT > 0.15 && isBow) {
      const ch = Math.min(1, this.bowT / 1);
      const d = p.look(), o = p.eyePos().addScaledVector(d, 0.3);
      const v = d.clone().multiplyScalar(14 + ch * 34);
      this.req({ t: 'proj', kind: 'arrow', d: this.world.dim, p: [o.x, o.y, o.z], v: [v.x, v.y, v.z], dmg: Math.round(2 + ch * 7) });
      if (!this.creative) { p.remove('arrow', 1); this.useDurability(p.sel, 1); }
      SFX.play('bow');
    }
    this.bowT = 0;
  }

  // ---------- 主要更新 ----------
  update(dt) {
    this.t += dt;
    const p = this.me;
    this.loadingT = Math.max(0, (this.loadingT || 0) - dt);
    if (!this.paused || this.mode !== 'solo') {
      if (this.isHost) this.time += dt;
      this.updatePlayer(dt);
      p.invT -= dt;
      this.atkCD -= dt; this.useT -= dt; this.swingT = Math.max(0, this.swingT - dt * 3);
      this.updateInteraction(dt);
      this.updateGun(dt);
      this.updateEating(dt);
      this.updateBow(dt);
      if (p.sleeping > 0) p.sleeping -= dt;
      if (this.isHost) this.simulate(dt);
      else this.clientSim(dt);
      this.updateItemsLocal(dt);
      if (this.gta) this.updateGTA(dt);
      if (this.kind) this.updateMode3(dt);
      this.netTick(dt);
    }
    this.particles.update(dt);
    for (let i = this.tracers.length - 1; i >= 0; i--) { const tr = this.tracers[i]; tr.t -= dt; if (tr.t <= 0) { this.scene.remove(tr.l); tr.l.geometry.dispose(); this.tracers.splice(i, 1); } }
    this.dmgFlash = Math.max(0, this.dmgFlash - dt); this.shake = Math.max(0, this.shake - dt);
    if (this.isHost && this.t - this.lastSave > 30 && !this.over) { this.lastSave = this.t; this.saveWorld(); }
  }
  updateInteraction(dt) {
    const p = this.me;
    if (!p.alive || UI.screen || UI.chatOpen || p.veh) { this.mine = null; this.crack.visible = false; this.hl.visible = false; return; }
    const hit = this.targetBlock();
    this.curHit = hit;
    if (hit) {
      const info = BINFO[hit.id];
      this.hl.visible = true;
      const h = info.render === 'cross' || info.render === 'torch' ? 0.8 : info.h;
      this.hl.scale.set(info.render === 'torch' ? 0.3 : 1, h, info.render === 'torch' ? 0.3 : 1);
      this.hl.position.set(hit.x + 0.5, hit.y + h / 2, hit.z + 0.5);
    } else this.hl.visible = false;
    const st = p.held(), D = st && IT[st.id];
    // 左鍵：攻擊／挖
    if (D && D.gun) { this.mine = null; this.crack.visible = false; }
    else if (this.input.mouseL) {
      const ent = this.rayEntity(p.eyePos(), p.look(), this.creative ? 5 : 3.5, p.id);
      if (ent && (!hit || ent.dist < hit.dist)) {
        if (this.input.lPressed || this.atkCD <= 0) { if (this.input.lPressed || this.atkCD <= -0.05) { this.attack(ent); this.swingT = 0.3; } }
        this.mine = null; this.crack.visible = false;
      } else if (hit) {
        const key = hit.x + ',' + hit.y + ',' + hit.z;
        if (!this.mine || this.mine.key !== key) this.mine = { key, hit, t: 0, total: breakInfo(hit.id, st, this.creative).time * (this.rule('fastMine') ? 0.12 : 1) };
        if (this.creative) { if (this.input.lPressed || this.mine.t > 0.25) { this.breakBlock(hit); this.mine = null; this.swingT = 0.3; } else this.mine.t += dt; }
        else {
          this.mine.t += dt; this.swingT = Math.max(this.swingT, 0.15);
          if (Math.floor(this.mine.t * 4) !== Math.floor((this.mine.t - dt) * 4)) SFX.play('dig', 0.6);
          if (this.mine.total === Infinity) { this.crack.visible = false; }
          else if (this.mine.t >= this.mine.total) { this.breakBlock(hit); this.mine = null; this.crack.visible = false; }
          else {
            const stage = Math.min(9, Math.floor(this.mine.t / this.mine.total * 10));
            this.crack.material = this.crackMats[stage]; this.crack.visible = true;
            this.crack.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
          }
        }
      } else if (this.input.lPressed) this.swingT = 0.3;
    } else { this.mine = null; this.crack.visible = false; }
    // 右鍵
    if (this.input.rPressed) this.useItem(true);
    else if (this.input.mouseR && D && D.block != null && this.useT <= 0) this.useItem(false);
    this.input.lPressed = this.input.rPressed = false;
  }

  // ---------- 繪圖 ----------
  render(dt) {
    const p = this.me;
    const cam = this.camera;
    const sh = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.15 : 0;
    const eye = p.eyePos();
    const look = p.look();
    // 視野（瞄準時放大）
    const st = p.held(), G = st && GUNS[st.id];
    let fov = SET.fov * (p.sprint ? 1.1 : 1);
    if (this.gun.ads && G) fov = G.scope ? 14 : SET.fov * 0.78;
    if (this.bowT > 0) fov *= 1 - Math.min(1, this.bowT) * 0.15;
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 14);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    if (p.veh && this.vehicles && this.vehicles.get(p.veh)) this.chaseCam(cam, dt);
    else if (this.view === 0) {
      cam.position.copy(eye); cam.position.y += sh;
      if (p.onGround && !p.fly) cam.position.y += Math.abs(Math.sin(this.bob * 1.0)) * 0.04;
      cam.rotation.set(p.pitch, p.yaw, 0);
    } else {
      const back = this.view === 1 ? 1 : -1;
      const o = eye.clone(), dir = look.clone().multiplyScalar(-back);
      const hit = this.world.raycast(o, dir, 4, id => BINFO[id].opaque);
      const dist = hit ? Math.max(0.3, hit.dist - 0.2) : 4;
      cam.position.copy(o).addScaledVector(dir, dist);
      cam.lookAt(o);
    }
    this.mesher.update(cam.position, this.loadingT > 0 ? 25 : 7);
    this.updateSky();
    this.updateModels(dt);
    renderer.autoClear = true;
    renderer.render(this.scene, cam);
    // 第一人稱手
    if (this.view === 0 && p.alive && !p.spectator && !p.veh && !(this.gun.ads && G && G.scope)) {
      this.refreshViewmodel();
      this.vcam.aspect = cam.aspect; this.vcam.updateProjectionMatrix();
      this.animViewmodel(dt);
      const lv = this.lightAt(p.pos);
      this.vscene.children[0].intensity = 0.25 + lv * 0.65; this.vscene.children[1].intensity = lv * 0.6;
      renderer.autoClear = false; renderer.clearDepth();
      renderer.render(this.vscene, this.vcam);
    }
  }
  animViewmodel(dt) {
    const p = this.me, vm = this.vm, st = p.held(), G = st && GUNS[st.id];
    const moving = p.onGround && Math.hypot(p.vel.x, p.vel.z) > 0.5;
    const bx = moving ? Math.sin(this.bob * 1.0) * 0.025 : 0, by = moving ? -Math.abs(Math.cos(this.bob * 1.0)) * 0.02 : 0;
    this.vmSwap = Math.max(0, this.vmSwap - dt * 2.5);
    vm.position.set(bx, by - this.vmSwap * 1.2, 0); vm.rotation.set(0, 0, 0);
    if (G && this.vmItem) {
      const gm = this.vmItem;
      const ads = this.gun.ads ? 1 : 0;
      this._ads = (this._ads || 0) + (ads - (this._ads || 0)) * Math.min(1, dt * 14);
      const a = this._ads;
      const yOff = st.id === 'light50' ? 4 : st.id === 'p90' ? 3.6 : st.id === 'rpg7' ? 2.6 : st.id === 'm16' ? 3.2 : 2.3;
      gm.position.set(lerp(0.17, 0, a), lerp(-0.16, -yOff / 16 * GUN_VM_SCALE - 0.004, a), lerp(-0.4, -0.3, a) + this.gun.kick * 0.04);
      gm.rotation.set(this.gun.kick * 0.08, 0, 0);
      if (this.gun.reload > 0) {
        const r = 1 - this.gun.reload / this.gun.reloadMax, k = Math.sin(r * Math.PI);
        gm.rotation.z = k * 0.6; gm.rotation.x = -k * 0.3; gm.position.y -= k * 0.08;
        const mags = gm.userData.gun.userData.mag, base = gm.userData.gun.userData.magBase;
        mags.forEach((m, i) => { m.position.copy(base[i]); m.position.y -= (r < 0.5 ? r * 2 : (1 - r) * 2) * 0.5; m.visible = r < 0.35 || r > 0.55; });
      } else {
        const mags = gm.userData.gun.userData.mag, base = gm.userData.gun.userData.magBase;
        mags.forEach((m, i) => { m.position.copy(base[i]); m.visible = !(st.id === 'rpg7' && st.a <= 0); });
      }
      if (this.gun.bolt > 0) { const b = gm.userData.gun.userData.bolt; b.forEach(m => m.position.z = (Math.sin((1 - this.gun.bolt / 0.8) * Math.PI) * 2) / 16); }
      const gp = gm.position;
      placeArm(this.vmArm, new THREE.Vector3(gp.x + 0.01, gp.y - 0.05, gp.z + 0.04), new THREE.Vector3(lerp(-0.25, -0.1, a), 0.55, -0.8));
      const fz = (st.id === 'glock17' ? -0.5 : st.id === 'rpg7' ? -4 : st.id === 'p90' ? -6 : -9) / 16 * GUN_VM_SCALE;
      if (this.vmArm2) placeArm(this.vmArm2, new THREE.Vector3(gp.x - 0.01, gp.y - 0.035, gp.z + fz + (this.gun.reload > 0 ? 0.1 : 0)), new THREE.Vector3(lerp(0.6, 0.7, a), 0.5, -0.6));
      vm.position.multiplyScalar(1 - a * 0.8);
      // 槍口火光
      if (this.gun.flash > 0 && !this._flash) { this._flash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: 0xffd060 })); }
      if (this._flash) {
        const g = gm.userData.gun;
        if (this._flash.parent !== g) g.add(this._flash);
        this._flash.position.copy(g.userData.muzzle); this._flash.visible = this.gun.flash > 0; this._flash.rotation.z = Math.random() * 3;
        this._flash.scale.setScalar(1 + Math.random());
      }
    } else {
      const hand = new THREE.Vector3(0.34, -0.33, -0.5);
      placeArm(this.vmArm, hand, new THREE.Vector3(-0.28, 0.42, -0.86));
      if (this.vmItem) { if (this.vmItem.userData.block) this.vmItem.position.set(0.32, -0.27, -0.6); else this.vmItem.position.set(0.32, -0.24, -0.58); }
      const s = this.swingT > 0 ? Math.sin((1 - this.swingT / 0.3) * Math.PI) : 0;
      vm.rotation.x = -s * 0.5; vm.position.y += -s * 0.08; vm.position.z -= s * 0.1; vm.rotation.y = s * 0.3;
      if (this.eatT > 0) { vm.position.x -= 0.25; vm.position.y += 0.1 + Math.abs(Math.sin(this.eatT * 18)) * 0.03; vm.rotation.y = 0.6; }
      if (this.bowT > 0 && this.vmItem) { vm.position.x -= 0.2; vm.rotation.z = 0.3; vm.position.z += Math.min(1, this.bowT) * 0.08; }
    }
  }
  removeModel(e) { if (e.model) { this.entGroup.remove(e.model.group); e.model = null; } }
  updateModels(dt) {
    const dim = this.world.dim, me = this.me;
    // 生物
    for (const [, m] of this.mobs) {
      if (m.dim !== dim) { if (m.model) this.removeModel(m); continue; }
      if (!m.model) { m.model = buildMobModel(m); this.entGroup.add(m.model.group); }
      const g = m.model.group;
      g.position.copy(m.pos);
      let ty = m.yaw;
      g.rotation.y = ty;
      if (m.type === 'dragon') { g.rotation.x = -m.pitch * 0.6; g.rotation.z = (m.roll || 0); }
      if (m.dead > 0) { g.rotation.z = Math.min(1.5, (0.8 - m.dead) * 4); }
      animMob(m, dt, this.t);
      flashModel(m.model, m.hurtT > 0);
      if (m.type !== 'crystal' && m.type !== 'blaze') setModelLight(m.model, this.lightAt(m.pos));
      if (m.model.head && m.type !== 'dragon' && m.type !== 'crystal' && m.type !== 'blaze') m.model.head.rotation.x = m.pitch || 0;
      if (m.type === 'enderman') { const ag = m.angry > 0; m.model.group.position.x += ag ? (Math.random() - 0.5) * 0.05 : 0; }
    }
    // 其他玩家
    for (const [, p] of this.players) {
      const show = p.dim === dim && (p !== me || this.view !== 0) && p.alive && !p.spectator;
      if (!show) { if (p.model) p.model.group.visible = false; continue; }
      if (!p.model) { p.model = makeHumanoid('player', p.variant, p === me ? null : p.name, '#fff'); this.entGroup.add(p.model.group); }
      const H = p.model; H.group.visible = true;
      H.group.position.copy(p.pos); H.group.rotation.y = p.yaw;
      const spd = Math.hypot(p.vel.x, p.vel.z);
      const st = p === me ? me.held() : (p.heldId ? { id: p.heldId, n: 1, a: 1 } : null);
      updateHeld(H, st);
      animHumanoid(H, dt, p === me ? spd : (p.netSpd || 0), { aim: st && IT[st.id] && IT[st.id].gun, swing: p === me ? this.swingT / 0.3 : p.swing || 0, sneak: p.sneak, pitch: -p.pitch });
      setHumanoidArmor(H, p === me ? p.armor.map(a => a && a.id) : p.armorIds);
      setModelLight(H, this.lightAt(p.pos));
      flashModel(H, p.hurtFlash > 0); p.hurtFlash = (p.hurtFlash || 0) - dt;
    }
    // 掉落物
    for (const [, it] of this.items) {
      if (it.dim !== dim) { if (it.mesh) { this.entGroup.remove(it.mesh); it.mesh = null; } continue; }
      if (!it.mesh) { it.mesh = buildItemEntMesh(it); this.entGroup.add(it.mesh); }
      it.mesh.position.set(it.pos.x, it.pos.y + 0.15 + Math.sin(this.t * 2 + it.pos.x) * 0.06, it.pos.z);
      it.mesh.rotation.y = this.t * 1.5 + it.pos.z;
    }
    // 投射物
    for (const [, pr] of this.projs) {
      if (pr.dim !== dim) { if (pr.mesh) { this.entGroup.remove(pr.mesh); pr.mesh = null; } continue; }
      if (!pr.mesh) { pr.mesh = buildProjMesh(pr); this.entGroup.add(pr.mesh); }
      pr.mesh.position.copy(pr.pos);
      if (pr.mesh.userData.spin) pr.mesh.lookAt(this.camera.position);
      else { const v = pr.vel; if (v.lengthSq() > 0.01) pr.mesh.lookAt(pr.pos.x - v.x, pr.pos.y - v.y, pr.pos.z - v.z); }
      if (pr.kind === 'rocket' || pr.kind === 'fireball' || pr.kind === 'dfire') if (Math.random() < 0.7) this.particles.add(pr.pos.x, pr.pos.y, pr.pos.z, (Math.random() - 0.5), Math.random(), (Math.random() - 0.5), pr.kind === 'dfire' ? 0.7 : 0.6, pr.kind === 'dfire' ? 0.3 : 0.6, pr.kind === 'dfire' ? 0.9 : 0.6, 0.6, -1);
      if (pr.kind === 'eye') this.particles.add(pr.pos.x, pr.pos.y, pr.pos.z, 0, 0, 0, 0.6, 0.3, 0.9, 0.6, 0);
    }
    // TNT
    for (const t of this.tnts) {
      if (t.dim !== dim) { if (t.mesh) { this.entGroup.remove(t.mesh); t.mesh = null; } continue; }
      if (!t.mesh) { t.mesh = texturedCube(BINFO[BL.tnt]); this.entGroup.add(t.mesh); }
      t.mesh.position.set(t.pos.x, t.pos.y + 0.5, t.pos.z);
      const f = Math.floor(t.fuse * 4) % 2 === 0; t.mesh.scale.setScalar(1 + (t.fuse < 1 ? (1 - t.fuse) * 0.15 : 0));
      t.mesh.material.forEach(m => m.emissive && m.emissive.setHex(f ? 0x666666 : 0));
    }
  }
}
