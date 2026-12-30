'use strict';

const { CARD_DEFS, getValidTargets, mustPlayCountess } = require('./loveLetterEngine');

function chooseLoveLetterAIAction(game, player) {
  if (game.phase !== 'playing') return null;
  const hand = player.hand;
  if (!hand || hand.length === 0) return null;

  let playable = hand.slice();
  if (mustPlayCountess(hand)) {
    playable = hand.filter((c) => c.value === 7);
  } else if (hand.length === 2) {
    // 绝不主动打公主
    const nonPrincess = hand.filter((c) => c.value !== 8);
    if (nonPrincess.length > 0) playable = nonPrincess;
  }

  // 偏好顺序：侍女 > 侍卫 > 神父 > 伯爵夫人 > 低点数对比男爵 > 王子 > 国王
  playable.sort((a, b) => {
    const score = (c) => {
      if (c.value === 4) return 10;
      if (c.value === 1) return 9;
      if (c.value === 2) return 8;
      if (c.value === 7) return 7;
      if (c.value === 3) {
        const other = hand.find((h) => h.id !== c.id);
        return other && other.value >= 5 ? 9.5 : 3;
      }
      if (c.value === 5) {
        const other = hand.find((h) => h.id !== c.id);
        return other && other.value === 8 ? 1 : 6;
      }
      if (c.value === 6) return 4;
      return 0;
    };
    return score(b) - score(a);
  });

  const chosen = playable[0];
  const validTargets = getValidTargets(game, player.id, chosen.value);
  let targetId = null;
  let guessValue = null;

  if (validTargets.length > 0) {
    const nonSelfTargets = validTargets.filter((id) => id !== player.id);
    if (chosen.value === 5 && nonSelfTargets.length > 0) {
      targetId = nonSelfTargets[Math.floor(Math.random() * nonSelfTargets.length)];
    } else {
      targetId = validTargets[Math.floor(Math.random() * validTargets.length)];
    }
  }

  if (CARD_DEFS[chosen.value].guessCard && targetId) {
    // 基于场上可见弃牌动态猜还可能存在的牌
    const left = {};
    for (let v = 2; v <= 8; v++) left[v] = CARD_DEFS[v].count;
    for (const c of game.faceUpRemoved) if (c.value >= 2) left[c.value] -= 1;
    for (const p of game.players) {
      for (const c of p.discards) if (c.value >= 2) left[c.value] -= 1;
    }
    for (const c of player.hand) if (c.value >= 2) left[c.value] -= 1;
    const pool = [];
    for (let v = 2; v <= 8; v++) {
      for (let k = 0; k < Math.max(0, left[v]); k++) pool.push(v);
    }
    guessValue = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : 2;
  }

  return { type: 'play', cardId: chosen.id, targetId, guessValue };
}

module.exports = { chooseLoveLetterAIAction };
