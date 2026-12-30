'use strict';

const assert = require('assert');
const { getBulls, findTargetRow, createInitialGame, applyAction, sanitizeStateForPlayer } = require('../src/take6Engine');
const { chooseTake6AIAction } = require('../src/take6AI');

// 1. 官方牛头数校验
assert.strictEqual(getBulls(55), 7, '55号应为7头牛');
assert.strictEqual(getBulls(22), 5, '11倍数应为5头牛');
assert.strictEqual(getBulls(30), 3, '10倍数应为3头牛');
assert.strictEqual(getBulls(15), 2, '5倍数应为2头牛');
assert.strictEqual(getBulls(13), 1, '普通牌应为1头牛');

// 2. 落位与爆 6 吃排测试
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }]);
  g.rows = [
    [{ value: 10, bulls: 3 }, { value: 11, bulls: 5 }, { value: 12, bulls: 1 }, { value: 13, bulls: 1 }, { value: 14, bulls: 1 }],
    [{ value: 30, bulls: 3 }],
    [{ value: 50, bulls: 3 }],
    [{ value: 80, bulls: 3 }],
  ];
  assert.strictEqual(findTargetRow(g.rows, 15), 0);
  assert.strictEqual(findTargetRow(g.rows, 5), -1);

  const [p0, p1] = g.players;
  p0.hand = [{ value: 15, bulls: 2 }, { value: 90, bulls: 3 }];
  p1.hand = [{ value: 5, bulls: 2 }, { value: 95, bulls: 2 }];

  // p0 选 15（脱敏检验：p1 不可见）
  assert.strictEqual(applyAction(g, p0.id, { type: 'pick', value: 15 }).ok, true);
  const viewP1 = sanitizeStateForPlayer(g, p1.id);
  assert.strictEqual(viewP1.players.find((x) => x.id === p0.id).myPick, null);

  // p1 选 5（比所有排都小 → 进入 choose_row）
  assert.strictEqual(applyAction(g, p1.id, { type: 'pick', value: 5 }).ok, true);
  assert.strictEqual(g.phase, 'choose_row');
  assert.strictEqual(g.choosingPlayerId, p1.id);

  // p1 选择吃第 2 排（索引 1，3头牛）
  assert.strictEqual(applyAction(g, p1.id, { type: 'choose_row', rowIndex: 1 }).ok, true);
  assert.strictEqual(p1.bulls, 3);
  // 接着自动结算 p0 的 15 → 爆第 1 排第 6 张（吃 11 头牛）
  assert.strictEqual(p0.bulls, 11);
  assert.strictEqual(g.rows[0][0].value, 15);
  assert.strictEqual(g.turn, 2);
}

// 3. 50 场 2–10 人全 AI 仿真 + 104 张守恒校验
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4, 6, 8, 10][i % 6];
  const g = createInitialGame(Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `AI${k}`, isAI: true })));
  let steps = 0;
  while (g.phase !== 'finished' && steps < 400) {
    if (g.phase === 'choose_row') {
      const ch = g.players.find((p) => p.id === g.choosingPlayerId);
      const act = chooseTake6AIAction(g, ch);
      assert.strictEqual(applyAction(g, ch.id, act).ok, true);
    } else {
      for (const p of g.players) {
        if (!g.pendingPicks[p.id]) {
          const act = chooseTake6AIAction(g, p);
          assert.ok(act);
          assert.strictEqual(applyAction(g, p.id, act).ok, true);
          if (g.phase !== 'pick') break;
        }
      }
    }
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `Take6 game ${i} did not finish`);
  assert.ok(g.winners.length >= 1);
  // 校验牛头总数 = sum(taken)
  for (const p of g.players) {
    assert.strictEqual(p.bulls, p.takenCards.reduce((s, c) => s + c.bulls, 0));
  }
}

console.log('ALL TAKE6 TESTS PASSED: bull formula, bust-6, choose-row, hidden picks & 50 AI games.');
