'use strict';

function pickDisc(player, preferSkullProb = 0.25) {
  if (player.handFlowers > 0 && player.handSkulls > 0) {
    return Math.random() < preferSkullProb ? 'skull' : 'flower';
  }
  return player.handFlowers > 0 ? 'flower' : 'skull';
}

function chooseSkullAIAction(game, player) {
  if (game.phase === 'setup') {
    return { type: 'place', discType: pickDisc(player, 0.3) };
  }
  if (game.phase === 'discard_own') {
    // 尽量留玫瑰好翻牌？如果没玫瑰只能丢骷髅
    return { type: 'discard', discType: player.poolFlowers > 1 ? 'flower' : (player.poolSkulls > 0 ? 'skull' : 'flower') };
  }
  if (game.phase === 'play') {
    const total = game.players.reduce((s, p) => s + p.stack.length, 0);
    const hasMySkull = player.stack.some((d) => d.type === 'skull');
    const canPlace = player.handFlowers + player.handSkulls > 0;
    if (canPlace && (total < 4 || Math.random() < 0.55)) {
      return { type: 'place', discType: pickDisc(player, hasMySkull ? 0 : 0.22) };
    }
    const safeCap = hasMySkull ? 1 : Math.min(total, Math.max(1, Math.floor(total * 0.55)));
    return { type: 'bid', amount: Math.max(1, Math.min(total, safeCap)) };
  }
  if (game.phase === 'bid') {
    const total = game.players.reduce((s, p) => s + p.stack.length, 0);
    const hasMySkull = player.stack.some((d) => d.type === 'skull');
    const next = game.highestBid + 1;
    if (next > total || hasMySkull) return { type: 'pass' };
    const ratio = next / total;
    if (ratio <= 0.45 && Math.random() < 0.65) {
      return { type: 'bid', amount: next };
    }
    if (ratio <= 0.65 && Math.random() < 0.25) {
      return { type: 'bid', amount: next };
    }
    return { type: 'pass' };
  }
  if (game.phase === 'flip') {
    const myUnrev = player.stack.filter((d) => !d.revealed).length;
    if (myUnrev > 0) return { type: 'flip', targetId: player.id };
    const others = game.players.filter(
      (p) => p.alive && p.id !== player.id && p.stack.some((d) => !d.revealed)
    );
    if (others.length > 0) {
      const target = others[Math.floor(Math.random() * others.length)];
      return { type: 'flip', targetId: target.id };
    }
    return null;
  }
  return null;
}

module.exports = { chooseSkullAIAction };
