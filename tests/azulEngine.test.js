'use strict';

const assert = require('assert');
const { createInitialGame, applyAction, scorePlacedTile, canPlaceOnLine } = require('../src/azulEngine');
const { chooseAzulAIAction } = require('../src/azulAI');

// 1. 计分连线单元测试
{
  const wall = Array.from({ length: 5 }, () => Array(5).fill(false));
  wall[0][0] = true;
  assert.strictEqual(scorePlacedTile(wall, 0, 0), 1, '孤立格应为 1 分');
  wall[0][1] = true;
  assert.strictEqual(scorePlacedTile(wall, 0, 1), 2, '横连 2 格应为 2 分');
  wall[1][1] = true;
  assert.strictEqual(scorePlacedTile(wall, 1, 1), 2, '竖连 2 格应为 2 分');
  wall[1][0] = true;
  // (1,0) 横连 2 + 竖连 2 = 4 分
  assert.strictEqual(scorePlacedTile(wall, 1, 0), 4, '横2竖2交叉格应为 4 分');
}

// 2. 图案行合法性校验
{
  const g = createInitialGame([{ id: 'a', name: 'A', isAI: false }, { id: 'b', name: 'B', isAI: false }]);
  assert.strictEqual(g.factories.length, 5, '2人局应有5个工坊');
  const p = g.players[0];
  p.wall[0][0] = true; // 第 0 行已贴 blue
  assert.strictEqual(canPlaceOnLine(p, 0, 'blue'), false);
  assert.strictEqual(canPlaceOnLine(p, 0, 'red'), true);
}

// 3. 50 场 2–4 人 AI 全仿真 + 瓷砖守恒
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4][i % 3];
  const g = createInitialGame(Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `AI${k}`, isAI: true })));
  let steps = 0;
  while (g.phase !== 'finished' && steps < 600) {
    const active = g.players[g.currentPlayerIndex];
    const act = chooseAzulAIAction(g, active);
    assert.ok(act, `Azul game ${i} step ${steps} null action`);
    const r = applyAction(g, active.id, act);
    assert.strictEqual(r.ok, true, r.error);
    // 校验 100 块瓷砖守恒
    const inBag = g.bag.length;
    const inLid = g.lid.length;
    const inFac = g.factories.reduce((s, f) => s + f.length, 0);
    const inCenter = g.center.length;
    const onBoards = g.players.reduce((s, p) => {
      const l = p.lines.reduce((x, ln) => x + ln.count, 0);
      const w = p.wall.reduce((x, row) => x + row.filter(Boolean).length, 0);
      const fl = p.floor.filter((t) => t !== 'first').length;
      return s + l + w + fl;
    }, 0);
    assert.strictEqual(inBag + inLid + inFac + inCenter + onBoards, 100, `瓷砖总量不守恒 at game ${i} step ${steps}`);
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `Azul game ${i} did not finish`);
  assert.ok(g.winners.length >= 1);
}

console.log('ALL AZUL TESTS PASSED: line scoring, wall constraint, 100-tile conservation & 50 AI games.');
