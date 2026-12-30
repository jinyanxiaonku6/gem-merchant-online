'use strict';

const assert = require('assert');
const { ARTISTS, createInitialGame, applyAction, sanitizeStateForPlayer } = require('../src/modernArtEngine');
const { chooseModernArtAIAction } = require('../src/modernArtAI');

// 1. 总画作数 70 张 + 官方从左到右顺序（Lite 12 → Yoko 13 → Cristin 14 → Gitter 15 → Krypto 16）
assert.strictEqual(ARTISTS.reduce((s, a) => s + a.count, 0), 70, '画作总数应为 70 张');
assert.deepStrictEqual(ARTISTS.map((a) => [a.id, a.count]), [
  ['lite', 12],
  ['yoko', 13],
  ['cristin', 14],
  ['gitter', 15],
  ['krypto', 16],
]);

// 2. 暗标脱敏 + 平手卖家最优先 + 资金屏风保密校验
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }, { id: 'c', name: 'C', isAI: false }]);
  const seller = g.players[0];
  seller.hand = [{ id: 'test_s', artistId: 'yoko', artistName: '青鸟 Yoko', auctionType: 'sealed', title: '测试画' }];
  const viewBefore = sanitizeStateForPlayer(g, g.players[1].id);
  assert.strictEqual(viewBefore.players[0].cash, null, '官方屏风规则：对手资金应隐藏');
  assert.strictEqual(viewBefore.players[1].cash, 100, '自己资金可见');

  assert.strictEqual(applyAction(g, seller.id, { type: 'play_card', cardId: 'test_s' }).ok, true);
  assert.strictEqual(g.phase, 'bid_sealed');
  assert.strictEqual(applyAction(g, g.players[0].id, { type: 'sealed_bid', amount: 22 }).ok, true);
  const viewB = sanitizeStateForPlayer(g, g.players[1].id);
  assert.strictEqual(viewB.lot.sealedBids, undefined, '暗标金额不能泄露给其他玩家');
  assert.strictEqual(viewB.lot.sealedSubmittedIds.includes(g.players[0].id), true);
  // 玩家1与卖家同出 22，按官方规则卖家赢且付给银行
  assert.strictEqual(applyAction(g, g.players[1].id, { type: 'sealed_bid', amount: 22 }).ok, true);
  assert.strictEqual(applyAction(g, g.players[2].id, { type: 'sealed_bid', amount: 10 }).ok, true);
  assert.strictEqual(g.players[0].cash, 78, '暗标平手卖家胜出且付给银行');
  assert.strictEqual(g.players[0].gallery.length, 1);
  assert.strictEqual(g.players[1].cash, 100);
}

// 3. 官方双重拍卖：无人搭售 → 原卖家免费（$0k）收下
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }, { id: 'c', name: 'C', isAI: false }]);
  g.players[0].hand = [
    { id: 'd1', artistId: 'lite', artistName: '炽金 Lite', auctionType: 'double', title: '炽金双拍' },
    { id: 'k1', artistId: 'krypto', artistName: '幽蓝 Krypto', auctionType: 'open', title: '幽蓝1' },
  ];
  g.players[1].hand = [{ id: 'y1', artistId: 'yoko', artistName: '青鸟 Yoko', auctionType: 'open', title: '青鸟1' }];
  g.players[2].hand = [{ id: 'g1', artistId: 'gitter', artistName: '翠格 Gitter', auctionType: 'open', title: '翠格1' }];
  assert.strictEqual(applyAction(g, g.players[0].id, { type: 'play_card', cardId: 'd1' }).ok, true);
  assert.strictEqual(g.players[0].gallery.length, 1, '无人搭售时原出牌者应免费直接收入画廊');
  assert.strictEqual(g.players[0].cash, 100, '免费收下不扣钱');
  assert.strictEqual(g.phase, 'play_card');
  assert.strictEqual(g.currentPlayerIndex, 1, '下一回合应轮到下家');
}

// 4. 官方双重拍卖：顺时针下家接盘搭售抢当卖家并收钱！
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }, { id: 'c', name: 'C', isAI: false }]);
  g.players[0].hand = [
    { id: 'd1', artistId: 'lite', artistName: '炽金 Lite', auctionType: 'double', title: '炽金双拍' },
    { id: 'k1', artistId: 'krypto', artistName: '幽蓝 Krypto', auctionType: 'open', title: '幽蓝1' },
  ];
  g.players[1].hand = [
    { id: 'l2', artistId: 'lite', artistName: '炽金 Lite', auctionType: 'fixed', title: '炽金一口价' },
  ];
  g.players[2].hand = [{ id: 'g1', artistId: 'gitter', artistName: '翠格 Gitter', auctionType: 'open', title: '翠格1' }];
  assert.strictEqual(applyAction(g, g.players[0].id, { type: 'play_card', cardId: 'd1' }).ok, true);
  // 玩家0无其他炽金画作，应自动顺延征询玩家1
  assert.strictEqual(g.phase, 'double_pick');
  assert.strictEqual(g.currentPlayerIndex, 1);
  assert.strictEqual(applyAction(g, g.players[1].id, { type: 'pair_double', cardId: 'l2' }).ok, true);
  assert.strictEqual(g.phase, 'set_fixed', '按第2张卡的一口价方式拍卖');
  assert.strictEqual(g.lot.auctioneerId, g.players[1].id, '接盘者抢任卖家');
  assert.strictEqual(applyAction(g, g.players[1].id, { type: 'set_fixed', price: 25 }).ok, true);
  // 玩家2买下并把 $25k 付给接盘卖家玩家1
  assert.strictEqual(applyAction(g, g.players[2].id, { type: 'buy_fixed' }).ok, true);
  assert.strictEqual(g.players[2].cash, 75);
  assert.strictEqual(g.players[2].gallery.length, 2);
  assert.strictEqual(g.players[1].cash, 125, '接盘卖家应收到全部 $25k');
  assert.strictEqual(g.players[0].cash, 100);
  // 下一回合从接盘卖家玩家1的下家（玩家2）开始
  assert.strictEqual(g.currentPlayerIndex, 2);
}

// 5. 官方规则：第 5 张（含双重搭售）不拍卖、立刻结季、且由打出第 5 张者的下家开新季
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }, { id: 'c', name: 'C', isAI: false }]);
  g.seasonCounts.lite = 3;
  g.players[0].gallery = [{ id: 'prev', artistId: 'lite', artistName: '炽金 Lite', auctionType: 'open', title: '前画' }];
  g.players[0].hand = [
    { id: 'd1', artistId: 'lite', artistName: '炽金 Lite', auctionType: 'double', title: '第4张' },
    { id: 'l5', artistId: 'lite', artistName: '炽金 Lite', auctionType: 'open', title: '第5张' },
  ];
  assert.strictEqual(applyAction(g, g.players[0].id, { type: 'play_card', cardId: 'd1' }).ok, true);
  assert.strictEqual(g.phase, 'double_pick');
  assert.strictEqual(applyAction(g, g.players[0].id, { type: 'pair_double', cardId: 'l5' }).ok, true);
  // 第5张触发进入季末结算展示阶段（season_end），再推进至第2季
  assert.strictEqual(g.phase, 'season_end', '第1季结季应先进入 season_end 展示本季战绩');
  assert.ok(g.lastSeasonSummary && g.lastSeasonSummary.season === 1 && g.lastSeasonSummary.artistResults.length === 5);
  assert.strictEqual(g.players[0].cash, 130);
  assert.strictEqual(g.artistValues.lite, 30);
  assert.strictEqual(applyAction(g, g.players[0].id, { type: 'next_season' }).ok, true);
  assert.strictEqual(g.season, 2);
  assert.strictEqual(g.currentPlayerIndex, 1, '第2季应由打出第5张者的下家先手');
}

// 6. 50 场 2–5 人全 AI 仿真
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4, 5][i % 4];
  const g = createInitialGame(Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `AI${k}`, isAI: true })));
  let steps = 0;
  while (g.phase !== 'finished' && steps < 900) {
    if (g.phase === 'season_end') {
      assert.strictEqual(applyAction(g, 'sys', { type: 'next_season' }).ok, true);
    } else if (g.phase === 'bid_sealed') {
      for (const p of g.players) {
        if (g.lot && g.lot.sealedBids[p.id] === undefined) {
          const act = chooseModernArtAIAction(g, p);
          assert.strictEqual(applyAction(g, p.id, act).ok, true);
          if (g.phase !== 'bid_sealed') break;
        }
      }
    } else {
      const active = g.players[g.currentPlayerIndex];
      const act = chooseModernArtAIAction(g, active);
      assert.ok(act, `MA game ${i} step ${steps} phase ${g.phase} null action`);
      const r = applyAction(g, active.id, act);
      assert.strictEqual(r.ok, true, `MA error: ${r.error} ${JSON.stringify(act)}`);
    }
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `MA game ${i} did not finish`);
  assert.ok(g.winners.length >= 1);
  for (const p of g.players) assert.ok(p.cash >= 0, '现金不应为负');
}

console.log('ALL MODERN-ART TESTS PASSED: official 70-card order, secret cash, double handoff/free-keep, 5th-card trigger & 50 AI games.');
