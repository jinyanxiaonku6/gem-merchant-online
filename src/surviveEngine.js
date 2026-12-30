'use strict';

const {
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
} = require('./surviveData');

const MAX_BOATS_ON_BOARD = 12;
const BOAT_CAPACITY = 3;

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
  if (game.log.length > 70) game.log.splice(0, game.log.length - 70);
  game.lastAction = entry;
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 4) {
    throw new Error('逃离绝命岛支持 2 至 4 人游戏');
  }

  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    color: PLAYER_COLORS[seat % PLAYER_COLORS.length],
    handTiles: [], // 保留在手中的绿色行动板块 { id, effectId }
  }));

  // 1. 生成 40 块地形板块（16沙滩 + 16森林 + 8山脉）随机铺到 40 个岛屿格
  const rawTiles = [];
  let tileSeq = 1;
  for (const terrain of TERRAIN_TIERS) {
    for (const effectId of TERRAIN_DECK_SPEC[terrain]) {
      rawTiles.push({
        tileId: `svt_${tileSeq++}`,
        terrain,
        effectId,
      });
    }
  }
  const shuffledTiles = shuffle(rawTiles);
  const shuffledLandIds = shuffle(BOARD_TOPOLOGY.landIds);
  const tiles = {};
  for (let i = 0; i < shuffledLandIds.length; i++) {
    tiles[shuffledLandIds[i]] = shuffledTiles[i];
  }

  // 2. 放置 5 条初始海蛇
  const creatures = [];
  let creatureSeq = 1;
  const serpentHexSet = new Set();
  for (const c of INITIAL_SERPENT_COORDS) {
    const hId = hexId(c.col, c.row);
    serpentHexSet.add(hId);
    creatures.push({
      id: `cr_${creatureSeq++}`,
      type: 'serpent',
      hexId: hId,
    });
  }

  // 3. 为每位玩家自动在岛屿上分散放置 10 名探险者（1格最多1人，开局零繁琐）
  const explorers = [];
  let expSeq = 1;
  const availableLand = shuffle(BOARD_TOPOLOGY.landIds);
  let landCursor = 0;
  for (const p of players) {
    const vals = shuffle(EXPLORER_VALUES);
    for (const v of vals) {
      const hId = availableLand[landCursor % availableLand.length];
      landCursor++;
      explorers.push({
        id: `ex_${expSeq++}`,
        ownerId: p.id,
        value: v,
        hexId: hId,
        status: 'land', // 'land' | 'swimmer' | 'boat' | 'rescued' | 'dead'
        boatId: null,
      });
    }
  }

  // 4. 为每位玩家在海岸相邻海域放置 2 艘初始空船（避开中央海湾和海蛇格）
  const coastalSea = shuffle(
    BOARD_TOPOLOGY.seaIds.filter((sId) => {
      if (serpentHexSet.has(sId)) return false;
      const node = BOARD_TOPOLOGY.hexes[sId];
      return node.neighbors.some((nb) => Boolean(tiles[nb]));
    })
  );
  const boats = [];
  let boatSeq = 1;
  const boatCountInit = Math.min(players.length * 2, coastalSea.length, MAX_BOATS_ON_BOARD);
  for (let i = 0; i < boatCountInit; i++) {
    boats.push({
      id: `bt_${boatSeq++}`,
      hexId: coastalSea[i],
    });
  }

  const game = {
    gameType: 'survive',
    startedAt: Date.now(),
    round: 1,
    phase: 'move', // 'move' | 'hand_monster' | 'sink' | 'creature' | 'finished'
    currentPlayerIndex: 0,
    movesLeft: 3,
    swimmerMovedCounts: {}, // explorerId -> 本回合已游步数（默认上限1，顺风扬帆可+1）
    swimmerMaxSteps: 1,
    usedHandTileThisTurn: false,
    pendingHandEffect: null, // { tileId, effectId, allowedTypes, maxSteps, anyEmptySea }
    dieResult: null, // 'shark' | 'whale' | 'serpent'
    lastEvent: null, // 最近一次沉岛翻出的背面事件说明
    tiles, // hexId -> { tileId, terrain, effectId }
    explorers,
    boats,
    creatures,
    nextBoatSeq: boatSeq,
    nextCreatureSeq: creatureSeq,
    players,
    winners: [],
    rankings: [],
    lastAction: null,
    log: [],
    nextLogId: 1,
  };

  addLog(
    game,
    'system',
    `逃离绝命岛开局！${players.length} 支探险队已登陆亚特兰蒂斯（40 块岛屿 · 5 条海蛇巡游），由 ${players[0].name} 先手撤离！`
  );
  return game;
}

// ==================== 辅助查询 ====================

function isLandHex(game, hId) {
  return Boolean(game.tiles[hId]);
}

function isSafeHex(hId) {
  const n = BOARD_TOPOLOGY.hexes[hId];
  return Boolean(n && n.baseType === 'safe');
}

function isSeaHex(game, hId) {
  const n = BOARD_TOPOLOGY.hexes[hId];
  if (!n) return false;
  return n.baseType !== 'safe' && !game.tiles[hId];
}

function getBoatPassengers(game, boatId) {
  return game.explorers.filter((e) => e.status === 'boat' && e.boatId === boatId);
}

function getBoatAtHex(game, hId) {
  return game.boats.filter((b) => b.hexId === hId);
}

function getCreaturesAtHex(game, hId) {
  return game.creatures.filter((c) => c.hexId === hId);
}

function getSwimmersAtHex(game, hId) {
  return game.explorers.filter((e) => e.status === 'swimmer' && e.hexId === hId);
}

// 官方船权规则：船上人数最多（或并列最多）的玩家才能开船；空船不可移动
function canControlBoat(game, playerId, boatId) {
  const passengers = getBoatPassengers(game, boatId);
  if (passengers.length === 0) return false;
  const counts = {};
  let maxC = 0;
  for (const e of passengers) {
    counts[e.ownerId] = (counts[e.ownerId] || 0) + 1;
    if (counts[e.ownerId] > maxC) maxC = counts[e.ownerId];
  }
  return (counts[playerId] || 0) === maxC && maxC > 0;
}

// 当前合法可沉没的最低层级（beach -> forest -> mountain）
function getSinkableTerrain(game) {
  const vals = Object.values(game.tiles);
  for (const t of TERRAIN_TIERS) {
    if (vals.some((x) => x.terrain === t)) return t;
  }
  return null;
}

function getSinkableHexIds(game) {
  const tier = getSinkableTerrain(game);
  if (!tier) return [];
  return Object.keys(game.tiles).filter((hId) => game.tiles[hId].terrain === tier);
}

function getTerrainCounts(game) {
  const counts = { beach: 0, forest: 0, mountain: 0 };
  for (const t of Object.values(game.tiles)) {
    counts[t.terrain] = (counts[t.terrain] || 0) + 1;
  }
  return counts;
}

// 获取某海怪按 BFS 在海域中 1..maxSteps 步内可达格（经过有猎物的格可停下进攻）
function getCreatureReachableHexes(game, creature, maxSteps, anyEmptySea = false) {
  if (anyEmptySea) {
    // 「海怪退散」：可传到任意无船、无探险者、无其他海怪的空海域格
    return Object.keys(BOARD_TOPOLOGY.hexes).filter((hId) => {
      if (!isSeaHex(game, hId) || hId === creature.hexId) return false;
      if (getBoatAtHex(game, hId).length > 0) return false;
      if (getSwimmersAtHex(game, hId).length > 0) return false;
      if (getCreaturesAtHex(game, hId).length > 0) return false;
      return true;
    });
  }
  const visited = new Set([creature.hexId]);
  const reachable = [];
  let frontier = [creature.hexId];
  for (let step = 1; step <= maxSteps; step++) {
    const next = [];
    for (const cur of frontier) {
      const node = BOARD_TOPOLOGY.hexes[cur];
      if (!node) continue;
      for (const nb of node.neighbors) {
        if (visited.has(nb) || !isSeaHex(game, nb)) continue;
        visited.add(nb);
        reachable.push(nb);
        // 若海怪遇目标进攻，一般可在此停下，但也允许继续穿过空海
        next.push(nb);
      }
    }
    frontier = next;
  }
  return reachable;
}

// 计算某玩家当前某名探险者的全部合法单步移动目标
function getExplorerLegalTargets(game, playerId, explorer) {
  if (!explorer || explorer.ownerId !== playerId) return [];
  if (explorer.status === 'rescued' || explorer.status === 'dead') return [];
  const node = BOARD_TOPOLOGY.hexes[explorer.hexId];
  if (!node) return [];
  const targets = [];

  if (explorer.status === 'land') {
    for (const nb of node.neighbors) {
      if (isLandHex(game, nb)) {
        targets.push({ hexId: nb, mode: 'walk', boatId: null });
      } else if (isSafeHex(nb)) {
        targets.push({ hexId: nb, mode: 'rescue', boatId: null });
      } else if (isSeaHex(game, nb)) {
        const boatsHere = getBoatAtHex(game, nb).filter((b) => getBoatPassengers(game, b.id).length < BOAT_CAPACITY);
        const hasSerpent = getCreaturesAtHex(game, nb).some((c) => c.type === 'serpent');
        const hasShark = getCreaturesAtHex(game, nb).some((c) => c.type === 'shark');
        if (boatsHere.length > 0 && !hasSerpent) {
          // 优先直接上船（即使格内有鲨鱼，上船依然安全！）
          targets.push({ hexId: nb, mode: 'board', boatId: boatsHere[0].id });
        } else if (!hasSerpent && !hasShark) {
          targets.push({ hexId: nb, mode: 'swim_in', boatId: null });
        }
      }
    }
    return targets;
  }

  if (explorer.status === 'swimmer') {
    const usedSwim = game.swimmerMovedCounts[explorer.id] || 0;
    // 同格登船（消耗 1 步，不计入游泳跨格，或计 1 步均可）
    const sameBoats = getBoatAtHex(game, explorer.hexId).filter((b) => getBoatPassengers(game, b.id).length < BOAT_CAPACITY);
    for (const b of sameBoats) {
      targets.push({ hexId: explorer.hexId, mode: 'board_same', boatId: b.id });
    }
    if (usedSwim < game.swimmerMaxSteps) {
      for (const nb of node.neighbors) {
        if (isSafeHex(nb)) {
          targets.push({ hexId: nb, mode: 'rescue', boatId: null });
        } else if (isSeaHex(game, nb)) {
          const boatsHere = getBoatAtHex(game, nb).filter((b) => getBoatPassengers(game, b.id).length < BOAT_CAPACITY);
          const hasSerpent = getCreaturesAtHex(game, nb).some((c) => c.type === 'serpent');
          const hasShark = getCreaturesAtHex(game, nb).some((c) => c.type === 'shark');
          if (boatsHere.length > 0 && !hasSerpent) {
            targets.push({ hexId: nb, mode: 'board', boatId: boatsHere[0].id });
          } else if (!hasSerpent && !hasShark) {
            targets.push({ hexId: nb, mode: 'swim', boatId: null });
          }
        }
      }
    }
    return targets;
  }

  if (explorer.status === 'boat') {
    // 船上探险者：可登临相邻安全岛、登上相邻岛屿陆地、跳入相邻安全海域或同格换船
    for (const nb of node.neighbors) {
      if (isSafeHex(nb)) {
        targets.push({ hexId: nb, mode: 'rescue', boatId: null });
      } else if (isLandHex(game, nb)) {
        targets.push({ hexId: nb, mode: 'disembark_land', boatId: null });
      }
    }
    // 同格下水（无鲨鱼/海蛇时）
    const hasDanger = getCreaturesAtHex(game, explorer.hexId).some((c) => c.type === 'shark' || c.type === 'serpent');
    if (!hasDanger) {
      targets.push({ hexId: explorer.hexId, mode: 'disembark_water', boatId: null });
    }
    return targets;
  }

  return targets;
}

// 计算某玩家可控船只的合法单步航行目标（相邻海域格，不能驶入已有另一艘船的海域以免拥挤重叠，允许驶入含海怪海域但 UI 警示）
function getBoatLegalTargets(game, playerId, boat) {
  if (!boat || !canControlBoat(game, playerId, boat.id)) return [];
  const node = BOARD_TOPOLOGY.hexes[boat.hexId];
  if (!node) return [];
  const targets = [];
  for (const nb of node.neighbors) {
    if (!isSeaHex(game, nb)) continue;
    // 为保持棋盘清晰，单格海域最多停靠 1 艘船
    if (getBoatAtHex(game, nb).length > 0) continue;
    const hazards = getCreaturesAtHex(game, nb).map((c) => c.type);
    targets.push({ hexId: nb, hazards });
  }
  return targets;
}

// ==================== 结算碰撞 & 海怪攻击 ====================

function resolveCreatureAttackAtHex(game, creature, hId) {
  const events = [];
  if (creature.type === 'shark') {
    const victims = getSwimmersAtHex(game, hId);
    for (const v of victims) {
      v.status = 'dead';
      v.hexId = null;
      v.boatId = null;
    }
    if (victims.length > 0) {
      events.push(`鲨鱼吞噬了 ${victims.length} 名落水者！`);
    }
  } else if (creature.type === 'whale') {
    const hitBoats = getBoatAtHex(game, hId);
    let dumped = 0;
    for (const b of hitBoats) {
      const pax = getBoatPassengers(game, b.id);
      for (const e of pax) {
        e.status = 'swimmer';
        e.boatId = null;
        dumped++;
      }
      game.boats = game.boats.filter((x) => x.id !== b.id);
    }
    if (hitBoats.length > 0) {
      events.push(`鲸鱼撞翻了 ${hitBoats.length} 艘船，${dumped} 名探险者落水！`);
      // 若同格恰好有鲨鱼，落水者立即遇害！
      const sharkHere = getCreaturesAtHex(game, hId).find((c) => c.type === 'shark');
      if (sharkHere && dumped > 0) {
        events.push(...resolveCreatureAttackAtHex(game, sharkHere, hId));
      }
    }
  } else if (creature.type === 'serpent') {
    const hitBoats = getBoatAtHex(game, hId);
    let eaten = 0;
    for (const b of hitBoats) {
      const pax = getBoatPassengers(game, b.id);
      for (const e of pax) {
        e.status = 'dead';
        e.hexId = null;
        e.boatId = null;
        eaten++;
      }
      game.boats = game.boats.filter((x) => x.id !== b.id);
    }
    const swimmers = getSwimmersAtHex(game, hId);
    for (const s of swimmers) {
      s.status = 'dead';
      s.hexId = null;
      eaten++;
    }
    if (hitBoats.length > 0 || eaten > 0) {
      events.push(`海蛇发狂！摧毁 ${hitBoats.length} 艘船并吞噬 ${eaten} 名探险者！`);
    }
  }
  return events;
}

function checkAllExplorersResolved(game) {
  return game.explorers.every((e) => e.status === 'rescued' || e.status === 'dead');
}

function finalizeGame(game, reason) {
  game.phase = 'finished';
  game.dieResult = null;
  game.pendingHandEffect = null;

  const stats = game.players.map((p) => {
    const mine = game.explorers.filter((e) => e.ownerId === p.id);
    const rescued = mine.filter((e) => e.status === 'rescued');
    const score = rescued.reduce((s, e) => s + e.value, 0);
    const deadCount = mine.filter((e) => e.status === 'dead').length;
    return {
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      color: p.color,
      score,
      rescuedCount: rescued.length,
      rescuedValues: rescued.map((e) => e.value).sort((a, b) => b - a),
      deadCount,
    };
  });

  stats.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.rescuedCount - a.rescuedCount;
  });

  let rank = 1;
  stats.forEach((r, idx) => {
    if (idx > 0 && (r.score !== stats[idx - 1].score || r.rescuedCount !== stats[idx - 1].rescuedCount)) {
      rank = idx + 1;
    }
    r.rank = rank;
  });

  const top = stats[0];
  game.rankings = stats;
  game.winners = stats.filter((r) => r.score === top.score && r.rescuedCount === top.rescuedCount);
  addLog(
    game,
    'finish',
    `${reason} 最终结算：${game.winners.map((w) => w.name).join('、')} 夺冠（${top.score} 分 · 救出 ${top.rescuedCount} 人）！`
  );
}

function advanceToNextTurn(game) {
  if (checkAllExplorersResolved(game)) {
    finalizeGame(game, '全部探险者已撤离或遇难！');
    return;
  }
  if (Object.keys(game.tiles).length === 0) {
    finalizeGame(game, '亚特兰蒂斯已彻底沉没！');
    return;
  }
  const nextIdx = (game.currentPlayerIndex + 1) % game.players.length;
  if (nextIdx === 0) game.round += 1;
  game.currentPlayerIndex = nextIdx;
  game.phase = 'move';
  game.movesLeft = 3;
  game.swimmerMovedCounts = {};
  game.swimmerMaxSteps = 1;
  game.usedHandTileThisTurn = false;
  game.pendingHandEffect = null;
  game.dieResult = null;
}

function beginCreaturePhase(game) {
  if (checkAllExplorersResolved(game)) {
    finalizeGame(game, '全部探险者已撤离或遇难！');
    return;
  }
  const faces = ['shark', 'whale', 'serpent'];
  const rolled = faces[Math.floor(Math.random() * faces.length)];
  game.dieResult = rolled;
  const meta = CREATURE_META[rolled];
  const matching = game.creatures.filter((c) => c.type === rolled);
  const anyMovable = matching.some((c) => getCreatureReachableHexes(game, c, meta.maxSteps).length > 0);

  if (!anyMovable) {
    addLog(game, 'system', `海怪骰掷出【${meta.name}】，但海域暂无可移动的${meta.name}，跳过海怪阶段。`);
    advanceToNextTurn(game);
    return;
  }
  game.phase = 'creature';
  addLog(game, 'reveal', `海怪骰掷出【${meta.name}】！请选择 1 只${meta.name}移动（最多 ${meta.maxSteps} 格）。`);
}

function enterSinkPhase(game) {
  if (checkAllExplorersResolved(game)) {
    finalizeGame(game, '全部探险者已撤离或遇难！');
    return;
  }
  if (getSinkableHexIds(game).length === 0) {
    beginCreaturePhase(game);
    return;
  }
  game.phase = 'sink';
}

// ==================== 核心动作状态机 ====================

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') return { ok: false, error: '游戏已结束' };
  if (!action || typeof action.type !== 'string') return { ok: false, error: '无效操作' };

  const active = game.players[game.currentPlayerIndex];
  if (!active || active.id !== playerId) return { ok: false, error: '尚未轮到你的回合' };

  // 1. 移动阶段（含可选打 1 张手牌）
  if (game.phase === 'move') {
    if (action.type === 'play_hand_tile') {
      if (game.usedHandTileThisTurn) return { ok: false, error: '每回合最多使用 1 张手牌板块' };
      const idx = active.handTiles.findIndex((t) => t.id === action.tileId);
      if (idx === -1) return { ok: false, error: '手牌中没有该板块' };
      const [tile] = active.handTiles.splice(idx, 1);
      game.usedHandTileThisTurn = true;
      const eff = TILE_EFFECTS[tile.effectId];

      if (tile.effectId === 'action_dolphin') {
        game.movesLeft += 3;
        addLog(game, 'noble', `${active.name} 打出【${eff.name}】，本回合移动力 +3（当前剩余 ${game.movesLeft} 步）！`);
        return { ok: true };
      }
      if (tile.effectId === 'action_wind') {
        game.movesLeft += 2;
        game.swimmerMaxSteps += 1;
        addLog(game, 'noble', `${active.name} 打出【${eff.name}】，本回合移动力 +2 且游泳者可多游 1 步！`);
        return { ok: true };
      }
      if (tile.effectId === 'action_shark' || tile.effectId === 'action_whale' || tile.effectId === 'action_relocate') {
        const allowedTypes =
          tile.effectId === 'action_shark' ? ['shark'] :
          tile.effectId === 'action_whale' ? ['whale'] :
          ['shark', 'whale', 'serpent'];
        const maxSteps =
          tile.effectId === 'action_shark' ? 2 :
          tile.effectId === 'action_whale' ? 3 : 99;
        const anyEmptySea = tile.effectId === 'action_relocate';
        const candidates = game.creatures.filter(
          (c) => allowedTypes.includes(c.type) && getCreatureReachableHexes(game, c, maxSteps, anyEmptySea).length > 0
        );
        if (candidates.length === 0) {
          addLog(game, 'system', `${active.name} 打出【${eff.name}】，但海域无可调度目标。`);
          return { ok: true };
        }
        game.pendingHandEffect = { tileId: tile.id, effectId: tile.effectId, allowedTypes, maxSteps, anyEmptySea };
        game.phase = 'hand_monster';
        addLog(game, 'noble', `${active.name} 打出【${eff.name}】，请选择目标海怪进行调度！`);
        return { ok: true };
      }
      return { ok: true };
    }

    if (action.type === 'end_move') {
      enterSinkPhase(game);
      return { ok: true };
    }

    if (action.type === 'move_explorer') {
      if (game.movesLeft <= 0) return { ok: false, error: '本回合移动力已用完，请沉没 1 块岛屿' };
      const exp = game.explorers.find((e) => e.id === action.explorerId && e.ownerId === playerId);
      if (!exp) return { ok: false, error: '未找到你的该名探险者' };
      const legal = getExplorerLegalTargets(game, playerId, exp);
      const match = legal.find((t) => t.hexId === action.toHexId && (!action.boatId || t.boatId === action.boatId));
      if (!match) return { ok: false, error: '该探险者无法移动到目标格' };

      const prevStatus = exp.status;
      game.movesLeft -= 1;

      if (match.mode === 'walk' || match.mode === 'disembark_land') {
        exp.hexId = match.hexId;
        exp.status = 'land';
        exp.boatId = null;
        addLog(game, 'place', `${active.name} 的探险者步入岛屿新格（剩 ${game.movesLeft} 步）。`);
      } else if (match.mode === 'rescue') {
        exp.hexId = match.hexId;
        exp.status = 'rescued';
        exp.boatId = null;
        const safeName = BOARD_TOPOLOGY.hexes[match.hexId].safeName || '安全岛';
        addLog(game, 'win_prop', `${active.name} 的 1 名探险者成功登上【${safeName}】获救！`);
      } else if (match.mode === 'board' || match.mode === 'board_same') {
        exp.hexId = match.hexId;
        exp.status = 'boat';
        exp.boatId = match.boatId;
        if (prevStatus === 'swimmer' && match.mode === 'board') {
          game.swimmerMovedCounts[exp.id] = (game.swimmerMovedCounts[exp.id] || 0) + 1;
        }
        addLog(game, 'buy', `${active.name} 的探险者成功登船（剩 ${game.movesLeft} 步）。`);
      } else if (match.mode === 'swim_in' || match.mode === 'swim') {
        exp.hexId = match.hexId;
        exp.status = 'swimmer';
        exp.boatId = null;
        if (prevStatus === 'swimmer') {
          game.swimmerMovedCounts[exp.id] = (game.swimmerMovedCounts[exp.id] || 0) + 1;
        }
        addLog(game, 'place', `${active.name} 的探险者游入海域（剩 ${game.movesLeft} 步）。`);
      } else if (match.mode === 'disembark_water') {
        exp.status = 'swimmer';
        exp.boatId = null;
        addLog(game, 'place', `${active.name} 的探险者从船上跳入海中（剩 ${game.movesLeft} 步）。`);
      }

      if (checkAllExplorersResolved(game)) {
        finalizeGame(game, '全部探险者已撤离或遇难！');
        return { ok: true };
      }
      if (game.movesLeft <= 0) {
        enterSinkPhase(game);
      }
      return { ok: true };
    }

    if (action.type === 'move_boat') {
      if (game.movesLeft <= 0) return { ok: false, error: '本回合移动力已用完，请沉没 1 块岛屿' };
      const boat = game.boats.find((b) => b.id === action.boatId);
      if (!boat) return { ok: false, error: '未找到该船只' };
      const legal = getBoatLegalTargets(game, playerId, boat);
      const match = legal.find((t) => t.hexId === action.toHexId);
      if (!match) return { ok: false, error: '无法控制该船或目标海域不可驶入' };

      game.movesLeft -= 1;
      boat.hexId = match.hexId;
      const pax = getBoatPassengers(game, boat.id);
      for (const e of pax) e.hexId = match.hexId;

      // 驶入有鲸鱼或海蛇的海域立即触发碰撞
      const crs = getCreaturesAtHex(game, match.hexId);
      let extraMsg = '';
      for (const cr of crs) {
        if (cr.type === 'serpent' || cr.type === 'whale') {
          const evs = resolveCreatureAttackAtHex(game, cr, match.hexId);
          if (evs.length) extraMsg += ' ' + evs.join(' ');
        }
      }
      addLog(game, extraMsg ? 'boom' : 'buy', `${active.name} 划动载有 ${pax.length} 人的救生船前进 1 格（剩 ${game.movesLeft} 步）。${extraMsg}`);

      if (checkAllExplorersResolved(game)) {
        finalizeGame(game, '全部探险者已撤离或遇难！');
        return { ok: true };
      }
      if (game.movesLeft <= 0) {
        enterSinkPhase(game);
      }
      return { ok: true };
    }

    return { ok: false, error: '移动阶段请移动探险者/船只、使用手牌或结束移动' };
  }

  // 1b. 手牌触发的海怪调度阶段
  if (game.phase === 'hand_monster') {
    if (action.type === 'cancel_hand_monster') {
      game.pendingHandEffect = null;
      game.phase = game.movesLeft > 0 ? 'move' : 'sink';
      return { ok: true };
    }
    if (action.type !== 'move_creature') return { ok: false, error: '请选择海怪与目标海域格' };
    const eff = game.pendingHandEffect;
    const cr = game.creatures.find((c) => c.id === action.creatureId && eff.allowedTypes.includes(c.type));
    if (!cr) return { ok: false, error: '该海怪不符合手牌调度条件' };
    const reachable = getCreatureReachableHexes(game, cr, eff.maxSteps, eff.anyEmptySea);
    if (!reachable.includes(action.toHexId)) return { ok: false, error: '目标海域超出范围' };

    cr.hexId = action.toHexId;
    const events = eff.anyEmptySea ? [] : resolveCreatureAttackAtHex(game, cr, action.toHexId);
    addLog(
      game,
      events.length ? 'boom' : 'draft',
      `${active.name} 用手牌将【${CREATURE_META[cr.type].name}】调度至新海域！${events.join(' ')}`
    );
    game.pendingHandEffect = null;
    if (checkAllExplorersResolved(game)) {
      finalizeGame(game, '全部探险者已撤离或遇难！');
      return { ok: true };
    }
    game.phase = game.movesLeft > 0 ? 'move' : 'sink';
    if (game.phase === 'sink' && getSinkableHexIds(game).length === 0) beginCreaturePhase(game);
    return { ok: true };
  }

  // 2. 沉岛阶段（严格按 沙滩 -> 森林 -> 山脉）
  if (game.phase === 'sink') {
    if (action.type !== 'sink_tile') return { ok: false, error: '请点击 1 块高亮海岛板块使其沉没' };
    const legalHexes = getSinkableHexIds(game);
    if (!legalHexes.includes(action.hexId)) {
      const tierName = TERRAIN_META[getSinkableTerrain(game)].name;
      return { ok: false, error: `必须先沉没最低层级地形：【${tierName}】` };
    }

    const tile = game.tiles[action.hexId];
    delete game.tiles[action.hexId];

    // 岛上探险者全部落水变为游泳者
    const fallen = game.explorers.filter((e) => e.status === 'land' && e.hexId === action.hexId);
    for (const e of fallen) {
      e.status = 'swimmer';
      e.boatId = null;
    }

    const eff = TILE_EFFECTS[tile.effectId];
    game.lastEvent = {
      byName: active.name,
      terrain: TERRAIN_META[tile.terrain].name,
      effectId: eff.id,
      effectName: eff.name,
      kind: eff.kind,
    };

    if (tile.effectId === 'volcano') {
      addLog(game, 'final', `${active.name} 翻开了【山脉 → 火山爆发】！亚特兰蒂斯彻底崩塌！`);
      finalizeGame(game, '火山喷发！');
      return { ok: true };
    }

    if (tile.effectId === 'whirlpool') {
      const zone = [action.hexId, ...BOARD_TOPOLOGY.hexes[action.hexId].neighbors.filter((nb) => isSeaHex(game, nb))];
      const zoneSet = new Set(zone);
      let deadExp = 0;
      let deadBoats = 0;
      let deadCr = 0;
      for (const b of game.boats) {
        if (zoneSet.has(b.hexId)) deadBoats++;
      }
      game.boats = game.boats.filter((b) => !zoneSet.has(b.hexId));
      for (const e of game.explorers) {
        if ((e.status === 'swimmer' || e.status === 'boat') && zoneSet.has(e.hexId)) {
          e.status = 'dead';
          e.hexId = null;
          e.boatId = null;
          deadExp++;
        }
      }
      for (const c of game.creatures) {
        if (zoneSet.has(c.hexId)) deadCr++;
      }
      game.creatures = game.creatures.filter((c) => !zoneSet.has(c.hexId));
      addLog(
        game,
        'boom',
        `${active.name} 沉没${TERRAIN_META[tile.terrain].name}翻出【大漩涡】！吞噬 ${deadExp} 名探险者、${deadBoats} 艘船与 ${deadCr} 只海怪！`
      );
      beginCreaturePhase(game);
      return { ok: true };
    }

    if (tile.effectId === 'spawn_boat') {
      if (game.boats.length < MAX_BOATS_ON_BOARD) {
        const boat = { id: `bt_${game.nextBoatSeq++}`, hexId: action.hexId };
        game.boats.push(boat);
        const boarded = fallen.slice(0, BOAT_CAPACITY);
        for (const e of boarded) {
          e.status = 'boat';
          e.boatId = boat.id;
        }
        addLog(
          game,
          'buy',
          `${active.name} 沉没${TERRAIN_META[tile.terrain].name}翻出【发现救生船】！${boarded.length > 0 ? `${boarded.length} 名落水者顺势登船！` : '空船浮现海域。'}`
        );
      } else {
        addLog(game, 'system', `${active.name} 沉没${TERRAIN_META[tile.terrain].name}翻出救生船（场上船只已达上限 12 艘）。`);
      }
      beginCreaturePhase(game);
      return { ok: true };
    }

    if (tile.effectId === 'spawn_shark' || tile.effectId === 'spawn_whale') {
      const cType = tile.effectId === 'spawn_shark' ? 'shark' : 'whale';
      const meta = CREATURE_META[cType];
      const curCnt = game.creatures.filter((c) => c.type === cType).length;
      if (curCnt < meta.poolLimit) {
        const cr = { id: `cr_${game.nextCreatureSeq++}`, type: cType, hexId: action.hexId };
        game.creatures.push(cr);
        const evs = resolveCreatureAttackAtHex(game, cr, action.hexId);
        addLog(
          game,
          evs.length ? 'boom' : 'warn',
          `${active.name} 沉没${TERRAIN_META[tile.terrain].name}翻出【${eff.name}】！${evs.join(' ')}`
        );
      } else {
        addLog(game, 'system', `${active.name} 沉没${TERRAIN_META[tile.terrain].name}翻出${meta.name}（场上数量已达上限）。`);
      }
      beginCreaturePhase(game);
      return { ok: true };
    }

    // 绿色保留手牌板块（不向对手泄露具体效果）
    if (eff.kind === 'hand') {
      active.handTiles.push({ id: tile.tileId, effectId: tile.effectId });
      game.lastEvent.secret = true;
      addLog(game, 'reserve', `${active.name} 沉没${TERRAIN_META[tile.terrain].name}，收入 1 块绿色秘宝板块留作后用。`);
      beginCreaturePhase(game);
      return { ok: true };
    }

    beginCreaturePhase(game);
    return { ok: true };
  }

  // 3. 海怪骰移动阶段
  if (game.phase === 'creature') {
    if (action.type === 'skip_creature') {
      addLog(game, 'pass', `${active.name} 放弃移动【${CREATURE_META[game.dieResult].name}】。`);
      advanceToNextTurn(game);
      return { ok: true };
    }
    if (action.type !== 'move_creature') return { ok: false, error: '请选择 1 只对应海怪移动' };
    const meta = CREATURE_META[game.dieResult];
    const cr = game.creatures.find((c) => c.id === action.creatureId && c.type === game.dieResult);
    if (!cr) return { ok: false, error: `本回合须移动【${meta.name}】` };
    const reachable = getCreatureReachableHexes(game, cr, meta.maxSteps);
    if (!reachable.includes(action.toHexId)) return { ok: false, error: `目标超出${meta.name}移动范围（最多 ${meta.maxSteps} 格）` };

    cr.hexId = action.toHexId;
    const evs = resolveCreatureAttackAtHex(game, cr, action.toHexId);
    addLog(
      game,
      evs.length ? 'boom' : 'draft',
      `${active.name} 移动了【${meta.name}】。${evs.join(' ')}`
    );
    advanceToNextTurn(game);
    return { ok: true };
  }

  return { ok: false, error: '未知阶段' };
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  const active = game.players[game.currentPlayerIndex];
  const sinkableHexes = game.phase === 'sink' ? getSinkableHexIds(game) : [];

  // 仅向客户端暴露地形类型，严格隐藏所有未翻岛屿板块的背面 effectId！
  const publicTiles = {};
  for (const [hId, t] of Object.entries(game.tiles)) {
    publicTiles[hId] = { terrain: t.terrain };
  }

  // 安全岛已获救统计
  const safeRescued = {};
  for (const sId of BOARD_TOPOLOGY.safeIds) safeRescued[sId] = {};
  for (const e of game.explorers) {
    if (e.status === 'rescued' && e.hexId && safeRescued[e.hexId]) {
      safeRescued[e.hexId][e.ownerId] = (safeRescued[e.hexId][e.ownerId] || 0) + 1;
    }
  }

  // 权威计算当前操作者的所有合法目标，前端直接高亮零误差
  const isViewerTurn = Boolean(active && active.id === viewerId && game.phase !== 'finished');
  const explorerTargets = {};
  const boatTargets = {};
  const creatureTargets = {};
  if (isViewerTurn && game.phase === 'move' && game.movesLeft > 0) {
    for (const e of game.explorers) {
      if (e.ownerId === viewerId && e.status !== 'rescued' && e.status !== 'dead') {
        const list = getExplorerLegalTargets(game, viewerId, e);
        if (list.length > 0) explorerTargets[e.id] = list;
      }
    }
    for (const b of game.boats) {
      const list = getBoatLegalTargets(game, viewerId, b);
      if (list.length > 0) boatTargets[b.id] = list;
    }
  } else if (isViewerTurn && game.phase === 'creature' && game.dieResult) {
    const meta = CREATURE_META[game.dieResult];
    for (const c of game.creatures) {
      if (c.type === game.dieResult) {
        const list = getCreatureReachableHexes(game, c, meta.maxSteps, false);
        if (list.length > 0) creatureTargets[c.id] = list;
      }
    }
  } else if (isViewerTurn && game.phase === 'hand_monster' && game.pendingHandEffect) {
    const eff = game.pendingHandEffect;
    for (const c of game.creatures) {
      if (eff.allowedTypes.includes(c.type)) {
        const list = getCreatureReachableHexes(game, c, eff.maxSteps, eff.anyEmptySea);
        if (list.length > 0) creatureTargets[c.id] = list;
      }
    }
  }

  return {
    gameType: 'survive',
    round: game.round,
    phase: game.phase,
    currentPlayerId: game.phase !== 'finished' && active ? active.id : null,
    movesLeft: game.movesLeft,
    swimmerMovedCounts: { ...game.swimmerMovedCounts },
    swimmerMaxSteps: game.swimmerMaxSteps,
    usedHandTileThisTurn: game.usedHandTileThisTurn,
    pendingHandEffect: game.pendingHandEffect ? { ...game.pendingHandEffect } : null,
    dieResult: game.dieResult,
    lastEvent: game.lastEvent
      ? {
          byName: game.lastEvent.byName,
          terrain: game.lastEvent.terrain,
          effectName: game.lastEvent.secret ? '绿色秘宝板块（暗藏）' : game.lastEvent.effectName,
          kind: game.lastEvent.kind,
        }
      : null,
    terrainCounts: getTerrainCounts(game),
    sinkableTerrain: getSinkableTerrain(game),
    sinkableHexes,
    legalTargets: { explorerTargets, boatTargets, creatureTargets },
    tiles: publicTiles,
    boats: game.boats.map((b) => ({
      id: b.id,
      hexId: b.hexId,
      canControl: active && active.id === viewerId && canControlBoat(game, viewerId, b.id),
    })),
    creatures: game.creatures.map((c) => ({ ...c })),
    explorers: game.explorers.map((e) => {
      const revealValue = e.ownerId === viewerId || game.phase === 'finished';
      return {
        id: e.id,
        ownerId: e.ownerId,
        // 自己始终可见己方探险者分值；对手分值全程严格隐藏至终局
        value: revealValue ? e.value : null,
        hexId: e.hexId,
        status: e.status,
        boatId: e.boatId,
      };
    }),
    safeRescued,
    players: game.players.map((p) => {
      const isSelf = p.id === viewerId;
      const mine = game.explorers.filter((e) => e.ownerId === p.id);
      const rescued = mine.filter((e) => e.status === 'rescued');
      const alive = mine.filter((e) => e.status !== 'dead' && e.status !== 'rescued');
      const dead = mine.filter((e) => e.status === 'dead');
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        color: p.color,
        rescuedCount: rescued.length,
        rescuedScore: isSelf || game.phase === 'finished' ? rescued.reduce((s, e) => s + e.value, 0) : null,
        aliveCount: alive.length,
        deadCount: dead.length,
        handCount: p.handTiles.length,
        handTiles: isSelf
          ? p.handTiles.map((t) => ({
              id: t.id,
              effectId: t.effectId,
              name: TILE_EFFECTS[t.effectId].name,
              desc: TILE_EFFECTS[t.effectId].desc,
            }))
          : [],
      };
    }),
    creatureMeta: CREATURE_META,
    terrainMeta: TERRAIN_META,
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-45),
  };
}

module.exports = {
  createInitialGame,
  applyAction,
  sanitizeStateForPlayer,
  getExplorerLegalTargets,
  getBoatLegalTargets,
  getCreatureReachableHexes,
  getSinkableHexIds,
  getSinkableTerrain,
  canControlBoat,
  getBoatPassengers,
  hexDistanceAxial,
  BOARD_TOPOLOGY,
};
