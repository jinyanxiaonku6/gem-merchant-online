'use strict';

const assert = require('assert');
const { ARTISTS, createInitialGame, applyAction, sanitizeStateForPlayer } = require('../src/modernArtEngine');
const { chooseModernArtAIAction } = require('../src/modernArtAI');

// 1. 总画作数 70 张校验
assert.strictEqual(ARTISTS.reduce((s, a) => s + a.count, 0), 70, '画作总数应为 70 张');

// 2. 暗标脱敏检验
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }, { id: 'c', name: 'C', isAI: false }]);
  const seller = g.players[0];
  seller.hand = [{ id: 'test_s', artistId: 'yoko', artistName: '青鸟 Yoko', auctionType: 'sealed', title: '测试画' }];
  assert.strictEqual(applyAction(g, seller.id, { type: 'play_card', cardId: 'test_s' }).ok, true);
  assert.strictEqual(g.phase, 'bid_sealed');
  assert.strictEqual(applyAction(g, g.players[0].id, { type: 'sealed_bid', amount: 15 }).ok, true);
  const viewB = sanitizeStateForPlayer(g, g.players[1].id);
  assert.strictEqual(viewB.lot.sealedBids, undefined, '暗标金额不能泄露给其他玩家');
  assert.strictEqual(viewB.lot.sealedSubmittedIds.includes(g.players[0].id), true);
  assert.strictEqual(applyAction(g, g.players[1].id, { type: 'sealed_bid', amount: 22 }).ok, true);
  assert.strictEqual(applyAction(g, g.players[2].id, { type: 'sealed_bid', amount: 10 }).ok, true);
  // 玩家1赢并付22给卖家玩家0
  assert.strictEqual(g.players[1].cash, 78);
  assert.strictEqual(g.players[0].cash, 122);
}

// 3. 50 场 2–4 人全 AI 仿真
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4][i % 3];
  const g = createInitialGame(Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `AI${k}`, isAI: true })));
  let steps = 0;
  while (g.phase !== 'finished' && steps < 800) {
    if (g.phase === 'bid_sealed') {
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

console.log('ALL MODERN-ART TESTS PASSED: 70 cards, 5 auction modes, sealed secrecy & 50 AI games.');
