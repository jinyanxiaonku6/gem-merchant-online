'use strict';

function getBulls(num) {
  if (num === 55) return 7;
  if (num % 11 === 0) return 5;
  if (num % 10 === 0) return 3;
  if (num % 5 === 0) return 2;
  return 1;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDeck() {
  const deck = [];
  for (let n = 1; n <= 104; n++) {
    deck.push({ value: n, bulls: getBulls(n) });
  }
  return shuffle(deck);
}

function rowBulls(row) {
  return row.reduce((s, c) => s + c.bulls, 0);
}

function addLog(game, type, text) {
  const entry = { id: game.nextLogId++, round: game.turn, type, text, at: Date.now() };
  game.log.push(entry);
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
  game.lastAction = entry;
}

function findTargetRow(rows, value) {
  let bestIdx = -1;
  let bestLast = -1;
  for (let i = 0; i < rows.length; i++) {
    const lastVal = rows[i][rows[i].length - 1].value;
    if (lastVal < value && lastVal > bestLast) {
      bestLast = lastVal;
      bestIdx = i;
    }
  }
  return bestIdx; // -1 表示比所有排末尾都小
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 10) {
    throw new Error('游戏人数必须为 2 至 10 人');
  }
  const deck = buildDeck();
  const rows = [
    [deck.pop()],
    [deck.pop()],
    [deck.pop()],
    [deck.pop()],
  ];
  // 起始牌按大小排序更好看
  rows.sort((a, b) => a[0].value - b[0].value);

  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => {
    const hand = [];
    for (let i = 0; i < 10; i++) hand.push(deck.pop());
    hand.sort((a, b) => a.value - b.value);
    return {
      id: p.id,
      name: p.name,
      isAI: Boolean(p.isAI),
      seat,
      hand,
      bulls: 0,
      takenCards: [],
    };
  });

  return {
    gameType: 'take6',
    startedAt: Date.now(),
    turn: 1,
    totalTurns: 10,
    phase: 'pick', // 'pick' | 'choose_row' | 'finished'
    rows,
    pendingPicks: {}, // playerId -> card object
    resolveQueue: [], // [{ playerId, card }] 升序排列
    choosingPlayerId: null,
    choosingCard: null,
    lastResolution: [], // 本回合落位记录，给玩家回味笑点
    players,
    winners: [],
    rankings: [],
    lastAction: { id: 1, round: 1, type: 'system', text: '谁是牛头王开局！共 10 回合，牛头最少者获胜。', at: Date.now() },
    log: [
      { id: 1, round: 1, type: 'system', text: '谁是牛头王开局！共 10 回合，每回合同时暗出 1 张牌，比谁吃牛头最少。', at: Date.now() },
    ],
    nextLogId: 2,
  };
}

function finalizeGame(game) {
  game.phase = 'finished';
  const sorted = game.players
    .map((p) => ({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      bulls: p.bulls,
      takenCount: p.takenCards.length,
    }))
    .sort((a, b) => {
      if (a.bulls !== b.bulls) return a.bulls - b.bulls;
      return a.takenCount - b.takenCount;
    });

  const top = sorted[0];
  let rank = 1;
  sorted.forEach((r, idx) => {
    if (idx > 0 && (r.bulls !== sorted[idx - 1].bulls || r.takenCount !== sorted[idx - 1].takenCount)) {
      rank = idx + 1;
    }
    r.rank = rank;
  });

  game.rankings = sorted;
  game.winners = sorted.filter((r) => r.bulls === top.bulls && r.takenCount === top.takenCount);
  addLog(game, 'finish', `终局结算！${game.winners.map((w) => w.name).join('、')} 夺冠（仅吃 ${top.bulls} 头牛）！`);
}

function processResolveQueue(game) {
  while (game.resolveQueue.length > 0) {
    const item = game.resolveQueue[0];
    const player = game.players.find((p) => p.id === item.playerId);
    const targetIdx = findTargetRow(game.rows, item.card.value);

    if (targetIdx === -1) {
      // 该牌比 4 排末尾都小，暂停等玩家自选吃掉哪一排
      game.phase = 'choose_row';
      game.choosingPlayerId = player.id;
      game.choosingCard = item.card;
      addLog(game, 'warn', `${player.name} 出的 ${item.card.value} 号比所有排末尾都小，请选择 1 排吃掉！`);
      return;
    }

    game.resolveQueue.shift();
    const row = game.rows[targetIdx];
    if (row.length >= 5) {
      // 爆 6 吃整排！
      const penalty = rowBulls(row);
      player.bulls += penalty;
      player.takenCards.push(...row);
      game.rows[targetIdx] = [item.card];
      const msg = `${player.name} 的 ${item.card.value} 号成了第 ${targetIdx + 1} 排第 6 张，爆排吃了 ${penalty} 头牛！`;
      game.lastResolution.push({ playerName: player.name, card: item.card, rowIdx: targetIdx, bullsTaken: penalty, type: 'bust' });
      addLog(game, 'boom', msg);
    } else {
      row.push(item.card);
      const pos = row.length;
      game.lastResolution.push({ playerName: player.name, card: item.card, rowIdx: targetIdx, bullsTaken: 0, pos, type: 'place' });
      addLog(game, 'draft', `${player.name} 的 ${item.card.value} 号接在第 ${targetIdx + 1} 排（第 ${pos} 张）。`);
    }
  }

  // 所有牌结算完
  game.choosingPlayerId = null;
  game.choosingCard = null;
  const remaining = game.players[0].hand.length;
  if (remaining === 0) {
    finalizeGame(game);
    return;
  }
  game.turn += 1;
  game.phase = 'pick';
  game.pendingPicks = {};
}

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') return { ok: false, error: '游戏已结束' };
  if (!action || typeof action.type !== 'string') return { ok: false, error: '无效指令' };

  if (game.phase === 'pick') {
    if (action.type !== 'pick') return { ok: false, error: '请暗选 1 张手牌打出' };
    const player = game.players.find((p) => p.id === playerId);
    if (!player) return { ok: false, error: '玩家不在对局中' };
    if (game.pendingPicks[playerId]) return { ok: false, error: '你已选好本回合出牌，等待其他玩家…' };

    const cardVal = Number(action.value);
    const idx = player.hand.findIndex((c) => c.value === cardVal);
    if (idx === -1) return { ok: false, error: '手牌中没有这张数字牌' };

    const [card] = player.hand.splice(idx, 1);
    game.pendingPicks[playerId] = card;
    addLog(game, 'place', `${player.name} 已暗选 1 张牌盖上。`);

    if (Object.keys(game.pendingPicks).length === game.players.length) {
      game.lastResolution = [];
      game.resolveQueue = Object.entries(game.pendingPicks)
        .map(([pid, c]) => ({ playerId: pid, card: c }))
        .sort((a, b) => a.card.value - b.card.value);
      addLog(
        game,
        'reveal',
        `第 ${game.turn} 回合亮牌：${game.resolveQueue.map((x) => `${game.players.find((p) => p.id === x.playerId).name}(${x.card.value})`).join(' < ')}`
      );
      processResolveQueue(game);
    }
    return { ok: true };
  }

  if (game.phase === 'choose_row') {
    if (action.type !== 'choose_row') return { ok: false, error: '请选择要吃掉哪一排' };
    if (playerId !== game.choosingPlayerId) return { ok: false, error: '等待对应玩家选择吃哪一排' };
    const rowIdx = Number(action.rowIndex);
    if (!Number.isInteger(rowIdx) || rowIdx < 0 || rowIdx >= 4) return { ok: false, error: '排号必须是 0–3' };

    const item = game.resolveQueue.shift();
    const player = game.players.find((p) => p.id === item.playerId);
    const row = game.rows[rowIdx];
    const penalty = rowBulls(row);
    player.bulls += penalty;
    player.takenCards.push(...row);
    game.rows[rowIdx] = [item.card];
    game.lastResolution.push({ playerName: player.name, card: item.card, rowIdx, bullsTaken: penalty, type: 'choose' });
    addLog(game, 'boom', `${player.name} 选择吃掉第 ${rowIdx + 1} 排（${penalty} 头牛），并以 ${item.card.value} 号重新起排。`);

    processResolveQueue(game);
    return { ok: true };
  }

  return { ok: false, error: '未知阶段' };
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  return {
    gameType: 'take6',
    turn: game.turn,
    totalTurns: game.totalTurns,
    phase: game.phase,
    currentPlayerId: game.phase === 'choose_row' ? game.choosingPlayerId : null,
    choosingPlayerId: game.choosingPlayerId,
    choosingCard: game.choosingCard ? { ...game.choosingCard } : null,
    rows: game.rows.map((row) => ({
      cards: row.map((c) => ({ ...c })),
      bulls: rowBulls(row),
    })),
    lastResolution: game.lastResolution.slice(-6),
    players: game.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        bulls: p.bulls,
        takenCount: p.takenCards.length,
        handCount: p.hand.length,
        submitted: Boolean(game.pendingPicks[p.id]),
        myPick: isSelf && game.pendingPicks[p.id] ? { ...game.pendingPicks[p.id] } : null,
        hand: isSelf ? p.hand.map((c) => ({ ...c })) : [],
      };
    }),
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-40),
  };
}

module.exports = {
  getBulls,
  findTargetRow,
  rowBulls,
  createInitialGame,
  applyAction,
  sanitizeStateForPlayer,
};
