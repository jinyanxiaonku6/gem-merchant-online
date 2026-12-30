'use strict';

const assert = require('assert');
const { SPELLS, createInitialGame, applyAction, sanitizeStateForPlayer } = require('../src/abracaEngine');
const { chooseAbracaAIAction } = require('../src/abracaAI');

// 1. 总石头数校验（1+2+...+8 = 36）
assert.strictEqual(Object.values(SPELLS).reduce((s, x) => s + x.count, 0), 36, '法术石总数应为 36');

// 2. 视野隔离检验：绝对看不见自己，能看见对手
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }]);
  const viewA = sanitizeStateForPlayer(g, 'a');
  const selfInView = viewA.players.find((p) => p.id === 'a');
  const oppInView = viewA.players.find((p) => p.id === 'b');
  assert.strictEqual(selfInView.hand.length, 0, '自己绝对不能看到自己的法术石');
  assert.strictEqual(selfInView.handCount, 5);
  assert.strictEqual(oppInView.hand.length, 5, '必须能看到对手的全部法术石');
}

// 3. 50 场 2–4 人全 AI 仿真
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4][i % 3];
  const g = createInitialGame(Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `AI${k}`, isAI: true })));
  let steps = 0;
  while (g.phase !== 'finished' && steps < 900) {
    if (g.phase === 'round_end') {
      assert.strictEqual(applyAction(g, 'sys', { type: 'next_round' }).ok, true);
    } else {
      const active = g.players[g.currentPlayerIndex];
      const act = chooseAbracaAIAction(g, active);
      assert.ok(act, `Abraca game ${i} step ${steps} null action`);
      const r = applyAction(g, active.id, act);
      assert.strictEqual(r.ok, true, r.error);
    }
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `Abraca game ${i} did not finish`);
  assert.ok(g.winners.length >= 1);
}

console.log('ALL ABRACA TESTS PASSED: 36 stones, blind-self view & 50 AI games.');
