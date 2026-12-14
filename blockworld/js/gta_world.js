'use strict';
// ===================== GTA 模式：城市地圖 =====================
DIM_SIZE.gta = [256, 64, 256];
DIM_ZH.gta = '城市';
const CITY_G = 16; // 地面高度（站的位置）
// 道路：ax 'x' = 沿著 x 方向（z 固定在 c），'z' = 沿著 z 方向（x 固定在 c）
const CITY_ROADS = [];
(() => {
  const VX = [64, 90, 116, 142, 168, 194], HZ = [20, 46, 72, 98, 124, 150];
  for (const x of VX) CITY_ROADS.push({ ax: 'z', c: x, a: 20, b: 150 });
  for (const z of HZ) CITY_ROADS.push({ ax: 'x', c: z, a: 64, b: 194 });
  for (const z of [46, 98, 150]) CITY_ROADS.push({ ax: 'x', c: z, a: 14, b: 64 });
  CITY_ROADS.push({ ax: 'z', c: 14, a: 46, b: 150 }, { ax: 'z', c: 38, a: 46, b: 150 });
  CITY_ROADS.push({ ax: 'z', c: 90, a: 150, b: 196 }, { ax: 'x', c: 196, a: 20, b: 150 });
  CITY_ROADS.push({ ax: 'x', c: 72, a: 194, b: 226 }, { ax: 'x', c: 124, a: 194, b: 226 }, { ax: 'z', c: 226, a: 20, b: 180 });
  CITY_ROADS.push({ ax: 'x', c: 20, a: 194, b: 226 });
})();
function roadAt(x, z) {
  for (const r of CITY_ROADS) {
    const along = r.ax === 'x' ? x : z, off = r.ax === 'x' ? z - r.c : x - r.c;
    if (along >= r.a - 6 && along <= r.b + 6 && Math.abs(off) <= 4.5) return r;
  }
  return null;
}
// 路口（兩條路交叉的點）
function cityIntersections() {
  const out = [];
  for (const a of CITY_ROADS) for (const b of CITY_ROADS) {
    if (a.ax !== 'x' || b.ax !== 'z') continue;
    if (b.c >= a.a && b.c <= a.b && a.c >= b.a && a.c <= b.b) out.push([b.c, a.c]);
  }
  return out;
}

function genGTA(w) {
  const rng = mulberry32(w.seed + 31);
  const SX = w.SX, SZ = w.SZ, G = CITY_G;
  const S = (x, y, z, id, m) => w.g(x, y, z, id, m);
  const info = w.info;
  info.shops = []; info.houses = []; info.parks = []; info.cars = []; info.lamps = 0;
  // 地面
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    S(x, 0, z, BL.bedrock);
    for (let y = 1; y < G - 3; y++) S(x, y, z, BL.stone);
    S(x, G - 3, z, BL.dirt); S(x, G - 2, z, BL.dirt);
    let top = BL.grass;
    if (x >= 232) top = BL.sand;
    S(x, G - 1, z, top);
    if (x >= 240) { // 海
      const depth = Math.min(8, Math.floor((x - 238) / 2));
      for (let y = G - 1 - depth; y < G; y++) S(x, y, z, y === G - 1 - depth ? BL.sand : B_WATER);
    }
  }
  // 人行道再鋪柏油（路口自然連起來）
  for (const pass of [0, 1]) for (const r of CITY_ROADS) for (let t = r.a - 6; t <= r.b + 6; t++) for (let o = -6; o <= 6; o++) {
    const x = r.ax === 'x' ? t : r.c + o, z = r.ax === 'x' ? r.c + o : t;
    if (!w.inB(x, G - 1, z)) continue;
    if (pass === 0 && Math.abs(o) >= 5) { if (w.gget(x, G - 1, z) !== BL.asphalt && w.gget(x, G - 1, z) !== BL.road_line) S(x, G - 1, z, BL.sidewalk); }
    if (pass === 1 && Math.abs(o) <= 4) S(x, G - 1, z, BL.asphalt);
  }
  // 中線（路口附近不畫）
  const inter = cityIntersections();
  info.inter = inter;
  for (const r of CITY_ROADS) for (let t = r.a; t <= r.b; t++) {
    if (t % 4 >= 2) continue;
    const x = r.ax === 'x' ? t : r.c, z = r.ax === 'x' ? r.c : t;
    if (inter.some(([ix, iz]) => Math.abs(ix - x) <= 7 && Math.abs(iz - z) <= 7)) continue;
    S(x, G - 1, z, BL.road_line);
  }
  // 路燈
  for (const r of CITY_ROADS) for (let t = r.a; t <= r.b; t += 14) for (const side of [-1, 1]) {
    const x = r.ax === 'x' ? t : r.c + side * 6, z = r.ax === 'x' ? r.c + side * 6 : t;
    if (w.gget(x, G - 1, z) !== BL.sidewalk) continue;
    for (let y = G; y < G + 4; y++) S(x, y, z, BL.concrete);
    S(x, G + 4, z, BL.lamp); info.lamps++;
  }
  const free = (x0, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const t = w.gget(x, G - 1, z); if (t !== BL.grass && t !== BL.sand) return false; } return true; };
  // ---- 建築 ----
  const MATS = [BL.concrete, BL.bricks, BL.white_concrete, BL.concrete, BL.bricks];
  function building(x0, z0, x1, z1, h, mat, door, opts) {
    opts = opts || {};
    for (let y = G; y < G + h; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || z === z0 || z === z1;
      const ly = y - G;
      if (!edge) { S(x, y, z, ly > 0 && ly % 5 === 0 && y < G + h - 1 ? BL.concrete : 0); continue; }
      const corner = (x === x0 || x === x1) && (z === z0 || z === z1);
      const along = x === x0 || x === x1 ? z : x;
      let id = mat;
      if (!corner && ly % 5 >= 1 && ly % 5 <= 3 && along % 3 !== 0 && y < G + h - 1 && !opts.noWin) id = BL.glass;
      S(x, y, z, id);
    }
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { S(x, G + h - 1, z, BL.roof); if (x === x0 || x === x1 || z === z0 || z === z1) S(x, G + h, z, mat); }
    // 門
    if (door) { const [dx, dz, dir] = door; for (let y = G; y < G + 3; y++) for (let k = 0; k < 2; k++) S(dx + (dir === 'x' ? k : 0), y, dz + (dir === 'z' ? k : 0), 0); }
    // 室內燈
    S(Math.floor((x0 + x1) / 2), G + 3, Math.floor((z0 + z1) / 2), BL.glowstone);
  }
  function tree(x, z) { oakTree(w, x, G, z, rng, rng() < 0.3); }
  // 城市街區
  const VX = [64, 90, 116, 142, 168, 194], HZ = [20, 46, 72, 98, 124, 150];
  const special = {
    '2,2': 'plaza', '1,1': 'gun', '3,1': 'clothes', '2,0': 'hospital', '4,3': 'police', '0,3': 'dealer', '3,3': 'estate', '4,0': 'park', '1,4': 'park',
  };
  for (let i = 0; i < VX.length - 1; i++) for (let j = 0; j < HZ.length - 1; j++) {
    const x0 = VX[i] + 7, x1 = VX[i + 1] - 7, z0 = HZ[j] + 7, z1 = HZ[j + 1] - 7;
    const kind = special[i + ',' + j];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const doorZ = z1, mx = Math.floor(cx);
    const shopPos = [cx + 0.5, G, z1 + 3.5];
    if (kind === 'plaza' || kind === 'park') {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) S(x, G - 1, z, kind === 'plaza' && (x + z) % 2 ? BL.white_concrete : (kind === 'plaza' ? BL.concrete : BL.grass));
      if (kind === 'park') { for (let k = 0; k < 4; k++) tree(x0 + 2 + Math.floor(rng() * (x1 - x0 - 4)), z0 + 2 + Math.floor(rng() * (z1 - z0 - 4))); for (let k = 0; k < 10; k++) S(x0 + Math.floor(rng() * (x1 - x0)), G, z0 + Math.floor(rng() * (z1 - z0)), rng() < 0.5 ? BL.poppy : BL.dandelion); info.parks.push([cx, cz]); }
      else { for (let y = G; y < G + 3; y++) S(mx, y, Math.floor(cz), BL.gold_block); S(mx, G + 3, Math.floor(cz), BL.lamp); info.shops.push({ type: 'mission', x: cx + 0.5, y: G, z: cz + 3.5 }); }
      continue;
    }
    if (kind === 'dealer') {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) S(x, G - 1, z, (x - x0) % 4 === 0 ? BL.road_white : BL.asphalt);
      building(x0, z0, x1, z0 + 4, 6, BL.white_concrete, [mx, z0 + 4, 'x']);
      info.shops.push({ type: 'cars', x: cx + 0.5, y: G, z: z0 + 6.5 });
      info.dealerSpot = [cx + 0.5, G, z1 - 2, 0];
      continue;
    }
    const mat = { gun: BL.bricks, clothes: BL.white_concrete, hospital: BL.white_concrete, police: BL.blue_concrete, estate: BL.white_concrete }[kind] || MATS[Math.floor(rng() * MATS.length)];
    const dist = Math.hypot(cx - 129, cz - 85);
    let h = kind ? (kind === 'hospital' ? 14 : kind === 'police' ? 10 : 7) : Math.floor(8 + Math.max(0, 1 - dist / 90) * 26 * (0.4 + rng() * 0.6));
    building(x0, z0, x1, z1, h, mat, [mx, doorZ, 'x']);
    if (kind === 'hospital') {
      for (let y = G + 6; y < G + 11; y++) S(mx, y, z1, BL.red_concrete);
      for (let x = mx - 2; x <= mx + 2; x++) S(x, G + 8, z1, BL.red_concrete);
      info.hospital = [cx + 0.5, G, z1 + 3.5];
    }
    if (kind === 'police') { info.policeStation = [cx + 0.5, G, z1 + 3.5]; for (let k = 0; k < 2; k++) info.cars.push(['police', x0 + 2 + k * 5, G, z1 + 4.5, Math.PI / 2]); }
    if (kind === 'gun' || kind === 'clothes' || kind === 'estate') info.shops.push({ type: kind, x: shopPos[0], y: G, z: shopPos[2] });
  }
  // ---- 郊區房子 ----
  const houseLots = [];
  for (const hz of [55, 83, 107, 135]) for (const hx of [22, 47]) houseLots.push([hx, hz]);
  let hid = 0;
  for (const [hx, hz] of houseLots) {
    if (!free(hx - 1, hz - 1, hx + 8, hz + 8)) continue;
    const wall = rng() < 0.5 ? BL.oak_planks : rng() < 0.5 ? BL.birch_planks : BL.bricks;
    const up = (hz === 55 || hz === 107), front = up ? hz : hz + 6; // 門朝路
    for (let y = G; y < G + 4; y++) for (let z = hz; z <= hz + 6; z++) for (let x = hx; x <= hx + 6; x++) {
      const edge = x === hx || x === hx + 6 || z === hz || z === hz + 6;
      S(x, y, z, edge ? ((y === G + 1 || y === G + 2) && (x === hx + 2 || x === hx + 4 || z === hz + 3) && !(x === hx || x === hx + 6) || ((y === G + 1) && z === hz + 3 && (x === hx || x === hx + 6)) ? BL.glass : wall) : 0);
    }
    for (let k = 0; k < 4; k++) for (let z = hz - 1 + k; z <= hz + 7 - k; z++) for (let x = hx - 1 + k; x <= hx + 7 - k; x++) if (k === 3 || x === hx - 1 + k || x === hx + 7 - k || z === hz - 1 + k || z === hz + 7 - k) S(x, G + 4 + k, z, BL.roof);
    for (let y = G; y < G + 2; y++) S(hx + 3, y, front, 0);
    S(hx + 3, G + 2, hz + 3, BL.glowstone);
    for (let x = hx; x <= hx + 6; x++) if (rng() < 0.7 && x !== hx + 3) S(x, G, up ? hz - 2 : hz + 8, BL.oak_leaves);
    info.houses.push({ id: hid++, x: hx + 3.5, y: G, z: up ? hz - 1.5 : hz + 8.5, price: 20000 + Math.floor(rng() * 7) * 5000, name: '郊區小屋 ' + hid });
    if (rng() < 0.5) tree(hx - 3, hz + 3);
  }
  // 頂級豪宅（海邊）
  {
    const hx = 232, hz = 150;
    building(hx, hz, hx + 10, hz + 12, 9, BL.white_concrete, [hx, hz + 5, 'z']);
    info.houses.push({ id: hid++, x: hx - 1.5, y: G, z: hz + 6.5, price: 120000, name: '海邊豪宅' });
  }
  // ---- 改裝廠（海邊） ----
  { const x0 = 204, z0 = 84; building(x0, z0, x0 + 14, z0 + 10, 6, BL.metal, null, { noWin: true }); for (let y = G; y < G + 4; y++) for (let x = x0 + 4; x <= x0 + 10; x++) S(x, y, z0 + 10, 0); for (let z = z0 + 1; z < z0 + 10; z++) for (let x = x0 + 1; x < x0 + 14; x++) S(x, G - 1, z, BL.concrete); info.shops.push({ type: 'chop', x: x0 + 7.5, y: G, z: z0 + 6 }); }
  // ---- 機場 ----
  const AZ0 = 200, AZ1 = 252, AX0 = 12, AX1 = 150;
  for (let z = AZ0; z <= AZ1; z++) for (let x = AX0; x <= AX1; x++) S(x, G - 1, z, BL.concrete);
  const RZ = 214;
  for (let x = AX0 + 4; x <= AX1 - 4; x++) for (let o = -5; o <= 5; o++) {
    let id = BL.asphalt;
    if (Math.abs(o) === 5) id = BL.road_white;
    if (o === 0 && x % 8 < 4) id = BL.road_white;
    if ((x < AX0 + 10 || x > AX1 - 10) && Math.abs(o) % 2 === 0 && Math.abs(o) < 5) id = BL.road_white;
    S(x, G - 1, RZ + o, id);
  }
  building(26, 228, 52, 248, 9, BL.metal, null, { noWin: true });
  for (let y = G; y < G + 7; y++) for (let x = 28; x <= 50; x++) S(x, y, 228, 0);
  building(70, 230, 102, 248, 8, BL.white_concrete, [86, 230, 'x']);
  for (let y = G; y < G + 24; y++) for (let z = 204; z <= 206; z++) for (let x = 112; x <= 114; x++) S(x, y, z, (x === 113 && z === 205) ? 0 : BL.white_concrete);
  for (let z = 202; z <= 208; z++) for (let x = 110; x <= 116; x++) { S(x, G + 24, z, BL.glass); S(x, G + 27, z, BL.roof); for (let y = G + 25; y < G + 27; y++) S(x, y, z, (x === 110 || x === 116 || z === 202 || z === 208) ? BL.glass : 0); }
  for (let z = 230; z <= 238; z++) for (let x = 120; x <= 128; x++) S(x, G - 1, z, (x === 120 || x === 128 || z === 230 || z === 238) ? BL.road_white : BL.helipad);
  info.airport = { plane: [AX0 + 14, G, RZ, -Math.PI / 2], heli: [124.5, G, 234.5, 0], hangar: [39, G, 238, Math.PI / 2] };
  info.shops.push({ type: 'airport', x: 86.5, y: G, z: 227.5 });
  // ---- 停在路邊的車 ----
  for (let k = 0; k < 26; k++) {
    const r = CITY_ROADS[Math.floor(rng() * CITY_ROADS.length)];
    const t = r.a + 8 + Math.floor(rng() * (r.b - r.a - 16)), side = rng() < 0.5 ? -1 : 1;
    const x = r.ax === 'x' ? t : r.c + side * 3.3, z = r.ax === 'x' ? r.c + side * 3.3 : t;
    if (inter.some(([ix, iz]) => Math.abs(ix - x) < 9 && Math.abs(iz - z) < 9)) continue;
    const yaw = r.ax === 'x' ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : (side > 0 ? Math.PI : 0);
    const types = ['sedan', 'sedan', 'sedan', 'sports', 'truck', 'moto'];
    info.cars.push([types[Math.floor(rng() * types.length)], x + 0.5, G, z + 0.5, yaw]);
  }
  // 海灘的樹
  for (let k = 0; k < 14; k++) { const x = 233 + Math.floor(rng() * 5), z = 10 + Math.floor(rng() * 230); if (w.gget(x, G - 1, z) === BL.sand && !roadAt(x, z)) oakTree(w, x, G, z, rng, false); }
  // 郊外的樹
  for (let k = 0; k < 120; k++) { const x = 4 + Math.floor(rng() * 248), z = 4 + Math.floor(rng() * 248); if (w.gget(x, G - 1, z) === BL.grass && w.gget(x, G, z) === 0 && free(x - 2, z - 2, x + 2, z + 2)) { if (rng() < 0.5) tree(x, z); else S(x, G, z, BL.tall_grass); } }
  info.spawn = info.hospital ? info.hospital.slice() : [129, G, 85];
  info.animals = [];
}
