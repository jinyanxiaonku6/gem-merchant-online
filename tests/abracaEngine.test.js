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

// 2b. 官方规则：喊错「1 古代巨龙」扣 1–3 血；自爆阵亡时阵亡者 0 分（含秘密石归零）、存活者各 +1 分
{
  const g = createInitialGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]);
  const [p0, p1, p2] = g.players;
  p0.hand = [{ id: 's1', value: 8 }, { id: 's2', value: 8 }];
  p0.hp = 1;
  p0.secretCount = 2; // 阵亡后秘密石不可计分！
  p1.secretCount = 1;
  assert.strictEqual(applyAction(g, p0.id, { type: 'cast', spellValue: 1 }).ok, true);
  assert.strictEqual(p0.hp, 0, '喊错巨龙扣 1-3 血应致死');
  assert.strictEqual(p0.score, 0, '阵亡者本局 0 分（含秘密石归零）');
  assert.strictEqual(p1.score, 2, '自爆阵亡无击杀+3，存活者 p1 得 1 基础 + 1 秘密石 = 2 分');
  assert.strictEqual(p2.score, 1, '存活者 p2 得 1 基础分');
}

// 3. 50 场 2–5 人全 AI 仿真
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4, 5][i % 4];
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
