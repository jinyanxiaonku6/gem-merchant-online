'use strict';

const crypto = require('crypto');
const { createClient } = require('@libsql/client/http');

// 30 个易辨识字符（排除 0/O/1/I/L 避免手机手输混淆）
const SYNC_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const SYNC_BODY_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;
const MAX_RETURN_HISTORY = 200;
const MAX_PUSH_BATCH = 150;

let client = null;
let ready = false;
let initPromise = null;

function toHttpUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  if (s.startsWith('libsql://')) return 'https://' + s.slice('libsql://'.length);
  return s;
}

function normalizeSyncCode(raw) {
  if (raw == null) return null;
  let cleaned = String(raw).trim().toUpperCase().replace(/[\s\-_]+/g, '');
  if (cleaned.startsWith('FC') && cleaned.length === 10) {
    cleaned = cleaned.slice(2);
  }
  if (!SYNC_BODY_RE.test(cleaned)) return null;
  return `FC-${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}`;
}

function generateSyncCode() {
  const bytes = crypto.randomBytes(8);
  let body = '';
  for (let i = 0; i < 8; i++) {
    body += SYNC_ALPHABET[bytes[i] % SYNC_ALPHABET.length];
  }
  return `FC-${body.slice(0, 4)}-${body.slice(4, 8)}`;
}

function sanitizeNickname(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').slice(0, 14);
}

function formatScoreText(gt, r) {
  if (gt === 'for-sale') return `$${r.total}k`;
  if (gt === 'love-letter') return `${r.tokens} 蜡封`;
  if (gt === 'skull') return `${r.score} 胜`;
  if (gt === 'azul') return `${r.score} 分`;
  if (gt === 'take6') return `${r.bulls} 头牛`;
  if (gt === 'modern-art') return `$${r.cash}k`;
  if (gt === 'abraca') return `${r.score} 分`;
  if (gt === 'survive') return `${r.score} 分(${r.rescuedCount}人)`;
  if (gt === 'cubosaurs') return `${r.score} 分`;
  return `${r.score} 分`;
}

function sanitizeMatchEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim().slice(0, 96);
  if (!id) return null;
  const playedAt = Number.isFinite(Number(raw.at)) && Number(raw.at) > 0 ? Math.floor(Number(raw.at)) : Date.now();
  const roomCode = String(raw.roomCode || '').trim().toUpperCase().slice(0, 12) || '----';
  const gameType = String(raw.gameType || 'gem-merchant').trim().slice(0, 24);
  const gameName = String(raw.gameName || gameType).trim().slice(0, 24);
  const myName = sanitizeNickname(raw.myName) || '玩家';
  const totalPlayers = Math.max(1, Math.min(12, Math.floor(Number(raw.totalPlayers) || 2)));
  const myRank = Math.max(1, Math.min(totalPlayers, Math.floor(Number(raw.myRank) || 1)));
  const won = raw.won ? 1 : (myRank === 1 ? 1 : 0);
  const myScoreText = String(raw.myScoreText || '').trim().slice(0, 32);

  const rawPlayers = Array.isArray(raw.players) ? raw.players.slice(0, 12) : [];
  const players = rawPlayers.map((p) => ({
    name: sanitizeNickname(p && p.name) || '玩家',
    rank: Math.max(1, Math.min(12, Math.floor(Number(p && p.rank) || 1))),
    isMe: Boolean(p && p.isMe),
    isAI: Boolean(p && p.isAI),
    scoreText: String((p && p.scoreText) || '').trim().slice(0, 32),
  }));

  return {
    id,
    at: playedAt,
    roomCode,
    gameType,
    gameName,
    myName,
    myRank,
    totalPlayers,
    won: Boolean(won),
    myScoreText,
    players,
  };
}

function rowToMatchEntry(row) {
  let players = [];
  try {
    const parsed = JSON.parse(row.players_json || '[]');
    if (Array.isArray(parsed)) players = parsed;
  } catch {
    players = [];
  }
  return {
    id: String(row.id),
    at: Number(row.played_at),
    roomCode: String(row.room_code),
    gameType: String(row.game_type),
    gameName: String(row.game_name),
    myName: String(row.my_name),
    myRank: Number(row.my_rank),
    totalPlayers: Number(row.total_players),
    won: Number(row.won) === 1,
    myScoreText: String(row.my_score_text),
    players,
    ownerCode: String(row.sync_code),
  };
}

async function ensureSchema(dbClient) {
  await dbClient.execute(`
    CREATE TABLE IF NOT EXISTS sync_profiles (
      code TEXT PRIMARY KEY,
      nickname TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);
  await dbClient.execute(`
    CREATE TABLE IF NOT EXISTS match_records (
      id TEXT NOT NULL,
      sync_code TEXT NOT NULL,
      played_at INTEGER NOT NULL,
      room_code TEXT NOT NULL,
      game_type TEXT NOT NULL,
      game_name TEXT NOT NULL,
      my_name TEXT NOT NULL,
      my_rank INTEGER NOT NULL,
      total_players INTEGER NOT NULL,
      won INTEGER NOT NULL,
      my_score_text TEXT NOT NULL,
      players_json TEXT NOT NULL,
      PRIMARY KEY (sync_code, id)
    )
  `);
  await dbClient.execute(`
    CREATE INDEX IF NOT EXISTS idx_match_records_code_time
    ON match_records (sync_code, played_at DESC)
  `);
}

async function initDb({ url, authToken, customClient } = {}) {
  if (customClient) {
    client = customClient;
    await ensureSchema(client);
    ready = true;
    return true;
  }
  if (ready && client) return true;
  if (initPromise) return initPromise;

  const rawUrl = url || process.env.TURSO_DATABASE_URL || '';
  const token = authToken || process.env.TURSO_AUTH_TOKEN || '';
  const httpUrl = toHttpUrl(rawUrl);

  if (!httpUrl) {
    ready = false;
    client = null;
    console.log('[DB] TURSO_DATABASE_URL not set; running in local-only history mode.');
    return false;
  }

  initPromise = (async () => {
    try {
      const c = createClient({ url: httpUrl, authToken: token || undefined });
      await ensureSchema(c);
      client = c;
      ready = true;
      console.log('[DB] Turso cloud database connected & schema ready.');
      return true;
    } catch (err) {
      client = null;
      ready = false;
      console.error('[DB] Failed to initialize Turso database:', err.message);
      return false;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

function isEnabled() {
  return Boolean(ready && client);
}

async function insertMatchesBatch(code, rawMatches) {
  if (!isEnabled() || !Array.isArray(rawMatches) || rawMatches.length === 0) return 0;
  const cleaned = [];
  const seen = new Set();
  for (const item of rawMatches) {
    if (cleaned.length >= MAX_PUSH_BATCH) break;
    const entry = sanitizeMatchEntry(item);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    cleaned.push(entry);
  }
  if (cleaned.length === 0) return 0;

  const stmts = cleaned.map((e) => ({
    sql: `
      INSERT OR IGNORE INTO match_records
      (id, sync_code, played_at, room_code, game_type, game_name, my_name, my_rank, total_players, won, my_score_text, players_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    args: [
      e.id,
      code,
      e.at,
      e.roomCode,
      e.gameType,
      e.gameName,
      e.myName,
      e.myRank,
      e.totalPlayers,
      e.won ? 1 : 0,
      e.myScoreText,
      JSON.stringify(e.players),
    ],
  }));

  const results = await client.batch(stmts, 'write');
  let inserted = 0;
  for (const r of results) {
    inserted += Number(r.rowsAffected || 0);
  }
  return inserted;
}

async function fetchMatchesForCode(code) {
  const res = await client.execute({
    sql: `
      SELECT id, sync_code, played_at, room_code, game_type, game_name,
             my_name, my_rank, total_players, won, my_score_text, players_json
      FROM match_records
      WHERE sync_code = ?
      ORDER BY played_at DESC
      LIMIT ?
    `,
    args: [code, MAX_RETURN_HISTORY],
  });
  return res.rows.map(rowToMatchEntry);
}

async function createProfile({ nickname = '', localMatches = [] } = {}) {
  if (!isEnabled()) return { ok: false, error: '云端同步服务尚未配置' };
  const cleanName = sanitizeNickname(nickname);
  const now = Date.now();

  let code = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateSyncCode();
    const res = await client.execute({
      sql: 'INSERT OR IGNORE INTO sync_profiles (code, nickname, created_at, updated_at) VALUES (?, ?, ?, ?)',
      args: [candidate, cleanName, now, now],
    });
    if (Number(res.rowsAffected || 0) === 1) {
      code = candidate;
      break;
    }
  }
  if (!code) return { ok: false, error: '生成登录码失败，请重试' };

  const mergedCount = await insertMatchesBatch(code, localMatches);
  const matches = await fetchMatchesForCode(code);
  return { ok: true, code, nickname: cleanName, matches, mergedCount };
}

async function loginProfile({ code: rawCode, nickname = '', localMatches = [] } = {}) {
  if (!isEnabled()) return { ok: false, error: '云端同步服务尚未配置' };
  const code = normalizeSyncCode(rawCode);
  if (!code) return { ok: false, error: '登录码格式不正确（示例：FC-8K3M-92QP）' };

  const found = await client.execute({
    sql: 'SELECT code, nickname FROM sync_profiles WHERE code = ?',
    args: [code],
  });
  if (!found.rows || found.rows.length === 0) {
    return { ok: false, error: '未找到该登录码，请核对拼写或重新生成' };
  }

  const existingName = String(found.rows[0].nickname || '');
  const cleanInputName = sanitizeNickname(nickname);
  const finalName = existingName || cleanInputName;

  await client.execute({
    sql: 'UPDATE sync_profiles SET nickname = ?, updated_at = ? WHERE code = ?',
    args: [finalName, Date.now(), code],
  });

  const mergedCount = await insertMatchesBatch(code, localMatches);
  const matches = await fetchMatchesForCode(code);
  return { ok: true, code, nickname: finalName, matches, mergedCount };
}

async function getProfileHistory(rawCode) {
  if (!isEnabled()) return { ok: false, error: '云端同步服务尚未配置' };
  const code = normalizeSyncCode(rawCode);
  if (!code) return { ok: false, error: '登录码格式不正确' };

  const found = await client.execute({
    sql: 'SELECT code, nickname FROM sync_profiles WHERE code = ?',
    args: [code],
  });
  if (!found.rows || found.rows.length === 0) {
    return { ok: false, error: '登录码不存在或已失效' };
  }

  const matches = await fetchMatchesForCode(code);
  return { ok: true, code, nickname: String(found.rows[0].nickname || ''), matches };
}

async function pushMatches({ code: rawCode, nickname = '', matches: incoming = [] } = {}) {
  if (!isEnabled()) return { ok: false, error: '云端同步服务尚未配置' };
  const code = normalizeSyncCode(rawCode);
  if (!code) return { ok: false, error: '登录码格式不正确' };

  const found = await client.execute({
    sql: 'SELECT code, nickname FROM sync_profiles WHERE code = ?',
    args: [code],
  });
  if (!found.rows || found.rows.length === 0) {
    return { ok: false, error: '登录码不存在' };
  }

  const cleanName = sanitizeNickname(nickname);
  if (cleanName) {
    await client.execute({
      sql: 'UPDATE sync_profiles SET nickname = ?, updated_at = ? WHERE code = ?',
      args: [cleanName, Date.now(), code],
    });
  }

  const mergedCount = await insertMatchesBatch(code, incoming);
  const matches = await fetchMatchesForCode(code);
  return {
    ok: true,
    code,
    nickname: cleanName || String(found.rows[0].nickname || ''),
    matches,
    mergedCount,
  };
}

async function recordFinishedGameForRoom(room, gameNames = {}) {
  if (!isEnabled() || !room || !room.game) return 0;
  const game = room.game;
  if (game.phase !== 'finished' || !Array.isArray(game.rankings) || game.rankings.length === 0) return 0;
  if (game._cloudRecorded) return 0;
  game._cloudRecorded = true;

  const syncedMembers = (room.members || []).filter((m) => !m.isAI && m.syncCode);
  if (syncedMembers.length === 0) return 0;

  const gt = room.gameType || game.gameType || 'gem-merchant';
  const gameName = gameNames[gt] || gt;
  const startKey =
    game.startedAt ||
    (game.log && game.log.length && game.log[0].at) ||
    game.rankings.map((r) => `${r.id}:${r.rank}`).join(',');
  const matchId = `${room.code}_${gt}_${startKey}`;
  const now = Date.now();

  let savedTotal = 0;
  for (const member of syncedMembers) {
    const code = normalizeSyncCode(member.syncCode);
    if (!code) continue;
    const meRow = game.rankings.find((r) => r.id === member.id);
    if (!meRow) continue;

    const entry = {
      id: matchId,
      at: now,
      roomCode: room.code,
      gameType: gt,
      gameName,
      myName: meRow.name,
      myRank: meRow.rank,
      totalPlayers: game.rankings.length,
      won: meRow.rank === 1,
      myScoreText: formatScoreText(gt, meRow),
      players: game.rankings.map((r) => ({
        name: r.name,
        rank: r.rank,
        isMe: r.id === member.id,
        isAI: Boolean(r.isAI),
        scoreText: formatScoreText(gt, r),
      })),
    };

    try {
      const added = await insertMatchesBatch(code, [entry]);
      savedTotal += added;
      if (member.name) {
        await client.execute({
          sql: 'UPDATE sync_profiles SET nickname = ?, updated_at = ? WHERE code = ?',
          args: [sanitizeNickname(member.name), now, code],
        });
      }
    } catch (err) {
      console.error(`[DB] Failed to save match ${matchId} for synced player:`, err.message);
    }
  }
  return savedTotal;
}

async function deleteProfileForTest(rawCode) {
  if (!isEnabled()) return;
  const code = normalizeSyncCode(rawCode);
  if (!code) return;
  await client.batch([
    { sql: 'DELETE FROM match_records WHERE sync_code = ?', args: [code] },
    { sql: 'DELETE FROM sync_profiles WHERE code = ?', args: [code] },
  ], 'write');
}

module.exports = {
  initDb,
  isEnabled,
  normalizeSyncCode,
  generateSyncCode,
  formatScoreText,
  createProfile,
  loginProfile,
  getProfileHistory,
  pushMatches,
  recordFinishedGameForRoom,
  deleteProfileForTest,
};
