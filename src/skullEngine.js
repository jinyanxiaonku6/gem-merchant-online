'use strict';

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function addLog(game, type, text) {
  const entry = { id: game.nextLogId++, round: game.round, type, text, at: Date.now() };
  game.log.push(entry);
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
  game.lastAction = entry;
}

function totalPlacedOnTable(game) {
  return game.players.reduce((s, p) => s + p.stack.length, 0);
}

function alivePlayers(game) {
  return game.players.filter((p) => p.alive);
}

function startRound(game, starterIndex) {
  game.phase = 'setup'; // 全员先暗放 1 张初始垫牌
  game.highestBid = 0;
  game.challengerId = null;
  game.flippedCount = 0;
  game.flippedLog = [];
  game.lastRoundOutcome = null;
  game.currentPlayerIndex = starterIndex % game.players.length;
  if (!game.players[game.currentPlayerIndex].alive) {
    game.currentPlayerIndex = game.players.findIndex((p) => p.alive);
  }
  for (const p of game.players) {
    p.stack = []; // { type: 'flower' | 'skull', revealed: boolean }
    p.passed = false;
    p.handFlowers = p.poolFlowers;
    p.handSkulls = p.poolSkulls;
  }
  addLog(game, 'round', `第 ${game.round} 轮开始：请所有存活玩家先暗放 1 张圆盘。`);
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 6) {
    throw new Error('游戏人数必须为 2 至 6 人');
  }
  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    score: 0, // 赢得 2 次挑战即获胜
    alive: true,
    poolFlowers: 3, // 剩余总花盘
    poolSkulls: 1,  // 剩余总骷髅盘
    handFlowers: 3, // 本轮尚未放上桌的花盘
    handSkulls: 1,  // 本轮尚未放上桌的骷髅盘
    stack: [],
    passed: false,
  }));

  const game = {
    gameType: 'skull',
    startedAt: Date.now(),
    round: 1,
    targetScore: 2,
    phase: 'setup', // 'setup' | 'play' | 'bid' | 'flip' | 'discard_own' | 'round_end' | 'finished'
    currentPlayerIndex: 0,
    nextStarterIndex: 0,
    highestBid: 0,
    challengerId: null,
    flippedCount: 0,
    flippedLog: [],
    lastRoundOutcome: null,
    players,
    winners: [],
    rankings: [],
    lastAction: null,
    log: [
      {
        id: 1,
        round: 1,
        type: 'system',
        text: `骷髅牌开局！每人 3 朵玫瑰 + 1 个骷髅，先赢 2 次挑战者夺冠。`,
        at: Date.now(),
      },
    ],
    nextLogId: 2,
  };

  startRound(game, 0);
  return game;
}

function advanceActiveTurn(game) {
  const n = game.players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (game.currentPlayerIndex + step) % n;
    const p = game.players[idx];
    if (p.alive && !p.passed) {
      game.currentPlayerIndex = idx;
      return;
    }
  }
}

function finalizeGame(game, winnerPlayer) {
  game.phase = 'finished';
  const sorted = game.players
    .map((p) => ({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      score: p.score,
      alive: p.alive,
      discsLeft: p.poolFlowers + p.poolSkulls,
    }))
    .sort((a, b) => {
      if (winnerPlayer) {
        if (a.id === winnerPlayer.id) return -1;
        if (b.id === winnerPlayer.id) return 1;
      }
      if (b.score !== a.score) return b.score - a.score;
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      return b.discsLeft - a.discsLeft;
    });

  sorted.forEach((r, idx) => { r.rank = idx + 1; });
  game.rankings = sorted;
  game.winners = [sorted[0]];
  addLog(game, 'finish', `终局结算！${sorted[0].name} 赢得整场胜利！`);
}

function loseDiscAndCheck(game, player, discType, nextStarterId = null) {
  if (discType === 'flower' && player.poolFlowers > 0) player.poolFlowers -= 1;
  else if (discType === 'skull' && player.poolSkulls > 0) player.poolSkulls -= 1;
  else if (player.poolFlowers > 0) player.poolFlowers -= 1;
  else if (player.poolSkulls > 0) player.poolSkulls -= 1;

  const left = player.poolFlowers + player.poolSkulls;
  if (left <= 0) {
    player.alive = false;
    addLog(game, 'elim', `${player.name} 失去了最后一张圆盘，被淘汰！`);
  }

  const survivors = alivePlayers(game);
  if (survivors.length === 1) {
    finalizeGame(game, survivors[0]);
    return;
  }
  // 官方规则：踩中对手骷髅由该骷髅主人下轮先手；踩中自己骷髅由挑战者先手（若出局则顺延下位存活者）
  const preferredId = nextStarterId || player.id;
  let idx = game.players.findIndex((p) => p.id === preferredId && p.alive);
  if (idx === -1) {
    const baseIdx = game.players.findIndex((p) => p.id === preferredId);
    const n = game.players.length;
    for (let step = 1; step <= n; step++) {
      const cand = ((baseIdx >= 0 ? baseIdx : 0) + step) % n;
      if (game.players[cand].alive) { idx = cand; break; }
    }
  }
  game.nextStarterIndex = idx >= 0 ? idx : game.players.findIndex((p) => p.alive);
  game.phase = 'round_end';
}

function startFlipPhase(game) {
  const challengerIdx = game.players.findIndex((p) => p.id === game.challengerId);
  game.currentPlayerIndex = challengerIdx;
  game.phase = 'flip';
  game.flippedCount = 0;
  game.flippedLog = [];
  const ch = game.players[challengerIdx];
  addLog(game, 'flip_start', `${ch.name} 拿下挑战权，需翻开 ${game.highestBid} 朵玫瑰（先翻自己叠顶）！`);
}

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') return { ok: false, error: '游戏已结束' };
  if (!action || typeof action.type !== 'string') return { ok: false, error: '无效指令' };

  if (game.phase === 'round_end') {
    if (action.type !== 'next_round') return { ok: false, error: '请等待下一轮开始' };
    game.round += 1;
    startRound(game, game.nextStarterIndex);
    return { ok: true };
  }

  // 全员同步首垫阶段
  if (game.phase === 'setup') {
    if (action.type !== 'place') return { ok: false, error: '请先暗放 1 张圆盘' };
    const p = game.players.find((x) => x.id === playerId && x.alive);
    if (!p) return { ok: false, error: '玩家不可操作' };
    if (p.stack.length > 0) return { ok: false, error: '你已放好首张垫牌，等待其他玩家…' };

    const dt = action.discType;
    if (dt === 'flower' && p.handFlowers > 0) {
      p.handFlowers -= 1;
      p.stack.push({ type: 'flower', revealed: false });
    } else if (dt === 'skull' && p.handSkulls > 0) {
      p.handSkulls -= 1;
      p.stack.push({ type: 'skull', revealed: false });
    } else {
      return { ok: false, error: '你没有该类型的圆盘可放' };
    }
    addLog(game, 'place', `${p.name} 已暗放首张圆盘。`);

    if (alivePlayers(game).every((x) => x.stack.length > 0)) {
      game.phase = 'play';
      addLog(game, 'system', `全员就绪！由 ${game.players[game.currentPlayerIndex].name} 开始加垫或叫价。`);
    }
    return { ok: true };
  }

  const active = game.players[game.currentPlayerIndex];
  if (active.id !== playerId) return { ok: false, error: '尚未轮到你的回合' };

  // 翻到自己的骷髅：自己选永久丢弃 1 张
  if (game.phase === 'discard_own') {
    if (action.type !== 'discard') return { ok: false, error: '请从剩余圆盘中选择 1 张永久丢弃' };
    const dt = action.discType;
    if ((dt === 'flower' && active.poolFlowers <= 0) || (dt === 'skull' && active.poolSkulls <= 0) || (dt !== 'flower' && dt !== 'skull')) {
      return { ok: false, error: '请选择你拥有的圆盘类型' };
    }
    addLog(game, 'discard', `${active.name} 选择永久丢弃 1 张${dt === 'flower' ? '玫瑰' : '骷髅'}。`);
    loseDiscAndCheck(game, active, dt);
    return { ok: true };
  }

  // 无人叫价时：可继续暗放 或 发起叫价
  if (game.phase === 'play') {
    if (action.type === 'place') {
      const dt = action.discType;
      if (dt === 'flower' && active.handFlowers > 0) {
        active.handFlowers -= 1;
        active.stack.push({ type: 'flower', revealed: false });
      } else if (dt === 'skull' && active.handSkulls > 0) {
        active.handSkulls -= 1;
        active.stack.push({ type: 'skull', revealed: false });
      } else {
        return { ok: false, error: '没有可继续放置的该类型圆盘' };
      }
      addLog(game, 'place', `${active.name} 在自己叠顶暗加了 1 张圆盘（当前叠 ${active.stack.length} 张）。`);
      advanceActiveTurn(game);
      return { ok: true };
    }

    if (action.type === 'bid') {
      const amt = Number(action.amount);
      const maxTotal = totalPlacedOnTable(game);
      if (!Number.isInteger(amt) || amt < 1 || amt > maxTotal) {
        return { ok: false, error: `叫价必须在 1 至 ${maxTotal} 之间` };
      }
      game.highestBid = amt;
      game.challengerId = active.id;
      game.phase = 'bid';
      addLog(game, 'bid', `${active.name} 发起挑战：喊出翻开 ${amt} 朵玫瑰！`);
      if (amt >= maxTotal) {
        startFlipPhase(game);
      } else {
        advanceActiveTurn(game);
      }
      return { ok: true };
    }

    return { ok: false, error: '请选择暗放圆盘或发起叫价' };
  }

  // 竞价阶段：加价或放弃
  if (game.phase === 'bid') {
    const maxTotal = totalPlacedOnTable(game);
    if (action.type === 'bid') {
      const amt = Number(action.amount);
      if (!Number.isInteger(amt) || amt <= game.highestBid || amt > maxTotal) {
        return { ok: false, error: `加价必须在 ${game.highestBid + 1} 至 ${maxTotal} 之间` };
      }
      game.highestBid = amt;
      game.challengerId = active.id;
      addLog(game, 'bid', `${active.name} 加价到 ${amt} 朵玫瑰！`);
      if (amt >= maxTotal) {
        startFlipPhase(game);
      } else {
        advanceActiveTurn(game);
      }
      return { ok: true };
    }

    if (action.type === 'pass') {
      active.passed = true;
      addLog(game, 'pass', `${active.name} 放弃竞价。`);
      const left = alivePlayers(game).filter((p) => !p.passed);
      if (left.length === 1) {
        game.challengerId = left[0].id;
        startFlipPhase(game);
      } else {
        advanceActiveTurn(game);
      }
      return { ok: true };
    }

    return { ok: false, error: '竞价阶段只能加价或放弃' };
  }

  // 翻牌挑战阶段
  if (game.phase === 'flip') {
    if (action.type !== 'flip') return { ok: false, error: '请点击要翻开的圆盘叠' };
    const target = game.players.find((p) => p.id === action.targetId && p.alive);
    if (!target) return { ok: false, error: '目标玩家无效' };

    const myUnrevealed = active.stack.filter((d) => !d.revealed).length;
    if (myUnrevealed > 0 && target.id !== active.id) {
      return { ok: false, error: '必须先翻完自己叠顶的所有圆盘！' };
    }

    // 找叠顶第一张未翻开的圆盘
    let topIdx = -1;
    for (let i = target.stack.length - 1; i >= 0; i--) {
      if (!target.stack[i].revealed) { topIdx = i; break; }
    }
    if (topIdx === -1) return { ok: false, error: '该玩家面前已无可翻圆盘' };

    const disc = target.stack[topIdx];
    disc.revealed = true;
    game.flippedLog.push({ targetId: target.id, targetName: target.name, type: disc.type });

    if (disc.type === 'flower') {
      game.flippedCount += 1;
      addLog(game, 'flip_ok', `${active.name} 翻开了 ${target.name} 的 1 朵玫瑰！（${game.flippedCount}/${game.highestBid}）`);
      if (game.flippedCount >= game.highestBid) {
        active.score += 1;
        game.lastRoundOutcome = { success: true, challengerName: active.name, text: `${active.name} 成功翻出 ${game.highestBid} 朵玫瑰，赢得 1 分！` };
        addLog(game, 'win_round', game.lastRoundOutcome.text);
        if (active.score >= game.targetScore) {
          finalizeGame(game, active);
        } else {
          game.nextStarterIndex = game.players.findIndex((p) => p.id === active.id);
          game.phase = 'round_end';
        }
      }
      return { ok: true };
    }

    // 翻到骷髅！
    const isSelfSkull = target.id === active.id;
    game.lastRoundOutcome = {
      success: false,
      challengerName: active.name,
      ownerName: target.name,
      text: isSelfSkull
        ? `${active.name} 翻到了自己的骷髅！请自选永久丢弃 1 张圆盘。`
        : `${active.name} 踩中了 ${target.name} 的骷髅！随机永久失去 1 张圆盘。`,
    };
    addLog(game, 'boom', game.lastRoundOutcome.text);

    if (isSelfSkull) {
      if (active.poolFlowers + active.poolSkulls <= 1) {
        loseDiscAndCheck(game, active, active.poolSkulls > 0 ? 'skull' : 'flower', active.id);
      } else {
        game.phase = 'discard_own';
      }
    } else {
      // 盲抽挑战者自己的圆盘池，随机失去 1 张；官方规则下轮由骷髅主人 target 先手！
      const bag = [];
      for (let i = 0; i < active.poolFlowers; i++) bag.push('flower');
      for (let i = 0; i < active.poolSkulls; i++) bag.push('skull');
      const lostType = bag[Math.floor(Math.random() * bag.length)] || 'flower';
      addLog(game, 'discard', `${active.name} 被随机抽弃 1 张${lostType === 'flower' ? '玫瑰' : '骷髅'}，下轮由 ${target.name} 先手。`);
      loseDiscAndCheck(game, active, lostType, target.id);
    }
    return { ok: true };
  }

  return { ok: false, error: '未知阶段' };
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  const active = game.players[game.currentPlayerIndex];
  return {
    gameType: 'skull',
    phase: game.phase,
    round: game.round,
    targetScore: game.targetScore,
    autoNextAt: game.autoNextAt || null,
    currentPlayerId: (game.phase !== 'setup' && game.phase !== 'round_end' && game.phase !== 'finished' && active)
      ? active.id
      : null,
    highestBid: game.highestBid,
    challengerId: game.challengerId,
    totalPlaced: totalPlacedOnTable(game),
    flippedCount: game.flippedCount,
    flippedLog: game.flippedLog,
    lastRoundOutcome: game.lastRoundOutcome,
    players: game.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        score: p.score,
        alive: p.alive,
        passed: p.passed,
        poolFlowers: isSelf || game.phase === 'finished' ? p.poolFlowers : null,
        poolSkulls: isSelf || game.phase === 'finished' ? p.poolSkulls : null,
        discsTotal: p.poolFlowers + p.poolSkulls,
        handCount: p.handFlowers + p.handSkulls,
        handFlowers: isSelf ? p.handFlowers : null,
        handSkulls: isSelf ? p.handSkulls : null,
        stackCount: p.stack.length,
        unrevealedCount: p.stack.filter((d) => !d.revealed).length,
        stack: p.stack.map((d) => ({
          revealed: d.revealed,
          type: (isSelf || d.revealed || game.phase === 'round_end' || game.phase === 'finished') ? d.type : 'hidden',
        })),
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
  sanitizeStateForPlayer,
};
