'use strict';

// 《逃离绝命岛》(Survive: Escape from Atlantis) 棋盘几何与配件数据
// 采用 odd-r 尖顶六角格坐标系（9 行 × 11/10 列，共 95 格：40 块海岛 + 51 块海域 + 4 座四角安全岛）

const BOARD_ROWS = 9;

// 4 座四角安全岛
const SAFE_ISLAND_COORDS = [
  { col: 0, row: 0, name: '西北安全岛' },
  { col: 10, row: 0, name: '东北安全岛' },
  { col: 0, row: 8, name: '西南安全岛' },
  { col: 10, row: 8, name: '东南安全岛' },
];

// 5 条初始海蛇位置（中央海湾 + 四向航道）
const INITIAL_SERPENT_COORDS = [
  { col: 5, row: 4 },
  { col: 5, row: 0 },
  { col: 5, row: 8 },
  { col: 0, row: 4 },
  { col: 10, row: 4 },
];

// 40 块经典对称亚特兰蒂斯岛屿格（4 + 7 + 6 + 6 + 6 + 7 + 4 = 40，中心 (5,4) 为中央海湾）
const LAND_ROW_COLS = {
  1: [3, 4, 5, 6],
  2: [2, 3, 4, 5, 6, 7, 8],
  3: [2, 3, 4, 5, 6, 7],
  4: [2, 3, 4, 6, 7, 8],
  5: [2, 3, 4, 5, 6, 7],
  6: [2, 3, 4, 5, 6, 7, 8],
  7: [3, 4, 5, 6],
};

// 每位玩家 10 名探险者官方分值分布（总计 28 分）
const EXPLORER_VALUES = [1, 1, 1, 2, 2, 3, 3, 4, 5, 6];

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

// 海怪速度与名称（对齐官方 30 周年版：鲨鱼 2 格、鲸鱼 3 格、海蛇 1 格）
const CREATURE_META = {
  shark:   { id: 'shark',   name: '鲨鱼', maxSteps: 2, poolLimit: 6, desc: '吃掉同格所有游泳者（不伤船）' },
  whale:   { id: 'whale',   name: '鲸鱼', maxSteps: 3, poolLimit: 5, desc: '撞翻同格船只使乘员落水（不伤人）' },
  serpent: { id: 'serpent', name: '海蛇', maxSteps: 1, poolLimit: 5, desc: '摧毁船只并吞噬全部探险者' },
};

// 板块背面效果定义
const TILE_EFFECTS = {
  volcano:         { id: 'volcano',         kind: 'instant', name: '火山爆发',   desc: '火山瞬间喷发，游戏立刻结束并结算已获救探险者得分！' },
  whirlpool:       { id: 'whirlpool',       kind: 'instant', name: '大漩涡',     desc: '吞噬该格及相邻所有海域内的船只、探险者与海怪！' },
  spawn_shark:     { id: 'spawn_shark',     kind: 'instant', name: '鲨鱼出没',   desc: '在沉没格生成 1 条鲨鱼，立刻吞噬该格游泳者。' },
  spawn_whale:     { id: 'spawn_whale',     kind: 'instant', name: '鲸鱼现身',   desc: '在沉没格生成 1 头鲸鱼，撞翻同格船只。' },
  spawn_boat:      { id: 'spawn_boat',      kind: 'instant', name: '发现救生船', desc: '在沉没格生成 1 艘空船，格内落水者自动登船（最多3人）。' },
  action_dolphin:  { id: 'action_dolphin',  kind: 'hand',    name: '海豚护送',   desc: '移动阶段使用：立即额外获得 +3 步移动力！' },
  action_wind:     { id: 'action_wind',     kind: 'hand',    name: '顺风扬帆',   desc: '移动阶段使用：立即额外获得 +2 步移动力，且己方游泳者本回合可多游 1 步！' },
  action_shark:    { id: 'action_shark',    kind: 'hand',    name: '驱使鲨鱼',   desc: '移动阶段使用：挑选场上 1 条鲨鱼移至任意空/有游泳者的相邻海域（最多 2 格）。' },
  action_whale:    { id: 'action_whale',    kind: 'hand',    name: '驱使鲸鱼',   desc: '移动阶段使用：挑选场上 1 头鲸鱼移至任意海域格（最多 3 格）。' },
  action_relocate: { id: 'action_relocate', kind: 'hand',    name: '海怪退散',   desc: '移动阶段使用：把场上任意 1 只海怪传送至任意无人的空海域格。' },
};

// 40 块岛屿地形背面配比（16 沙滩 + 16 森林 + 8 山脉 = 40，其中山脉必含 1 火山）
const TERRAIN_DECK_SPEC = {
  beach: [
    'spawn_boat',
    'spawn_shark', 'spawn_shark', 'spawn_shark',
    'spawn_whale', 'spawn_whale', 'spawn_whale',
    'action_dolphin', 'action_dolphin', 'action_dolphin',
    'action_wind', 'action_wind',
    'action_shark', 'action_shark',
    'action_whale', 'action_whale',
  ],
  forest: [
    'spawn_boat', 'spawn_boat', 'spawn_boat',
    'spawn_shark', 'spawn_shark',
    'spawn_whale', 'spawn_whale',
    'whirlpool', 'whirlpool',
    'action_dolphin', 'action_dolphin',
    'action_wind', 'action_wind',
    'action_shark', 'action_shark',
    'action_whale',
  ],
  mountain: [
    'volcano',
    'whirlpool', 'whirlpool', 'whirlpool',
    'spawn_shark', 'spawn_shark',
    'spawn_whale',
    'action_relocate',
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
  const safeSet = new Set(SAFE_ISLAND_COORDS.map((c) => hexId(c.col, c.row)));
  const safeNameMap = new Map(SAFE_ISLAND_COORDS.map((c) => [hexId(c.col, c.row), c.name]));
  const landIds = [];
  const seaIds = [];
  const safeIds = [];

  for (let row = 0; row < BOARD_ROWS; row++) {
    const maxCols = row % 2 === 0 ? 11 : 10;
    for (let col = 0; col < maxCols; col++) {
      const id = hexId(col, row);
      const { q, r } = offsetToAxial(col, row);
      const isSafe = safeSet.has(id);
      const isLand = Boolean(LAND_ROW_COLS[row] && LAND_ROW_COLS[row].includes(col));
      const baseType = isSafe ? 'safe' : isLand ? 'land' : 'sea';
      const node = {
        id,
        col,
        row,
        q,
        r,
        baseType,
        safeName: safeNameMap.get(id) || null,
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
