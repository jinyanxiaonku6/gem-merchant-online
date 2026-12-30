'use strict';

const TILE_COLORS = ['blue', 'yellow', 'red', 'black', 'teal'];

const TILE_META = {
  blue:   { id: 'blue',   name: '钴蓝' },
  yellow: { id: 'yellow', name: '暖黄' },
  red:    { id: 'red',    name: '朱红' },
  black:  { id: 'black',  name: '墨黑' },
  teal:   { id: 'teal',   name: '青绿' },
};

// 官方标准 5×5 花砖墙拉丁方阵配色
const WALL_PATTERN = [
  ['blue',   'yellow', 'red',    'black',  'teal'],
  ['teal',   'blue',   'yellow', 'red',    'black'],
  ['black',  'teal',   'blue',   'yellow', 'red'],
  ['red',    'black',  'teal',   'blue',   'yellow'],
  ['yellow', 'red',    'black',  'teal',   'blue'],
];

const FLOOR_PENALTIES = [-1, -1, -2, -2, -2, -3, -3];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function addLog(game, type, text) {
  const entry = { id: game.nextLogId++, round: game.round, type, text, at: Date.now() };
  game.log.push(entry);
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
  game.lastAction = entry;
}

function buildBag() {
  const bag = [];
  for (const c of TILE_COLORS) {
    for (let i = 0; i < 20; i++) bag.push(c);
  }
  return shuffle(bag);
}

function drawTile(game) {
  if (game.bag.length === 0) {
    if (game.lid.length === 0) return null;
    game.bag = shuffle(game.lid);
    game.lid = [];
  }
  return game.bag.pop();
}

function factoryCountForPlayers(n) {
  return n === 2 ? 5 : n === 3 ? 7 : 9;
}

function refillFactories(game) {
  const fCount = factoryCountForPlayers(game.players.length);
  game.factories = [];
  for (let i = 0; i < fCount; i++) {
    const f = [];
    for (let k = 0; k < 4; k++) {
      const t = drawTile(game);
      if (t) f.push(t);
    }
    game.factories.push(f);
  }
  game.center = [];
  game.centerHasFirstToken = true;
}

function createPlayerBoard() {
  return {
    lines: [0, 1, 2, 3, 4].map((row) => ({
      row,
      capacity: row + 1,
      color: null,
      count: 0,
    })),
    wall: Array.from({ length: 5 }, () => Array(5).fill(false)),
    floor: [], // array of color or 'first'
  };
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 4) {
    throw new Error('游戏人数必须为 2 至 4 人');
  }
  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    score: 0,
    bonusPoints: 0,
    completedRows: 0,
    completedCols: 0,
    completedColors: 0,
    ...createPlayerBoard(),
  }));

  const game = {
    gameType: 'azul',
    startedAt: Date.now(),
    round: 1,
    phase: 'drafting', // 'drafting' | 'finished'
    currentPlayerIndex: 0,
    nextFirstPlayerIndex: 0,
    bag: buildBag(),
    lid: [],
    factories: [],
    center: [],
    centerHasFirstToken: true,
    players,
    winners: [],
    rankings: [],
    lastRoundScoreNote: null,
    lastAction: null,
    log: [
      {
        id: 1,
        round: 1,
        type: 'system',
        text: `花砖物语开局！${players.length} 位匠人，共 ${factoryCountForPlayers(players.length)} 个工坊盘，由 ${players[0].name} 先手挑砖。`,
        at: Date.now(),
      },
    ],
    nextLogId: 2,
  };

  refillFactories(game);
  return game;
}

function canPlaceOnLine(player, row, color) {
  if (row === -1) return true; // 地板随时可放
  if (!Number.isInteger(row) || row < 0 || row > 4) return false;
  const line = player.lines[row];
  if (line.count >= line.capacity) return false;
  if (line.color !== null && line.color !== color) return false;
  const colIdx = WALL_PATTERN[row].indexOf(color);
  if (colIdx === -1) return false;
  if (player.wall[row][colIdx]) return false; // 墙面同行已有该色
  return true;
}

function previewPlacement(player, source, color, row) {
  // 计算能放到图案行多少、溢出地板多少
  let takeCount = 0;
  if (source === 'center') {
    takeCount = 0; // 由调用方传精确 count 或前端计算
  }
  if (row === -1) {
    return { placed: 0, overflow: takeCount };
  }
  const space = player.lines[row].capacity - player.lines[row].count;
  return { placed: Math.min(space, takeCount), overflow: Math.max(0, takeCount - space) };
}

function scorePlacedTile(wall, row, col) {
  let h = 1;
  for (let c = col - 1; c >= 0 && wall[row][c]; c--) h++;
  for (let c = col + 1; c < 5 && wall[row][c]; c++) h++;

  let v = 1;
  for (let r = row - 1; r >= 0 && wall[r][col]; r--) v++;
  for (let r = row + 1; r < 5 && wall[r][col]; r++) v++;

  if (h === 1 && v === 1) return 1;
  let pts = 0;
  if (h > 1) pts += h;
  if (v > 1) pts += v;
  return pts;
}

function addFloorTokens(game, player, items) {
  for (const item of items) {
    if (player.floor.length < FLOOR_PENALTIES.length) {
      player.floor.push(item);
    } else if (item !== 'first') {
      game.lid.push(item);
    }
  }
}

function performWallTilingAndScore(game) {
  const notes = [];
  let gameEnding = false;

  for (let pIdx = 0; pIdx < game.players.length; pIdx++) {
    const p = game.players[pIdx];
    let gained = 0;

    for (let r = 0; r < 5; r++) {
      const line = p.lines[r];
      if (line.count === line.capacity && line.color) {
        const col = WALL_PATTERN[r].indexOf(line.color);
        p.wall[r][col] = true;
        gained += scorePlacedTile(p.wall, r, col);
        for (let k = 1; k < line.count; k++) game.lid.push(line.color);
        line.count = 0;
        line.color = null;
      }
    }

    // 地板扣分
    let penalty = 0;
    for (let i = 0; i < p.floor.length; i++) {
      penalty += FLOOR_PENALTIES[i] || 0;
      const item = p.floor[i];
      if (item === 'first') {
        game.nextFirstPlayerIndex = pIdx;
      } else {
        game.lid.push(item);
      }
    }
    p.floor = [];

    const prev = p.score;
    p.score = Math.max(0, p.score + gained + penalty);
    const delta = p.score - prev;
    notes.push(`${p.name}: +${gained}${penalty < 0 ? ` ${penalty}` : ''} (现 ${p.score} 分)`);

    // 是否有一条完整横行触发终局
    for (let r = 0; r < 5; r++) {
      if (p.wall[r].every(Boolean)) gameEnding = true;
    }
  }

  game.lastRoundScoreNote = `第 ${game.round} 轮贴墙计分 · ${notes.join(' | ')}`;
  addLog(game, 'score', game.lastRoundScoreNote);

  if (gameEnding) {
    finalizeGame(game);
    return;
  }

  game.round += 1;
  game.currentPlayerIndex = game.nextFirstPlayerIndex;
  refillFactories(game);

  // 若全部袋子和盖子都彻底空了（极少见），直接结算
  const anyTileLeft = game.factories.some((f) => f.length > 0) || game.center.length > 0;
  if (!anyTileLeft) finalizeGame(game);
}

function finalizeGame(game) {
  game.phase = 'finished';
  for (const p of game.players) {
    let rows = 0;
    let cols = 0;
    let colors = 0;
    for (let r = 0; r < 5; r++) if (p.wall[r].every(Boolean)) rows++;
    for (let c = 0; c < 5; c++) {
      if ([0, 1, 2, 3, 4].every((r) => p.wall[r][c])) cols++;
    }
    for (const color of TILE_COLORS) {
      let cnt = 0;
      for (let r = 0; r < 5; r++) {
        const c = WALL_PATTERN[r].indexOf(color);
        if (p.wall[r][c]) cnt++;
      }
      if (cnt === 5) colors++;
    }
    p.completedRows = rows;
    p.completedCols = cols;
    p.completedColors = colors;
    p.bonusPoints = rows * 2 + cols * 7 + colors * 10;
    p.score += p.bonusPoints;
  }

  const sorted = game.players
    .map((p) => ({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      score: p.score,
      bonusPoints: p.bonusPoints,
      completedRows: p.completedRows,
      completedCols: p.completedCols,
      completedColors: p.completedColors,
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.completedRows - a.completedRows;
    });

  const top = sorted[0];
  let rank = 1;
  sorted.forEach((r, idx) => {
    if (idx > 0 && (r.score !== sorted[idx - 1].score || r.completedRows !== sorted[idx - 1].completedRows)) {
      rank = idx + 1;
    }
    r.rank = rank;
  });

  game.rankings = sorted;
  game.winners = sorted.filter((r) => r.score === top.score && r.completedRows === top.completedRows);
  addLog(game, 'finish', `终局结算！${game.winners.map((w) => w.name).join('、')} 夺冠（${top.score} 分，含终局奖励）！`);
}

function applyAction(game, playerId, action) {
  if (!game || game.phase !== 'drafting') return { ok: false, error: '当前不可操作' };
  const player = game.players[game.currentPlayerIndex];
  if (player.id !== playerId) return { ok: false, error: '尚未轮到你的回合' };

  if (!action || action.type !== 'draft') return { ok: false, error: '无效的拿砖指令' };

  const { source, factoryIndex, color, targetRow } = action;
  if (!TILE_COLORS.includes(color)) return { ok: false, error: '无效的瓷砖颜色' };
  const row = Number(targetRow);
  if (!canPlaceOnLine(player, row, color)) {
    return { ok: false, error: '该图案行无法放置此颜色（已满、异色或墙面已有该色）' };
  }

  let taken = [];
  let tookFirst = false;

  if (source === 'factory') {
    const fIdx = Number(factoryIndex);
    if (!Number.isInteger(fIdx) || fIdx < 0 || fIdx >= game.factories.length) {
      return { ok: false, error: '无效的工坊盘编号' };
    }
    const factory = game.factories[fIdx];
    const matchCount = factory.filter((t) => t === color).length;
    if (matchCount === 0) return { ok: false, error: '该工坊没有此颜色瓷砖' };

    taken = factory.filter((t) => t === color);
    const leftovers = factory.filter((t) => t !== color);
    game.factories[fIdx] = [];
    game.center.push(...leftovers);
  } else if (source === 'center') {
    const matchCount = game.center.filter((t) => t === color).length;
    if (matchCount === 0) return { ok: false, error: '中央池没有此颜色瓷砖' };

    taken = game.center.filter((t) => t === color);
    game.center = game.center.filter((t) => t !== color);
    if (game.centerHasFirstToken) {
      game.centerHasFirstToken = false;
      tookFirst = true;
      addFloorTokens(game, player, ['first']);
    }
  } else {
    return { ok: false, error: '来源必须是工坊或中央池' };
  }

  let overflow = [];
  let placedCount = 0;
  if (row === -1) {
    overflow = taken;
  } else {
    const line = player.lines[row];
    const space = line.capacity - line.count;
    placedCount = Math.min(space, taken.length);
    line.color = color;
    line.count += placedCount;
    if (taken.length > space) {
      overflow = taken.slice(space);
    }
  }
  if (overflow.length > 0) addFloorTokens(game, player, overflow);

  const srcText = source === 'center' ? '中央池' : `${Number(factoryIndex) + 1}号工坊`;
  const rowText = row === -1 ? '直接丢入地板' : `放入第 ${row + 1} 行`;
  const overText = overflow.length > 0 && row !== -1 ? `（溢出 ${overflow.length} 块落地板）` : '';
  const firstText = tookFirst ? ' + 先手标记(-1)' : '';
  addLog(game, 'draft', `${player.name} 从${srcText}拿了 ${taken.length} 块${TILE_META[color].name}${firstText}，${rowText}${overText}。`);

  // 判断本轮是否所有工坊和中央池都拿空
  const roundDone = game.factories.every((f) => f.length === 0) && game.center.length === 0;
  if (roundDone) {
    performWallTilingAndScore(game);
  } else {
    game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
  }
  return { ok: true };
}

function sanitizeStateForPlayer(game, _viewerId) {
  if (!game) return null;
  const active = game.players[game.currentPlayerIndex];
  return {
    gameType: 'azul',
    phase: game.phase,
    round: game.round,
    currentPlayerId: game.phase === 'drafting' && active ? active.id : null,
    bagCount: game.bag.length,
    lidCount: game.lid.length,
    factories: game.factories.map((f) => f.slice()),
    center: game.center.slice(),
    centerHasFirstToken: game.centerHasFirstToken,
    wallPattern: WALL_PATTERN,
    floorPenalties: FLOOR_PENALTIES,
    lastRoundScoreNote: game.lastRoundScoreNote,
    players: game.players.map((p) => ({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      seat: p.seat,
      score: p.score,
      bonusPoints: p.bonusPoints,
      lines: p.lines.map((l) => ({ ...l })),
      wall: p.wall.map((row) => row.slice()),
      floor: p.floor.slice(),
    })),
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-40),
  };
}

module.exports = {
  TILE_COLORS,
  TILE_META,
  WALL_PATTERN,
  FLOOR_PENALTIES,
  createInitialGame,
  applyAction,
  canPlaceOnLine,
  scorePlacedTile,
  previewPlacement,
  sanitizeStateForPlayer,
};
