'use strict';

const assert = require('assert');
const {
  BOARD_TOPOLOGY,
  EXPLORER_VALUES,
  TERRAIN_DECK_SPEC,
  hexId,
  hexDistanceAxial,
} = require('../src/surviveData');
const {
  createInitialGame,
  applyAction,
  sanitizeStateForPlayer,
  getSinkableTerrain,
  getSinkableHexIds,
  canControlBoat,
} = require('../src/surviveEngine');
const { chooseSurviveAIAction } = require('../src/surviveAI');

// 1. 13×13 远洋棋盘拓扑与对称 5 格海距校验
assert.strictEqual(BOARD_TOPOLOGY.landIds.length, 40, '亚特兰蒂斯岛屿应正好 40 格');
assert.strictEqual(BOARD_TOPOLOGY.safeIds.length, 4, '应有 4 座四角安全岛');
assert.strictEqual(Object.keys(BOARD_TOPOLOGY.hexes).length, 163, '13行棋盘总计 163 格');
assert.strictEqual(TERRAIN_DECK_SPEC.beach.length, 16);
assert.strictEqual(TERRAIN_DECK_SPEC.forest.length, 16);
assert.strictEqual(TERRAIN_DECK_SPEC.mountain.length, 8);
assert.strictEqual(TERRAIN_DECK_SPEC.mountain.filter((x) => x === 'volcano').length, 1);
assert.strictEqual(EXPLORER_VALUES.reduce((a, b) => a + b, 0), 28);
// 验证外围岛屿至最近四角安全岛的距离为 5 格
assert.strictEqual(hexDistanceAxial(BOARD_TOPOLOGY.hexes['3_4'], BOARD_TOPOLOGY.hexes['0_0']), 5, '西北角应为 5 格海距');
assert.strictEqual(hexDistanceAxial(BOARD_TOPOLOGY.hexes['9_4'], BOARD_TOPOLOGY.hexes['12_0']), 5, '东北角应为 5 格海距');
assert.strictEqual(hexDistanceAxial(BOARD_TOPOLOGY.hexes['3_8'], BOARD_TOPOLOGY.hexes['0_12']), 5, '西南角应为 5 格海距');
assert.strictEqual(hexDistanceAxial(BOARD_TOPOLOGY.hexes['9_8'], BOARD_TOPOLOGY.hexes['12_12']), 5, '东南角应为 5 格海距');

// 2. 官方开局布放 + 落子后全员严格暗分校验
{
  const g = createInitialGame([
    { id: 'p1', name: '探险家A', isAI: false },
    { id: 'p2', name: '探险家B', isAI: false },
  ]);
  assert.strictEqual(g.phase, 'setup_explorers', '开局必须进入轮流布放探险者阶段');
  const firstId = g.players[0].id;
  const v0 = sanitizeStateForPlayer(g, firstId);
  assert.strictEqual(v0.players[0].unplacedValues.length, 10, '自己可见待放分值池');
  assert.strictEqual(v0.players[1].unplacedValues.length, 0, '对手待放池不可见');

  // 放置 1 个 6 分探险者到空地 -> 落子后连自己也不能再偷看该探险者分值！
  const h = v0.setupHexes[0];
  assert.strictEqual(applyAction(g, firstId, { type: 'place_explorer', value: 6, hexId: h }).ok, true);
  const vAfter = sanitizeStateForPlayer(g, firstId);
  assert.strictEqual(vAfter.explorers[0].value, null, '官方暗分规则：探险者落子后本人亦不可再偷看分值');
  for (const t of Object.values(vAfter.tiles)) {
    assert.strictEqual(t.effectId, undefined, '未翻岛屿背面不可泄露');
  }
}

// 3. 空船可由任意人划动 + 自动防鲨护盾 + 火山终局揭晓分值
{
  const g = createInitialGame([
    { id: 'p1', name: 'A', isAI: false },
    { id: 'p2', name: 'B', isAI: false },
  ]);
  // 快速完成布放
  while (g.phase === 'setup_explorers' || g.phase === 'setup_boats') {
    const act = chooseSurviveAIAction(g, g.players[g.currentPlayerIndex]);
    assert.strictEqual(applyAction(g, g.players[g.currentPlayerIndex].id, act).ok, true);
  }
  assert.strictEqual(g.phase, 'move', '布放完毕应进入正式移动阶段');
  // 验证空船任何人可控
  assert.strictEqual(canControlBoat(g, g.players[0].id, g.boats[0].id), true, '官方规则：空船任何人可划动');

  // 验证屠鲨防具自动防御
  const pActive = g.players[0];
  const pOpp = g.players[1];
  const seaTarget = hexId(1, 2);
  pOpp.handTiles.push({ id: 'def1', effectId: 'def_shark' });
  const oppExp = g.explorers.find((e) => e.ownerId === pOpp.id);
  oppExp.status = 'swimmer';
  oppExp.hexId = seaTarget;
  const shark = { id: 'sh_test', type: 'shark', hexId: hexId(2, 2) };
  g.creatures.push(shark);
  g.phase = 'creature';
  g.dieResult = 'shark';
  assert.strictEqual(applyAction(g, pActive.id, { type: 'move_creature', creatureId: 'sh_test', toHexId: seaTarget }).ok, true);
  assert.strictEqual(oppExp.status, 'swimmer', '屠鲨防具应救下游泳者');
  assert.strictEqual(g.creatures.some((c) => c.id === 'sh_test'), false, '屠鲨防具应消灭进攻鲨鱼');

  // 火山爆发立刻终局并公开全员分值
  for (const h of Object.keys(g.tiles)) {
    if (g.tiles[h].effectId !== 'volcano') delete g.tiles[h];
  }
  const volcanoHex = Object.keys(g.tiles)[0];
  g.phase = 'sink';
  const curId = g.players[g.currentPlayerIndex].id;
  assert.strictEqual(getSinkableTerrain(g), 'mountain');
  assert.deepStrictEqual(getSinkableHexIds(g), [volcanoHex]);
  assert.strictEqual(applyAction(g, curId, { type: 'sink_tile', hexId: volcanoHex }).ok, true);
  assert.strictEqual(g.phase, 'finished', '翻出火山必须立刻终局');
  const vEnd = sanitizeStateForPlayer(g, pActive.id);
  assert.strictEqual(vEnd.explorers.every((e) => e.value >= 1 && e.value <= 6), true, '终局后必须揭晓所有探险者真实分值');
}

// 4. 50 场 2–4 人完整仿真（含官方逐一布放探险者 + 布放船只 + 全程逃生直至火山/全员完赛）
for (let i = 0; i < 50; i++) {
  const n = [2, 3, 4][i % 3];
  const g = createInitialGame(
    Array.from({ length: n }, (_, k) => ({ id: `ai${k}`, name: `探险AI${k}`, isAI: true }))
  );
  let steps = 0;
  while (g.phase !== 'finished' && steps < 1100) {
    const active = g.players[g.currentPlayerIndex];
    const act = chooseSurviveAIAction(g, active);
    assert.ok(act, `Survive game ${i} step ${steps} phase ${g.phase} returned null`);
    const r = applyAction(g, active.id, act);
    assert.strictEqual(r.ok, true, `Survive game ${i} step ${steps} phase ${g.phase} error: ${r.error} act=${JSON.stringify(act)}`);
    steps++;
  }
  assert.strictEqual(g.phase, 'finished', `Survive game ${i} did not finish within 1100 steps`);
  assert.ok(g.winners.length >= 1);
  assert.strictEqual(g.rankings.length, n);
}

console.log('ALL SURVIVE TESTS PASSED: 163-hex 5-step official map, manual setup, true blind values, empty boat, defense tiles & 50 AI games.');
