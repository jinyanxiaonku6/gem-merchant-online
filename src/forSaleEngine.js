'use strict';

const { PROPERTY_CARDS, CHECK_CARDS } = require('./forSaleData');

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function addLog(game, type, text) {
  const entry = {
    id: game.nextLogId++,
    stage: game.phase,
    round: game.round,
    type,
    text,
    at: Date.now(),
  };
  game.log.push(entry);
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
  game.lastAction = entry;
}

function fmtMoney(k) {
  return `$${k}k`;
}

function dealBiddingRound(game, starterIndex) {
  const n = game.players.length;
  const props = [];
  for (let i = 0; i < n; i++) {
    const p = game.propertyDeck.pop();
    if (p) props.push(p);
  }
  props.sort((a, b) => a.value - b.value);

  game.marketProperties = props;
  game.highestBid = 0;
  game.highestBidderId = null;
  game.roundPassedIds = [];
  game.currentPlayerIndex = starterIndex % n;
  for (const p of game.players) {
    p.currentBid = 0;
    p.passedThisRound = false;
  }
  addLog(
    game,
    'round',
    `第 ${game.round}/${game.totalRounds} 轮买房开始，${game.players[game.currentPlayerIndex].name} 先手叫价。`
  );
}

function dealSellingRound(game) {
  const n = game.players.length;
  const checks = [];
  for (let i = 0; i < n; i++) {
    const ck = game.checkDeck.pop();
    if (ck) checks.push(ck);
  }
  checks.sort((a, b) => a.value - b.value);

  game.marketChecks = checks;
  game.pendingSells = {}; // playerId -> propertyId
  game.lastReveal = null;
  game.phase = 'selling';
  addLog(
    game,
    'round',
    `第 ${game.round}/${game.totalRounds} 轮卖房：请全员同时暗选 1 套房产变现。`
  );
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 6) {
    throw new Error('游戏人数必须为 2 至 6 人');
  }
  const n = playersInput.length;
  // 官方规则：3人移6张(8轮)、4人移2张(7轮)、5-6人移0张(6/5轮)；2人适配移10张(10轮)
  const removeCount = n >= 5 ? 0 : n === 4 ? 2 : n === 3 ? 6 : 10;
  // 官方初始资金：3-4人 $18k（2人适配 $18k），5-6人 $14k
  const startCash = n >= 5 ? 14 : 18;
  const totalRounds = (30 - removeCount) / n;

  const propertyDeck = shuffle(PROPERTY_CARDS).slice(0, 30 - removeCount);
  const checkDeck = shuffle(CHECK_CARDS).slice(0, 30 - removeCount);

  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    cash: startCash,
    currentBid: 0,
    passedThisRound: false,
    properties: [],
    checks: [],
  }));

  const game = {
    gameType: 'for-sale',
    startedAt: Date.now(),
    phase: 'bidding', // 'bidding' | 'selling' | 'reveal' | 'finished'
    round: 1,
    totalRounds,
    currentPlayerIndex: 0,
    highestBid: 0,
    highestBidderId: null,
    roundPassedIds: [],
    propertyDeck,
    checkDeck,
    marketProperties: [],
    marketChecks: [],
    pendingSells: {},
    lastReveal: null,
    players,
    winners: [],
    rankings: [],
    lastAction: null,
    log: [
      {
        id: 1,
        stage: 'bidding',
        round: 1,
        type: 'system',
        text: `房地产大亨开局！${n} 位玩家，每人 $${startCash}k 现金，共 ${totalRounds} 轮买房 + ${totalRounds} 轮卖房。`,
        at: Date.now(),
      },
    ],
    nextLogId: 2,
  };

  dealBiddingRound(game, 0);
  return game;
}

function finalizeGame(game) {
  game.phase = 'finished';
  const sorted = game.players
    .map((p) => {
      const checksTotal = p.checks.reduce((s, c) => s + c.value, 0);
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        cash: p.cash,
        checksTotal,
        total: p.cash + checksTotal,
        checks: p.checks.map((c) => c.value).sort((a, b) => b - a),
      };
    })
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      return b.cash - a.cash;
    });

  const top = sorted[0];
  let rank = 1;
  sorted.forEach((row, idx) => {
    if (idx > 0) {
      const prev = sorted[idx - 1];
      if (row.total !== prev.total || row.cash !== prev.cash) {
        rank = idx + 1;
      }
    }
    row.rank = rank;
  });

  game.rankings = sorted;
  game.winners = sorted.filter((r) => r.total === top.total && r.cash === top.cash);
  addLog(
    game,
    'finish',
    `终局结算！${game.winners.map((w) => w.name).join('、')} 夺冠（总资产 ${fmtMoney(top.total)}，现金 ${fmtMoney(top.cash)}）！`
  );
}

function advanceBidder(game) {
  const n = game.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (game.currentPlayerIndex + step) % n;
    if (!game.players[idx].passedThisRound) {
      game.currentPlayerIndex = idx;
      return;
    }
  }
}

function concludeBiddingRound(game) {
  const winnerIdx = game.players.findIndex((p) => !p.passedThisRound);
  const winner = game.players[winnerIdx];
  const topProp = game.marketProperties.pop(); // 剩余最大价值房产
  const paid = winner.currentBid;
  winner.cash -= paid;
  winner.properties.push(topProp);
  winner.properties.sort((a, b) => a.value - b.value);
  winner.currentBid = 0;

  addLog(
    game,
    'win_prop',
    `${winner.name} 以 ${fmtMoney(paid)} 全额拍下本轮最大房产「${topProp.name} #${topProp.value}」！`
  );

  // 检查是否买房阶段结束
  if (game.propertyDeck.length < game.players.length) {
    game.round = 1;
    game.marketProperties = [];
    dealSellingRound(game);
    return;
  }

  game.round += 1;
  dealBiddingRound(game, winnerIdx);
}

function resolveSellingRound(game) {
  const entries = game.players.map((p) => {
    const propId = game.pendingSells[p.id];
    const idx = p.properties.findIndex((pr) => pr.id === propId);
    const [prop] = p.properties.splice(idx, 1);
    return { player: p, prop };
  });

  // 按房产数字从小到大配对从小到大的支票
  entries.sort((a, b) => a.prop.value - b.prop.value);
  const checksSorted = game.marketChecks.slice().sort((a, b) => a.value - b.value);

  const results = entries.map((e, i) => {
    const check = checksSorted[i];
    e.player.checks.push(check);
    return {
      playerId: e.player.id,
      playerName: e.player.name,
      property: { ...e.prop },
      check: { ...check },
    };
  });

  // 按赢到支票从高到低展示
  results.sort((a, b) => b.property.value - a.property.value);
  game.lastReveal = {
    round: game.round,
    results,
    at: Date.now(),
  };
  game.phase = 'reveal';
  game.pendingSells = {};
  game.marketChecks = [];

  const summary = results
    .map((r) => `${r.playerName}(#${r.property.value}→${fmtMoney(r.check.value)})`)
    .join(' · ');
  addLog(game, 'sell_reveal', `第 ${game.round} 轮揭晓：${summary}`);
}

function continueAfterReveal(game) {
  if (game.phase !== 'reveal') return { ok: false, error: '当前并非揭晓阶段' };
  const remainingProps = game.players[0].properties.length;
  if (remainingProps === 0) {
    finalizeGame(game);
    return { ok: true };
  }
  game.round += 1;
  dealSellingRound(game);
  return { ok: true };
}

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') {
    return { ok: false, error: '游戏已结束' };
  }
  if (!action || typeof action.type !== 'string') {
    return { ok: false, error: '无效的行动指令' };
  }

  if (game.phase === 'reveal') {
    if (action.type === 'continue_reveal') {
      return continueAfterReveal(game);
    }
    return { ok: false, error: '正在揭晓本轮成交结果，请稍候…' };
  }

  // 第一阶段：公开竞拍买房
  if (game.phase === 'bidding') {
    const active = game.players[game.currentPlayerIndex];
    if (active.id !== playerId) {
      return { ok: false, error: '当前尚未轮到你叫价' };
    }

    if (action.type === 'bid') {
      const amount = Number(action.amount);
      if (!Number.isInteger(amount)) {
        return { ok: false, error: '出价必须是整数（单位：$1k）' };
      }
      if (amount <= game.highestBid) {
        return { ok: false, error: `出价必须高于当前最高价 ${fmtMoney(game.highestBid)}` };
      }
      if (amount > active.cash) {
        return { ok: false, error: `现金不足，你当前只有 ${fmtMoney(active.cash)}` };
      }
      active.currentBid = amount;
      game.highestBid = amount;
      game.highestBidderId = active.id;
      addLog(game, 'bid', `${active.name} 出价 ${fmtMoney(amount)}。`);
      advanceBidder(game);
      return { ok: true };
    }

    if (action.type === 'pass') {
      const minProp = game.marketProperties.shift(); // 拿走剩余最小房产
      const paid = Math.floor(active.currentBid / 2); // 弃权只需付自己叫价的一半（向下取整）
      const prevBid = active.currentBid;
      active.cash -= paid;
      active.properties.push(minProp);
      active.properties.sort((a, b) => a.value - b.value);
      active.currentBid = 0;
      active.passedThisRound = true;
      game.roundPassedIds.push(active.id);

      const payNote = prevBid === 0
        ? '实付 $0k'
        : `原叫价 ${fmtMoney(prevBid)}，半价实付 ${fmtMoney(paid)}`;
      addLog(
        game,
        'pass',
        `${active.name} 放弃并拿走「${minProp.name} #${minProp.value}」（${payNote}）。`
      );

      const stillActive = game.players.filter((p) => !p.passedThisRound);
      if (stillActive.length === 1) {
        concludeBiddingRound(game);
      } else {
        advanceBidder(game);
      }
      return { ok: true };
    }

    return { ok: false, error: '买房阶段只能选择加价或放弃' };
  }

  // 第二阶段：同时暗拍卖房
  if (game.phase === 'selling') {
    if (action.type !== 'sell') {
      return { ok: false, error: '卖房阶段请暗选 1 套房产出售' };
    }
    const player = game.players.find((p) => p.id === playerId);
    if (!player) return { ok: false, error: '玩家不在对局中' };
    if (game.pendingSells[playerId]) {
      return { ok: false, error: '本轮你已经选好房产，等待其他玩家中' };
    }
    const prop = player.properties.find((pr) => pr.id === action.propertyId);
    if (!prop) return { ok: false, error: '未找到你选中的房产' };

    game.pendingSells[playerId] = prop.id;
    addLog(game, 'sell_pick', `${player.name} 已暗选 1 套房产盖牌。`);

    if (Object.keys(game.pendingSells).length === game.players.length) {
      resolveSellingRound(game);
    }
    return { ok: true };
  }

  return { ok: false, error: '未知的阶段' };
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  const active = game.players[game.currentPlayerIndex];
  return {
    gameType: 'for-sale',
    phase: game.phase,
    round: game.round,
    totalRounds: game.totalRounds,
    autoNextAt: game.autoNextAt || null,
    currentPlayerId: game.phase === 'bidding' && active ? active.id : null,
    highestBid: game.highestBid,
    highestBidderId: game.highestBidderId,
    remainingPropertyDeck: game.propertyDeck.length,
    remainingCheckDeck: game.checkDeck.length,
    marketProperties: game.marketProperties.map((p) => ({ ...p })),
    marketChecks: game.marketChecks.map((c) => ({ ...c })),
    lastReveal: game.lastReveal,
    players: game.players.map((p) => {
      const isSelf = p.id === viewerId;
      const checksTotal = p.checks.reduce((s, c) => s + c.value, 0);
      const revealAll = game.phase === 'finished';
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        cash: p.cash,
        currentBid: p.currentBid,
        passedThisRound: p.passedThisRound,
        submittedSell: Boolean(game.pendingSells[p.id]),
        mySelectedPropertyId: isSelf ? (game.pendingSells[p.id] || null) : null,
        propertiesCount: p.properties.length,
        properties: isSelf || revealAll ? p.properties.map((pr) => ({ ...pr })) : [],
        checksCount: p.checks.length,
        checksTotal: isSelf || revealAll ? checksTotal : null,
        checks: isSelf || revealAll ? p.checks.map((c) => ({ ...c })) : [],
      };
    }),
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-40),
  };
}

module.exports = {
  createInitialGame,
  applyAction,
  continueAfterReveal,
  sanitizeStateForPlayer,
};
