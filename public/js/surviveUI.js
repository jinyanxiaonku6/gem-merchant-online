'use strict';

import { renderLogDrawer, renderRecentFeedHtml } from './logUI.js';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// 13 行 × 13/12 列官方比例尖顶六角棋盘（163 格：40 岛屿 + 119 海域 + 4 安全岛，海距 5 格）
const BOARD_ROWS = 13;
const SAFE_COORDS = new Map([
  ['0_0', '西北'],
  ['12_0', '东北'],
  ['0_12', '西南'],
  ['12_12', '东南'],
]);

const HEX_R = 21;
const HEX_W = HEX_R * Math.sqrt(3);
const OX = 38;
const OY = 32;
const VB_W = 548;
const VB_H = 442;

function offsetToAxial(col, row) {
  return { q: col - Math.floor(row / 2), r: row };
}

function hexCenter(col, row) {
  return {
    x: OX + HEX_W * (col + (row % 2 === 1 ? 0.5 : 0)),
    y: OY + HEX_R * 1.5 * row,
  };
}

function hexPolygonPoints(cx, cy, r = HEX_R - 1.1) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

// 构建前端网格 + 珊瑚登岸格（紧邻四角安全岛的海域格）
const BOARD_CELLS = [];
const CELL_BY_ID = new Map();
const CELL_BY_AXIAL = new Map();
for (let row = 0; row < BOARD_ROWS; row++) {
  const cols = row % 2 === 0 ? 13 : 12;
  for (let col = 0; col < cols; col++) {
    const id = `${col}_${row}`;
    const { x, y } = hexCenter(col, row);
    const { q, r } = offsetToAxial(col, row);
    const cell = {
      id,
      col,
      row,
      q,
      r,
      x,
      y,
      isSafe: SAFE_COORDS.has(id),
      safeShort: SAFE_COORDS.get(id) || '',
      isReef: false,
      points: hexPolygonPoints(x, y),
    };
    BOARD_CELLS.push(cell);
    CELL_BY_ID.set(id, cell);
    CELL_BY_AXIAL.set(`${q},${r}`, cell);
  }
}
const AXIAL_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
for (const sId of SAFE_COORDS.keys()) {
  const sc = CELL_BY_ID.get(sId);
  if (!sc) continue;
  for (const [dq, dr] of AXIAL_DIRS) {
    const nb = CELL_BY_AXIAL.get(`${sc.q + dq},${sc.r + dr}`);
    if (nb && !nb.isSafe) nb.isReef = true;
  }
}

function creatureSvg(type, cx, cy, selectable = false, selected = false, id = '') {
  const cls = `sv-creature ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''}`;
  const attr = `data-sv-creature="${esc(id)}"`;
  if (type === 'shark') {
    return `
      <g class="${cls}" ${attr} transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
        <circle r="9.5" fill="rgba(15,23,42,0.78)" stroke="${selected ? '#fde047' : (selectable ? '#fb7185' : '#94a3b8')}" stroke-width="${selected ? 2.2 : 1.3}" />
        <path d="M-5.5,4 C-3,-1.5 -1,-6.5 2.5,-7.5 C1.5,-1.5 3.2,1.8 5.5,4 Q0,2.5 -5.5,4 Z" fill="#cbd5e1" stroke="#0f172a" stroke-width="0.8" />
      </g>
    `;
  }
  if (type === 'whale') {
    return `
      <g class="${cls}" ${attr} transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
        <circle r="9.8" fill="rgba(7,89,133,0.86)" stroke="${selected ? '#fde047' : (selectable ? '#fb7185' : '#7dd3fc')}" stroke-width="${selected ? 2.2 : 1.3}" />
        <path d="M-6.5,1.5 C-6.5,-4 -1,-5.5 3,-2.5 C5,-1 5.5,-3 7,-4 C6.5,-0.5 5,1 6.5,3 C4,2.5 3,4 0,4 C-4,4 -6.5,3 -6.5,1.5 Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="0.8" />
        <circle cx="-2.8" cy="-0.8" r="0.9" fill="#0f172a" />
      </g>
    `;
  }
  return `
    <g class="${cls}" ${attr} transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
      <circle r="10.2" fill="rgba(127,29,29,0.88)" stroke="${selected ? '#fde047' : (selectable ? '#fb7185' : '#f87171')}" stroke-width="${selected ? 2.4 : 1.4}" />
      <path d="M-5.5,4 C-4.8,-1.5 -1.5,-1.5 -0.8,1.5 C0,4 2.5,4 3.2,0 C4,-4 1.5,-6.5 4.8,-6.5 C6.5,-6.5 6.5,-4 4.8,-3.2" fill="none" stroke="#4ade80" stroke-width="2.2" stroke-linecap="round" />
      <circle cx="5" cy="-5.2" r="1.1" fill="#fde047" />
    </g>
  `;
}

function boatSvg(boat, pax, playerMap, cx, cy, canClick, isSelected, myId, explorerTargets) {
  const stroke = isSelected ? '#fde047' : canClick ? '#38bdf8' : '#d97706';
  const paxOffsets = [[-7, 0], [0, 0], [7, 0]];
  const paxHtml = pax.slice(0, 3).map((e, i) => {
    const owner = playerMap[e.ownerId];
    const fill = owner ? owner.color.hex : '#cbd5e1';
    const [dx, dy] = paxOffsets[i];
    const mine = e.ownerId === myId;
    const canMoveExp = mine && Boolean(explorerTargets && explorerTargets[e.id]);
    return `
      <g class="sv-boat-pax ${canMoveExp ? 'clickable' : ''}" data-sv-exp="${esc(e.id)}" transform="translate(${dx},${dy})">
        <circle r="3.9" fill="${fill}" stroke="#0f172a" stroke-width="1" />
        ${e.value != null ? `<text y="2.3" text-anchor="middle" font-size="6.4" font-weight="900" fill="#0f172a">${e.value}</text>` : ''}
      </g>
    `;
  }).join('');

  return `
    <g class="sv-boat ${canClick ? 'clickable' : ''} ${isSelected ? 'selected' : ''}" data-sv-boat="${esc(boat.id)}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
      <path d="M-13,-3 L-9.5,5.5 L9.5,5.5 L13,-3 Q0,-5.5 -13,-3 Z" fill="#92400e" stroke="${stroke}" stroke-width="${isSelected ? 2.2 : 1.4}" />
      ${paxHtml}
    </g>
  `;
}

function explorerSvg(e, owner, cx, cy, clickable, selected) {
  const fill = owner ? owner.color.hex : '#e2e8f0';
  const ring = selected ? '#fde047' : clickable ? '#ffffff' : '#0f172a';
  const sw = selected ? 2.4 : clickable ? 1.8 : 1.1;
  const swimWave = e.status === 'swimmer'
    ? `<path d="M-6.5,6.5 Q-3,4 0,6.5 T6.5,6.5" fill="none" stroke="#7dd3fc" stroke-width="1.3" stroke-linecap="round" />`
    : '';
  // 官方暗分规则：对局中仅展示经典探险者小人轮廓，终局后才亮出真实分值
  const inner = e.value != null
    ? `<text y="2.8" text-anchor="middle" font-size="8.6" font-weight="900" fill="#0f172a">${e.value}</text>`
    : `<circle cy="-1.6" r="2.1" fill="#0f172a" opacity="0.72" /><path d="M-3.5,4.2 C-3.2,1.2 3.2,1.2 3.5,4.2 Z" fill="#0f172a" opacity="0.72" />`;
  return `
    <g class="sv-exp ${clickable ? 'clickable' : ''} ${selected ? 'selected' : ''}" data-sv-exp="${esc(e.id)}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
      ${swimWave}
      <circle r="6.8" fill="${fill}" stroke="${ring}" stroke-width="${sw}" />
      ${inner}
    </g>
  `;
}

function terrainAccentSvg(terrain, cx, cy) {
  if (terrain === 'beach') {
    return `<circle cx="${(cx - 6).toFixed(1)}" cy="${(cy + 8.5).toFixed(1)}" r="1.2" fill="rgba(120,53,15,0.32)" /><circle cx="${(cx + 7).toFixed(1)}" cy="${(cy + 8).toFixed(1)}" r="1.0" fill="rgba(120,53,15,0.28)" />`;
  }
  if (terrain === 'forest') {
    return `<polygon points="${(cx - 8.5).toFixed(1)},${(cy + 10).toFixed(1)} ${(cx - 5.5).toFixed(1)},${(cy + 3.5).toFixed(1)} ${(cx - 2.5).toFixed(1)},${(cy + 10).toFixed(1)}" fill="rgba(6,78,59,0.5)" /><polygon points="${(cx + 3.5).toFixed(1)},${(cy + 10).toFixed(1)} ${(cx + 6.5).toFixed(1)},${(cy + 4.5).toFixed(1)} ${(cx + 9.5).toFixed(1)},${(cy + 10).toFixed(1)}" fill="rgba(6,78,59,0.45)" />`;
  }
  if (terrain === 'mountain') {
    return `<path d="M${(cx - 8.5).toFixed(1)},${(cy + 10).toFixed(1)} L${(cx - 2.5).toFixed(1)},${(cy + 1).toFixed(1)} L${(cx + 3).toFixed(1)},${(cy + 10).toFixed(1)} M${(cx + 1).toFixed(1)},${(cy + 10).toFixed(1)} L${(cx + 6.2).toFixed(1)},${(cy + 3).toFixed(1)} L${(cx + 10.5).toFixed(1)},${(cy + 10).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.3" stroke-linejoin="round" />`;
  }
  return '';
}

export function renderSurviveScreen({ room, game, youId, selection, setupValue, onSetupValueChange }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const myTurn = game.currentPlayerId === youId && game.phase !== 'finished';
  const active = game.players.find((p) => p.id === game.currentPlayerId);
  const playerMap = {};
  for (const p of game.players) playerMap[p.id] = p;

  const legal = game.legalTargets || { explorerTargets: {}, boatTargets: {}, creatureTargets: {} };

  // 自动确保选中的待放分值合法（默认选当前最大未放分值）
  let activeSetupVal = setupValue;
  if (game.phase === 'setup_explorers' && me.unplacedValues && me.unplacedValues.length > 0) {
    if (!me.unplacedValues.includes(activeSetupVal)) {
      activeSetupVal = me.unplacedValues[0];
      if (typeof onSetupValueChange === 'function') onSetupValueChange(activeSetupVal);
    }
  }

  $('sv-room-code').textContent = room.code;
  $('sv-round-pill').textContent = game.phase.startsWith('setup') ? '布放阶段' : `第 ${game.round} 轮`;

  const tc = game.terrainCounts || { beach: 0, forest: 0, mountain: 0 };
  const tierNow = game.sinkableTerrain;
  $('sv-terrain-pill').innerHTML = `
    <span class="${tierNow === 'beach' ? 'sv-tier-now' : ''}">沙滩 <b>${tc.beach}</b></span> ·
    <span class="${tierNow === 'forest' ? 'sv-tier-now' : ''}">森林 <b>${tc.forest}</b></span> ·
    <span class="${tierNow === 'mountain' ? 'sv-tier-now' : ''}">山脉 <b>${tc.mountain}</b></span>
  `;

  // 顶部回合提示
  const turnEl = $('sv-turn-indicator');
  turnEl.classList.toggle('mine', myTurn);
  if (game.phase === 'finished') {
    turnEl.textContent = '亚特兰蒂斯终局揭晓';
  } else if (game.phase === 'setup_explorers') {
    turnEl.textContent = myTurn
      ? `布放探险者 · 已选【${activeSetupVal}分】点空地落子（剩 ${me.unplacedCount} 人）`
      : `等待 ${active ? active.name : ''} 部署探险者…`;
  } else if (game.phase === 'setup_boats') {
    turnEl.textContent = myTurn
      ? `布放救生船 · 点亮青近海格放置（剩 ${me.unplacedBoats} 艘）`
      : `等待 ${active ? active.name : ''} 部署初始船只…`;
  } else if (game.phase === 'move') {
    turnEl.textContent = myTurn ? `1/3 移动阶段 · 剩 ${game.movesLeft} 步` : `轮到 ${active ? active.name : ''} 移动 (${game.movesLeft}步)`;
  } else if (game.phase === 'hand_monster') {
    turnEl.textContent = myTurn ? '秘宝驱离：点选海怪与空海域格' : `${active ? active.name : ''} 驱离海怪…`;
  } else if (game.phase === 'sink') {
    const tName = game.terrainMeta[tierNow] ? game.terrainMeta[tierNow].name : '岛屿';
    turnEl.textContent = myTurn ? `2/3 沉岛阶段 · 点 1 块${tName}沉没` : `轮到 ${active ? active.name : ''} 沉没${tName}`;
  } else if (game.phase === 'creature') {
    const cMeta = game.creatureMeta[game.dieResult];
    turnEl.textContent = myTurn
      ? `3/3 海怪骰【${cMeta ? cMeta.name : ''}】· 最多移 ${cMeta ? cMeta.maxSteps : 1} 格`
      : `${active ? active.name : ''} 移动【${cMeta ? cMeta.name : ''}】`;
  }

  // 高亮集合
  const destMap = new Map();
  if (myTurn && selection) {
    if (game.phase === 'move' && selection.kind === 'explorer') {
      for (const t of legal.explorerTargets[selection.id] || []) {
        destMap.set(t.hexId, { kind: t.mode === 'rescue' ? 'safe' : 'move', mode: t.mode, boatId: t.boatId });
      }
    } else if (game.phase === 'move' && selection.kind === 'boat') {
      for (const t of legal.boatTargets[selection.id] || []) {
        const isDanger = t.hazards && (t.hazards.includes('whale') || t.hazards.includes('serpent'));
        destMap.set(t.hexId, { kind: isDanger ? 'danger' : 'move', mode: 'boat' });
      }
    } else if ((game.phase === 'creature' || game.phase === 'hand_monster') && selection.kind === 'creature') {
      for (const hId of legal.creatureTargets[selection.id] || []) {
        destMap.set(hId, { kind: game.phase === 'hand_monster' ? 'move' : 'danger', mode: 'creature' });
      }
    }
  }
  const setupHexSet = new Set(myTurn && (game.phase === 'setup_explorers' || game.phase === 'setup_boats') ? (game.setupHexes || []) : []);
  const sinkableSet = new Set(myTurn && game.phase === 'sink' ? (game.sinkableHexes || []) : []);

  // 按格索引单位
  const expByHex = {};
  for (const e of game.explorers) {
    if ((e.status === 'land' || e.status === 'swimmer') && e.hexId) {
      if (!expByHex[e.hexId]) expByHex[e.hexId] = [];
      expByHex[e.hexId].push(e);
    }
  }
  const boatByHex = {};
  for (const b of game.boats) {
    if (!boatByHex[b.hexId]) boatByHex[b.hexId] = [];
    boatByHex[b.hexId].push(b);
  }
  const paxByBoat = {};
  for (const e of game.explorers) {
    if (e.status === 'boat' && e.boatId) {
      if (!paxByBoat[e.boatId]) paxByBoat[e.boatId] = [];
      paxByBoat[e.boatId].push(e);
    }
  }
  const crByHex = {};
  for (const c of game.creatures) {
    if (!crByHex[c.hexId]) crByHex[c.hexId] = [];
    crByHex[c.hexId].push(c);
  }

  const hexLayer = [];
  const overlayLayer = [];

  for (const cell of BOARD_CELLS) {
    const tile = game.tiles[cell.id];
    const dest = destMap.get(cell.id);
    const isSinkable = sinkableSet.has(cell.id);
    const isSetupPick = setupHexSet.has(cell.id);

    let fillClass = cell.isReef ? 'sv-hex-reef' : 'sv-hex-sea';
    if (cell.isSafe) fillClass = 'sv-hex-safe';
    else if (tile) fillClass = `sv-hex-${tile.terrain}`;

    const actionClass = dest
      ? `sv-hex-target target-${dest.kind}`
      : isSetupPick
        ? (game.phase === 'setup_boats' ? 'sv-hex-setup-boat' : 'sv-hex-setup-land')
        : isSinkable
          ? 'sv-hex-sinkable'
          : '';

    const dataAttrs = dest
      ? `data-sv-dest="${cell.id}"`
      : isSetupPick
        ? (game.phase === 'setup_boats' ? `data-sv-setup-boat="${cell.id}"` : `data-sv-setup-land="${cell.id}"`)
        : isSinkable
          ? `data-sv-sink="${cell.id}"`
          : `data-sv-hex="${cell.id}"`;

    hexLayer.push(`
      <g class="sv-hex-cell ${fillClass} ${actionClass}" ${dataAttrs}>
        <polygon points="${cell.points}" />
        ${tile ? terrainAccentSvg(tile.terrain, cell.x, cell.y) : ''}
      </g>
    `);

    if (cell.isSafe) {
      const rescuedMap = (game.safeRescued && game.safeRescued[cell.id]) || {};
      const dots = game.players
        .filter((p) => (rescuedMap[p.id] || 0) > 0)
        .map((p, idx) => {
          const dx = (idx - 0.5) * 11;
          return `<g transform="translate(${(cell.x + dx).toFixed(1)},${(cell.y + 9.5).toFixed(1)})"><circle r="4.5" fill="${p.color.hex}" stroke="#022c22" stroke-width="0.9" /><text y="2.3" text-anchor="middle" font-size="6.4" font-weight="900" fill="#022c22">${rescuedMap[p.id]}</text></g>`;
        }).join('');
      overlayLayer.push(`
        <g pointer-events="none">
          <text x="${cell.x.toFixed(1)}" y="${(cell.y - 4.5).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="900" fill="#fef08a">${cell.safeShort}</text>
          <text x="${cell.x.toFixed(1)}" y="${(cell.y + 3.5).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="800" fill="#ecfdf5">安全岛</text>
          ${dots}
        </g>
      `);
    }

    if (dest) {
      const label = dest.kind === 'safe' ? '登岛' : dest.mode === 'board' || dest.mode === 'board_same' || dest.mode === 'boat_hop' ? '登船' : '';
      if (label) {
        overlayLayer.push(`<text x="${cell.x.toFixed(1)}" y="${(cell.y - 10).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="900" fill="#fef08a" pointer-events="none">${label}</text>`);
      }
    }
  }

  // 单位渲染
  const unitLayer = [];
  for (const cell of BOARD_CELLS) {
    const boats = boatByHex[cell.id] || [];
    const exps = expByHex[cell.id] || [];
    const crs = crByHex[cell.id] || [];

    for (const b of boats) {
      const canClickBoat = myTurn && game.phase === 'move' && Boolean(legal.boatTargets[b.id]);
      const isSel = Boolean(selection && selection.kind === 'boat' && selection.id === b.id);
      const byOffset = crs.length > 0 ? -5.5 : exps.length > 0 ? -4 : 1.5;
      unitLayer.push(
        boatSvg(b, paxByBoat[b.id] || [], playerMap, cell.x, cell.y + byOffset, canClickBoat, isSel, youId, legal.explorerTargets)
      );
    }

    if (exps.length > 0) {
      const offsets =
        exps.length === 1
          ? [[0, boats.length > 0 ? 8.5 : 0]]
          : exps.length === 2
            ? [[-7, 1.5], [7, 1.5]]
            : [[-7, -4.5], [7, -4.5], [0, 7]];
      exps.slice(0, 3).forEach((e, idx) => {
        const [dx, dy] = offsets[idx] || [0, 0];
        const clickable = myTurn && game.phase === 'move' && e.ownerId === youId && Boolean(legal.explorerTargets[e.id]);
        const isSel = Boolean(selection && selection.kind === 'explorer' && selection.id === e.id);
        unitLayer.push(explorerSvg(e, playerMap[e.ownerId], cell.x + dx, cell.y + dy, clickable, isSel));
      });
      if (exps.length > 3) {
        unitLayer.push(`<text x="${cell.x.toFixed(1)}" y="${(cell.y + 14.5).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="800" fill="#fde68a" pointer-events="none">+${exps.length - 3}</text>`);
      }
    }

    crs.forEach((c, idx) => {
      const selectable = myTurn && (game.phase === 'creature' || game.phase === 'hand_monster') && Boolean(legal.creatureTargets[c.id]);
      const isSel = Boolean(selection && selection.kind === 'creature' && selection.id === c.id);
      const dx = crs.length > 1 ? (idx === 0 ? -7 : 7) : 0;
      const dy = boats.length > 0 ? 7.5 : 0;
      unitLayer.push(creatureSvg(c.type, cell.x + dx, cell.y + dy, selectable, isSel, c.id));
    });
  }

  const destHitLayer = [];
  for (const [hId, info] of destMap.entries()) {
    const cell = CELL_BY_ID.get(hId);
    if (!cell) continue;
    destHitLayer.push(`<polygon class="sv-dest-hit target-${info.kind}" points="${cell.points}" data-sv-dest="${hId}" />`);
  }

  $('sv-board-wrap').innerHTML = `
    <svg class="sv-board-svg" viewBox="0 0 ${VB_W} ${VB_H}" role="img" aria-label="逃离绝命岛 13×13 远洋六角棋盘">
      <g class="sv-layer-hex">${hexLayer.join('')}</g>
      <g class="sv-layer-overlay">${overlayLayer.join('')}</g>
      <g class="sv-layer-units">${unitLayer.join('')}</g>
      <g class="sv-layer-hits">${destHitLayer.join('')}</g>
    </svg>
  `;

  // 右侧控制台
  const isSetup = game.phase === 'setup_explorers' || game.phase === 'setup_boats';
  const stepHtml = isSetup
    ? `
      <div class="sv-stepper two">
        <span class="${game.phase === 'setup_explorers' ? 'on' : ''}">① 选分放人</span>
        <span class="${game.phase === 'setup_boats' ? 'on' : ''}">② 沿海放船</span>
      </div>
    `
    : `
      <div class="sv-stepper">
        <span class="${game.phase === 'move' || game.phase === 'hand_monster' ? 'on' : ''}">1 移动 (${game.movesLeft})</span>
        <span class="${game.phase === 'sink' ? 'on' : ''}">2 沉岛</span>
        <span class="${game.phase === 'creature' ? 'on' : ''}">3 海怪</span>
      </div>
    `;

  let ctrlHtml = '';
  if (game.phase === 'finished') {
    ctrlHtml = `<div class="sv-ctrl-box"><div class="sv-ctrl-msg">对局已结束！所有探险者底部分值已在棋盘与结算榜公开。</div></div>`;
  } else if (game.phase === 'setup_explorers') {
    // 分组展示自己手里未放的分值按钮
    const valCounts = {};
    for (const v of me.unplacedValues || []) valCounts[v] = (valCounts[v] || 0) + 1;
    const poolChips = [6, 5, 4, 3, 2, 1]
      .filter((v) => valCounts[v] > 0)
      .map((v) => `
        <button type="button" class="sv-val-chip ${activeSetupVal === v ? 'active' : ''}" data-sv-pick-val="${v}" ${myTurn ? '' : 'disabled'}>
          <b>${v}分</b><em>×${valCounts[v]}</em>
        </button>
      `).join('');
    ctrlHtml = `
      <div class="sv-ctrl-box ${myTurn ? 'mine' : ''}">
        <div class="sv-ctrl-msg">${myTurn ? `选好分值后，点地图上<b>任意空岛屿</b>落子（落地即暗分，请记牢高分位置！）` : `等待 <b>${esc(active ? active.name : '')}</b> 落子…`}</div>
        <div class="sv-val-pool">${poolChips || '<span class="muted">你的 10 名探险者已全放完</span>'}</div>
        ${myTurn ? `<div class="sv-ctrl-btns"><button type="button" class="btn btn-outline small" id="sv-btn-auto-one">随机放 1 个</button><button type="button" class="btn btn-gold small" id="sv-btn-auto-rest">一键自动放完剩余</button></div>` : ''}
      </div>
    `;
  } else if (game.phase === 'setup_boats') {
    ctrlHtml = `
      <div class="sv-ctrl-box ${myTurn ? 'mine' : ''}">
        <div class="sv-ctrl-msg">${myTurn ? `点击地图上<b>青色高亮近海格</b>放置你的初始救生船（剩 ${me.unplacedBoats} 艘）` : `等待 <b>${esc(active ? active.name : '')}</b> 放置救生船…`}</div>
        ${myTurn ? `<div class="sv-ctrl-btns"><button type="button" class="btn btn-outline small" id="sv-btn-auto-one">随机放 1 艘</button><button type="button" class="btn btn-gold small" id="sv-btn-auto-rest">一键自动放完剩余</button></div>` : ''}
      </div>
    `;
  } else if (!myTurn) {
    ctrlHtml = `
      <div class="sv-ctrl-box">
        <div class="sv-ctrl-msg">当前由 <b>${esc(active ? active.name : '')}</b> 行动中…</div>
      </div>
    `;
  } else if (game.phase === 'move') {
    const selTip = selection
      ? (selection.kind === 'boat'
          ? '已选救生船：点高亮蓝格航行（红格有海怪）'
          : '已选探险者：点高亮绿/蓝格移动、登船或登安全岛')
      : '点白框己方探险者或蓝框救生船（空船也可划）';
    let quickSameBtn = '';
    if (selection && selection.kind === 'explorer') {
      const sameAct = (legal.explorerTargets[selection.id] || []).find((t) => t.mode === 'board_same' || t.mode === 'disembark_water');
      if (sameAct) {
        quickSameBtn = `<button type="button" class="btn btn-emerald small" data-sv-dest="${sameAct.hexId}">${sameAct.mode === 'board_same' ? '同格登船' : '同格跳水'}</button>`;
      }
    }
    ctrlHtml = `
      <div class="sv-ctrl-box mine">
        <div class="sv-ctrl-msg">剩 <b>${game.movesLeft}</b> 步 · ${selTip}</div>
        <div class="sv-ctrl-btns">
          ${quickSameBtn}
          ${selection ? '<button type="button" class="btn btn-outline small" id="sv-btn-clear-sel">取消选中</button>' : ''}
          <button type="button" class="btn btn-gold small" id="sv-btn-end-move">结束移动 → 沉岛</button>
        </div>
      </div>
    `;
  } else if (game.phase === 'hand_monster') {
    ctrlHtml = `
      <div class="sv-ctrl-box mine">
        <div class="sv-ctrl-msg">秘宝驱离：先点红圈海怪，再点蓝色空海域格移走它！</div>
        <div class="sv-ctrl-btns"><button type="button" class="btn btn-outline small" id="sv-btn-cancel-hand">取消驱离</button></div>
      </div>
    `;
  } else if (game.phase === 'sink') {
    const tName = game.terrainMeta[tierNow] ? game.terrainMeta[tierNow].name : '岛屿';
    ctrlHtml = `
      <div class="sv-ctrl-box mine">
        <div class="sv-ctrl-msg">点击棋盘上任意发金光的<b>${tName}</b>板块使其沉没！</div>
      </div>
    `;
  } else if (game.phase === 'creature') {
    const cMeta = game.creatureMeta[game.dieResult] || { name: '海怪', maxSteps: 1 };
    ctrlHtml = `
      <div class="sv-ctrl-box mine">
        <div class="sv-die-badge">海怪骰：<b>${cMeta.name}</b>（最多 ${cMeta.maxSteps} 格）</div>
        <div class="sv-ctrl-msg">${selection ? '点高亮红格发动袭击/巡游' : `先点地图红圈【${cMeta.name}】再选落点`}</div>
        <div class="sv-ctrl-btns"><button type="button" class="btn btn-outline small" id="sv-btn-skip-cr">跳过移动</button></div>
      </div>
    `;
  }

  // 我的秘宝手牌（行动板块可点，防御板块标注自动触发）
  const canUseHand = myTurn && game.phase === 'move' && !game.usedHandTileThisTurn;
  const handHtml = me.handTiles.length > 0
    ? `
      <div class="sv-hand-box">
        <div class="sv-sec-title">我的秘宝（${me.handTiles.length}）${game.usedHandTileThisTurn ? ' · 本回合已用' : ''}</div>
        <div class="sv-hand-list">
          ${me.handTiles.map((t) => {
            const isDef = t.kind === 'defense';
            return `
              <button type="button" class="sv-hand-btn ${isDef ? 'defense' : ''}" data-sv-hand="${esc(t.id)}" ${(!isDef && canUseHand) ? '' : 'disabled'} title="${esc(t.desc)}">
                <b>${esc(t.name)}${isDef ? ' [自动防]' : ''}</b>
                <small>${esc(t.desc)}</small>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `
    : '';

  // 全部玩家状态卡
  const playersHtml = game.players.map((p) => {
    const isAct = p.id === game.currentPlayerId && game.phase !== 'finished';
    const isMe = p.id === youId;
    const stats = isSetup
      ? `<span>已布人 <b>${10 - p.unplacedCount}/10</b></span><span>已布船 <b>${2 - p.unplacedBoats}/2</b></span>`
      : `<span>获救 <b>${p.rescuedCount}</b>${p.rescuedScore != null ? `(${p.rescuedScore}分)` : ''}</span><span>在逃 <b>${p.aliveCount}</b></span><span class="${p.deadCount > 0 ? 'danger-txt' : ''}">遇难 <b>${p.deadCount}</b></span><span>秘宝 <b>${p.handCount}</b></span>`;
    return `
      <div class="sv-player-card ${isAct ? 'active-turn' : ''}" style="--pc:${p.color.hex}">
        <div class="sv-pc-top">
          <span class="sv-pc-dot"></span>
          <span class="sv-pc-name">${esc(p.name)}${isMe ? ' (我)' : ''}</span>
          ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
          ${isAct ? '<span class="badge active-pill">行动中</span>' : ''}
        </div>
        <div class="sv-pc-stats">${stats}</div>
      </div>
    `;
  }).join('');

  // 右下常驻「近期动态」面板（一眼看清谁动了什么、沉了什么、死了谁）
  const recentFeedHtml = `
    <div class="sv-recent-panel">
      <div class="sv-recent-head">
        <span>近期动态</span>
        <button type="button" data-open-log class="btn-link sv-all-log-btn">完整战报</button>
      </div>
      <div class="sv-recent-list">
        ${renderRecentFeedHtml(game.log, 5, 'R')}
      </div>
    </div>
  `;

  $('sv-side-panel').innerHTML = `
    ${stepHtml}
    ${ctrlHtml}
    ${handHtml}
    <div class="sv-players-list">${playersHtml}</div>
    ${recentFeedHtml}
    <div class="sv-legend-bar">
      <span><b>鲨</b> 吃泳者(2)</span>
      <span><b>鲸</b> 翻船(3)</span>
      <span><b>蛇</b> 全灭(1)</span>
    </div>
  `;

  renderLogDrawer(game.log, 'R');
}
