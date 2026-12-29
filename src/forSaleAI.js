'use strict';

function chooseForSaleAIAction(game, player) {
  if (game.phase === 'bidding') {
    const props = game.marketProperties;
    if (props.length === 0) return { type: 'pass' };
    const minProp = props[0];
    const maxProp = props[props.length - 1];
    const high = game.highestBid;
    const myBid = player.currentBid;
    const nextBid = high + 1;

    if (nextBid > player.cash) {
      return { type: 'pass' };
    }

    // 简单估值：房产价值 1–30 大约折合支票 0k–15k，平均每 2 点房产价值 ≈ 1k，并参考极差
    const spread = maxProp.value - minProp.value;
    const passCost = Math.floor(myBid / 2);
    const maxWilling = Math.min(
      player.cash,
      Math.max(
        1,
        Math.round(spread * 0.34 + passCost + (maxProp.value >= 24 ? 1.5 : 0) + (Math.random() - 0.5) * 2)
      )
    );

    // 如果目前完全没人叫价，先试探性叫 1k 或让好房子起拍
    if (high === 0) {
      if (maxProp.value - minProp.value >= 8 && player.cash >= 2) {
        return { type: 'bid', amount: Math.random() < 0.6 ? 1 : 2 };
      }
      return { type: 'pass' };
    }

    // 若弃权拿到的最小房性价比还不错，或下一次叫价过高则弃权
    if (nextBid > maxWilling) {
      return { type: 'pass' };
    }

    // 剩余钱太少时稳妥弃权保现金
    if (player.cash - nextBid <= 1 && maxProp.value < 22) {
      return { type: 'pass' };
    }

    const raiseBy = spread >= 14 && nextBid + 1 <= maxWilling && Math.random() < 0.35 ? 2 : 1;
    return { type: 'bid', amount: Math.min(player.cash, high + raiseBy) };
  }

  if (game.phase === 'selling') {
    if (player.properties.length === 0) return null;
    const sortedProps = player.properties.slice().sort((a, b) => a.value - b.value);
    const sortedChecks = game.marketChecks.slice().sort((a, b) => a.value - b.value);
    const minCheck = sortedChecks[0].value;
    const maxCheck = sortedChecks[sortedChecks.length - 1].value;
    const spread = maxCheck - minCheck;

    // 极差很大且高价票很香 → 出最大或次大房产
    if (spread >= 9 && maxCheck >= 12) {
      const pick = Math.random() < 0.72 ? sortedProps[sortedProps.length - 1] : sortedProps[Math.max(0, sortedProps.length - 2)];
      return { type: 'sell', propertyId: pick.id };
    }
    // 极差很小或最高票也很烂 → 丢最小房产垫底
    if (spread <= 4 || maxCheck <= 7) {
      return { type: 'sell', propertyId: sortedProps[0].id };
    }
    // 中等局面：根据均价挑中间偏上或偏下
    const midIdx = Math.min(sortedProps.length - 1, Math.floor(sortedProps.length * (0.3 + Math.random() * 0.55)));
    return { type: 'sell', propertyId: sortedProps[midIdx].id };
  }

  return null;
}

module.exports = { chooseForSaleAIAction };
