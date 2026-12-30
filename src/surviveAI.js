'use strict';

const {
  BOARD_TOPOLOGY,
  CREATURE_META,
  hexDistanceAxial,
} = require('./surviveData');
const {
  getExplorerLegalTargets,
  getBoatLegalTargets,
  getCreatureReachableHexes,
  getSinkableHexIds,
  getBoatPassengers,
} = require('./surviveEngine');

function distToNearestSafe(hId) {
  const node = BOARD_TOPOLOGY.hexes[hId];
  if (!node) return 99;
  let best = 99;
  for (const sId of BOARD_TOPOLOGY.safeIds) {
    const d = hexDistanceAxial(node, BOARD_TOPOLOGY.hexes[sId]);
    if (d < best) best = d;
  }
  return best;
}

function chooseBestCreatureMove(game, player, allowedTypes, maxSteps, anyEmptySea = false) {
  const candidates = game.creatures.filter((c) => allowedTypes.includes(c.type));
  let best = null;
  let bestScore = -1e9;

  for (const cr of candidates) {
    const reach = getCreatureReachableHexes(game, cr, maxSteps, anyEmptySea);
    for (const toHexId of reach) {
      let score = 0;
      if (anyEmptySea) {
        // 把海怪送离自己探险者越远越好
        let minOwn = 99;
        for (const e of game.explorers) {
          if (e.ownerId === player.id && (e.status === 'swimmer' || e.status === 'boat') && e.hexId) {
            const d = hexDistanceAxial(BOARD_TOPOLOGY.hexes[toHexId], BOARD_TOPOLOGY.hexes[e.hexId]);
            if (d < minOwn) minOwn = d;
          }
        }
        score = minOwn * 5 + Math.random();
      } else {
        const swimmers = game.explorers.filter((e) => e.status === 'swimmer' && e.hexId === toHexId);
        const boats = game.boats.filter((b) => b.hexId === toHexId);
        if (cr.type === 'shark') {
          for (const s of swimmers) {
            score += s.ownerId === player.id ? -30 - s.value * 4 : 25 + 12;
          }
        } else if (cr.type === 'whale') {
          for (const b of boats) {
            const pax = getBoatPassengers(game, b.id);
            for (const p of pax) {
              score += p.ownerId === player.id ? -22 - p.value * 3 : 20 + 8;
            }
          }
        } else if (cr.type === 'serpent') {
          for (const s of swimmers) {
            score += s.ownerId === player.id ? -35 - s.value * 5 : 30 + 12;
          }
          for (const b of boats) {
            const pax = getBoatPassengers(game, b.id);
            for (const p of pax) {
              score += p.ownerId === player.id ? -35 - p.value * 5 : 28 + 10;
            }
          }
        }
        // 若没有直接击杀，则向对手最近的海上单位靠拢
        if (score === 0) {
          let minOpp = 99;
          for (const e of game.explorers) {
            if (e.ownerId !== player.id && (e.status === 'swimmer' || e.status === 'boat') && e.hexId) {
              const d = hexDistanceAxial(BOARD_TOPOLOGY.hexes[toHexId], BOARD_TOPOLOGY.hexes[e.hexId]);
              if (d < minOpp) minOpp = d;
            }
          }
          score = -minOpp * 2 + Math.random() * 1.5;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = { type: 'move_creature', creatureId: cr.id, toHexId };
      }
    }
  }
  return best;
}

function chooseSurviveAIAction(game, player) {
  if (!game || !player) return null;

  // 1. 移动阶段
  if (game.phase === 'move') {
    // 若手里有行动板块且本回合还没用过，优先打加速类板块
    if (!game.usedHandTileThisTurn && player.handTiles.length > 0) {
      const boost = player.handTiles.find((t) => t.effectId === 'action_dolphin' || t.effectId === 'action_wind');
      if (boost && game.movesLeft <= 2) {
        return { type: 'play_hand_tile', tileId: boost.id };
      }
      const attackTile = player.handTiles.find((t) => t.effectId === 'action_shark' || t.effectId === 'action_whale');
      if (attackTile && Math.random() < 0.45) {
        const allow = attackTile.effectId === 'action_shark' ? ['shark'] : ['whale'];
        if (game.creatures.some((c) => allow.includes(c.type))) {
          return { type: 'play_hand_tile', tileId: attackTile.id };
        }
      }
    }

    if (game.movesLeft <= 0) return { type: 'end_move' };

    let bestAct = null;
    let bestScore = -1e9;

    // 评估移动可控船只
    for (const boat of game.boats) {
      const legal = getBoatLegalTargets(game, player.id, boat);
      if (!legal.length) continue;
      const curD = distToNearestSafe(boat.hexId);
      const pax = getBoatPassengers(game, boat.id);
      const myVal = pax.filter((e) => e.ownerId === player.id).reduce((s, e) => s + e.value, 0);
      const oppCnt = pax.filter((e) => e.ownerId !== player.id).length;

      for (const t of legal) {
        if (t.hazards.includes('serpent') || t.hazards.includes('whale')) continue;
        const newD = distToNearestSafe(t.hexId);
        let score = (curD - newD) * (18 + myVal * 2.5) - oppCnt * 2 + Math.random();
        // 如果船上刚好满载或接近安全岛，优先划船靠近安全岛
        if (newD === 1) score += 26 + myVal * 2;
        if (score > bestScore) {
          bestScore = score;
          bestAct = { type: 'move_boat', boatId: boat.id, toHexId: t.hexId };
        }
      }
    }

    // 评估移动探险者（优先高分探险者直接登安全岛 / 上船 / 向海岸靠拢）
    const myExps = game.explorers.filter((e) => e.ownerId === player.id && e.status !== 'rescued' && e.status !== 'dead');
    for (const exp of myExps) {
      const legal = getExplorerLegalTargets(game, player.id, exp);
      const curD = distToNearestSafe(exp.hexId);
      const valW = exp.value * 4;

      for (const t of legal) {
        if (t.mode === 'disembark_water' || t.mode === 'disembark_land') continue;
        let score = 0;
        if (t.mode === 'rescue') {
          score = 200 + valW * 8;
        } else if (t.mode === 'board' || t.mode === 'board_same') {
          const newD = distToNearestSafe(t.hexId);
          score = 60 + valW * 4 + (curD - newD) * 10;
        } else if (t.mode === 'swim') {
          const newD = distToNearestSafe(t.hexId);
          score = (curD - newD) * (20 + valW * 2);
          if (newD === 1) score += 25;
        } else if (t.mode === 'walk') {
          const newD = distToNearestSafe(t.hexId);
          // 若当前站在即将优先沉没的沙滩上，强烈鼓励往更靠海/靠船处移动
          const onBeach = game.tiles[exp.hexId] && game.tiles[exp.hexId].terrain === 'beach';
          score = (curD - newD) * (12 + valW) + (onBeach ? 6 : 0);
          // 若目标格旁边有空位船，大幅加分
          const adjBoat = BOARD_TOPOLOGY.hexes[t.hexId].neighbors.some((nb) =>
            game.boats.some((b) => b.hexId === nb && getBoatPassengers(game, b.id).length < 3)
          );
          if (adjBoat) score += 16 + valW;
        } else if (t.mode === 'swim_in') {
          const newD = distToNearestSafe(t.hexId);
          score = (curD - newD) * (10 + valW) - 4;
          if (newD === 1) score += 30 + valW * 2;
        }
        score += Math.random() * 1.5;
        if (score > bestScore) {
          bestScore = score;
          bestAct = { type: 'move_explorer', explorerId: exp.id, toHexId: t.hexId, boatId: t.boatId };
        }
      }
    }

    if (bestAct && bestScore > -10) return bestAct;
    return { type: 'end_move' };
  }

  // 1b. 手牌调度海怪阶段
  if (game.phase === 'hand_monster' && game.pendingHandEffect) {
    const eff = game.pendingHandEffect;
    const mv = chooseBestCreatureMove(game, player, eff.allowedTypes, eff.maxSteps, eff.anyEmptySea);
    return mv || { type: 'cancel_hand_monster' };
  }

  // 2. 沉岛阶段：优先沉没有对手探险者、避开自己高分探险者的合法板块
  if (game.phase === 'sink') {
    const legal = getSinkableHexIds(game);
    let bestHex = legal[0];
    let bestScore = -1e9;
    for (const hId of legal) {
      const onTile = game.explorers.filter((e) => e.status === 'land' && e.hexId === hId);
      let score = Math.random() * 2;
      for (const e of onTile) {
        if (e.ownerId === player.id) score -= 25 + e.value * 4;
        else score += 22;
      }
      if (score > bestScore) {
        bestScore = score;
        bestHex = hId;
      }
    }
    return { type: 'sink_tile', hexId: bestHex };
  }

  // 3. 海怪骰移动阶段
  if (game.phase === 'creature' && game.dieResult) {
    const meta = CREATURE_META[game.dieResult];
    const mv = chooseBestCreatureMove(game, player, [game.dieResult], meta.maxSteps, false);
    return mv || { type: 'skip_creature' };
  }

  return null;
}

module.exports = { chooseSurviveAIAction };
