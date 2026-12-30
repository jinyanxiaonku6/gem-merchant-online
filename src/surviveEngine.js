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
  if (game.log.length > 80) game.log.splice(0, game.log.length - 80);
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
    unplacedValues: EXPLORER_VALUES.slice(), // [6,5,4,3,3,2,2,1,1,1] 官方逐一布放池
    unplacedBoats: 2,                         // 官方每人 2 艘初始船
    autoSetup: false,                         // 可选一键托管完成己方剩余布放
    handTiles: [],                            // 暗藏手中的红色行动/防御板块
  }));

  // 1. 生成 40 块地形板块（16沙滩 + 16森林 + 8山脉）随机铺满 40 个岛屿格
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

  // 2. 放置 5 条官方初始海蛇
  const creatures = [];
  let creatureSeq = 1;
  for (const c of INITIAL_SERPENT_COORDS) {
    creatures.push({
      id: `cr_${creatureSeq++}`,
      type: 'serpent',
      hexId: hexId(c.col, c.row),
    });
  }

  const game = {
    gameType: 'survive',
    startedAt: Date.now(),
    round: 1,
    // 官方完整流程：'setup_explorers' -> 'setup_boats' -> 'move' | 'hand_monster' | 'sink' | 'creature' | 'finished'
    phase: 'setup_explorers',
    currentPlayerIndex: 0,
    movesLeft: 3,
    swimmerMovedCounts: {},
    swimmerMaxSteps: 1,
    usedHandTileThisTurn: false,
    pendingHandEffect: null,
    dieResult: null,
    lastEvent: null,
    tiles,
    explorers: [],
    boats: [],
    creatures,
    nextExplorerSeq: 1,
    nextBoatSeq: 1,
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
    `逃离绝命岛开局！${players.length} 支探险队进入【官方布放阶段】：轮流挑选分值（1–6）将 10 名探险者放到空岛屿上（落地后分值彻底隐藏，请牢记高分位置！）。`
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

function getSetupLandHexIds(game) {
  const occupied = new Set(game.explorers.filter((e) => e.status === 'land').map((e) => e.hexId));
  return Object.keys(game.tiles).filter((hId) => !occupied.has(hId));
}

function getSetupBoatHexIds(game) {
  return BOARD_TOPOLOGY.seaIds.filter((sId) => {
    if (getBoatAtHex(game, sId).length > 0) return false;
    if (getCreaturesAtHex(game, sId).length > 0) return false;
    const node = BOARD_TOPOLOGY.hexes[sId];
    return node.neighbors.some((nb) => Boolean(game.tiles[nb]));
  });
}

// 官方船权规则：空船任何人可划动；载人船由船上人数最多（或并列最多）的玩家控制
function canControlBoat(game, playerId, boatId) {
  const passengers = getBoatPassengers(game, boatId);
  if (passengers.length === 0) return true;
  const counts = {};
  let maxC = 0;
  for (const e of passengers) {
    counts[e.ownerId] = (counts[e.ownerId] || 0) + 1;
    if (counts[e.ownerId] > maxC) maxC = counts[e.ownerId];
  }
  return (counts[playerId] || 0) === maxC && maxC > 0;
}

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

function getCreatureReachableHexes(game, creature, maxSteps, anyEmptySea = false) {
  if (anyEmptySea) {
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
        // 官方规则：海怪踏入有攻击目标的格时发动攻击并停止，不能穿过有猎物的格继续追击
        const hasSwimmer = getSwimmersAtHex(game, nb).length > 0;
        const hasBoat = getBoatAtHex(game, nb).length > 0;
        const stopsHere =
          (creature.type === 'shark' && hasSwimmer) ||
          (creature.type === 'whale' && hasBoat) ||
          (creature.type === 'serpent' && (hasSwimmer || hasBoat));
        if (!stopsHere) next.push(nb);
      }
    }
    frontier = next;
  }
  return reachable;
}

// 官方移动规则：
// 1. 陆地 -> 相邻陆地 / 相邻海域（有空位船直接登船，否则落水成游泳者）
// 2. 一旦离开陆地，永不可再爬回岛屿陆地！
// 3. 游泳者每回合最多动 1 格（海豚护送可 3 格）：可在同格登船、游向相邻海域、或登相邻安全岛
// 4. 船上探险者：可登相邻安全岛、换乘相邻空位船、或同格跳水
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
    if (usedSwim < game.swimmerMaxSteps) {
      // 官方规则：游泳者仅能登上同格救生船，消耗其本回合 1 次游泳移动
      const sameBoats = getBoatAtHex(game, explorer.hexId).filter((b) => getBoatPassengers(game, b.id).length < BOAT_CAPACITY);
      for (const b of sameBoats) {
        targets.push({ hexId: explorer.hexId, mode: 'board_same', boatId: b.id });
      }
      for (const nb of node.neighbors) {
        if (isSafeHex(nb)) {
          targets.push({ hexId: nb, mode: 'rescue', boatId: null });
        } else if (isSeaHex(game, nb)) {
          const hasSerpent = getCreaturesAtHex(game, nb).some((c) => c.type === 'serpent');
          const hasShark = getCreaturesAtHex(game, nb).some((c) => c.type === 'shark');
          if (!hasSerpent && !hasShark) {
            targets.push({ hexId: nb, mode: 'swim', boatId: null });
          }
        }
      }
    }
    return targets;
  }

  if (explorer.status === 'boat') {
    for (const nb of node.neighbors) {
      if (isSafeHex(nb)) {
        targets.push({ hexId: nb, mode: 'rescue', boatId: null });
      } else if (isSeaHex(game, nb)) {
        // 官方允许相邻船只之间「换船 (boat-hopping)」
        const adjBoats = getBoatAtHex(game, nb).filter((b) => b.id !== explorer.boatId && getBoatPassengers(game, b.id).length < BOAT_CAPACITY);
        const hasSerpent = getCreaturesAtHex(game, nb).some((c) => c.type === 'serpent');
        if (adjBoats.length > 0 && !hasSerpent) {
          targets.push({ hexId: nb, mode: 'boat_hop', boatId: adjBoats[0].id });
        }
      }
    }
    const hasDanger = getCreaturesAtHex(game, explorer.hexId).some((c) => c.type === 'shark' || c.type === 'serpent');
    if (!hasDanger) {
      targets.push({ hexId: explorer.hexId, mode: 'disembark_water', boatId: null });
    }
    return targets;
  }

  return targets;
}

function getBoatLegalTargets(game, playerId, boat) {
  if (!boat || !canControlBoat(game, playerId, boat.id)) return [];
  const node = BOARD_TOPOLOGY.hexes[boat.hexId];
  if (!node) return [];
  const targets = [];
  for (const nb of node.neighbors) {
    if (!isSeaHex(game, nb)) continue;
    if (getBoatAtHex(game, nb).length > 0) continue;
    const hazards = getCreaturesAtHex(game, nb).map((c) => c.type);
    targets.push({ hexId: nb, hazards });
  }
  return targets;
}

// ==================== 伤害结算（含防御手牌自动触发 + 详细伤亡名单） ====================

function summarizeOwners(game, list) {
  const counts = {};
  for (const e of list) counts[e.ownerId] = (counts[e.ownerId] || 0) + 1;
  return Object.entries(counts)
    .map(([pid, cnt]) => {
      const p = game.players.find((x) => x.id === pid);
      return `${p ? p.name : '玩家'} ${cnt}人`;
    })
    .join('、');
}

function tryTriggerDefense(game, defenderPlayerIds, defenseEffectId, creature) {
  for (const pid of defenderPlayerIds) {
    const p = game.players.find((x) => x.id === pid);
    if (!p) continue;
    const idx = p.handTiles.findIndex((t) => t.effectId === defenseEffectId);
    if (idx !== -1) {
      p.handTiles.splice(idx, 1);
      game.creatures = game.creatures.filter((c) => c.id !== creature.id);
      const effName = TILE_EFFECTS[defenseEffectId].name;
      return `${p.name} 触发暗藏秘宝【${effName}】，反杀驱逐了${CREATURE_META[creature.type].name}，全员化险为夷！`;
    }
  }
  return null;
}

function resolveCreatureAttackAtHex(game, creature, hId) {
  const events = [];
  if (creature.type === 'shark') {
    const victims = getSwimmersAtHex(game, hId);
    if (victims.length > 0) {
      const defMsg = tryTriggerDefense(game, [...new Set(victims.map((v) => v.ownerId))], 'def_shark', creature);
      if (defMsg) {
        events.push(defMsg);
        return events;
      }
      for (const v of victims) {
        v.status = 'dead';
        v.hexId = null;
        v.boatId = null;
      }
      events.push(`鲨鱼吞噬了 ${summarizeOwners(game, victims)}！`);
    }
  } else if (creature.type === 'whale') {
    const hitBoats = getBoatAtHex(game, hId);
    if (hitBoats.length > 0) {
      const allPax = [];
      for (const b of hitBoats) allPax.push(...getBoatPassengers(game, b.id));
      if (allPax.length > 0) {
        const defMsg = tryTriggerDefense(game, [...new Set(allPax.map((v) => v.ownerId))], 'def_whale', creature);
        if (defMsg) {
          events.push(defMsg);
          return events;
        }
      }
      for (const b of hitBoats) {
        const pax = getBoatPassengers(game, b.id);
        for (const e of pax) {
          e.status = 'swimmer';
          e.boatId = null;
        }
        game.boats = game.boats.filter((x) => x.id !== b.id);
      }
      events.push(
        allPax.length > 0
          ? `鲸鱼撞翻救生船，${summarizeOwners(game, allPax)} 落水！`
          : '鲸鱼撞毁了 1 艘空船！'
      );
      const sharkHere = getCreaturesAtHex(game, hId).find((c) => c.type === 'shark');
      if (sharkHere && allPax.length > 0) {
        events.push(...resolveCreatureAttackAtHex(game, sharkHere, hId));
      }
    }
  } else if (creature.type === 'serpent') {
    const hitBoats = getBoatAtHex(game, hId);
    const victims = [];
    for (const b of hitBoats) {
      const pax = getBoatPassengers(game, b.id);
      for (const e of pax) {
        e.status = 'dead';
        e.hexId = null;
        e.boatId = null;
        victims.push(e);
      }
      game.boats = game.boats.filter((x) => x.id !== b.id);
    }
    const swimmers = getSwimmersAtHex(game, hId);
    for (const s of swimmers) {
      s.status = 'dead';
      s.hexId = null;
      victims.push(s);
    }
    if (hitBoats.length > 0 || victims.length > 0) {
      const detail = victims.length > 0 ? `并吞噬了 ${summarizeOwners(game, victims)}！` : '！';
      events.push(`海蛇袭来，${hitBoats.length > 0 ? `摧毁 ${hitBoats.length} 艘船` : '潜伏突袭'}${detail}`);
    }
  }
  return events;
}

function checkAllExplorersResolved(game) {
  if (game.phase === 'setup_explorers' || game.phase === 'setup_boats') return false;
  return game.explorers.length > 0 && game.explorers.every((e) => e.status === 'rescued' || e.status === 'dead');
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
    `${reason} 探险者底部分值全员揭晓：${game.winners.map((w) => w.name).join('、')} 夺冠（${top.score} 分 · 获救 ${top.rescuedCount} 人）！`
  );
}

function advanceSetupTurn(game) {
  const n = game.players.length;
  if (game.phase === 'setup_explorers') {
    if (game.players.every((p) => p.unplacedValues.length === 0)) {
      game.phase = 'setup_boats';
      game.currentPlayerIndex = 0;
      addLog(game, 'round', `全员探险者部署完毕（分值已隐匿）！接下来轮流在近海放置每人 2 艘初始救生船。`);
      return;
    }
    for (let step = 1; step <= n; step++) {
      const idx = (game.currentPlayerIndex + step) % n;
      if (game.players[idx].unplacedValues.length > 0) {
        game.currentPlayerIndex = idx;
        return;
      }
    }
  } else if (game.phase === 'setup_boats') {
    if (game.players.every((p) => p.unplacedBoats === 0) || getSetupBoatHexIds(game).length === 0) {
      game.phase = 'move';
      game.currentPlayerIndex = 0;
      game.movesLeft = 3;
      game.swimmerMovedCounts = {};
      game.swimmerMaxSteps = 1;
      game.usedHandTileThisTurn = false;
      addLog(game, 'round', `船只就位，正式大逃亡开始！由 ${game.players[0].name} 先手行动（每回合 3 步移动 → 沉岛 → 海怪骰）。`);
      return;
    }
    for (let step = 1; step <= n; step++) {
      const idx = (game.currentPlayerIndex + step) % n;
      if (game.players[idx].unplacedBoats > 0) {
        game.currentPlayerIndex = idx;
        return;
      }
    }
  }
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

  // 0a. 开局布放探险者（官方轮流选分值放空地）
  if (game.phase === 'setup_explorers') {
    if (action.type === 'auto_setup_rest') {
      active.autoSetup = true;
      action = { type: 'auto_place_one' };
    }
    if (action.type === 'auto_place_one') {
      const legalLand = getSetupLandHexIds(game);
      if (!legalLand.length || !active.unplacedValues.length) return { ok: false, error: '没有可放置的探险者或空地' };
      const val = active.unplacedValues.shift();
      const targetHex = legalLand[Math.floor(Math.random() * legalLand.length)];
      game.explorers.push({
        id: `ex_${game.nextExplorerSeq++}`,
        ownerId: active.id,
        value: val,
        hexId: targetHex,
        status: 'land',
        boatId: null,
      });
      const tName = TERRAIN_META[game.tiles[targetHex].terrain].name;
      addLog(game, 'place', `${active.name} 在一块${tName}部署了 1 名探险者（已放 ${10 - active.unplacedValues.length}/10）。`);
      advanceSetupTurn(game);
      return { ok: true };
    }
    if (action.type !== 'place_explorer') return { ok: false, error: '请选择 1 个探险者分值并点击空岛屿放置' };
    const val = Number(action.value);
    const valIdx = active.unplacedValues.indexOf(val);
    if (valIdx === -1) return { ok: false, error: '你的待部署池中没有该分值的探险者' };
    const legalLand = getSetupLandHexIds(game);
    if (!legalLand.includes(action.hexId)) return { ok: false, error: '只能放到尚未占用的空岛屿板块上' };

    active.unplacedValues.splice(valIdx, 1);
    game.explorers.push({
      id: `ex_${game.nextExplorerSeq++}`,
      ownerId: active.id,
      value: val,
      hexId: action.hexId,
      status: 'land',
      boatId: null,
    });
    const tName = TERRAIN_META[game.tiles[action.hexId].terrain].name;
    // 日志严禁泄露分值，仅公开地形！
    addLog(game, 'place', `${active.name} 在一块${tName}部署了 1 名探险者（${10 - active.unplacedValues.length}/10）。`);
    advanceSetupTurn(game);
    return { ok: true };
  }

  // 0b. 开局布放初始船只（每人 2 艘，放紧邻陆地的空海域）
  if (game.phase === 'setup_boats') {
    if (action.type === 'auto_setup_rest') {
      active.autoSetup = true;
      action = { type: 'auto_place_one' };
    }
    if (action.type === 'auto_place_one') {
      const legalSea = getSetupBoatHexIds(game);
      if (!legalSea.length || active.unplacedBoats <= 0) return { ok: false, error: '无可放船位置' };
      const targetHex = legalSea[Math.floor(Math.random() * legalSea.length)];
      active.unplacedBoats -= 1;
      game.boats.push({ id: `bt_${game.nextBoatSeq++}`, hexId: targetHex });
      addLog(game, 'place', `${active.name} 在近海部署了 1 艘初始救生船（${2 - active.unplacedBoats}/2）。`);
      advanceSetupTurn(game);
      return { ok: true };
    }
    if (action.type !== 'place_boat') return { ok: false, error: '请点击紧邻岛屿的高亮近海格放置救生船' };
    if (active.unplacedBoats <= 0) return { ok: false, error: '你的初始船只已全部放完' };
    const legalSea = getSetupBoatHexIds(game);
    if (!legalSea.includes(action.hexId)) return { ok: false, error: '只能将船放到紧邻岛屿且无海蛇/他船的空海域' };

    active.unplacedBoats -= 1;
    game.boats.push({ id: `bt_${game.nextBoatSeq++}`, hexId: action.hexId });
    addLog(game, 'place', `${active.name} 在近海部署了 1 艘初始救生船（${2 - active.unplacedBoats}/2）。`);
    advanceSetupTurn(game);
    return { ok: true };
  }

  // 1. 移动阶段（含可选打 1 张红色行动手牌）
  if (game.phase === 'move') {
    if (action.type === 'play_hand_tile') {
      if (game.usedHandTileThisTurn) return { ok: false, error: '每回合最多主动打出 1 张秘宝板块' };
      const idx = active.handTiles.findIndex((t) => t.id === action.tileId);
      if (idx === -1) return { ok: false, error: '手牌中没有该板块' };
      const tile = active.handTiles[idx];
      const eff = TILE_EFFECTS[tile.effectId];
      if (eff.kind === 'defense') return { ok: false, error: '防御类秘宝无需主动点击，遇袭时自动生效！' };

      active.handTiles.splice(idx, 1);
      game.usedHandTileThisTurn = true;

      if (tile.effectId === 'action_dolphin') {
        game.movesLeft += 3;
        game.swimmerMaxSteps = Math.max(game.swimmerMaxSteps, 3);
        addLog(game, 'noble', `${active.name} 打出秘宝【${eff.name}】，本回合移动力 +3 且游泳者最多可游 3 格！`);
        return { ok: true };
      }
      if (tile.effectId === 'action_wind') {
        game.movesLeft += 3;
        addLog(game, 'noble', `${active.name} 打出秘宝【${eff.name}】，本回合移动力 +3（当前剩 ${game.movesLeft} 步）！`);
        return { ok: true };
      }
      if (tile.effectId === 'action_relocate_shark' || tile.effectId === 'action_relocate_whale') {
        const allowedTypes = tile.effectId === 'action_relocate_shark' ? ['shark'] : ['whale'];
        const candidates = game.creatures.filter(
          (c) => allowedTypes.includes(c.type) && getCreatureReachableHexes(game, c, 99, true).length > 0
        );
        if (candidates.length === 0) {
          addLog(game, 'system', `${active.name} 打出【${eff.name}】，但海域当前没有对应海怪。`);
          return { ok: true };
        }
        game.pendingHandEffect = { tileId: tile.id, effectId: tile.effectId, allowedTypes, maxSteps: 99, anyEmptySea: true };
        game.phase = 'hand_monster';
        addLog(game, 'noble', `${active.name} 打出秘宝【${eff.name}】，请选择目标海怪移至空海域！`);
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

      if (match.mode === 'walk') {
        exp.hexId = match.hexId;
        exp.status = 'land';
        exp.boatId = null;
        const tName = TERRAIN_META[game.tiles[match.hexId].terrain].name;
        addLog(game, 'place', `${active.name} 的探险者步行至相邻${tName}（剩 ${game.movesLeft} 步）。`);
      } else if (match.mode === 'rescue') {
        exp.hexId = match.hexId;
        exp.status = 'rescued';
        exp.boatId = null;
        const safeName = BOARD_TOPOLOGY.hexes[match.hexId].safeName || '安全岛';
        addLog(game, 'win_prop', `${active.name} 的 1 名探险者成功登上【${safeName}】永久获救！`);
      } else if (match.mode === 'board' || match.mode === 'board_same' || match.mode === 'boat_hop') {
        exp.hexId = match.hexId;
        exp.status = 'boat';
        exp.boatId = match.boatId;
        if (prevStatus === 'swimmer') {
          game.swimmerMovedCounts[exp.id] = (game.swimmerMovedCounts[exp.id] || 0) + 1;
        }
        const verb = match.mode === 'boat_hop' ? '换乘至相邻救生船' : '登上了救生船';
        addLog(game, 'buy', `${active.name} 的探险者${verb}（剩 ${game.movesLeft} 步）。`);
      } else if (match.mode === 'swim_in' || match.mode === 'swim') {
        exp.hexId = match.hexId;
        exp.status = 'swimmer';
        exp.boatId = null;
        if (prevStatus === 'swimmer') {
          game.swimmerMovedCounts[exp.id] = (game.swimmerMovedCounts[exp.id] || 0) + 1;
        }
        addLog(game, 'place', `${active.name} 的探险者${prevStatus === 'land' ? '下海游泳' : '在海中游进 1 格'}（剩 ${game.movesLeft} 步）。`);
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

      const crs = getCreaturesAtHex(game, match.hexId);
      let extraMsg = '';
      for (const cr of crs) {
        if (cr.type === 'serpent' || cr.type === 'whale') {
          const evs = resolveCreatureAttackAtHex(game, cr, match.hexId);
          if (evs.length) extraMsg += ' ' + evs.join(' ');
        }
      }
      const boatDesc = pax.length === 0 ? '空救生船' : `载有 ${pax.length} 人的救生船`;
      addLog(game, extraMsg ? 'boom' : 'buy', `${active.name} 划动${boatDesc}前进 1 格（剩 ${game.movesLeft} 步）。${extraMsg}`);

      if (checkAllExplorersResolved(game)) {
        finalizeGame(game, '全部探险者已撤离或遇难！');
        return { ok: true };
      }
      if (game.movesLeft <= 0) {
        enterSinkPhase(game);
      }
      return { ok: true };
    }

    return { ok: false, error: '移动阶段请移动探险者/船只、使用秘宝或结束移动' };
  }

  // 1b. 手牌驱离海怪阶段
  if (game.phase === 'hand_monster') {
    if (action.type === 'cancel_hand_monster') {
      game.pendingHandEffect = null;
      game.phase = game.movesLeft > 0 ? 'move' : 'sink';
      return { ok: true };
    }
    if (action.type !== 'move_creature') return { ok: false, error: '请选择海怪与空海域格' };
    const eff = game.pendingHandEffect;
    const cr = game.creatures.find((c) => c.id === action.creatureId && eff.allowedTypes.includes(c.type));
    if (!cr) return { ok: false, error: '该海怪不符合手牌调度条件' };
    const reachable = getCreatureReachableHexes(game, cr, eff.maxSteps, eff.anyEmptySea);
    if (!reachable.includes(action.toHexId)) return { ok: false, error: '只能移至无人的空海域格' };

    cr.hexId = action.toHexId;
    addLog(game, 'draft', `${active.name} 用秘宝将【${CREATURE_META[cr.type].name}】驱离至远处空海域！`);
    game.pendingHandEffect = null;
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

    const fallen = game.explorers.filter((e) => e.status === 'land' && e.hexId === action.hexId);
    for (const e of fallen) {
      e.status = 'swimmer';
      e.boatId = null;
    }
    const fallNote = fallen.length > 0 ? `（${summarizeOwners(game, fallen)} 落水！）` : '';

    const eff = TILE_EFFECTS[tile.effectId];
    game.lastEvent = {
      byName: active.name,
      terrain: TERRAIN_META[tile.terrain].name,
      effectId: eff.id,
      effectName: eff.name,
      kind: eff.kind,
    };

    if (tile.effectId === 'volcano') {
      addLog(game, 'final', `${active.name} 沉没山脉翻出【火山爆发】！亚特兰蒂斯瞬间毁灭！`);
      finalizeGame(game, '火山喷发！');
      return { ok: true };
    }

    if (tile.effectId === 'whirlpool') {
      const zone = [action.hexId, ...BOARD_TOPOLOGY.hexes[action.hexId].neighbors.filter((nb) => isSeaHex(game, nb))];
      const zoneSet = new Set(zone);
      const deadList = [];
      let deadBoats = 0;
      let deadCr = 0;
      for (const b of game.boats) if (zoneSet.has(b.hexId)) deadBoats++;
      game.boats = game.boats.filter((b) => !zoneSet.has(b.hexId));
      for (const e of game.explorers) {
        if ((e.status === 'swimmer' || e.status === 'boat') && zoneSet.has(e.hexId)) {
          e.status = 'dead';
          e.hexId = null;
          e.boatId = null;
          deadList.push(e);
        }
      }
      for (const c of game.creatures) if (zoneSet.has(c.hexId)) deadCr++;
      game.creatures = game.creatures.filter((c) => !zoneSet.has(c.hexId));
      const deadDetail = deadList.length > 0 ? `吞噬 ${summarizeOwners(game, deadList)}、` : '无人遇难，';
      addLog(
        game,
        deadList.length > 0 || deadBoats > 0 ? 'boom' : 'warn',
        `${active.name} 沉没${TERRAIN_META[tile.terrain].name}翻出【大漩涡】！${deadDetail}卷走 ${deadBoats} 艘船与 ${deadCr} 只海怪！`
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
          `${active.name} 沉没${TERRAIN_META[tile.terrain].name}翻出【发现救生船】！${boarded.length > 0 ? `${summarizeOwners(game, boarded)} 顺势登船！` : '空船浮现海域。'}`
        );
      } else {
        addLog(game, 'system', `${active.name} 沉没${TERRAIN_META[tile.terrain].name}翻出救生船（船只已达上限 12 艘）。${fallNote}`);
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
          `${active.name} 沉没${TERRAIN_META[tile.terrain].name}${fallNote}翻出【${eff.name}】！${evs.join(' ')}`
        );
      } else {
        addLog(game, 'system', `${active.name} 沉没${TERRAIN_META[tile.terrain].name}${fallNote}翻出${meta.name}（数量已达上限）。`);
      }
      beginCreaturePhase(game);
      return { ok: true };
    }

    // 红色手牌秘宝（行动或防御，对对手暗藏）
    if (eff.kind === 'hand' || eff.kind === 'defense') {
      active.handTiles.push({ id: tile.tileId, effectId: tile.effectId });
      game.lastEvent.secret = true;
      addLog(game, 'reserve', `${active.name} 沉没${TERRAIN_META[tile.terrain].name}${fallNote}，暗收 1 块秘宝板块。`);
      beginCreaturePhase(game);
      return { ok: true };
    }

    beginCreaturePhase(game);
    return { ok: true };
  }

  // 3. 海怪骰移动阶段
  if (game.phase === 'creature') {
    if (action.type === 'skip_creature') {
      addLog(game, 'pass', `${active.name} 选择不移动【${CREATURE_META[game.dieResult].name}】。`);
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
  const isViewerTurn = Boolean(active && active.id === viewerId && game.phase !== 'finished');

  const publicTiles = {};
  for (const [hId, t] of Object.entries(game.tiles)) {
    publicTiles[hId] = { terrain: t.terrain };
  }

  const safeRescued = {};
  for (const sId of BOARD_TOPOLOGY.safeIds) safeRescued[sId] = {};
  for (const e of game.explorers) {
    if (e.status === 'rescued' && e.hexId && safeRescued[e.hexId]) {
      safeRescued[e.hexId][e.ownerId] = (safeRescued[e.hexId][e.ownerId] || 0) + 1;
    }
  }

  const setupHexes =
    isViewerTurn && game.phase === 'setup_explorers'
      ? getSetupLandHexIds(game)
      : isViewerTurn && game.phase === 'setup_boats'
        ? getSetupBoatHexIds(game)
        : [];
  const sinkableHexes = isViewerTurn && game.phase === 'sink' ? getSinkableHexIds(game) : [];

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
          effectName: game.lastEvent.secret ? '秘宝板块（暗藏）' : game.lastEvent.effectName,
          kind: game.lastEvent.kind,
        }
      : null,
    terrainCounts: getTerrainCounts(game),
    sinkableTerrain: getSinkableTerrain(game),
    setupHexes,
    sinkableHexes,
    legalTargets: { explorerTargets, boatTargets, creatureTargets },
    tiles: publicTiles,
    boats: game.boats.map((b) => ({
      id: b.id,
      hexId: b.hexId,
      canControl: isViewerTurn && canControlBoat(game, viewerId, b.id),
    })),
    creatures: game.creatures.map((c) => ({ ...c })),
    explorers: game.explorers.map((e) => ({
      id: e.id,
      ownerId: e.ownerId,
      // 官方暗分规则：探险者一旦落子到棋盘上，包括本人在内全员均不可再偷看分值，直到终局揭晓！
      value: game.phase === 'finished' ? e.value : null,
      hexId: e.hexId,
      status: e.status,
      boatId: e.boatId,
    })),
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
        unplacedCount: p.unplacedValues.length,
        unplacedValues: isSelf ? p.unplacedValues.slice() : [],
        unplacedBoats: p.unplacedBoats,
        rescuedCount: rescued.length,
        // 终局才揭晓真实得分（对局中严格遵守暗分记忆规则）
        rescuedScore: game.phase === 'finished' ? rescued.reduce((s, e) => s + e.value, 0) : null,
        aliveCount: alive.length,
        deadCount: dead.length,
        handCount: p.handTiles.length,
        handTiles: isSelf
          ? p.handTiles.map((t) => ({
              id: t.id,
              effectId: t.effectId,
              kind: TILE_EFFECTS[t.effectId].kind,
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
    log: game.log.slice(-50),
  };
}

module.exports = {
  createInitialGame,
  applyAction,
  sanitizeStateForPlayer,
  getExplorerLegalTargets,
  getBoatLegalTargets,
  getCreatureReachableHexes,
  getSetupLandHexIds,
  getSetupBoatHexIds,
  getSinkableHexIds,
  getSinkableTerrain,
  canControlBoat,
  getBoatPassengers,
  hexDistanceAxial,
  BOARD_TOPOLOGY,
};
