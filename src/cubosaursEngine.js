'use strict';

// 方块恐龙 (Cubosaurs) 核心规则引擎
// 55 张牌 = 7 种恐龙各 7 张 (49) + 6 张唯一恐龙蛋 (6)
// 2 人局打 3 轮，3–5 人局打 2 轮；含完整 10 张 DNA 进化能力与 40 枚 DNA 指示物

const SPECIES_META = {
  trex: {
    type: 'trex',
    name: '霸王龙',
    en: 'T-Rex',
    color: '#f97316',
    scores: [4, 1, -2, -5], // 1, 2, 3, 4+ 张
    hint: '独居称王：1张+4，多张互咬扣分',
  },
  stegosaurus: {
    type: 'stegosaurus',
    name: '剑龙',
    en: 'Stegosaurus',
    color: '#3b82f6',
    scores: [2, -1, -2, 8],
    hint: '1张小赚(+2)，凑齐4张爆发+8',
  },
  brontosaurus: {
    type: 'brontosaurus',
    name: '雷龙',
    en: 'Brontosaurus',
    color: '#a855f7',
    scores: [-3, 2, 5, -5],
    hint: '2–3张最香(+2/+5)，1张或4+张大亏',
  },
  pterodactyl: {
    type: 'pterodactyl',
    name: '翼龙',
    en: 'Pterodactyl',
    color: '#ec4899',
    scores: [-1, -1, -1, -1],
    hint: '无论几张合计仅-1分，常带DNA且好抢蛋',
  },
  pentaceratops: {
    type: 'pentaceratops',
    name: '五角龙',
    en: 'Pentaceratops',
    color: '#22c55e',
    scores: [-3, -1, 3, 7],
    hint: '成群致富：3张+3，4张以上+7',
  },
  raptor_grey: {
    type: 'raptor_grey',
    name: '灰迅猛龙',
    en: 'Grey Raptor',
    color: '#94a3b8',
    scores: null,
    hint: '与黑迅猛龙两两配对得正分，落单扣对应分',
  },
  raptor_black: {
    type: 'raptor_black',
    name: '黑迅猛龙',
    en: 'Black Raptor',
    color: '#475569',
    scores: null,
    hint: '与灰迅猛龙两两配对得正分，落单扣对应分',
  },
  egg: {
    type: 'egg',
    name: '恐龙蛋',
    en: 'Egg',
    color: '#eab308',
    scores: null,
    hint: '对应恐龙全场最多(含并列)得正分，否则-3分',
  },
};

const EGG_DEFS = [
  { target: 'trex',          targetName: '霸王龙', winPts: 3, losePts: -3, color: '#f97316' },
  { target: 'stegosaurus',   targetName: '剑龙',   winPts: 4, losePts: -3, color: '#3b82f6' },
  { target: 'brontosaurus',  targetName: '雷龙',   winPts: 2, losePts: -3, color: '#a855f7' },
  { target: 'pterodactyl',   targetName: '翼龙',   winPts: 3, losePts: -3, color: '#ec4899' },
  { target: 'pentaceratops', targetName: '五角龙', winPts: 3, losePts: -3, color: '#22c55e' },
  { target: 'raptors',       targetName: '迅猛龙', winPts: 4, losePts: -3, color: '#64748b' },
];

const DNA_TILES = [
  { id: 't1_types',        num: 1,  cost: 5, kind: 'end',     interactive: false, name: '物种大赏',   short: '轮末每种不同类型 +1 分',         desc: '轮末结算时，收集区每有 1 种不同类型卡牌额外 +1 分（蛋合算 1 种，灰/黑迅猛龙算 2 种）。' },
  { id: 't2_eggs',         num: 2,  cost: 4, kind: 'end',     interactive: false, name: '孵蛋专家',   short: '轮末每张恐龙蛋 +2 分',           desc: '轮末结算时，收集区每张恐龙蛋额外 +2 分（无论是否赢得多数）。' },
  { id: 't3_draw',         num: 3,  cost: 2, kind: 'instant', interactive: false, name: '加抽扩手',   short: '即时：多抽 1 张加入当前手牌',    desc: '立刻从牌堆顶抽 1 张加入当前待决手牌（可与手牌同种）；若拒绝仍须贴 1 张己方卡。' },
  { id: 't4_free_pass',    num: 4,  cost: 3, kind: 'instant', interactive: false, name: '空手转交',   short: '即时：免贴牌直接传走当前手牌',   desc: '立即将当前待决手牌直接传给下家，无需从自己收集区贴出任何卡牌。' },
  { id: 't5_pass_any',     num: 5,  cost: 4, kind: 'instant', interactive: false, name: '破规贴牌',   short: '即时：本回合可贴同种类卡传牌',   desc: '本回合拒绝传牌时，允许贴出 1 张当前手牌里已存在同种类的恐龙/蛋。' },
  { id: 't6_destroy_self', num: 6,  cost: 5, kind: 'instant', interactive: false, name: '自我淘汰',   short: '即时：销毁自己 1 张卡',          desc: '从自己收集区选择 1 张卡永久移出本轮。' },
  { id: 't7_destroy_opp',  num: 7,  cost: 6, kind: 'instant', interactive: true,  name: '天降陨石',   short: '即时：销毁对手 1 张卡',          desc: '选择任意对手收集区里的 1 张卡永久移出本轮。' },
  { id: 't8_steal',        num: 8,  cost: 7, kind: 'instant', interactive: true,  name: '顺手牵龙',   short: '即时：偷取对手 1 张卡',          desc: '从任意对手收集区偷取 1 张卡加入自己收集区（含 DNA 图标则同步获得 1 枚 DNA）。' },
  { id: 't9_give',         num: 9,  cost: 7, kind: 'instant', interactive: true,  name: '祸水东引',   short: '即时：强塞自己 1 张卡给对手',    desc: '把你收集区里的 1 张卡直接塞进任意对手收集区（含 DNA 图标则对方获 1 枚 DNA）。' },
  { id: 't10_swap',        num: 10, cost: 8, kind: 'instant', interactive: true,  name: '移花接木',   short: '即时：与对手互换 1 张卡',        desc: '用自己收集区 1 张卡与任意对手收集区 1 张卡互换（各自新收卡若含 DNA 图标各获 1 枚 DNA）。' },
];

const DNA_TILE_BY_ID = Object.fromEntries(DNA_TILES.map((t) => [t.id, t]));

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildFullDeck() {
  const deck = [];
  let seq = 1;

  // 5 种常规恐龙各 7 张 = 35 张（翼龙 6/7 带 DNA，其余各 4/7 带 DNA）
  const stdDnaCount = { trex: 4, stegosaurus: 4, brontosaurus: 4, pterodactyl: 6, pentaceratops: 4 };
  for (const type of ['trex', 'stegosaurus', 'brontosaurus', 'pterodactyl', 'pentaceratops']) {
    const meta = SPECIES_META[type];
    const dnaNum = stdDnaCount[type];
    for (let i = 0; i < 7; i++) {
      deck.push({
        id: `cb_${seq++}`,
        type,
        name: meta.name,
        hasDna: i < dnaNum,
      });
    }
  }

  // 灰迅猛龙 7 张 + 黑迅猛龙 7 张 = 14 张（分值 1×3、2×2、3×2；低分牌带 DNA）
  const raptorSpecs = [
    { val: 1, hasDna: true },
    { val: 1, hasDna: true },
    { val: 1, hasDna: true },
    { val: 2, hasDna: true },
    { val: 2, hasDna: false },
    { val: 3, hasDna: false },
    { val: 3, hasDna: false },
  ];
  for (const type of ['raptor_grey', 'raptor_black']) {
    const meta = SPECIES_META[type];
    for (const sp of raptorSpecs) {
      deck.push({
        id: `cb_${seq++}`,
        type,
        name: meta.name,
        raptorVal: sp.val,
        hasDna: sp.hasDna,
      });
    }
  }

  // 6 张唯一恐龙蛋 = 6 张（不含 DNA 图标）
  for (const eg of EGG_DEFS) {
    deck.push({
      id: `cb_${seq++}`,
      type: 'egg',
      name: `${eg.targetName}蛋`,
      eggTarget: eg.target,
      eggTargetName: eg.targetName,
      eggWin: eg.winPts,
      eggLose: eg.losePts,
      eggColor: eg.color,
      hasDna: false,
    });
  }

  return deck; // 严格 55 张
}

function addLog(game, type, text, meta = {}) {
  const entry = {
    id: game.nextLogId++,
    round: game.round,
    type,
    text,
    actorId: meta.actorId || null,
    at: Date.now(),
  };
  game.log.push(entry);
  if (game.log.length > 90) game.log.splice(0, game.log.length - 90);
  game.lastAction = entry;
}

function grantDnaForCards(game, player, cards) {
  let gained = 0;
  for (const c of cards) {
    if (!c || !c.hasDna) continue;
    if (game.dnaPool > 0) {
      game.dnaPool -= 1;
      player.dna += 1;
      gained += 1;
    } else {
      // 公共池空时从拥有最多 DNA 的对手处拿取 1 枚
      const donor = game.players
        .filter((o) => o.id !== player.id && o.dna > 0)
        .sort((a, b) => b.dna - a.dna)[0];
      if (donor) {
        donor.dna -= 1;
        player.dna += 1;
        gained += 1;
      }
    }
  }
  return gained;
}

function countSpeciesForEgg(player, target) {
  if (target === 'raptors') {
    return player.collection.filter((c) => c.type === 'raptor_grey' || c.type === 'raptor_black').length;
  }
  return player.collection.filter((c) => c.type === target).length;
}

function scoreCollection(player, allPlayers) {
  const col = player.collection || [];
  const items = [];
  let total = 0;

  // 1) 5 种常规恐龙
  for (const type of ['trex', 'stegosaurus', 'brontosaurus', 'pterodactyl', 'pentaceratops']) {
    const cnt = col.filter((c) => c.type === type).length;
    if (cnt === 0) continue;
    const meta = SPECIES_META[type];
    const pts = meta.scores[Math.min(cnt, 4) - 1];
    total += pts;
    items.push({ kind: 'species', type, label: `${meta.name}×${cnt}`, pts });
  }

  // 2) 灰/黑迅猛龙最优配对（高分优先两两配对，总净收益严格最大）
  const greys = col.filter((c) => c.type === 'raptor_grey').sort((a, b) => b.raptorVal - a.raptorVal);
  const blacks = col.filter((c) => c.type === 'raptor_black').sort((a, b) => b.raptorVal - a.raptorVal);
  if (greys.length > 0 || blacks.length > 0) {
    const pairCount = Math.min(greys.length, blacks.length);
    let rPts = 0;
    for (let i = 0; i < pairCount; i++) {
      rPts += greys[i].raptorVal + blacks[i].raptorVal;
    }
    for (let i = pairCount; i < greys.length; i++) rPts -= greys[i].raptorVal;
    for (let i = pairCount; i < blacks.length; i++) rPts -= blacks[i].raptorVal;
    total += rPts;
    const unpaired = (greys.length - pairCount) + (blacks.length - pairCount);
    items.push({
      kind: 'raptors',
      type: 'raptors',
      label: `迅猛龙(${pairCount}对${unpaired > 0 ? `/落单${unpaired}` : ''})`,
      pts: rPts,
    });
  }

  // 3) 恐龙蛋多数判定（含并列最多即得分）
  const eggs = col.filter((c) => c.type === 'egg');
  for (const eg of eggs) {
    const myCnt = countSpeciesForEgg(player, eg.eggTarget);
    const maxCnt = Math.max(...allPlayers.map((p) => countSpeciesForEgg(p, eg.eggTarget)));
    const wonMaj = myCnt >= maxCnt;
    const pts = wonMaj ? eg.eggWin : eg.eggLose;
    total += pts;
    items.push({
      kind: 'egg',
      type: 'egg',
      eggTarget: eg.eggTarget,
      wonMajority: wonMaj,
      label: `${eg.name}(${wonMaj ? `最多${myCnt}张` : `${myCnt}/${maxCnt}张`})`,
      pts,
    });
  }

  // 4) 已购买的轮末 DNA 进化能力
  const endTiles = player.endRoundTiles || [];
  for (const tid of endTiles) {
    if (tid === 't1_types') {
      const distinctTypes = new Set(col.map((c) => c.type)).size;
      total += distinctTypes;
      items.push({ kind: 'dna_tile', type: 'dna', label: `物种大赏(${distinctTypes}种)`, pts: distinctTypes });
    } else if (tid === 't2_eggs') {
      const bonus = eggs.length * 2;
      total += bonus;
      items.push({ kind: 'dna_tile', type: 'dna', label: `孵蛋专家(${eggs.length}蛋)`, pts: bonus });
    }
  }

  return { total, items };
}

function getLegalPassCardIds(game, player) {
  if (!player || !Array.isArray(player.collection)) return [];
  if (game.allowDuplicatePass) {
    return player.collection.map((c) => c.id);
  }
  const handTypes = new Set((game.hand || []).map((c) => c.type));
  return player.collection.filter((c) => !handTypes.has(c.type)).map((c) => c.id);
}

function getNextPlayerIndex(game, fromIndex = game.currentPlayerIndex) {
  const n = game.players.length;
  return (fromIndex + game.direction + n) % n;
}

function replenishDnaMarket(game) {
  const targetMarket = game.players.length + 1;
  // 保留上轮未售出的市场板块，把剩余牌堆 + 玩家上轮已购板块重新洗混补齐
  const keepIds = new Set(game.dnaMarket.map((t) => t.id));
  const pool = shuffle(DNA_TILES.filter((t) => !keepIds.has(t.id)).map((t) => ({ ...t })));
  while (game.dnaMarket.length < targetMarket && pool.length > 0) {
    game.dnaMarket.push(pool.pop());
  }
  game.dnaTileDeck = pool;
}

function setupRound(game, starterIndex) {
  const n = game.players.length;
  const full = shuffle(buildFullDeck());
  // 每位玩家抽保留 10 张作为本轮总牌库（如 4 人局 40 张，其余移出本轮）
  const roundDeck = full.slice(0, n * 10);

  game.direction = game.round % 2 === 1 ? 1 : -1; // 第1/3轮顺时针，第2轮逆时针
  game.currentPlayerIndex = starterIndex % n;
  game.hand = [];
  game.lastPassedById = null;
  game.boughtTileThisTurn = false;
  game.allowDuplicatePass = false;
  game.lastRoundSummary = null;
  game.autoNextAt = null;
  game.phase = 'decision';

  for (const p of game.players) {
    p.collection = [];
    p.endRoundTiles = [];
    for (let i = 0; i < 4; i++) {
      const card = roundDeck.pop();
      if (card) p.collection.push(card);
    }
    grantDnaForCards(game, p, p.collection);
  }

  game.deck = roundDeck;
  replenishDnaMarket(game);

  // 先手玩家自动从牌堆抽 1 张构成首回合待决手牌
  const first = game.players[game.currentPlayerIndex];
  const drawn = game.deck.pop();
  if (drawn) game.hand.push(drawn);

  const dirText = game.direction === 1 ? '顺时针 ↻' : '逆时针 ↺';
  addLog(
    game,
    'round',
    `第 ${game.round}/${game.totalRounds} 轮开始（${dirText}）！每人明置 4 张起始恐龙，由 ${first.name} 先手翻牌。`
  );
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 5) {
    throw new Error('游戏人数必须为 2 至 5 人');
  }
  const n = playersInput.length;
  const totalRounds = n === 2 ? 3 : 2; // 2人局推荐3轮，3–5人局2轮
  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    score: 0,
    roundScores: [],
    dna: 0,
    collection: [],
    endRoundTiles: [],
  }));

  const game = {
    gameType: 'cubosaurs',
    startedAt: Date.now(),
    round: 1,
    totalRounds,
    direction: 1,
    phase: 'decision', // 'decision' | 'round_end' | 'finished'
    currentPlayerIndex: 0,
    nextStarterIndex: 0,
    autoNextAt: null,
    deck: [],
    hand: [],
    lastPassedById: null,
    boughtTileThisTurn: false,
    allowDuplicatePass: false,
    dnaPool: 40,
    dnaMarket: [],
    dnaTileDeck: [],
    players,
    lastRoundSummary: null,
    roundHistory: [],
    winners: [],
    rankings: [],
    lastAction: null,
    log: [
      {
        id: 1,
        round: 1,
        type: 'system',
        text: `方块恐龙开局！${n} 位玩家共打 ${totalRounds} 轮，每轮收集或转交恐龙并搭配 DNA 进化能力冲击最高分！`,
        actorId: null,
        at: Date.now(),
      },
    ],
    nextLogId: 2,
  };

  setupRound(game, 0);
  return game;
}

function finalizeMatch(game) {
  game.phase = 'finished';
  game.autoNextAt = null;
  const sorted = game.players
    .map((p) => {
      const dnaBonus = Math.floor(p.dna / 2);
      const lastRoundScore = p.roundScores.length > 0 ? p.roundScores[p.roundScores.length - 1] : 0;
      const total = p.score + dnaBonus;
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        score: total,
        roundsTotal: p.score,
        roundScores: p.roundScores.slice(),
        lastRoundScore,
        dna: p.dna,
        dnaBonus,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.lastRoundScore - a.lastRoundScore;
    });

  const top = sorted[0];
  let rank = 1;
  sorted.forEach((r, idx) => {
    if (idx > 0) {
      const prev = sorted[idx - 1];
      if (r.score !== prev.score || r.lastRoundScore !== prev.lastRoundScore) rank = idx + 1;
    }
    r.rank = rank;
  });

  game.rankings = sorted;
  game.winners = sorted.filter((r) => r.score === top.score && r.lastRoundScore === top.lastRoundScore);
  addLog(
    game,
    'finish',
    `终局结算！${game.winners.map((w) => w.name).join('、')} 成为恐龙园主（总分 ${top.score} 分，含剩余 DNA +${top.dnaBonus}）！`
  );
}

function concludeRound(game) {
  const details = game.players.map((p) => {
    const res = scoreCollection(p, game.players);
    p.score += res.total;
    p.roundScores.push(res.total);
    return {
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      roundScore: res.total,
      cumScore: p.score,
      dna: p.dna,
      items: res.items,
      collection: p.collection.map((c) => ({ ...c })),
    };
  });

  // 下一轮由本轮得分最低者先手（同分按座位序靠前）
  let lowestIdx = 0;
  let lowestScore = details[0].roundScore;
  for (let i = 1; i < details.length; i++) {
    if (details[i].roundScore < lowestScore) {
      lowestScore = details[i].roundScore;
      lowestIdx = i;
    }
  }
  game.nextStarterIndex = lowestIdx;

  const summary = {
    round: game.round,
    totalRounds: game.totalRounds,
    nextStarterName: game.players[lowestIdx].name,
    details,
  };
  game.lastRoundSummary = summary;
  game.roundHistory.push(summary);

  addLog(
    game,
    'score',
    `第 ${game.round} 轮牌堆抽空结算：${details.map((d) => `${d.name}${d.roundScore >= 0 ? '+' : ''}${d.roundScore}分(累${d.cumScore})`).join(' · ')}`
  );

  if (game.round >= game.totalRounds) {
    finalizeMatch(game);
    return;
  }

  game.phase = 'round_end';
}

function continueNextRound(game) {
  if (game.phase !== 'round_end') return { ok: false, error: '当前并非轮末结算阶段' };
  game.round += 1;
  setupRound(game, game.nextStarterIndex);
  return { ok: true };
}

function advanceTurnAfterKeep(game) {
  game.hand = [];
  game.lastPassedById = null;
  game.boughtTileThisTurn = false;
  game.allowDuplicatePass = false;
  game.currentPlayerIndex = getNextPlayerIndex(game);

  // 轮到下家抽牌：若牌堆已空则本轮立即结束！
  if (game.deck.length === 0) {
    concludeRound(game);
    return;
  }
  const drawn = game.deck.pop();
  game.hand = [drawn];
}

function advanceTurnAfterPass(game, actorId) {
  game.lastPassedById = actorId;
  game.boughtTileThisTurn = false;
  game.allowDuplicatePass = false;
  game.currentPlayerIndex = getNextPlayerIndex(game);
}

function applyBuyTile(game, actor, action) {
  if (game.boughtTileThisTurn) {
    return { ok: false, error: '每回合最多购买 1 张 DNA 进化能力' };
  }
  const tileIdx = game.dnaMarket.findIndex((t) => t.id === action.tileId);
  if (tileIdx === -1) return { ok: false, error: '该 DNA 进化能力不可购买' };
  const tile = game.dnaMarket[tileIdx];
  if (actor.dna < tile.cost) {
    return { ok: false, error: `DNA 不足，需要 ${tile.cost} 枚（你当前有 ${actor.dna} 枚）` };
  }

  // 先校验各即时能力所需目标参数，避免扣费后失败
  if (tile.id === 't3_draw') {
    if (game.deck.length === 0) return { ok: false, error: '牌堆已空，无法再补抽' };
  } else if (tile.id === 't5_pass_any') {
    if (actor.collection.length === 0) return { ok: false, error: '你收集区没有牌可贴' };
  } else if (tile.id === 't6_destroy_self') {
    const idx = actor.collection.findIndex((c) => c.id === action.myCardId);
    if (idx === -1) return { ok: false, error: '请选择自己收集区要销毁的 1 张卡' };
  } else if (tile.id === 't7_destroy_opp' || tile.id === 't8_steal') {
    const opp = game.players.find((p) => p.id === action.targetPlayerId && p.id !== actor.id);
    if (!opp) return { ok: false, error: '请选择有效对手' };
    if (!opp.collection.some((c) => c.id === action.targetCardId)) {
      return { ok: false, error: '请选择对手收集区的 1 张卡' };
    }
  } else if (tile.id === 't9_give') {
    const opp = game.players.find((p) => p.id === action.targetPlayerId && p.id !== actor.id);
    if (!opp) return { ok: false, error: '请选择有效对手' };
    if (!actor.collection.some((c) => c.id === action.myCardId)) {
      return { ok: false, error: '请选择自己收集区要塞给对手的 1 张卡' };
    }
  } else if (tile.id === 't10_swap') {
    const opp = game.players.find((p) => p.id === action.targetPlayerId && p.id !== actor.id);
    if (!opp) return { ok: false, error: '请选择有效对手' };
    if (!actor.collection.some((c) => c.id === action.myCardId)) {
      return { ok: false, error: '请选择自己要换出的 1 张卡' };
    }
    if (!opp.collection.some((c) => c.id === action.targetCardId)) {
      return { ok: false, error: '请选择对手要换入的 1 张卡' };
    }
  }

  // 扣费并从市场移出
  actor.dna -= tile.cost;
  game.dnaPool += tile.cost;
  game.dnaMarket.splice(tileIdx, 1);
  game.boughtTileThisTurn = true;

  if (tile.kind === 'end') {
    actor.endRoundTiles.push(tile.id);
    addLog(game, 'dna', `${actor.name} 花费 ${tile.cost} DNA 购入「${tile.name}」（${tile.short}）！`, { actorId: actor.id });
    return { ok: true };
  }

  if (tile.id === 't3_draw') {
    const card = game.deck.pop();
    game.hand.push(card);
    addLog(game, 'dna', `${actor.name} 发动「${tile.name}」(-${tile.cost} DNA)，从牌堆补抽 1 张「${card.name}」加入待决手牌！`, { actorId: actor.id });
    return { ok: true };
  }

  if (tile.id === 't4_free_pass') {
    const nextP = game.players[getNextPlayerIndex(game)];
    addLog(game, 'dna', `${actor.name} 发动「${tile.name}」(-${tile.cost} DNA)，免贴牌直接将 ${game.hand.length} 张手牌传给 ${nextP.name}！`, { actorId: actor.id });
    advanceTurnAfterPass(game, actor.id);
    return { ok: true };
  }

  if (tile.id === 't5_pass_any') {
    game.allowDuplicatePass = true;
    addLog(game, 'dna', `${actor.name} 发动「${tile.name}」(-${tile.cost} DNA)，本回合允许贴入同种类卡牌传牌！`, { actorId: actor.id });
    return { ok: true };
  }

  if (tile.id === 't6_destroy_self') {
    const idx = actor.collection.findIndex((c) => c.id === action.myCardId);
    const [removed] = actor.collection.splice(idx, 1);
    addLog(game, 'dna', `${actor.name} 发动「${tile.name}」(-${tile.cost} DNA)，销毁己方「${removed.name}」！`, { actorId: actor.id });
    return { ok: true };
  }

  if (tile.id === 't7_destroy_opp') {
    const opp = game.players.find((p) => p.id === action.targetPlayerId);
    const idx = opp.collection.findIndex((c) => c.id === action.targetCardId);
    const [removed] = opp.collection.splice(idx, 1);
    addLog(game, 'dna', `${actor.name} 发动「${tile.name}」(-${tile.cost} DNA)，销毁了 ${opp.name} 的「${removed.name}」！`, { actorId: actor.id });
    return { ok: true };
  }

  if (tile.id === 't8_steal') {
    const opp = game.players.find((p) => p.id === action.targetPlayerId);
    const idx = opp.collection.findIndex((c) => c.id === action.targetCardId);
    const [stolen] = opp.collection.splice(idx, 1);
    actor.collection.push(stolen);
    const d = grantDnaForCards(game, actor, [stolen]);
    addLog(game, 'dna', `${actor.name} 发动「${tile.name}」(-${tile.cost} DNA)，偷走了 ${opp.name} 的「${stolen.name}」${d > 0 ? '（+1 DNA）' : ''}！`, { actorId: actor.id });
    return { ok: true };
  }

  if (tile.id === 't9_give') {
    const opp = game.players.find((p) => p.id === action.targetPlayerId);
    const idx = actor.collection.findIndex((c) => c.id === action.myCardId);
    const [given] = actor.collection.splice(idx, 1);
    opp.collection.push(given);
    const d = grantDnaForCards(game, opp, [given]);
    addLog(game, 'dna', `${actor.name} 发动「${tile.name}」(-${tile.cost} DNA)，将己方「${given.name}」强塞给 ${opp.name}${d > 0 ? '（对方+1 DNA）' : ''}！`, { actorId: actor.id });
    return { ok: true };
  }

  if (tile.id === 't10_swap') {
    const opp = game.players.find((p) => p.id === action.targetPlayerId);
    const myIdx = actor.collection.findIndex((c) => c.id === action.myCardId);
    const oppIdx = opp.collection.findIndex((c) => c.id === action.targetCardId);
    const [myCard] = actor.collection.splice(myIdx, 1);
    const [oppCard] = opp.collection.splice(oppIdx, 1);
    actor.collection.push(oppCard);
    opp.collection.push(myCard);
    grantDnaForCards(game, actor, [oppCard]);
    grantDnaForCards(game, opp, [myCard]);
    addLog(game, 'dna', `${actor.name} 发动「${tile.name}」(-${tile.cost} DNA)，用「${myCard.name}」换走了 ${opp.name} 的「${oppCard.name}」！`, { actorId: actor.id });
    return { ok: true };
  }

  return { ok: false, error: '未知 DNA 能力' };
}

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') return { ok: false, error: '游戏已结束' };
  if (!action || typeof action.type !== 'string') return { ok: false, error: '无效指令' };

  if (game.phase === 'round_end') {
    if (action.type === 'next_round') return continueNextRound(game);
    return { ok: false, error: '请等待进入下一轮' };
  }

  const actor = game.players[game.currentPlayerIndex];
  if (!actor || actor.id !== playerId) return { ok: false, error: '尚未轮到你的回合' };

  if (action.type === 'buy_tile') {
    return applyBuyTile(game, actor, action);
  }

  if (action.type === 'keep') {
    const taken = game.hand.slice();
    actor.collection.push(...taken);
    const dnaGain = grantDnaForCards(game, actor, taken);
    const names = taken.map((c) => c.name).join('、');
    addLog(
      game,
      'keep',
      `${actor.name} 收下 ${taken.length} 张牌（${names}）${dnaGain > 0 ? `，获 +${dnaGain} DNA` : ''}。`,
      { actorId: actor.id }
    );
    advanceTurnAfterKeep(game);
    return { ok: true };
  }

  if (action.type === 'pass') {
    const legalIds = getLegalPassCardIds(game, actor);
    if (legalIds.length === 0) {
      return { ok: false, error: '你的收集区没有可贴出的合法卡牌，必须收下当前手牌' };
    }
    const cardIdx = actor.collection.findIndex((c) => c.id === action.cardId);
    if (cardIdx === -1) return { ok: false, error: '未找到你选中的恐龙卡' };
    if (!legalIds.includes(action.cardId)) {
      return { ok: false, error: '贴出的卡牌不能与当前手牌已有种类重复（所有恐龙蛋算同一类）' };
    }
    const [added] = actor.collection.splice(cardIdx, 1);
    game.hand.push(added);
    const nextP = game.players[getNextPlayerIndex(game)];
    addLog(
      game,
      'pass',
      `${actor.name} 拒绝并贴入「${added.name}」，将 ${game.hand.length} 张手牌传给 ${nextP.name}。`,
      { actorId: actor.id }
    );
    advanceTurnAfterPass(game, actor.id);
    return { ok: true };
  }

  return { ok: false, error: '不支持的操作类型' };
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  const active = game.players[game.currentPlayerIndex];
  const nextP = game.players[getNextPlayerIndex(game)];
  const viewer = game.players.find((p) => p.id === viewerId);
  const isViewerTurn = game.phase === 'decision' && active && active.id === viewerId;

  return {
    gameType: 'cubosaurs',
    round: game.round,
    totalRounds: game.totalRounds,
    direction: game.direction,
    phase: game.phase,
    autoNextAt: game.autoNextAt || null,
    currentPlayerId: game.phase === 'decision' && active ? active.id : null,
    nextPlayerId: nextP ? nextP.id : null,
    nextPlayerName: nextP ? nextP.name : '',
    deckCount: game.deck.length,
    hand: game.hand.map((c) => ({ ...c })),
    lastPassedById: game.lastPassedById,
    boughtTileThisTurn: game.boughtTileThisTurn,
    allowDuplicatePass: game.allowDuplicatePass,
    dnaPool: game.dnaPool,
    dnaMarket: game.dnaMarket.map((t) => ({ ...t })),
    legalPassCardIds: isViewerTurn && viewer ? getLegalPassCardIds(game, viewer) : [],
    speciesMeta: SPECIES_META,
    dnaTilesCatalog: DNA_TILE_BY_ID,
    lastRoundSummary: game.lastRoundSummary,
    roundHistory: (game.roundHistory || []).slice(),
    players: game.players.map((p) => {
      const live = scoreCollection(p, game.players);
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        score: p.score,
        roundScores: p.roundScores.slice(),
        dna: p.dna,
        endRoundTiles: p.endRoundTiles.slice(),
        liveRoundScore: live.total,
        liveBreakdown: live.items,
        collection: p.collection.map((c) => ({ ...c })),
      };
    }),
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-60),
  };
}

module.exports = {
  SPECIES_META,
  EGG_DEFS,
  DNA_TILES,
  buildFullDeck,
  scoreCollection,
  getLegalPassCardIds,
  createInitialGame,
  applyAction,
  continueNextRound,
  sanitizeStateForPlayer,
};
