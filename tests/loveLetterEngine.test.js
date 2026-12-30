'use strict';

const assert = require('assert');
const { createInitialGame, applyAction, mustPlayCountess, sanitizeStateForPlayer } = require('../src/loveLetterEngine');
const { chooseLoveLetterAIAction } = require('../src/loveLetterAI');

// 1. 伯爵夫人强制规则
assert.strictEqual(mustPlayCountess([{ value: 7 }, { value: 5 }]), true);
assert.strictEqual(mustPlayCountess([{ value: 7 }, { value: 6 }]), true);
assert.strictEqual(mustPlayCountess([{ value: 7 }, { value: 4 }]), false);

// 1b. 官方 16 张蜡封目标校验（2人=7 / 3人=5 / 4人=4）
assert.strictEqual(createInitialGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]).targetTokens, 7);
assert.strictEqual(createInitialGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]).targetTokens, 5);
assert.strictEqual(createInitialGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }, { id: 'd', name: 'D' }]).targetTokens, 4);

// 2. 侍卫猜牌 & 脱敏测试
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }]);
  assert.strictEqual(g.faceUpRemoved.length, 3, '2人局应明置移除3张');
  const active = g.players[g.currentPlayerIndex];
  const other = g.players.find((p) => p.id !== active.id);
  const viewSelf = sanitizeStateForPlayer(g, active.id);
  const otherInView = viewSelf.players.find((p) => p.id === other.id);
  assert.strictEqual(otherInView.hand.length, 0, '对手手牌必须隐藏');

  active.hand = [{ id: 't1', value: 1 }, { id: 't2', value: 4 }];
  other.hand = [{ id: 't3', value: 6 }];
  const res = applyAction(g, active.id, { type: 'play', cardId: 't1', targetId: other.id, guessValue: 6 });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(other.alive, false, '侍卫猜中应淘汰对手');
  assert.strictEqual(g.phase, 'round_end');
}

// 3. 50 场 2–4 人 AI 全仿真
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4][i % 3];
  const g = createInitialGame(Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `AI${k}`, isAI: true })));
  let steps = 0;
  while (g.phase !== 'finished' && steps < 600) {
    if (g.phase === 'round_end') {
      assert.strictEqual(applyAction(g, 'sys', { type: 'next_round' }).ok, true);
    } else {
      const active = g.players[g.currentPlayerIndex];
      const act = chooseLoveLetterAIAction(g, active);
      assert.ok(act, `LL game ${i} step ${steps} null AI action`);
      const r = applyAction(g, active.id, act);
      assert.strictEqual(r.ok, true, r.error);
    }
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `LL game ${i} did not finish`);
  assert.ok(g.winners.length >= 1);
}

console.log('ALL LOVE-LETTER TESTS PASSED: Countess rule, Guard hit, hidden hands & 50 AI games.');
