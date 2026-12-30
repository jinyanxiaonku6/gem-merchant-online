'use strict';

const assert = require('assert');
const { createInitialGame, applyAction, sanitizeStateForPlayer } = require('../src/skullEngine');
const { chooseSkullAIAction } = require('../src/skullAI');

// 1. 强制先翻自己叠顶测试
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }]);
  const [p0, p1] = g.players;
  assert.strictEqual(applyAction(g, p0.id, { type: 'place', discType: 'flower' }).ok, true);
  assert.strictEqual(applyAction(g, p1.id, { type: 'place', discType: 'flower' }).ok, true);
  assert.strictEqual(g.phase, 'play');
  // 脱敏校验：对手看不到我暗放的是花还是骷髅
  const viewP1 = sanitizeStateForPlayer(g, p1.id);
  const p0InView = viewP1.players.find((p) => p.id === p0.id);
  assert.strictEqual(p0InView.stack[0].type, 'hidden');

  assert.strictEqual(applyAction(g, p0.id, { type: 'bid', amount: 2 }).ok, true);
  assert.strictEqual(g.phase, 'flip');
  // 不能先翻 p1
  assert.strictEqual(applyAction(g, p0.id, { type: 'flip', targetId: p1.id }).ok, false);
  // 必须先翻自己
  assert.strictEqual(applyAction(g, p0.id, { type: 'flip', targetId: p0.id }).ok, true);
  assert.strictEqual(applyAction(g, p0.id, { type: 'flip', targetId: p1.id }).ok, true);
  assert.strictEqual(p0.score, 1);
  assert.strictEqual(g.phase, 'round_end');
}

// 1b. 官方规则：踩中对手骷髅时，下轮由该骷髅主人先手！
{
  const g = createInitialGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]);
  const [p0, p1, p2] = g.players;
  assert.strictEqual(applyAction(g, p0.id, { type: 'place', discType: 'flower' }).ok, true);
  assert.strictEqual(applyAction(g, p1.id, { type: 'place', discType: 'flower' }).ok, true);
  assert.strictEqual(applyAction(g, p2.id, { type: 'place', discType: 'skull' }).ok, true);
  assert.strictEqual(applyAction(g, p0.id, { type: 'bid', amount: 3 }).ok, true);
  assert.strictEqual(applyAction(g, p0.id, { type: 'flip', targetId: p0.id }).ok, true);
  assert.strictEqual(applyAction(g, p0.id, { type: 'flip', targetId: p2.id }).ok, true);
  assert.strictEqual(g.phase, 'round_end');
  assert.strictEqual(g.nextStarterIndex, 2, '踩中对手骷髅后下轮必须由骷髅主人 p2 先手');
}

// 2. 50 场 2–6 人 AI 全仿真
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4, 5, 6][i % 5];
  const g = createInitialGame(Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `AI${k}`, isAI: true })));
  let steps = 0;
  while (g.phase !== 'finished' && steps < 800) {
    if (g.phase === 'round_end') {
      assert.strictEqual(applyAction(g, 'sys', { type: 'next_round' }).ok, true);
    } else if (g.phase === 'setup') {
      for (const p of g.players) {
        if (p.alive && p.stack.length === 0) {
          const act = chooseSkullAIAction(g, p);
          assert.strictEqual(applyAction(g, p.id, act).ok, true);
        }
      }
    } else {
      const active = g.players[g.currentPlayerIndex];
      const act = chooseSkullAIAction(g, active);
      assert.ok(act, `Skull game ${i} step ${steps} null AI action`);
      const r = applyAction(g, active.id, act);
      assert.strictEqual(r.ok, true, r.error);
    }
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `Skull game ${i} did not finish`);
  assert.ok(g.winners.length >= 1);
}

console.log('ALL SKULL TESTS PASSED: own-stack-first, hidden discs & 50 AI games.');
