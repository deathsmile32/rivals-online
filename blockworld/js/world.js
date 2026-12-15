'use strict';
// ===================== 世界資料 =====================
const CS = 16;
const SKY_DIMS = ['ow', 'gta', 'menu', 'ob', 'isl'];
const DIM_SIZE = { ob: [128, 64, 128], ow: [192, 96, 192], nether: [128, 64, 128], end: [128, 64, 128], menu: [80, 64, 80] };
const SEA = 32;
const DIM_ZH = { ow: '主世界', nether: '地獄', end: '終界', ob: 'OneBlock' };

class World {
  constructor(dim, seed) {
    const [sx, sy, sz] = DIM_SIZE[dim];
    this.dim = dim; this.seed = seed;
    this.SX = sx; this.SY = sy; this.SZ = sz;
    this.NCX = sx / CS; this.NCY = sy / CS; this.NCZ = sz / CS;
    this.data = new Uint8Array(sx * sy * sz);
    this.meta = new Uint8Array(sx * sy * sz);
    this.hm = new Uint8Array(sx * sz);
    this.changes = new Map();      // idx → id | meta<<8（和原本生成不同的方塊）
    this.tiles = new Map();        // idx → 箱子／熔爐內容
    this.lights = new Map();       // 區塊 key → Set(idx)
    this.onChange = null;
    this.info = {};                // 生成資訊（重生點、要塞、終界水晶…）
    this.generating = true;
  }
  idx(x, y, z) { return (y * this.SZ + z) * this.SX + x; }
  inB(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.SX && y < this.SY && z < this.SZ; }
  get(x, y, z) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); return this.inB(x, y, z) ? this.data[(y * this.SZ + z) * this.SX + x] : (y < 0 ? 0 : 0); }
  getMeta(x, y, z) { return this.inB(x, y, z) ? this.meta[this.idx(x, y, z)] : 0; }
  xyz(i) { const x = i % this.SX, z = Math.floor(i / this.SX) % this.SZ, y = Math.floor(i / (this.SX * this.SZ)); return [x, y, z]; }
  ckey(x, y, z) { return ((y >> 4) * this.NCZ + (z >> 4)) * this.NCX + (x >> 4); }
  // 生成用：直接寫入
  g(x, y, z, id, m) { if (this.inB(x, y, z)) { const i = this.idx(x, y, z); this.data[i] = id; this.meta[i] = m || 0; } }
  gget(x, y, z) { return this.inB(x, y, z) ? this.data[this.idx(x, y, z)] : -1; }
  finishGen() {
    for (let z = 0; z < this.SZ; z++) for (let x = 0; x < this.SX; x++) this.calcHM(x, z);
    for (let i = 0; i < this.data.length; i++) if (BINFO[this.data[i]].light) { const [x, y, z] = this.xyz(i); this.addLight(x, y, z, i); }
    this.base = null;
    this.generating = false;
  }
  calcHM(x, z) {
    let y = this.SY - 1;
    while (y >= 0 && !BINFO[this.data[(y * this.SZ + z) * this.SX + x]].opaque) y--;
    const old = this.hm[z * this.SX + x];
    this.hm[z * this.SX + x] = y + 1;
    return old;
  }
  addLight(x, y, z, i) {
    if (this.data[i] === B_LAVA && (this.dim === 'nether' || (this.generating && this.gget(x, y + 1, z) !== 0))) return;
    const k = this.ckey(x, y, z); let s = this.lights.get(k); if (!s) this.lights.set(k, s = new Set()); s.add(i); }
  delLight(x, y, z, i) { const s = this.lights.get(this.ckey(x, y, z)); if (s) s.delete(i); }
  // 遊戲中改方塊（會記錄、更新光照、通知畫面）
  set(x, y, z, id, m, quiet) {
    if (!this.inB(x, y, z)) return false;
    const i = this.idx(x, y, z);
    const old = this.data[i];
    m = m || 0;
    if (old === id && this.meta[i] === m) return false;
    this.data[i] = id; this.meta[i] = m;
    this.changes.set(i, id | (m << 8));
    const lo = BINFO[old].light, ln = BINFO[id].light;
    if (lo) this.delLight(x, y, z, i);
    if (ln) this.addLight(x, y, z, i);
    if (old !== id && (old === BL.chest || old === BL.furnace || old === BL.lit_furnace) && !(id === BL.furnace || id === BL.lit_furnace)) this.tiles.delete(i);
    let hmChanged = false, oldH = this.hm[z * this.SX + x];
    if (BINFO[old].opaque !== BINFO[id].opaque) { this.calcHM(x, z); hmChanged = this.hm[z * this.SX + x] !== oldH; }
    if (this.onChange && !quiet) this.onChange(x, y, z, id, old, !!(lo || ln), hmChanged ? [oldH, this.hm[z * this.SX + x]] : null);
    return true;
  }
  solid(x, y, z) { return BINFO[this.get(x, y, z)].solid; }
  sky(x, y, z) {
    if (!SKY_DIMS.includes(this.dim)) return this.dim === 'end' ? 0.6 : 0;
    x = clamp(Math.floor(x), 0, this.SX - 1); z = clamp(Math.floor(z), 0, this.SZ - 1);
    const h = this.hm[z * this.SX + x];
    return y >= h ? 1 : Math.max(0, 1 - (h - y) * 0.22);
  }
  // DDA 射線；filter(id) 決定哪些方塊算擋住
  raycast(o, d, maxD, filter) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = d.x > 0 ? 1 : -1, sy = d.y > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
    const tdx = d.x !== 0 ? Math.abs(1 / d.x) : Infinity, tdy = d.y !== 0 ? Math.abs(1 / d.y) : Infinity, tdz = d.z !== 0 ? Math.abs(1 / d.z) : Infinity;
    let tmx = d.x !== 0 ? (d.x > 0 ? (x + 1 - o.x) : (o.x - x)) * tdx : Infinity;
    let tmy = d.y !== 0 ? (d.y > 0 ? (y + 1 - o.y) : (o.y - y)) * tdy : Infinity;
    let tmz = d.z !== 0 ? (d.z > 0 ? (z + 1 - o.z) : (o.z - z)) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    filter = filter || (id => BINFO[id].solid);
    for (let i = 0; i < 400 && t <= maxD; i++) {
      const b = this.get(x, y, z);
      if (b && filter(b)) {
        const h = BINFO[b].h;
        if (h >= 1 || (o.y + d.y * t) - y <= h + 0.001 || ny === 1) return { x, y, z, nx, ny, nz, dist: t, id: b };
        const tExit = Math.min(tmx, tmy, tmz);
        if (d.y < 0 && (o.y + d.y * tExit) - y <= h) { const tt = (y + h - o.y) / d.y; return { x, y, z, nx: 0, ny: 1, nz: 0, dist: Math.max(t, tt), id: b }; }
      }
      if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
  lineClear(a, b) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    if (len < 0.01) return true;
    d.divideScalar(len);
    return !this.raycast(a, d, len, id => BINFO[id].opaque);
  }
  hAt(x, z) { return this.hm[clamp(Math.floor(z), 0, this.SZ - 1) * this.SX + clamp(Math.floor(x), 0, this.SX - 1)]; }
  topY(x, z) { return this.hm[clamp(z | 0, 0, this.SZ - 1) * this.SX + clamp(x | 0, 0, this.SX - 1)]; }
  // 站得住的地面（往下找）
  groundBelow(x, y, z) { for (let yy = Math.floor(y); yy > 0; yy--) if (BINFO[this.get(x, yy - 1, z)].solid) return yy; return -1; }
  // 存檔用
  exportChanges() { const a = new Int32Array(this.changes.size * 2); let k = 0; for (const [i, v] of this.changes) { a[k++] = i; a[k++] = v; } return a; }
  importChanges(arr) {
    if (!arr) return;
    for (let k = 0; k < arr.length; k += 2) { const [x, y, z] = this.xyz(arr[k]); this.set(x, y, z, arr[k + 1] & 255, arr[k + 1] >> 8, true); }
  }
}

// ===================== 世界生成 =====================
function sphere(w, cx, cy, cz, r, fn) {
  const R = Math.ceil(r);
  for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) if (x * x + y * y + z * z <= r * r) fn(Math.round(cx) + x, Math.round(cy) + y, Math.round(cz) + z);
}
function vein(w, rng, id, n, size, y0, y1, host) {
  for (let i = 0; i < n; i++) {
    let x = rng() * w.SX, y = y0 + rng() * (y1 - y0), z = rng() * w.SZ;
    for (let k = 0; k < size; k++) {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      if (w.gget(xi, yi, zi) === host) w.g(xi, yi, zi, id);
      x += rng() * 2 - 1; y += rng() * 2 - 1; z += rng() * 2 - 1;
    }
  }
}
function oakTree(w, x, y, z, rng, birch) {
  const h = (birch ? 5 : 4) + Math.floor(rng() * 3);
  const log = birch ? BL.birch_log : BL.oak_log, leaf = birch ? BL.birch_leaves : BL.oak_leaves;
  if (y + h + 2 >= w.SY || x < 3 || z < 3 || x > w.SX - 4 || z > w.SZ - 4) return;
  for (let yy = y + h - 3; yy <= y + h + 1; yy++) {
    const r = yy >= y + h ? 1 : 2;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) === r && Math.abs(dz) === r && (yy >= y + h || rng() < 0.5)) continue;
      if (w.gget(x + dx, yy, z + dz) === 0) w.g(x + dx, yy, z + dz, leaf);
    }
  }
  for (let k = 0; k < h; k++) w.g(x, y + k, z, log);
  w.g(x, y - 1, z, BL.dirt);
}
function room(w, x0, y0, z0, sx, sy, sz, wallFn, airInside = true) {
  for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
    const edge = x === 0 || y === 0 || z === 0 || x === sx - 1 || y === sy - 1 || z === sz - 1;
    if (edge) w.g(x0 + x, y0 + y, z0 + z, wallFn(x, y, z));
    else if (airInside) w.g(x0 + x, y0 + y, z0 + z, 0);
  }
}
function placeChest(w, x, y, z, kind, rng, gunMode) {
  w.g(x, y, z, BL.chest, Math.floor(rng() * 4));
  const items = new Array(27).fill(null);
  for (const s of rollLoot(kind, rng, gunMode)) { let k = Math.floor(rng() * 27); while (items[k]) k = (k + 1) % 27; items[k] = s; }
  w.tiles.set(w.idx(x, y, z), { type: 'chest', items });
}

function genOverworld(w, gunMode) {
  const rng = mulberry32(w.seed);
  const nH = new Noise(w.seed + 1), nD = new Noise(w.seed + 2), nM = new Noise(w.seed + 3), nT = new Noise(w.seed + 4), nW = new Noise(w.seed + 5);
  const SX = w.SX, SZ = w.SZ, cx = SX / 2, cz = SZ / 2;
  const H = new Int16Array(SX * SZ), BIO = new Uint8Array(SX * SZ); // 0 草原 1 森林 2 沙漠 3 雪地 4 高山
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    let h = 36 + nH.fbm2(x / 70, z / 70, 4) * 16 + nD.fbm2(x / 18, z / 18, 2) * 3;
    const m = Math.max(0, nM.fbm2(x / 90, z / 90, 3) + 0.05);
    h += m * m * 110;
    const d = Math.hypot(x - cx, z - cz) / (SX / 2);
    const fall = clamp((d - 0.72) / 0.24, 0, 1);
    h = lerp(h, 20, fall * fall * (3 - 2 * fall));
    h = clamp(Math.floor(h), 6, w.SY - 12);
    H[z * SX + x] = h;
    const t = nT.fbm2(x / 110 + 50, z / 110, 2), wet = nW.fbm2(x / 80, z / 80 + 30, 2);
    let b = 0;
    if (h > 70) b = 4; else if (t > 0.18 && wet < 0.05) b = 2; else if (t < -0.22) b = 3; else if (wet > 0.08) b = 1;
    BIO[z * SX + x] = b;
  }
  w.biome = BIO; w.height = H;
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const h = H[z * SX + x], b = BIO[z * SX + x];
    const beach = h >= SEA - 2 && h <= SEA + 1 && b !== 4;
    w.g(x, 0, z, BL.bedrock);
    for (let y = 1; y <= h; y++) {
      let id;
      if (y < 3 && rng() < (y === 1 ? 0.7 : 0.3)) id = BL.bedrock;
      else if (y < h - 3) id = BL.stone;
      else if (y < h) id = (b === 2 || beach) ? (y < h - 2 ? BL.sandstone : BL.sand) : (b === 4 ? BL.stone : BL.dirt);
      else {
        if (h < SEA) id = h < SEA - 3 && rng() < 0.4 ? BL.gravel : (b === 2 ? BL.sand : BL.dirt);
        else if (beach || b === 2) id = BL.sand;
        else if (b === 4) id = h > 78 ? BL.snow : BL.stone;
        else if (b === 3) id = BL.snowy_grass;
        else id = BL.grass;
      }
      w.g(x, y, z, id);
    }
    for (let y = h + 1; y <= SEA; y++) w.g(x, y, z, y === SEA && b === 3 ? BL.ice : B_WATER);
  }
  // 洞穴（蟲洞）
  const worms = Math.floor(SX * SZ / 520);
  for (let i = 0; i < worms; i++) {
    let x = rng() * SX, y = 8 + rng() * 44, z = rng() * SZ;
    let yaw = rng() * TAU, pitch = (rng() - 0.5) * 0.6;
    const len = 50 + rng() * 110;
    for (let s = 0; s < len; s++) {
      const r = 1.3 + Math.sin(s * 0.13 + i) * 0.6 + rng() * 0.7 + (rng() < 0.03 ? 2 : 0);
      sphere(w, x, y, z, r, (xx, yy, zz) => {
        if (!w.inB(xx, yy, zz) || yy < 2) return;
        const top = H[clamp(zz, 0, SZ - 1) * SX + clamp(xx, 0, SX - 1)];
        if (top <= SEA + 1 && yy > top - 4) return; // 不要挖穿海底
        const cur = w.gget(xx, yy, zz);
        if (cur === BL.bedrock || cur === B_WATER || cur === BL.ice) return;
        w.g(xx, yy, zz, yy <= 9 ? B_LAVA : 0);
      });
      x += Math.cos(yaw) * Math.cos(pitch); z += Math.sin(yaw) * Math.cos(pitch); y += Math.sin(pitch);
      yaw += (rng() - 0.5) * 0.5; pitch = clamp(pitch * 0.9 + (rng() - 0.5) * 0.3, -0.7, 0.7);
      if (y < 4) pitch = Math.abs(pitch);
    }
  }
  // 地底岩漿湖表面冷卻成黑曜石
  for (let z = 1; z < SZ - 1; z++) for (let x = 1; x < SX - 1; x++) for (let y = 3; y <= 10; y++) {
    if (w.gget(x, y, z) === B_LAVA && w.gget(x, y + 1, z) === 0 && rng() < 0.3) w.g(x, y, z, BL.obsidian);
  }
  // 礦物
  vein(w, rng, BL.coal_ore, 150, 10, 5, 80, BL.stone);
  vein(w, rng, BL.iron_ore, 120, 7, 4, 62, BL.stone);
  vein(w, rng, BL.gold_ore, 40, 6, 4, 32, BL.stone);
  vein(w, rng, BL.redstone_ore, 40, 6, 4, 16, BL.stone);
  vein(w, rng, BL.diamond_ore, 48, 4, 4, 16, BL.stone);
  vein(w, rng, BL.gravel, 50, 14, 5, 70, BL.stone);
  vein(w, rng, BL.dirt, 50, 14, 5, 70, BL.stone);
  // 樹木與植物
  for (let z = 2; z < SZ - 2; z++) for (let x = 2; x < SX - 2; x++) {
    const h = H[z * SX + x], b = BIO[z * SX + x], top = w.gget(x, h, z);
    if (h < SEA || w.gget(x, h + 1, z) !== 0) continue;
    const r = rng();
    if (top === BL.grass || top === BL.snowy_grass) {
      const treeP = b === 1 ? 0.045 : b === 3 ? 0.008 : 0.004;
      if (r < treeP) { oakTree(w, x, h + 1, z, rng, b === 3 || (b === 1 && rng() < 0.3)); continue; }
      if (top === BL.grass) {
        if (r < treeP + 0.16) w.g(x, h + 1, z, BL.tall_grass);
        else if (r < treeP + 0.175) w.g(x, h + 1, z, rng() < 0.5 ? BL.poppy : BL.dandelion);
      }
    } else if (top === BL.sand && b === 2) {
      if (r < 0.006) { const ch = 1 + Math.floor(rng() * 3); for (let k = 1; k <= ch; k++) w.g(x, h + k, z, BL.cactus); }
      else if (r < 0.02) w.g(x, h + 1, z, BL.dead_bush);
    }
  }
  // 地牢
  const dungeons = [];
  for (let i = 0; i < 10; i++) {
    const x = 10 + Math.floor(rng() * (SX - 26)), z = 10 + Math.floor(rng() * (SZ - 26)), y = 12 + Math.floor(rng() * 22);
    if (y > H[z * SX + x] - 8) continue;
    room(w, x, y, z, 7, 5, 7, (xx, yy) => (yy === 0 && rng() < 0.4 ? BL.mossy_cobblestone : rng() < 0.3 ? BL.mossy_cobblestone : BL.cobblestone));
    placeChest(w, x + 1, y + 1, z + 3, 'dungeon', rng, gunMode);
    if (rng() < 0.6) placeChest(w, x + 5, y + 1, z + 3, 'dungeon', rng, gunMode);
    w.g(x + 3, y + 3, z + 1, BL.torch);
    dungeons.push([x + 3, y + 1, z + 3]);
  }
  w.info.dungeons = dungeons;
  // 廢棄傳送門（缺幾塊黑曜石，箱子裡有打火石）
  w.info.ruins = [];
  for (let i = 0; i < 2; i++) {
    for (let tries = 0; tries < 60; tries++) {
      const x = 20 + Math.floor(rng() * (SX - 40)), z = 20 + Math.floor(rng() * (SZ - 40)), h = H[z * SX + x];
      if (h <= SEA + 1 || h > 70) continue;
      const missing = new Set([Math.floor(rng() * 4), 4 + Math.floor(rng() * 6)]);
      let k = 0;
      for (let dy = 0; dy < 5; dy++) for (let dx = 0; dx < 4; dx++) {
        const frame = dx === 0 || dx === 3 || dy === 0 || dy === 4;
        if (!frame) { w.g(x + dx, h + 1 + dy, z, 0); continue; }
        w.g(x + dx, h + 1 + dy, z, missing.has(k++) ? 0 : BL.obsidian);
      }
      for (let dx = -1; dx <= 4; dx++) for (let dz = -2; dz <= 2; dz++) if (rng() < 0.6) w.g(x + dx, h, z + dz, rng() < 0.5 ? BL.netherrack : BL.mossy_cobblestone);
      const ch = [x + 5, h + 1, z + 1];
      w.g(ch[0], ch[1] - 1, ch[2], BL.cobblestone);
      w.g(ch[0], ch[1], ch[2], BL.chest, 0);
      const items = new Array(27).fill(null);
      items[4] = newStack('flint_and_steel'); items[11] = newStack('obsidian', 3); items[13] = newStack('gold_ingot', 2 + Math.floor(rng() * 4)); items[20] = newStack('iron_ingot', 3);
      if (rng() < 0.5) items[22] = newStack('golden_apple', 1);
      w.tiles.set(w.idx(ch[0], ch[1], ch[2]), { type: 'chest', items });
      w.info.ruins.push([x, h + 1, z]);
      break;
    }
  }
  // 要塞（終界傳送門）
  {
    const a = rng() * TAU, r = SX * 0.3;
    const sx = Math.floor(cx + Math.cos(a) * r), sz = Math.floor(cz + Math.sin(a) * r), sy = 16;
    room(w, sx - 6, sy, sz - 6, 13, 8, 13, (x, y, z) => (rng() < 0.25 ? BL.mossy_stone_bricks : BL.stone_bricks));
    // 岩漿池＋框架
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.g(sx + dx, sy, sz + dz, B_LAVA);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const ring = (Math.abs(dx) === 2) !== (Math.abs(dz) === 2);
      if (!ring) { if (Math.abs(dx) === 2 && Math.abs(dz) === 2) w.g(sx + dx, sy + 1, sz + dz, BL.stone_bricks); continue; }
      w.g(sx + dx, sy + 1, sz + dz, BL.stone_bricks);
    }
    let prefill = 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const ring = (Math.abs(dx) === 2) !== (Math.abs(dz) === 2);
      if (!ring) continue;
      const eye = rng() < 0.42;
      if (eye) prefill++;
      w.g(sx + dx, sy + 1, sz + dz, eye ? BL.end_portal_frame_eye : BL.end_portal_frame);
    }
    for (const [tx, tz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) w.g(sx + tx, sy + 3, sz + tz, BL.torch);
    placeChest(w, sx - 5, sy + 1, sz, 'stronghold', rng, gunMode);
    placeChest(w, sx + 5, sy + 1, sz, 'stronghold', rng, gunMode);
    // 往上的樓梯井（找得到入口）
    for (let y = sy + 1; y < H[sz * SX + sx + 6] + 2 && y < w.SY - 1; y++) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const edge = dx !== 0 || dz !== 0;
        w.g(sx + 8 + dx, y, sz + dz, edge ? BL.stone_bricks : 0);
      }
      w.g(sx + 8, y, sz, ((y - sy) % 2) ? BL.stone_bricks : 0);
    }
    for (let y = sy + 1; y < sy + 4; y++) w.g(sx + 6, y, sz, 0), w.g(sx + 7, y, sz, 0);
    w.info.stronghold = [sx, sy + 1, sz];
    w.info.prefill = prefill;
  }
  // 重生點：靠近中心的陸地
  let best = null;
  for (let r = 0; r < 70 && !best; r += 2) for (let a = 0; a < 24 && !best; a++) {
    const x = Math.floor(cx + Math.cos(a / 24 * TAU) * r), z = Math.floor(cz + Math.sin(a / 24 * TAU) * r);
    const h = H[z * SX + x];
    if (h > SEA && h < 66 && (w.gget(x, h, z) === BL.grass || w.gget(x, h, z) === BL.sand) && w.gget(x, h + 1, z) !== BL.oak_log) best = [x + 0.5, h + 1, z + 0.5];
  }
  w.info.spawn = best || [cx + 0.5, H[cz * SX + cx] + 1, cz + 0.5];
  // 動物
  const animals = [];
  for (let i = 0; i < 70; i++) {
    const x = 4 + Math.floor(rng() * (SX - 8)), z = 4 + Math.floor(rng() * (SZ - 8)), h = H[z * SX + x];
    const top = w.gget(x, h, z);
    if ((top === BL.grass || top === BL.snowy_grass) && w.gget(x, h + 1, z) !== BL.oak_log && w.gget(x, h + 1, z) !== BL.birch_log) animals.push([['pig', 'cow', 'sheep', 'chicken'][Math.floor(rng() * 4)], x + 0.5, h + 1, z + 0.5]);
  }
  w.info.animals = animals;
}

function genNether(w, gunMode) {
  const rng = mulberry32(w.seed + 77);
  const nF = new Noise(w.seed + 11), nC = new Noise(w.seed + 12), nS = new Noise(w.seed + 13), n3 = new Noise(w.seed + 14);
  const SX = w.SX, SZ = w.SZ, LAVA_Y = 22;
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const edge = Math.min(x, z, SX - 1 - x, SZ - 1 - z);
    let f = Math.floor(25 + nF.fbm2(x / 30, z / 30, 3) * 12);
    let c = Math.floor(46 + nC.fbm2(x / 26, z / 26, 3) * 9);
    if (edge < 6) { const k = edge / 6; c = Math.floor(lerp(f, c, k)); }
    const soul = nS.fbm2(x / 20, z / 20, 2) > 0.2;
    for (let y = 0; y < w.SY; y++) {
      let id = 0;
      if (y === 0 || y === w.SY - 1) id = BL.bedrock;
      else if (y <= f) id = (y >= f - 2 && soul) ? BL.soul_sand : BL.netherrack;
      else if (y >= c) id = BL.netherrack;
      else if (y <= LAVA_Y) id = B_LAVA;
      // 柱子和縫隙
      if (id === 0 && y > f && y < c && n3.n3(x / 14, y / 10, z / 14) > 0.45) id = BL.netherrack;
      w.g(x, y, z, id);
    }
  }
  vein(w, rng, BL.nether_quartz_ore, 90, 8, 8, 56, BL.netherrack);
  // 螢石
  for (let i = 0; i < 50; i++) {
    const x = Math.floor(rng() * SX), z = Math.floor(rng() * SZ);
    let y = 40; while (y < w.SY - 2 && w.gget(x, y, z) === 0) y++;
    if (w.gget(x, y, z) !== BL.netherrack) continue;
    for (let k = 0; k < 18; k++) { const xx = x + Math.floor(rng() * 5 - 2), zz = z + Math.floor(rng() * 5 - 2), yy = y - Math.floor(rng() * 4); if (w.gget(xx, yy, zz) === 0) w.g(xx, yy, zz, BL.glowstone); }
  }
  // 地獄要塞（橋＋房間）
  const fy = 34, fz = Math.floor(SZ / 2) + Math.floor(rng() * 20 - 10), fx0 = 14, fx1 = SX - 14;
  const NB = BL.nether_bricks;
  for (let x = fx0; x <= fx1; x++) {
    for (let dz = -2; dz <= 2; dz++) { w.g(x, fy, fz + dz, NB); for (let y = fy + 1; y <= fy + 4; y++) w.g(x, y, fz + dz, Math.abs(dz) === 2 && y === fy + 1 ? NB : 0); }
    if (x % 10 === 0) for (let y = fy - 1; y > 1 && w.gget(x, y, fz) !== BL.netherrack; y--) for (let dz = -1; dz <= 1; dz++) w.g(x, y, fz + dz, NB);
  }
  // 旁邊的橋
  const bx = Math.floor(SX / 2);
  for (let z = 14; z < SZ - 14; z++) for (let dx = -2; dx <= 2; dx++) { w.g(bx + dx, fy, z, NB); for (let y = fy + 1; y <= fy + 4; y++) w.g(bx + dx, y, z, Math.abs(dx) === 2 && y === fy + 1 ? NB : 0); }
  const rooms = [[fx0 + 8, fz], [bx, fz], [fx1 - 8, fz], [bx, 20], [bx, SZ - 20]];
  for (const [rx, rz] of rooms) {
    room(w, rx - 5, fy, rz - 5, 11, 7, 11, () => NB);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) w.g(rx + dx, fy + 1, rz + dz, NB);
    for (const [dx, dz] of [[-5, 0], [5, 0], [0, -5], [0, 5]]) for (let y = fy + 1; y <= fy + 3; y++) for (let k = -1; k <= 1; k++) w.g(rx + dx + (dz ? k : 0), y, rz + dz + (dx ? k : 0), 0);
    w.g(rx - 3, fy + 3, rz - 3, BL.glowstone); w.g(rx + 3, fy + 3, rz + 3, BL.glowstone);
  }
  placeChest(w, rooms[0][0] + 3, fy + 1, rooms[0][1] - 3, 'fortress', rng, gunMode);
  placeChest(w, rooms[2][0] - 3, fy + 1, rooms[2][1] + 3, 'fortress', rng, gunMode);
  placeChest(w, rooms[3][0] + 3, fy + 1, rooms[3][1] + 3, 'fortress', rng, gunMode);
  // 豬布林堡壘（黑石做的大城堡，裡面有金磚和寶箱）
  {
    const bxc = 32, bzc = 32, R = 13, by = 30, BB = BL.blackstone_bricks, BS = BL.blackstone;
    const rb = mulberry32(w.seed + 515);
    // 先挖出一片空地，城堡才看得到
    for (let z = bzc - R - 5; z <= bzc + R + 5; z++) for (let x = bxc - R - 5; x <= bxc + R + 5; x++) for (let y = by + 1; y <= by + 13; y++) if (w.gget(x, y, z) === BL.netherrack || w.gget(x, y, z) === BL.glowstone) w.g(x, y, z, 0);
    for (let z = bzc - R; z <= bzc + R; z++) for (let x = bxc - R; x <= bxc + R; x++) {
      const edge = x === bxc - R || x === bxc + R || z === bzc - R || z === bzc + R;
      // 地基一路往下
      for (let y = by - 1; y > 1; y--) { const c = w.gget(x, y, z); if (c === BL.netherrack || c === BL.soul_sand) break; if (edge || (x - bxc) % 6 === 0 && (z - bzc) % 6 === 0) w.g(x, y, z, rb() < 0.25 ? BS : BB); else if (y > by - 3) w.g(x, y, z, BS); }
      w.g(x, by, z, rb() < 0.08 ? BL.gilded_blackstone : rb() < 0.3 ? BS : BB);
      for (let y = by + 1; y <= by + 9; y++) {
        let id = 0;
        if (edge) id = (y === by + 9 && (x + z) % 2) ? 0 : (rb() < 0.15 ? BS : BB);
        w.g(x, y, z, id);
      }
    }
    // 門
    for (let y = by + 1; y <= by + 4; y++) for (let k = -1; k <= 1; k++) { w.g(bxc + k, y, bzc + R, 0); w.g(bxc + R, y, bzc + k, 0); }
    // 二樓平台
    for (let z = bzc - R + 1; z < bzc + R; z++) for (let x = bxc - R + 1; x < bxc + R; x++) {
      const ring = Math.max(Math.abs(x - bxc), Math.abs(z - bzc));
      if (ring >= 8) w.g(x, by + 5, z, rb() < 0.2 ? BS : BB);
    }
    // 樓梯
    for (let i = 0; i < 5; i++) w.g(bxc - 7 + i, by + 1 + i, bzc - 10, BB), w.g(bxc - 7 + i, by + 1 + i, bzc - 11, BB);
    // 中間的寶藏室
    room(w, bxc - 4, by, bzc - 4, 9, 6, 9, () => (rb() < 0.15 ? BL.gilded_blackstone : BB));
    for (let y = by + 1; y <= by + 3; y++) w.g(bxc, y, bzc + 4, 0);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) w.g(bxc + dx, by + 1, bzc + dz, BL.gold_block);
    placeChest(w, bxc, by + 1, bzc, 'bastion', rb, gunMode);
    placeChest(w, bxc - 3, by + 1, bzc - 3, 'bastion', rb, gunMode);
    placeChest(w, bxc + 10, by + 6, bzc + 10, 'bastion', rb, gunMode);
    for (const [dx, dz] of [[-3, 3], [3, -3]]) w.g(bxc + dx, by + 4, bzc + dz, BL.glowstone);
    for (const [dx, dz] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) w.g(bxc + dx, by + 4, bzc + dz, BL.glowstone);
    w.info.bastion = { x: bxc + 0.5, y: by + 1, z: bzc + 0.5, r: R };
  }
  w.info.fortress = { y: fy, rooms: rooms.map(r => [r[0] + 0.5, fy + 2, r[1] + 0.5]), z: fz, x0: fx0, x1: fx1, bx };
}

function genEnd(w) {
  const rng = mulberry32(w.seed + 99);
  const n = new Noise(w.seed + 21);
  const SX = w.SX, SZ = w.SZ, cx = SX / 2, cz = SZ / 2;
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const d = Math.hypot(x - cx, z - cz);
    const R = 42 + n.fbm2(x / 20, z / 20, 2) * 6;
    if (d > R) continue;
    const k = 1 - d / R;
    const top = Math.floor(30 + k * 4 + n.fbm2(x / 12, z / 12, 2) * 2);
    const bot = Math.floor(30 - Math.sqrt(k) * 22);
    for (let y = bot; y <= top; y++) w.g(x, y, z, BL.end_stone);
  }
  // 黑曜石柱
  const crystals = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.3, px = Math.round(cx + Math.cos(a) * 26), pz = Math.round(cz + Math.sin(a) * 26);
    const h = 44 + Math.floor(rng() * 12), r = 2 + (i % 3 === 0 ? 1 : 0);
    for (let y = 20; y <= h; y++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r + 1) w.g(px + dx, y, pz + dz, BL.obsidian);
    w.g(px, h + 1, pz, BL.bedrock);
    crystals.push([px + 0.5, h + 2, pz + 0.5]);
  }
  // 出口傳送門（基岩，打倒龍之後才會打開）
  const py = 32;
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const d2 = dx * dx + dz * dz;
    if (d2 > 11) continue;
    w.g(cx + dx, py - 1, cz + dz, BL.bedrock);
    w.g(cx + dx, py, cz + dz, d2 >= 7 ? BL.bedrock : 0);
    for (let y = py + 1; y < py + 4; y++) w.g(cx + dx, y, cz + dz, 0);
  }
  for (let y = py; y < py + 4; y++) w.g(cx, y, cz, BL.bedrock);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.g(cx + dx, py + 2, cz + dz, BL.torch);
  // 玩家到達的黑曜石平台
  const ax = cx + 52, ay = 40;
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { w.g(ax + dx, ay - 1, cz + dz, BL.obsidian); for (let y = ay; y < ay + 3; y++) w.g(ax + dx, y, cz + dz, 0); }
  w.info.spawn = [ax + 0.5, ay, cz + 0.5];
  w.info.crystals = crystals;
  w.info.portal = [cx, py, cz];
}

function genMenuWorld(w) {
  const nH = new Noise(5);
  for (let z = 0; z < w.SZ; z++) for (let x = 0; x < w.SX; x++) {
    const h = Math.floor(37 + nH.fbm2(x / 30, z / 30, 3) * 14);
    for (let y = 0; y <= h; y++) w.g(x, y, z, y === h ? (h <= SEA ? BL.sand : BL.grass) : y > h - 3 ? BL.dirt : BL.stone);
    for (let y = h + 1; y <= SEA; y++) w.g(x, y, z, B_WATER);
  }
  const rng = mulberry32(3);
  for (let i = 0; i < 40; i++) { const x = 4 + Math.floor(rng() * (w.SX - 8)), z = 4 + Math.floor(rng() * (w.SZ - 8)); let y = w.SY - 1; while (y > 0 && w.gget(x, y, z) === 0) y--; if (w.gget(x, y, z) === BL.grass) oakTree(w, x, y + 1, z, rng, rng() < 0.3); }
  for (let i = 0; i < 300; i++) { const x = Math.floor(rng() * w.SX), z = Math.floor(rng() * w.SZ); let y = w.SY - 1; while (y > 0 && w.gget(x, y, z) === 0) y--; if (w.gget(x, y, z) === BL.grass) w.g(x, y + 1, z, rng() < 0.85 ? BL.tall_grass : BL.poppy); }
}

function genOneBlock(w) { w.g(64, 40, 64, BL.grass); w.info.spawn = [64.5, 41, 64.5]; w.info.ob = [64, 40, 64]; w.info.animals = []; }
function generateWorld(dim, seed, gunMode, inf) {
  if (dim === 'ow' && inf) return genInfinite(seed, gunMode);
  const w = new World(dim, seed);
  if (dim === 'ow') genOverworld(w, gunMode);
  else if (dim === 'nether') genNether(w, gunMode);
  else if (dim === 'end') genEnd(w);
  else if (dim === 'gta') genGTA(w);
  else if (dim === 'ob') genOneBlock(w);
  else if (dim === 'isl') genIsland(w);
  else genMenuWorld(w);
  w.finishGen();
  return w;
}

// ===================== 區塊網格（光照著色器） =====================
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 0.8 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.8 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1.0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.55 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.68 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 0.68 },
];
const DIR_VEC = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]];
const DIR_FACE = [4, 1, 5, 0];
const AO_CURVE = [0.45, 0.65, 0.82, 1];

const CHUNK_VS = `
attribute vec3 acol; attribute vec2 alight;
varying vec3 vC; varying vec2 vL; varying vec2 vUv; varying float vD;
void main(){ vC=acol; vL=alight; vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vD=length(mv.xyz); gl_Position=projectionMatrix*mv; }`;
const CHUNK_FS = `
uniform sampler2D map; uniform float uDay, uAmb, uGamma, fogNear, fogFar, uAlpha; uniform vec3 fogColor, uBlk;
varying vec3 vC; varying vec2 vL; varying vec2 vUv; varying float vD;
void main(){
  vec4 t=texture2D(map,vUv); if(t.a<0.1) discard;
  vec3 li=max(vec3(vL.x*uDay), uBlk*vL.y); li=max(li, vec3(uAmb));
  li=pow(li, vec3(uGamma));
  vec3 c=t.rgb*vC*li;
  float f=smoothstep(fogNear,fogFar,vD);
  gl_FragColor=vec4(mix(c,fogColor,f), t.a*uAlpha);
}`;
const CHUNK_UNI = () => ({
  map: { value: getAtlasTexture() }, uDay: { value: 1 }, uAmb: { value: 0.05 }, uGamma: { value: 1 }, fogNear: { value: 60 }, fogFar: { value: 90 },
  fogColor: { value: new THREE.Color(0xa8d0ff) }, uAlpha: { value: 1 }, uBlk: { value: new THREE.Color(1, 0.9, 0.72) },
});

class Mesher {
  constructor(world, scene) {
    this.world = world; this.scene = scene;
    this.uni = CHUNK_UNI();
    this.mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: CHUNK_VS, fragmentShader: CHUNK_FS });
    this.matCut = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: CHUNK_VS, fragmentShader: CHUNK_FS, side: THREE.DoubleSide });
    const ub = Object.assign({}, this.uni, { uAlpha: { value: 1 } });
    this.matT = new THREE.ShaderMaterial({ uniforms: ub, vertexShader: CHUNK_VS, fragmentShader: CHUNK_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.meshes = new Map();   // chunk key → [meshes]
    this.dirty = new Set();
    this.built = new Set();
    this.group = new THREE.Group(); scene.add(this.group);
    this.sky = new Float32Array(18 * 18 * 18);
    this.blk = new Float32Array(18 * 18 * 18);
    this.dist = 5;
  }
  dispose() { for (const [, l] of this.meshes) for (const m of l) m.geometry.dispose(); this.scene.remove(this.group); this.meshes.clear(); }
  key(cx, cy, cz) { const w = this.world; return (cy * w.NCZ + cz) * w.NCX + cx; }
  markChunk(cx, cy, cz) { const w = this.world; if (cx < 0 || cy < 0 || cz < 0 || cx >= w.NCX || cy >= w.NCY || cz >= w.NCZ) return; const k = this.key(cx, cy, cz); if (this.built.has(k)) this.dirty.add(k); }
  markBox(x0, y0, z0, x1, y1, z1) {
    for (let cy = y0 >> 4; cy <= y1 >> 4; cy++) for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) this.markChunk(cx, cy, cz);
  }
  onBlock(x, y, z, light, hm) {
    this.markBox(x - 1, y - 1, z - 1, x + 1, y + 1, z + 1);
    if (light) this.markBox(x - 12, y - 12, z - 12, x + 12, y + 12, z + 12);
    if (hm) this.markBox(x - 1, Math.max(0, Math.min(hm[0], hm[1]) - 6), z - 1, x + 1, Math.max(hm[0], hm[1]) + 1, z + 1);
  }
  // 依玩家位置建立／移除區塊（每幀有時間上限）
  update(cam, budgetMs) {
    const w = this.world, t0 = performance.now();
    const pcx = Math.floor(cam.x / CS), pcy = Math.floor(cam.y / CS), pcz = Math.floor(cam.z / CS);
    const D = this.dist;
    // 先處理有變動的（離玩家近的優先）
    if (this.dirty.size) {
      // 離玩家近的先重建，其他的分幾幀做（放火把時不會卡住）
      const list = [...this.dirty].map(k => { const cx = k % w.NCX, cz = Math.floor(k / w.NCX) % w.NCZ, cy = Math.floor(k / (w.NCX * w.NCZ)); return [(cx - pcx) ** 2 + (cy - pcy) ** 2 + (cz - pcz) ** 2, k]; }).sort((a, b) => a[0] - b[0]);
      let n = 0;
      for (const [, k] of list) {
        if (n >= 2 && performance.now() - t0 > budgetMs) break;
        this.dirty.delete(k); this.rebuild(k); n++;
      }
    }
    if (!this._todo || this._lastC !== pcx + ',' + pcz + ',' + D) {
      this._lastC = pcx + ',' + pcz + ',' + D;
      const todo = [];
      for (let cz = Math.max(0, pcz - D); cz <= Math.min(w.NCZ - 1, pcz + D); cz++) for (let cx = Math.max(0, pcx - D); cx <= Math.min(w.NCX - 1, pcx + D); cx++) {
        const dd = (cx - pcx) ** 2 + (cz - pcz) ** 2;
        if (dd > (D + 0.5) ** 2) continue;
        for (let cy = 0; cy < w.NCY; cy++) { const k = this.key(cx, cy, cz); if (!this.built.has(k)) todo.push([dd + Math.abs(cy - pcy) * 0.5, k]); }
      }
      todo.sort((a, b) => b[0] - a[0]);
      this._todo = todo;
      // 移除太遠的區塊
      for (const k of [...this.built]) {
        const cx = k % w.NCX, cz = Math.floor(k / w.NCX) % w.NCZ;
        if ((cx - pcx) ** 2 + (cz - pcz) ** 2 > (D + 2) ** 2) this.drop(k);
      }
    }
    while (this._todo.length && performance.now() - t0 < budgetMs) {
      const [, k] = this._todo.pop();
      if (!this.built.has(k)) this.rebuild(k);
    }
    return this._todo.length;
  }
  drop(k) {
    const old = this.meshes.get(k);
    if (old) { for (const m of old) { this.group.remove(m); m.geometry.dispose(); } this.meshes.delete(k); }
    this.built.delete(k);
  }
  fillLight(cx, cy, cz) {
    const w = this.world, sky = this.sky, blk = this.blk;
    const ox = cx * CS - 1, oy = cy * CS - 1, oz = cz * CS - 1;
    const dimSky = SKY_DIMS.includes(w.dim);
    for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) {
      const h = w.hAt(ox + x, oz + z);
      for (let y = 0; y < 18; y++) {
        const wy = oy + y;
        sky[(y * 18 + z) * 18 + x] = dimSky ? (wy >= h ? 1 : Math.max(0, 1 - (h - wy) * 0.22)) : 0;
      }
    }
    blk.fill(0);
    let any = false;
    const R = 12;
    for (let kz = (oz - R) >> 4; kz <= (oz + 18 + R) >> 4; kz++) for (let ky = (oy - R) >> 4; ky <= (oy + 18 + R) >> 4; ky++) for (let kx = (ox - R) >> 4; kx <= (ox + 18 + R) >> 4; kx++) {
      if (kx < 0 || ky < 0 || kz < 0 || kx >= w.NCX || ky >= w.NCY || kz >= w.NCZ) continue;
      const s = w.lights.get((ky * w.NCZ + kz) * w.NCX + kx);
      if (!s || !s.size) continue;
      for (const i of s) {
        const [lx, ly, lz] = w.xyz(i);
        const id = w.get(lx, ly, lz);
        const str = BINFO[id].light, rad = id === B_LAVA ? 6 : R;
        const x0 = Math.max(0, lx - ox - rad), x1 = Math.min(17, lx - ox + rad), y0 = Math.max(0, ly - oy - rad), y1 = Math.min(17, ly - oy + rad), z0 = Math.max(0, lz - oz - rad), z1 = Math.min(17, lz - oz + rad);
        if (x0 > x1 || y0 > y1 || z0 > z1) continue;
        any = true;
        for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
          const d = Math.abs(ox + x - lx) + Math.abs(oy + y - ly) + Math.abs(oz + z - lz);
          const v = str * (1 - d / (rad + 1));
          const j = (y * 18 + z) * 18 + x;
          if (v > blk[j]) blk[j] = v;
        }
      }
    }
    return any;
  }
  rebuild(k) {
    const w = this.world;
    const cx = k % w.NCX, cz = Math.floor(k / w.NCX) % w.NCZ, cy = Math.floor(k / (w.NCX * w.NCZ));
    this.built.add(k);
    // 空區塊直接跳過
    let empty = true;
    const x0 = cx * CS, y0 = cy * CS, z0 = cz * CS;
    for (let y = y0; y < y0 + CS && empty; y++) for (let z = z0; z < z0 + CS && empty; z++) { const base = (y * w.SZ + z) * w.SX + x0; for (let x = 0; x < CS; x++) if (w.get(x0 + x, y, z)) { empty = false; break; } }
    const old = this.meshes.get(k);
    if (old) { for (const m of old) { this.group.remove(m); m.geometry.dispose(); } this.meshes.delete(k); }
    if (empty) return;
    this.fillLight(cx, cy, cz);
    const sky = this.sky, blk = this.blk;
    const L = (x, y, z) => (((y - y0 + 1) * 18 + (z - z0 + 1)) * 18 + (x - x0 + 1));
    const O = { p: [], c: [], u: [], l: [], i: [] }, C = { p: [], c: [], u: [], l: [], i: [] }, T = { p: [], c: [], u: [], l: [], i: [] };
    const e = 0.02 / ATLAS_N, sz = 1 / ATLAS_N;
    const occ = (x, y, z) => (BINFO[w.get(x, y, z)].opaque ? 1 : 0);
    const uvOf = name => { const tile = TILES[name] || 0; return [(tile % ATLAS_N) / ATLAS_N, 1 - (Math.floor(tile / ATLAS_N) + 1) / ATLAS_N]; };
    const quad = (out, pts, uv, col, li, flip) => {
      const base = out.p.length / 3;
      for (let v = 0; v < 4; v++) { out.p.push(pts[v][0], pts[v][1], pts[v][2]); out.u.push(uv[v][0], uv[v][1]); out.c.push(col[v][0], col[v][1], col[v][2]); out.l.push(li[v][0], li[v][1]); }
      if (flip) out.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      else out.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    for (let y = y0; y < y0 + CS; y++) for (let z = z0; z < z0 + CS; z++) for (let x = x0; x < x0 + CS; x++) {
      const b = w.get(x, y, z);
      if (!b) continue;
      const info = BINFO[b];
      const vary = 0.96 + hash3(x, y, z) * 0.06;
      if (info.render === 'cross' || info.render === 'torch') {
        const name = info.key === 'torch' ? 'torch' : info.tex.side;
        const [tu, tv] = uvOf(name);
        const li = Math.max(sky[L(x, y, z)], 0), bl = Math.max(blk[L(x, y, z)], info.light);
        const col = [vary, vary, vary];
        const s = info.render === 'torch' ? 0.18 : 0.42, h = info.render === 'torch' ? 0.95 : 0.95;
        const pts1 = [[x + 0.5 - s, y, z + 0.5 - s], [x + 0.5 + s, y, z + 0.5 + s], [x + 0.5 + s, y + h, z + 0.5 + s], [x + 0.5 - s, y + h, z + 0.5 - s]];
        const pts2 = [[x + 0.5 - s, y, z + 0.5 + s], [x + 0.5 + s, y, z + 0.5 - s], [x + 0.5 + s, y + h, z + 0.5 - s], [x + 0.5 - s, y + h, z + 0.5 + s]];
        const uv = [[tu + e, tv + e], [tu + sz - e, tv + e], [tu + sz - e, tv + sz * h - e], [tu + e, tv + sz * h - e]];
        const ll = [[li, bl], [li, bl], [li, bl], [li, bl]], cc = [col, col, col, col];
        quad(C, pts1, uv, cc, ll); quad(C, pts2, uv, cc, ll);
        continue;
      }
      let h = info.h;
      if (info.liquid) h = w.get(x, y + 1, z) === b ? 1 : 0.875;
      let topName = info.tex.top;
      if (info.key === 'bed' && (w.getMeta(x, y, z) & 4)) topName = 'bed_top_head';
      const out = info.pass === 1 ? T : (info.cutout ? C : O);
      const dirFront = info.dir && info.tex.front ? DIR_FACE[w.getMeta(x, y, z) & 3] : -1;
      const inset = info.render === 'cactus' ? 1 / 16 : 0;
      for (let f = 0; f < 6; f++) {
        const F = FACES[f];
        const nx = x + F.n[0], ny = y + F.n[1], nz = z + F.n[2];
        const nb = w.get(nx, ny, nz);
        if (!w.inB(nx, ny, nz) && ny >= 0 && ny < w.SY) { if (f !== 2 && f !== 3) continue; }
        if (nb) {
          const ni = BINFO[nb];
          if (f === 2 && h < 1) { /* 矮方塊的頂面一定畫 */ }
          else if (f === 3 && ni.h < 1 && !info.liquid) { /* 底下是矮方塊 */ if (ni.opaque && ni.h >= 1) continue; }
          else if (ni.opaque && ni.h >= 1 && !(inset && f !== 2 && f !== 3)) continue;
          else if (info.cullSame && nb === b) continue;
          else if (info.liquid && ni.liquid) continue;
        } else if (ny < 0) continue;
        const name = f === 2 ? topName : f === 3 ? info.tex.bottom : (f === dirFront ? info.tex.front : info.tex.side);
        const [tu, tv] = uvOf(name);
        const shade = F.s * vary;
        const tint = info.liquid && b === B_LAVA ? 1.0 : 1;
        const pts = [], uv = [], col = [], li = [];
        const axes = F.n[0] ? [1, 2] : F.n[1] ? [0, 2] : [0, 1];
        const lc = L(nx, ny, nz);
        const ao = [];
        for (let v = 0; v < 4; v++) {
          const cc = F.c[v];
          let px = x + cc[0], py = y + cc[1] * h, pz = z + cc[2];
          if (inset) { if (f === 0) px -= inset; else if (f === 1) px += inset; else if (f === 4) pz -= inset; else if (f === 5) pz += inset; }
          pts.push([px, py, pz]);
          // UV
          let uu, vv;
          if (f === 2 || f === 3) { uu = cc[0]; vv = cc[2]; }
          else { uu = F.n[0] ? cc[2] : cc[0]; if (f === 1 || f === 4) uu = F.n[0] ? cc[2] : cc[0]; vv = h < 1 ? (1 - h + cc[1] * h) : cc[1]; if (f === 0 || f === 5) uu = 1 - uu; }
          uv.push([tu + e + uu * (sz - 2 * e), tv + e + vv * (sz - 2 * e)]);
          // AO＋平滑光照
          const du = [0, 0, 0], dv = [0, 0, 0];
          du[axes[0]] = cc[axes[0]] ? 1 : -1; dv[axes[1]] = cc[axes[1]] ? 1 : -1;
          let a = 3, sk = sky[lc], bk = blk[lc];
          if (!info.liquid && h >= 1) {
            const s1 = occ(nx + du[0], ny + du[1], nz + du[2]), s2 = occ(nx + dv[0], ny + dv[1], nz + dv[2]);
            const cr = occ(nx + du[0] + dv[0], ny + du[1] + dv[1], nz + du[2] + dv[2]);
            a = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
            const i1 = L(nx + du[0], ny + du[1], nz + du[2]), i2 = L(nx + dv[0], ny + dv[1], nz + dv[2]), i3 = L(nx + du[0] + dv[0], ny + du[1] + dv[1], nz + du[2] + dv[2]);
            sk = (sk + (s1 ? sk : sky[i1]) + (s2 ? sk : sky[i2]) + (cr ? sk : sky[i3])) * 0.25;
            bk = (bk + (s1 ? bk * 0.6 : blk[i1]) + (s2 ? bk * 0.6 : blk[i2]) + (cr ? bk * 0.6 : blk[i3])) * 0.25;
          }
          if (info.light) bk = Math.max(bk, info.light);
          ao.push(a);
          const aa = AO_CURVE[a] * shade * tint;
          col.push([aa, aa, aa]);
          li.push([sk, bk]);
        }
        quad(out, pts, uv, col, li, ao[0] + ao[2] < ao[1] + ao[3]);
      }
    }
    const list = [];
    for (const [D, mat, order] of [[O, this.mat, 0], [C, this.matCut, 0], [T, this.matT, 2]]) {
      if (!D.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3));
      g.setAttribute('acol', new THREE.Float32BufferAttribute(D.c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(D.u, 2));
      g.setAttribute('alight', new THREE.Float32BufferAttribute(D.l, 2));
      g.setIndex(D.i);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.matrixAutoUpdate = false; m.renderOrder = order;
      this.group.add(m); list.push(m);
    }
    if (list.length) this.meshes.set(k, list);
  }
}
