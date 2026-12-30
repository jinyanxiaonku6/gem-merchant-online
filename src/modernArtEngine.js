'use strict';

// 官方 70 张画作顺序（从左到右：并列时靠左优先，因此靠左画作张数更少以平衡）
const ARTISTS = [
  { id: 'lite',    name: '炽金 Lite',    count: 12, color: '#f59e0b', dist: { open: 3, once: 3, sealed: 2, fixed: 2, double: 2 } },
  { id: 'yoko',    name: '青鸟 Yoko',    count: 13, color: '#3b82f6', dist: { open: 3, once: 3, sealed: 3, fixed: 2, double: 2 } },
  { id: 'cristin', name: '绯影 Cristin', count: 14, color: '#ef4444', dist: { open: 3, once: 3, sealed: 3, fixed: 3, double: 2 } },
  { id: 'gitter',  name: '翠格 Gitter',  count: 15, color: '#10b981', dist: { open: 4, once: 3, sealed: 3, fixed: 3, double: 2 } },
  { id: 'krypto',  name: '幽蓝 Krypto',  count: 16, color: '#a855f7', dist: { open: 4, once: 3, sealed: 3, fixed: 3, double: 3 } },
];

const AUCTION_TYPES = {
  open:   { id: 'open',   name: '公开竞价', short: '自由轮流加价，价高者得' },
  once:   { id: 'once',   name: '轮流一次', short: '每人1次机会，卖家最后拍板' },
  sealed: { id: 'sealed', name: '暗标竞拍', short: '全员秘密出价，同时亮价最高得' },
  fixed:  { id: 'fixed',  name: '一口价',   short: '卖家定价，顺时针先点头者买走' },
  double: { id: 'double', name: '双重拍卖', short: '搭售同画家画作打包拍，无人搭售则免费白拿' },
};

const TYPE_ORDER = ['open', 'once', 'sealed', 'fixed', 'double'];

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
  let seq = 1;
  for (const artist of ARTISTS) {
    let idx = 1;
    for (const aType of TYPE_ORDER) {
      const n = artist.dist[aType] || 0;
      for (let k = 0; k < n; k++) {
        deck.push({
          id: `ma_${seq++}`,
          artistId: artist.id,
          artistName: artist.name,
          auctionType: aType,
          title: `${artist.name.split(' ')[0]}之作 #${idx++}`,
        });
      }
    }
  }
  return shuffle(deck);
}

function emptyArtistMap() {
  return { lite: 0, yoko: 0, cristin: 0, gitter: 0, krypto: 0 };
}

function artistOrderIndex(artistId) {
  const i = ARTISTS.findIndex((a) => a.id === artistId);
  return i === -1 ? 99 : i;
}

function sortHand(hand) {
  hand.sort((a, b) => {
    const d = artistOrderIndex(a.artistId) - artistOrderIndex(b.artistId);
    if (d !== 0) return d;
    return TYPE_ORDER.indexOf(a.auctionType) - TYPE_ORDER.indexOf(b.auctionType);
  });
}

function addLog(game, type, text) {
  const entry = { id: game.nextLogId++, round: game.season, type, text, at: Date.now() };
  game.log.push(entry);
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
  game.lastAction = entry;
}

// 官方 3人 10/6/6/0，4人 9/4/4/0，5人 8/3/3/0；2人适配 12/6/6/0
function dealCounts(n, season) {
  if (n === 2) return [12, 6, 6, 0][season - 1] || 0;
  if (n === 3) return [10, 6, 6, 0][season - 1] || 0;
  if (n === 4) return [9, 4, 4, 0][season - 1] || 0;
  return [8, 3, 3, 0][season - 1] || 0;
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 5) {
    throw new Error('游戏人数必须为 2 至 5 人');
  }
  const deck = buildDeck();
  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    cash: 100, // 单位 $k，开局 $100k（官方屏风保密，终局公开）
    hand: [],
    gallery: [], // 本季拍下的画作
  }));

  const count = dealCounts(players.length, 1);
  for (const p of players) {
    for (let i = 0; i < count; i++) {
      const c = deck.pop();
      if (c) p.hand.push(c);
    }
    sortHand(p.hand);
  }

  return {
    gameType: 'modern-art',
    startedAt: Date.now(),
    season: 1,
    totalSeasons: 4,
    phase: 'play_card', // 'play_card' | 'double_pick' | 'set_fixed' | 'bid_open' | 'bid_once' | 'bid_sealed' | 'bid_fixed' | 'finished'
    currentPlayerIndex: 0,
    sellerIndex: 0,
    deck,
    seasonCounts: emptyArtistMap(),
    artistValues: emptyArtistMap(),
    seasonHistory: [],
    lastSeasonSummary: null,
    autoNextAt: null,
    lastSale: null, // 最近一笔公开成交记录（含暗标亮价明细/免费收入）
    lot: null,
    players,
    winners: [],
    rankings: [],
    lastAction: { id: 1, round: 1, type: 'system', text: '现代艺术开局！每人 $100k（屏风保密），共 4 季拍卖炒画。', at: Date.now() },
    log: [
      { id: 1, round: 1, type: 'system', text: `现代艺术开局！${players.length} 位画廊主，每人 $100k（屏风保密），由 ${players[0].name} 先手出画。`, at: Date.now() },
    ],
    nextLogId: 2,
  };
}

function getNextIdx(game, idx) {
  return (idx + 1) % game.players.length;
}

function settleAuctionPayment(game, winnerId, amount, sealedBreakdown = null, noteOverride = null) {
  const winner = game.players.find((p) => p.id === winnerId);
  const seller = game.players.find((p) => p.id === game.lot.auctioneerId);
  const cards = game.lot.cards;
  winner.cash -= amount;
  // 自己拍到自己的画必须付给银行；别人拍到付给卖家
  if (winner.id !== seller.id) {
    seller.cash += amount;
  }
  winner.gallery.push(...cards);
  const selfBuy = winner.id === seller.id;
  const freeKeep = amount === 0 && selfBuy;
  game.lastSale = {
    season: game.season,
    winnerId: winner.id,
    winnerName: winner.name,
    sellerId: seller.id,
    sellerName: seller.name,
    selfBuy,
    freeKeep,
    amount,
    auctionType: game.lot.type,
    cards: cards.map((c) => ({ title: c.title, artistId: c.artistId, artistName: c.artistName })),
    sealedBreakdown,
  };
  if (noteOverride) {
    addLog(game, 'win_prop', noteOverride);
  } else if (freeKeep) {
    addLog(game, 'win_prop', `${winner.name} 免费（$0k）收下 ${cards.map((c) => c.title).join(' + ')}！`);
  } else {
    const payNote = selfBuy ? `付给银行 $${amount}k` : `付给 ${seller.name} $${amount}k`;
    addLog(game, 'win_prop', `${winner.name} 以 $${amount}k 拍得 ${cards.map((c) => c.title).join(' + ')}（${payNote}）！`);
  }
}

function endSeasonAndProceed(game, triggerText = '') {
  // 按本季摆出张数排名（并列时按 ARTISTS 从左到右顺序优先）
  const ranked = ARTISTS.map((a, idx) => ({
    id: a.id,
    name: a.name,
    color: a.color,
    count: game.seasonCounts[a.id],
    order: idx,
  })).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.order - b.order;
  });

  const bonuses = [30, 20, 10, 0, 0];
  const thisSeasonPrice = {};
  const artistResults = ranked.map((row, rankIdx) => {
    const prevVal = game.artistValues[row.id];
    const add = row.count > 0 ? bonuses[rankIdx] : 0;
    if (add > 0) {
      game.artistValues[row.id] += add;
      thisSeasonPrice[row.id] = game.artistValues[row.id];
    } else {
      thisSeasonPrice[row.id] = 0; // 未进前三本季废纸
    }
    return {
      id: row.id,
      name: row.name,
      color: row.color,
      count: row.count,
      rank: rankIdx + 1,
      add,
      prevVal,
      newVal: game.artistValues[row.id],
      payoutPerCard: thisSeasonPrice[row.id],
    };
  });

  const payoutNotes = [];
  const playerPayouts = [];
  for (const p of game.players) {
    let earned = 0;
    const byArtist = {};
    for (const c of p.gallery) {
      byArtist[c.artistId] = (byArtist[c.artistId] || 0) + 1;
    }
    const breakdown = ARTISTS
      .filter((a) => byArtist[a.id] > 0)
      .map((a) => {
        const qty = byArtist[a.id];
        const unit = thisSeasonPrice[a.id] || 0;
        const sub = qty * unit;
        earned += sub;
        return { artistId: a.id, artistName: a.name, color: a.color, qty, unitPrice: unit, subtotal: sub };
      });
    p.cash += earned;
    p.gallery = [];
    payoutNotes.push(`${p.name}+$${earned}k`);
    playerPayouts.push({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      earned,
      breakdown,
    });
  }

  const seasonSummary = {
    season: game.season,
    triggerText: triggerText || `第 ${game.season} 季拍卖结束`,
    top3: artistResults.filter((x) => x.add > 0).map((x) => ({ name: x.name, count: x.count, add: x.add, total: x.newVal })),
    artistResults,
    playerPayouts,
  };
  game.seasonHistory.push(seasonSummary);
  game.lastSeasonSummary = seasonSummary;

  addLog(game, 'score', `第 ${game.season} 季结算！${seasonSummary.top3.map((x) => `${x.name}+${x.add}`).join(' / ')} ｜ 变现：${payoutNotes.join(' · ')}`);

  game.seasonCounts = emptyArtistMap();
  game.lot = null;

  if (game.season >= game.totalSeasons) {
    finalizeGame(game);
    return;
  }

  // 先停留展示本季战绩与画作变现明细，等待倒计时或玩家点击「立即进入下一季」
  game.phase = 'season_end';
}

function continueNextSeason(game) {
  if (game.phase !== 'season_end') return { ok: false, error: '当前并非季末结算阶段' };
  game.autoNextAt = null;
  game.season += 1;
  const dealN = dealCounts(game.players.length, game.season);
  if (dealN > 0) {
    for (const p of game.players) {
      for (let i = 0; i < dealN; i++) {
        const c = game.deck.pop();
        if (c) p.hand.push(c);
      }
      sortHand(p.hand);
    }
  }
  // 官方规则：下一季由打出第 5 张牌的玩家的下家先手
  game.sellerIndex = getNextIdx(game, game.sellerIndex);
  game.currentPlayerIndex = game.sellerIndex;
  game.phase = 'play_card';
  addLog(game, 'round', `第 ${game.season}/${game.totalSeasons} 季开始！${dealN > 0 ? `每人补发 ${dealN} 张画作，` : '第 4 季不补发新牌，'}由 ${game.players[game.currentPlayerIndex].name} 先手出画。`);
  ensurePlayableTurn(game);
  return { ok: true };
}

function finalizeGame(game) {
  game.phase = 'finished';
  game.autoNextAt = null;
  const sorted = game.players
    .map((p) => ({ id: p.id, name: p.name, isAI: p.isAI, cash: p.cash }))
    .sort((a, b) => b.cash - a.cash);
  const top = sorted[0];
  let rank = 1;
  sorted.forEach((r, idx) => {
    if (idx > 0 && r.cash !== sorted[idx - 1].cash) rank = idx + 1;
    r.rank = rank;
  });
  game.rankings = sorted;
  game.winners = sorted.filter((r) => r.cash === top.cash);
  addLog(game, 'finish', `4 季拍卖结束！${game.winners.map((w) => w.name).join('、')} 夺冠（总资产 $${top.cash}k）！`);
}

function ensurePlayableTurn(game) {
  if (game.players.every((p) => p.hand.length === 0)) {
    endSeasonAndProceed(game, '全员手牌已出完，提前结季');
    return false;
  }
  for (let s = 0; s < game.players.length; s++) {
    if (game.players[game.currentPlayerIndex].hand.length > 0) {
      game.sellerIndex = game.currentPlayerIndex;
      return true;
    }
    game.currentPlayerIndex = getNextIdx(game, game.currentPlayerIndex);
  }
  endSeasonAndProceed(game, '全员手牌已出完，提前结季');
  return false;
}

function finishLotAndNextTurn(game) {
  game.lot = null;
  game.sellerIndex = getNextIdx(game, game.sellerIndex);
  game.currentPlayerIndex = game.sellerIndex;
  game.phase = 'play_card';
  ensurePlayableTurn(game);
}

function advanceDoubleOffer(game) {
  const lot = game.lot;
  const artistId = lot.artistId;
  while (lot.doubleQueue.length > 0) {
    const nextId = lot.doubleQueue[0];
    const pIdx = game.players.findIndex((p) => p.id === nextId);
    const cand = game.players[pIdx];
    const hasMatch = cand.hand.some((c) => c.artistId === artistId && c.auctionType !== 'double');
    if (hasMatch) {
      game.phase = 'double_pick';
      game.currentPlayerIndex = pIdx;
      return;
    }
    // 手牌中无同画家非双重画作，自动顺延给下一位
    lot.doubleQueue.shift();
  }
  // 官方规则：绕桌一周无人搭售，则原出牌者免费（$0k）收下这张双重画作！
  const origSeller = game.players.find((p) => p.id === lot.sellerId);
  lot.auctioneerId = origSeller.id;
  lot.type = 'double';
  settleAuctionPayment(
    game,
    origSeller.id,
    0,
    null,
    `无人搭售同画家画作，${origSeller.name} 免费（$0k）直接收下 ${lot.cards[0].title}！`
  );
  finishLotAndNextTurn(game);
}

function beginAuctionForLot(game) {
  const lot = game.lot;
  const sellerIdx = game.players.findIndex((p) => p.id === lot.auctioneerId);
  // 同步 sellerIndex 为实际拍卖者（含抢当卖家）
  game.sellerIndex = sellerIdx;
  lot.highestBid = 0;
  lot.highestBidderId = null;
  lot.passedIds = [];
  lot.sealedBids = {};
  lot.playerBids = {};
  for (const p of game.players) {
    lot.playerBids[p.id] = { status: 'waiting', amount: null };
  }

  if (lot.type === 'fixed') {
    game.phase = 'set_fixed';
    game.currentPlayerIndex = sellerIdx;
    return;
  }
  if (lot.type === 'sealed') {
    game.phase = 'bid_sealed';
    game.currentPlayerIndex = sellerIdx;
    return;
  }
  if (lot.type === 'once') {
    game.phase = 'bid_once';
    lot.onceQueue = [];
    for (let i = 1; i <= game.players.length; i++) {
      lot.onceQueue.push(game.players[(sellerIdx + i) % game.players.length].id);
    }
    game.currentPlayerIndex = game.players.findIndex((p) => p.id === lot.onceQueue[0]);
    return;
  }
  // open
  game.phase = 'bid_open';
  game.currentPlayerIndex = getNextIdx(game, sellerIdx);
}

function applyAction(game, playerId, action) {
  if (!game || game.phase === 'finished') return { ok: false, error: '游戏已结束' };
  if (!action || typeof action.type !== 'string') return { ok: false, error: '无效指令' };

  if (game.phase === 'season_end') {
    if (action.type === 'next_season') return continueNextSeason(game);
    return { ok: false, error: '正在展示本季结算，请点击进入下一季或等待倒计时' };
  }

  // 暗标所有人可同步出价
  if (game.phase === 'bid_sealed') {
    if (action.type !== 'sealed_bid') return { ok: false, error: '请输入你的暗标价格' };
    const p = game.players.find((x) => x.id === playerId);
    if (!p) return { ok: false, error: '玩家不在局中' };
    if (game.lot.sealedBids[playerId] !== undefined) return { ok: false, error: '你已提交暗标，等待其他人…' };
    const amt = Number(action.amount);
    if (!Number.isInteger(amt) || amt < 0 || amt > p.cash) {
      return { ok: false, error: `出价需在 $0k–$${p.cash}k 之间` };
    }
    game.lot.sealedBids[playerId] = amt;
    addLog(game, 'place', `${p.name} 已提交暗标。`);

    if (Object.keys(game.lot.sealedBids).length === game.players.length) {
      const sellerIdx = game.players.findIndex((x) => x.id === game.lot.auctioneerId);
      let bestAmt = -1;
      let winnerId = game.lot.auctioneerId;
      // 官方规则：暗标平手时，卖家最优先，其次离卖家顺时针更近者胜
      for (let step = 0; step < game.players.length; step++) {
        const idx = (sellerIdx + step) % game.players.length;
        const cand = game.players[idx];
        const bid = game.lot.sealedBids[cand.id];
        if (bid > bestAmt) {
          bestAmt = bid;
          winnerId = cand.id;
        }
      }
      const sealedBreakdown = game.players.map((x) => ({
        id: x.id,
        name: x.name,
        amount: game.lot.sealedBids[x.id],
      }));
      const revealText = sealedBreakdown.map((x) => `${x.name}:$${x.amount}k`).join(' / ');
      addLog(game, 'reveal', `暗标亮价：${revealText}`);
      settleAuctionPayment(game, winnerId, bestAmt, sealedBreakdown);
      finishLotAndNextTurn(game);
    }
    return { ok: true };
  }

  const active = game.players[game.currentPlayerIndex];
  if (active.id !== playerId) return { ok: false, error: '尚未轮到你的回合' };

  if (game.phase === 'play_card') {
    if (action.type !== 'play_card') return { ok: false, error: '请选择 1 张画作发起拍卖' };
    const idx = active.hand.findIndex((c) => c.id === action.cardId);
    if (idx === -1) return { ok: false, error: '手牌中没有该画作' };
    game.sellerIndex = game.currentPlayerIndex;
    const [card] = active.hand.splice(idx, 1);
    game.seasonCounts[card.artistId] += 1;
    addLog(game, 'draft', `${active.name} 摆出 ${card.title}（${AUCTION_TYPES[card.auctionType].name}）。`);

    // 本季第 5 张某画家画作 → 该张不拍卖，本季立刻结算！
    if (game.seasonCounts[card.artistId] >= 5) {
      addLog(game, 'final', `${card.artistName} 在第 ${game.season} 季出现第 5 张画作，不予拍卖，本季立刻结算！`);
      endSeasonAndProceed(game, `${active.name} 摆出「${card.artistName}」第 5 张画作（不拍卖），触发结季`);
      return { ok: true };
    }

    if (card.auctionType === 'double') {
      const doubleQueue = [];
      for (let step = 0; step < game.players.length; step++) {
        doubleQueue.push(game.players[(game.sellerIndex + step) % game.players.length].id);
      }
      game.lot = {
        cards: [card],
        artistId: card.artistId,
        type: 'double',
        sellerId: active.id,
        auctioneerId: active.id,
        doubleQueue,
        highestBid: 0,
        highestBidderId: null,
        passedIds: [],
        sealedBids: {},
        playerBids: {},
      };
      advanceDoubleOffer(game);
      return { ok: true };
    }

    game.lot = {
      cards: [card],
      artistId: card.artistId,
      type: card.auctionType,
      sellerId: active.id,
      auctioneerId: active.id,
      highestBid: 0,
      highestBidderId: null,
      passedIds: [],
      sealedBids: {},
    };
    beginAuctionForLot(game);
    return { ok: true };
  }

  if (game.phase === 'double_pick') {
    if (action.type === 'skip_double') {
      const isOrig = active.id === game.lot.sellerId;
      addLog(game, 'pass', `${active.name} ${isOrig ? '不自己搭售，顺时针征询其他画廊主…' : '放弃抢当卖家。'}`);
      game.lot.doubleQueue.shift();
      advanceDoubleOffer(game);
      return { ok: true };
    }
    if (action.type === 'pair_double') {
      const idx = active.hand.findIndex((c) => c.id === action.cardId && c.artistId === game.lot.artistId && c.auctionType !== 'double');
      if (idx === -1) return { ok: false, error: '只能搭售同画家的非双重拍卖画作' };
      const [second] = active.hand.splice(idx, 1);
      const stoleAuctioneer = active.id !== game.lot.sellerId;
      game.lot.cards.push(second);
      game.lot.type = second.auctionType;
      game.lot.auctioneerId = active.id;
      game.sellerIndex = game.currentPlayerIndex;
      game.seasonCounts[second.artistId] += 1;
      addLog(
        game,
        'draft',
        stoleAuctioneer
          ? `${active.name} 接盘搭售 ${second.title}，抢任本轮卖家并按「${AUCTION_TYPES[second.auctionType].name}」打包拍！`
          : `${active.name} 搭售 ${second.title}，按「${AUCTION_TYPES[second.auctionType].name}」打包拍卖！`
      );
      if (game.seasonCounts[second.artistId] >= 5) {
        addLog(game, 'final', `${second.artistName} 在第 ${game.season} 季满 5 张，双画均不拍卖，本季立刻结算！`);
        endSeasonAndProceed(game, `${active.name} 双重搭售凑满「${second.artistName}」第 5 张（双画均不拍卖），触发结季`);
        return { ok: true };
      }
      beginAuctionForLot(game);
      return { ok: true };
    }
    return { ok: false, error: '请选择搭售第 2 张同画家画作或放弃' };
  }

  if (game.phase === 'set_fixed') {
    if (action.type !== 'set_fixed') return { ok: false, error: '请设定一口价金额' };
    const price = Number(action.price);
    if (!Number.isInteger(price) || price < 0 || price > active.cash) {
      return { ok: false, error: `一口价需在 $0k–$${active.cash}k 之间（无人买需你自付）` };
    }
    game.lot.fixedPrice = price;
    game.lot.fixedTurnsLeft = game.players.length - 1;
    addLog(game, 'bid', `${active.name} 定下一口价：$${price}k！`);
    game.phase = 'bid_fixed';
    game.currentPlayerIndex = getNextIdx(game, game.currentPlayerIndex);
    return { ok: true };
  }

  if (game.phase === 'bid_fixed') {
    if (action.type === 'buy_fixed') {
      if (active.cash < game.lot.fixedPrice) return { ok: false, error: '现金不足以买下' };
      game.lot.playerBids[active.id] = { status: 'buy', amount: game.lot.fixedPrice };
      settleAuctionPayment(game, active.id, game.lot.fixedPrice);
      finishLotAndNextTurn(game);
      return { ok: true };
    }
    if (action.type === 'pass') {
      game.lot.playerBids[active.id] = { status: 'pass', amount: null };
      addLog(game, 'pass', `${active.name} 放弃一口价。`);
      game.lot.fixedTurnsLeft -= 1;
      if (game.lot.fixedTurnsLeft <= 0) {
        addLog(game, 'system', `无人购买，卖家 ${game.players.find((p) => p.id === game.lot.auctioneerId).name} 按一口价自购！`);
        settleAuctionPayment(game, game.lot.auctioneerId, game.lot.fixedPrice);
        finishLotAndNextTurn(game);
      } else {
        game.currentPlayerIndex = getNextIdx(game, game.currentPlayerIndex);
      }
      return { ok: true };
    }
    return { ok: false, error: '一口价只能选买下或放弃' };
  }

  if (game.phase === 'bid_once') {
    if (action.type === 'bid') {
      const amt = Number(action.amount);
      if (!Number.isInteger(amt) || amt <= game.lot.highestBid || amt > active.cash) {
        return { ok: false, error: `出价需在 $${game.lot.highestBid + 1}k–$${active.cash}k 之间` };
      }
      game.lot.highestBid = amt;
      game.lot.highestBidderId = active.id;
      game.lot.playerBids[active.id] = { status: 'bid', amount: amt };
      addLog(game, 'bid', `${active.name} 出价 $${amt}k。`);
    } else if (action.type === 'pass') {
      game.lot.playerBids[active.id] = { status: 'pass', amount: null };
      addLog(game, 'pass', `${active.name} 放弃出价。`);
    } else {
      return { ok: false, error: '请选择出价或放弃' };
    }
    game.lot.onceQueue.shift();
    // 若其余玩家全部放弃（仅剩卖家自己且最高价仍为 $0k），卖家直接免费收下！
    if (
      game.lot.onceQueue.length === 0 ||
      (game.lot.onceQueue.length === 1 && game.lot.onceQueue[0] === game.lot.auctioneerId && !game.lot.highestBidderId)
    ) {
      const winnerId = game.lot.highestBidderId || game.lot.auctioneerId;
      settleAuctionPayment(game, winnerId, game.lot.highestBid);
      finishLotAndNextTurn(game);
    } else {
      game.currentPlayerIndex = game.players.findIndex((p) => p.id === game.lot.onceQueue[0]);
    }
    return { ok: true };
  }

  if (game.phase === 'bid_open') {
    if (action.type === 'bid') {
      const amt = Number(action.amount);
      if (!Number.isInteger(amt) || amt <= game.lot.highestBid || amt > active.cash) {
        return { ok: false, error: `出价需高于 $${game.lot.highestBid}k 且不超过现金 $${active.cash}k` };
      }
      game.lot.highestBid = amt;
      game.lot.highestBidderId = active.id;
      game.lot.passedIds = [];
      for (const pid of Object.keys(game.lot.playerBids)) {
        if (pid !== active.id && game.lot.playerBids[pid].status === 'pass') {
          game.lot.playerBids[pid] = { status: 'waiting', amount: game.lot.playerBids[pid].amount };
        }
      }
      game.lot.playerBids[active.id] = { status: 'bid', amount: amt };
      addLog(game, 'bid', `${active.name} 加价至 $${amt}k！`);
    } else if (action.type === 'pass') {
      if (!game.lot.passedIds.includes(active.id)) game.lot.passedIds.push(active.id);
      game.lot.playerBids[active.id] = { status: 'pass', amount: game.lot.playerBids[active.id] ? game.lot.playerBids[active.id].amount : null };
      addLog(game, 'pass', `${active.name} 暂不跟价。`);
    } else {
      return { ok: false, error: '请选择加价或放弃' };
    }

    const activeCount = game.players.length;
    // 若已有最高出价者：其余 N-1 人放弃即成交；若尚无人出价：除卖家外其余 N-1 人全部放弃则卖家直接免费收下！
    const allOthersPassedNoBid =
      !game.lot.highestBidderId &&
      game.players.every((p) => p.id === game.lot.auctioneerId || game.lot.passedIds.includes(p.id));
    if (allOthersPassedNoBid || (game.lot.highestBidderId && game.lot.passedIds.length >= activeCount - 1)) {
      const winnerId = game.lot.highestBidderId || game.lot.auctioneerId;
      settleAuctionPayment(game, winnerId, game.lot.highestBid);
      finishLotAndNextTurn(game);
      return { ok: true };
    }
    for (let s = 1; s <= activeCount; s++) {
      const idx = (game.currentPlayerIndex + s) % activeCount;
      const cand = game.players[idx];
      if (cand.id !== game.lot.highestBidderId && !game.lot.passedIds.includes(cand.id)) {
        game.currentPlayerIndex = idx;
        break;
      }
    }
    return { ok: true };
  }

  return { ok: false, error: '未知阶段' };
}

function sanitizeStateForPlayer(game, viewerId) {
  if (!game) return null;
  const active = game.players[game.currentPlayerIndex];
  return {
    gameType: 'modern-art',
    season: game.season,
    totalSeasons: game.totalSeasons,
    phase: game.phase,
    autoNextAt: game.autoNextAt || null,
    currentPlayerId: game.phase !== 'bid_sealed' && game.phase !== 'season_end' && game.phase !== 'finished' && active ? active.id : null,
    artists: ARTISTS.map(({ id, name, count, color }) => ({ id, name, count, color })),
    auctionTypes: AUCTION_TYPES,
    seasonCounts: { ...game.seasonCounts },
    artistValues: { ...game.artistValues },
    seasonHistory: game.seasonHistory,
    lastSeasonSummary: game.lastSeasonSummary,
    lastSale: game.lastSale,
    sellerId: game.players[game.sellerIndex] ? game.players[game.sellerIndex].id : null,
    lot: game.lot
      ? {
          cards: game.lot.cards.map((c) => ({ ...c })),
          artistId: game.lot.artistId,
          type: game.lot.type,
          sellerId: game.lot.sellerId,
          auctioneerId: game.lot.auctioneerId,
          highestBid: game.lot.highestBid,
          highestBidderId: game.lot.highestBidderId,
          fixedPrice: game.lot.fixedPrice,
          playerBids: { ...(game.lot.playerBids || {}) },
          sealedSubmittedIds: Object.keys(game.lot.sealedBids || {}),
        }
      : null,
    players: game.players.map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        isAI: p.isAI,
        seat: p.seat,
        // 官方屏风规则：对局中资金仅自己可见，终局全员亮明
        cash: isSelf || game.phase === 'finished' ? p.cash : null,
        handCount: p.hand.length,
        hand: isSelf ? p.hand.map((c) => ({ ...c })) : [],
        gallery: p.gallery.map((c) => ({ ...c })),
      };
    }),
    winners: game.winners,
    rankings: game.rankings,
    lastAction: game.lastAction,
    log: game.log.slice(-40),
  };
}

module.exports = {
  ARTISTS,
  AUCTION_TYPES,
  createInitialGame,
  applyAction,
  continueNextSeason,
  sanitizeStateForPlayer,
};
