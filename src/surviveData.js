'use strict';

// 《逃离绝命岛》(Survive: Escape from Atlantis · 30周年官方版规格)
// 13 行 × 13/12 列尖顶六角格棋盘（共 163 格：40 块岛屿 + 119 块海域 + 4 座四角安全岛）
// 岛屿外缘至四角安全岛均为严格对称的 5 格海距，完整还原官方远洋逃生与海怪追击体验

const BOARD_ROWS = 13;

// 4 座四角安全岛
const SAFE_ISLAND_COORDS = [
  { col: 0, row: 0, name: '西北安全岛', short: '西北' },
  { col: 12, row: 0, name: '东北安全岛', short: '东北' },
  { col: 0, row: 12, name: '西南安全岛', short: '西南' },
  { col: 12, row: 12, name: '东南安全岛', short: '东南' },
];

// 5 条初始海蛇位置（官方规则：1 条在中央海湾，4 条分别巡游于四角航道）
const INITIAL_SERPENT_COORDS = [
  { col: 6, row: 6 },
  { col: 2, row: 1 },
  { col: 9, row: 1 },
  { col: 2, row: 11 },
  { col: 9, row: 11 },
];

// 40 块对称亚特兰蒂斯岛屿格（4 + 7 + 6 + 6 + 6 + 7 + 4 = 40，中心 (6,6) 为中央海蛇海湾）
const LAND_ROW_COLS = {
  3: [4, 5, 6, 7],
  4: [3, 4, 5, 6, 7, 8, 9],
  5: [3, 4, 5, 6, 7, 8],
  6: [3, 4, 5, 7, 8, 9],
  7: [3, 4, 5, 6, 7, 8],
  8: [3, 4, 5, 6, 7, 8, 9],
  9: [4, 5, 6, 7],
};

// 每位玩家 10 名探险者官方分值分布（总计 28 分）
const EXPLORER_VALUES = [6, 5, 4, 3, 3, 2, 2, 1, 1, 1];

// 玩家配色
const PLAYER_COLORS = [
  { id: 'amber',   name: '琥珀金', hex: '#f59e0b', dark: '#78350f' },
  { id: 'crimson', name: '珊瑚红', hex: '#f43f5e', dark: '#881337' },
  { id: 'violet',  name: '星耀紫', hex: '#a855f7', dark: '#4c1d95' },
  { id: 'lime',    name: '翡翠青', hex: '#10b981', dark: '#064e3b' },
];

// 地形层级（沉没严格顺序：beach -> forest -> mountain）
const TERRAIN_TIERS = ['beach', 'forest', 'mountain'];
const TERRAIN_META = {
  beach:    { id: 'beach',    name: '沙滩', tier: 1 },
  forest:   { id: 'forest',   name: '森林', tier: 2 },
  mountain: { id: 'mountain', name: '山脉', tier: 3 },
};

// 海怪速度与配件池上限（严格对齐官方 30 周年版：海蛇 1 格 / 鲨鱼 2 格 / 鲸鱼 3 格）
const CREATURE_META = {
  shark:   { id: 'shark',   name: '鲨鱼', maxSteps: 2, poolLimit: 6, desc: '最多移 2 格，吞噬同格所有游泳者（不伤船）' },
  whale:   { id: 'whale',   name: '鲸鱼', maxSteps: 3, poolLimit: 5, desc: '最多移 3 格，撞翻同格船只使乘员落水（不伤人）' },
  serpent: { id: 'serpent', name: '海蛇', maxSteps: 1, poolLimit: 5, desc: '最多移 1 格，摧毁船只并吞噬全部探险者' },
};

// 板块背面效果定义（绿色即时 / 红色手牌行动与自动防御）
const TILE_EFFECTS = {
  volcano:               { id: 'volcano',               kind: 'instant', name: '火山爆发',   desc: '火山瞬间喷发，游戏立刻结束并公开结算已获救探险者总分！' },
  whirlpool:             { id: 'whirlpool',             kind: 'instant', name: '大漩涡',     desc: '吞噬该格及相邻所有海域格内的船只、探险者与海怪！' },
  spawn_shark:           { id: 'spawn_shark',           kind: 'instant', name: '鲨鱼出没',   desc: '在沉没格生成 1 条鲨鱼，立刻吞噬该格游泳者。' },
  spawn_whale:           { id: 'spawn_whale',           kind: 'instant', name: '鲸鱼现身',   desc: '在沉没格生成 1 头鲸鱼，撞翻同格船只。' },
  spawn_boat:            { id: 'spawn_boat',            kind: 'instant', name: '发现救生船', desc: '在沉没格生成 1 艘空船，格内最多 3 名落水者顺势登船。' },
  action_dolphin:        { id: 'action_dolphin',        kind: 'hand',    name: '海豚护送',   desc: '回合开始使用：本回合游泳者最多可游 3 格且额外 +3 步移动力！' },
  action_wind:           { id: 'action_wind',           kind: 'hand',    name: '顺风扬帆',   desc: '回合开始使用：本回合额外获得 +3 步移动力，助力船只远航！' },
  action_relocate_shark: { id: 'action_relocate_shark', kind: 'hand',    name: '驱离鲨鱼',   desc: '回合开始使用：将场上任意 1 条鲨鱼传送至任意无人的空海域格。' },
  action_relocate_whale: { id: 'action_relocate_whale', kind: 'hand',    name: '驱离鲸鱼',   desc: '回合开始使用：将场上任意 1 头鲸鱼传送至任意无人的空海域格。' },
  def_shark:             { id: 'def_shark',             kind: 'defense', name: '屠鲨防具',   desc: '暗藏手中自动生效：鲨鱼袭击己方游泳者时自动击杀该鲨鱼并救人！' },
  def_whale:             { id: 'def_whale',             kind: 'defense', name: '防鲸护盾',   desc: '暗藏手中自动生效：鲸鱼撞击己方所在船只时自动抵挡并驱走鲸鱼！' },
};

// 40 块岛屿地形背面配比（16 沙滩 + 16 森林 + 8 山脉 = 40，山脉必含 1 火山）
const TERRAIN_DECK_SPEC = {
  beach: [
    'spawn_boat',
    'spawn_shark', 'spawn_shark', 'spawn_shark',
    'spawn_whale', 'spawn_whale', 'spawn_whale',
    'action_dolphin', 'action_dolphin', 'action_dolphin',
    'action_wind', 'action_wind',
    'action_relocate_shark',
    'action_relocate_whale',
    'def_shark',
    'def_whale',
  ],
  forest: [
    'spawn_boat', 'spawn_boat', 'spawn_boat',
    'spawn_shark', 'spawn_shark',
    'spawn_whale', 'spawn_whale',
    'whirlpool', 'whirlpool',
    'action_dolphin', 'action_dolphin',
    'action_wind', 'action_wind',
    'action_relocate_shark',
    'action_relocate_whale',
    'def_whale',
  ],
  mountain: [
    'volcano',
    'whirlpool', 'whirlpool', 'whirlpool',
    'spawn_shark', 'spawn_shark',
    'spawn_whale',
    'def_shark',
  ],
};

function offsetToAxial(col, row) {
  const q = col - Math.floor(row / 2);
  const r = row;
  return { q, r };
}

function hexId(col, row) {
  return `${col}_${row}`;
}

function hexDistanceAxial(a, b) {
  return (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
}

const AXIAL_DIRS = [
  [1, 0], [1, -1], [0, -1],
  [-1, 0], [-1, 1], [0, 1],
];

function buildBoardTopology() {
  const hexes = {};
  const byAxial = new Map();
  const safeMap = new Map(SAFE_ISLAND_COORDS.map((c) => [hexId(c.col, c.row), c]));
  const landIds = [];
  const seaIds = [];
  const safeIds = [];

  for (let row = 0; row < BOARD_ROWS; row++) {
    const maxCols = row % 2 === 0 ? 13 : 12;
    for (let col = 0; col < maxCols; col++) {
      const id = hexId(col, row);
      const { q, r } = offsetToAxial(col, row);
      const safeInfo = safeMap.get(id);
      const isLand = Boolean(LAND_ROW_COLS[row] && LAND_ROW_COLS[row].includes(col));
      const baseType = safeInfo ? 'safe' : isLand ? 'land' : 'sea';
      const node = {
        id,
        col,
        row,
        q,
        r,
        baseType,
        safeName: safeInfo ? safeInfo.name : null,
        safeShort: safeInfo ? safeInfo.short : null,
        isReef: false,
        neighbors: [],
      };
      hexes[id] = node;
      byAxial.set(`${q},${r}`, id);
      if (baseType === 'land') landIds.push(id);
      else if (baseType === 'safe') safeIds.push(id);
      else seaIds.push(id);
    }
  }

  for (const node of Object.values(hexes)) {
    for (const [dq, dr] of AXIAL_DIRS) {
      const nb = byAxial.get(`${node.q + dq},${node.r + dr}`);
      if (nb) node.neighbors.push(nb);
    }
  }

  // 标记紧邻四角安全岛的「珊瑚登岸格」（对应官方粉色登岸海域）
  for (const sId of safeIds) {
    for (const nb of hexes[sId].neighbors) {
      if (hexes[nb].baseType === 'sea') hexes[nb].isReef = true;
    }
  }

  return { hexes, landIds, seaIds, safeIds };
}

const BOARD_TOPOLOGY = buildBoardTopology();

module.exports = {
  BOARD_ROWS,
  SAFE_ISLAND_COORDS,
  INITIAL_SERPENT_COORDS,
  EXPLORER_VALUES,
  PLAYER_COLORS,
  TERRAIN_TIERS,
  TERRAIN_META,
  CREATURE_META,
  TILE_EFFECTS,
  TERRAIN_DECK_SPEC,
  BOARD_TOPOLOGY,
  hexId,
  hexDistanceAxial,
};
