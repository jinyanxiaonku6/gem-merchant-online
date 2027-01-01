'use strict';

const assert = require('assert');
const { RoomManager } = require('../src/roomManager');

// 1. 同一 socket 连续快速点击 5 次「加入房间」（无 token），绝不能刷出分身
{
  const rm = new RoomManager();
  const { room } = rm.createRoom({ hostName: '房主甲', gameType: 'abraca', socketId: 'sock_host', clientId: 'c_host_0001' });

  const first = rm.joinRoom({ code: room.code, name: '连点王', socketId: 'sock_guest', clientId: 'c_guest_0001' });
  assert.strictEqual(first.ok, true);
  assert.strictEqual(room.members.length, 2);

  for (let i = 0; i < 4; i++) {
    const dup = rm.joinRoom({ code: room.code, name: '连点王', socketId: 'sock_guest' });
    assert.strictEqual(dup.ok, true);
    assert.strictEqual(dup.playerId, first.playerId);
    assert.strictEqual(dup.token, first.token);
    assert.strictEqual(dup.reconnected, true);
  }
  assert.strictEqual(room.members.length, 2, 'rapid clicks on same socket must never create duplicate seats');
}

// 2. 模拟微信切出去发链接再点回来：房主断线，本地 token/clientId/syncCode 全丢，仅同名重新进入 → 自动认领原房主席位！
{
  const rm = new RoomManager();
  const { room, playerId: hostId } = rm.createRoom({
    hostName: '阿巴阿巴',
    gameType: 'modern-art',
    socketId: 'sock_wx_old',
    clientId: 'c_wx_old_111',
  });
  // 房主切出微信导致旧 socket 断开（非显式退出）
  rm.leaveBySocket('sock_wx_old', false);
  assert.strictEqual(room.members.length, 1);
  assert.strictEqual(room.members[0].connected, false);
  assert.strictEqual(room.hostId, hostId);

  // 房主点链接重进，假设微信清光了本地 token 与 clientId，仅保留了昵称
  const back = rm.joinRoom({
    code: room.code,
    name: '阿巴阿巴',
    token: null,
    clientId: 'c_wx_fresh_222',
    socketId: 'sock_wx_new',
  });
  assert.strictEqual(back.ok, true);
  assert.strictEqual(back.reconnected, true);
  assert.strictEqual(back.playerId, hostId, 'must reclaim original host seat');
  assert.strictEqual(room.members.length, 1, 'must NOT create a clone member');
  assert.strictEqual(room.hostId, hostId, 'must still be host');
  assert.strictEqual(room.members[0].connected, true, 'host must be online again');
}

// 3. 按持久化 clientId（Cookie 保留）或云端登录码 syncCode 重连，哪怕换了昵称/换了浏览器也不产生分身
{
  const rm = new RoomManager();
  const { room, playerId: hostId } = rm.createRoom({
    hostName: '奶龙商行',
    gameType: 'for-sale',
    socketId: 'sock_1',
    clientId: 'c_persist_9999',
    syncCode: 'FC-8K3M-92QP',
  });
  rm.leaveBySocket('sock_1', false);

  const byCid = rm.joinRoom({
    code: room.code,
    name: '奶龙改名',
    token: null,
    clientId: 'c_persist_9999',
    socketId: 'sock_2',
  });
  assert.strictEqual(byCid.ok, true);
  assert.strictEqual(byCid.playerId, hostId);
  assert.strictEqual(room.members.length, 1);

  rm.leaveBySocket('sock_2', false);
  const bySync = rm.joinRoom({
    code: room.code,
    name: 'Safari玩家',
    token: null,
    clientId: 'c_safari_8888',
    syncCode: 'FC-8K3M-92QP',
    socketId: 'sock_3',
  });
  assert.strictEqual(bySync.ok, true);
  assert.strictEqual(bySync.playerId, hostId);
  assert.strictEqual(room.members.length, 1);
}

// 4. 在线成员不会被陌生同名玩家误抢席位
{
  const rm = new RoomManager();
  const { room, playerId: hostId } = rm.createRoom({
    hostName: '阿巴阿巴',
    gameType: 'skull',
    socketId: 'sock_online_host',
    clientId: 'c_device_A111',
  });
  const other = rm.joinRoom({
    code: room.code,
    name: '阿巴阿巴',
    socketId: 'sock_stranger',
    clientId: 'c_device_B222',
  });
  assert.strictEqual(other.ok, true);
  assert.strictEqual(other.reconnected, false);
  assert.notStrictEqual(other.playerId, hostId);
  assert.strictEqual(room.members.length, 2);
}

// 5. 房主离线时，其他在线成员可一键接管房主并踢掉离线空位或开局
{
  const rm = new RoomManager();
  const { room, playerId: hostId } = rm.createRoom({
    hostName: '旧房主',
    gameType: 'love-letter',
    socketId: 'sock_old_host',
    clientId: 'c_h1_1111',
  });
  const g = rm.joinRoom({
    code: room.code,
    name: '在线好友',
    socketId: 'sock_friend',
    clientId: 'c_f1_2222',
  });
  assert.strictEqual(g.ok, true);

  // 房主在线时禁止抢房主
  const blocked = rm.claimHost(room.code, g.playerId);
  assert.strictEqual(blocked.ok, false);

  // 房主离线后允许接管
  rm.leaveBySocket('sock_old_host', false);
  const taken = rm.claimHost(room.code, g.playerId);
  assert.strictEqual(taken.ok, true);
  assert.strictEqual(room.hostId, g.playerId);

  // 新房主可移除离线旧席位
  const kicked = rm.removeMember(room.code, g.playerId, hostId);
  assert.strictEqual(kicked.ok, true);
  assert.strictEqual(room.members.length, 1);
}

console.log('ALL ROOM-MANAGER TESTS PASSED: rapid-join dedup, WeChat host reclaim, clientId/syncCode restore & offline host takeover verified.');
