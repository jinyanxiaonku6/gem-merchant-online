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
  getSetupLandHexIds,
  getSetupBoatHexIds,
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
            score += s.ownerId === player.id ? -32 - s.value * 4 : 28 + 10;
          }
        } else if (cr.type === 'whale') {
          for (const b of boats) {
            const pax = getBoatPassengers(game, b.id);
            for (const p of pax) {
              score += p.ownerId === player.id ? -24 - p.value * 3 : 22 + 8;
            }
          }
        } else if (cr.type === 'serpent') {
          for (const s of swimmers) {
            score += s.ownerId === player.id ? -36 - s.value * 5 : 32 + 12;
          }
          for (const b of boats) {
            const pax = getBoatPassengers(game, b.id);
            for (const p of pax) {
              score += p.ownerId === player.id ? -36 - p.value * 5 : 30 + 10;
            }
          }
        }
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

  // 0a. 开局选分值部署探险者：高分放离岸近的山脉/森林，低分放沙滩诱饵
  if (game.phase === 'setup_explorers') {
    const legalLand = getSetupLandHexIds(game);
    if (!legalLand.length || !player.unplacedValues.length) return null;
    const val = player.unplacedValues[0]; // 从高分到低分依次部署
    let bestHex = legalLand[0];
    let bestScore = -1e9;
    for (const hId of legalLand) {
      const terrain = game.tiles[hId].terrain;
      const dist = distToNearestSafe(hId);
      const isCoastal = BOARD_TOPOLOGY.hexes[hId].neighbors.some((nb) => !game.tiles[nb]);
      let score = -dist * 4 + Math.random() * 3;
      if (val >= 4) {
        // 高分优先选靠海且不易早沉的森林/山脉
        score += terrain === 'forest' ? 10 : terrain === 'mountain' ? 8 : 3;
        if (isCoastal) score += 8;
      } else {
        score += terrain === 'beach' ? 5 : 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestHex = hId;
      }
    }
    return { type: 'place_explorer', value: val, hexId: bestHex };
  }

  // 0b. 开局部署初始救生船：贴近己方高分探险者且朝向最近安全岛
  if (game.phase === 'setup_boats') {
    const legalSea = getSetupBoatHexIds(game);
    if (!legalSea.length) return null;
    const myExps = game.explorers.filter((e) => e.ownerId === player.id);
    let bestHex = legalSea[0];
    let bestScore = -1e9;
    for (const hId of legalSea) {
      let score = -distToNearestSafe(hId) * 3 + Math.random() * 2;
      const nbs = BOARD_TOPOLOGY.hexes[hId].neighbors;
      for (const e of myExps) {
        if (nbs.includes(e.hexId)) score += e.value * 4;
      }
      if (score > bestScore) {
        bestScore = score;
        bestHex = hId;
      }
    }
    return { type: 'place_boat', hexId: bestHex };
  }

  // 1. 移动阶段
  if (game.phase === 'move') {
    if (!game.usedHandTileThisTurn && player.handTiles.length > 0) {
      const boost = player.handTiles.find((t) => t.effectId === 'action_dolphin' || t.effectId === 'action_wind');
      if (boost && game.movesLeft <= 2) {
        return { type: 'play_hand_tile', tileId: boost.id };
      }
      const reloc = player.handTiles.find((t) => t.effectId === 'action_relocate_shark' || t.effectId === 'action_relocate_whale');
      if (reloc && Math.random() < 0.35) {
        const allow = reloc.effectId === 'action_relocate_shark' ? ['shark'] : ['whale'];
        if (game.creatures.some((c) => allow.includes(c.type))) {
          return { type: 'play_hand_tile', tileId: reloc.id };
        }
      }
    }

    if (game.movesLeft <= 0) return { type: 'end_move' };

    let bestAct = null;
    let bestScore = -1e9;

    // 评估移动可控船只（含空船向己方靠拢，载人船奔向最近安全岛）
    for (const boat of game.boats) {
      const legal = getBoatLegalTargets(game, player.id, boat);
      if (!legal.length) continue;
      const pax = getBoatPassengers(game, boat.id);
      const curD = distToNearestSafe(boat.hexId);
      const myVal = pax.filter((e) => e.ownerId === player.id).reduce((s, e) => s + e.value, 0);
      const oppCnt = pax.filter((e) => e.ownerId !== player.id).length;

      for (const t of legal) {
        if (t.hazards.includes('serpent') || t.hazards.includes('whale')) continue;
        let score = -5;
        if (pax.length > 0 && myVal > 0) {
          const newD = distToNearestSafe(t.hexId);
          score = (curD - newD) * (20 + myVal * 2.5) - oppCnt * 2 + Math.random();
          if (newD === 1) score += 28 + myVal * 2;
        } else if (pax.length === 0) {
          // 空船若旁边有己方落水者则靠过去接人
          const mySwimmers = game.explorers.filter((e) => e.ownerId === player.id && e.status === 'swimmer' && e.hexId);
          if (mySwimmers.some((s) => s.hexId === t.hexId)) score = 35;
        }
        if (score > bestScore) {
          bestScore = score;
          bestAct = { type: 'move_boat', boatId: boat.id, toHexId: t.hexId };
        }
      }
    }

    // 评估移动探险者
    const myExps = game.explorers.filter((e) => e.ownerId === player.id && e.status !== 'rescued' && e.status !== 'dead');
    for (const exp of myExps) {
      const legal = getExplorerLegalTargets(game, player.id, exp);
      const curD = distToNearestSafe(exp.hexId);
      const valW = exp.value * 4;

      for (const t of legal) {
        if (t.mode === 'disembark_water') continue;
        let score = 0;
        if (t.mode === 'rescue') {
          score = 220 + valW * 8;
        } else if (t.mode === 'board' || t.mode === 'board_same' || t.mode === 'boat_hop') {
          const newD = distToNearestSafe(t.hexId);
          score = 65 + valW * 4 + (curD - newD) * 10;
        } else if (t.mode === 'swim') {
          const newD = distToNearestSafe(t.hexId);
          score = (curD - newD) * (22 + valW * 2);
          if (newD === 1) score += 26;
        } else if (t.mode === 'walk') {
          const newD = distToNearestSafe(t.hexId);
          const onBeach = game.tiles[exp.hexId] && game.tiles[exp.hexId].terrain === 'beach';
          score = (curD - newD) * (12 + valW) + (onBeach ? 6 : 0);
          const adjBoat = BOARD_TOPOLOGY.hexes[t.hexId].neighbors.some((nb) =>
            game.boats.some((b) => b.hexId === nb && getBoatPassengers(game, b.id).length < 3)
          );
          if (adjBoat) score += 18 + valW;
        } else if (t.mode === 'swim_in') {
          const newD = distToNearestSafe(t.hexId);
          score = (curD - newD) * (10 + valW) - 5;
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

  // 1b. 手牌驱离海怪
  if (game.phase === 'hand_monster' && game.pendingHandEffect) {
    const eff = game.pendingHandEffect;
    const mv = chooseBestCreatureMove(game, player, eff.allowedTypes, eff.maxSteps, eff.anyEmptySea);
    return mv || { type: 'cancel_hand_monster' };
  }

  // 2. 沉岛阶段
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
