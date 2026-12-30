'use strict';

function estPaintingValue(game, artistId, countAdd = 1) {
  const base = game.artistValues[artistId] || 0;
  const curCnt = game.seasonCounts[artistId] || 0;
  const projected = curCnt + countAdd;
  if (projected >= 4) return base + 25;
  if (projected >= 3) return base + 18;
  if (projected >= 2) return base + 10;
  return Math.max(4, base + 6);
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
    if (pair) return { type: 'pair_double', cardId: pair.id };
    return { type: 'skip_double' };
  }

  const lotValue = game.lot
    ? game.lot.cards.reduce((s, c) => s + estPaintingValue(game, c.artistId, 0), 0)
    : 10;
  const maxWilling = Math.min(player.cash, Math.max(1, Math.round(lotValue * (0.62 + Math.random() * 0.25))));

  if (game.phase === 'set_fixed') {
    const price = Math.min(player.cash, Math.max(5, Math.round(lotValue * 0.72)));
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
