'use strict';

const ARTISTS = [
  { id: 'yoko',    name: '青鸟 Yoko',    count: 12, color: '#3b82f6' },
  { id: 'krypto',  name: '幽蓝 Krypto',  count: 13, color: '#a855f7' },
  { id: 'cristin', name: '绯影 Cristin', count: 14, color: '#ef4444' },
  { id: 'gitter',  name: '翠格 Gitter',  count: 15, color: '#10b981' },
  { id: 'lite',    name: '炽金 Lite',    count: 16, color: '#f59e0b' },
];

const AUCTION_TYPES = {
  open:   { id: 'open',   name: '公开竞价', short: '自由轮流加价，价高者得' },
  once:   { id: 'once',   name: '轮流一次', short: '每人1次机会，卖家最后拍板' },
  sealed: { id: 'sealed', name: '暗标竞拍', short: '全员秘密出价，同时亮价最高得' },
  fixed:  { id: 'fixed',  name: '一口价',   short: '卖家定价，顺时针先点头者买走' },
  double: { id: 'double', name: '双重拍卖', short: '搭售1张同画家画作，打包一起拍' },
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
    for (let i = 0; i < artist.count; i++) {
      // 每位画家均匀覆盖 5 种拍卖方式
      const aType = TYPE_ORDER[i % TYPE_ORDER.length];
      deck.push({
        id: `ma_${seq++}`,
        artistId: artist.id,
        artistName: artist.name,
        auctionType: aType,
        title: `${artist.name.split(' ')[0]}之作 #${i + 1}`,
      });
    }
  }
  return shuffle(deck);
}

function addLog(game, type, text) {
  const entry = { id: game.nextLogId++, round: game.season, type, text, at: Date.now() };
  game.log.push(entry);
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
  game.lastAction = entry;
}

function dealCounts(n, season) {
  if (n === 2) return [12, 6, 6, 0][season - 1] || 0;
  if (n === 3) return [10, 6, 6, 0][season - 1] || 0;
  return [9, 4, 4, 0][season - 1] || 0;
}

function createInitialGame(playersInput) {
  if (!Array.isArray(playersInput) || playersInput.length < 2 || playersInput.length > 4) {
    throw new Error('游戏人数必须为 2 至 4 人');
  }
  const deck = buildDeck();
  const players = shuffle(playersInput.map((p) => ({ ...p }))).map((p, seat) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    seat,
    cash: 100, // 单位 $k，开局 $100k
    hand: [],
    gallery: [], // 本季拍下的画作
  }));

  const count = dealCounts(players.length, 1);
  for (const p of players) {
    for (let i = 0; i < count; i++) {
      const c = deck.pop();
      if (c) p.hand.push(c);
    }
    p.hand.sort((a, b) => a.artistId.localeCompare(b.artistId));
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
    seasonCounts: { yoko: 0, krypto: 0, cristin: 0, gitter: 0, lite: 0 },
    artistValues: { yoko: 0, krypto: 0, cristin: 0, gitter: 0, lite: 0 },
    seasonHistory: [],
    lastSale: null, // 最近一笔公开成交记录（含暗标亮价明细）
    lot: null, // { cards: [...], artistId, type, sellerId, auctioneerId, highestBid, highestBidderId, passedIds, turnsLeft, sealedBids, fixedPrice }
    players,
    winners: [],
    rankings: [],
    lastAction: { id: 1, round: 1, type: 'system', text: '现代艺术开局！每人 $100k，共 4 季拍卖炒画。', at: Date.now() },
    log: [
      { id: 1, round: 1, type: 'system', text: `现代艺术开局！${players.length} 位画廊主，每人 $100k，由 ${players[0].name} 先手出画。`, at: Date.now() },
    ],
    nextLogId: 2,
  };
}

function getNextIdx(game, idx) {
  return (idx + 1) % game.players.length;
}

function settleAuctionPayment(game, winnerId, amount, sealedBreakdown = null) {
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
  game.lastSale = {
    season: game.season,
    winnerId: winner.id,
    winnerName: winner.name,
    sellerId: seller.id,
    sellerName: seller.name,
    selfBuy,
    amount,
    auctionType: game.lot.type,
    cards: cards.map((c) => ({ title: c.title, artistId: c.artistId, artistName: c.artistName })),
    sealedBreakdown,
  };
  const payNote = selfBuy ? `付给银行 $${amount}k` : `付给 ${seller.name} $${amount}k`;
  addLog(game, 'win_prop', `${winner.name} 以 $${amount}k 拍得 ${cards.map((c) => c.title).join(' + ')}（${payNote}）！`);
}

function endSeasonAndProceed(game) {
  // 按本季卖出张数排名（并列时按 ARTISTS 数组顺序左侧优先）
  const ranked = ARTISTS.map((a, idx) => ({
    id: a.id,
    name: a.name,
    count: game.seasonCounts[a.id],
    order: idx,
  })).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.order - b.order;
  });

  const bonuses = [30, 20, 10, 0, 0];
  const thisSeasonPrice = {};
  ranked.forEach((row, rankIdx) => {
    const add = row.count > 0 ? bonuses[rankIdx] : 0;
    if (add > 0) {
      game.artistValues[row.id] += add;
      thisSeasonPrice[row.id] = game.artistValues[row.id];
    } else {
      thisSeasonPrice[row.id] = 0; // 未进前三本季废纸
    }
  });

  const payoutNotes = [];
  for (const p of game.players) {
    let earned = 0;
    for (const c of p.gallery) {
      earned += thisSeasonPrice[c.artistId] || 0;
    }
    p.cash += earned;
    p.gallery = [];
    payoutNotes.push(`${p.name}+$${earned}k`);
  }

  game.seasonHistory.push({
    season: game.season,
    top3: ranked.slice(0, 3).filter((x) => x.count > 0).map((x, i) => ({ name: x.name, count: x.count, add: bonuses[i], total: game.artistValues[x.id] })),
  });
  addLog(game, 'score', `第 ${game.season} 季结算！${ranked.slice(0, 3).map((x, i) => `${x.name}+${bonuses[i]}`).join(' / ')} ｜ 变现：${payoutNotes.join(' · ')}`);

  game.seasonCounts = { yoko: 0, krypto: 0, cristin: 0, gitter: 0, lite: 0 };
  game.lot = null;

  if (game.season >= game.totalSeasons) {
    finalizeGame(game);
    return;
  }

  game.season += 1;
  const dealN = dealCounts(game.players.length, game.season);
  if (dealN > 0) {
    for (const p of game.players) {
      for (let i = 0; i < dealN; i++) {
        const c = game.deck.pop();
        if (c) p.hand.push(c);
      }
      p.hand.sort((a, b) => a.artistId.localeCompare(b.artistId));
    }
  }
  game.sellerIndex = getNextIdx(game, game.sellerIndex);
  game.currentPlayerIndex = game.sellerIndex;
  game.phase = 'play_card';
  // 若先手没牌了找下个有牌的人
  ensurePlayableTurn(game);
}

function finalizeGame(game) {
  game.phase = 'finished';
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
    endSeasonAndProceed(game);
    return false;
  }
  for (let s = 0; s < game.players.length; s++) {
    if (game.players[game.currentPlayerIndex].hand.length > 0) return true;
    game.currentPlayerIndex = getNextIdx(game, game.currentPlayerIndex);
  }
  endSeasonAndProceed(game);
  return false;
}

function finishLotAndNextTurn(game) {
  game.lot = null;
  game.sellerIndex = getNextIdx(game, game.sellerIndex);
  game.currentPlayerIndex = game.sellerIndex;
  game.phase = 'play_card';
  ensurePlayableTurn(game);
}

function beginAuctionForLot(game) {
  const lot = game.lot;
  const sellerIdx = game.players.findIndex((p) => p.id === lot.auctioneerId);
  lot.highestBid = 0;
  lot.highestBidderId = null;
  lot.passedIds = [];
  lot.sealedBids = {};
  lot.playerBids = {}; // playerId -> { status: 'bid'|'pass'|'waiting'|'buy', amount }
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
    const [card] = active.hand.splice(idx, 1);
    game.seasonCounts[card.artistId] += 1;
    addLog(game, 'draft', `${active.name} 摆出 ${card.title}（${AUCTION_TYPES[card.auctionType].name}）。`);

    // 本季第 5 张某画家画作 → 本季立刻结算！
    if (game.seasonCounts[card.artistId] >= 5) {
      addLog(game, 'final', `${card.artistName} 在第 ${game.season} 季出现第 5 张画作，本季立刻结算！`);
      endSeasonAndProceed(game);
      return { ok: true };
    }

    if (card.auctionType === 'double') {
      game.lot = {
        cards: [card],
        artistId: card.artistId,
        type: 'open', // 若无人搭售则按公开竞价
        sellerId: active.id,
        auctioneerId: active.id,
        highestBid: 0,
        highestBidderId: null,
        passedIds: [],
        sealedBids: {},
      };
      // 检查是否有同画家非 double 卡可搭售
      const canPair = active.hand.some((c) => c.artistId === card.artistId && c.auctionType !== 'double');
      if (canPair) {
        game.phase = 'double_pick';
        return { ok: true };
      }
      addLog(game, 'system', `${active.name} 手里无其他${card.artistName}画作，直接按「公开竞价」开拍。`);
      beginAuctionForLot(game);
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
      addLog(game, 'system', `${active.name} 选择不搭售，按「公开竞价」单拍。`);
      beginAuctionForLot(game);
      return { ok: true };
    }
    if (action.type === 'pair_double') {
      const idx = active.hand.findIndex((c) => c.id === action.cardId && c.artistId === game.lot.artistId && c.auctionType !== 'double');
      if (idx === -1) return { ok: false, error: '只能搭售同画家的非双重拍卖画作' };
      const [second] = active.hand.splice(idx, 1);
      game.lot.cards.push(second);
      game.lot.type = second.auctionType;
      game.seasonCounts[second.artistId] += 1;
      addLog(game, 'draft', `${active.name} 搭售 ${second.title}，按「${AUCTION_TYPES[second.auctionType].name}」打包拍卖！`);
      if (game.seasonCounts[second.artistId] >= 5) {
        addLog(game, 'final', `${second.artistName} 在第 ${game.season} 季满 5 张，本季立刻结算！`);
        endSeasonAndProceed(game);
        return { ok: true };
      }
      beginAuctionForLot(game);
      return { ok: true };
    }
    return { ok: false, error: '请选择搭售第 2 张同画家画作或跳过' };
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
    if (game.lot.onceQueue.length === 0) {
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
      game.lot.passedIds = []; // 有人加价重新给其他人机会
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
    const neededPasses = game.lot.highestBidderId ? activeCount - 1 : activeCount;
    if (game.lot.passedIds.length >= neededPasses) {
      const winnerId = game.lot.highestBidderId || game.lot.auctioneerId;
      settleAuctionPayment(game, winnerId, game.lot.highestBid);
      finishLotAndNextTurn(game);
      return { ok: true };
    }
    // 找下个非当前最高价玩家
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
    currentPlayerId: game.phase !== 'bid_sealed' && game.phase !== 'finished' && active ? active.id : null,
    artists: ARTISTS,
    auctionTypes: AUCTION_TYPES,
    seasonCounts: { ...game.seasonCounts },
    artistValues: { ...game.artistValues },
    seasonHistory: game.seasonHistory,
    lastSale: game.lastSale,
    sellerId: game.players[game.sellerIndex] ? game.players[game.sellerIndex].id : null,
    lot: game.lot
      ? {
          cards: game.lot.cards.map((c) => ({ ...c })),
          artistId: game.lot.artistId,
          type: game.lot.type,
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
  sanitizeStateForPlayer,
};
