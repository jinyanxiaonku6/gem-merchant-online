'use strict';

const assert = require('assert');
const { createInitialGame, applyAction, sanitizeStateForPlayer } = require('../src/forSaleEngine');
const { chooseForSaleAIAction } = require('../src/forSaleAI');

// 1. 人数与发牌/起始资金官方校验（2–6人：2-4人 $18k，5-6人 $14k）
for (const [n, expectedRounds, expectedCash] of [[2, 10, 18], [3, 8, 18], [4, 7, 18], [5, 6, 14], [6, 5, 14]]) {
  const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, isAI: false }));
  const g = createInitialGame(players);
  assert.strictEqual(g.totalRounds, expectedRounds);
  assert.strictEqual(g.marketProperties.length, n);
  assert.strictEqual(g.players[0].cash, expectedCash);
  for (let i = 1; i < g.marketProperties.length; i++) {
    assert.ok(g.marketProperties[i].value > g.marketProperties[i - 1].value);
  }
}

// 2. 半价弃权机制 & 全额获胜机制
{
  const g = createInitialGame([
    { id: 'a', name: 'A', isAI: false },
    { id: 'b', name: 'B', isAI: false },
    { id: 'c', name: 'C', isAI: false },
  ]);
  const [p0, p1, p2] = g.players;
  const minVal = g.marketProperties[0].value;
  const maxVal = g.marketProperties[2].value;

  assert.strictEqual(applyAction(g, p0.id, { type: 'bid', amount: 3 }).ok, true);
  assert.strictEqual(applyAction(g, p1.id, { type: 'bid', amount: 5 }).ok, true);
  // p2 没叫价直接放弃 → 免费拿最小房
  assert.strictEqual(applyAction(g, p2.id, { type: 'pass' }).ok, true);
  assert.strictEqual(p2.cash, 18);
  assert.strictEqual(p2.properties[0].value, minVal);

  // p0 之前叫了 3，现在放弃 → 付 floor(3/2) = 1，剩 17
  assert.strictEqual(applyAction(g, p0.id, { type: 'pass' }).ok, true);
  assert.strictEqual(p0.cash, 17);

  // p1 自动全额 5 拍下最大房，剩 13，进入第 2 轮且由 p1 先手
  assert.strictEqual(p1.cash, 13);
  assert.strictEqual(p1.properties[0].value, maxVal);
  assert.strictEqual(g.round, 2);
  assert.strictEqual(g.players[g.currentPlayerIndex].id, p1.id);
}

// 3. 第二阶段暗拍脱敏 & 揭晓配对
{
  const g = createInitialGame([
    { id: 'a', name: 'A', isAI: false },
    { id: 'b', name: 'B', isAI: false },
  ]);
  // 快速模拟买房直到进入 selling
  let guard = 0;
  while (g.phase === 'bidding' && guard < 200) {
    const active = g.players[g.currentPlayerIndex];
    const act = chooseForSaleAIAction(g, active);
    assert.strictEqual(applyAction(g, active.id, act).ok, true);
    guard++;
  }
  assert.strictEqual(g.phase, 'selling');
  const [p0, p1] = g.players;
  const pick0 = p0.properties[0].id;
  assert.strictEqual(applyAction(g, p0.id, { type: 'sell', propertyId: pick0 }).ok, true);
  const viewOther = sanitizeStateForPlayer(g, p1.id);
  const p0InView = viewOther.players.find((x) => x.id === p0.id);
  assert.strictEqual(p0InView.submittedSell, true);
  assert.strictEqual(p0InView.mySelectedPropertyId, null, '对手不能看到别人暗选了哪套房');
  assert.strictEqual(p0InView.properties.length, 0, '未终局前不应暴露对手手牌');
}

// 4. 50 场 2–6 人全 AI 完整仿真
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4, 5, 6][i % 5];
  const players = Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `AI${k}`, isAI: true }));
  const g = createInitialGame(players);
  let steps = 0;
  while (g.phase !== 'finished' && steps < 500) {
    if (g.phase === 'bidding') {
      const active = g.players[g.currentPlayerIndex];
      const act = chooseForSaleAIAction(g, active);
      assert.ok(act);
      const res = applyAction(g, active.id, act);
      assert.strictEqual(res.ok, true, res.error);
    } else if (g.phase === 'selling') {
      for (const p of g.players) {
        if (!g.pendingSells[p.id]) {
          const act = chooseForSaleAIAction(g, p);
          assert.ok(act);
          const res = applyAction(g, p.id, act);
          assert.strictEqual(res.ok, true, res.error);
        }
      }
    } else if (g.phase === 'reveal') {
      assert.strictEqual(applyAction(g, g.players[0].id, { type: 'continue_reveal' }).ok, true);
    }
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `ForSale 第 ${i} 局未完赛`);
  assert.ok(g.winners.length >= 1);
  // 每个人现金不得为负
  for (const p of g.players) {
    assert.ok(p.cash >= 0, `现金为负: ${p.cash}`);
    assert.strictEqual(p.properties.length, 0, '终局必须卖光所有房产');
  }
  // 总资产等于现金 + 支票之和
  for (const r of g.rankings) {
    assert.strictEqual(r.total, r.cash + r.checksTotal);
  }
}

console.log('ALL FOR-SALE TESTS PASSED: rules, half-pay pass, secret sell & 50 AI games verified.');
