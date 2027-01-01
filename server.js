'use strict';

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const { RoomManager, GAME_SPECS } = require('./src/roomManager');
const db = require('./src/db');
const gemEngine = require('./src/gameEngine');
const { chooseAIAction: chooseGemAI } = require('./src/ai');
const forSaleEngine = require('./src/forSaleEngine');
const { chooseForSaleAIAction: chooseForSaleAI } = require('./src/forSaleAI');
const loveLetterEngine = require('./src/loveLetterEngine');
const { chooseLoveLetterAIAction: chooseLoveLetterAI } = require('./src/loveLetterAI');
const skullEngine = require('./src/skullEngine');
const { chooseSkullAIAction: chooseSkullAI } = require('./src/skullAI');
const azulEngine = require('./src/azulEngine');
const { chooseAzulAIAction: chooseAzulAI } = require('./src/azulAI');
const take6Engine = require('./src/take6Engine');
const { chooseTake6AIAction: chooseTake6AI } = require('./src/take6AI');
const modernArtEngine = require('./src/modernArtEngine');
const { chooseModernArtAIAction: chooseModernArtAI } = require('./src/modernArtAI');
const abracaEngine = require('./src/abracaEngine');
const { chooseAbracaAIAction: chooseAbracaAI } = require('./src/abracaAI');
const surviveEngine = require('./src/surviveEngine');
const { chooseSurviveAIAction: chooseSurviveAI } = require('./src/surviveAI');
const cubosaursEngine = require('./src/cubosaursEngine');
const { chooseCubosaursAIAction: chooseCubosaursAI } = require('./src/cubosaursAI');

const GAMES = {
  'gem-merchant': { name: '宝石商人', engine: gemEngine, ai: chooseGemAI },
  'for-sale':     { name: '房地产大亨', engine: forSaleEngine, ai: chooseForSaleAI },
  'love-letter':  { name: '情书', engine: loveLetterEngine, ai: chooseLoveLetterAI },
  'skull':        { name: '骷髅牌', engine: skullEngine, ai: chooseSkullAI },
  'azul':         { name: '花砖物语', engine: azulEngine, ai: chooseAzulAI },
  'take6':        { name: '谁是牛头王', engine: take6Engine, ai: chooseTake6AI },
  'modern-art':   { name: '现代艺术', engine: modernArtEngine, ai: chooseModernArtAI },
  'abraca':       { name: '出包魔法师', engine: abracaEngine, ai: chooseAbracaAI },
  'survive':      { name: '逃离绝命岛', engine: surviveEngine, ai: chooseSurviveAI },
  'cubosaurs':    { name: '方块恐龙', engine: cubosaursEngine, ai: chooseCubosaursAI },
};

const GAME_NAMES = Object.fromEntries(Object.entries(GAMES).map(([k, v]) => [k, v.name]));

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 25000,
  pingTimeout: 20000,
  cors: { origin: '*' },
});

const rooms = new RoomManager();

app.use(express.json({ limit: '512kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'fangcun-boardgame-hub',
    games: Object.keys(GAMES),
    cloudSync: db.isEnabled(),
    rooms: rooms.rooms.size,
    uptime: Math.floor(process.uptime()),
  });
});

app.get('/api/meta', (_req, res) => {
  res.json({
    name: '方寸桌游局',
    cloudSync: db.isEnabled(),
    games: Object.entries(GAMES).map(([id, g]) => {
      const spec = GAME_SPECS[id] || { min: 2, max: 4 };
      return { id, name: g.name, min: spec.min, max: spec.max };
    }),
  });
});

// ==================== Turso 云端登录码同步 API ====================
app.get('/api/sync/status', async (_req, res) => {
  if (!db.isEnabled()) await db.initDb();
  res.json({ ok: true, enabled: db.isEnabled() });
});

app.post('/api/sync/create', async (req, res) => {
  try {
    if (!db.isEnabled()) await db.initDb();
    const { nickname = '', localMatches = [] } = req.body || {};
    const out = await db.createProfile({ nickname, localMatches });
    res.status(out.ok ? 200 : 503).json(out);
  } catch (err) {
    console.error('[API /api/sync/create]', err.message);
    res.status(500).json({ ok: false, error: '云端生成登录码失败，请稍后重试' });
  }
});

app.post('/api/sync/login', async (req, res) => {
  try {
    if (!db.isEnabled()) await db.initDb();
    const { code = '', nickname = '', localMatches = [] } = req.body || {};
    const out = await db.loginProfile({ code, nickname, localMatches });
    res.status(out.ok ? 200 : 400).json(out);
  } catch (err) {
    console.error('[API /api/sync/login]', err.message);
    res.status(500).json({ ok: false, error: '云端登录同步失败，请稍后重试' });
  }
});

app.get('/api/sync/history', async (req, res) => {
  try {
    if (!db.isEnabled()) await db.initDb();
    const out = await db.getProfileHistory(req.query.code || '');
    res.status(out.ok ? 200 : 400).json(out);
  } catch (err) {
    console.error('[API /api/sync/history]', err.message);
    res.status(500).json({ ok: false, error: '拉取云端对局记录失败' });
  }
});

app.post('/api/sync/push', async (req, res) => {
  try {
    if (!db.isEnabled()) await db.initDb();
    const { code = '', nickname = '', matches = [] } = req.body || {};
    const out = await db.pushMatches({ code, nickname, matches });
    res.status(out.ok ? 200 : 400).json(out);
  } catch (err) {
    console.error('[API /api/sync/push]', err.message);
    res.status(500).json({ ok: false, error: '上传对局记录失败' });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

function getGameDef(gameType) {
  return GAMES[gameType] || GAMES['gem-merchant'];
}

function clearTimers(room) {
  if (room.aiTimer) { clearTimeout(room.aiTimer); room.aiTimer = null; }
  if (room.revealTimer) { clearTimeout(room.revealTimer); room.revealTimer = null; }
}

function broadcastRoom(room) {
  if (!room) return;
  const lobby = rooms.serializeRoomLobby(room);
  const { engine } = getGameDef(room.gameType);
  for (const member of room.members) {
    if (member.isAI || !member.socketId) continue;
    const gameView = room.game ? engine.sanitizeStateForPlayer(room.game, member.id) : null;
    if (gameView && !gameView.startedAt && room.game.startedAt) {
      gameView.startedAt = room.game.startedAt;
    }
    io.to(member.socketId).emit('room:update', { room: lobby, youId: member.id, game: gameView });
  }
}

const AUTO_NEXT_DELAYS = {
  'for-sale': 8000,
  'love-letter': 10000,
  'skull': 9000,
  'modern-art': 11000,
  'abraca': 12000,
  'cubosaurs': 12000,
};

function syncAutoNextTimestamp(room) {
  if (!room || !room.game) return;
  const gt = room.gameType;
  const ph = room.game.phase;
  const isWaitingNext =
    (gt === 'for-sale' && ph === 'reveal') ||
    (gt === 'modern-art' && ph === 'season_end') ||
    ((gt === 'love-letter' || gt === 'skull' || gt === 'abraca' || gt === 'cubosaurs') && ph === 'round_end');
  if (isWaitingNext) {
    if (!room.game.autoNextAt) {
      room.game.autoNextAt = Date.now() + (AUTO_NEXT_DELAYS[gt] || 10000);
    }
  } else {
    room.game.autoNextAt = null;
  }
}

function runAndBroadcast(room, playerId, action) {
  const { engine } = getGameDef(room.gameType);
  const res = engine.applyAction(room.game, playerId, action);
  if (!res.ok) {
    console.error(`[${room.gameType}] AI action rejected:`, res.error, action);
    return;
  }
  if (room.game.phase === 'finished') room.status = 'finished';
  syncAutoNextTimestamp(room);
  room.updatedAt = Date.now();
  broadcastRoom(room);
  scheduleNext(room);
}

function scheduleNext(room) {
  clearTimers(room);
  if (!room.game) return;
  if (room.game.phase === 'finished') {
    room.status = 'finished';
    db.recordFinishedGameForRoom(room, GAME_NAMES).catch((err) => {
      console.error('[DB] auto-record failed:', err.message);
    });
    return;
  }

  const gt = room.gameType;
  const { engine, ai } = getGameDef(gt);

  // 自动倒计时过场阶段（充足阅读时间 + 客户端同步倒计时按钮）
  const remainMs = room.game.autoNextAt ? Math.max(800, room.game.autoNextAt - Date.now()) : (AUTO_NEXT_DELAYS[gt] || 10000);

  if (gt === 'for-sale' && room.game.phase === 'reveal') {
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      if (!room.game || room.game.phase !== 'reveal') return;
      forSaleEngine.continueAfterReveal(room.game);
      if (room.game.phase === 'finished') room.status = 'finished';
      syncAutoNextTimestamp(room);
      room.updatedAt = Date.now();
      broadcastRoom(room);
      scheduleNext(room);
    }, remainMs);
    return;
  }

  if (gt === 'love-letter' && room.game.phase === 'round_end') {
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      if (!room.game || room.game.phase !== 'round_end') return;
      loveLetterEngine.continueNextRound(room.game);
      syncAutoNextTimestamp(room);
      room.updatedAt = Date.now();
      broadcastRoom(room);
      scheduleNext(room);
    }, remainMs);
    return;
  }

  if (gt === 'skull' && room.game.phase === 'round_end') {
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      if (!room.game || room.game.phase !== 'round_end') return;
      skullEngine.applyAction(room.game, 'system', { type: 'next_round' });
      syncAutoNextTimestamp(room);
      room.updatedAt = Date.now();
      broadcastRoom(room);
      scheduleNext(room);
    }, remainMs);
    return;
  }

  if (gt === 'abraca' && room.game.phase === 'round_end') {
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      if (!room.game || room.game.phase !== 'round_end') return;
      abracaEngine.applyAction(room.game, 'system', { type: 'next_round' });
      syncAutoNextTimestamp(room);
      room.updatedAt = Date.now();
      broadcastRoom(room);
      scheduleNext(room);
    }, remainMs);
    return;
  }

  if (gt === 'cubosaurs' && room.game.phase === 'round_end') {
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      if (!room.game || room.game.phase !== 'round_end') return;
      cubosaursEngine.continueNextRound(room.game);
      syncAutoNextTimestamp(room);
      room.updatedAt = Date.now();
      broadcastRoom(room);
      scheduleNext(room);
    }, remainMs);
    return;
  }

  if (gt === 'modern-art' && room.game.phase === 'season_end') {
    room.revealTimer = setTimeout(() => {
      room.revealTimer = null;
      if (!room.game || room.game.phase !== 'season_end') return;
      modernArtEngine.continueNextSeason(room.game);
      if (room.game.phase === 'finished') room.status = 'finished';
      syncAutoNextTimestamp(room);
      room.updatedAt = Date.now();
      broadcastRoom(room);
      scheduleNext(room);
    }, remainMs);
    return;
  }

  if (gt === 'modern-art' && room.game.phase === 'bid_sealed') {
    const pending = room.game.players.find((p) => p.isAI && room.game.lot && room.game.lot.sealedBids[p.id] === undefined);
    if (!pending) return;
    room.aiTimer = setTimeout(() => {
      room.aiTimer = null;
      if (!room.game || room.game.phase !== 'bid_sealed' || !room.game.lot) return;
      const p = room.game.players.find((x) => x.isAI && room.game.lot.sealedBids[x.id] === undefined);
      if (!p) return;
      const act = ai(room.game, p);
      if (act) runAndBroadcast(room, p.id, act);
    }, 650);
    return;
  }

  // 并行阶段 AI（For Sale 卖房 / Skull 首垫）
  if (gt === 'for-sale' && room.game.phase === 'selling') {
    const pending = room.game.players.find((p) => p.isAI && !room.game.pendingSells[p.id]);
    if (!pending) return;
    room.aiTimer = setTimeout(() => {
      room.aiTimer = null;
      if (!room.game || room.game.phase !== 'selling') return;
      const p = room.game.players.find((x) => x.isAI && !room.game.pendingSells[x.id]);
      if (!p) return;
      const action = ai(room.game, p);
      if (action) runAndBroadcast(room, p.id, action);
    }, 650);
    return;
  }

  if (gt === 'skull' && room.game.phase === 'setup') {
    const pending = room.game.players.find((p) => p.isAI && p.alive && p.stack.length === 0);
    if (!pending) return;
    room.aiTimer = setTimeout(() => {
      room.aiTimer = null;
      if (!room.game || room.game.phase !== 'setup') return;
      const p = room.game.players.find((x) => x.isAI && x.alive && x.stack.length === 0);
      if (!p) return;
      const action = ai(room.game, p);
      if (action) runAndBroadcast(room, p.id, action);
    }, 600);
    return;
  }

  if (gt === 'take6') {
    if (room.game.phase === 'choose_row') {
      const ch = room.game.players.find((p) => p.id === room.game.choosingPlayerId);
      if (!ch || !ch.isAI) return;
      room.aiTimer = setTimeout(() => {
        room.aiTimer = null;
        if (!room.game || room.game.phase !== 'choose_row') return;
        const p = room.game.players.find((x) => x.id === room.game.choosingPlayerId);
        if (!p || !p.isAI) return;
        const act = ai(room.game, p);
        if (act) runAndBroadcast(room, p.id, act);
      }, 900);
      return;
    }
    if (room.game.phase === 'pick') {
      const pending = room.game.players.find((p) => p.isAI && !room.game.pendingPicks[p.id]);
      if (!pending) return;
      room.aiTimer = setTimeout(() => {
        room.aiTimer = null;
        if (!room.game || room.game.phase !== 'pick') return;
        const p = room.game.players.find((x) => x.isAI && !room.game.pendingPicks[x.id]);
        if (!p) return;
        const act = ai(room.game, p);
        if (act) runAndBroadcast(room, p.id, act);
      }, 550);
      return;
    }
    return;
  }

  // 串行回合 AI（以及逃离绝命岛选择了「一键自动放完剩余」的玩家在布放阶段自动代放）
  const current = room.game.players[room.game.currentPlayerIndex];
  const isSurviveSetup = gt === 'survive' && (room.game.phase === 'setup_explorers' || room.game.phase === 'setup_boats');
  const shouldAutoAct = Boolean(current && (current.isAI || (isSurviveSetup && current.autoSetup)));
  if (!shouldAutoAct) return;

  const delay = isSurviveSetup ? 140 : gt === 'survive' ? 680 : gt === 'skull' ? 950 : gt === 'love-letter' ? 1050 : gt === 'azul' ? 850 : 880;
  room.aiTimer = setTimeout(() => {
    room.aiTimer = null;
    if (!room.game || room.game.phase === 'finished') return;
    const active = room.game.players[room.game.currentPlayerIndex];
    const inSetup = gt === 'survive' && (room.game.phase === 'setup_explorers' || room.game.phase === 'setup_boats');
    if (!active || (!active.isAI && !(inSetup && active.autoSetup))) return;
    const action = ai(room.game, active);
    if (action) runAndBroadcast(room, active.id, action);
  }, delay);
}

function startGameInRoom(room) {
  clearTimers(room);
  const { engine } = getGameDef(room.gameType);
  room.game = engine.createInitialGame(
    room.members.map((m) => ({ id: m.id, name: m.name, isAI: m.isAI }))
  );
  room.status = 'playing';
  room.updatedAt = Date.now();
  broadcastRoom(room);
  scheduleNext(room);
}

io.on('connection', (socket) => {
  socket.on('room:create', (payload = {}, cb) => {
    try {
      const prev = rooms.getSession(socket.id);
      if (prev) {
        const left = rooms.leaveBySocket(socket.id, true);
        if (left && left.room) broadcastRoom(left.room);
      }
      const { room, playerId, token } = rooms.createRoom({
        hostName: payload.name,
        gameType: payload.gameType,
        socketId: socket.id,
        syncCode: db.normalizeSyncCode(payload.syncCode),
        clientId: payload.clientId,
      });
      socket.join(room.code);
      cb && cb({ ok: true, code: room.code, playerId, token, gameType: room.gameType });
      broadcastRoom(room);
    } catch (err) {
      cb && cb({ ok: false, error: err.message || '创建房间失败' });
    }
  });

  socket.on('room:join', (payload = {}, cb) => {
    try {
      const prevSession = rooms.getSession(socket.id);
      const prevRoomCode = prevSession ? prevSession.roomCode : null;
      const res = rooms.joinRoom({
        code: payload.code,
        name: payload.name,
        token: payload.token,
        clientId: payload.clientId,
        socketId: socket.id,
        syncCode: payload.syncCode === undefined ? undefined : db.normalizeSyncCode(payload.syncCode),
      });
      if (!res.ok) return cb && cb(res);
      if (prevRoomCode && prevRoomCode !== res.room.code) {
        socket.leave(prevRoomCode);
        const oldRoom = rooms.getRoom(prevRoomCode);
        if (oldRoom) broadcastRoom(oldRoom);
      }
      if (res.replacedSocketId && res.replacedSocketId !== socket.id) {
        const oldSock = io.sockets.sockets.get(res.replacedSocketId);
        if (oldSock) {
          oldSock.leave(res.room.code);
          oldSock.emit('room:kicked', { reason: '你已在新窗口/链接中回到该房间' });
        }
      }
      socket.join(res.room.code);
      cb && cb({
        ok: true,
        code: res.room.code,
        playerId: res.playerId,
        token: res.token,
        reconnected: res.reconnected,
        gameType: res.room.gameType,
      });
      broadcastRoom(res.room);
    } catch (err) {
      cb && cb({ ok: false, error: err.message || '加入房间失败' });
    }
  });

  socket.on('room:claimHost', (_payload, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.claimHost(s.roomCode, s.playerId);
    if (!res.ok) return cb && cb(res);
    broadcastRoom(res.room);
    cb && cb({ ok: true });
  });

  socket.on('room:addAI', (_payload, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.addAI(s.roomCode, s.playerId);
    if (!res.ok) return cb && cb(res);
    broadcastRoom(res.room);
    cb && cb({ ok: true });
  });

  socket.on('room:removeMember', (payload = {}, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.removeMember(s.roomCode, s.playerId, payload.memberId);
    if (!res.ok) return cb && cb(res);
    if (res.removed && res.removed.socketId) {
      io.to(res.removed.socketId).emit('room:kicked', { reason: '房主已将你移出房间' });
    }
    broadcastRoom(res.room);
    cb && cb({ ok: true });
  });

  socket.on('room:setMaxPlayers', (payload = {}, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.setMaxPlayers(s.roomCode, s.playerId, payload.maxPlayers);
    if (!res.ok) return cb && cb(res);
    broadcastRoom(res.room);
    cb && cb({ ok: true });
  });

  socket.on('room:setGameType', (payload = {}, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.setGameType(s.roomCode, s.playerId, payload.gameType);
    if (!res.ok) return cb && cb(res);
    broadcastRoom(res.room);
    cb && cb({ ok: true });
  });

  socket.on('room:leave', (_payload, cb) => {
    const left = rooms.leaveBySocket(socket.id, true);
    if (left && left.room) broadcastRoom(left.room);
    cb && cb({ ok: true });
  });

  socket.on('game:start', (_payload, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const room = rooms.getRoom(s.roomCode);
    if (!room) return cb && cb({ ok: false, error: '房间不存在' });
    if (room.hostId !== s.playerId) return cb && cb({ ok: false, error: '只有房主可以开始游戏' });
    if (room.members.length < 2) return cb && cb({ ok: false, error: '至少需要 2 位玩家（可先添加 AI 机器人）' });
    try {
      startGameInRoom(room);
      cb && cb({ ok: true });
    } catch (err) {
      cb && cb({ ok: false, error: err.message || '开局失败' });
    }
  });

  socket.on('game:rematch', (_payload, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const room = rooms.getRoom(s.roomCode);
    if (!room) return cb && cb({ ok: false, error: '房间不存在' });
    if (room.hostId !== s.playerId) return cb && cb({ ok: false, error: '只有房主可以发起再来一局' });
    if (room.members.length < 2) return cb && cb({ ok: false, error: '至少需要 2 位玩家' });
    startGameInRoom(room);
    cb && cb({ ok: true });
  });

  socket.on('game:backToLobby', (_payload, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const room = rooms.getRoom(s.roomCode);
    if (!room) return cb && cb({ ok: false, error: '房间不存在' });
    if (room.hostId !== s.playerId) return cb && cb({ ok: false, error: '只有房主可以返回房间大厅' });
    clearTimers(room);
    room.game = null;
    room.status = 'waiting';
    room.updatedAt = Date.now();
    broadcastRoom(room);
    cb && cb({ ok: true });
  });

  socket.on('game:action', (action = {}, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: false, error: '未加入房间' });
    const room = rooms.getRoom(s.roomCode);
    if (!room || !room.game) return cb && cb({ ok: false, error: '对局尚未开始' });

    const { engine } = getGameDef(room.gameType);
    const res = engine.applyAction(room.game, s.playerId, action);
    if (!res.ok) return cb && cb(res);
    if (room.game.phase === 'finished') room.status = 'finished';
    syncAutoNextTimestamp(room);
    room.updatedAt = Date.now();
    broadcastRoom(room);
    scheduleNext(room);
    cb && cb({ ok: true });
  });

  socket.on('player:setSyncCode', (payload = {}, cb) => {
    const s = rooms.getSession(socket.id);
    if (!s) return cb && cb({ ok: true });
    const norm = payload.syncCode ? db.normalizeSyncCode(payload.syncCode) : null;
    rooms.setMemberSyncCode(s.roomCode, s.playerId, norm);
    cb && cb({ ok: true, syncCode: norm });
  });

  socket.on('disconnect', () => {
    const left = rooms.leaveBySocket(socket.id, false);
    if (left && left.room) broadcastRoom(left.room);
  });
});

setInterval(() => rooms.cleanupExpired(), 15 * 60 * 1000).unref();

db.initDb().finally(() => {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Fangcun Boardgame Hub listening on http://0.0.0.0:${PORT} (cloudSync=${db.isEnabled()})`);
  });
});
