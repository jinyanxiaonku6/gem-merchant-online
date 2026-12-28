'use strict';

const assert = require('assert');
const { GEM_COLORS, ALL_TOKEN_COLORS } = require('../src/gameData');
const {
  createInitialGame,
  applyAction,
  totalTokens,
  getScore,
  sanitizeStateForPlayer,
} = require('../src/gameEngine');
const { chooseAIAction } = require('../src/ai');

function assertConservation(game, playerCount) {
  const expectedPerColor = playerCount === 2 ? 4 : playerCount === 3 ? 5 : 7;
  for (const c of GEM_COLORS) {
    const sum = game.bank[c] + game.players.reduce((s, p) => s + p.tokens[c], 0);
    assert.strictEqual(sum, expectedPerColor, `宝石 ${c} 总数不守恒: ${sum} vs ${expectedPerColor}`);
  }
  const goldSum = game.bank.gold + game.players.reduce((s, p) => s + p.tokens.gold, 0);
  assert.strictEqual(goldSum, 5, `黄金总数不守恒: ${goldSum}`);

  const totalCards =
    game.decks[1].length +
    game.decks[2].length +
    game.decks[3].length +
    game.board[1].length +
    game.board[2].length +
    game.board[3].length +
    game.players.reduce((s, p) => s + p.cards.length + p.reserved.length, 0);
  assert.strictEqual(totalCards, 90, `发展卡总数不守恒: ${totalCards}`);

  const totalNobles =
    game.nobles.length + game.players.reduce((s, p) => s + p.nobles.length, 0);
  assert.strictEqual(totalNobles, playerCount + 1, `贵族总数不守恒: ${totalNobles}`);
}

// 1. 初始状态与筹码数量检查
for (const [count, expectedGem] of [[2, 4], [3, 5], [4, 7]]) {
  const input = Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `P${i}`,
    isAI: false,
  }));
  const g = createInitialGame(input);
  assert.strictEqual(g.nobles.length, count + 1);
  assert.strictEqual(g.bank.white, expectedGem);
  assert.strictEqual(g.bank.gold, 5);
  assert.strictEqual(g.board[1].length, 4);
  assert.strictEqual(g.board[2].length, 4);
  assert.strictEqual(g.board[3].length, 4);
  assertConservation(g, count);
}

// 2. 规则边界：拿 2 个同色需 >= 4
{
  const g = createInitialGame([
    { id: 'a', name: 'A', isAI: false },
    { id: 'b', name: 'B', isAI: false },
  ]);
  const first = g.players[0].id;
  g.bank.red = 3;
  const bad = applyAction(g, first, { type: 'take_same', color: 'red' });
  assert.strictEqual(bad.ok, false, '堆里只有3个红宝石时应禁止拿2个同色');
  const ok = applyAction(g, first, { type: 'take_same', color: 'blue' });
  assert.strictEqual(ok.ok, true, '堆里有4个蓝宝石时应允许拿2个同色');
  assert.strictEqual(g.bank.blue, 2);
}

// 3. 规则边界：超 10 枚筹码必须退回 & 盲抽卡脱敏
{
  const g = createInitialGame([
    { id: 'a', name: 'A', isAI: false },
    { id: 'b', name: 'B', isAI: false },
  ]);
  const p0 = g.players[0];
  const p1 = g.players[1];
  p0.tokens = { white: 2, blue: 2, green: 2, red: 2, black: 1, gold: 0 };
  g.bank.white = 2; g.bank.blue = 2; g.bank.green = 2; g.bank.red = 2; g.bank.black = 3;
  const r1 = applyAction(g, p0.id, { type: 'take_different', colors: ['white', 'blue', 'green'] });
  assert.strictEqual(r1.ok, true);
  assert.strictEqual(g.phase, 'return_tokens');
  assert.strictEqual(g.pendingReturnCount, 2);
  // 不可直接结束或再次拿筹码
  const rBad = applyAction(g, p0.id, { type: 'take_same', color: 'black' });
  assert.strictEqual(rBad.ok, false);
  // 退回 2 枚黑/白
  const r2 = applyAction(g, p0.id, {
    type: 'return_tokens',
    tokens: { white: 1, blue: 0, green: 0, red: 0, black: 1, gold: 0 },
  });
  assert.strictEqual(r2.ok, true);
  assert.strictEqual(totalTokens(p0.tokens), 10);
  assert.strictEqual(g.currentPlayerIndex, 1);

  // 盲抽卡脱敏检查
  const r3 = applyAction(g, p1.id, { type: 'reserve_deck', level: 2 });
  assert.strictEqual(r3.ok, true);
  const viewSelf = sanitizeStateForPlayer(g, p1.id);
  const viewOther = sanitizeStateForPlayer(g, p0.id);
  const selfRes = viewSelf.players.find((x) => x.id === p1.id).reserved[0];
  const otherRes = viewOther.players.find((x) => x.id === p1.id).reserved[0];
  assert.ok(selfRes.cost, '本人应能看到盲抽卡费用');
  assert.strictEqual(otherRes.hidden, true, '对手不应看到盲抽卡细节');
  assert.strictEqual(otherRes.cost, undefined, '对手视图应移除盲抽卡 cost');
}

// 4. 规则边界：多贵族同时达标只能选 1 位
{
  const g = createInitialGame([
    { id: 'a', name: 'A', isAI: false },
    { id: 'b', name: 'B', isAI: false },
  ]);
  const p0 = g.players[0];
  // 给 p0 放 4 白 4 蓝 4 绿 4 红 4 黑 0分卡
  for (const c of GEM_COLORS) {
    for (let i = 0; i < 4; i++) {
      p0.cards.push({ id: `mock_${c}_${i}`, level: 1, bonus: c, points: 0, cost: {} });
    }
  }
  const r = applyAction(g, p0.id, { type: 'take_different', colors: ['white', 'blue', 'green'] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(g.phase, 'choose_noble');
  assert.ok(g.pendingNobleIds.length >= 2);
  const pickId = g.pendingNobleIds[0];
  const r2 = applyAction(g, p0.id, { type: 'choose_noble', nobleId: pickId });
  assert.strictEqual(r2.ok, true);
  assert.strictEqual(p0.nobles.length, 1);
  assert.strictEqual(getScore(p0), 3);
}

// 5. 50 场 2–4 人全 AI 仿真对局压力测试
for (let gameIdx = 0; gameIdx < 50; gameIdx++) {
  const count = [2, 3, 4][gameIdx % 3];
  const players = Array.from({ length: count }, (_, i) => ({
    id: `ai_${i}`,
    name: `AI_${i}`,
    isAI: true,
  }));
  const g = createInitialGame(players);
  let steps = 0;
  while (g.phase !== 'finished' && steps < 400) {
    const active = g.players[g.currentPlayerIndex];
    const action = chooseAIAction(g, active);
    assert.ok(action, `第 ${gameIdx} 局步骤 ${steps} AI 返回了空动作`);
    const res = applyAction(g, active.id, action);
    assert.strictEqual(res.ok, true, `第 ${gameIdx} 局动作被拒: ${res.error} ${JSON.stringify(action)}`);
    assertConservation(g, count);
    if (g.phase === 'action') {
      assert.ok(totalTokens(active.tokens) <= 10, '行动后筹码不得超过 10');
    }
    steps += 1;
  }
  assert.strictEqual(g.phase, 'finished', `第 ${gameIdx} 局未在 400 步内正常完赛`);
  assert.ok(g.winners.length >= 1, '终局必须至少有 1 位冠军');
  assert.ok(g.rankings[0].score >= 15, `冠军分数应 >= 15，实际为 ${g.rankings[0].score}`);
}

console.log('ALL TESTS PASSED: rules, edge cases, conservation & 50 AI games verified.');
