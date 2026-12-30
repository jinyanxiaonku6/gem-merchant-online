'use strict';

const { findTargetRow, rowBulls } = require('./take6Engine');

function chooseTake6AIAction(game, player) {
  if (game.phase === 'choose_row' && game.choosingPlayerId === player.id) {
    // 选牛头最少的那一排（若相同选牌少的）
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < game.rows.length; i++) {
      const b = rowBulls(game.rows[i]);
      const score = b * 10 + game.rows[i].length;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return { type: 'choose_row', rowIndex: bestIdx };
  }

  if (game.phase === 'pick' && !game.pendingPicks[player.id] && player.hand.length > 0) {
    const minRowBulls = Math.min(...game.rows.map((r) => rowBulls(r)));
    let bestCard = player.hand[0];
    let bestDanger = Infinity;

    for (const card of player.hand) {
      const tIdx = findTargetRow(game.rows, card.value);
      let danger;
      if (tIdx === -1) {
        danger = minRowBulls * 2.2 + 3.5;
      } else {
        const row = game.rows[tIdx];
        const diff = card.value - row[row.length - 1].value;
        const len = row.length;
        const rBulls = rowBulls(row);
        if (len === 5) {
          danger = rBulls * 4 + 20;
        } else if (len === 4) {
          danger = rBulls * 1.4 + Math.min(diff, 12) * 0.45 + 4;
        } else {
          danger = len * 0.9 + Math.min(diff, 15) * 0.25 + (card.bulls >= 5 ? 0.8 : 0);
        }
      }
      // 加一点随机波动让对局更鲜活
      danger += Math.random() * 1.4;
      if (danger < bestDanger) {
        bestDanger = danger;
        bestCard = card;
      }
    }
    return { type: 'pick', value: bestCard.value };
  }

  return null;
}

module.exports = { chooseTake6AIAction };
