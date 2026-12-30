'use strict';

// 8 种法术，编号 = 全副总张数（1+2+...+8 = 36）
const SPELLS = {
  1: { value: 1, name: '古代巨龙', count: 1, short: '掷魔法骰(1–3)：所有对手各扣对应血量（喊错反噬自扣 1–3 血！）' },
  2: { value: 2, name: '黑暗幽灵', count: 2, short: '其他所有对手各扣 1 血，你自己回 1 血' },
  3: { value: 3, name: '甜蜜梦境', count: 3, short: '掷魔法骰(1–3)：自己回复对应血量（上限 6）' },
  4: { value: 4, name: '猫头鹰',   count: 4, short: '偷看并收藏 1 块秘密石（存活结算每块 +1 分）' },
  5: { value: 5, name: '闪电暴风', count: 5, short: '左右两位相邻对手各扣 1 血' },
  6: { value: 6, name: '暴风雪',   count: 6, short: '左手边对手扣 1 血' },
  7: { value: 7, name: '火球术',   count: 7, short: '右手边对手扣 1 血' },
  8: { value: 8, name: '魔法药水', count: 8, short: '自己回复 1 血（上限 6）' },
};

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildStones() {
  const list = [];
  let seq = 1;
  for (let v = 1; v <= 8; v++) {
    for (let k = 0; k < SPELLS[v].count; k++) {
      list.push({ id: `ab_${v}_${seq++}`, value: v });
    }
  }
  return shuffle(list);
}

// 官方 3 面魔法木骰（1/2/3 各 1/3 概率）
function rollD3() {
  return Math.floor(Math.random() * 3) + 1;
}

function addLog(game, type, text, meta = {}) {
  const entry = {
    id: game.nextLogId++,
    round: game.round,
    type,
    text,
    actorId: meta.actorId || null,
    actorName: meta.actorName || null,
    spellValue: meta.spellValue || null,
    spellName: meta.spellName || null,
    outcome: meta.outcome || null, // 'hit' | 'miss' | null
    hpChanges: meta.hpChanges || null, // [{ id, name, delta, hp }]
    dieResult: meta.dieResult || null,
    secretGain: Boolean(meta.secretGain),
    at: Date.now(),
  };
  game.log.push(entry);
  if (game.log.length > 90) game.log.splice(0, game.log.length - 90);
  game.lastAction = entry;
}

function startSubRound(game, starterIndex) {
  const stones = buildStones();
  game.secrets = [];
  for (let i = 0; i < 4; i++) game.secrets.push(stones.pop());
  game.roundInitialSecrets = game.secrets.map((s) => s.value);
  game.deck = stones;
  game.usedCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 };
  game.chainMin = 1;
  game.castCountThisTurn = 0;
  game.lastRoundSummary = null;
  game.autoNextAt = null;
  game.phase = 'casting';
  game.currentPlayerIndex = starterIndex % game.players.length;
  game.privateSecrets = {}; // playerId -> revealed secret values

  for (const p of game.players) {
    p.hp = 6;
    p.hand = [];
    p.secretCount = 0;
    for (let i = 0; i < 5; i++) {
      const s = game.deck.pop();
      if (s) p.hand.push(s);
    }
  }
  addLog(game, 'round', `第 ${game.round} 小局开始！每人立起 5 块法术石，由 ${game.players[game.currentPlayerIndex].name} 先施法。`);
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 5) {
    throw new Error('游戏人数必须为 2 至 5 人');
  }
  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    score: 0,
    hp: 6,
    hand: [],
    secretCount: 0,
  }));

  const game = {
    gameType: 'abraca',
    startedAt: Date.now(),
    round: 1,
    targetScore: 8,
    phase: 'casting', // 'casting' | 'round_end' | 'finished'
    currentPlayerIndex: 0,
    nextStarterIndex: 0,
    autoNextAt: null,
    deck: [],
    secrets: [],
    roundInitialSecrets: [],
    usedCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 },
    chainMin: 1,
    castCountThisTurn: 0,
    privateSecrets: {},
    lastDieRoll: null,
    nextDieId: 1,
    lastRoundSummary: null,
    roundHistory: [], // 保留全部已完成小局的完整结算记录供随时回看
    players,
    winners: [],
    rankings: [],
    lastAction: null,
    log: [
      { id: 1, round: 1, type: 'system', text: '出包魔法师开局！你看不见自己的 5 块石头，盲猜施法先拿 8 分夺冠！', actorId: null, at: Date.now() },
    ],
    nextLogId: 2,
  };

  startSubRound(game, 0);
  return game;
}

function damagePlayer(game, target, dmg) {
  target.hp = Math.max(0, target.hp - dmg);
}

function healPlayer(target, amt) {
  target.hp = Math.min(6, target.hp + amt);
}

function finalizeMatch(game) {
  game.phase = 'finished';
  game.autoNextAt = null;
  const sorted = game.players
    .map((p) => ({ id: p.id, name: p.name, isAI: p.isAI, score: p.score, hp: p.hp }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.hp - a.hp;
    });
  const top = sorted[0];
  let rank = 1;
  sorted.forEach((r, idx) => {
    if (idx > 0 && (r.score !== sorted[idx - 1].score || r.hp !== sorted[idx - 1].hp)) rank = idx + 1;
    r.rank = rank;
  });
  game.rankings = sorted;
  game.winners = sorted.filter((r) => r.score === top.score && r.hp === top.hp);
  addLog(game, 'finish', `终局结算！${game.winners.map((w) => w.name).join('、')} 成为大魔法师（${top.score} 分）！`);
}

function concludeSubRound(game, reason, heroId, triggerText = '') {
  const details = [];
  for (const p of game.players) {
    let add = 0;
    let secretBonus = 0;
    let baseReason = '';
    if (reason === 'empty_hand') {
      if (p.id === heroId) {
        add = 3;
        baseReason = '清光5石 +3';
      } else {
        baseReason = '未清石 +0';
      }
      if (p.hp > 0) secretBonus = p.secretCount;
    } else if (reason === 'ko') {
      if (p.hp > 0) {
        if (p.id === heroId) {
          add = 3;
          baseReason = '击倒对手 +3';
        } else {
          add = 1;
          baseReason = '存活奖 +1';
        }
        secretBonus = p.secretCount;
      } else {
        baseReason = p.secretCount > 0 ? '阵亡 0分（秘石归零）' : '阵亡 0分';
      }
    } else if (reason === 'self_ko') {
      if (p.hp > 0) {
        add = 1;
        baseReason = '存活奖 +1';
        secretBonus = p.secretCount;
      } else {
        baseReason = p.secretCount > 0 ? '自爆阵亡 0分（秘石归零）' : '自爆阵亡 0分';
      }
    }
    const prevScore = p.score;
    const gain = add + secretBonus;
    p.score += gain;
    const formulaParts = [baseReason];
    if (secretBonus > 0) formulaParts.push(`猫头鹰秘石×${secretBonus} +${secretBonus}`);
    details.push({
      id: p.id,
      name: p.name,
      hp: p.hp,
      base: add,
      baseReason,
      secret: secretBonus,
      rawSecrets: p.secretCount,
      gain,
      prevScore,
      total: p.score,
      formula: formulaParts.join(' · '),
      remainingHand: p.hand.map((s) => s.value),
    });
  }

  const reasonHeadline = triggerText || (
    reason === 'empty_hand'
      ? '有玩家施放清空了 5 块法术石！'
      : reason === 'self_ko'
        ? '有玩家出包自爆生命归 0！'
        : '有玩家被法术击倒生命归 0！'
  );

  const summary = {
    round: game.round,
    reasonType: reason,
    reason: reasonHeadline,
    allSecrets: (game.roundInitialSecrets || []).slice(),
    details,
  };
  game.lastRoundSummary = summary;
  game.roundHistory.push(summary);

  const logBreakdown = details
    .map((d) => `${d.name}+${d.gain}分(${d.formula}→总${d.total})`)
    .join(' ｜ ');
  addLog(game, 'round_win', `第 ${game.round} 局结算（${reasonHeadline}）：${logBreakdown}`);

  if (game.players.some((p) => p.score >= game.targetScore)) {
    finalizeMatch(game);
    return;
  }
  game.nextStarterIndex = (game.currentPlayerIndex + 1) % game.players.length;
  game.phase = 'round_end';
}

function refillAndAdvance(game, actor) {
  while (actor.hand.length < 5 && game.deck.length > 0) {
    actor.hand.push(game.deck.pop());
  }
  game.chainMin = 1;
  game.castCountThisTurn = 0;
  game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
}

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') return { ok: false, error: '游戏已结束' };
  if (!action || typeof action.type !== 'string') return { ok: false, error: '无效指令' };

  if (game.phase === 'round_end') {
    if (action.type !== 'next_round') return { ok: false, error: '请等待进入下一小局' };
    game.round += 1;
    startSubRound(game, game.nextStarterIndex);
    return { ok: true };
  }

  const actor = game.players[game.currentPlayerIndex];
  if (actor.id !== playerId) return { ok: false, error: '尚未轮到你施法' };

  if (action.type === 'end_turn') {
    if (game.castCountThisTurn === 0) return { ok: false, error: '每回合至少要尝试施法 1 次！' };
    addLog(game, 'pass', `${actor.name} 见好就收，补满手牌结束回合。`, { actorId: actor.id, actorName: actor.name });
    refillAndAdvance(game, actor);
    return { ok: true };
  }

  if (action.type !== 'cast') return { ok: false, error: '请喊出要施放的法术（1–8）' };
  const val = Number(action.spellValue);
  if (!Number.isInteger(val) || val < 1 || val > 8) return { ok: false, error: '法术编号必须在 1–8 之间' };
  if (game.castCountThisTurn > 0 && val < game.chainMin) {
    return { ok: false, error: `连锁施法时，下一个法术编号必须 ≥ ${game.chainMin}` };
  }

  const idx = actor.hand.findIndex((s) => s.value === val);
  if (idx === -1) {
    // 官方规则：喊错「1 古代巨龙」须掷魔法骰自扣 1–3 血；其余自扣 1 血
    const selfDmg = val === 1 ? rollD3() : 1;
    if (val === 1) {
      game.lastDieRoll = {
        id: game.nextDieId++,
        round: game.round,
        actorId: actor.id,
        actorName: actor.name,
        spellValue: 1,
        spellName: SPELLS[1].name,
        kind: 'miscast',
        result: selfDmg,
        summary: `${actor.name} 喊错古代巨龙，魔法骰掷出 ${selfDmg} 点反噬自扣 -${selfDmg} 血！`,
        at: Date.now(),
      };
    }
    const prevHp = actor.hp;
    damagePlayer(game, actor, selfDmg);
    addLog(
      game,
      'boom',
      val === 1
        ? `巨龙反噬！${actor.name} 喊错「1 古代巨龙」（手里没有），掷骰自扣 ${selfDmg} 血（剩 ${actor.hp}）！`
        : `出包啦！${actor.name} 喊了「${val} ${SPELLS[val].name}」但手里没有，自爆 -1 血（剩 ${actor.hp}）！`,
      {
        actorId: actor.id,
        actorName: actor.name,
        spellValue: val,
        spellName: SPELLS[val].name,
        outcome: 'miss',
        dieResult: val === 1 ? selfDmg : null,
        hpChanges: [{ id: actor.id, name: actor.name, delta: actor.hp - prevHp, hp: actor.hp }],
      }
    );
    if (actor.hp <= 0) {
      concludeSubRound(game, 'self_ko', null, `${actor.name} 施法出包自爆阵亡`);
      return { ok: true };
    }
    refillAndAdvance(game, actor);
    return { ok: true };
  }

  // 成功施法！
  actor.hand.splice(idx, 1);
  game.usedCounts[val] += 1;
  game.castCountThisTurn += 1;
  game.chainMin = val;

  const n = game.players.length;
  const leftIdx = (game.currentPlayerIndex + 1) % n;
  const rightIdx = (game.currentPlayerIndex + n - 1) % n;
  const prevHpMap = new Map(game.players.map((p) => [p.id, p.hp]));
  let effectNote = '';
  let rolledDie = null;
  let gainedSecret = false;

  switch (val) {
    case 1: {
      const d = rollD3();
      rolledDie = d;
      game.players.forEach((p) => { if (p.id !== actor.id) damagePlayer(game, p, d); });
      game.lastDieRoll = {
        id: game.nextDieId++,
        round: game.round,
        actorId: actor.id,
        actorName: actor.name,
        spellValue: 1,
        spellName: SPELLS[1].name,
        kind: 'attack',
        result: d,
        summary: `${actor.name} 召唤古代巨龙，魔法骰掷出 ${d} 点！所有对手各 -${d} 血！`,
        at: Date.now(),
      };
      effectNote = `魔法骰掷出 ${d} 点，所有对手各 -${d} 血！`;
      break;
    }
    case 2:
      game.players.forEach((p) => { if (p.id !== actor.id) damagePlayer(game, p, 1); });
      healPlayer(actor, 1);
      effectNote = '所有对手 -1 血，自己 +1 血！';
      break;
    case 3: {
      const h = rollD3();
      rolledDie = h;
      healPlayer(actor, h);
      game.lastDieRoll = {
        id: game.nextDieId++,
        round: game.round,
        actorId: actor.id,
        actorName: actor.name,
        spellValue: 3,
        spellName: SPELLS[3].name,
        kind: 'heal',
        result: h,
        summary: `${actor.name} 施放甜蜜梦境，魔法骰掷出 ${h} 点！回复 +${h} 血！`,
        at: Date.now(),
      };
      effectNote = `魔法骰掷出 ${h} 点，回复 +${h} 血（现 ${actor.hp}）！`;
      break;
    }
    case 4:
      if (game.secrets.length > 0) {
        const sec = game.secrets.pop();
        actor.secretCount += 1;
        gainedSecret = true;
        game.privateSecrets[actor.id] = [...(game.privateSecrets[actor.id] || []), sec.value];
        effectNote = '偷看并收藏了 1 块秘密石（仅本人可见，存活结算 +1 分）！';
      } else {
        effectNote = '桌上的 4 块秘密石已被全部偷看完。';
      }
      break;
    case 5:
      damagePlayer(game, game.players[leftIdx], 1);
      if (rightIdx !== leftIdx) damagePlayer(game, game.players[rightIdx], 1);
      effectNote = n === 2 ? `${game.players[leftIdx].name} -1 血！` : `左右对手 ${game.players[leftIdx].name}、${game.players[rightIdx].name} 各 -1 血！`;
      break;
    case 6:
      damagePlayer(game, game.players[leftIdx], 1);
      effectNote = `${game.players[leftIdx].name} -1 血！`;
      break;
    case 7:
      damagePlayer(game, game.players[rightIdx], 1);
      effectNote = `${game.players[rightIdx].name} -1 血！`;
      break;
    case 8:
      healPlayer(actor, 1);
      effectNote = `自己回复 +1 血（现 ${actor.hp}）！`;
      break;
  }

  const hpChanges = game.players
    .map((p) => ({ id: p.id, name: p.name, delta: p.hp - prevHpMap.get(p.id), hp: p.hp }))
    .filter((c) => c.delta !== 0);

  addLog(game, 'buy', `${actor.name} 喊中「${val} ${SPELLS[val].name}」！${effectNote}`, {
    actorId: actor.id,
    actorName: actor.name,
    spellValue: val,
    spellName: SPELLS[val].name,
    outcome: 'hit',
    hpChanges,
    dieResult: rolledDie,
    secretGain: gainedSecret,
  });

  if (actor.hand.length === 0) {
    concludeSubRound(game, 'empty_hand', actor.id, `${actor.name} 成功清空全部 5 块法术石`);
    return { ok: true };
  }
  const deadOpps = game.players.filter((p) => p.hp <= 0);
  if (deadOpps.length > 0) {
    concludeSubRound(
      game,
      'ko',
      actor.id,
      `${actor.name} 用「${val} ${SPELLS[val].name}」击倒了 ${deadOpps.map((d) => d.name).join('、')}`
    );
    return { ok: true };
  }
  return { ok: true };
}

function getUnknownCounts(game, viewerId) {
  const counts = {};
  for (let v = 1; v <= 8; v++) {
    counts[v] = SPELLS[v].count - (game.usedCounts[v] || 0);
  }
  for (const p of game.players) {
    if (p.id === viewerId) continue;
    for (const s of p.hand) counts[s.value] -= 1;
  }
  const seen = game.privateSecrets[viewerId] || [];
  for (const v of seen) counts[v] -= 1;
  return counts;
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  const active = game.players[game.currentPlayerIndex];
  return {
    gameType: 'abraca',
    round: game.round,
    targetScore: game.targetScore,
    phase: game.phase,
    autoNextAt: game.autoNextAt || null,
    currentPlayerId: game.phase === 'casting' && active ? active.id : null,
    deckCount: game.deck.length,
    secretLeft: game.secrets.length,
    usedCounts: { ...game.usedCounts },
    unknownCounts: getUnknownCounts(game, viewerId),
    spells: SPELLS,
    chainMin: game.chainMin,
    castCountThisTurn: game.castCountThisTurn,
    mySecretsSeen: (game.privateSecrets[viewerId] || []).slice(),
    lastDieRoll: game.lastDieRoll ? { ...game.lastDieRoll } : null,
    lastRoundSummary: game.lastRoundSummary,
    roundHistory: (game.roundHistory || []).slice(),
    players: game.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        score: p.score,
        hp: p.hp,
        secretCount: p.secretCount,
        handCount: p.hand.length,
        // 核心机制：施法中自己绝不能看到自己手牌，小局结算/终局后全员亮明！
        hand: isSelf && game.phase === 'casting' ? [] : p.hand.map((s) => ({ ...s })),
      };
    }),
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-60),
  };
}

module.exports = {
  SPELLS,
  createInitialGame,
  applyAction,
  sanitizeStateForPlayer,
};
