'use strict';
// ===================== 方塊定義 =====================
// render: cube | cross（花草）| torch | bed | cactus | frame | liquid
// pass: 0 不透明／鏤空（leaves、glass），1 半透明混合（水、冰、傳送門）
const BL = {};
const BINFO = [];
function defB(key, zh, o) {
  const id = BINFO.length;
  const info = Object.assign({
    id, key, zh, solid: true, opaque: true, pass: 0, cutout: false, hard: 1, tool: null, tier: 0, drop: key,
    light: 0, render: 'cube', h: 1, tex: null, liquid: false, replace: false, flammable: false, blast: 3, dir: false, cullSame: false,
  }, o || {});
  const t = info.tex || key;
  info.tex = typeof t === 'string' ? { top: t, side: t, bottom: t } : Object.assign({}, t, { bottom: t.bottom || t.top });
  BL[key] = id; BINFO[id] = info;
  return id;
}
defB('air', '空氣', { solid: false, opaque: false, hard: 0, drop: null, replace: true, tex: 'stone' });
defB('grass', '草地', { hard: 0.6, tool: 'shovel', drop: 'dirt', tex: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' } });
defB('dirt', '泥土', { hard: 0.5, tool: 'shovel' });
defB('stone', '石頭', { hard: 1.5, tool: 'pick', tier: 1, drop: 'cobblestone', blast: 6 });
defB('cobblestone', '鵝卵石', { hard: 2, tool: 'pick', tier: 1, tex: 'cobble', blast: 6 });
defB('mossy_cobblestone', '青苔鵝卵石', { hard: 2, tool: 'pick', tier: 1, tex: 'mossy_cobble', blast: 6 });
defB('bedrock', '基岩', { hard: -1, drop: null, blast: 1e9 });
defB('sand', '沙子', { hard: 0.5, tool: 'shovel' });
defB('sandstone', '砂岩', { hard: 0.8, tool: 'pick', tier: 1, tex: { top: 'sandstone_top', side: 'sandstone_side' } });
defB('gravel', '礫石', { hard: 0.6, tool: 'shovel' });
defB('oak_log', '橡木原木', { hard: 2, tool: 'axe', flammable: true, tex: { top: 'oak_log_top', side: 'oak_log' } });
defB('birch_log', '樺木原木', { hard: 2, tool: 'axe', flammable: true, tex: { top: 'birch_log_top', side: 'birch_log' } });
defB('oak_planks', '橡木木材', { hard: 2, tool: 'axe', flammable: true });
defB('birch_planks', '樺木木材', { hard: 2, tool: 'axe', flammable: true });
defB('oak_leaves', '橡樹樹葉', { hard: 0.2, tool: 'hoe', opaque: false, cutout: true, drop: null, flammable: true, blast: 0.2, cullSame: true });
defB('birch_leaves', '樺樹樹葉', { hard: 0.2, tool: 'hoe', opaque: false, cutout: true, drop: null, flammable: true, blast: 0.2, cullSame: true });
defB('glass', '玻璃', { hard: 0.3, opaque: false, cutout: true, drop: null, cullSame: true, blast: 0.3 });
defB('coal_ore', '煤礦', { hard: 3, tool: 'pick', tier: 1, drop: 'coal' });
defB('iron_ore', '鐵礦', { hard: 3, tool: 'pick', tier: 2 });
defB('gold_ore', '金礦', { hard: 3, tool: 'pick', tier: 3 });
defB('redstone_ore', '紅石礦', { hard: 3, tool: 'pick', tier: 3, drop: 'redstone' });
defB('diamond_ore', '鑽石礦', { hard: 3, tool: 'pick', tier: 3, drop: 'diamond' });
defB('water', '水', { solid: false, opaque: false, pass: 1, liquid: true, replace: true, hard: -1, drop: null, render: 'liquid', cullSame: true, blast: 100 });
defB('lava', '岩漿', { solid: false, opaque: false, liquid: true, replace: true, hard: -1, drop: null, render: 'liquid', light: 0.9, cullSame: true, blast: 100 });
defB('obsidian', '黑曜石', { hard: 50, tool: 'pick', tier: 4, blast: 1200 });
defB('crafting_table', '工作台', { hard: 2.5, tool: 'axe', flammable: true, tex: { top: 'crafting_top', side: 'crafting_side', bottom: 'oak_planks' } });
defB('furnace', '熔爐', { hard: 3.5, tool: 'pick', tier: 1, dir: true, tex: { top: 'furnace_top', side: 'furnace_side', front: 'furnace_front' } });
defB('lit_furnace', '熔爐', { hard: 3.5, tool: 'pick', tier: 1, dir: true, light: 0.8, drop: 'furnace', tex: { top: 'furnace_top', side: 'furnace_side', front: 'furnace_front_on' } });
defB('chest', '箱子', { hard: 2.5, tool: 'axe', dir: true, tex: { top: 'chest_top', side: 'chest_side', front: 'chest_front' } });
defB('torch', '火把', { solid: false, opaque: false, cutout: true, hard: 0, render: 'torch', light: 0.95, blast: 0 });
defB('tnt', 'TNT', { hard: 0, tex: { top: 'tnt_top', side: 'tnt_side' }, blast: 0 });
defB('cactus', '仙人掌', { hard: 0.4, opaque: false, cutout: true, render: 'cactus', tex: { top: 'cactus_top', side: 'cactus_side' } });
defB('snowy_grass', '雪地', { hard: 0.6, tool: 'shovel', drop: 'dirt', tex: { top: 'snow', side: 'snow_side', bottom: 'dirt' } });
defB('snow', '雪塊', { hard: 0.2, tool: 'shovel' });
defB('ice', '冰', { hard: 0.5, tool: 'pick', opaque: false, pass: 1, drop: null, cullSame: true });
defB('stone_bricks', '石磚', { hard: 1.5, tool: 'pick', tier: 1, blast: 6 });
defB('mossy_stone_bricks', '青苔石磚', { hard: 1.5, tool: 'pick', tier: 1, blast: 6 });
defB('end_portal_frame', '終界傳送門框架', { hard: -1, h: 0.8125, render: 'frame', drop: null, blast: 1e9, tex: { top: 'end_frame_top', side: 'end_frame_side', bottom: 'end_stone' } });
defB('end_portal_frame_eye', '終界傳送門框架', { hard: -1, h: 0.8125, render: 'frame', drop: null, blast: 1e9, light: 0.1, tex: { top: 'end_frame_eye', side: 'end_frame_side', bottom: 'end_stone' } });
defB('end_portal', '終界傳送門', { solid: false, opaque: false, hard: -1, drop: null, light: 1, blast: 1e9, h: 0.75, render: 'frame', tex: 'end_portal', cullSame: true });
defB('nether_portal', '地獄傳送門', { solid: false, opaque: false, pass: 1, hard: -1, drop: null, light: 0.7, blast: 0, tex: 'portal', cullSame: true });
defB('netherrack', '地獄岩', { hard: 0.4, tool: 'pick', tier: 1 });
defB('nether_bricks', '地獄磚', { hard: 2, tool: 'pick', tier: 1, blast: 6 });
defB('soul_sand', '靈魂沙', { hard: 0.5, tool: 'shovel', h: 0.875 });
defB('glowstone', '螢石', { hard: 0.3, light: 1, drop: 'glowstone_dust' });
defB('nether_quartz_ore', '地獄石英礦', { hard: 3, tool: 'pick', tier: 1, drop: 'quartz', tex: 'quartz_ore' });
defB('end_stone', '終界石', { hard: 3, tool: 'pick', tier: 1, blast: 9 });
defB('wool', '羊毛', { hard: 0.8, flammable: true });
defB('iron_block', '鐵磚', { hard: 5, tool: 'pick', tier: 2, blast: 6 });
defB('gold_block', '金磚', { hard: 3, tool: 'pick', tier: 3, blast: 6 });
defB('diamond_block', '鑽石磚', { hard: 5, tool: 'pick', tier: 3, blast: 6 });
defB('steel_block', '鋼磚', { hard: 5, tool: 'pick', tier: 2, blast: 8 });
defB('smithing_table', '鍛造台', { hard: 2.5, tool: 'axe', tex: { top: 'smithing_top', side: 'smithing_side', bottom: 'oak_planks' } });
defB('bed', '床', { hard: 0.2, h: 0.5625, opaque: false, render: 'bed', dir: true, tex: { top: 'bed_top_foot', side: 'bed_side', bottom: 'oak_planks' } });
defB('tall_grass', '草', { solid: false, opaque: false, cutout: true, hard: 0, render: 'cross', drop: null, replace: true, blast: 0 });
defB('poppy', '罌粟花', { solid: false, opaque: false, cutout: true, hard: 0, render: 'cross', tex: 'flower_red', blast: 0 });
defB('dandelion', '蒲公英', { solid: false, opaque: false, cutout: true, hard: 0, render: 'cross', tex: 'flower_yellow', blast: 0 });
defB('dead_bush', '枯灌木', { solid: false, opaque: false, cutout: true, hard: 0, render: 'cross', drop: 'stick', replace: true, blast: 0 });
defB('dragon_egg', '龍蛋', { hard: 3, opaque: false, h: 1, blast: 1e9 });
defB('fire', '火', { solid: false, opaque: false, cutout: true, hard: 0, render: 'cross', drop: null, replace: true, light: 0.9, tex: 'lava', blast: 0 });

// 城市方塊
defB('asphalt', '柏油路', { hard: 1.5, tool: 'pick', blast: 6 });
defB('road_line', '道路標線', { hard: 1.5, tool: 'pick', drop: 'asphalt', blast: 6 });
defB('road_white', '白色標線', { hard: 1.5, tool: 'pick', drop: 'asphalt', blast: 6 });
defB('sidewalk', '人行道', { hard: 1.5, tool: 'pick', blast: 6 });
defB('concrete', '水泥', { hard: 1.8, tool: 'pick', blast: 6 });
defB('white_concrete', '白色水泥', { hard: 1.8, tool: 'pick', blast: 6 });
defB('red_concrete', '紅色水泥', { hard: 1.8, tool: 'pick', blast: 6 });
defB('blue_concrete', '藍色水泥', { hard: 1.8, tool: 'pick', blast: 6 });
defB('bricks', '紅磚', { hard: 2, tool: 'pick', blast: 6 });
defB('roof', '屋頂', { hard: 1.5, tool: 'pick', blast: 6 });
defB('metal', '鐵板', { hard: 3, tool: 'pick', blast: 8 });
defB('lamp', '路燈', { hard: 0.3, light: 1, blast: 1 });
defB('helipad', '停機坪', { hard: 1.8, tool: 'pick', drop: 'white_concrete', blast: 6 });
defB('blackstone', '黑石', { hard: 1.5, tool: 'pick', tier: 1, blast: 6 });
defB('blackstone_bricks', '磨製黑石磚', { hard: 1.5, tool: 'pick', tier: 1, blast: 6 });
defB('gilded_blackstone', '鍍金黑石', { hard: 1.5, tool: 'pick', tier: 1, blast: 6, drop: 'gold_ingot' });
const B_AIR = 0, B_WATER = BL.water, B_LAVA = BL.lava;
const isSolid = id => BINFO[id].solid;
const isOpaque = id => BINFO[id].opaque;

// 破壞時間（秒）：類似 Minecraft 的公式
const TOOL_SPEED = { wood: 2, stone: 4, iron: 6, diamond: 8, gold: 12 };
const TOOL_TIER = { wood: 1, gold: 1, stone: 2, iron: 3, diamond: 4 };
function breakInfo(bid, held, creative) {
  const info = BINFO[bid];
  if (creative) return { time: 0, drop: false };
  if (info.hard < 0) return { time: Infinity, drop: false };
  if (info.hard === 0) return { time: 0.05, drop: true };
  const D = held && IT[held.id];
  const right = D && D.tool && (D.tool === info.tool || (D.tool === 'sword' && info.key === 'cobweb'));
  const tier = right ? TOOL_TIER[D.mat] : 0;
  const canHarvest = !info.tier || tier >= info.tier;
  let speed = right ? TOOL_SPEED[D.mat] : 1;
  if (D && D.tool === 'sword' && (info.tool === 'hoe' || info.key.includes('leaves'))) speed = 1.5;
  if (info.tool === 'hoe') { speed = D && D.tool === 'shears' ? 15 : 1; }
  let time = info.hard * (canHarvest ? 1.5 : 5) / speed;
  return { time: Math.max(0.05, time), drop: canHarvest };
}
