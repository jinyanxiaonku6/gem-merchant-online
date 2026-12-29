'use strict';

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const { RoomManager } = require('./src/roomManager');
const gemEngine = require('./src/gameEngine');
const { chooseAIAction: chooseGemAIAction } = require('./src/ai');
const forSaleEngine = require('./src/forSaleEngine');
const { chooseForSaleAIAction } = require('./src/forSaleAI');

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 25000,
  pingTimeout: 20000,
  cors: { origin: '*' },
});

const rooms = new RoomManager();

app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'boardgame-hub-online',
    games: ['gem-merchant', 'for-sale'],
    rooms: rooms.rooms.size,
    uptime: Math.floor(process.uptime()),
  });
});

app.get('/api/meta', (_req, res) => {
  res.json({
    name: '好友桌游厅',
    games: [
      { id: 'gem-merchant', name: '宝石商人', min: 2, max: 4 },
      { id: 'for-sale', name: '房地产大亨', min: 2, max: 4 },
    ],
  });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

function getEngine(gameType) {
  return gameType === 'for-sale' ? forSaleEngine : gemEngine;
}

function clearTimers(room) {
  if (room.aiTimer) {
    clearTimeout(room.aiTimer);
    room.aiTimer = null;
  }
  if (room.revealTimer) {
    clearTimeout(room.revealTimer);
    room.revealTimer = null;
  }
}

function broadcastRoom(room) {
  if (!room) return;
  const lobby = rooms.serializeRoomLobby(room);
  const engine = getEngine(room.gameType);
  for (const member of room.members) {
    if (member.isAI || !member.socketId) continue;
    const gameView = room.game ? engine.sanitizeStateForPlayer(room.game, member.id) : null;
    io.to(member.socketId).emit('room:update', {
      room: lobby,
      youId: member.id,
      game: gameView,
    });
  }
}

function scheduleNext(room) {
  clearTimers(room);
  if (!room.game) return;
  if (room.game.phase === 'finished') {
    room.status = 'finished';
    return;
  }

  // 房地产大亨
  if (room.gameType === 'for-sale') {
    if (room.game.phase === 'reveal') {
      room.revealTimer = setTimeout(() => {
        room.revealTimer = null;
        if (!room.game || room.game.phase !== 'reveal') return;
        forSaleEngine.continueAfterReveal(room.game);
        if (room.game.phase === 'finished') room.status = 'finished';
        room.updatedAt = Date.now();
        broadcastRoom(room);
        scheduleNext(room);
      }, 3400);
      return;
    }

    if (room.game.phase === 'bidding') {
      const current = room.game.players[room.game.currentPlayerIndex];
      if (!current || !current.isAI) return;
      room.aiTimer = setTimeout(() => {
        room.aiTimer = null;
        if (!room.game || room.game.phase !== 'bidding') return;
        const active = room.game.players[room.game.currentPlayerIndex];
        if (!active || !active.isAI) return;
        const action = chooseForSaleAIAction(room.game, active);
        if (action) {
          const res = forSaleEngine.applyAction(room.game, active.id, action);
          if (!res.ok) console.error('ForSale AI bid rejected:', res.error, action);
          if (room.game.phase === 'finished') room.status = 'finished';
          room.updatedAt = Date.now();
          broadcastRoom(room);
          scheduleNext(room);
        }
      }, 850);
      return;
    }

    if (room.game.phase === 'selling') {
      const pendingAIs = room.game.players.filter(
        (p) => p.isAI && !room.game.pendingSells[p.id]
      );
      if (pendingAIs.length === 0) return;
      room.aiTimer = setTimeout(() => {
        room.aiTimer = null;
        if (!room.game || room.game.phase !== 'selling') return;
        const ai = room.game.players.find((p) => p.isAI && !room.game.pendingSells[p.id]);
        if (!ai) return;
        const action = chooseForSaleAIAction(room.game, ai);
        if (action) {
          const res = forSaleEngine.applyAction(room.game, ai.id, action);
          if (!res.ok) console.error('ForSale AI sell rejected:', res.error, action);
          room.updatedAt = Date.now();
          broadcastRoom(room);
          scheduleNext(room);
        }
      }, 650);
      return;
    }
    return;
  }

  // 宝石商人
  const current = room.game.players[room.game.currentPlayerIndex];
  if (!current || !current.isAI) return;
  room.aiTimer = setTimeout(() => {
    room.aiTimer = null;
    if (!room.game || room.game.phase === 'finished') return;
    const active = room.game.players[room.game.currentPlayerIndex];
    if (!active || !active.isAI) return;

    const action = chooseGemAIAction(room.game, active);
    if (action) {
      const res = gemEngine.applyAction(room.game, active.id, action);
      if (!res.ok) console.error('Gem AI action rejected:', res.error, action);
      if (room.game.phase === 'finished') room.status = 'finished';
      room.updatedAt = Date.now();
      broadcastRoom(room);
      scheduleNext(room);
    }
  }, 900);
}

function startGameInRoom(room) {
  clearTimers(room);
  const engine = getEngine(room.gameType);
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
        maxPlayers: payload.maxPlayers,
        gameType: payload.gameType,
        socketId: socket.id,
      });
      socket.join(room.code);
      if (typeof cb === 'function') {
        cb({ ok: true, code: room.code, playerId, token, gameType: room.gameType });
      }
      broadcastRoom(room);
    } catch (err) {
      if (typeof cb === 'function') cb({ ok: false, error: err.message || '创建房间失败' });
    }
  });

  socket.on('room:join', (payload = {}, cb) => {
    try {
      const res = rooms.joinRoom({
        code: payload.code,
        name: payload.name,
        token: payload.token,
        socketId: socket.id,
      });
      if (!res.ok) return cb && cb(res);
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

  socket.on('room:addAI', (_payload, cb) => {
    const session = rooms.getSession(socket.id);
    if (!session) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.addAI(session.roomCode, session.playerId);
    if (!res.ok) return cb && cb(res);
    broadcastRoom(res.room);
    cb && cb({ ok: true });
  });

  socket.on('room:removeMember', (payload = {}, cb) => {
    const session = rooms.getSession(socket.id);
    if (!session) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.removeMember(session.roomCode, session.playerId, payload.memberId);
    if (!res.ok) return cb && cb(res);
    if (res.removed && res.removed.socketId) {
      io.to(res.removed.socketId).emit('room:kicked', { reason: '房主已将你移出房间' });
    }
    broadcastRoom(res.room);
    cb && cb({ ok: true });
  });

  socket.on('room:setMaxPlayers', (payload = {}, cb) => {
    const session = rooms.getSession(socket.id);
    if (!session) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.setMaxPlayers(session.roomCode, session.playerId, payload.maxPlayers);
    if (!res.ok) return cb && cb(res);
    broadcastRoom(res.room);
    cb && cb({ ok: true });
  });

  socket.on('room:setGameType', (payload = {}, cb) => {
    const session = rooms.getSession(socket.id);
    if (!session) return cb && cb({ ok: false, error: '未加入房间' });
    const res = rooms.setGameType(session.roomCode, session.playerId, payload.gameType);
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
    const session = rooms.getSession(socket.id);
    if (!session) return cb && cb({ ok: false, error: '未加入房间' });
    const room = rooms.getRoom(session.roomCode);
    if (!room) return cb && cb({ ok: false, error: '房间不存在' });
    if (room.hostId !== session.playerId) return cb && cb({ ok: false, error: '只有房主可以开始游戏' });
    if (room.members.length < 2) return cb && cb({ ok: false, error: '至少需要 2 位玩家（可先添加 AI 机器人）' });
    try {
      startGameInRoom(room);
      cb && cb({ ok: true });
    } catch (err) {
      cb && cb({ ok: false, error: err.message || '开局失败' });
    }
  });

  socket.on('game:rematch', (_payload, cb) => {
    const session = rooms.getSession(socket.id);
    if (!session) return cb && cb({ ok: false, error: '未加入房间' });
    const room = rooms.getRoom(session.roomCode);
    if (!room) return cb && cb({ ok: false, error: '房间不存在' });
    if (room.hostId !== session.playerId) return cb && cb({ ok: false, error: '只有房主可以发起再来一局' });
    if (room.members.length < 2) return cb && cb({ ok: false, error: '至少需要 2 位玩家' });
    startGameInRoom(room);
    cb && cb({ ok: true });
  });

  socket.on('game:backToLobby', (_payload, cb) => {
    const session = rooms.getSession(socket.id);
    if (!session) return cb && cb({ ok: false, error: '未加入房间' });
    const room = rooms.getRoom(session.roomCode);
    if (!room) return cb && cb({ ok: false, error: '房间不存在' });
    if (room.hostId !== session.playerId) return cb && cb({ ok: false, error: '只有房主可以返回房间大厅' });
    clearTimers(room);
    room.game = null;
    room.status = 'waiting';
    room.updatedAt = Date.now();
    broadcastRoom(room);
    cb && cb({ ok: true });
  });

  socket.on('game:action', (action = {}, cb) => {
    const session = rooms.getSession(socket.id);
    if (!session) return cb && cb({ ok: false, error: '未加入房间' });
    const room = rooms.getRoom(session.roomCode);
    if (!room || !room.game) return cb && cb({ ok: false, error: '对局尚未开始' });

    const engine = getEngine(room.gameType);
    const res = engine.applyAction(room.game, session.playerId, action);
    if (!res.ok) return cb && cb(res);
    if (room.game.phase === 'finished') room.status = 'finished';
    room.updatedAt = Date.now();
    broadcastRoom(room);
    scheduleNext(room);
    cb && cb({ ok: true });
  });

  socket.on('disconnect', () => {
    const left = rooms.leaveBySocket(socket.id, false);
    if (left && left.room) broadcastRoom(left.room);
  });
});

setInterval(() => rooms.cleanupExpired(), 15 * 60 * 1000).unref();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Boardgame Hub server listening on http://0.0.0.0:${PORT}`);
});
