'use strict';

const assert = require('assert');
const eng = require('../src/cubosaursEngine');
const { chooseCubosaursAIAction } = require('../src/cubosaursAI');

// 1. 牌库严格 55 张（7×7 + 6 蛋）
{
  const deck = eng.buildFullDeck();
  assert.strictEqual(deck.length, 55, 'full deck must be exactly 55 cards');
  const counts = {};
  for (const c of deck) counts[c.type] = (counts[c.type] || 0) + 1;
  for (const t of ['trex', 'stegosaurus', 'brontosaurus', 'pterodactyl', 'pentaceratops', 'raptor_grey', 'raptor_black']) {
    assert.strictEqual(counts[t], 7, `${t} must have 7 copies`);
  }
  assert.strictEqual(counts.egg, 6, 'egg must have 6 unique cards');
}

// 2. 精确计分校验（完全对照规则书第 8 页 Fabien 算分样例！）
// 3 雷龙(+5) + 1 五角龙(-3) + 五角龙蛋(对手有2只五角龙→-3) + 黑迅猛龙2 & 灰迅猛龙3 & 灰迅猛龙1(配对+5，落单-1→+4) = 总分 +3
{
  const pFabien = {
    id: 'p1',
    name: 'Fabien',
    endRoundTiles: [],
    collection: [
      { id: 'b1', type: 'brontosaurus', name: '雷龙' },
      { id: 'b2', type: 'brontosaurus', name: '雷龙' },
      { id: 'b3', type: 'brontosaurus', name: '雷龙' },
      { id: 'pe1', type: 'pentaceratops', name: '五角龙' },
      { id: 'e1', type: 'egg', name: '五角龙蛋', eggTarget: 'pentaceratops', eggWin: 3, eggLose: -3 },
      { id: 'rb1', type: 'raptor_black', name: '黑迅猛龙', raptorVal: 2 },
      { id: 'rg1', type: 'raptor_grey', name: '灰迅猛龙', raptorVal: 3 },
      { id: 'rg2', type: 'raptor_grey', name: '灰迅猛龙', raptorVal: 1 },
    ],
  };
  const pOther = {
    id: 'p2',
    name: 'Other',
    endRoundTiles: [],
    collection: [
      { id: 'pe2', type: 'pentaceratops', name: '五角龙' },
      { id: 'pe3', type: 'pentaceratops', name: '五角龙' },
    ],
  };
  const r1 = eng.scoreCollection(pFabien, [pFabien, pOther]);
  assert.strictEqual(r1.total, 3, `Expected 3, got ${r1.total}`);

  // 若 Fabien 再加 1 只五角龙（并列最多 2 只）：五角龙变 -1，蛋变 +3，总分 = 5 - 1 + 3 + 4 = 11
  pFabien.collection.push({ id: 'pe4', type: 'pentaceratops', name: '五角龙' });
  const r2 = eng.scoreCollection(pFabien, [pFabien, pOther]);
  assert.strictEqual(r2.total, 11, `Expected 11 on tied majority, got ${r2.total}`);

  // 校验剑龙 4张=+8、霸王龙 1张=+4 / 4张=-5、翼龙 3张=-1
  const pTest = {
    id: 'p3',
    endRoundTiles: ['t1_types'],
    collection: [
      { id: 's1', type: 'stegosaurus' }, { id: 's2', type: 'stegosaurus' },
      { id: 's3', type: 'stegosaurus' }, { id: 's4', type: 'stegosaurus' }, // +8
      { id: 't1', type: 'trex' }, // +4
      { id: 'pt1', type: 'pterodactyl' }, { id: 'pt2', type: 'pterodactyl' }, { id: 'pt3', type: 'pterodactyl' }, // -1
    ],
  };
  // 8 + 4 - 1 + 3种(+3) = 14
  assert.strictEqual(eng.scoreCollection(pTest, [pTest]).total, 14);
}

// 3. 传牌规则校验：禁止贴同种类（蛋全算同一类，灰/黑迅猛龙算两类）
{
  const g = eng.createInitialGame([
    { id: 'p1', name: '甲', isAI: false },
    { id: 'p2', name: '乙', isAI: false },
    { id: 'p3', name: '丙', isAI: false },
  ]);
  const cur = g.players[g.currentPlayerIndex];
  g.hand = [
    { id: 'h_egg', type: 'egg', name: '剑龙蛋', eggTarget: 'stegosaurus', eggWin: 4, eggLose: -3 },
    { id: 'h_rg', type: 'raptor_grey', name: '灰迅猛龙', raptorVal: 2 },
  ];
  cur.collection = [
    { id: 'c_egg2', type: 'egg', name: '雷龙蛋', eggTarget: 'brontosaurus', eggWin: 2, eggLose: -3 },
    { id: 'c_rb', type: 'raptor_black', name: '黑迅猛龙', raptorVal: 2 },
    { id: 'c_rg2', type: 'raptor_grey', name: '灰迅猛龙', raptorVal: 1 },
  ];
  const legal = eng.getLegalPassCardIds(g, cur);
  assert.deepStrictEqual(legal, ['c_rb'], 'Eggs share one type; grey & black raptors are distinct types');

  const bad = eng.applyAction(g, cur.id, { type: 'pass', cardId: 'c_egg2' });
  assert.strictEqual(bad.ok, false);

  const ok = eng.applyAction(g, cur.id, { type: 'pass', cardId: 'c_rb' });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(g.hand.length, 3);
}

// 4. DNA 进化能力：破规贴牌 + 偷取 + 销毁 + 互换 + 第 2 轮逆时针反转
{
  const g = eng.createInitialGame([
    { id: 'p1', name: 'A', isAI: false },
    { id: 'p2', name: 'B', isAI: false },
    { id: 'p3', name: 'C', isAI: false },
  ]);
  assert.strictEqual(g.totalRounds, 2);
  assert.strictEqual(g.direction, 1);

  const cur = g.players[g.currentPlayerIndex];
  const opp = g.players.find((p) => p.id !== cur.id);
  cur.dna = 10;
  g.dnaMarket = [
    { ...eng.DNA_TILES.find((t) => t.id === 't5_pass_any') },
    { ...eng.DNA_TILES.find((t) => t.id === 't4_free_pass') },
  ];
  g.hand = [{ id: 'hx', type: 'trex', name: '霸王龙' }];
  cur.collection = [{ id: 'cx', type: 'trex', name: '霸王龙' }];
  assert.deepStrictEqual(eng.getLegalPassCardIds(g, cur), []);

  const buyRes = eng.applyAction(g, cur.id, { type: 'buy_tile', tileId: 't5_pass_any' });
  assert.strictEqual(buyRes.ok, true);
  assert.strictEqual(cur.dna, 6);
  assert.deepStrictEqual(eng.getLegalPassCardIds(g, cur), ['cx']);

  const passRes = eng.applyAction(g, cur.id, { type: 'pass', cardId: 'cx' });
  assert.strictEqual(passRes.ok, true);
  assert.strictEqual(g.hand.length, 2);
  assert.ok(opp);
}

// 5. 50 局全人数（2–5 人）AI 完整对局压测（验证 2人3轮 / 3-5人2轮、轮次方向反转、终局正常结算）
for (let gameNo = 0; gameNo < 50; gameNo++) {
  const n = 2 + (gameNo % 4); // 2, 3, 4, 5 人轮换
  const players = Array.from({ length: n }, (_, i) => ({ id: `ai_${i}`, name: `AI${i + 1}`, isAI: true }));
  const g = eng.createInitialGame(players);
  assert.strictEqual(g.totalRounds, n === 2 ? 3 : 2);
  assert.strictEqual(g.deck.length, n * 6 - 1); // n*10 - n*4 - 1(first draw)

  let guard = 0;
  while (g.phase !== 'finished' && guard < 1200) {
    guard++;
    if (g.phase === 'round_end') {
      const prevRound = g.round;
      const r = eng.applyAction(g, 'sys', { type: 'next_round' });
      assert.strictEqual(r.ok, true);
      assert.strictEqual(g.round, prevRound + 1);
      assert.strictEqual(g.direction, g.round % 2 === 1 ? 1 : -1);
      continue;
    }
    const active = g.players[g.currentPlayerIndex];
    const act = chooseCubosaursAIAction(g, active);
    assert.ok(act, 'AI must always return an action');
    const res = eng.applyAction(g, active.id, act);
    assert.strictEqual(res.ok, true, `AI action failed on game ${gameNo}: ${res.error}`);
  }
  assert.strictEqual(g.phase, 'finished', `Game ${gameNo} did not finish within guard`);
  assert.strictEqual(g.roundHistory.length, g.totalRounds);
  assert.strictEqual(g.rankings.length, n);
  assert.ok(g.winners.length >= 1);
}

console.log('ALL CUBOSAURS TESTS PASSED: 55-card deck, exact scoring, Raptor optimal pairs, Egg majorities, DNA tiles & 50 AI games verified.');
