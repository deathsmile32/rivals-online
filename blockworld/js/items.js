'use strict';
// ===================== 物品 =====================
const IT = {};
function defI(id, zh, o) { IT[id] = Object.assign({ id, zh, stack: 64, cat: 'mat' }, o || {}); return IT[id]; }
// 方塊物品
const BLOCK_CAT = {
  grass: 'build', dirt: 'build', stone: 'build', cobblestone: 'build', mossy_cobblestone: 'build', bedrock: 'build', sand: 'build', sandstone: 'build', gravel: 'build',
  oak_log: 'build', birch_log: 'build', oak_planks: 'build', birch_planks: 'build', oak_leaves: 'deco', birch_leaves: 'deco', glass: 'build',
  coal_ore: 'build', iron_ore: 'build', gold_ore: 'build', redstone_ore: 'build', diamond_ore: 'build', obsidian: 'build', crafting_table: 'deco', furnace: 'deco', chest: 'deco',
  torch: 'deco', tnt: 'deco', cactus: 'deco', snowy_grass: 'build', snow: 'build', ice: 'build', stone_bricks: 'build', mossy_stone_bricks: 'build',
  end_portal_frame: 'deco', netherrack: 'build', nether_bricks: 'build', soul_sand: 'build', glowstone: 'build', nether_quartz_ore: 'build', end_stone: 'build',
  blackstone: 'build', blackstone_bricks: 'build', gilded_blackstone: 'build', asphalt: 'build', sidewalk: 'build', concrete: 'build', white_concrete: 'build', red_concrete: 'build', blue_concrete: 'build', bricks: 'build', roof: 'build', metal: 'build', lamp: 'deco',
  wool: 'build', iron_block: 'build', gold_block: 'build', diamond_block: 'build', steel_block: 'build', smithing_table: 'deco', bed: 'deco', tall_grass: 'deco', poppy: 'deco', dandelion: 'deco', dead_bush: 'deco', dragon_egg: 'deco',
};
for (const k in BLOCK_CAT) defI(k, BINFO[BL[k]].zh, { block: BL[k], cat: BLOCK_CAT[k], stack: k === 'bed' ? 1 : 64 });
IT.bed.flatIcon = null;

// 材料
defI('stick', '木棍', { art: P => stickLine(P, 3, 13, 12, 3) });
defI('coal', '煤炭', { fuel: 80, art: P => P.disc(7.5, 8, 5, (x, y) => (x + y < 12 ? [70, 70, 70] : hash3(x, y, 1) < 0.3 ? [50, 50, 50] : [26, 26, 26])) });
defI('charcoal', '木炭', { fuel: 80, art: P => P.disc(7.5, 8, 5, (x, y) => (x + y < 12 ? [90, 76, 60] : [40, 32, 26])) });
defI('iron_ingot', '鐵錠', { art: ingot([255, 255, 255], [214, 214, 214], [150, 150, 150]) });
defI('gold_ingot', '金錠', { art: ingot([255, 250, 170], [250, 212, 60], [200, 150, 20]) });
defI('steel_ingot', '鋼錠', { gunOnly: true, art: ingot([170, 182, 196], [120, 130, 146], [70, 78, 92]) });
defI('diamond', '鑽石', { art: gem([170, 255, 250], [60, 200, 190]) });
defI('redstone', '紅石', { art: P => P.disc(7.5, 8.5, 4.5, (x, y) => (hash3(x, y, 2) < 0.4 ? [255, 60, 60] : [170, 10, 10])) });
defI('quartz', '地獄石英', { art: gem([250, 246, 240], [210, 196, 190]) });
defI('glowstone_dust', '螢石粉', { art: P => P.disc(7.5, 8.5, 4.5, (x, y) => (hash3(x, y, 3) < 0.4 ? [255, 240, 160] : [220, 170, 70])) });
defI('flint', '燧石', { art: P => { P.disc(8, 8, 4.5, (x, y) => (x + y < 14 ? [90, 90, 96] : [40, 40, 44])); P.set(6, 5, [150, 150, 160]); } });
defI('gunpowder', '火藥', { art: P => P.disc(7.5, 9, 5, (x, y) => (hash3(x, y, 4) < 0.5 ? [110, 110, 110] : [60, 60, 60])) });
defI('string', '線', { art: P => { P.line(3, 12, 6, 6, [240, 240, 240]); P.line(6, 6, 10, 9, [240, 240, 240]); P.line(10, 9, 13, 3, [240, 240, 240]); } });
defI('feather', '羽毛', { art: P => { P.line(4, 13, 12, 3, [200, 200, 200]); for (let i = 0; i < 7; i++) { P.set(6 + i, 9 - i, [250, 250, 250]); P.set(5 + i, 7 - i, [250, 250, 250]); P.set(8 + i, 10 - i, [235, 235, 235]); } } });
defI('leather', '皮革', { art: P => P.rect(3, 3, 12, 12, (x, y) => ((x === 3 || x === 12) && y % 3 === 0 ? null : (x + y) % 5 === 0 ? [140, 70, 30] : [170, 90, 40])) });
defI('bone', '骨頭', { art: P => { P.line(4, 11, 11, 4, [240, 236, 220]); P.line(5, 11, 11, 5, [214, 210, 196]); for (const [x, y] of [[3, 11], [4, 12], [3, 12], [11, 3], [12, 4], [12, 3]]) P.set(x, y, [240, 236, 220]); } });
defI('ender_pearl', '終界珍珠', { stack: 16, use: 'throw', art: P => P.disc(7.5, 7.5, 5, (x, y, d) => (d < 1.8 ? [120, 220, 200] : (x + y < 13 ? [40, 140, 120] : [16, 80, 72]))) });
defI('blaze_rod', '烈焰棒', { fuel: 120, art: P => { P.line(4, 12, 12, 4, [255, 200, 40]); P.line(5, 12, 12, 5, [220, 140, 20]); P.set(12, 3, [255, 250, 180]); } });
defI('blaze_powder', '烈焰粉', { art: P => P.disc(7.5, 9, 4.5, (x, y) => (hash3(x, y, 6) < 0.4 ? [255, 220, 60] : [240, 140, 20])) });
defI('eye_of_ender', '終界之眼', { use: 'eye', art: P => P.disc(7.5, 7.5, 5, (x, y, d) => (d < 1.6 ? [20, 40, 30] : d < 3.2 ? [90, 200, 140] : [40, 130, 100])) });
defI('flint_and_steel', '打火石', { stack: 1, dur: 64, use: 'ignite', cat: 'tool', art: P => { P.disc(10, 10, 3.5, (x, y) => (x + y < 20 ? [90, 90, 96] : [50, 50, 54])); P.line(3, 6, 7, 2, [200, 200, 200]); P.line(3, 6, 6, 9, [160, 160, 160]); P.line(7, 2, 9, 4, [160, 160, 160]); } });
defI('apple', '蘋果', { food: 4, sat: 2.4, cat: 'food', art: P => { P.disc(7.5, 9, 5, (x, y) => (x < 6 && y < 8 ? [255, 120, 110] : [210, 30, 30])); P.line(8, 2, 8, 4, [100, 70, 40]); P.set(9, 2, [70, 160, 50]); P.set(10, 3, [70, 160, 50]); } });
defI('golden_apple', '金蘋果', { food: 4, sat: 9.6, cat: 'food', gold: true, art: P => { P.disc(7.5, 9, 5.2, (x, y, d) => (x < 6 && y < 9 ? [255, 246, 160] : d > 4.2 ? [210, 160, 30] : [250, 210, 60])); P.line(8, 2, 8, 4, [100, 70, 40]); P.set(9, 2, [70, 160, 50]); P.set(10, 2, [70, 160, 50]); } });
defI('porkchop', '生豬肉', { food: 3, sat: 1.8, cat: 'food', art: meat([240, 150, 150], [200, 100, 100]) });
defI('cooked_porkchop', '熟豬肉', { food: 8, sat: 12.8, cat: 'food', art: meat([200, 140, 90], [150, 90, 50]) });
defI('beef', '生牛肉', { food: 3, sat: 1.8, cat: 'food', art: meat([200, 60, 60], [150, 30, 30], true) });
defI('cooked_beef', '牛排', { food: 8, sat: 12.8, cat: 'food', art: meat([140, 80, 50], [90, 50, 30], true) });
defI('mutton', '生羊肉', { food: 2, sat: 1.2, cat: 'food', art: meat([220, 80, 80], [170, 50, 50], true) });
defI('cooked_mutton', '熟羊肉', { food: 6, sat: 9.6, cat: 'food', art: meat([170, 100, 60], [120, 70, 40], true) });
defI('chicken', '生雞肉', { food: 2, sat: 1.2, cat: 'food', art: meat([250, 200, 180], [220, 160, 140], true) });
defI('cooked_chicken', '熟雞肉', { food: 6, sat: 7.2, cat: 'food', art: meat([210, 150, 80], [160, 100, 50], true) });
defI('rotten_flesh', '腐肉', { food: 4, sat: 0.8, cat: 'food', art: meat([140, 110, 70], [100, 80, 50]) });
defI('arrow', '箭', { noGun: true, cat: 'combat', art: P => { P.line(3, 12, 12, 3, [150, 112, 66]); P.set(13, 2, [200, 200, 200]); P.set(12, 2, [170, 170, 170]); P.set(13, 3, [170, 170, 170]); P.set(14, 1, [220, 220, 220]); P.set(2, 13, [240, 240, 240]); P.set(1, 13, [240, 240, 240]); P.set(2, 14, [240, 240, 240]); P.set(3, 14, [210, 210, 210]); P.set(1, 12, [210, 210, 210]); } });
defI('bow', '弓', { stack: 1, dur: 384, use: 'bow', noGun: true, cat: 'combat', art: P => { for (let a = 0; a <= 20; a++) { const t = Math.PI * (1.0 + 0.5 * a / 20); P.set(13 + Math.cos(t) * 11, 13 + Math.sin(t) * 11, STICK[0]); P.set(13 + Math.cos(t) * 10, 13 + Math.sin(t) * 10, STICK[1]); } P.line(2, 13, 13, 2, [230, 230, 230]); } });
defI('barrett_template', '巴雷特鍛造模組', { gunOnly: true, cat: 'combat', art: templateArt('barrett') });
defI('rpg_template', 'RPG-7 鍛造模組', { gunOnly: true, cat: 'combat', art: templateArt('rpg') });

// 工具
const TOOL_INFO = { sword: '劍', pick: '鎬', axe: '斧', shovel: '鏟' };
const MAT_INFO = { wood: ['木', 60], stone: ['石', 132], iron: ['鐵', 251], gold: ['金', 33], diamond: ['鑽石', 1562] };
const MELEE = { sword: { wood: 4, stone: 5, iron: 6, gold: 4, diamond: 7 }, axe: { wood: 3, stone: 4, iron: 5, gold: 3, diamond: 6 }, pick: { wood: 2, stone: 3, iron: 4, gold: 2, diamond: 5 }, shovel: { wood: 1.5, stone: 2.5, iron: 3.5, gold: 1.5, diamond: 4.5 } };
for (const t in TOOL_INFO) for (const m in MAT_INFO) {
  const name = (m === 'wood' ? 'wooden' : m === 'gold' ? 'golden' : m) + '_' + (t === 'pick' ? 'pickaxe' : t);
  defI(name, MAT_INFO[m][0] + TOOL_INFO[t], { stack: 1, tool: t, mat: m, dur: MAT_INFO[m][1], dmg: MELEE[t][m], cat: t === 'sword' ? 'combat' : 'tool', noGun: t === 'sword' });
}
// 盔甲
const ARMOR_PTS = { iron: [2, 6, 5, 2], gold: [2, 5, 3, 1], diamond: [3, 8, 6, 3] };
const ARMOR_NAME = ['頭盔', '胸甲', '護腿', '靴子'];
const ARMOR_KEY = ['helmet', 'chestplate', 'leggings', 'boots'];
for (const m in ARMOR_PTS) for (let s = 0; s < 4; s++) {
  defI((m === 'gold' ? 'golden' : m) + '_' + ARMOR_KEY[s], MAT_INFO[m][0] + ARMOR_NAME[s], { stack: 1, armor: s, mat: m, pts: ARMOR_PTS[m][s], dur: { iron: 15, gold: 7, diamond: 33 }[m] * [11, 16, 15, 13][s], cat: 'combat' });
}

// ===================== 槍（依照筆記本上的數值） =====================
// dmg：每發傷害；dur：耐用值（可以開幾槍）；rate：每發間隔（秒）；modes：auto 按住／semi 單按／burst 三連發；mag：彈匣容量；ammo：用哪種彈藥
const GUNS = {
  glock17: { zh: 'Glock 17 手槍', dmg: 4, dur: 500, rate: 0.2, reload: 1, modes: ['semi'], mag: 20, ammo: 'mag_pistol', snd: 'glock17', spread: 0.012, recoil: 0.025, range: 60 },
  mp5: { zh: 'MP5 衝鋒槍', dmg: 2, dur: 800, rate: 0.13, reload: 1.2, modes: ['auto', 'semi'], mag: 30, ammo: 'mag_smg', snd: 'mp5', spread: 0.018, recoil: 0.018, range: 60 },
  ak47: { zh: 'AK-47 步槍', dmg: 4, dur: 950, rate: 0.18, reload: 1.3, modes: ['auto', 'semi'], mag: 35, ammo: 'mag_rifle', snd: 'ak47', spread: 0.014, recoil: 0.035, range: 100 },
  m16: { zh: 'M-16 步槍', dmg: 4.5, dur: 950, rate: 0.18, reload: 1.2, modes: ['auto', 'semi'], mag: 35, ammo: 'mag_rifle', snd: 'm16', spread: 0.01, recoil: 0.03, range: 100 },
  p90: { zh: 'P-90 快發步槍', dmg: 3, dur: 1000, rate: 0.1, reload: 1.5, modes: ['auto', 'semi', 'burst'], mag: 50, ammo: 'mag_fast', snd: 'p90', spread: 0.014, recoil: 0.02, range: 80 },
  mg42: { zh: 'MG-42 機槍', dmg: 2, dur: 2500, rate: 0.08, reload: 3, modes: ['auto', 'semi'], mag: 250, ammo: 'ammo_box', snd: 'mg42', spread: 0.022, recoil: 0.022, range: 100 },
  light50: { zh: 'Light-50 巴雷特', dmg: 25, head: 50, dur: 350, rate: 1.5, bolt: 0.8, reload: 1.5, modes: ['semi'], mag: 5, ammo: 'mag_sniper', snd: 'light50', spread: 0.002, recoil: 0.12, range: 200, scope: true },
  rpg7: { zh: 'RPG-7 火箭筒', dmg: 60, splash: 15, dur: 300, rate: 1.5, reload: 2, modes: ['semi'], mag: 1, ammo: 'rocket', snd: 'rpg7', spread: 0.004, recoil: 0.08, range: 150, rocket: true },
};
const MODE_ZH = { auto: '連發', semi: '單發', burst: '三連發' };
for (const g in GUNS) defI(g, GUNS[g].zh, { stack: 1, gun: g, dur: GUNS[g].dur, gunOnly: true, cat: 'combat' });
defI('mag_pistol', '手槍彈匣（20 發）', { stack: 16, mag: 'pistol', rounds: 20, gunOnly: true, cat: 'combat' });
defI('mag_smg', '衝鋒槍彈匣（30 發）', { stack: 16, mag: 'smg', rounds: 30, gunOnly: true, cat: 'combat' });
defI('mag_rifle', '步槍彈匣（35 發）', { stack: 16, mag: 'rifle', rounds: 35, gunOnly: true, cat: 'combat' });
defI('mag_fast', '快發步槍彈匣（50 發）', { stack: 16, mag: 'fast', rounds: 50, gunOnly: true, cat: 'combat' });
defI('ammo_box', '彈藥箱（250 發）', { stack: 8, mag: 'box', rounds: 250, gunOnly: true, cat: 'combat' });
defI('mag_sniper', '巴雷特彈匣（5 發）', { stack: 16, mag: 'sniper', rounds: 5, gunOnly: true, cat: 'combat' });
defI('rocket', 'RPG 火箭彈', { stack: 16, mag: 'rocket', rounds: 1, gunOnly: true, cat: 'combat' });

function maxStack(id) { return IT[id] ? IT[id].stack : 64; }
function newStack(id, n) {
  const D = IT[id]; const s = { id, n: n || 1 };
  if (D && D.dur) s.d = 0;
  if (D && D.gun) { s.a = 0; s.m = 0; }
  return s;
}
function sameKind(a, b) { return a && b && a.id === b.id && !IT[a.id].dur; }
function stackName(s) { return s ? (IT[s.id] ? IT[s.id].zh : s.id) : ''; }

// ===================== 合成配方 =====================
// shape：字串陣列；key：字元 → 物品（陣列＝任一種都可以）
const PLANKS = ['oak_planks', 'birch_planks'], LOGS = ['oak_log', 'birch_log'];
const RECIPES = [];
function R(out, n, shape, key, o) { RECIPES.push(Object.assign({ out, n, shape, key }, o || {})); }
function RS(out, n, list, o) { RECIPES.push(Object.assign({ out, n, list }, o || {})); }
R('oak_planks', 4, ['L'], { L: 'oak_log' });
R('birch_planks', 4, ['L'], { L: 'birch_log' });
R('stick', 4, ['P', 'P'], { P: PLANKS });
R('crafting_table', 1, ['PP', 'PP'], { P: PLANKS });
R('torch', 4, ['C', 'S'], { C: ['coal', 'charcoal'], S: 'stick' });
R('furnace', 1, ['CCC', 'C C', 'CCC'], { C: 'cobblestone' });
R('chest', 1, ['PPP', 'P P', 'PPP'], { P: PLANKS });
const TOOL_SHAPES = { pick: ['XXX', ' S ', ' S '], axe: ['XX', 'XS', ' S'], shovel: ['X', 'S', 'S'], sword: ['X', 'X', 'S'] };
const TOOL_MAT_ITEM = { wood: PLANKS, stone: ['cobblestone'], iron: ['iron_ingot'], gold: ['gold_ingot'], diamond: ['diamond'] };
for (const id in IT) { const D = IT[id]; if (D.tool && TOOL_SHAPES[D.tool]) R(id, 1, TOOL_SHAPES[D.tool], { X: TOOL_MAT_ITEM[D.mat], S: 'stick' }, D.tool === 'sword' ? { noGun: true } : null); }
const ARMOR_SHAPES = [['XXX', 'X X'], ['X X', 'XXX', 'XXX'], ['XXX', 'X X', 'X X'], ['X X', 'X X']];
for (const id in IT) { const D = IT[id]; if (D.armor != null) R(id, 1, ARMOR_SHAPES[D.armor], { X: TOOL_MAT_ITEM[D.mat] }); }
R('bow', 1, [' XS', 'X S', ' XS'], { X: 'stick', S: 'string' }, { noGun: true });
R('arrow', 4, ['F', 'S', 'E'], { F: 'flint', S: 'stick', E: 'feather' }, { noGun: true });
R('bed', 1, ['WWW', 'PPP'], { W: 'wool', P: PLANKS });
R('wool', 1, ['SS', 'SS'], { S: 'string' });
R('tnt', 1, ['GSG', 'SGS', 'GSG'], { G: 'gunpowder', S: 'sand' });
R('sandstone', 1, ['SS', 'SS'], { S: 'sand' });
R('stone_bricks', 4, ['SS', 'SS'], { S: 'stone' });
R('smithing_table', 1, ['II', 'PP', 'PP'], { I: 'iron_ingot', P: PLANKS });
R('golden_apple', 1, ['GGG', 'GAG', 'GGG'], { G: 'gold_ingot', A: 'apple' });
R('snow', 1, ['SS', 'SS'], { S: 'snow' }, { hidden: true });
R('glowstone', 1, ['GG', 'GG'], { G: 'glowstone_dust' });
for (const [blk, ing] of [['iron_block', 'iron_ingot'], ['gold_block', 'gold_ingot'], ['diamond_block', 'diamond']]) {
  R(blk, 1, ['XXX', 'XXX', 'XXX'], { X: ing });
  RS(ing, 9, [blk]);
}
R('steel_block', 1, ['XXX', 'XXX', 'XXX'], { X: 'steel_ingot' }, { gun: true });
RS('steel_ingot', 9, ['steel_block'], { gun: true });
RS('flint_and_steel', 1, ['iron_ingot', 'flint']);
RS('blaze_powder', 2, ['blaze_rod']);
RS('eye_of_ender', 1, ['ender_pearl', 'blaze_powder']);

// ---- 槍戰模式：照筆記本上的合成表 ----
const RIFLE = ['ak47', 'm16'];
R('glock17', 1, ['SSG', '  S'], { S: 'steel_ingot', G: 'gunpowder' }, { gun: true });
R('mp5', 1, ['SSP', ' SS'], { S: 'steel_ingot', P: 'glock17' }, { gun: true });
R('ak47', 1, ['SSM', ' LL'], { S: 'steel_ingot', M: 'mp5', L: LOGS }, { gun: true });
R('m16', 1, [' S ', 'SSM', ' SS'], { S: 'steel_ingot', M: 'mp5' }, { gun: true });
R('p90', 1, [' GG', 'SRA', '  S'], { G: 'gold_ingot', S: 'steel_ingot', R: 'redstone', A: RIFLE }, { gun: true });
R('mg42', 1, [' S ', 'DGP', ' BD'], { S: 'steel_ingot', D: 'diamond', G: 'gold_ingot', P: 'p90', B: 'ammo_box' }, { gun: true });
R('mag_pistol', 1, ['S'], { S: 'steel_ingot' }, { gun: true });
R('mag_smg', 1, ['S', 'S'], { S: 'steel_ingot' }, { gun: true });
R('mag_rifle', 1, ['G'], { G: 'gold_ingot' }, { gun: true });
R('mag_fast', 1, ['SG'], { S: 'steel_ingot', G: 'gold_ingot' }, { gun: true });
R('ammo_box', 1, ['SS', 'SS'], { S: 'steel_ingot' }, { gun: true });
R('mag_sniper', 2, ['S', 'S', 'S'], { S: 'steel_ingot' }, { gun: true });
R('rocket', 1, ['S', 'T', 'S'], { S: 'steel_ingot', T: 'tnt' }, { gun: true });
// 鍛造台：模組 + 鑽石 + 基礎槍
const SMITHING = [
  { tpl: 'barrett_template', add: 'diamond', base: 'p90', out: 'light50' },
  { tpl: 'rpg_template', add: 'diamond', base: 'mg42', out: 'rpg7' },
];

function recipeAllowed(r, gunMode) { if (r.gun && !gunMode) return false; if (r.noGun && gunMode) return false; return true; }
function keyMatch(k, id) { return Array.isArray(k) ? k.includes(id) : k === id; }
// grid：長度 w*w 的物品 id（或 null）
function matchRecipe(grid, w, gunMode) {
  let x0 = w, y0 = w, x1 = -1, y1 = -1, cnt = 0;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (grid[y * w + x]) { cnt++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (!cnt) return null;
  const gw = x1 - x0 + 1, gh = y1 - y0 + 1;
  for (const r of RECIPES) {
    if (!recipeAllowed(r, gunMode)) continue;
    if (r.list) {
      if (r.list.length !== cnt) continue;
      const left = grid.filter(Boolean).slice();
      let ok = true;
      for (const need of r.list) { const i = left.findIndex(id => keyMatch(need, id)); if (i < 0) { ok = false; break; } left.splice(i, 1); }
      if (ok) return r;
      continue;
    }
    const rh = r.shape.length, rw = Math.max(...r.shape.map(s => s.length));
    if (rh !== gh || rw !== gw) continue;
    for (const mirror of [false, true]) {
      let ok = true;
      for (let y = 0; y < rh && ok; y++) for (let x = 0; x < rw && ok; x++) {
        const sx = mirror ? rw - 1 - x : x;
        const ch = r.shape[y][sx] || ' ';
        const id = grid[(y0 + y) * w + x0 + x];
        if (ch === ' ') { if (id) ok = false; }
        else if (!id || !keyMatch(r.key[ch], id)) ok = false;
      }
      if (ok) return r;
    }
  }
  return null;
}
// 配方書用：配方需要的材料數量
function recipeNeeds(r) {
  const need = [];
  const add = k => { const f = need.find(n => JSON.stringify(n.k) === JSON.stringify(k)); if (f) f.n++; else need.push({ k, n: 1 }); };
  if (r.list) r.list.forEach(add);
  else for (const row of r.shape) for (const ch of row) if (ch !== ' ') add(r.key[ch]);
  return need;
}
function recipeSize(r) { return r.list ? (r.list.length <= 4 ? 2 : 3) : Math.max(r.shape.length, ...r.shape.map(s => s.length)); }

// ===================== 熔爐 =====================
const SMELT = {
  iron_ore: 'iron_ingot', gold_ore: 'gold_ingot', sand: 'glass', cobblestone: 'stone', oak_log: 'charcoal', birch_log: 'charcoal',
  porkchop: 'cooked_porkchop', beef: 'cooked_beef', mutton: 'cooked_mutton', chicken: 'cooked_chicken', cactus: 'ice', netherrack: 'nether_bricks',
};
const SMELT_GUN = { iron_ingot: 'steel_ingot' };
function smeltResult(id, gunMode) { return (gunMode && SMELT_GUN[id]) || SMELT[id] || null; }
function fuelValue(id) {
  const D = IT[id]; if (!D) return 0;
  if (D.fuel) return D.fuel;
  if (PLANKS.includes(id) || LOGS.includes(id) || id === 'crafting_table' || id === 'chest') return 15;
  if (id === 'stick') return 5;
  if (D.tool && D.mat === 'wood') return 10;
  return 0;
}
const SMELT_TIME = 8;

// ===================== 戰利品箱 =====================
function rollLoot(kind, rng, gunMode) {
  const out = [];
  const add = (id, a, b) => { if (!IT[id]) return; out.push(newStack(id, a + Math.floor(rng() * (b - a + 1)))); };
  const pool = {
    dungeon: [['bread', 1, 3], ['iron_ingot', 1, 5], ['gold_ingot', 1, 3], ['gunpowder', 1, 4], ['string', 1, 4], ['bone', 1, 5], ['rotten_flesh', 1, 6], ['apple', 1, 3], ['coal', 2, 8], ['diamond', 1, 2], ['golden_apple', 1, 1], ['iron_pickaxe', 1, 1]],
    stronghold: [['ender_pearl', 1, 3], ['iron_ingot', 1, 5], ['gold_ingot', 1, 3], ['apple', 1, 3], ['iron_sword', 1, 1], ['iron_chestplate', 1, 1], ['diamond', 1, 3], ['golden_apple', 1, 1]],
    bastion: [['gold_ingot', 3, 9], ['gold_block', 1, 2], ['golden_apple', 1, 1], ['diamond', 1, 3], ['iron_ingot', 2, 6], ['golden_chestplate', 1, 1], ['golden_helmet', 1, 1], ['ender_pearl', 1, 2], ['obsidian', 2, 5], ['arrow', 4, 12]],
    fortress: [['gold_ingot', 1, 4], ['iron_ingot', 1, 5], ['diamond', 1, 3], ['obsidian', 2, 4], ['flint_and_steel', 1, 1], ['golden_chestplate', 1, 1]],
  }[kind] || [];
  const n = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) { const p = pool[Math.floor(rng() * pool.length)]; let id = p[0]; if (gunMode && IT[id] && IT[id].noGun) id = 'steel_ingot'; if (!gunMode && IT[id] && IT[id].gunOnly) continue; add(id, p[1], p[2]); }
  if (gunMode) {
    if (rng() < 0.6) add('steel_ingot', 2, 6);
    if (rng() < 0.35) add(rng() < 0.5 ? 'mag_pistol' : 'mag_rifle', 1, 3);
    if (rng() < (kind === 'fortress' ? 0.35 : 0.2)) add('barrett_template', 1, 1);
    if (rng() < (kind === 'fortress' ? 0.35 : 0.2)) add('rpg_template', 1, 1);
  }
  return out;
}
