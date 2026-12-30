'use strict';

const { GEM_COLORS, ALL_TOKEN_COLORS, GEM_META, DEVELOPMENT_CARDS, NOBLES } = require('./gameData');

const WINNING_SCORE = 15;
const MAX_TOKENS = 10;
const MAX_RESERVED = 3;

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function emptyGems(includeGold = false) {
  const obj = { white: 0, blue: 0, green: 0, red: 0, black: 0 };
  if (includeGold) obj.gold = 0;
  return obj;
}

function totalTokens(tokens) {
  return ALL_TOKEN_COLORS.reduce((sum, c) => sum + (tokens[c] || 0), 0);
}

function getBonuses(player) {
  const b = emptyGems(false);
  for (const card of player.cards) {
    b[card.bonus] += 1;
  }
  return b;
}

function getCardPoints(player) {
  return player.cards.reduce((sum, c) => sum + c.points, 0);
}

function getNoblePoints(player) {
  return player.nobles.reduce((sum, n) => sum + n.points, 0);
}

function getScore(player) {
  return getCardPoints(player) + getNoblePoints(player);
}

function calculatePayment(player, card) {
  const bonuses = getBonuses(player);
  const pay = emptyGems(true);
  let goldNeeded = 0;
  for (const c of GEM_COLORS) {
    const net = Math.max(0, (card.cost[c] || 0) - bonuses[c]);
    const available = player.tokens[c] || 0;
    const fromTokens = Math.min(available, net);
    pay[c] = fromTokens;
    goldNeeded += net - fromTokens;
  }
  pay.gold = goldNeeded;
  const affordable = goldNeeded <= (player.tokens.gold || 0);
  return { affordable, pay, goldNeeded, shortfall: Math.max(0, goldNeeded - (player.tokens.gold || 0)) };
}

function eligibleNobles(player, boardNobles) {
  const bonuses = getBonuses(player);
  return boardNobles.filter((noble) =>
    GEM_COLORS.every((c) => bonuses[c] >= (noble.req[c] || 0))
  );
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 4) {
    throw new Error('游戏人数必须为 2 至 4 人');
  }

  const count = playersInput.length;
  const regularGemCount = count === 2 ? 4 : count === 3 ? 5 : 7;

  const bank = {
    white: regularGemCount,
    blue: regularGemCount,
    green: regularGemCount,
    red: regularGemCount,
    black: regularGemCount,
    gold: 5,
  };

  const decks = {
    1: shuffle(DEVELOPMENT_CARDS.filter((c) => c.level === 1)),
    2: shuffle(DEVELOPMENT_CARDS.filter((c) => c.level === 2)),
    3: shuffle(DEVELOPMENT_CARDS.filter((c) => c.level === 3)),
  };

  const board = { 1: [], 2: [], 3: [] };
  for (const lv of [1, 2, 3]) {
    for (let i = 0; i < 4; i++) {
      const card = decks[lv].pop();
      if (card) board[lv].push(card);
    }
  }

  const nobles = shuffle(NOBLES).slice(0, count + 1);

  const seatOrder = shuffle(playersInput.map((p) => ({ ...p })));
  const players = seatOrder.map((p, idx) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    aiLevel: p.aiLevel || 'normal',
    seat: idx,
    tokens: emptyGems(true),
    cards: [],
    reserved: [], // { ...card, isBlind: boolean }
    nobles: [],
  }));

  const game = {
    startedAt: Date.now(),
    round: 1,
    turnNumber: 1,
    currentPlayerIndex: 0,
    phase: 'action', // 'action' | 'return_tokens' | 'choose_noble' | 'finished'
    finalRound: false,
    finalRoundTriggeredBy: null,
    pendingReturnCount: 0,
    pendingNobleIds: [],
    bank,
    decks,
    board,
    nobles,
    players,
    winners: [],
    rankings: [],
    lastAction: null,
    log: [
      {
        id: 1,
        turn: 0,
        type: 'system',
        text: `游戏开始！共 ${count} 位商人，率先由 ${players[0].name} 行动。`,
        at: Date.now(),
      },
    ],
    nextLogId: 2,
  };

  return game;
}

function addLog(game, type, text, meta = {}) {
  const entry = {
    id: game.nextLogId++,
    turn: game.turnNumber,
    type,
    text,
    meta,
    at: Date.now(),
  };
  game.log.push(entry);
  if (game.log.length > 60) {
    game.log.splice(0, game.log.length - 60);
  }
  game.lastAction = entry;
}

function gemListText(gemsObj) {
  const parts = [];
  for (const c of ALL_TOKEN_COLORS) {
    const n = gemsObj[c] || 0;
    if (n > 0) parts.push(`${GEM_META[c].name}×${n}`);
  }
  return parts.join('、') || '无';
}

function drawReplacement(game, level, slotIndex) {
  const next = game.decks[level].pop();
  if (next) {
    game.board[level][slotIndex] = next;
  } else {
    game.board[level].splice(slotIndex, 1);
  }
}

function finalizeGame(game) {
  game.phase = 'finished';
  const sorted = game.players
    .map((p) => ({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      score: getScore(p),
      cardPoints: getCardPoints(p),
      noblePoints: getNoblePoints(p),
      cardsCount: p.cards.length,
      noblesCount: p.nobles.length,
      tokensCount: totalTokens(p.tokens),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.cardsCount - b.cardsCount;
    });

  // 判定并列冠军（总分与买卡数均相同）
  const top = sorted[0];
  let rank = 1;
  sorted.forEach((row, idx) => {
    if (idx > 0) {
      const prev = sorted[idx - 1];
      if (row.score !== prev.score || row.cardsCount !== prev.cardsCount) {
        rank = idx + 1;
      }
    }
    row.rank = rank;
  });

  game.rankings = sorted;
  game.winners = sorted.filter(
    (r) => r.score === top.score && r.cardsCount === top.cardsCount
  );

  const winnerNames = game.winners.map((w) => w.name).join('、');
  addLog(
    game,
    'finish',
    `终局结算！${winnerNames} 获胜（${top.score} 分，购入 ${top.cardsCount} 张发展卡）。`
  );
}

function advanceTurn(game) {
  const player = game.players[game.currentPlayerIndex];
  const score = getScore(player);

  // 检查是否触发终局（达到 15 分）
  if (!game.finalRound && score >= WINNING_SCORE) {
    game.finalRound = true;
    game.finalRoundTriggeredBy = player.id;
    addLog(
      game,
      'final',
      `${player.name} 达到 ${score} 分，触发最后一轮！本轮所有人行动结束后结算。`
    );
  }

  // 如果当前是本轮最后一位玩家且已触发终局，直接结算
  const isLastInRound = game.currentPlayerIndex === game.players.length - 1;
  if (game.finalRound && isLastInRound) {
    finalizeGame(game);
    return;
  }

  game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
  if (game.currentPlayerIndex === 0) {
    game.round += 1;
  }
  game.turnNumber += 1;
  game.phase = 'action';
  game.pendingReturnCount = 0;
  game.pendingNobleIds = [];
}

function checkNoblesAndProceed(game) {
  const player = game.players[game.currentPlayerIndex];
  const eligible = eligibleNobles(player, game.nobles);

  if (eligible.length === 0) {
    advanceTurn(game);
    return;
  }

  if (eligible.length === 1) {
    const noble = eligible[0];
    game.nobles = game.nobles.filter((n) => n.id !== noble.id);
    player.nobles.push(noble);
    addLog(
      game,
      'noble',
      `贵族「${noble.name}」来访 ${player.name}（+3 分）！`,
      { playerId: player.id, nobleId: noble.id }
    );
    advanceTurn(game);
    return;
  }

  // 同时满足多个贵族，回合结束只能选择 1 位
  game.phase = 'choose_noble';
  game.pendingNobleIds = eligible.map((n) => n.id);
  addLog(
    game,
    'system',
    `${player.name} 同时满足 ${eligible.length} 位贵族条件，请选择 1 位来访。`
  );
}

function afterPrimaryAction(game) {
  game.consecutivePasses = 0;
  const player = game.players[game.currentPlayerIndex];
  const total = totalTokens(player.tokens);
  if (total > MAX_TOKENS) {
    game.phase = 'return_tokens';
    game.pendingReturnCount = total - MAX_TOKENS;
    return;
  }
  checkNoblesAndProceed(game);
}

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') {
    return { ok: false, error: '游戏已结束' };
  }

  const current = game.players[game.currentPlayerIndex];
  if (current.id !== playerId) {
    return { ok: false, error: '当前尚未轮到你的回合' };
  }

  if (!action || typeof action.type !== 'string') {
    return { ok: false, error: '无效的行动指令' };
  }

  // 退回超额筹码阶段
  if (game.phase === 'return_tokens') {
    if (action.type !== 'return_tokens') {
      return { ok: false, error: `请先退回 ${game.pendingReturnCount} 枚多余筹码` };
    }
    const ret = action.tokens || {};
    let retTotal = 0;
    for (const c of ALL_TOKEN_COLORS) {
      const n = Number(ret[c] || 0);
      if (!Number.isInteger(n) || n < 0) {
        return { ok: false, error: '退回数量必须为非负整数' };
      }
      if (n > (current.tokens[c] || 0)) {
        return { ok: false, error: `${GEM_META[c].name}数量不足以退回` };
      }
      retTotal += n;
    }
    if (retTotal !== game.pendingReturnCount) {
      return { ok: false, error: `请刚好退回 ${game.pendingReturnCount} 枚筹码` };
    }
    for (const c of ALL_TOKEN_COLORS) {
      const n = Number(ret[c] || 0);
      if (n > 0) {
        current.tokens[c] -= n;
        game.bank[c] += n;
      }
    }
    addLog(
      game,
      'return',
      `${current.name} 退回了 ${gemListText(ret)}（保持 10 枚上限）。`,
      { playerId: current.id }
    );
    game.pendingReturnCount = 0;
    checkNoblesAndProceed(game);
    return { ok: true };
  }

  // 多贵族选择阶段
  if (game.phase === 'choose_noble') {
    if (action.type !== 'choose_noble') {
      return { ok: false, error: '请先选择 1 位来访的贵族' };
    }
    if (!game.pendingNobleIds.includes(action.nobleId)) {
      return { ok: false, error: '无法选择该贵族' };
    }
    const noble = game.nobles.find((n) => n.id === action.nobleId);
    if (!noble) return { ok: false, error: '贵族不存在' };
    game.nobles = game.nobles.filter((n) => n.id !== noble.id);
    current.nobles.push(noble);
    game.pendingNobleIds = [];
    addLog(
      game,
      'noble',
      `贵族「${noble.name}」来访 ${current.name}（+3 分）！`,
      { playerId: current.id, nobleId: noble.id }
    );
    advanceTurn(game);
    return { ok: true };
  }

  // 常规回合行动（4 选 1）
  if (game.phase !== 'action') {
    return { ok: false, error: '当前阶段不可执行此操作' };
  }

  if (action.type === 'take_different') {
    const colors = Array.isArray(action.colors) ? action.colors : [];
    const availableColorsCount = GEM_COLORS.filter((c) => game.bank[c] > 0).length;
    const maxAllowed = Math.min(3, availableColorsCount);

    if (availableColorsCount === 0) {
      return { ok: false, error: '公共堆已无常规宝石可拿' };
    }
    if (colors.length === 0 || colors.length > 3) {
      return { ok: false, error: '请选择 1 至 3 种不同颜色的常规宝石' };
    }
    // 除非公共堆不足 3 种，否则必须一次拿满 3 种（若堆够 3 种也可防误点）
    if (colors.length < maxAllowed) {
      return { ok: false, error: `公共堆充足时需拿取 ${maxAllowed} 种不同颜色宝石` };
    }
    const unique = new Set(colors);
    if (unique.size !== colors.length) {
      return { ok: false, error: '所选宝石颜色必须各不相同' };
    }
    for (const c of colors) {
      if (!GEM_COLORS.includes(c)) {
        return { ok: false, error: '黄金不能通过拿取筹码获得，请通过保留卡牌获取' };
      }
      if (game.bank[c] <= 0) {
        return { ok: false, error: `${GEM_META[c].name}已被拿空` };
      }
    }
    const gained = emptyGems(true);
    for (const c of colors) {
      game.bank[c] -= 1;
      current.tokens[c] += 1;
      gained[c] = 1;
    }
    addLog(
      game,
      'take',
      `${current.name} 拿取了 ${gemListText(gained)}。`,
      { playerId: current.id, gained }
    );
    afterPrimaryAction(game);
    return { ok: true };
  }

  if (action.type === 'take_same') {
    const c = action.color;
    if (!GEM_COLORS.includes(c)) {
      return { ok: false, error: '只能拿取常规颜色的宝石' };
    }
    if (game.bank[c] < 4) {
      return { ok: false, error: `${GEM_META[c].name}剩余不足 4 枚，无法一次拿 2 枚同色` };
    }
    game.bank[c] -= 2;
    current.tokens[c] += 2;
    const gained = { ...emptyGems(true), [c]: 2 };
    addLog(
      game,
      'take',
      `${current.name} 拿取了 2 枚${GEM_META[c].name}。`,
      { playerId: current.id, gained }
    );
    afterPrimaryAction(game);
    return { ok: true };
  }

  if (action.type === 'reserve_open') {
    if (current.reserved.length >= MAX_RESERVED) {
      return { ok: false, error: '最多同时保留 3 张发展卡' };
    }
    const { cardId } = action;
    let foundLevel = null;
    let foundIdx = -1;
    for (const lv of [1, 2, 3]) {
      const idx = game.board[lv].findIndex((c) => c.id === cardId);
      if (idx !== -1) {
        foundLevel = lv;
        foundIdx = idx;
        break;
      }
    }
    if (foundLevel === null) {
      return { ok: false, error: '未在场上找到该发展卡' };
    }
    const [card] = game.board[foundLevel].slice(foundIdx, foundIdx + 1);
    drawReplacement(game, foundLevel, foundIdx);
    current.reserved.push({ ...card, isBlind: false });

    let goldNote = '';
    if (game.bank.gold > 0) {
      game.bank.gold -= 1;
      current.tokens.gold += 1;
      goldNote = '并获得 1 枚黄金';
    } else {
      goldNote = '（黄金已空，未获黄金）';
    }
    addLog(
      game,
      'reserve',
      `${current.name} 保留了场上 ${foundLevel} 级${GEM_META[card.bonus].name}卡${card.points > 0 ? `（${card.points}分）` : ''}，${goldNote}。`,
      { playerId: current.id, cardId: card.id }
    );
    afterPrimaryAction(game);
    return { ok: true };
  }

  if (action.type === 'reserve_deck') {
    if (current.reserved.length >= MAX_RESERVED) {
      return { ok: false, error: '最多同时保留 3 张发展卡' };
    }
    const lv = Number(action.level);
    if (![1, 2, 3].includes(lv)) {
      return { ok: false, error: '无效的牌堆等级' };
    }
    if (game.decks[lv].length === 0) {
      return { ok: false, error: `${lv} 级牌堆已空` };
    }
    const card = game.decks[lv].pop();
    current.reserved.push({ ...card, isBlind: true });

    let goldNote = '';
    if (game.bank.gold > 0) {
      game.bank.gold -= 1;
      current.tokens.gold += 1;
      goldNote = '并获得 1 枚黄金';
    } else {
      goldNote = '（黄金已空，未获黄金）';
    }
    addLog(
      game,
      'reserve',
      `${current.name} 从 ${lv} 级牌堆盲抽保留了 1 张发展卡，${goldNote}。`,
      { playerId: current.id, level: lv }
    );
    afterPrimaryAction(game);
    return { ok: true };
  }

  if (action.type === 'buy_open' || action.type === 'buy_reserved') {
    const { cardId } = action;
    let card = null;
    let foundLevel = null;
    let foundIdx = -1;

    if (action.type === 'buy_open') {
      for (const lv of [1, 2, 3]) {
        const idx = game.board[lv].findIndex((c) => c.id === cardId);
        if (idx !== -1) {
          foundLevel = lv;
          foundIdx = idx;
          card = game.board[lv][idx];
          break;
        }
      }
      if (!card) return { ok: false, error: '未在场上找到该发展卡' };
    } else {
      foundIdx = current.reserved.findIndex((c) => c.id === cardId);
      if (foundIdx === -1) return { ok: false, error: '你并未保留该发展卡' };
      card = current.reserved[foundIdx];
    }

    const payment = calculatePayment(current, card);
    if (!payment.affordable) {
      return { ok: false, error: '宝石筹码不足以购买此发展卡' };
    }

    for (const c of ALL_TOKEN_COLORS) {
      if (payment.pay[c] > 0) {
        current.tokens[c] -= payment.pay[c];
        game.bank[c] += payment.pay[c];
      }
    }

    const cleanCard = {
      id: card.id,
      level: card.level,
      bonus: card.bonus,
      points: card.points,
      cost: card.cost,
    };
    if (action.type === 'buy_open') {
      drawReplacement(game, foundLevel, foundIdx);
    } else {
      current.reserved.splice(foundIdx, 1);
    }
    current.cards.push(cleanCard);

    const paidText = gemListText(payment.pay);
    const originText = action.type === 'buy_reserved' ? '已保留的' : '';
    addLog(
      game,
      'buy',
      `${current.name} 购入${originText} ${card.level} 级${GEM_META[card.bonus].name}卡${card.points > 0 ? `（+${card.points}分）` : ''}，实付：${paidText === '无' ? '免费' : paidText}。`,
      { playerId: current.id, cardId: card.id }
    );
    afterPrimaryAction(game);
    return { ok: true };
  }

  if (action.type === 'pass') {
    const anyBank = GEM_COLORS.some((c) => game.bank[c] > 0);
    if (anyBank && current.reserved.length < MAX_RESERVED) {
      return { ok: false, error: '当前仍有可执行行动，无需跳过' };
    }
    game.consecutivePasses = (game.consecutivePasses || 0) + 1;
    addLog(game, 'system', `${current.name} 无合法行动可做，跳过本回合。`, { playerId: current.id });
    if (game.consecutivePasses >= game.players.length) {
      finalizeGame(game);
      return { ok: true };
    }
    advanceTurn(game);
    return { ok: true };
  }

  return { ok: false, error: '未知的行动类型' };
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  const current = game.players[game.currentPlayerIndex];
  return {
    startedAt: game.startedAt,
    round: game.round,
    turnNumber: game.turnNumber,
    currentPlayerId: current ? current.id : null,
    currentPlayerIndex: game.currentPlayerIndex,
    phase: game.phase,
    finalRound: game.finalRound,
    finalRoundTriggeredBy: game.finalRoundTriggeredBy,
    pendingReturnCount: game.pendingReturnCount,
    pendingNobleIds: game.pendingNobleIds,
    bank: { ...game.bank },
    deckCounts: {
      1: game.decks[1].length,
      2: game.decks[2].length,
      3: game.decks[3].length,
    },
    board: {
      1: game.board[1].map((c) => ({ ...c })),
      2: game.board[2].map((c) => ({ ...c })),
      3: game.board[3].map((c) => ({ ...c })),
    },
    nobles: game.nobles.map((n) => ({ ...n })),
    players: game.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        tokens: { ...p.tokens },
        tokenCount: totalTokens(p.tokens),
        bonuses: getBonuses(p),
        cardsCount: p.cards.length,
        cards: p.cards.map((c) => ({ ...c })),
        nobles: p.nobles.map((n) => ({ ...n })),
        cardPoints: getCardPoints(p),
        noblePoints: getNoblePoints(p),
        score: getScore(p),
        reserved: p.reserved.map((r) => {
          if (isSelf || !r.isBlind) {
            return { ...r };
          }
          return {
            id: r.id,
            level: r.level,
            isBlind: true,
            hidden: true,
          };
        }),
      };
    }),
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-40),
  };
}

module.exports = {
  WINNING_SCORE,
  MAX_TOKENS,
  MAX_RESERVED,
  createInitialGame,
  applyAction,
  calculatePayment,
  getBonuses,
  getScore,
  totalTokens,
  sanitizeStateForPlayer,
};
