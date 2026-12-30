'use strict';

const assert = require('assert');
const {
  BOARD_TOPOLOGY,
  EXPLORER_VALUES,
  TERRAIN_DECK_SPEC,
  hexId,
} = require('../src/surviveData');
const {
  createInitialGame,
  applyAction,
  sanitizeStateForPlayer,
  getSinkableTerrain,
  getSinkableHexIds,
} = require('../src/surviveEngine');
const { chooseSurviveAIAction } = require('../src/surviveAI');

// 1. 棋盘拓扑与配件配比校验
assert.strictEqual(BOARD_TOPOLOGY.landIds.length, 40, '亚特兰蒂斯岛屿应正好 40 格');
assert.strictEqual(BOARD_TOPOLOGY.safeIds.length, 4, '应有 4 座四角安全岛');
assert.strictEqual(TERRAIN_DECK_SPEC.beach.length, 16, '沙滩 16 块');
assert.strictEqual(TERRAIN_DECK_SPEC.forest.length, 16, '森林 16 块');
assert.strictEqual(TERRAIN_DECK_SPEC.mountain.length, 8, '山脉 8 块');
assert.strictEqual(TERRAIN_DECK_SPEC.mountain.filter((x) => x === 'volcano').length, 1, '山脉必含 1 块火山');
assert.strictEqual(EXPLORER_VALUES.reduce((a, b) => a + b, 0), 28, '每人 10 名探险者总分 28');

// 2. 状态脱敏校验（隐藏未翻岛屿背面 + 隐藏对手探险者分值）
{
  const g = createInitialGame([
    { id: 'p1', name: '探险家A', isAI: false },
    { id: 'p2', name: '探险家B', isAI: false },
  ]);
  const v1 = sanitizeStateForPlayer(g, 'p1');
  assert.strictEqual(Object.keys(v1.tiles).length, 40);
  for (const t of Object.values(v1.tiles)) {
    assert.strictEqual(t.effectId, undefined, '未翻岛屿背面效果绝不能泄露给客户端');
  }
  const myExps = v1.explorers.filter((e) => e.ownerId === 'p1');
  const oppExps = v1.explorers.filter((e) => e.ownerId === 'p2');
  assert.strictEqual(myExps.every((e) => e.value >= 1 && e.value <= 6), true, '自己可见己方探险者分值');
  assert.strictEqual(oppExps.every((e) => e.value === null), true, '对手探险者分值必须隐藏');
}

// 3. 严格沉岛顺序（沙滩 -> 森林 -> 山脉）+ 火山立刻终局校验
{
  const g = createInitialGame([
    { id: 'p1', name: 'A', isAI: false },
    { id: 'p2', name: 'B', isAI: false },
  ]);
  const activeId = g.players[0].id;
  // 跳过移动直接进入沉岛
  assert.strictEqual(applyAction(g, activeId, { type: 'end_move' }).ok, true);
  assert.strictEqual(g.phase, 'sink');
  assert.strictEqual(getSinkableTerrain(g), 'beach');

  // 试图在有沙滩时沉没山脉 -> 必须拒绝
  const mountainHex = Object.keys(g.tiles).find((h) => g.tiles[h].terrain === 'mountain');
  const badRes = applyAction(g, activeId, { type: 'sink_tile', hexId: mountainHex });
  assert.strictEqual(badRes.ok, false, '有沙滩时不能越级沉没山脉');

  // 模拟清空沙滩与森林，仅剩含火山的山脉 -> 翻出火山立即终局！
  for (const h of Object.keys(g.tiles)) {
    if (g.tiles[h].effectId !== 'volcano') delete g.tiles[h];
  }
  const volcanoHex = Object.keys(g.tiles)[0];
  assert.strictEqual(getSinkableTerrain(g), 'mountain');
  assert.deepStrictEqual(getSinkableHexIds(g), [volcanoHex]);
  // 给 p1 设 1 名已获救 6 分探险者
  const e6 = g.explorers.find((e) => e.ownerId === 'p1' && e.value === 6);
  e6.status = 'rescued';
  e6.hexId = hexId(0, 0);

  assert.strictEqual(applyAction(g, activeId, { type: 'sink_tile', hexId: volcanoHex }).ok, true);
  assert.strictEqual(g.phase, 'finished', '翻出火山必须立刻终局');
  assert.strictEqual(g.winners[0].id, 'p1');
  assert.strictEqual(g.winners[0].score, 6);
}

// 4. 船只控制权 + 鲨鱼/鲸鱼/海蛇交互校验
{
  const g = createInitialGame([
    { id: 'p1', name: 'A', isAI: false },
    { id: 'p2', name: 'B', isAI: false },
  ]);
  const seaA = hexId(1, 2);
  const seaB = hexId(1, 3);
  g.boats = [{ id: 'test_b', hexId: seaA }];
  g.creatures = [{ id: 'test_w', type: 'whale', hexId: seaB }];
  const eA = g.explorers.find((e) => e.ownerId === g.players[0].id);
  eA.status = 'boat';
  eA.hexId = seaA;
  eA.boatId = 'test_b';

  // p1 开船撞鲸鱼 -> 船毁人落水（不死！）
  const res = applyAction(g, g.players[0].id, { type: 'move_boat', boatId: 'test_b', toHexId: seaB });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(g.boats.length, 0, '鲸鱼应撞翻船只');
  assert.strictEqual(eA.status, 'swimmer', '鲸鱼撞船后探险者落水但不死');
}

// 5. 50 场 2–4 人全 AI 完整仿真（验证零死锁、零非法指令、必能正常完赛）
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4][i % 3];
  const g = createInitialGame(
    Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `探险AI${k}`, isAI: true }))
  );
  let steps = 0;
  while (g.phase !== 'finished' && steps < 900) {
    const active = g.players[g.currentPlayerIndex];
    const act = chooseSurviveAIAction(g, active);
    assert.ok(act, `Survive game ${i} step ${steps} phase ${g.phase} returned null`);
    const r = applyAction(g, active.id, act);
    assert.strictEqual(r.ok, true, `Survive game ${i} step ${steps} phase ${g.phase} error: ${r.error} act=${JSON.stringify(act)}`);
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `Survive game ${i} did not finish within 900 steps (tiles left=${Object.keys(g.tiles).length})`);
  assert.ok(g.winners.length >= 1, '必须产生获胜者');
  assert.ok(g.rankings.length === n, '排名人数正确');
}

console.log('ALL SURVIVE TESTS PASSED: 40-hex Atlantis, secret values, terrain sink order, monster rules & 50 AI games.');
