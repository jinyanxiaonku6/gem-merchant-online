'use strict';

const HISTORY_KEY = 'fangcun_match_history_v1';
const MAX_HISTORY = 120;

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {}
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
    players: game.rankings.map((r) => ({
      name: r.name,
      rank: r.rank,
      isMe: r.id === youId,
      isAI: Boolean(r.isAI),
      scoreText: formatScoreText(gt, r),
    })),
  };

  list.unshift(entry);
  if (list.length > MAX_HISTORY) list.length = MAX_HISTORY;
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch {}
  return entry;
}

function fmtDate(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function renderHistoryModalHtml(filterGame = 'all', gameNames = {}) {
  const all = loadHistory();
  const filtered = filterGame === 'all' ? all : all.filter((x) => x.gameType === filterGame);
  const total = filtered.length;
  const wins = filtered.filter((x) => x.won).length;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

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
    : `<div class="hist-empty">${all.length === 0 ? '暂无已完赛记录，打完任意一局游戏后会自动永久保存在本机！' : '该游戏暂无已完赛记录'}</div>`;

  return `
    <div class="hist-summary">
      <div class="hist-stat"><span>总对局</span><b>${total}</b></div>
      <div class="hist-stat gold"><span>夺冠场次</span><b>${wins}</b></div>
      <div class="hist-stat good"><span>胜率</span><b>${winRate}%</b></div>
    </div>
    <div class="rules-tabs wrap" style="margin-bottom:10px;">${tabs}</div>
    <div class="hist-list">${cardsHtml}</div>
    ${all.length > 0 ? '<div class="hist-foot"><button type="button" class="btn-link danger-link" id="btn-clear-history">清空本机对局记录</button></div>' : ''}
  `;
}
