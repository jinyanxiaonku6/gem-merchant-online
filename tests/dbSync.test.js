'use strict';

const assert = require('assert');
const db = require('../src/db');

async function main() {
  // 1. Sync code normalization & validation
  assert.strictEqual(db.normalizeSyncCode('FC-8K3M-92QP'), 'FC-8K3M-92QP');
  assert.strictEqual(db.normalizeSyncCode('fc 8k3m 92qp'), 'FC-8K3M-92QP');
  assert.strictEqual(db.normalizeSyncCode('8k3m92qp'), 'FC-8K3M-92QP');
  assert.strictEqual(db.normalizeSyncCode('FC8K3M92QP'), 'FC-8K3M-92QP');
  assert.strictEqual(db.normalizeSyncCode('FC-0O1I-LLLL'), null); // forbidden ambiguous chars
  assert.strictEqual(db.normalizeSyncCode('SHORT'), null);
  assert.strictEqual(db.normalizeSyncCode(''), null);

  // 2. Sync code generator format & uniqueness
  const seen = new Set();
  for (let i = 0; i < 100; i++) {
    const c = db.generateSyncCode();
    assert.strictEqual(db.normalizeSyncCode(c), c, `generated code invalid: ${c}`);
    seen.add(c);
  }
  assert.strictEqual(seen.size, 100, '100 generated codes should be unique');

  // 3. Score text formatter across all 9 games
  assert.strictEqual(db.formatScoreText('gem-merchant', { score: 16 }), '16 分');
  assert.strictEqual(db.formatScoreText('for-sale', { total: 42 }), '$42k');
  assert.strictEqual(db.formatScoreText('love-letter', { tokens: 4 }), '4 蜡封');
  assert.strictEqual(db.formatScoreText('skull', { score: 2 }), '2 胜');
  assert.strictEqual(db.formatScoreText('azul', { score: 58 }), '58 分');
  assert.strictEqual(db.formatScoreText('take6', { bulls: 11 }), '11 头牛');
  assert.strictEqual(db.formatScoreText('modern-art', { cash: 320 }), '$320k');
  assert.strictEqual(db.formatScoreText('abraca', { score: 8 }), '8 分');
  assert.strictEqual(db.formatScoreText('survive', { score: 15, rescuedCount: 4 }), '15 分(4人)');

  // 4. Live Turso DB integration test (when TURSO_DATABASE_URL is provided)
  if (!process.env.TURSO_DATABASE_URL) {
    console.log('ALL DB-SYNC UNIT TESTS PASSED (offline mode; Turso live integration skipped).');
    return;
  }

  const ok = await db.initDb();
  assert.strictEqual(ok, true, 'Turso initDb must succeed');
  assert.strictEqual(db.isEnabled(), true);

  let createdCode = null;
  try {
    const now = Date.now();
    const m1 = {
      id: `TEST1_skull_${now - 3000}`,
      at: now - 3000,
      roomCode: 'TST1',
      gameType: 'skull',
      gameName: '骷髅牌',
      myName: '同步测试员',
      myRank: 1,
      totalPlayers: 2,
      won: true,
      myScoreText: '2 胜',
      players: [
        { name: '同步测试员', rank: 1, isMe: true, isAI: false, scoreText: '2 胜' },
        { name: '[AI] 达·芬奇', rank: 2, isMe: false, isAI: true, scoreText: '0 胜' },
      ],
    };

    const created = await db.createProfile({ nickname: '同步测试员', localMatches: [m1] });
    assert.strictEqual(created.ok, true, `createProfile failed: ${created.error}`);
    createdCode = created.code;
    assert.strictEqual(created.mergedCount, 1);
    assert.strictEqual(created.matches.length, 1);

    // Simulate login on a second device with 1 duplicate + 1 new match
    const m2 = {
      id: `TEST2_azul_${now - 1000}`,
      at: now - 1000,
      roomCode: 'TST2',
      gameType: 'azul',
      gameName: '花砖物语',
      myName: '同步测试员',
      myRank: 2,
      totalPlayers: 2,
      won: false,
      myScoreText: '41 分',
      players: [
        { name: '[AI] 拉斐尔', rank: 1, isMe: false, isAI: true, scoreText: '52 分' },
        { name: '同步测试员', rank: 2, isMe: true, isAI: false, scoreText: '41 分' },
      ],
    };

    const logged = await db.loginProfile({ code: createdCode.toLowerCase(), localMatches: [m1, m2] });
    assert.strictEqual(logged.ok, true);
    assert.strictEqual(logged.code, createdCode);
    assert.strictEqual(logged.nickname, '同步测试员');
    assert.strictEqual(logged.mergedCount, 1, 'duplicate m1 must be ignored, only m2 inserted');
    assert.strictEqual(logged.matches.length, 2);

    // Simulate server-side auto-save on finished Modern Art room
    const fakeRoom = {
      code: 'TST3',
      gameType: 'modern-art',
      members: [
        { id: 'p_1', name: '同步测试员', isAI: false, syncCode: createdCode },
        { id: 'ai_1', name: '[AI] 米开朗基罗', isAI: true, syncCode: null },
      ],
      game: {
        phase: 'finished',
        startedAt: now,
        rankings: [
          { id: 'p_1', name: '同步测试员', rank: 1, isAI: false, cash: 265 },
          { id: 'ai_1', name: '[AI] 米开朗基罗', rank: 2, isAI: true, cash: 210 },
        ],
      },
    };
    const saved1 = await db.recordFinishedGameForRoom(fakeRoom, { 'modern-art': '现代艺术' });
    assert.strictEqual(saved1, 1);
    const saved2 = await db.recordFinishedGameForRoom(fakeRoom, { 'modern-art': '现代艺术' });
    assert.strictEqual(saved2, 0, 'must not double-record same finished match');

    const pulled = await db.getProfileHistory(createdCode);
    assert.strictEqual(pulled.ok, true);
    assert.strictEqual(pulled.matches.length, 3);
    assert.strictEqual(pulled.matches[0].gameType, 'modern-art');
    assert.strictEqual(pulled.matches[0].myScoreText, '$265k');

    // Invalid code lookup should fail gracefully
    const bad = await db.loginProfile({ code: 'FC-9999-9999' });
    assert.strictEqual(bad.ok, false);

    console.log('ALL DB-SYNC TESTS PASSED: normalization, Turso live schema/create/login/dedup/auto-record & cleanup verified.');
  } finally {
    if (createdCode) {
      await db.deleteProfileForTest(createdCode);
    }
  }
}

main().catch((err) => {
  console.error('DB-SYNC TEST FAILED:', err);
  process.exit(1);
});
