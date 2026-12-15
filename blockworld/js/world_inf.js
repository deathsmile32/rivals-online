'use strict';
// ===================== 無限地圖（主世界一塊一塊產生） =====================
const INF_SIZE = 1 << 16, INF_C = INF_SIZE / 2, INF_SY = 96;
DIM_SIZE.owinf = [16, INF_SY, 16];
class TileMap extends Map {
  set(i, v) {
    const w = this.w;
    if (w && w._gen) { // 產生地形時：只放在正在產生的這一塊，而且不要蓋掉玩家改過的箱子
      const x = i % w.SX, z = Math.floor(i / w.SX) % w.SZ;
      if ((x >> 4) !== w._gen.cx || (z >> 4) !== w._gen.cz || this.has(i)) return this;
    }
    return super.set(i, v);
  }
}
class InfWorld extends World {
  constructor(seed) {
    super('owinf', seed);
    this.dim = 'ow';
    this.SX = this.SZ = INF_SIZE; this.SY = INF_SY;
    this.NCX = this.NCZ = INF_SIZE / CS; this.NCY = INF_SY / CS;
    this.data = this.meta = this.hm = null;
    this.cols = new Map(); this.byCol = new Map();
    this.tiles = new TileMap(); this.tiles.w = this;
    this.info.center = INF_C; this.info.infinite = true;
    this.lastK = -1; this.lastC = null;
    const s = seed;
    this.nH = new Noise(s + 1); this.nD = new Noise(s + 2); this.nM = new Noise(s + 3); this.nT = new Noise(s + 4); this.nW = new Noise(s + 5);
    this.nC1 = new Noise(s + 31); this.nC2 = new Noise(s + 32); this.nC3 = new Noise(s + 33);
    this.generating = false;
  }
  // ---- 地形公式（哪裡都算得出來） ----
  heightAt(x, z) {
    let h = 36 + this.nH.fbm2(x / 70, z / 70, 4) * 16 + this.nD.fbm2(x / 18, z / 18, 2) * 3;
    const m = Math.max(0, this.nM.fbm2(x / 90, z / 90, 3) + 0.05);
    h += m * m * 110;
    // 偶爾有大海
    const ocean = this.nW.fbm2(x / 400 + 9, z / 400, 2);
    if (ocean < -0.25) h = lerp(h, 18, clamp((-0.25 - ocean) * 5, 0, 1));
    return clamp(Math.floor(h), 6, INF_SY - 12);
  }
  biomeAt(x, z) {
    const h = this.heightAt(x, z);
    const t = this.nT.fbm2(x / 110 + 50, z / 110, 2), wet = this.nW.fbm2(x / 80, z / 80 + 30, 2);
    if (h > 70) return 4; if (t > 0.18 && wet < 0.05) return 2; if (t < -0.22) return 3; if (wet > 0.08) return 1; return 0;
  }
  topBlockAt(x, z) {
    const h = this.heightAt(x, z), b = this.biomeAt(x, z), beach = h >= SEA - 2 && h <= SEA + 1 && b !== 4;
    if (h < SEA) return b === 2 ? BL.sand : BL.dirt;
    if (beach || b === 2) return BL.sand;
    if (b === 4) return h > 78 ? BL.snow : BL.stone;
    if (b === 3) return BL.snowy_grass;
    return BL.grass;
  }
  // ---- 資料存取 ----
  col(cx, cz) {
    const k = cz * this.NCX + cx;
    if (k === this.lastK) return this.lastC;
    let c = this.cols.get(k);
    if (!c) c = this.genCol(cx, cz, k);
    this.lastK = k; this.lastC = c;
    c.used = this.tick || 0;
    return c;
  }
  hasCol(cx, cz) { return this.cols.has(cz * this.NCX + cx); }
  get(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= INF_SY || x < 0 || z < 0 || x >= INF_SIZE || z >= INF_SIZE) return 0;
    return this.col(x >> 4, z >> 4).d[(y * 16 + (z & 15)) * 16 + (x & 15)];
  }
  getMeta(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inB(x, y, z)) return 0;
    return this.col(x >> 4, z >> 4).m[(y * 16 + (z & 15)) * 16 + (x & 15)];
  }
  hAt(x, z) { x = clamp(Math.floor(x), 0, INF_SIZE - 1); z = clamp(Math.floor(z), 0, INF_SIZE - 1); return this.col(x >> 4, z >> 4).h[(z & 15) * 16 + (x & 15)]; }
  topY(x, z) { return this.hAt(x, z); }
  sky(x, y, z) { const h = this.hAt(x, z); return y >= h ? 1 : Math.max(0, 1 - (h - y) * 0.22); }
  // 產生地形時用（只寫進正在產生的這一塊）
  g(x, y, z, id, m) {
    const G = this._gen; if (!G || y < 0 || y >= INF_SY) return;
    if ((x >> 4) !== G.cx || (z >> 4) !== G.cz) return;
    const i = (y * 16 + (z & 15)) * 16 + (x & 15); G.c.d[i] = id; G.c.m[i] = m || 0;
  }
  gget(x, y, z) {
    const G = this._gen; if (!G || y < 0 || y >= INF_SY) return -1;
    if ((x >> 4) !== G.cx || (z >> 4) !== G.cz) return -1;
    return G.c.d[(y * 16 + (z & 15)) * 16 + (x & 15)];
  }
  calcColHM(c, lx, lz) {
    let y = INF_SY - 1;
    while (y >= 0 && !BINFO[c.d[(y * 16 + lz) * 16 + lx]].opaque) y--;
    const old = c.h[lz * 16 + lx]; c.h[lz * 16 + lx] = y + 1; return old;
  }
  finishGen() { this.generating = false; }
  addLight(x, y, z, i) {
    const id = this.get(x, y, z);
    if (id === B_LAVA && this.get(x, y + 1, z) !== 0) return;
    const k = this.ckey(x, y, z); let s = this.lights.get(k); if (!s) this.lights.set(k, s = new Set()); s.add(i);
  }
  set(x, y, z, id, m, quiet) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inB(x, y, z)) return false;
    const c = this.col(x >> 4, z >> 4), li = (y * 16 + (z & 15)) * 16 + (x & 15), i = this.idx(x, y, z);
    const old = c.d[li]; m = m || 0;
    if (old === id && c.m[li] === m) return false;
    c.d[li] = id; c.m[li] = m;
    this.changes.set(i, id | (m << 8));
    const ck = (z >> 4) * this.NCX + (x >> 4);
    let bc = this.byCol.get(ck); if (!bc) this.byCol.set(ck, bc = new Set()); bc.add(i);
    const lo = BINFO[old].light, ln = BINFO[id].light;
    if (lo) this.delLight(x, y, z, i);
    if (ln) this.addLight(x, y, z, i);
    if (old !== id && (old === BL.chest || old === BL.furnace || old === BL.lit_furnace) && !(id === BL.furnace || id === BL.lit_furnace)) this.tiles.delete(i);
    let hmChanged = null;
    if (BINFO[old].opaque !== BINFO[id].opaque) { const oh = c.h[(z & 15) * 16 + (x & 15)]; this.calcColHM(c, x & 15, z & 15); const nh = c.h[(z & 15) * 16 + (x & 15)]; if (nh !== oh) hmChanged = [oh, nh]; }
    if (this.onChange && !quiet) this.onChange(x, y, z, id, old, !!(lo || ln), hmChanged);
    return true;
  }
  exportChanges() { const a = new Float64Array(this.changes.size * 2); let k = 0; for (const [i, v] of this.changes) { a[k++] = i; a[k++] = v; } return a; }
  importChanges(arr) {
    if (!arr) return;
    for (let k = 0; k < arr.length; k += 2) {
      const i = arr[k], v = arr[k + 1];
      this.changes.set(i, v);
      const x = i % this.SX, z = Math.floor(i / this.SX) % this.SZ, ck = (z >> 4) * this.NCX + (x >> 4);
      let bc = this.byCol.get(ck); if (!bc) this.byCol.set(ck, bc = new Set()); bc.add(i);
      // 已經產生的區塊要馬上套用
      if (this.cols.has(ck)) { const [xx, y, zz] = this.xyz(i); this.set(xx, y, zz, v & 255, v >> 8, true); }
    }
  }
  // 太遠的區塊先丟掉（之後回來會重新產生，再套上玩家改過的地方）
  evict(points, keepR) {
    if (this.cols.size < 500) return;
    for (const [k, c] of this.cols) {
      const cx = k % this.NCX, cz = Math.floor(k / this.NCX);
      let near = false;
      for (const p of points) if (Math.abs((p.x >> 4) - cx) <= keepR && Math.abs((p.z >> 4) - cz) <= keepR) { near = true; break; }
      if (near) continue;
      this.cols.delete(k);
      for (let cy = 0; cy < this.NCY; cy++) this.lights.delete((cy * this.NCZ + cz) * this.NCX + cx);
    }
    this.lastK = -1; this.lastC = null;
  }
  // ---- 產生一塊（16×16 一整根） ----
  genCol(cx, cz, k) {
    const c = { d: new Uint8Array(16 * INF_SY * 16), m: new Uint8Array(16 * INF_SY * 16), h: new Uint8Array(256), used: 0 };
    this.cols.set(k, c);
    const prevGen = this._gen, prevK = this.lastK, prevC = this.lastC;
    this._gen = { cx, cz, c };
    this.lastK = -1;
    const x0 = cx * 16, z0 = cz * 16, seed = this.seed;
    const rng = mulberry32((Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ seed) >>> 0);
    const H = new Int16Array(256), BIO = new Uint8Array(256);
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) { H[lz * 16 + lx] = this.heightAt(x0 + lx, z0 + lz); BIO[lz * 16 + lx] = this.biomeAt(x0 + lx, z0 + lz); }
    // 地層
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const x = x0 + lx, z = z0 + lz, h = H[lz * 16 + lx], b = BIO[lz * 16 + lx];
      const beach = h >= SEA - 2 && h <= SEA + 1 && b !== 4;
      this.g(x, 0, z, BL.bedrock);
      for (let y = 1; y <= h; y++) {
        let id;
        if (y < 3 && rng() < (y === 1 ? 0.7 : 0.3)) id = BL.bedrock;
        else if (y < h - 3) id = BL.stone;
        else if (y < h) id = (b === 2 || beach) ? (y < h - 2 ? BL.sandstone : BL.sand) : (b === 4 ? BL.stone : BL.dirt);
        else id = this.topBlockAt(x, z) === BL.dirt && h < SEA - 3 && rng() < 0.4 ? BL.gravel : this.topBlockAt(x, z);
        this.g(x, y, z, id);
      }
      for (let y = h + 1; y <= SEA; y++) this.g(x, y, z, y === SEA && b === 3 ? BL.ice : B_WATER);
      // 洞穴（3D 雜訊：長長的隧道＋地底大洞）
      const lim = h <= SEA + 1 ? h - 5 : h;
      for (let y = 3; y <= lim; y++) {
        const a = this.nC1.n3(x / 30, y / 18, z / 30), bb = this.nC2.n3(x / 30 + 40, y / 18, z / 30);
        let cave = a * a + bb * bb < 0.0035;
        if (!cave && y < 36) cave = this.nC3.n3(x / 42, y / 22, z / 42) > 0.56;
        if (!cave) continue;
        const cur = this.gget(x, y, z);
        if (cur === BL.bedrock || cur === B_WATER) continue;
        this.g(x, y, z, y <= 9 ? B_LAVA : 0);
      }
    }
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) for (let y = 3; y <= 10; y++) { const x = x0 + lx, z = z0 + lz; if (this.gget(x, y, z) === B_LAVA && this.gget(x, y + 1, z) === 0 && rng() < 0.3) this.g(x, y, z, BL.obsidian); }
    // 礦物
    const vein = (id, n, size, y0, y1) => {
      const whole = Math.floor(n) + (rng() < n % 1 ? 1 : 0);
      for (let i = 0; i < whole; i++) {
        let x = x0 + rng() * 16, y = y0 + rng() * (y1 - y0), z = z0 + rng() * 16;
        for (let k2 = 0; k2 < size; k2++) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); if (this.gget(xi, yi, zi) === BL.stone) this.g(xi, yi, zi, id); x += rng() * 2 - 1; y += rng() * 2 - 1; z += rng() * 2 - 1; }
      }
    };
    vein(BL.coal_ore, 4, 10, 5, 80); vein(BL.iron_ore, 3.3, 7, 4, 62); vein(BL.gold_ore, 1.1, 6, 4, 32); vein(BL.redstone_ore, 1.1, 6, 4, 16); vein(BL.diamond_ore, 1.3, 4, 4, 16); vein(BL.gravel, 1.4, 14, 5, 70); vein(BL.dirt, 1.4, 14, 5, 70);
    // 樹（旁邊那塊的樹葉也會長過來）
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.treesOf(cx + dx, cz + dz);
    // 花草、仙人掌
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const x = x0 + lx, z = z0 + lz, h = H[lz * 16 + lx], b = BIO[lz * 16 + lx], top = this.gget(x, h, z);
      const r = rng();
      if (h < SEA || this.gget(x, h + 1, z) !== 0) continue;
      if (top === BL.grass) { if (r < 0.16) this.g(x, h + 1, z, BL.tall_grass); else if (r < 0.175) this.g(x, h + 1, z, rng() < 0.5 ? BL.poppy : BL.dandelion); }
      else if (top === BL.sand && b === 2) { if (r < 0.006) { const ch = 1 + Math.floor(rng() * 3); for (let k2 = 1; k2 <= ch; k2++) this.g(x, h + k2, z, BL.cactus); } else if (r < 0.02) this.g(x, h + 1, z, BL.dead_bush); }
    }
    // 地牢、廢棄傳送門（整個放在這一塊裡面）
    const gm = this.gunMode;
    if (rng() < 0.12) {
      const x = x0 + 1 + Math.floor(rng() * 8), z = z0 + 1 + Math.floor(rng() * 8), y = 12 + Math.floor(rng() * 22);
      if (y < this.heightAt(x, z) - 8) {
        room(this, x, y, z, 7, 5, 7, (xx, yy) => (rng() < 0.3 ? BL.mossy_cobblestone : BL.cobblestone));
        placeChest(this, x + 1, y + 1, z + 3, 'dungeon', mulberry32(cx * 31 + cz * 17 + seed), gm);
        if (rng() < 0.6) placeChest(this, x + 5, y + 1, z + 3, 'dungeon', mulberry32(cx * 37 + cz * 13 + seed), gm);
        this.g(x + 3, y + 3, z + 1, BL.torch);
      }
    }
    if (rng() < 0.012) {
      const x = x0 + 1 + Math.floor(rng() * 6), z = z0 + 3 + Math.floor(rng() * 9), h = this.heightAt(x, z);
      if (h > SEA + 1 && h <= 70) {
        const missing = new Set([Math.floor(rng() * 4), 4 + Math.floor(rng() * 6)]);
        let kk = 0;
        for (let dy = 0; dy < 5; dy++) for (let dx = 0; dx < 4; dx++) { const frame = dx === 0 || dx === 3 || dy === 0 || dy === 4; if (!frame) { this.g(x + dx, h + 1 + dy, z, 0); continue; } this.g(x + dx, h + 1 + dy, z, missing.has(kk++) ? 0 : BL.obsidian); }
        for (let dx = -1; dx <= 4; dx++) for (let dz = -2; dz <= 2; dz++) if (rng() < 0.6) this.g(x + dx, h, z + dz, rng() < 0.5 ? BL.netherrack : BL.mossy_cobblestone);
        const ch = [x + 5, h + 1, z + 1];
        this.g(ch[0], ch[1] - 1, ch[2], BL.cobblestone); this.g(ch[0], ch[1], ch[2], BL.chest, 0);
        const items = new Array(27).fill(null);
        items[4] = newStack('flint_and_steel'); items[11] = newStack('obsidian', 3); items[13] = newStack('gold_ingot', 2 + Math.floor(rng() * 4)); items[20] = newStack('iron_ingot', 3);
        this.tiles.set(this.idx(ch[0], ch[1], ch[2]), { type: 'chest', items });
      }
    }
    // 要塞（固定位置，可能跨好幾塊）
    const S = this.info.stronghold;
    if (S && Math.abs(S[0] - (x0 + 8)) < 30 && Math.abs(S[2] - (z0 + 8)) < 30) this.genStronghold(S[0], S[1] - 1, S[2]);
    // 光源
    for (let i = 0; i < c.d.length; i++) {
      const id = c.d[i]; if (!id || !BINFO[id].light) continue;
      const lx = i % 16, lz = (i >> 4) % 16, y = Math.floor(i / 256);
      if (id === B_LAVA && c.d[i + 256] !== 0) continue;
      const x = x0 + lx, z = z0 + lz, wi = this.idx(x, y, z), kk = this.ckey(x, y, z);
      let s = this.lights.get(kk); if (!s) this.lights.set(kk, s = new Set()); s.add(wi);
    }
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) this.calcColHM(c, lx, lz);
    this._gen = prevGen;
    // 套上玩家改過的地方
    const bc = this.byCol.get(k);
    if (bc) for (const i of bc) { const v = this.changes.get(i); if (v == null) continue; const [x, y, z] = this.xyz(i); const li = (y * 16 + (z & 15)) * 16 + (x & 15); const old = c.d[li]; c.d[li] = v & 255; c.m[li] = v >> 8; if (BINFO[old].light) this.delLight(x, y, z, i); if (BINFO[v & 255].light) { const kk = this.ckey(x, y, z); let s = this.lights.get(kk); if (!s) this.lights.set(kk, s = new Set()); s.add(i); } }
    if (bc) for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) this.calcColHM(c, lx, lz);
    this.lastK = prevK; this.lastC = prevC;
    if (prevGen) { this.lastK = -1; this.lastC = null; }
    return c;
  }
  treesOf(cx, cz) {
    const rng = mulberry32((Math.imul(cx, 91815541) ^ Math.imul(cz, 4256249) ^ (this.seed + 7)) >>> 0);
    for (let lz = 2; lz < 14; lz++) for (let lx = 2; lx < 14; lx++) {
      const r = rng();
      if (r > 0.05) continue;
      const x = cx * 16 + lx, z = cz * 16 + lz, b = this.biomeAt(x, z), top = this.topBlockAt(x, z), h = this.heightAt(x, z);
      if (h < SEA || (top !== BL.grass && top !== BL.snowy_grass)) continue;
      const treeP = b === 1 ? 0.045 : b === 3 ? 0.008 : 0.004;
      if (r < treeP) oakTree(this, x, h + 1, z, mulberry32(x * 7 + z * 13 + this.seed), b === 3 || (b === 1 && hash3(x, 0, z) < 0.3));
    }
  }
  genStronghold(sx, sy, sz) {
    const rng = mulberry32(this.seed + 4444), gm = this.gunMode;
    room(this, sx - 6, sy, sz - 6, 13, 8, 13, () => (rng() < 0.25 ? BL.mossy_stone_bricks : BL.stone_bricks));
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.g(sx + dx, sy, sz + dz, B_LAVA);
    let prefill = 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const ring = (Math.abs(dx) === 2) !== (Math.abs(dz) === 2);
      if (!ring) { if (Math.abs(dx) === 2 && Math.abs(dz) === 2) this.g(sx + dx, sy + 1, sz + dz, BL.stone_bricks); continue; }
      const eye = rng() < 0.42; if (eye) prefill++;
      this.g(sx + dx, sy + 1, sz + dz, eye ? BL.end_portal_frame_eye : BL.end_portal_frame);
    }
    for (const [tx, tz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) this.g(sx + tx, sy + 3, sz + tz, BL.torch);
    placeChest(this, sx - 5, sy + 1, sz, 'stronghold', mulberry32(this.seed + 4445), gm);
    placeChest(this, sx + 5, sy + 1, sz, 'stronghold', mulberry32(this.seed + 4446), gm);
    const top = this.heightAt(sx + 8, sz) + 2;
    for (let y = sy + 1; y < top && y < INF_SY - 1; y++) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.g(sx + 8 + dx, y, sz + dz, dx !== 0 || dz !== 0 ? BL.stone_bricks : 0);
      this.g(sx + 8, y, sz, ((y - sy) % 2) ? BL.stone_bricks : 0);
    }
    for (let y = sy + 1; y < sy + 4; y++) { this.g(sx + 6, y, sz, 0); this.g(sx + 7, y, sz, 0); }
    this.info.prefill = prefill;
  }
}
function genInfinite(seed, gunMode) {
  const w = new InfWorld(seed);
  w.gunMode = gunMode;
  const rng = mulberry32(seed);
  // 要塞位置
  const a = rng() * TAU, r = 260 + rng() * 120;
  w.info.stronghold = [Math.floor(INF_C + Math.cos(a) * r), 17, Math.floor(INF_C + Math.sin(a) * r)];
  // 重生點：中間附近的陸地
  let best = null;
  for (let rr = 0; rr < 400 && !best; rr += 4) for (let k = 0; k < 24 && !best; k++) {
    const x = Math.floor(INF_C + Math.cos(k / 24 * TAU) * rr), z = Math.floor(INF_C + Math.sin(k / 24 * TAU) * rr), h = w.heightAt(x, z), t = w.topBlockAt(x, z);
    if (h > SEA && h < 66 && (t === BL.grass || t === BL.sand)) best = [x + 0.5, h + 1, z + 0.5];
  }
  w.info.spawn = best || [INF_C + 0.5, w.heightAt(INF_C, INF_C) + 1, INF_C + 0.5];
  // 出生點附近的動物
  const animals = [];
  for (let i = 0; i < 30; i++) {
    const x = Math.floor(w.info.spawn[0] + (rng() - 0.5) * 120), z = Math.floor(w.info.spawn[2] + (rng() - 0.5) * 120);
    if (w.topBlockAt(x, z) === BL.grass && w.heightAt(x, z) >= SEA) animals.push([['pig', 'cow', 'sheep', 'chicken'][Math.floor(rng() * 4)], x + 0.5, w.heightAt(x, z) + 1.2, z + 0.5]);
  }
  w.info.animals = animals; w.info.dungeons = []; w.info.ruins = [];
  return w;
}
