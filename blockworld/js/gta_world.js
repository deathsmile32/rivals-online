'use strict';
// ===================== GTA 模式：城市地圖 =====================
DIM_SIZE.gta = [384, 64, 384];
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
  // 第四版：東邊新市區、郊區、往國際機場的公路
  for (const x of [252, 278, 304, 330]) CITY_ROADS.push({ ax: 'z', c: x, a: 20, b: 150 });
  for (const z of [20, 46, 72, 98, 124, 150]) CITY_ROADS.push({ ax: 'x', c: z, a: 226, b: 330 });
  CITY_ROADS.push({ ax: 'z', c: 226, a: 180, b: 280 }, { ax: 'x', c: 176, a: 226, b: 340 }, { ax: 'x', c: 280, a: 160, b: 340 }, { ax: 'z', c: 170, a: 196, b: 280 }, { ax: 'x', c: 196, a: 150, b: 170 });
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
    if (x >= 352) top = BL.sand;
    S(x, G - 1, z, top);
    if (x >= 360) { // 海
      const depth = Math.min(8, Math.floor((x - 358) / 2));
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
  const VX = [64, 90, 116, 142, 168, 194, 226, 252, 278, 304, 330], HZ = [20, 46, 72, 98, 124, 150];
  const special = {
    '7,2': 'school', '8,1': 'mall', '9,3': 'park', '7,4': 'stadium', '6,0': 'park', '5,0': 'skip', '5,1': 'skip', '5,2': 'skip', '5,3': 'skip', '5,4': 'skip',
    '2,2': 'plaza', '1,1': 'gun', '3,1': 'clothes', '2,0': 'hospital', '4,3': 'police', '0,3': 'dealer', '3,3': 'estate', '4,0': 'park', '1,4': 'park',
  };
  for (let i = 0; i < VX.length - 1; i++) for (let j = 0; j < HZ.length - 1; j++) {
    const x0 = VX[i] + 7, x1 = VX[i + 1] - 7, z0 = HZ[j] + 7, z1 = HZ[j + 1] - 7;
    const kind = special[i + ',' + j];
    if (kind === 'skip') continue;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (kind === 'stadium') {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const e = x === x0 || x === x1 || z === z0 || z === z1; S(x, G - 1, z, e ? BL.road_white : (Math.floor((x - x0) / 2) % 2 ? BL.grass : BL.grass)); if (e) for (let y = G; y < G + 4; y++) S(x, y, z, (y - G) % 2 ? BL.white_concrete : BL.red_concrete); }
      for (let y = G; y < G + 3; y++) for (let x = Math.floor(cx) - 1; x <= Math.floor(cx) + 1; x++) S(x, y, z1, 0);
      for (const zz of [z0 + 2, z1 - 2]) for (let x = Math.floor(cx) - 2; x <= Math.floor(cx) + 2; x++) for (let y = G; y < G + 3; y++) S(x, y, zz, (x === Math.floor(cx) - 2 || x === Math.floor(cx) + 2 || y === G + 2) ? BL.white_concrete : 0);
      info.parks.push([cx, cz]);
      continue;
    }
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
    const mat = { school: BL.red_concrete, mall: BL.blue_concrete, gun: BL.bricks, clothes: BL.white_concrete, hospital: BL.white_concrete, police: BL.blue_concrete, estate: BL.white_concrete }[kind] || MATS[Math.floor(rng() * MATS.length)];
    const dist = Math.min(Math.hypot(cx - 129, cz - 85), Math.hypot(cx - 290, cz - 85) * 1.3);
    let h = kind ? (kind === 'hospital' ? 14 : kind === 'police' ? 10 : kind === 'school' ? 11 : kind === 'mall' ? 9 : 7) : Math.floor(8 + Math.max(0, 1 - dist / 90) * 26 * (0.4 + rng() * 0.6));
    building(x0, z0, x1, z1, h, mat, [mx, doorZ, 'x']);
    if (kind === 'hospital') {
      for (let y = G + 6; y < G + 11; y++) S(mx, y, z1, BL.red_concrete);
      for (let x = mx - 2; x <= mx + 2; x++) S(x, G + 8, z1, BL.red_concrete);
      info.hospital = [cx + 0.5, G, z1 + 3.5];
    }
    if (kind === 'police') { info.policeStation = [cx + 0.5, G, z1 + 3.5]; for (let k = 0; k < 2; k++) info.cars.push(['police', x0 + 2 + k * 5, G, z1 + 4.5, Math.PI / 2]); }
    if (kind === 'gun' || kind === 'clothes' || kind === 'estate' || kind === 'school' || kind === 'mall') info.shops.push({ type: kind, x: shopPos[0], y: G, z: shopPos[2] });
    if (kind === 'school') { for (let x = mx - 3; x <= mx + 3; x++) S(x, G + 8, z1, BL.white_concrete); S(mx, G + 9, z1, BL.gold_block); }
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
    const hx = 352, hz = 200;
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
  // ---- 東南郊區（第四版） ----
  for (const hx of [236, 262, 288, 314]) for (const up of [true, false]) {
    const hz = up ? 160 : 184;
    if (!free(hx - 1, hz - 1, hx + 8, hz + 8)) continue;
    const wall = rng() < 0.5 ? BL.birch_planks : BL.bricks;
    for (let y = G; y < G + 4; y++) for (let z = hz; z <= hz + 6; z++) for (let x = hx; x <= hx + 6; x++) { const edge = x === hx || x === hx + 6 || z === hz || z === hz + 6; S(x, y, z, edge ? ((y === G + 1 || y === G + 2) && (x === hx + 2 || x === hx + 4) ? BL.glass : wall) : 0); }
    for (let k = 0; k < 4; k++) for (let z = hz - 1 + k; z <= hz + 7 - k; z++) for (let x = hx - 1 + k; x <= hx + 7 - k; x++) if (k === 3 || x === hx - 1 + k || x === hx + 7 - k || z === hz - 1 + k || z === hz + 7 - k) S(x, G + 4 + k, z, BL.roof);
    const front = up ? hz + 6 : hz;
    for (let y = G; y < G + 2; y++) S(hx + 3, y, front, 0);
    S(hx + 3, G + 2, hz + 3, BL.glowstone);
    info.houses.push({ id: hid++, x: hx + 3.5, y: G, z: up ? hz + 8.5 : hz - 1.5, price: 30000 + Math.floor(rng() * 5) * 5000, name: '新市區住宅 ' + (hid - 9) });
  }
  // ---- 國際機場（第四版，波音 747） ----
  {
    const X0 = 20, X1 = 350, Z0 = 288, Z1 = 380, RZ2 = 340;
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) S(x, G - 1, z, BL.concrete);
    for (let x = X0 + 6; x <= X1 - 6; x++) for (let o = -10; o <= 10; o++) {
      let id = BL.asphalt;
      if (Math.abs(o) === 10) id = BL.road_white;
      if (o === 0 && x % 10 < 5) id = BL.road_white;
      if ((x < X0 + 18 || x > X1 - 18) && Math.abs(o) % 3 === 0 && Math.abs(o) < 9) id = BL.road_white;
      S(x, G - 1, RZ2 + o, id);
    }
    // 滑行道
    for (let x = 60; x <= 330; x++) for (let o = -3; o <= 3; o++) S(x, G - 1, 316 + o, o === 0 ? BL.road_line : BL.asphalt);
    // 航廈
    building(140, 290, 236, 304, 10, BL.glass, null);
    for (let y = G; y < G + 4; y++) for (let x = 182; x <= 192; x++) S(x, y, 290, 0);
    for (let x = 140; x <= 236; x++) S(x, G + 10, 297, BL.white_concrete);
    // 空橋
    for (const bx of [170, 210]) for (let z = 305; z <= 310; z++) for (let x = bx - 1; x <= bx + 1; x++) for (let y = G + 3; y <= G + 5; y++) S(x, y, z, (x === bx && y === G + 4) ? 0 : BL.white_concrete);
    // 大機庫
    building(40, 290, 110, 312, 14, BL.metal, null, { noWin: true });
    for (let y = G; y < G + 12; y++) for (let x = 44; x <= 106; x++) S(x, y, 312, 0);
    // 塔台
    for (let y = G; y < G + 30; y++) for (let z = 292; z <= 294; z++) for (let x = 260; x <= 262; x++) S(x, y, z, (x === 261 && z === 293) ? 0 : BL.white_concrete);
    for (let z = 289; z <= 297; z++) for (let x = 257; x <= 265; x++) { S(x, G + 30, z, BL.glass); S(x, G + 33, z, BL.roof); for (let y = G + 31; y < G + 33; y++) S(x, y, z, (x === 257 || x === 265 || z === 289 || z === 297) ? BL.glass : 0); }
    info.airport.jumbo = [210.5, G, 322, Math.PI / 2];
    info.shops.push({ type: 'airport', x: 187.5, y: G, z: 287.5 });
  }
  // ---- 停在路邊的車 ----
  for (let k = 0; k < 40; k++) {
    const r = CITY_ROADS[Math.floor(rng() * CITY_ROADS.length)];
    const t = r.a + 8 + Math.floor(rng() * (r.b - r.a - 16)), side = rng() < 0.5 ? -1 : 1;
    const x = r.ax === 'x' ? t : r.c + side * 3.3, z = r.ax === 'x' ? r.c + side * 3.3 : t;
    if (inter.some(([ix, iz]) => Math.abs(ix - x) < 9 && Math.abs(iz - z) < 9)) continue;
    const yaw = r.ax === 'x' ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : (side > 0 ? Math.PI : 0);
    const types = ['sedan', 'sedan', 'sedan', 'sports', 'truck', 'moto'];
    info.cars.push([types[Math.floor(rng() * types.length)], x + 0.5, G, z + 0.5, yaw]);
  }
  // 海灘的樹
  for (let k = 0; k < 20; k++) { const x = 353 + Math.floor(rng() * 5), z = 10 + Math.floor(rng() * 270); if (w.gget(x, G - 1, z) === BL.sand && !roadAt(x, z)) oakTree(w, x, G, z, rng, false); }
  // 郊外的樹
  for (let k = 0; k < 220; k++) { const x = 4 + Math.floor(rng() * 376), z = 4 + Math.floor(rng() * 376); if (w.gget(x, G - 1, z) === BL.grass && w.gget(x, G, z) === 0 && free(x - 2, z - 2, x + 2, z + 2)) { if (rng() < 0.5) tree(x, z); else S(x, G, z, BL.tall_grass); } }
  info.spawn = info.hospital ? info.hospital.slice() : [129, G, 85];
  info.animals = [];
}
