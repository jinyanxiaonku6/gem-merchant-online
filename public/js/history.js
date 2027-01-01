'use strict';

const HISTORY_KEY = 'fangcun_match_history_v1';
const SYNC_CODE_KEY = 'fangcun_sync_code_v1';
const MAX_HISTORY = 200;

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function getSyncCode() {
  try {
    const raw = (localStorage.getItem(SYNC_CODE_KEY) || '').trim();
    return raw || null;
  } catch {
    return null;
  }
}

export function setSyncCode(code) {
  try {
    if (code) localStorage.setItem(SYNC_CODE_KEY, String(code).trim().toUpperCase());
    else localStorage.removeItem(SYNC_CODE_KEY);
  } catch {}
}

export function clearSyncCode() {
  setSyncCode(null);
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveHistoryList(list) {
  try {
    const trimmed = Array.isArray(list) ? list.slice(0, MAX_HISTORY) : [];
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {}
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {}
}

export function getGuestLocalMatches() {
  return loadHistory().filter((x) => x && !x.ownerCode);
}

export function getPendingOwnedMatches(code) {
  if (!code) return [];
  return loadHistory().filter((x) => x && (x.ownerCode === code || !x.ownerCode));
}

export function replaceHistoryWithCloud(code, serverMatches = []) {
  const normalized = (Array.isArray(serverMatches) ? serverMatches : []).map((m) => ({
    ...m,
    ownerCode: code,
  }));
  normalized.sort((a, b) => (b.at || 0) - (a.at || 0));
  saveHistoryList(normalized);
  return normalized;
}

export function formatScoreText(gt, r) {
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

export function recordMatchIfFinished({ room, game, youId, gameNames }) {
  if (!room || !game || game.phase !== 'finished' || !Array.isArray(game.rankings) || !game.rankings.length) {
    return null;
  }
  const gt = room.gameType || game.gameType || 'gem-merchant';
  const startKey = game.startedAt || (game.log && game.log.length && game.log[0].at) || game.rankings.map((r) => `${r.id}:${r.rank}`).join(',');
  const matchId = `${room.code}_${gt}_${startKey}`;
  const list = loadHistory();
  if (list.some((x) => x.id === matchId)) return null;

  const meRow = game.rankings.find((r) => r.id === youId);
  if (!meRow) return null;

  const activeCode = getSyncCode();
  const entry = {
    id: matchId,
    at: Date.now(),
    roomCode: room.code,
    gameType: gt,
    gameName: (gameNames && gameNames[gt]) || gt,
    myName: meRow.name,
    myRank: meRow.rank,
    totalPlayers: game.rankings.length,
    won: meRow.rank === 1,
    myScoreText: formatScoreText(gt, meRow),
    ownerCode: activeCode || null,
    players: game.rankings.map((r) => ({
      name: r.name,
      rank: r.rank,
      isMe: r.id === youId,
      isAI: Boolean(r.isAI),
      scoreText: formatScoreText(gt, r),
    })),
  };

  list.unshift(entry);
  saveHistoryList(list);
  return entry;
}

// ==================== 云端同步 API 调用 ====================
async function postJson(url, body) {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  const data = await resp.json().catch(() => ({ ok: false, error: '服务器响应异常' }));
  return data;
}

export async function fetchSyncStatus() {
  try {
    const resp = await fetch('/api/sync/status');
    const data = await resp.json();
    return Boolean(data && data.ok && data.enabled);
  } catch {
    return false;
  }
}

export async function apiCreateSyncCode({ nickname = '' } = {}) {
  const localMatches = getGuestLocalMatches();
  const data = await postJson('/api/sync/create', { nickname, localMatches });
  if (data && data.ok && data.code) {
    setSyncCode(data.code);
    replaceHistoryWithCloud(data.code, data.matches || []);
  }
  return data;
}

export async function apiLoginSyncCode({ code, nickname = '' } = {}) {
  const localMatches = getGuestLocalMatches();
  const data = await postJson('/api/sync/login', { code, nickname, localMatches });
  if (data && data.ok && data.code) {
    setSyncCode(data.code);
    replaceHistoryWithCloud(data.code, data.matches || []);
  }
  return data;
}

export async function apiRefreshCloudHistory(code, nickname = '') {
  if (!code) return { ok: false, error: '未绑定登录码' };
  // 先把本机可能尚未同步成功的该账号/游客记录幂等推送一次，同时拿回最新完整云端记录
  const localPending = getPendingOwnedMatches(code);
  if (localPending.length > 0) {
    const pushed = await postJson('/api/sync/push', { code, nickname, matches: localPending });
    if (pushed && pushed.ok) {
      replaceHistoryWithCloud(pushed.code || code, pushed.matches || []);
      return pushed;
    }
  }
  try {
    const resp = await fetch(`/api/sync/history?code=${encodeURIComponent(code)}`);
    const data = await resp.json();
    if (data && data.ok) {
      replaceHistoryWithCloud(data.code || code, data.matches || []);
    }
    return data;
  } catch {
    return { ok: false, error: '网络异常，暂无法连接云端' };
  }
}

export async function apiPushSingleMatch(code, nickname, entry) {
  if (!code || !entry) return null;
  try {
    const data = await postJson('/api/sync/push', { code, nickname, matches: [entry] });
    if (data && data.ok && Array.isArray(data.matches)) {
      replaceHistoryWithCloud(data.code || code, data.matches);
    }
    return data;
  } catch {
    return null;
  }
}

// ==================== UI 渲染 ====================
function fmtDate(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function renderLobbySyncBarHtml({ cloudEnabled = false, syncCode = null, syncing = false } = {}) {
  if (syncCode) {
    return `
      <div class="sync-lobby-bar synced">
        <div class="sync-lobby-left">
          <span class="sync-dot on"></span>
          <span class="sync-lobby-lbl">云同步登录码</span>
          <code class="sync-code-pill">${esc(syncCode)}</code>
        </div>
        <div class="sync-lobby-actions">
          <button type="button" class="chip-btn small" data-sync-copy-code>复制码</button>
          <button type="button" class="chip-btn small" data-sync-copy-link>同步链接</button>
          <button type="button" class="chip-btn small" data-open-history>战绩与管理</button>
        </div>
      </div>
    `;
  }
  if (!cloudEnabled) {
    return `
      <div class="sync-lobby-bar offline">
        <div class="sync-lobby-left">
          <span class="sync-dot"></span>
          <span class="sync-lobby-lbl">对局记录当前仅存于本机浏览器</span>
        </div>
        <div class="sync-lobby-actions">
          <button type="button" class="chip-btn small" data-open-history>我的对局记录</button>
        </div>
      </div>
    `;
  }
  return `
    <div class="sync-lobby-bar">
      <div class="sync-lobby-left">
        <span class="sync-dot ready"></span>
        <span class="sync-lobby-lbl">多设备同步：未绑定登录码（换设备不丢战绩）</span>
      </div>
      <div class="sync-lobby-actions">
        <button type="button" class="chip-btn small active" data-sync-create ${syncing ? 'disabled' : ''}>${syncing ? '生成中…' : '生成登录码'}</button>
        <button type="button" class="chip-btn small" data-open-history>输入已有登录码</button>
      </div>
    </div>
  `;
}

export function renderHistoryModalHtml(
  filterGame = 'all',
  gameNames = {},
  { cloudEnabled = false, syncCode = null, syncing = false, syncNote = '' } = {}
) {
  const all = loadHistory();
  const filtered = filterGame === 'all' ? all : all.filter((x) => x.gameType === filterGame);
  const total = filtered.length;
  const wins = filtered.filter((x) => x.won).length;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

  // 云端登录码同步卡片
  let syncPanelHtml = '';
  if (syncCode) {
    syncPanelHtml = `
      <div class="sync-panel synced">
        <div class="sync-panel-top">
          <div class="sync-panel-title-wrap">
            <span class="sync-badge on">☁ 云端同步已开启</span>
            <code class="sync-code-big">${esc(syncCode)}</code>
          </div>
          <div class="sync-panel-btns">
            <button type="button" class="chip-btn small active" data-sync-copy-code>复制登录码</button>
            <button type="button" class="chip-btn small" data-sync-copy-link>复制同步链接</button>
            <button type="button" class="chip-btn small" data-sync-refresh ${syncing ? 'disabled' : ''}>${syncing ? '同步中…' : '立即刷新'}</button>
            <button type="button" class="chip-btn small danger" data-sync-logout>切换 / 退出</button>
          </div>
        </div>
        <p class="sync-panel-desc">每局完赛后自动上传 Turso 云端保存；在手机或另一台电脑输入此登录码（或直接打开同步链接）即可同步全部 10 款游戏战绩。${syncNote ? ` <b>${esc(syncNote)}</b>` : ''}</p>
      </div>
    `;
  } else if (cloudEnabled) {
    const guestCount = getGuestLocalMatches().length;
    syncPanelHtml = `
      <div class="sync-panel">
        <div class="sync-panel-top">
          <div>
            <span class="sync-badge">☁ 云端登录码 · 跨设备同步</span>
            <p class="sync-panel-desc">免注册免密码：生成一个专属登录码，即可把${guestCount > 0 ? `本机已有 ${guestCount} 局战绩自动上云并` : ''}在手机/电脑间互通。</p>
          </div>
          <button type="button" class="btn btn-gold small" data-sync-create ${syncing ? 'disabled' : ''}>${syncing ? '生成中…' : '✨ 生成我的登录码'}</button>
        </div>
        <div class="sync-login-row">
          <input type="text" id="sync-code-input" class="sync-code-input" maxlength="16" placeholder="已有登录码？输入如 FC-8K3M-92QP" autocomplete="off" />
          <button type="button" class="btn btn-emerald small" id="btn-sync-login" ${syncing ? 'disabled' : ''}>${syncing ? '同步中…' : '登录同步'}</button>
        </div>
      </div>
    `;
  } else {
    syncPanelHtml = `
      <div class="sync-panel offline">
        <span class="sync-badge">本机保存模式</span>
        <p class="sync-panel-desc">云端数据库尚未在服务端配置环境变量，当前对局记录仅保存在本机浏览器缓存中。</p>
      </div>
    `;
  }

  // 各游戏场次统计
  const countsByGame = {};
  for (const item of all) countsByGame[item.gameType] = (countsByGame[item.gameType] || 0) + 1;

  const tabs = [
    `<button type="button" class="chip-btn small ${filterGame === 'all' ? 'active' : ''}" data-hist-filter="all">全部 (${all.length})</button>`,
    ...Object.entries(gameNames).map(([id, name]) => {
      const c = countsByGame[id] || 0;
      return `<button type="button" class="chip-btn small ${filterGame === id ? 'active' : ''}" data-hist-filter="${esc(id)}">${esc(name)}${c > 0 ? ` (${c})` : ''}</button>`;
    }),
  ].join('');

  const cardsHtml = filtered.length > 0
    ? filtered.map((m) => {
        const playersHtml = (m.players || []).map((p) => `
          <span class="hist-pchip ${p.isMe ? 'me' : ''} ${p.rank === 1 ? 'win' : ''}">
            #${p.rank} ${esc(p.name)}${p.isMe ? '(我)' : ''} <b>${esc(p.scoreText)}</b>
          </span>
        `).join('');
        return `
          <div class="hist-card ${m.won ? 'won' : ''}">
            <div class="hist-card-top">
              <span class="hist-game-tag">${esc(m.gameName)}</span>
              <span class="hist-rank-pill ${m.won ? 'win' : ''}">${m.won ? '🏆 第 1 名' : `第 ${m.myRank}/${m.totalPlayers} 名`}</span>
              <span class="hist-my-score">我的成绩：<b>${esc(m.myScoreText)}</b></span>
              <span class="hist-time">${fmtDate(m.at)} · 房号 ${esc(m.roomCode)}</span>
            </div>
            <div class="hist-players">${playersHtml}</div>
          </div>
        `;
      }).join('')
    : `<div class="hist-empty">${all.length === 0 ? '暂无已完赛记录，打完任意一局游戏后会自动保存！' : '该游戏暂无已完赛记录'}</div>`;

  return `
    ${syncPanelHtml}
    <div class="hist-summary">
      <div class="hist-stat"><span>总对局</span><b>${total}</b></div>
      <div class="hist-stat gold"><span>夺冠场次</span><b>${wins}</b></div>
      <div class="hist-stat good"><span>胜率</span><b>${winRate}%</b></div>
    </div>
    <div class="rules-tabs wrap" style="margin-bottom:10px;">${tabs}</div>
    <div class="hist-list">${cardsHtml}</div>
    ${all.length > 0 && !syncCode ? '<div class="hist-foot"><button type="button" class="btn-link danger-link" id="btn-clear-history">清空本机对局记录</button></div>' : ''}
  `;
}
