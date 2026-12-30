'use strict';

import { renderLogDrawer } from './logUI.js';

const $ = (id) => document.getElementById(id);

const TILE_NAMES = {
  blue: '钴蓝',
  yellow: '暖黄',
  red: '朱红',
  black: '墨黑',
  teal: '青绿',
  first: '先手',
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function tileSvg(color, size = 26) {
  if (color === 'first') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="1.5" y="1.5" width="25" height="25" rx="5" fill="#f8fafc" stroke="#1e3a8a" stroke-width="2"/>
      <text x="14" y="19" text-anchor="middle" font-size="14" font-weight="900" fill="#1e3a8a">1</text>
    </svg>`;
  }
  const map = {
    blue:   { bg: '#1d4ed8', bd: '#93c5fd', inner: '<polygon points="14,5 22,14 14,23 6,14" fill="#60a5fa"/><circle cx="14" cy="14" r="3" fill="#eff6ff"/>' },
    yellow: { bg: '#d97706', bd: '#fde68a', inner: '<circle cx="14" cy="14" r="7" fill="#fbbf24"/><circle cx="14" cy="14" r="3.5" fill="#fef9c3"/>' },
    red:    { bg: '#b91c1c', bd: '#fecaca', inner: '<path d="M14 5L17 11L23 14L17 17L14 23L11 17L5 14L11 11Z" fill="#fca5a5"/>' },
    black:  { bg: '#1e293b', bd: '#94a3b8', inner: '<path d="M14 5V23M5 14H23" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/><circle cx="14" cy="14" r="3" fill="#cbd5e1"/>' },
    teal:   { bg: '#0f766e', bd: '#99f6e4', inner: '<rect x="8" y="8" width="12" height="12" rx="3" transform="rotate(45 14 14)" fill="#2dd4bf"/><circle cx="14" cy="14" r="2.6" fill="#ccfbf1"/>' },
  };
  const cfg = map[color] || map.blue;
  return `<svg width="${size}" height="${size}" viewBox="0 0 28 28" aria-hidden="true">
    <rect x="1.5" y="1.5" width="25" height="25" rx="5" fill="${cfg.bg}" stroke="${cfg.bd}" stroke-width="1.8"/>
    ${cfg.inner}
  </svg>`;
}

function canPlaceOnLine(player, wallPattern, row, color) {
  if (row === -1) return { ok: true, reason: '' };
  const line = player.lines[row];
  if (line.count >= line.capacity) return { ok: false, reason: '已满' };
  if (line.color !== null && line.color !== color) return { ok: false, reason: '异色' };
  const col = wallPattern[row].indexOf(color);
  if (player.wall[row][col]) return { ok: false, reason: '墙已有' };
  return { ok: true, reason: '' };
}

function scorePreview(wall, row, col) {
  let h = 1;
  for (let c = col - 1; c >= 0 && wall[row][c]; c--) h++;
  for (let c = col + 1; c < 5 && wall[row][c]; c++) h++;
  let v = 1;
  for (let r = row - 1; r >= 0 && wall[r][col]; r--) v++;
  for (let r = row + 1; r < 5 && wall[r][col]; r++) v++;
  if (h === 1 && v === 1) return 1;
  return (h > 1 ? h : 0) + (v > 1 ? v : 0);
}

export function renderAzulScreen({ room, game, youId, pick }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isMyTurn = game.phase === 'drafting' && game.currentPlayerId === youId;
  const active = game.players.find((p) => p.id === game.currentPlayerId);

  $('az-room-code').textContent = room.code;
  $('az-round-pill').textContent = `第 ${game.round} 轮 · 袋剩 ${game.bagCount}`;

  const turnEl = $('az-turn-indicator');
  turnEl.classList.toggle('mine', isMyTurn);
  if (game.phase === 'finished') turnEl.textContent = '对局已结束';
  else if (isMyTurn) {
    turnEl.textContent = pick
      ? `已选 ${pick.count} 块${TILE_NAMES[pick.color]}，请点高亮图案行放入`
      : '轮到你！先点工坊/中央某色瓷砖';
  } else {
    turnEl.textContent = `轮到 ${active ? active.name : ''} 挑砖`;
  }

  // 工坊 + 中央池（空工坊保留清晰编号角标，方便对照战报）
  const factoriesHtml = game.factories.map((f, fIdx) => {
    if (f.length === 0) return `<div class="az-factory empty"><span class="az-fnum">${fIdx + 1}</span><span class="az-empty-lbl">空</span></div>`;
    const tiles = f.map((color) => {
      const sel = pick && pick.source === 'factory' && pick.factoryIndex === fIdx && pick.color === color;
      return `<button type="button" class="az-tile-btn ${sel ? 'selected' : ''}" data-az-pick="factory" data-az-fidx="${fIdx}" data-az-color="${color}" ${isMyTurn ? '' : 'disabled'} title="拿走此工坊所有${TILE_NAMES[color]}砖">${tileSvg(color, 26)}</button>`;
    }).join('');
    return `<div class="az-factory"><span class="az-fnum">${fIdx + 1}</span><div class="az-fgrid">${tiles}</div></div>`;
  }).join('');

  // 中央池按颜色分组显示数量，好点好数
  const centerGroups = ['blue', 'yellow', 'red', 'black', 'teal']
    .map((c) => ({ color: c, count: game.center.filter((t) => t === c).length }))
    .filter((g) => g.count > 0);
  const centerHtml = centerGroups.map((g) => {
    const sel = pick && pick.source === 'center' && pick.color === g.color;
    return `<button type="button" class="az-center-chip ${sel ? 'selected' : ''}" data-az-pick="center" data-az-fidx="-1" data-az-color="${g.color}" ${isMyTurn ? '' : 'disabled'} title="拿走中央所有 ${g.count} 块${TILE_NAMES[g.color]}">${tileSvg(g.color, 24)}<b>×${g.count}</b></button>`;
  }).join('');

  $('az-supply-area').innerHTML = `
    <div class="az-factories-grid">${factoriesHtml}</div>
    <div class="az-center-pool">
      <div class="az-center-label">中央公共池 ${game.centerHasFirstToken ? '<span class="az-first-note">含先手 -1 分</span>' : ''}</div>
      <div class="az-center-items">
        ${game.centerHasFirstToken ? `<span class="az-first-badge" title="本轮第一个从中央池拿砖的玩家会获得此标记并扣1分，下轮优先">${tileSvg('first', 24)}</span>` : ''}
        ${centerHtml || '<span class="muted">暂无剩余瓷砖</span>'}
      </div>
    </div>
    ${game.lastAction ? `<div class="live-feed-line">最新动态：${esc(game.lastAction.text)}</div>` : ''}
    ${game.lastRoundScoreNote ? `<div class="az-score-note">${esc(game.lastRoundScoreNote)}</div>` : ''}
  `;

  // 我的棋盘（左侧 5 行图案线 + 右侧 5×5 釉面墙 + 下方 7 格地板）
  const rowsHtml = [0, 1, 2, 3, 4].map((r) => {
    const line = me.lines[r];
    const slots = [];
    for (let s = 0; s < line.capacity; s++) {
      const filled = s < line.count;
      slots.push(`<span class="az-slot ${filled ? 'filled' : ''}">${filled ? tileSvg(line.color, 22) : ''}</span>`);
    }

    let placeHint = '';
    let rowCls = '';
    let clickable = false;
    if (isMyTurn && pick) {
      const check = canPlaceOnLine(me, game.wallPattern, r, pick.color);
      if (check.ok) {
        clickable = true;
        rowCls = 'can-place';
        const space = line.capacity - line.count;
        const placed = Math.min(space, pick.count);
        const overflow = Math.max(0, pick.count - space);
        if (line.count + placed === line.capacity) {
          const col = game.wallPattern[r].indexOf(pick.color);
          const pts = scorePreview(me.wall, r, col);
          placeHint = `<span class="az-hint ok">满!+${pts}分${overflow > 0 ? ` 溢${overflow}` : ''}</span>`;
        } else {
          placeHint = `<span class="az-hint">放${placed}${overflow > 0 ? ` 溢${overflow}` : ''}</span>`;
        }
      } else {
        rowCls = 'blocked';
        placeHint = `<span class="az-hint no">${check.reason}</span>`;
      }
    }

    const wallCells = game.wallPattern[r].map((wc, cIdx) => {
      const pasted = me.wall[r][cIdx];
      const highlightTarget = isMyTurn && pick && clickable && wc === pick.color;
      return `<span class="az-wall-cell ${pasted ? 'pasted' : 'ghost'} ${highlightTarget ? 'target' : ''}">${tileSvg(wc, 22)}</span>`;
    }).join('');

    return `
      <div class="az-board-row">
        <button type="button" class="az-line-btn ${rowCls}" ${clickable ? `data-az-row="${r}"` : 'disabled'}>
          <div class="az-slots-wrap">${slots.join('')}</div>
          ${placeHint}
        </button>
        <span class="az-row-arrow">→</span>
        <div class="az-wall-row">${wallCells}</div>
      </div>
    `;
  }).join('');

  const floorSlots = game.floorPenalties.map((pen, idx) => {
    const item = me.floor[idx];
    return `<div class="az-floor-slot ${item ? 'filled' : ''}"><span class="az-fpen">${pen}</span>${item ? tileSvg(item, 19) : ''}</div>`;
  }).join('');

  const floorCanClick = isMyTurn && Boolean(pick);
  $('az-my-board').innerHTML = `
    <div class="az-board-head">
      <span class="my-name">${esc(me.name)}（我的瓷砖墙）</span>
      <span class="score-badge">${me.score} 分</span>
      ${pick ? `<button type="button" class="icon-btn" id="az-btn-cancel-pick">取消已选(${TILE_NAMES[pick.color]}×${pick.count})</button>` : '<span class="az-mini-tip">满行贴墙 · 横/竖连线累加得分</span>'}
    </div>
    <div class="az-matrix">${rowsHtml}</div>
    <button type="button" class="az-floor-bar ${floorCanClick ? 'can-place' : ''}" ${floorCanClick ? 'data-az-row="-1"' : 'disabled'}>
      <span class="az-floor-title">地板扣分区 ${floorCanClick ? '（点此弃置）' : ''}</span>
      <div class="az-floor-slots">${floorSlots}</div>
    </button>
  `;

  // 底部全员迷你墙同屏对比（包含本人在最左侧，一眼对比全员分数、花砖墙与图案行）
  const myIdx = game.players.findIndex((p) => p.id === youId);
  const ordered = [];
  for (let i = 0; i < game.players.length; i++) ordered.push(game.players[(myIdx + i) % game.players.length]);

  $('az-opponents-row').innerHTML = ordered.map((p) => {
    const isSelf = p.id === youId;
    const isAct = p.id === game.currentPlayerId && game.phase === 'drafting';
    const miniWall = p.wall.map((row, r) => row.map((on, c) => `<i class="az-mw-dot ${on ? `on c-${game.wallPattern[r][c]}` : ''}"></i>`).join('')).join('');
    const activeLines = p.lines
      .filter((l) => l.count > 0 && l.color)
      .map((l) => `<span class="az-opp-lpill c-${l.color}">行${l.row + 1}:${TILE_NAMES[l.color][0]}×${l.count}/${l.capacity}</span>`)
      .join('');
    return `
      <div class="az-opp-card ${isSelf ? 'is-self' : ''} ${isAct ? 'active-turn' : ''}">
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}${isSelf ? '（我）' : ''}</span>
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
            ${isAct ? '<span class="badge active-pill">挑砖中</span>' : ''}
          </div>
          <span class="score-badge">${p.score}分</span>
        </div>
        <div class="az-opp-body">
          <div class="az-mini-wall">${miniWall}</div>
          <div class="az-opp-meta">
            <div class="az-opp-lines">${activeLines || '<span class="muted">图案行空</span>'}</div>
            <div class="az-opp-floor">地板：${p.floor.length} 格</div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  renderLogDrawer(game.log, 'R');
}
