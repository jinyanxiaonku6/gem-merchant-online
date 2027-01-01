'use strict';

const crypto = require('crypto');

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const AI_NAMES = [
  '达·芬奇', '米开朗基罗', '拉斐尔', '波提切利', '美第奇管家',
  '伽利略', '哥伦布', '马可·波罗', '维瓦尔第',
];
const GAME_SPECS = {
  'gem-merchant': { min: 2, max: 4 },
  'for-sale':     { min: 2, max: 6 },
  'love-letter':  { min: 2, max: 4 },
  'skull':        { min: 2, max: 6 },
  'azul':         { min: 2, max: 4 },
  'take6':        { min: 2, max: 10 },
  'modern-art':   { min: 2, max: 5 },
  'abraca':       { min: 2, max: 5 },
  'survive':      { min: 2, max: 4 },
  'cubosaurs':    { min: 2, max: 5 },
};
const VALID_GAMES = Object.keys(GAME_SPECS);
const ROOM_TTL_MS = 6 * 60 * 60 * 1000; // 6 小时无活动清理

class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.socketToSession = new Map(); // socketId -> { roomCode, playerId }
  }

  generateRoomCode() {
    let code = '';
    do {
      code = '';
      for (let i = 0; i < 4; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
    } while (this.rooms.has(code));
    return code;
  }

  generateToken() {
    return crypto.randomBytes(16).toString('hex');
  }

  sanitizeName(name, fallback = '神秘商人') {
    const clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 14);
    return clean || fallback;
  }

  sanitizeClientId(raw) {
    const s = String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    return s.length >= 8 ? s : null;
  }

  createRoom({ hostName, gameType = 'gem-merchant', socketId, syncCode = null, clientId = null }) {
    this.cleanupExpired();
    const code = this.generateRoomCode();
    const validType = VALID_GAMES.includes(gameType) ? gameType : 'gem-merchant';
    const spec = GAME_SPECS[validType];
    const clampedMax = spec.max;
    const playerId = 'p_' + crypto.randomBytes(6).toString('hex');
    const token = this.generateToken();
    const cleanClientId = this.sanitizeClientId(clientId);

    const room = {
      code,
      hostId: playerId,
      minPlayers: spec.min,
      maxPlayers: clampedMax,
      gameType: validType,
      status: 'waiting', // 'waiting' | 'playing' | 'finished'
      members: [
        {
          id: playerId,
          token,
          clientId: cleanClientId,
          name: this.sanitizeName(hostName, '房主'),
          syncCode: syncCode || null,
          isAI: false,
          connected: true,
          socketId,
          joinedAt: Date.now(),
        },
      ],
      game: null,
      aiTimer: null,
      revealTimer: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketToSession.set(socketId, { roomCode: code, playerId });
    return { room, playerId, token };
  }

  joinRoom({ code, name, token, clientId = null, socketId, syncCode = null }) {
    this.cleanupExpired();
    const normCode = String(code || '').trim().toUpperCase();
    const room = this.rooms.get(normCode);
    if (!room) {
      return { ok: false, error: '未找到该房间码，请核对后重试' };
    }

    const cleanClientId = this.sanitizeClientId(clientId);
    const cleanName = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 14);

    // 0) 同一个 socket 重复点击/并发请求：直接幂等返回已有席位，彻底杜绝卡顿连点刷出多个分身
    const curSession = this.socketToSession.get(socketId);
    if (curSession) {
      if (curSession.roomCode === room.code) {
        const selfExisting = room.members.find((m) => !m.isAI && m.id === curSession.playerId);
        if (selfExisting) {
          selfExisting.connected = true;
          if (cleanClientId && !selfExisting.clientId) selfExisting.clientId = cleanClientId;
          if (syncCode !== undefined && syncCode !== null) selfExisting.syncCode = syncCode || null;
          room.updatedAt = Date.now();
          return {
            ok: true,
            room,
            playerId: selfExisting.id,
            token: selfExisting.token,
            reconnected: true,
            replacedSocketId: null,
          };
        }
      } else {
        // 先退出之前所在的其他房间，避免残留在旧房间里
        this.leaveBySocket(socketId, true);
      }
    }

    // 辅助函数：将新 socket 绑定到已有成员席位（重连 / 微信重进认领原房主或原席位）
    const reclaimMember = (existing, allowNameUpdate = true) => {
      const replacedSocketId = existing.socketId && existing.socketId !== socketId ? existing.socketId : null;
      if (replacedSocketId) {
        this.socketToSession.delete(replacedSocketId);
      }
      existing.connected = true;
      existing.socketId = socketId;
      if (cleanClientId) existing.clientId = cleanClientId;
      if (syncCode !== undefined && syncCode !== null) {
        existing.syncCode = syncCode || null;
      }
      if (allowNameUpdate && cleanName && room.status === 'waiting') {
        existing.name = this.sanitizeName(cleanName, existing.name);
      }
      room.updatedAt = Date.now();
      this.socketToSession.set(socketId, { roomCode: room.code, playerId: existing.id });
      return {
        ok: true,
        room,
        playerId: existing.id,
        token: existing.token,
        reconnected: true,
        replacedSocketId,
      };
    };

    // 1) 最高优先级：按会话 token 精准重连
    if (token) {
      const byToken = room.members.find((m) => !m.isAI && m.token === token);
      if (byToken) return reclaimMember(byToken, true);
    }

    // 2) 次优先级：按持久化设备 clientId 重连（兼容微信 WebView 清掉 session 但保留 cookie/设备 ID，以及同设备多开标签页）
    if (cleanClientId) {
      const byClient = room.members.find((m) => !m.isAI && m.clientId && m.clientId === cleanClientId);
      if (byClient) return reclaimMember(byClient, true);
    }

    // 3) 第三优先级：按云端登录码 syncCode 重连（跨微信内置浏览器 / 系统浏览器打开自己刚建的房）
    if (syncCode) {
      const bySync = room.members.find((m) => !m.isAI && m.syncCode && m.syncCode === syncCode);
      if (bySync) return reclaimMember(bySync, true);
    }

    // 4) 等待阶段兜底：微信切走发链接再点回导致本地缓存全丢时，若房间内有同名且处于离线状态的原席位（含离线房主），直接认领回去！
    if (room.status === 'waiting' && cleanName) {
      const lower = cleanName.toLowerCase();
      const offlineSameName =
        room.members.find((m) => !m.isAI && !m.connected && m.id === room.hostId && m.name.toLowerCase() === lower) ||
        room.members.find((m) => !m.isAI && !m.connected && m.name.toLowerCase() === lower);
      if (offlineSameName) return reclaimMember(offlineSameName, false);
    }

    if (room.status !== 'waiting') {
      return { ok: false, error: '该房间游戏已经开始，暂无法中途加入' };
    }

    if (room.members.length >= room.maxPlayers) {
      return { ok: false, error: `该房间已满（${room.maxPlayers}/${room.maxPlayers}）` };
    }

    const playerId = 'p_' + crypto.randomBytes(6).toString('hex');
    const newToken = this.generateToken();
    const displayName = this.sanitizeName(cleanName, `商人${room.members.length + 1}`);
    room.members.push({
      id: playerId,
      token: newToken,
      clientId: cleanClientId,
      name: displayName,
      syncCode: syncCode || null,
      isAI: false,
      connected: true,
      socketId,
      joinedAt: Date.now(),
    });
    room.updatedAt = Date.now();
    this.socketToSession.set(socketId, { roomCode: room.code, playerId });
    return { ok: true, room, playerId, token: newToken, reconnected: false, replacedSocketId: null };
  }

  claimHost(roomCode, requesterId) {
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, error: '房间不存在' };
    if (room.status !== 'waiting') return { ok: false, error: '游戏已开始，无需接管房主' };
    const req = room.members.find((m) => !m.isAI && m.id === requesterId);
    if (!req) return { ok: false, error: '你不在当前房间中' };
    if (room.hostId === requesterId) return { ok: true, room };
    const curHost = room.members.find((m) => m.id === room.hostId);
    if (curHost && curHost.connected) {
      return { ok: false, error: '当前房主仍在线，无法接管' };
    }
    room.hostId = requesterId;
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  addAI(roomCode, requesterId) {
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, error: '房间不存在' };
    if (room.hostId !== requesterId) return { ok: false, error: '只有房主可以添加 AI 机器人' };
    if (room.status !== 'waiting') return { ok: false, error: '游戏进行中无法添加 AI' };
    if (room.members.length >= room.maxPlayers) {
      return { ok: false, error: '房间座位已满' };
    }
    const used = new Set(room.members.map((m) => m.name));
    const aiName =
      AI_NAMES.find((n) => !used.has(`[AI] ${n}`)) || `机器人${room.members.length + 1}`;
    room.members.push({
      id: 'ai_' + crypto.randomBytes(5).toString('hex'),
      token: null,
      name: `[AI] ${aiName}`,
      isAI: true,
      connected: true,
      socketId: null,
      joinedAt: Date.now(),
    });
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  removeMember(roomCode, requesterId, targetId) {
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, error: '房间不存在' };
    if (room.hostId !== requesterId) return { ok: false, error: '只有房主可以移除成员' };
    if (room.status !== 'waiting') return { ok: false, error: '游戏进行中无法移除成员' };
    if (targetId === room.hostId) return { ok: false, error: '不能移除房主本人' };
    const idx = room.members.findIndex((m) => m.id === targetId);
    if (idx === -1) return { ok: false, error: '未找到该成员' };
    const [removed] = room.members.splice(idx, 1);
    if (removed.socketId) {
      this.socketToSession.delete(removed.socketId);
    }
    room.updatedAt = Date.now();
    return { ok: true, room, removed };
  }

  setMaxPlayers(roomCode, requesterId, maxPlayers) {
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, error: '房间不存在' };
    if (room.hostId !== requesterId) return { ok: false, error: '只有房主可以修改人数上限' };
    if (room.status !== 'waiting') return { ok: false, error: '游戏开始后无法修改人数' };
    const spec = GAME_SPECS[room.gameType] || { min: 2, max: 4 };
    const n = Math.min(spec.max, Math.max(spec.min, Number(maxPlayers) || spec.max));
    if (n < room.members.length) {
      return { ok: false, error: '人数上限不能小于当前已在座人数' };
    }
    room.maxPlayers = n;
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  setGameType(roomCode, requesterId, gameType) {
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, error: '房间不存在' };
    if (room.hostId !== requesterId) return { ok: false, error: '只有房主可以切换游戏' };
    if (room.status !== 'waiting') return { ok: false, error: '游戏开始后无法切换游戏' };
    if (!VALID_GAMES.includes(gameType)) {
      return { ok: false, error: '不支持的游戏类型' };
    }
    const spec = GAME_SPECS[gameType];
    if (room.members.length > spec.max) {
      return { ok: false, error: `当前房间已有 ${room.members.length} 人，超过该游戏上限（${spec.max} 人），请先移除多余成员` };
    }
    room.gameType = gameType;
    room.minPlayers = spec.min;
    room.maxPlayers = spec.max;
    room.updatedAt = Date.now();
    return { ok: true, room };
  }

  leaveBySocket(socketId, explicit = false) {
    const session = this.socketToSession.get(socketId);
    if (!session) return null;
    this.socketToSession.delete(socketId);
    const room = this.rooms.get(session.roomCode);
    if (!room) return null;
    const member = room.members.find((m) => m.id === session.playerId);
    if (!member) return null;

    if (explicit && room.status === 'waiting') {
      room.members = room.members.filter((m) => m.id !== session.playerId);
      if (room.members.filter((m) => !m.isAI).length === 0) {
        this.destroyRoom(room.code);
        return { room: null, deleted: true, code: session.roomCode };
      }
      if (room.hostId === session.playerId) {
        const nextHost = room.members.find((m) => !m.isAI);
        if (nextHost) room.hostId = nextHost.id;
      }
    } else {
      member.connected = false;
      member.socketId = null;
      // 房主若在等待阶段主动离开或断线重连仍保留座位
      if (explicit && room.status === 'finished') {
        room.members = room.members.filter((m) => m.id !== session.playerId);
        if (room.members.filter((m) => !m.isAI).length === 0) {
          this.destroyRoom(room.code);
          return { room: null, deleted: true, code: session.roomCode };
        }
        if (room.hostId === session.playerId) {
          const nextHost = room.members.find((m) => !m.isAI);
          if (nextHost) room.hostId = nextHost.id;
        }
      }
    }

    room.updatedAt = Date.now();
    return { room, deleted: false, memberId: session.playerId };
  }

  setMemberSyncCode(roomCode, playerId, syncCode) {
    const room = this.rooms.get(roomCode);
    if (!room) return false;
    const member = room.members.find((m) => !m.isAI && m.id === playerId);
    if (!member) return false;
    member.syncCode = syncCode || null;
    room.updatedAt = Date.now();
    return true;
  }

  getRoom(code) {
    return this.rooms.get(String(code || '').toUpperCase()) || null;
  }

  getSession(socketId) {
    return this.socketToSession.get(socketId) || null;
  }

  serializeRoomLobby(room) {
    const spec = GAME_SPECS[room.gameType] || { min: 2, max: 4 };
    return {
      code: room.code,
      hostId: room.hostId,
      minPlayers: room.minPlayers || spec.min,
      maxPlayers: room.maxPlayers || spec.max,
      gameType: room.gameType || 'gem-merchant',
      status: room.status,
      members: room.members.map((m) => ({
        id: m.id,
        name: m.name,
        isAI: m.isAI,
        connected: m.connected,
        isHost: m.id === room.hostId,
      })),
    };
  }

  destroyRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }
    if (room.revealTimer) {
      clearTimeout(room.revealTimer);
      room.revealTimer = null;
    }
    this.rooms.delete(code);
  }

  cleanupExpired() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.members.some((m) => !m.isAI && m.connected);
      if (!anyConnected && now - room.updatedAt > ROOM_TTL_MS) {
        this.destroyRoom(code);
      }
    }
  }
}

module.exports = { RoomManager, GAME_SPECS };
