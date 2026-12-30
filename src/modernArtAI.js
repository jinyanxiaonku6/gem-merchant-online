'use strict';

function estPaintingValue(game, artistId, countAdd = 1) {
  const base = game.artistValues[artistId] || 0;
  const curCnt = game.seasonCounts[artistId] || 0;
  const projected = curCnt + countAdd;
  if (projected >= 4) return base + 26;
  if (projected >= 3) return base + 19;
  if (projected >= 2) return base + 11;
  return Math.max(5, base + 6);
}

function chooseModernArtAIAction(game, player) {
  if (game.phase === 'play_card') {
    if (!player.hand.length) return null;
    // 优先打出本季热门画家的牌提高收益
    const sorted = player.hand.slice().sort((a, b) => (game.seasonCounts[b.artistId] || 0) - (game.seasonCounts[a.artistId] || 0));
    return { type: 'play_card', cardId: sorted[0].id };
  }

  if (game.phase === 'double_pick') {
    const pair = player.hand.find((c) => c.artistId === game.lot.artistId && c.auctionType !== 'double');
    if (!pair) return { type: 'skip_double' };
    // 若是原出牌者：如果本季该画家热门则搭售赚双份，否则有机会尝试赌无人搭售免费白拿（35% 试探）
    const isOrig = player.id === game.lot.sellerId;
    const cnt = game.seasonCounts[game.lot.artistId] || 0;
    if (isOrig && cnt <= 1 && Math.random() < 0.35) {
      return { type: 'skip_double' };
    }
    // 若是顺时针接盘者：抢当卖家收双份钱通常很赚（除非会帮对手收第5张结季且自己没画）
    if (!isOrig && cnt === 4) {
      const myOwned = player.gallery.filter((c) => c.artistId === game.lot.artistId).length;
      if (myOwned === 0) return { type: 'skip_double' };
    }
    return { type: 'pair_double', cardId: pair.id };
  }

  const lotValue = game.lot
    ? game.lot.cards.reduce((s, c) => s + estPaintingValue(game, c.artistId, 0), 0)
    : 10;
  const maxWilling = Math.min(player.cash, Math.max(1, Math.round(lotValue * (0.62 + Math.random() * 0.25))));

  if (game.phase === 'set_fixed') {
    const price = Math.min(player.cash, Math.max(Math.min(5, player.cash), Math.round(lotValue * 0.72)));
    return { type: 'set_fixed', price };
  }

  if (game.phase === 'bid_fixed') {
    if (player.cash >= game.lot.fixedPrice && game.lot.fixedPrice <= maxWilling) {
      return { type: 'buy_fixed' };
    }
    return { type: 'pass' };
  }

  if (game.phase === 'bid_sealed') {
    const bid = Math.min(player.cash, Math.max(0, Math.round(lotValue * (0.35 + Math.random() * 0.4))));
    return { type: 'sealed_bid', amount: bid };
  }

  if (game.phase === 'bid_open' || game.phase === 'bid_once') {
    const next = game.lot.highestBid + (Math.random() < 0.3 ? 3 : 2);
    const minNext = game.lot.highestBid + 1;
    if (minNext <= player.cash && minNext <= maxWilling) {
      return { type: 'bid', amount: Math.min(player.cash, Math.max(minNext, Math.min(next, maxWilling))) };
    }
    return { type: 'pass' };
  }

  return null;
}

module.exports = { chooseModernArtAIAction };
