'use strict';

// 经典 16 张情书角色定义
const CARD_DEFS = {
  1: { value: 1, name: '侍卫',     en: 'Guard',    count: 5, needTarget: true,  allowSelf: false, guessCard: true,  short: '猜对手手牌(2-8)，猜中出局' },
  2: { value: 2, name: '神父',     en: 'Priest',   count: 2, needTarget: true,  allowSelf: false, guessCard: false, short: '秘密查看 1 名对手的手牌' },
  3: { value: 3, name: '男爵',     en: 'Baron',    count: 2, needTarget: true,  allowSelf: false, guessCard: false, short: '与对手私下比大小，小者出局' },
  4: { value: 4, name: '侍女',     en: 'Handmaid', count: 2, needTarget: false, allowSelf: false, guessCard: false, short: '直到下回合前，免疫所有效果' },
  5: { value: 5, name: '王子',     en: 'Prince',   count: 2, needTarget: true,  allowSelf: true,  guessCard: false, short: '令 1 人弃牌重抽(弃公主则出局)' },
  6: { value: 6, name: '国王',     en: 'King',     count: 1, needTarget: true,  allowSelf: false, guessCard: false, short: '与 1 名对手交换手牌' },
  7: { value: 7, name: '伯爵夫人', en: 'Countess', count: 1, needTarget: false, allowSelf: false, guessCard: false, short: '同时有王子或国王时必须打出' },
  8: { value: 8, name: '公主',     en: 'Princess', count: 1, needTarget: false, allowSelf: false, guessCard: false, short: '打出或被弃掉时，立即出局' },
};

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
  let idx = 1;
  for (let v = 1; v <= 8; v++) {
    for (let k = 0; k < CARD_DEFS[v].count; k++) {
      deck.push({ id: `ll_${v}_${idx++}`, value: v });
    }
  }
  return shuffle(deck);
}

function addLog(game, type, text) {
  const entry = { id: game.nextLogId++, round: game.round, type, text, at: Date.now() };
  game.log.push(entry);
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
  game.lastAction = entry;
}

// 官方经典 16 张情书胜利蜡封目标：2人=7枚、3人=5枚、4人=4枚
function targetWinsForPlayers(n) {
  if (n === 2) return 7;
  if (n === 3) return 5;
  return 4;
}

function startSubRound(game, starterIndex) {
  const n = game.players.length;
  const deck = buildDeck();
  const burnedCard = deck.pop();
  const faceUpRemoved = [];
  if (n === 2) {
    for (let i = 0; i < 3; i++) faceUpRemoved.push(deck.pop());
  }

  game.deck = deck;
  game.burnedCard = burnedCard;
  game.faceUpRemoved = faceUpRemoved;
  game.lastRoundSummary = null;
  game.phase = 'playing';
  game.currentPlayerIndex = starterIndex % n;
  game.privateNotices = {}; // playerId -> { id, title, text, cardValue? }

  for (const p of game.players) {
    p.hand = [deck.pop()];
    p.discards = [];
    p.alive = true;
    p.protected = false;
  }

  // 给先手抽第 2 张牌，直接进入选牌阶段
  const first = game.players[game.currentPlayerIndex];
  first.hand.push(game.deck.pop());
  addLog(game, 'round', `第 ${game.round} 局发牌完成，由 ${first.name} 先手出牌。`);
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 4) {
    throw new Error('游戏人数必须为 2 至 4 人');
  }
  const n = playersInput.length;
  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    tokens: 0,
    hand: [],
    discards: [],
    alive: true,
    protected: false,
  }));

  const game = {
    gameType: 'love-letter',
    startedAt: Date.now(),
    round: 1,
    targetTokens: targetWinsForPlayers(n),
    phase: 'playing', // 'playing' | 'round_end' | 'finished'
    currentPlayerIndex: 0,
    nextStarterIndex: 0,
    deck: [],
    burnedCard: null,
    faceUpRemoved: [],
    lastRoundSummary: null,
    privateNotices: {},
    noticeSeq: 1,
    players,
    winners: [],
    rankings: [],
    lastAction: null,
    log: [
      {
        id: 1,
        round: 1,
        type: 'system',
        text: `情书开局！${n} 位玩家，先赢 ${targetWinsForPlayers(n)} 枚蜡封者获胜。`,
        at: Date.now(),
      },
    ],
    nextLogId: 2,
  };

  startSubRound(game, 0);
  return game;
}

function mustPlayCountess(hand) {
  const hasCountess = hand.some((c) => c.value === 7);
  const hasRoyalty = hand.some((c) => c.value === 5 || c.value === 6);
  return hasCountess && hasRoyalty;
}

function getValidTargets(game, actorId, cardValue) {
  const def = CARD_DEFS[cardValue];
  if (!def || !def.needTarget) return [];
  const aliveOthers = game.players.filter(
    (p) => p.alive && p.id !== actorId && !p.protected
  );
  if (def.allowSelf) {
    const self = game.players.find((p) => p.id === actorId);
    return [...aliveOthers.map((p) => p.id), self.id];
  }
  return aliveOthers.map((p) => p.id);
}

function discardCard(player, card) {
  player.discards.push(card);
}

function setPrivateNotice(game, playerId, title, text, cardValue = null) {
  game.privateNotices[playerId] = {
    id: game.noticeSeq++,
    title,
    text,
    cardValue,
    at: Date.now(),
  };
}

function eliminatePlayer(game, player, reasonText) {
  player.alive = false;
  player.protected = false;
  while (player.hand.length > 0) {
    discardCard(player, player.hand.pop());
  }
  addLog(game, 'elim', `${player.name} 出局！（${reasonText}）`);
}

function finalizeMatch(game) {
  game.phase = 'finished';
  const sorted = game.players
    .map((p) => ({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      tokens: p.tokens,
      discardSum: p.discards.reduce((s, c) => s + c.value, 0),
    }))
    .sort((a, b) => {
      if (b.tokens !== a.tokens) return b.tokens - a.tokens;
      return b.discardSum - a.discardSum;
    });

  const top = sorted[0];
  let rank = 1;
  sorted.forEach((r, idx) => {
    if (idx > 0 && (r.tokens !== sorted[idx - 1].tokens || r.discardSum !== sorted[idx - 1].discardSum)) {
      rank = idx + 1;
    }
    r.rank = rank;
  });
  game.rankings = sorted;
  game.winners = sorted.filter((r) => r.tokens === top.tokens);
  addLog(game, 'finish', `终局结算！${game.winners.map((w) => w.name).join('、')} 夺冠（${top.tokens} 枚蜡封）！`);
}

function concludeSubRound(game, reason) {
  const survivors = game.players.filter((p) => p.alive);
  let winners = [];
  if (survivors.length === 1) {
    winners = [survivors[0]];
  } else {
    const scored = survivors.map((p) => ({
      player: p,
      handVal: p.hand[0] ? p.hand[0].value : 0,
      discardSum: p.discards.reduce((s, c) => s + c.value, 0),
    }));
    scored.sort((a, b) => {
      if (b.handVal !== a.handVal) return b.handVal - a.handVal;
      return b.discardSum - a.discardSum;
    });
    const best = scored[0];
    winners = scored
      .filter((s) => s.handVal === best.handVal && s.discardSum === best.discardSum)
      .map((s) => s.player);
  }

  for (const w of winners) w.tokens += 1;
  const firstWinnerIdx = game.players.findIndex((p) => p.id === winners[0].id);
  game.nextStarterIndex = firstWinnerIdx >= 0 ? firstWinnerIdx : 0;

  game.lastRoundSummary = {
    round: game.round,
    reason,
    burnedCard: game.burnedCard ? { ...game.burnedCard } : null,
    winners: winners.map((w) => ({ id: w.id, name: w.name, handValue: w.hand[0] ? w.hand[0].value : 0 })),
    reveals: game.players.map((p) => ({
      id: p.id,
      name: p.name,
      alive: p.alive,
      handValue: p.hand[0] ? p.hand[0].value : null,
      discardSum: p.discards.reduce((s, c) => s + c.value, 0),
      tokens: p.tokens,
    })),
  };

  addLog(
    game,
    'round_win',
    `第 ${game.round} 局结束（${reason}）：${winners.map((w) => w.name).join('、')} 赢得 1 枚蜡封！`
  );

  if (winners.some((w) => w.tokens >= game.targetTokens)) {
    finalizeMatch(game);
    return;
  }

  game.phase = 'round_end';
}

function advanceTurn(game) {
  const alive = game.players.filter((p) => p.alive);
  if (alive.length <= 1) {
    concludeSubRound(game, '仅剩 1 人存活');
    return;
  }
  if (game.deck.length === 0) {
    concludeSubRound(game, '牌堆抽空比点数');
    return;
  }

  const n = game.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (game.currentPlayerIndex + step) % n;
    const p = game.players[idx];
    if (p.alive) {
      game.currentPlayerIndex = idx;
      p.protected = false;
      p.hand.push(game.deck.pop());
      return;
    }
  }
}

function continueNextRound(game) {
  if (game.phase !== 'round_end') return { ok: false, error: '当前并非小局结算阶段' };
  game.round += 1;
  startSubRound(game, game.nextStarterIndex);
  return { ok: true };
}

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') return { ok: false, error: '游戏已结束' };
  if (!action || typeof action.type !== 'string') return { ok: false, error: '无效指令' };

  if (game.phase === 'round_end') {
    if (action.type === 'next_round') return continueNextRound(game);
    return { ok: false, error: '请等待进入下一小局' };
  }

  const actor = game.players[game.currentPlayerIndex];
  if (actor.id !== playerId) return { ok: false, error: '尚未轮到你的回合' };

  if (action.type !== 'play') return { ok: false, error: '请选择 1 张手牌打出' };

  const cardIdx = actor.hand.findIndex((c) => c.id === action.cardId);
  if (cardIdx === -1) return { ok: false, error: '未找到该手牌' };
  const card = actor.hand[cardIdx];

  // 伯爵夫人强制规则
  if (mustPlayCountess(actor.hand) && card.value !== 7) {
    return { ok: false, error: '手握王子或国王时，必须打出「7 伯爵夫人」' };
  }

  const def = CARD_DEFS[card.value];
  const validTargets = getValidTargets(game, actor.id, card.value);
  let target = null;

  if (def.needTarget && validTargets.length > 0) {
    if (!action.targetId || !validTargets.includes(action.targetId)) {
      return { ok: false, error: '请选择 1 名有效的目标玩家' };
    }
    target = game.players.find((p) => p.id === action.targetId);
  }

  if (def.guessCard && target) {
    const g = Number(action.guessValue);
    if (!Number.isInteger(g) || g < 2 || g > 8) {
      return { ok: false, error: '侍卫只能猜 2–8 号角色牌' };
    }
  }

  // 从手牌移除并放入弃牌区
  actor.hand.splice(cardIdx, 1);
  discardCard(actor, card);

  // 结算效果
  switch (card.value) {
    case 1: {
      if (!target) {
        addLog(game, 'play', `${actor.name} 打出「1 侍卫」（对手均受侍女保护，无效果）。`);
      } else {
        const g = Number(action.guessValue);
        const hit = target.hand[0] && target.hand[0].value === g;
        if (hit) {
          addLog(game, 'play', `${actor.name} 用「1 侍卫」猜中 ${target.name} 是「${g} ${CARD_DEFS[g].name}」！`);
          eliminatePlayer(game, target, '被侍卫猜中');
        } else {
          addLog(game, 'play', `${actor.name} 用「1 侍卫」猜 ${target.name} 是「${g} ${CARD_DEFS[g].name}」，未猜中。`);
        }
      }
      break;
    }
    case 2: {
      if (!target) {
        addLog(game, 'play', `${actor.name} 打出「2 神父」（对手均受保护，无效果）。`);
      } else {
        const seen = target.hand[0];
        addLog(game, 'play', `${actor.name} 打出「2 神父」，秘密查看了 ${target.name} 的手牌。`);
        if (seen) {
          setPrivateNotice(
            game,
            actor.id,
            `神父窥探：${target.name}`,
            `${target.name} 当前的手牌是「${seen.value} ${CARD_DEFS[seen.value].name}」（${CARD_DEFS[seen.value].short}）`,
            seen.value
          );
        }
      }
      break;
    }
    case 3: {
      if (!target) {
        addLog(game, 'play', `${actor.name} 打出「3 男爵」（对手均受保护，无效果）。`);
      } else {
        const myCard = actor.hand[0];
        const oppCard = target.hand[0];
        setPrivateNotice(
          game,
          actor.id,
          `男爵比拼：${target.name}`,
          `你（${myCard.value} ${CARD_DEFS[myCard.value].name}） vs ${target.name}（${oppCard.value} ${CARD_DEFS[oppCard.value].name}）`,
          oppCard.value
        );
        setPrivateNotice(
          game,
          target.id,
          `男爵比拼：${actor.name}`,
          `${actor.name}（${myCard.value} ${CARD_DEFS[myCard.value].name}） vs 你（${oppCard.value} ${CARD_DEFS[oppCard.value].name}）`,
          myCard.value
        );
        if (myCard.value > oppCard.value) {
          addLog(game, 'play', `${actor.name} 用「3 男爵」与 ${target.name} 比大小，${actor.name} 胜出！`);
          eliminatePlayer(game, target, '男爵比大小败北');
        } else if (myCard.value < oppCard.value) {
          addLog(game, 'play', `${actor.name} 用「3 男爵」与 ${target.name} 比大小，${target.name} 胜出！`);
          eliminatePlayer(game, actor, '男爵比大小败北');
        } else {
          addLog(game, 'play', `${actor.name} 用「3 男爵」与 ${target.name} 比大小，点数相同无人出局。`);
        }
      }
      break;
    }
    case 4: {
      actor.protected = true;
      addLog(game, 'play', `${actor.name} 打出「4 侍女」，下回合前免疫所有效果。`);
      break;
    }
    case 5: {
      const discarded = target.hand.pop();
      discardCard(target, discarded);
      if (discarded.value === 8) {
        addLog(game, 'play', `${actor.name} 打出「5 王子」，迫使 ${target.name} 弃掉了「8 公主」！`);
        eliminatePlayer(game, target, '被迫弃掉公主');
      } else {
        const replacement = game.deck.length > 0 ? game.deck.pop() : game.burnedCard;
        if (replacement) {
          if (replacement === game.burnedCard) game.burnedCard = null;
          target.hand.push(replacement);
        }
        addLog(game, 'play', `${actor.name} 打出「5 王子」，令 ${target.name} 弃掉「${discarded.value} ${CARD_DEFS[discarded.value].name}」并重抽 1 张。`);
      }
      break;
    }
    case 6: {
      if (!target) {
        addLog(game, 'play', `${actor.name} 打出「6 国王」（对手均受保护，无效果）。`);
      } else {
        const tmp = actor.hand[0];
        actor.hand[0] = target.hand[0];
        target.hand[0] = tmp;
        addLog(game, 'play', `${actor.name} 打出「6 国王」，与 ${target.name} 交换了手牌！`);
        setPrivateNotice(
          game,
          actor.id,
          `国王换牌`,
          `你从 ${target.name} 手里换来了「${actor.hand[0].value} ${CARD_DEFS[actor.hand[0].value].name}」`,
          actor.hand[0].value
        );
        setPrivateNotice(
          game,
          target.id,
          `国王换牌`,
          `${actor.name} 与你换牌，你现在拿到「${target.hand[0].value} ${CARD_DEFS[target.hand[0].value].name}」`,
          target.hand[0].value
        );
      }
      break;
    }
    case 7: {
      addLog(game, 'play', `${actor.name} 打出「7 伯爵夫人」（无特殊效果）。`);
      break;
    }
    case 8: {
      addLog(game, 'play', `${actor.name} 打出了「8 公主」！`);
      eliminatePlayer(game, actor, '打出公主');
      break;
    }
    default:
      break;
  }

  advanceTurn(game);
  return { ok: true };
}

function getCardCountsRemaining(game, viewerId) {
  const counts = {};
  for (let v = 1; v <= 8; v++) counts[v] = CARD_DEFS[v].count;
  for (const c of game.faceUpRemoved) counts[c.value] -= 1;
  for (const p of game.players) {
    for (const c of p.discards) counts[c.value] -= 1;
  }
  const me = game.players.find((p) => p.id === viewerId);
  if (me) {
    for (const c of me.hand) counts[c.value] -= 1;
  }
  return counts;
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  const active = game.players[game.currentPlayerIndex];
  const me = game.players.find((p) => p.id === viewerId);
  return {
    gameType: 'love-letter',
    phase: game.phase,
    round: game.round,
    targetTokens: game.targetTokens,
    autoNextAt: game.autoNextAt || null,
    currentPlayerId: game.phase === 'playing' && active ? active.id : null,
    deckCount: game.deck.length,
    faceUpRemoved: game.faceUpRemoved.map((c) => ({ ...c })),
    remainingCounts: getCardCountsRemaining(game, viewerId),
    cardDefs: CARD_DEFS,
    mustPlayCountess: Boolean(me && me.alive && mustPlayCountess(me.hand)),
    privateNotice: game.privateNotices[viewerId] || null,
    lastRoundSummary: game.lastRoundSummary,
    players: game.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        tokens: p.tokens,
        alive: p.alive,
        protected: p.protected,
        discards: p.discards.map((c) => ({ ...c })),
        handCount: p.hand.length,
        hand: isSelf || game.phase !== 'playing' ? p.hand.map((c) => ({ ...c })) : [],
      };
    }),
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-40),
  };
}

module.exports = {
  CARD_DEFS,
  createInitialGame,
  applyAction,
  continueNextRound,
  getValidTargets,
  mustPlayCountess,
  sanitizeStateForPlayer,
};
