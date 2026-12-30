'use strict';

const { GEM_COLORS, ALL_TOKEN_COLORS } = require('./gameData');
const {
  calculatePayment,
  getBonuses,
  getScore,
  totalTokens,
} = require('./gameEngine');

function deficitForCard(player, card) {
  const bonuses = getBonuses(player);
  const deficit = {};
  let totalDeficit = 0;
  for (const c of GEM_COLORS) {
    const need = Math.max(0, (card.cost[c] || 0) - bonuses[c] - (player.tokens[c] || 0));
    deficit[c] = need;
    totalDeficit += need;
  }
  return {
    deficit,
    netNeededAfterGold: Math.max(0, totalDeficit - (player.tokens.gold || 0)),
    totalDeficit,
  };
}

function nobleHelpMap(player, nobles) {
  const bonuses = getBonuses(player);
  const help = { white: 0, blue: 0, green: 0, red: 0, black: 0 };
  for (const noble of nobles) {
    let missingTotal = 0;
    const missingColors = [];
    for (const c of GEM_COLORS) {
      const m = Math.max(0, (noble.req[c] || 0) - bonuses[c]);
      missingTotal += m;
      if (m > 0) missingColors.push(c);
    }
    if (missingTotal > 0 && missingTotal <= 6) {
      const weight = 1 / missingTotal;
      for (const c of missingColors) {
        help[c] += weight;
      }
    }
  }
  return help;
}

function chooseReturnTokens(game, player) {
  const excess = game.pendingReturnCount;
  const bonuses = getBonuses(player);
  const candidates = [
    ...player.reserved,
    ...game.board[1],
    ...game.board[2],
    ...game.board[3],
  ];
  const demand = { white: 0, blue: 0, green: 0, red: 0, black: 0 };
  for (const card of candidates) {
    const { netNeededAfterGold, deficit } = deficitForCard(player, card);
    if (netNeededAfterGold <= 4) {
      const w = (card.points + 1) / (netNeededAfterGold + 1);
      for (const c of GEM_COLORS) demand[c] += deficit[c] * w;
    }
  }

  const ret = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
  const sim = { ...player.tokens };

  for (let i = 0; i < excess; i++) {
    let worstColor = null;
    let worstScore = Infinity;
    for (const c of ALL_TOKEN_COLORS) {
      if (sim[c] <= 0) continue;
      let keepScore;
      if (c === 'gold') {
        keepScore = 1000; // 尽量不退黄金
      } else {
        keepScore = demand[c] - bonuses[c] * 0.4 - sim[c] * 0.25;
      }
      if (keepScore < worstScore) {
        worstScore = keepScore;
        worstColor = c;
      }
    }
    if (!worstColor) break;
    sim[worstColor] -= 1;
    ret[worstColor] += 1;
  }

  return { type: 'return_tokens', tokens: ret };
}

function chooseAIAction(game, player) {
  if (game.phase === 'return_tokens') {
    return chooseReturnTokens(game, player);
  }
  if (game.phase === 'choose_noble') {
    return { type: 'choose_noble', nobleId: game.pendingNobleIds[0] };
  }

  const bonuses = getBonuses(player);
  const scoreNow = getScore(player);
  const nobleHelp = nobleHelpMap(player, game.nobles);
  const currentTokensCount = totalTokens(player.tokens);

  // 1. 尝试寻找当前买得起的发展卡
  const buyables = [];
  for (const c of player.reserved) {
    const pay = calculatePayment(player, c);
    if (pay.affordable) buyables.push({ card: c, source: 'buy_reserved', pay });
  }
  for (const lv of [3, 2, 1]) {
    for (const c of game.board[lv]) {
      const pay = calculatePayment(player, c);
      if (pay.affordable) buyables.push({ card: c, source: 'buy_open', pay });
    }
  }

  if (buyables.length > 0) {
    let best = null;
    let bestVal = -Infinity;
    for (const item of buyables) {
      const { card, source } = item;
      const netCost = GEM_COLORS.reduce(
        (s, col) => s + Math.max(0, (card.cost[col] || 0) - bonuses[col]),
        0
      );
      const completesNoble = game.nobles.some((n) =>
        GEM_COLORS.every((col) => bonuses[col] + (card.bonus === col ? 1 : 0) >= (n.req[col] || 0))
      );
      const winsNow = scoreNow + card.points + (completesNoble ? 3 : 0) >= 15;
      let val =
        card.points * 4.5 +
        (completesNoble ? 11 : 0) +
        (winsNow ? 100 : 0) +
        nobleHelp[card.bonus] * 4 +
        (card.level === 1 && player.cards.length < 6 ? 2.2 : 0) +
        (source === 'buy_reserved' ? 0.6 : 0) -
        netCost * 0.45 -
        item.pay.goldNeeded * 0.25;
      // 略微偏好已有较少的颜色，或配合贵族
      if (bonuses[card.bonus] < 3) val += 0.5;

      if (val > bestVal) {
        bestVal = val;
        best = item;
      }
    }
    return { type: best.source, cardId: best.card.id };
  }

  // 2. 评估最想追的目标卡，计算拿宝石权重
  const targetWeights = { white: 0.1, blue: 0.1, green: 0.1, red: 0.1, black: 0.1 };
  const allVisible = [
    ...player.reserved.map((c) => ({ card: c, isReserved: true })),
    ...game.board[1].map((c) => ({ card: c, isReserved: false })),
    ...game.board[2].map((c) => ({ card: c, isReserved: false })),
    ...game.board[3].map((c) => ({ card: c, isReserved: false })),
  ];

  let bestReserveCandidate = null;
  let bestReserveScore = -Infinity;

  for (const entry of allVisible) {
    const { card, isReserved } = entry;
    const { deficit, netNeededAfterGold } = deficitForCard(player, card);
    if (netNeededAfterGold <= 6) {
      const value =
        (card.points * 2.5 + 1.5 + nobleHelp[card.bonus] * 2.2 + (isReserved ? 2.5 : 0)) /
        (netNeededAfterGold + 1.2);
      for (const c of GEM_COLORS) {
        if (deficit[c] > 0) targetWeights[c] += deficit[c] * value;
      }
    }
    if (!isReserved && player.reserved.length < 3) {
      const rs =
        card.points * 2.2 +
        (card.level === 3 && netNeededAfterGold <= 5 ? 5 : 0) +
        (card.level === 2 && netNeededAfterGold <= 3 ? 3 : 0) -
        netNeededAfterGold * 1.1;
      if (rs > bestReserveScore) {
        bestReserveScore = rs;
        bestReserveCandidate = card;
      }
    }
  }

  // 若手牌已满 8+ 且买不起，或黄金还有且碰到极好高分卡时保留
  if (
    bestReserveCandidate &&
    player.reserved.length < 3 &&
    ((currentTokensCount >= 8 && game.bank.gold > 0) ||
      (bestReserveCandidate.points >= 3 && game.bank.gold > 0 && Math.random() < 0.35))
  ) {
    return { type: 'reserve_open', cardId: bestReserveCandidate.id };
  }

  // 3. 检查是否适合拿 2 个同色（堆里 >= 4 且需求集中）
  const availColors = GEM_COLORS.filter((c) => game.bank[c] > 0);
  const sortedColors = availColors.slice().sort((a, b) => targetWeights[b] - targetWeights[a]);

  if (sortedColors.length > 0 && currentTokensCount <= 8) {
    const topColor = sortedColors[0];
    const secondWeight = sortedColors[1] ? targetWeights[sortedColors[1]] : 0;
    if (game.bank[topColor] >= 4 && targetWeights[topColor] > secondWeight * 1.55) {
      return { type: 'take_same', color: topColor };
    }
  }

  // 4. 拿 1-3 个不同颜色常规宝石
  if (sortedColors.length > 0) {
    const pick = sortedColors.slice(0, Math.min(3, sortedColors.length));
    return { type: 'take_different', colors: pick };
  }

  // 5. 保底：保留牌
  if (player.reserved.length < 3) {
    for (const lv of [1, 2, 3]) {
      if (game.board[lv].length > 0) {
        return { type: 'reserve_open', cardId: game.board[lv][0].id };
      }
    }
    for (const lv of [1, 2, 3]) {
      if (game.decks[lv].length > 0) {
        return { type: 'reserve_deck', level: lv };
      }
    }
  }

  return { type: 'pass' };
}

module.exports = { chooseAIAction };
