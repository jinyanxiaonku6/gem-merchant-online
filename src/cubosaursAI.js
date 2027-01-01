'use strict';

const { scoreCollection, getLegalPassCardIds } = require('./cubosaursEngine');

function simulatePlayerScore(players, targetId, overrideCollection, overrideEndTiles, extraDna = 0) {
  const simPlayers = players.map((p) => {
    if (p.id !== targetId) return p;
    return {
      ...p,
      collection: overrideCollection,
      endRoundTiles: overrideEndTiles || p.endRoundTiles,
    };
  });
  const meSim = simPlayers.find((p) => p.id === targetId);
  return scoreCollection(meSim, simPlayers).total + extraDna * 0.55;
}

function chooseCubosaursAIAction(game, aiPlayer) {
  if (!game || game.phase !== 'decision') return null;
  const me = game.players.find((p) => p.id === aiPlayer.id);
  if (!me) return null;

  const baseVal = simulatePlayerScore(game.players, me.id, me.collection, me.endRoundTiles, 0);

  // 1) 评估是否值得买 1 张 DNA 进化板块
  if (!game.boughtTileThisTurn && game.dnaMarket.length > 0) {
    // 优先考虑高性价比轮末加分
    for (const tile of game.dnaMarket) {
      if (me.dna < tile.cost) continue;
      if (tile.id === 't1_types') {
        const types = new Set(me.collection.map((c) => c.type)).size;
        if (types >= 5 || (game.deck.length <= 6 && types >= 4)) {
          return { type: 'buy_tile', tileId: tile.id };
        }
      }
      if (tile.id === 't2_eggs') {
        const eggs = me.collection.filter((c) => c.type === 'egg').length;
        if (eggs >= 2) return { type: 'buy_tile', tileId: tile.id };
      }
    }

    // 销毁己方最拖分单卡（收益 >= 4 分时出手）
    const destroySelf = game.dnaMarket.find((t) => t.id === 't6_destroy_self' && me.dna >= t.cost);
    if (destroySelf && me.collection.length > 1) {
      let bestCard = null;
      let bestGain = 3.5;
      for (const c of me.collection) {
        const after = me.collection.filter((x) => x.id !== c.id);
        const gain = simulatePlayerScore(game.players, me.id, after, me.endRoundTiles, -destroySelf.cost) - baseVal;
        if (gain > bestGain) {
          bestGain = gain;
          bestCard = c;
        }
      }
      if (bestCard) return { type: 'buy_tile', tileId: destroySelf.id, myCardId: bestCard.id };
    }

    // 若当前手牌极毒且自己没法合法传走，用「空手转交」直接避坑
    const freePass = game.dnaMarket.find((t) => t.id === 't4_free_pass' && me.dna >= t.cost);
    if (freePass) {
      const keepDna = game.hand.filter((c) => c.hasDna).length;
      const keepVal = simulatePlayerScore(game.players, me.id, me.collection.concat(game.hand), me.endRoundTiles, keepDna);
      if (keepVal - baseVal <= -3.5) {
        return { type: 'buy_tile', tileId: freePass.id };
      }
    }

    // 偷取对手让我大涨分的牌
    const stealTile = game.dnaMarket.find((t) => t.id === 't8_steal' && me.dna >= t.cost);
    if (stealTile) {
      let bestMove = null;
      let bestGain = 4.5;
      for (const opp of game.players) {
        if (opp.id === me.id) continue;
        for (const c of opp.collection) {
          const simPlayers = game.players.map((p) => {
            if (p.id === me.id) return { ...p, collection: p.collection.concat([c]) };
            if (p.id === opp.id) return { ...p, collection: p.collection.filter((x) => x.id !== c.id) };
            return p;
          });
          const myAfter = scoreCollection(simPlayers.find((p) => p.id === me.id), simPlayers).total - stealTile.cost * 0.5;
          const gain = myAfter - baseVal;
          if (gain > bestGain) {
            bestGain = gain;
            bestMove = { type: 'buy_tile', tileId: stealTile.id, targetPlayerId: opp.id, targetCardId: c.id };
          }
        }
      }
      if (bestMove) return bestMove;
    }
  }

  // 2) 比较「直接收下当前手牌」与「贴出各合法卡牌传走」的得分变化
  const keepDna = game.hand.filter((c) => c.hasDna).length;
  const keepScore = simulatePlayerScore(game.players, me.id, me.collection.concat(game.hand), me.endRoundTiles, keepDna);

  const legalPassIds = getLegalPassCardIds(game, me);
  if (legalPassIds.length === 0) {
    return { type: 'keep' };
  }

  let bestPassId = null;
  let bestPassScore = -Infinity;
  for (const cid of legalPassIds) {
    const afterCol = me.collection.filter((c) => c.id !== cid);
    const sc = simulatePlayerScore(game.players, me.id, afterCol, me.endRoundTiles, 0);
    // 稍微加一点随机微扰避免机械同质
    const jitter = (Math.random() - 0.5) * 0.35;
    if (sc + jitter > bestPassScore) {
      bestPassScore = sc + jitter;
      bestPassId = cid;
    }
  }

  // 手牌堆太厚时如果收下不算太亏，倾向收下避免越滚越大；若收下收益 >= 传走收益则收下
  if (keepScore >= bestPassScore - (game.hand.length >= 4 ? 0.6 : 0.1)) {
    return { type: 'keep' };
  }
  return { type: 'pass', cardId: bestPassId };
}

module.exports = { chooseCubosaursAIAction };
