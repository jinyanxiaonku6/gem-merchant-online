'use strict';

const { SPELLS } = require('./abracaEngine');

function chooseAbracaAIAction(game, player) {
  if (game.phase !== 'casting') return null;
  // 若已成功施法 >= 1 次，且没有把握继续连锁，就见好就收
  const unknown = {};
  for (let v = 1; v <= 8; v++) unknown[v] = SPELLS[v].count - (game.usedCounts[v] || 0);
  for (const p of game.players) {
    if (p.id === player.id) continue;
    for (const s of p.hand) unknown[s.value] -= 1;
  }
  const seen = game.privateSecrets[player.id] || [];
  for (const v of seen) unknown[v] -= 1;

  if (game.castCountThisTurn >= 1) {
    // 计算 >= chainMin 里最有把握的一项
    let bestProb = 0;
    let bestSpell = null;
    const totalUnknown = Object.values(unknown).reduce((s, n) => s + Math.max(0, n), 0);
    for (let v = game.chainMin; v <= 8; v++) {
      const cnt = Math.max(0, unknown[v]);
      if (cnt > bestProb) {
        bestProb = cnt;
        bestSpell = v;
      }
    }
    const prob = totalUnknown > 0 ? bestProb / totalUnknown : 0;
    if (prob < 0.35 || Math.random() < 0.45) {
      return { type: 'end_turn' };
    }
    if (bestSpell) return { type: 'cast', spellValue: bestSpell };
    return { type: 'end_turn' };
  }

  // 本回合首次施法：按未知数量加权选最可能的法术
  const candidates = [];
  for (let v = 1; v <= 8; v++) {
    const cnt = Math.max(0, unknown[v]);
    for (let k = 0; k < cnt; k++) candidates.push(v);
  }
  const pick = candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : 8;
  return { type: 'cast', spellValue: pick };
}

module.exports = { chooseAbracaAIAction };
