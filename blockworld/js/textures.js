'use strict';
// ===================== 程式產生的像素貼圖（方塊材質集） =====================
const TILE = 16, ATLAS_N = 16;
const TILES = {};
const atlasCanvas = document.createElement('canvas');
atlasCanvas.width = atlasCanvas.height = TILE * ATLAS_N;
const actx = atlasCanvas.getContext('2d');
let tileCount = 0;
const tileCanvases = {};
const tileAvg = {};

const clamp255 = v => Math.max(0, Math.min(255, Math.round(v)));
const mulC = (c, k) => [clamp255(c[0] * k), clamp255(c[1] * k), clamp255(c[2] * k)];
const mixC = (a, b, t) => [clamp255(a[0] + (b[0] - a[0]) * t), clamp255(a[1] + (b[1] - a[1]) * t), clamp255(a[2] + (b[2] - a[2]) * t)];
const each = fn => { for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) fn(x, y); };

function addTile(name, fn) {
  const i = tileCount++;
  TILES[name] = i;
  const cv = document.createElement('canvas'); cv.width = cv.height = TILE;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(TILE, TILE);
  const rng = mulberry32(9000 + i * 131);
  const put = (x, y, c, a = 1) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= TILE || y >= TILE) return;
    const o = (y * TILE + x) * 4;
    img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = Math.round(a * 255);
  };
  const get = (x, y) => { const o = (y * TILE + x) * 4; return [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]]; };
  fn(put, rng, get);
  ctx.putImageData(img, 0, 0);
  tileCanvases[name] = cv;
  let r = 0, g = 0, b = 0, n = 0;
  for (let k = 0; k < 256; k++) if (img.data[k * 4 + 3] > 100) { r += img.data[k * 4]; g += img.data[k * 4 + 1]; b += img.data[k * 4 + 2]; n++; }
  tileAvg[name] = n ? [r / n, g / n, b / n] : [128, 128, 128];
  actx.drawImage(cv, (i % ATLAS_N) * TILE, Math.floor(i / ATLAS_N) * TILE);
}
// 基本雜訊材質
function noiseTile(base, var1, spots) {
  return (put, r) => each((x, y) => {
    let c = mulC(base, 1 - var1 / 2 + r() * var1);
    if (spots) for (const [p, col] of spots) if (r() < p) c = mulC(col, 0.92 + r() * 0.16);
    put(x, y, c);
  });
}
const GRASS = [104, 170, 64], GRASS_D = [78, 134, 44];
addTile('grass_top', (put, r) => each((x, y) => {
  let c = mulC(GRASS, 0.82 + r() * 0.3);
  if (r() < 0.12) c = GRASS_D;
  if (r() < 0.05) c = [134, 196, 84];
  put(x, y, c);
}));
function dirtPx(put, r, x, y) {
  let c = mulC([134, 96, 67], 0.8 + r() * 0.32);
  const q = r();
  if (q < 0.1) c = [96, 68, 46]; else if (q < 0.15) c = [162, 122, 88];
  put(x, y, c);
}
function grassSide(top, edgeCol) {
  return (put, r) => {
    const edge = [];
    for (let x = 0; x < TILE; x++) edge.push(2 + Math.floor(r() * 3));
    each((x, y) => {
      if (y < edge[x]) put(x, y, mulC(top, 0.82 + r() * 0.3));
      else if (y === edge[x] && r() < 0.5) put(x, y, edgeCol);
      else dirtPx(put, r, x, y);
    });
  };
}
addTile('grass_side', grassSide(GRASS, GRASS_D));
addTile('snow_side', grassSide([244, 250, 255], [214, 226, 236]));
addTile('dirt', (put, r) => each((x, y) => dirtPx(put, r, x, y)));
function stoneTile(base) {
  return (put, r) => {
    const blot = [];
    for (let i = 0; i < 7; i++) blot.push([r() * 16, r() * 16, 1 + r() * 1.8]);
    each((x, y) => {
      let c = mulC(base, 0.86 + r() * 0.22);
      for (const [bx, by, br] of blot) if (Math.hypot(x - bx, (y - by) * 1.6) < br) c = mulC(base, 0.78 + r() * 0.12);
      put(x, y, c);
    });
  };
}
addTile('stone', stoneTile([128, 128, 128]));
function cobbleTile(base, moss) {
  return (put, r) => {
    const pts = [];
    for (let i = 0; i < 9; i++) pts.push([r() * 16, r() * 16, 0.85 + r() * 0.3]);
    each((x, y) => {
      let best = 1e9, second = 1e9, bi = 0;
      for (let i = 0; i < pts.length; i++) {
        for (const ox of [-16, 0, 16]) for (const oy of [-16, 0, 16]) {
          const d = Math.hypot(x - pts[i][0] - ox, y - pts[i][1] - oy);
          if (d < best) { second = best; best = d; bi = i; } else if (d < second) second = d;
        }
      }
      let c = second - best < 1.2 ? mulC(base, 0.55) : mulC(base, pts[bi][2] * (0.9 + r() * 0.15) * (1.08 - best * 0.03));
      if (moss && r() < (y > 8 ? 0.35 : 0.18)) c = mulC([90, 128, 64], 0.85 + r() * 0.3);
      put(x, y, c);
    });
  };
}
addTile('cobble', cobbleTile([130, 130, 130]));
addTile('mossy_cobble', cobbleTile([130, 130, 130], true));
addTile('bedrock', (put, r) => each((x, y) => { const q = r(); put(x, y, q < 0.3 ? [40, 40, 40] : q < 0.6 ? [84, 84, 84] : q < 0.85 ? [120, 120, 120] : [20, 20, 20]); }));
addTile('sand', noiseTile([222, 210, 160], 0.12, [[0.08, [196, 182, 130]]]));
addTile('sandstone_side', (put, r) => each((x, y) => { let c = mulC([218, 204, 150], 0.92 + r() * 0.1); if (y < 3) c = mulC([230, 218, 166], 0.95 + r() * 0.08); if (y === 3 || y === 9) c = [190, 176, 122]; if (y > 12) c = mulC([200, 186, 132], 0.95 + r() * 0.1); put(x, y, c); }));
addTile('sandstone_top', noiseTile([226, 214, 160], 0.08));
addTile('gravel', (put, r) => each((x, y) => { const q = r(); put(x, y, q < 0.3 ? mulC([150, 140, 136], 0.9 + r() * 0.2) : q < 0.6 ? mulC([120, 112, 110], 0.9 + r() * 0.2) : q < 0.85 ? mulC([96, 90, 88], 0.9 + r() * 0.2) : [170, 160, 150]); }));
function logSide(bark, dark, birch) {
  return (put, r) => each((x, y) => {
    let c;
    if (birch) {
      c = mulC([226, 226, 218], 0.92 + r() * 0.1);
      if (r() < 0.07 || ((x * 7 + y * 3) % 23 === 0)) c = [56, 52, 48];
      if (y % 5 === 2 && (x + y) % 7 < 3) c = [70, 66, 60];
    } else {
      c = mulC(bark, 0.85 + r() * 0.25);
      if (x % 4 === 1 && r() < 0.7) c = mulC(dark, 0.9 + r() * 0.2);
    }
    put(x, y, c);
  });
}
function logTop(ring, bark) {
  return (put, r) => each((x, y) => {
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    let c = d > 6.6 ? mulC(bark, 0.85 + r() * 0.2) : (Math.floor(d) % 2 ? mulC(ring, 0.86) : mulC(ring, 1.0 + r() * 0.06));
    put(x, y, c);
  });
}
addTile('oak_log', logSide([106, 82, 50], [74, 56, 32]));
addTile('oak_log_top', logTop([176, 140, 86], [106, 82, 50]));
addTile('birch_log', logSide(null, null, true));
addTile('birch_log_top', logTop([210, 196, 140], [226, 226, 218]));
function plankTile(base) {
  return (put, r) => {
    const tone = [0.95 + r() * 0.1, 0.92 + r() * 0.1, 0.97 + r() * 0.1, 0.9 + r() * 0.1];
    each((x, y) => {
      const row = Math.floor(y / 4);
      let c = mulC(base, tone[row] * (0.94 + r() * 0.08));
      if (y % 4 === 3) c = mulC(base, 0.62);
      else if (r() < 0.08) c = mulC(c, 0.85);
      const seam = row % 2 ? 11 : 4;
      if (x === seam && y % 4 !== 3) c = mulC(base, 0.7);
      put(x, y, c);
    });
  };
}
addTile('oak_planks', plankTile([180, 142, 88]));
addTile('birch_planks', plankTile([214, 196, 136]));
function leafTile(base) {
  return (put, r) => each((x, y) => {
    if (r() < 0.16) put(x, y, [0, 0, 0], 0);
    else put(x, y, mulC(base, 0.7 + r() * 0.45));
  });
}
addTile('oak_leaves', leafTile([70, 130, 40]));
addTile('birch_leaves', leafTile([104, 150, 70]));
addTile('glass', (put) => each((x, y) => {
  const border = x === 0 || y === 0 || x === 15 || y === 15;
  if (border) put(x, y, [226, 244, 252], 0.95);
  else if ((x - y === 3 || x - y === 4 || x - y === -6) && x > 2 && x < 13) put(x, y, [255, 255, 255], 0.7);
  else put(x, y, [190, 228, 248], 0.08);
}));
function oreTile(col, hi) {
  return (put, r, get) => {
    stoneTile([128, 128, 128])(put, r);
    const n = 5 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const cx = 2 + r() * 11, cy = 2 + r() * 11;
      for (let k = 0; k < 4; k++) { const x = Math.floor(cx + (k % 2)), y = Math.floor(cy + (k >> 1)); if (r() < 0.85) put(x, y, k === 0 && hi ? hi : mulC(col, 0.85 + r() * 0.3)); }
    }
  };
}
addTile('coal_ore', oreTile([40, 40, 40]));
addTile('iron_ore', oreTile([216, 176, 146], [236, 204, 176]));
addTile('gold_ore', oreTile([250, 214, 60], [255, 245, 160]));
addTile('redstone_ore', oreTile([200, 20, 20], [255, 70, 70]));
addTile('diamond_ore', oreTile([90, 226, 220], [200, 255, 250]));
addTile('water', (put, r) => each((x, y) => put(x, y, mulC([52, 98, 214], 0.88 + 0.14 * Math.sin((x + y * 2) * 0.8) + r() * 0.06), 0.72)));
addTile('lava', (put, r) => each((x, y) => { const v = Math.sin(x * 0.9 + y * 0.4) + Math.sin(y * 1.3 - x * 0.3); put(x, y, v > 0.9 ? [255, 230, 120] : v > -0.3 ? mulC([240, 120, 20], 0.95 + r() * 0.1) : [200, 70, 10]); }));
addTile('obsidian', (put, r) => each((x, y) => {
  let c = mulC([28, 18, 44], 0.7 + r() * 0.7);
  if (r() < 0.07) c = [84, 54, 128];
  if (r() < 0.03) c = [120, 90, 170];
  put(x, y, c);
}));
addTile('crafting_top', (put, r) => each((x, y) => {
  let c = mulC([168, 120, 70], 0.9 + r() * 0.12);
  if (x === 0 || y === 0 || x === 15 || y === 15) c = [100, 70, 40];
  if ((x === 5 || x === 10 || y === 5 || y === 10) && x > 0 && x < 15 && y > 0 && y < 15) c = [110, 78, 44];
  put(x, y, c);
}));
addTile('crafting_side', (put, r) => { plankTile([180, 142, 88])(put, r); for (let x = 2; x < 14; x++) { put(x, 1, [90, 62, 34]); put(x, 2, [120, 84, 46]); } for (let y = 4; y < 12; y++) { put(3, y, [130, 130, 130]); put(4, y, [90, 62, 34]); put(11, y, [200, 200, 200]); put(12, y, [90, 62, 34]); } put(3, 4, [170, 170, 170]); put(11, 4, [230, 230, 230]); put(11, 5, [230, 230, 230]); });
addTile('furnace_side', (put, r) => each((x, y) => { let c = mulC([120, 120, 120], 0.9 + r() * 0.18); if (y === 0 || y === 15) c = [90, 90, 90]; put(x, y, c); }));
addTile('furnace_top', (put, r) => each((x, y) => { let c = mulC([136, 136, 136], 0.9 + r() * 0.14); if (x === 0 || y === 0 || x === 15 || y === 15) c = [96, 96, 96]; put(x, y, c); }));
function furnaceFront(on) {
  return (put, r) => each((x, y) => {
    let c = mulC([120, 120, 120], 0.9 + r() * 0.18);
    if (y === 0 || y === 15) c = [90, 90, 90];
    if (x >= 4 && x <= 11 && y >= 3 && y <= 5) c = [60, 60, 60];
    if (x >= 3 && x <= 12 && y >= 8 && y <= 13) c = on ? (y > 10 ? [255, 170, 40] : [230, 110, 20]) : [26, 26, 26];
    if (on && x >= 4 && x <= 11 && y >= 9 && y <= 12 && r() < 0.4) c = [255, 230, 120];
    put(x, y, c);
  });
}
addTile('furnace_front', furnaceFront(false));
addTile('furnace_front_on', furnaceFront(true));
function chestTile(face) {
  return (put, r) => each((x, y) => {
    let c = mulC([164, 112, 50], 0.9 + r() * 0.14);
    if (x === 0 || x === 15 || y === 0 || y === 15) c = [92, 60, 26];
    if (face !== 'top' && y === 5) c = [92, 60, 26];
    if (face === 'front' && x >= 7 && x <= 8 && y >= 4 && y <= 7) c = y === 4 ? [230, 230, 230] : [190, 190, 190];
    put(x, y, c);
  });
}
addTile('chest_front', chestTile('front'));
addTile('chest_side', chestTile('side'));
addTile('chest_top', chestTile('top'));
addTile('torch', (put) => {
  for (let y = 6; y < 16; y++) { put(7, y, [128, 92, 52]); put(8, y, [96, 66, 34]); }
  put(7, 5, [255, 220, 90]); put(8, 5, [255, 190, 60]); put(7, 4, [255, 250, 200]); put(8, 4, [255, 230, 120]);
});
addTile('tnt_side', (put, r) => {
  const T = ['XXX.X..X.XXX', '.X..XX.X..X.', '.X..X.XX..X.', '.X..X..X..X.'];
  each((x, y) => {
    let c = mulC([206, 48, 40], 0.88 + r() * 0.14);
    if (x % 4 === 3) c = mulC(c, 0.82);
    if (y >= 5 && y <= 10) {
      c = [236, 232, 224];
      const ty = y - 6, tx = x - 2;
      if (ty >= 0 && ty < 4 && tx >= 0 && tx < 12 && T[ty][tx] === 'X') c = [30, 30, 30];
    }
    put(x, y, c);
  });
});
addTile('tnt_top', (put, r) => each((x, y) => {
  let c = mulC([206, 48, 40], 0.88 + r() * 0.14);
  const d = Math.hypot(x - 7.5, y - 7.5);
  if (d < 3.2) c = [228, 224, 214];
  if (d < 1.2) c = [60, 60, 60];
  put(x, y, c);
}));
addTile('cactus_side', (put, r) => each((x, y) => { let c = mulC([70, 140, 50], 0.85 + r() * 0.2); if (x === 1 || x === 14) c = [40, 100, 30]; if ((x === 0 || x === 15) && y % 4 === 1) c = [230, 230, 200]; if (x === 0 || x === 15) { if (y % 4 !== 1) put(x, y, [0, 0, 0], 0); else put(x, y, c); return; } put(x, y, c); }));
addTile('cactus_top', (put, r) => each((x, y) => { let c = mulC([90, 160, 60], 0.88 + r() * 0.16); if (x === 0 || y === 0 || x === 15 || y === 15) c = [40, 100, 30]; put(x, y, c); }));
addTile('snow', noiseTile([244, 250, 255], 0.05, [[0.06, [220, 232, 242]]]));
addTile('ice', (put, r) => each((x, y) => put(x, y, mulC([150, 190, 250], 0.92 + r() * 0.1), 0.85)));
function brickStone(base, moss) {
  return (put, r) => each((x, y) => {
    const row = Math.floor(y / 8), off = row % 2 ? 8 : 0;
    const mortar = y % 8 === 7 || (x + off) % 16 === 15;
    let c = mortar ? mulC(base, 0.62) : mulC(base, 0.92 + r() * 0.14);
    if (!mortar && (y % 8 === 0 || (x + off) % 16 === 0)) c = mulC(base, 1.1);
    if (moss && r() < 0.25) c = mulC([90, 128, 64], 0.85 + r() * 0.3);
    put(x, y, c);
  });
}
addTile('stone_bricks', brickStone([124, 124, 124]));
addTile('mossy_stone_bricks', brickStone([124, 124, 124], true));
addTile('end_frame_side', (put, r) => each((x, y) => { let c = y < 4 ? mulC([60, 100, 90], 0.9 + r() * 0.2) : mulC([220, 222, 170], 0.9 + r() * 0.12); if (y === 4) c = [40, 70, 60]; put(x, y, c); }));
function frameTop(eye) {
  return (put, r) => each((x, y) => {
    let c = mulC([60, 100, 90], 0.85 + r() * 0.25);
    const d = Math.hypot(x - 7.5, y - 7.5);
    if (d < 4.2) c = eye ? (d < 1.5 ? [10, 30, 20] : d < 3 ? [60, 200, 140] : [30, 120, 90]) : [26, 40, 36];
    put(x, y, c);
  });
}
addTile('end_frame_top', frameTop(false));
addTile('end_frame_eye', frameTop(true));
addTile('end_portal', (put, r) => each((x, y) => { const q = r(); put(x, y, q < 0.05 ? [180, 255, 230] : q < 0.1 ? [80, 160, 150] : [8, 14, 20]); }));
addTile('portal', (put, r) => each((x, y) => { const v = Math.sin(x * 0.7 + y * 0.3) + Math.sin(y * 0.9 - x * 0.5); put(x, y, v > 0.8 ? [210, 120, 255] : v > -0.4 ? [140, 50, 220] : [90, 20, 170], 0.78); }));
addTile('netherrack', (put, r) => each((x, y) => { let c = mulC([112, 46, 44], 0.75 + r() * 0.45); if (r() < 0.08) c = [70, 24, 24]; put(x, y, c); }));
addTile('nether_bricks', brickStone([54, 26, 30]));
addTile('soul_sand', (put, r) => each((x, y) => { let c = mulC([84, 64, 50], 0.8 + r() * 0.35); const fx = x % 8, fy = y % 8; if ((fy === 3 && (fx === 2 || fx === 5)) || (fy === 5 && fx >= 3 && fx <= 4)) c = [44, 32, 24]; put(x, y, c); }));
addTile('glowstone', (put, r) => each((x, y) => { const q = r(); put(x, y, q < 0.3 ? [255, 236, 160] : q < 0.6 ? [230, 180, 90] : q < 0.85 ? [180, 130, 60] : [140, 96, 40]); }));
addTile('quartz_ore', (put, r) => { (put2 => each((x, y) => { let c = mulC([112, 46, 44], 0.75 + r() * 0.45); put2(x, y, c); }))(put); for (let i = 0; i < 6; i++) { const cx = 2 + r() * 11, cy = 2 + r() * 11; put(cx, cy, [240, 232, 226]); put(cx + 1, cy, [214, 200, 196]); put(cx, cy + 1, [214, 200, 196]); } });
addTile('end_stone', noiseTile([224, 226, 170], 0.14, [[0.12, [196, 198, 140]], [0.04, [170, 170, 120]]]));
addTile('wool', (put, r) => each((x, y) => {
  let v = 232 * (0.9 + r() * 0.1);
  if ((x + y * 2) % 4 === 0) v *= 0.9;
  put(x, y, [clamp255(v), clamp255(v), clamp255(v)]);
}));
function metalTile(base, gem) {
  return (put, r) => each((x, y) => {
    let c = mulC(base, 0.95 + r() * 0.06);
    if (x === 0 || y === 0) c = mulC(base, 1.18);
    if (x === 15 || y === 15) c = mulC(base, 0.7);
    if ((x === 1 || x === 14) && y > 0 && y < 15 || (y === 1 || y === 14) && x > 0 && x < 15) c = mulC(base, 0.86);
    if (gem && x > 2 && x < 13 && y > 2 && y < 13 && ((x + y) % 5 === 0 || (x - y + 20) % 5 === 0)) c = mulC(base, 1.22);
    put(x, y, c);
  });
}
addTile('iron_block', metalTile([220, 220, 220], false));
addTile('gold_block', metalTile([246, 208, 60], false));
addTile('blackstone', noiseTile([44, 38, 46], 0.3, [[0.08, [70, 62, 74]]]));
addTile('blackstone_bricks', brickStone([52, 46, 58]));
addTile('gilded_blackstone', noiseTile([44, 38, 46], 0.3, [[0.16, [240, 190, 50]]]));
addTile('diamond_block', metalTile([96, 222, 214], true));
addTile('steel_block', metalTile([110, 118, 130], false));
addTile('smithing_top', (put, r) => each((x, y) => { let c = mulC([60, 60, 72], 0.85 + r() * 0.2); if (x === 0 || y === 0 || x === 15 || y === 15) c = [36, 36, 44]; if (y >= 6 && y <= 9) c = mulC([90, 90, 104], 0.95); put(x, y, c); }));
addTile('smithing_side', (put, r) => each((x, y) => { let c = y < 5 ? mulC([60, 60, 72], 0.85 + r() * 0.2) : mulC([140, 100, 60], 0.9 + r() * 0.15); if (y === 5) c = [30, 30, 36]; if (y > 12) c = mulC([100, 70, 40], 0.9 + r() * 0.15); put(x, y, c); }));
addTile('bed_top_head', (put, r) => each((x, y) => { let c = y < 7 ? mulC([240, 240, 240], 0.94 + r() * 0.06) : mulC([190, 40, 40], 0.9 + r() * 0.12); if (x === 0 || x === 15) c = [150, 110, 60]; put(x, y, c); }));
addTile('bed_top_foot', (put, r) => each((x, y) => { let c = mulC([190, 40, 40], 0.9 + r() * 0.12); if (x === 0 || x === 15) c = [150, 110, 60]; put(x, y, c); }));
addTile('bed_side', (put, r) => each((x, y) => { let c = y < 7 ? mulC([190, 40, 40], 0.9 + r() * 0.1) : y < 10 ? mulC([180, 140, 86], 0.9 + r() * 0.12) : [0, 0, 0]; if (y >= 10 && (x < 3 || x > 12)) c = [130, 96, 54]; if (y >= 10 && !(x < 3 || x > 12)) { put(x, y, c, 0); return; } put(x, y, c); }));
addTile('tall_grass', (put, r) => { for (let i = 0; i < 9; i++) { const bx = 1 + Math.floor(r() * 14), h = 6 + Math.floor(r() * 9); for (let k = 0; k < h; k++) put(bx + Math.round(Math.sin(k * 0.4 + i) * 0.6), 15 - k, mulC(GRASS, 0.7 + r() * 0.4)); } });
addTile('flower_red', (put) => { for (let y = 8; y < 16; y++) put(7, y, [60, 130, 40]); put(6, 11, [70, 150, 50]); put(5, 10, [70, 150, 50]); for (const [x, y] of [[7, 5], [6, 6], [8, 6], [7, 7], [6, 5], [8, 5], [7, 4]]) put(x, y, [220, 30, 30]); put(7, 6, [255, 220, 60]); });
addTile('flower_yellow', (put) => { for (let y = 9; y < 16; y++) put(8, y, [60, 130, 40]); put(9, 12, [70, 150, 50]); for (const [x, y] of [[8, 6], [7, 7], [9, 7], [8, 8], [7, 6], [9, 6], [8, 5]]) put(x, y, [250, 220, 40]); put(8, 7, [240, 160, 20]); });
addTile('dead_bush', (put) => { const br = [[8, 15, 8, 9], [8, 11, 5, 7], [8, 10, 11, 6], [8, 13, 12, 11], [8, 12, 4, 10]]; for (const [x0, y0, x1, y1] of br) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, [140, 96, 50]); } });
addTile('dragon_egg', (put, r) => each((x, y) => put(x, y, r() < 0.1 ? [80, 20, 100] : mulC([20, 12, 26], 0.8 + r() * 0.5))));
// ---- 城市（GTA 模式） ----
addTile('asphalt', noiseTile([58, 58, 62], 0.14, [[0.06, [44, 44, 48]], [0.03, [80, 80, 84]]]));
addTile('road_line', (put, r) => each((x, y) => put(x, y, x >= 6 && x <= 9 ? mulC([236, 196, 40], 0.92 + r() * 0.1) : mulC([58, 58, 62], 0.86 + r() * 0.14))));
addTile('road_white', (put, r) => each((x, y) => put(x, y, mulC([232, 232, 232], 0.9 + r() * 0.1))));
addTile('sidewalk', (put, r) => each((x, y) => { let c = mulC([170, 170, 166], 0.93 + r() * 0.08); if (x === 0 || y === 0 || x === 8 || y === 8) c = [128, 128, 124]; put(x, y, c); }));
addTile('concrete', noiseTile([150, 150, 154], 0.06));
addTile('white_concrete', noiseTile([226, 228, 230], 0.05));
addTile('red_concrete', noiseTile([170, 40, 40], 0.06));
addTile('blue_concrete', noiseTile([44, 70, 160], 0.06));
addTile('bricks', (put, r) => each((x, y) => { const row = Math.floor(y / 4), off = row % 2 ? 4 : 0; const mortar = y % 4 === 3 || (x + off) % 8 === 7; put(x, y, mortar ? mulC([180, 172, 160], 0.9 + r() * 0.1) : mulC([150, 70, 52], 0.85 + r() * 0.25)); }));
addTile('roof', noiseTile([70, 72, 78], 0.12));
addTile('metal', (put, r) => each((x, y) => put(x, y, mulC([160, 166, 172], (x % 4 === 0 ? 0.8 : 1) * (0.93 + r() * 0.08)))));
addTile('lamp', (put, r) => each((x, y) => { const e = x === 0 || y === 0 || x === 15 || y === 15; put(x, y, e ? [60, 60, 64] : mulC([255, 240, 190], 0.92 + r() * 0.08)); }));
addTile('helipad', (put, r) => each((x, y) => { const H = (x >= 4 && x <= 5 || x >= 10 && x <= 11) && y >= 3 && y <= 12 || (y >= 7 && y <= 8 && x >= 4 && x <= 11); put(x, y, H ? [210, 40, 40] : mulC([226, 228, 230], 0.95 + r() * 0.05)); }));
// 挖掘裂痕：先算好一整組裂縫，每一階段多露出一些（跟原版一樣越挖越碎）
const CRACK_ORDER = (() => {
  const rr = mulberry32(4242), order = new Map();
  let t = 0;
  const walk = (x, y, dx, dy, len, depth) => {
    for (let k = 0; k < len; k++) {
      if (rr() < 0.22) { const nd = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]][Math.floor(rr() * 8)]; if (nd[0] !== -dx || nd[1] !== -dy) { dx = nd[0]; dy = nd[1]; } }
      x += dx; y += dy;
      if (x < 0 || y < 0 || x > 15 || y > 15) return;
      const key = y * 16 + x;
      if (!order.has(key)) order.set(key, t++);
      if (depth < 1 && rr() < 0.1) walk(x, y, dy || 1, -dx || 1, 2 + Math.floor(rr() * 4), depth + 1);
    }
  };
  const starts = [[7, 7, 1, 0], [8, 8, -1, 0], [7, 8, 0, 1], [8, 7, 0, -1], [7, 7, 1, -1], [8, 8, -1, 1]];
  for (const [x, y, dx, dy] of starts) walk(x, y, dx, dy, 3 + Math.floor(rr() * 2), 0);
  for (const [x, y, dx, dy] of starts) walk(x + dx * 3, y + dy * 3, dx, dy, 4 + Math.floor(rr() * 3), 0);
  return { order, total: t };
})();
for (let s = 0; s < 10; s++) addTile('crack' + s, (put, r) => {
  const lim = CRACK_ORDER.total * (s + 1) / 10;
  for (const [key, t] of CRACK_ORDER.order) {
    if (t >= lim) continue;
    const x = key % 16, y = Math.floor(key / 16);
    put(x, y, [18, 18, 18], 0.82);
  }
});

let atlasTex = null;
function getAtlasTexture() {
  if (!atlasTex) {
    atlasTex = new THREE.CanvasTexture(atlasCanvas);
    atlasTex.magFilter = THREE.NearestFilter; atlasTex.minFilter = THREE.NearestFilter;
    atlasTex.generateMipmaps = false;
  }
  return atlasTex;
}
function tileTexture(name) {
  const t = new THREE.CanvasTexture(tileCanvases[name]);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}

// ===================== 物品像素圖（16×16） =====================
const TIER_COL = {
  wood: [[176, 132, 76], [124, 90, 48]], stone: [[150, 150, 150], [100, 100, 100]], iron: [[236, 236, 236], [168, 168, 168]],
  gold: [[252, 222, 80], [206, 160, 30]], diamond: [[110, 240, 230], [40, 168, 160]],
};
const STICK = [[150, 108, 60], [96, 66, 34]];
const artCache = {};
function makeArt(key, draw) {
  if (artCache[key]) return artCache[key];
  const px = new Array(256).fill(null);
  const P = {
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < 16 && y < 16) px[y * 16 + x] = c; },
    line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) P.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); },
    rect(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) P.set(x, y, typeof c === 'function' ? c(x, y) : c); },
    disc(cx, cy, r, fn) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - cx, y - cy); if (d <= r) P.set(x, y, fn(x, y, d)); } },
    get: (x, y) => (x >= 0 && y >= 0 && x < 16 && y < 16 ? px[y * 16 + x] : null),
  };
  draw(P);
  const out = px.slice();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (px[y * 16 + x]) continue;
    if (P.get(x - 1, y) || P.get(x + 1, y) || P.get(x, y - 1) || P.get(x, y + 1)) out[y * 16 + x] = [30, 22, 18];
  }
  return (artCache[key] = out);
}
function stickLine(P, x0, y0, x1, y1) { P.line(x0, y0, x1, y1, STICK[0]); P.line(x0 + 1, y0, x1 + 1, y1, STICK[1]); }
const ingot = (hi, mid, lo) => P => { for (let y = 5; y < 11; y++) for (let x = 2 + (y - 5) % 2; x < 14 - (y - 5) % 2; x++) P.set(x, y, y < 7 ? hi : y > 9 ? lo : mid); };
const gem = (c1, c2) => P => { P.disc(7.5, 8, 5, (x, y, d) => (x + y < 13 ? c1 : c2)); P.set(6, 5, [255, 255, 255]); P.set(5, 6, [255, 255, 255]); };
const meat = (c1, c2, bone) => P => { P.disc(8, 8, 5.2, (x, y, d) => d > 4.3 ? c2 : c1); if (bone) { P.line(11, 4, 14, 1, [240, 236, 220]); P.set(14, 2, [240, 236, 220]); P.set(13, 1, [240, 236, 220]); } };
function armorArt(kind, col) {
  const c1 = col, c2 = mulC(col, 0.72);
  return P => {
    const sh = { helmet: ['XXXXXXXXXX', 'XXXXXXXXXX', 'XX......XX', 'XX......XX'], chest: ['XXX....XXX', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.'], legs: ['XXXXXXXXXX', 'XXXXXXXXXX', 'XXX....XXX', 'XXX....XXX', 'XXX....XXX', 'XXX....XXX', 'XXX....XXX'], boots: ['XXX....XXX', 'XXX....XXX', 'XXXX..XXXX', 'XXXX..XXXX'] }[kind];
    const oy = Math.floor((16 - sh.length) / 2);
    sh.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') P.set(3 + x, oy + y, x < 5 ? c1 : c2); }));
  };
}
const MAG_COL = { pistol: [40, 40, 44], smg: [50, 50, 56], rifle: [150, 80, 40], fast: [120, 140, 160], box: [70, 96, 50], sniper: [212, 170, 70], rocket: [90, 110, 60] };
function magArt(kind) {
  const c = MAG_COL[kind];
  return P => {
    if (kind === 'box') { P.rect(3, 6, 12, 13, (x, y) => (y === 6 ? mulC(c, 1.3) : x < 8 ? c : mulC(c, 0.8))); P.rect(6, 4, 9, 5, [60, 60, 60]); P.line(5, 9, 10, 9, [230, 200, 80]); return; }
    if (kind === 'rocket') { P.line(3, 12, 10, 5, c); P.line(4, 12, 11, 5, mulC(c, 0.8)); P.line(10, 4, 13, 2, [90, 90, 90]); P.disc(11.5, 4.5, 2.2, () => mulC(c, 1.15)); P.set(13, 2, [60, 60, 60]); P.line(2, 13, 4, 15, [130, 100, 60]); P.line(1, 12, 3, 14, [130, 100, 60]); return; }
    if (kind === 'sniper') { for (let i = 0; i < 3; i++) { const x = 4 + i * 3; P.rect(x, 5, x + 1, 13, [212, 170, 70]); P.rect(x, 3, x + 1, 4, [180, 120, 60]); P.set(x, 2, [160, 100, 50]); } return; }
    const curve = kind === 'rifle' ? 0.35 : 0.1, len = kind === 'pistol' ? 7 : kind === 'fast' ? 5 : 10;
    for (let k = 0; k < len; k++) { const x = 6 + k * curve * (kind === 'fast' ? 0 : 1), y = 3 + k; P.rect(Math.round(x), y, Math.round(x) + 3, y, k === 0 ? [220, 190, 80] : k % 3 === 0 ? mulC(c, 0.8) : c); }
    if (kind === 'fast') { P.rect(2, 7, 13, 9, (x) => (x % 2 ? [150, 170, 190] : [100, 120, 140])); P.line(3, 8, 12, 8, [220, 190, 80]); }
  };
}
function templateArt(kind) {
  return P => {
    P.rect(3, 1, 12, 14, (x, y) => (x === 3 || x === 12 || y === 1 || y === 14 ? [40, 44, 52] : [70, 76, 88]));
    if (kind === 'barrett') { P.line(4, 9, 11, 5, [230, 190, 60]); P.line(4, 10, 11, 6, [200, 150, 40]); P.rect(6, 6, 7, 7, [40, 40, 40]); P.set(7, 10, [230, 190, 60]); }
    else { P.line(4, 11, 11, 4, [80, 110, 60]); P.disc(10, 5, 1.8, () => [200, 50, 40]); P.set(5, 11, [230, 190, 60]); }
  };
}

function itemArt(id) {
  const D = IT[id]; if (!D) return null;
  if (D.art) return makeArt(id, D.art);
  if (D.tool) {
    const m = TIER_COL[D.mat];
    switch (D.tool) {
      case 'sword': return makeArt(id, P => { P.line(5, 10, 14, 1, m[0]); P.line(6, 10, 14, 2, m[1]); P.line(5, 9, 13, 1, mixC(m[0], [255, 255, 255], 0.35)); P.line(2, 9, 6, 13, [80, 54, 30]); P.line(3, 9, 6, 12, [110, 76, 40]); P.line(1, 14, 4, 11, STICK[0]); P.set(1, 15, [70, 50, 30]); P.set(0, 15, [70, 50, 30]); });
      case 'pick': return makeArt(id, P => { stickLine(P, 2, 14, 11, 5); P.line(5, 2, 9, 2, m[0]); P.line(9, 2, 13, 6, m[0]); P.line(13, 6, 13, 10, m[0]); P.line(6, 3, 9, 3, m[1]); P.line(10, 4, 12, 6, m[1]); P.line(12, 7, 12, 9, m[1]); P.set(4, 3, m[1]); P.set(12, 11, m[1]); });
      case 'axe': return makeArt(id, P => { stickLine(P, 2, 14, 11, 5); for (let y = 1; y <= 7; y++) for (let x = 8; x <= 13; x++) { if ((x === 8 && (y === 1 || y === 7)) || (x - 8) + (7 - y) > 10) continue; if (x + y < 11 && !(x === 8 && y > 1)) continue; P.set(x, y, x <= 9 ? m[0] : m[1]); } P.line(8, 2, 8, 6, mixC(m[0], [255, 255, 255], 0.4)); });
      case 'shovel': return makeArt(id, P => { stickLine(P, 2, 14, 10, 6); P.disc(11.5, 4.5, 2.6, (x, y) => (x + y < 16 ? m[0] : m[1])); });
    }
  }
  if (D.armor != null) return makeArt(id, armorArt(['helmet', 'chest', 'legs', 'boots'][D.armor], TIER_COL[D.mat][0]));
  if (D.mag) return makeArt(id, magArt(D.mag));
  return null;
}

// 物品圖示（物品欄用）
const iconCache = {};
function artToCanvas(art, scale) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16 * scale;
  const ctx = cv.getContext('2d');
  art.forEach((c, i) => { if (c) { ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.fillRect((i % 16) * scale, Math.floor(i / 16) * scale, scale, scale); } });
  return cv;
}
function blockIconCanvas(texTop, texSide, texFront) {
  const S = 32, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const faces = [[texTop, [1, 0.5, -1, 0.5, 16, 0], 0], [texFront || texSide, [1, 0.5, 0, 1, 0, 8], 0.22], [texSide, [1, -0.5, 0, 1, 16, 16], 0.42]];
  for (const [n, m, dark] of faces) {
    ctx.setTransform(...m);
    ctx.drawImage(tileCanvases[n], 0, 0, 16, 16);
    if (dark) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = `rgba(0,0,0,${dark})`; ctx.fillRect(0, 0, 16, 16); ctx.globalCompositeOperation = 'source-over'; }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return cv;
}
function flatTileCanvas(name) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(tileCanvases[name], 0, 0, 32, 32); return cv;
}
function itemIconURL(id) {
  if (iconCache[id] != null) return iconCache[id];
  const D = IT[id]; let cv = null;
  if (!D) return '';
  if (D.gun) cv = gunIconCanvas(D.gun);
  else if (D.block != null) {
    const info = BINFO[D.block];
    if (info.render === 'cross' || info.render === 'torch' || D.flatIcon) cv = flatTileCanvas(D.flatIcon || info.tex.side);
    else cv = blockIconCanvas(info.tex.top, info.tex.side, info.tex.front);
  } else { const art = itemArt(id); if (art) cv = artToCanvas(art, 2); }
  iconCache[id] = cv ? cv.toDataURL() : '';
  return iconCache[id];
}

// 像素圖 → 立體模型
const extrudeCache = {};
function extrudedGeometry(art, key) {
  if (extrudeCache[key]) return extrudeCache[key];
  const pos = [], col = [], idx = [];
  const s = 1 / 16, t = s;
  const at = (x, y) => (x >= 0 && y >= 0 && x < 16 && y < 16 ? art[y * 16 + x] : null);
  const quad = (a, b, c2, d, color, shade) => {
    const base = pos.length / 3;
    pos.push(...a, ...b, ...c2, ...d);
    for (let i = 0; i < 4; i++) col.push(color[0] / 255 * shade, color[1] / 255 * shade, color[2] / 255 * shade);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const c = at(x, y); if (!c) continue;
    const x0 = (x - 8) * s, x1 = x0 + s, y1 = (8 - y) * s, y0 = y1 - s, z0 = -t / 2, z1 = t / 2;
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, 1);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, 0.8);
    if (!at(x, y - 1)) quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, 0.95);
    if (!at(x, y + 1)) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c, 0.6);
    if (!at(x - 1, y)) quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, 0.75);
    if (!at(x + 1, y)) quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, 0.75);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return (extrudeCache[key] = g);
}
function tileArt(name) {
  const key = 'tile_' + name;
  if (artCache[key]) return artCache[key];
  const d = tileCanvases[name].getContext('2d').getImageData(0, 0, 16, 16).data, out = [];
  for (let i = 0; i < 256; i++) out.push(d[i * 4 + 3] > 100 ? [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]] : null);
  return (artCache[key] = out);
}
const cubeMatCache = {};
function texturedCube(info) {
  const key = info.key;
  if (!cubeMatCache[key]) {
    const t = info.tex;
    cubeMatCache[key] = [t.side, t.side, t.top, t.bottom, t.front || t.side, t.side].map(n => new THREE.MeshLambertMaterial({ map: tileTexture(n), transparent: !!info.trans, alphaTest: 0.1 }));
  }
  return new THREE.Mesh(new THREE.BoxGeometry(1, info.h || 1, 1), cubeMatCache[key]);
}

// ===================== 角色與生物的皮膚 =====================
function pixTex(w, h, fn) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y); if (c) { ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; ctx.fillRect(x, y, 1, 1); } }
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
const skinCache = {};
const SHIRTS = [[60, 170, 180], [200, 60, 60], [70, 110, 210], [80, 170, 70], [230, 180, 50], [150, 80, 190], [240, 120, 40], [40, 40, 48]];
function playerSkin(part, variant) {
  const key = 'p' + part + variant;
  if (skinCache[key]) return skinCache[key];
  const rng = mulberry32(variant * 31 + part.length * 7 + 3);
  const skin = [[224, 180, 140], [196, 146, 106], [150, 104, 72], [236, 196, 160]][variant % 4];
  const hair = [[74, 48, 32], [30, 24, 22], [180, 130, 60], [110, 60, 30]][(variant >> 2) % 4];
  const T = SHIRTS[(variant >> 1) % SHIRTS.length];
  return (skinCache[key] = pixTex(8, 8, (x, y) => {
    let c;
    switch (part) {
      case 'face': c = mulC(skin, 0.95 + rng() * 0.08);
        if (y < 2 || (y === 2 && (x === 0 || x === 7))) c = mulC(hair, 0.9 + rng() * 0.2);
        if (y === 4 && (x === 1 || x === 5)) c = [255, 255, 255];
        if (y === 4 && (x === 2 || x === 6)) c = [70, 50, 140];
        if (y === 6 && x >= 3 && x <= 4) c = mulC(skin, 0.7);
        if (y === 5 && x >= 2 && x <= 5) c = mulC(hair, 1.1); break;
      case 'head': c = y < 3 ? mulC(hair, 0.9 + rng() * 0.2) : mulC(skin, 0.95 + rng() * 0.08); break;
      case 'top': c = mulC(hair, 0.9 + rng() * 0.2); break;
      case 'shirt': c = mulC(T, 0.88 + rng() * 0.16); if (y === 0 && x > 1 && x < 6) c = mulC(skin, 0.9); break;
      case 'arm': c = y < 3 ? mulC(T, 0.88 + rng() * 0.16) : mulC(skin, 0.95 + rng() * 0.08); break;
      case 'leg': c = y < 6 ? mulC([60, 60, 150], 0.85 + rng() * 0.2) : [70, 70, 74]; break;
    }
    return c;
  }));
}
// 生物皮膚：kind_part
function mobSkin(kind, part) {
  const key = kind + '_' + part;
  if (skinCache[key]) return skinCache[key];
  const rng = mulberry32(key.length * 97 + kind.charCodeAt(0) * 13 + part.charCodeAt(0));
  const N = (c, v = 0.16) => mulC(c, 1 - v / 2 + rng() * v);
  let fn;
  const Z = [96, 150, 80], SK = [200, 200, 196], CR = [80, 170, 70], PK = [240, 160, 160], CW = [80, 56, 40], EN = [22, 18, 26], BL = [250, 200, 60];
  switch (key) {
    case 'zombie_face': fn = (x, y) => (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6) ? [20, 30, 20] : y === 6 && x > 1 && x < 6 ? [50, 80, 40] : N(Z)); break;
    case 'zombie_head': fn = (x, y) => N(Z); break;
    case 'zombie_shirt': case 'zombie_arm': fn = (x, y) => (part === 'arm' && y > 3 ? N(Z) : N([40, 170, 170])); break;
    case 'zombie_leg': fn = (x, y) => (y > 6 ? [60, 60, 60] : N([60, 60, 150])); break;
    case 'skeleton_face': fn = (x, y) => ((y === 3 || y === 4) && (x === 1 || x === 2 || x === 5 || x === 6) ? [30, 30, 30] : y === 6 && x > 0 && x < 7 ? (x % 2 ? [60, 60, 60] : SK) : N(SK, 0.1)); break;
    case 'skeleton_head': case 'skeleton_shirt': case 'skeleton_arm': case 'skeleton_leg': fn = (x, y) => (part === 'shirt' && y % 2 ? [70, 70, 70] : N(SK, 0.1)); break;
    case 'creeper_face': fn = (x, y) => ((y >= 2 && y <= 3 && (x === 1 || x === 2 || x === 5 || x === 6)) || (y >= 4 && y <= 6 && x >= 3 && x <= 4) || (y >= 5 && y <= 7 && (x === 2 || x === 5)) ? [20, 20, 20] : N(CR, 0.5)); break;
    case 'creeper_body': fn = () => N(CR, 0.55); break;
    case 'spider_face': fn = (x, y) => ((y === 2 || y === 3) && (x === 1 || x === 2 || x === 5 || x === 6) ? [230, 20, 20] : N([50, 44, 40])); break;
    case 'spider_body': fn = () => N([50, 44, 40], 0.3); break;
    case 'enderman_face': fn = (x, y) => (y === 4 && (x <= 2 || x >= 5) ? (x === 1 || x === 6 ? [220, 120, 255] : [190, 60, 240]) : N(EN, 0.3)); break;
    case 'enderman_body': fn = () => N(EN, 0.3); break;
    case 'pig_face': fn = (x, y) => (y >= 4 && y <= 6 && x >= 2 && x <= 5 ? (y === 5 && (x === 2 || x === 5) ? [140, 80, 80] : [250, 180, 180]) : y === 2 && (x === 1 || x === 6) ? [20, 20, 20] : N(PK, 0.1)); break;
    case 'pig_body': fn = () => N(PK, 0.1); break;
    case 'cow_face': fn = (x, y) => (y >= 5 ? [200, 180, 170] : y === 2 && (x === 1 || x === 6) ? [20, 20, 20] : (x > 2 && x < 5 && y < 4 ? [230, 230, 230] : N(CW))); break;
    case 'cow_body': fn = (x, y) => (hash3(x, y, 5) < 0.35 ? [230, 230, 230] : N(CW)); break;
    case 'sheep_face': fn = (x, y) => (y === 3 && (x === 1 || x === 6) ? [20, 20, 20] : y < 2 ? [236, 236, 236] : N([220, 190, 170], 0.1)); break;
    case 'sheep_body': fn = () => N([236, 236, 232], 0.08); break;
    case 'sheep_skin': fn = () => N([220, 190, 170], 0.1); break;
    case 'chicken_face': fn = (x, y) => (y === 2 && (x === 1 || x === 6) ? [20, 20, 20] : y >= 4 && y <= 5 && x >= 2 && x <= 5 ? [240, 170, 40] : y >= 6 && x >= 3 && x <= 4 ? [220, 30, 30] : N([250, 250, 250], 0.06)); break;
    case 'chicken_body': fn = () => N([250, 250, 250], 0.06); break;
    case 'blaze_face': fn = (x, y) => (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6) ? [40, 20, 10] : y === 5 && x >= 2 && x <= 5 ? [180, 80, 10] : N(BL, 0.3)); break;
    case 'blaze_body': fn = () => N(BL, 0.35); break;
    case 'dragon_body': fn = (x, y) => (hash3(x, y, 9) < 0.15 ? [60, 60, 70] : N([28, 26, 32], 0.3)); break;
    case 'dragon_face': fn = (x, y) => (y === 2 && (x < 3 || x > 4) ? [220, 100, 255] : N([28, 26, 32], 0.3)); break;
    case 'dragon_wing': fn = (x, y) => (x % 4 === 0 ? [60, 56, 66] : N([40, 36, 46], 0.2)); break;
    case 'villager_face': fn = (x, y) => (y === 3 && (x === 1 || x === 6) ? [40, 140, 60] : y >= 4 && x >= 3 && x <= 4 ? [170, 120, 90] : y < 1 ? [90, 60, 40] : N([190, 140, 110], 0.1)); break;
    default: fn = () => N([150, 150, 150]);
  }
  return (skinCache[key] = pixTex(8, 8, fn));
}
