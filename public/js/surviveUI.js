'use strict';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// 9 行 × 11/10 列尖顶六角棋盘几何（严格对齐服务端 surviveData.js）
const BOARD_ROWS = 9;
const SAFE_COORDS = new Map([
  ['0_0', '西北'],
  ['10_0', '东北'],
  ['0_8', '西南'],
  ['10_8', '东南'],
]);

const HEX_R = 27.5;
const HEX_W = HEX_R * Math.sqrt(3);
const OX = 46;
const OY = 38;
const VB_W = 592;
const VB_H = 424;

function hexCenter(col, row) {
  return {
    x: OX + HEX_W * (col + (row % 2 === 1 ? 0.5 : 0)),
    y: OY + HEX_R * 1.5 * row,
  };
}

function hexPolygonPoints(cx, cy, r = HEX_R - 1.3) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const BOARD_CELLS = [];
for (let row = 0; row < BOARD_ROWS; row++) {
  const cols = row % 2 === 0 ? 11 : 10;
  for (let col = 0; col < cols; col++) {
    const id = `${col}_${row}`;
    const { x, y } = hexCenter(col, row);
    BOARD_CELLS.push({
      id,
      col,
      row,
      x,
      y,
      isSafe: SAFE_COORDS.has(id),
      safeShort: SAFE_COORDS.get(id) || '',
      points: hexPolygonPoints(x, y),
    });
  }
}

function creatureSvg(type, cx, cy, selectable = false, selected = false, id = '') {
  const cls = `sv-creature ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''}`;
  const attr = `data-sv-creature="${esc(id)}"`;
  if (type === 'shark') {
    return `
      <g class="${cls}" ${attr} transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
        <circle r="11.5" fill="rgba(15,23,42,0.72)" stroke="${selected ? '#fde047' : (selectable ? '#fb7185' : '#94a3b8')}" stroke-width="${selected ? 2.4 : 1.4}" />
        <path d="M-7,5 C-4,-2 -1,-8 3,-9 C2,-2 4,2 7,5 Q0,3 -7,5 Z" fill="#cbd5e1" stroke="#0f172a" stroke-width="0.9" />
      </g>
    `;
  }
  if (type === 'whale') {
    return `
      <g class="${cls}" ${attr} transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
        <circle r="12" fill="rgba(7,89,133,0.82)" stroke="${selected ? '#fde047' : (selectable ? '#fb7185' : '#7dd3fc')}" stroke-width="${selected ? 2.4 : 1.4}" />
        <path d="M-8,2 C-8,-5 -1,-7 4,-3 C6,-1 7,-4 9,-5 C8,-1 6,1 8,4 C5,3 4,5 0,5 C-5,5 -8,4 -8,2 Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="0.9" />
        <circle cx="-3.5" cy="-1" r="1.1" fill="#0f172a" />
      </g>
    `;
  }
  // sea serpent
  return `
    <g class="${cls}" ${attr} transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
      <circle r="12.5" fill="rgba(127,29,29,0.85)" stroke="${selected ? '#fde047' : (selectable ? '#fb7185' : '#f87171')}" stroke-width="${selected ? 2.6 : 1.6}" />
      <path d="M-7,5 C-6,-2 -2,-2 -1,2 C0,5 3,5 4,0 C5,-5 2,-8 6,-8 C8,-8 8,-5 6,-4" fill="none" stroke="#4ade80" stroke-width="2.7" stroke-linecap="round" />
      <circle cx="6.2" cy="-6.4" r="1.4" fill="#fde047" />
    </g>
  `;
}

function boatSvg(boat, pax, playerMap, cx, cy, canClick, isSelected, myId, explorerTargets) {
  const stroke = isSelected ? '#fde047' : canClick ? '#38bdf8' : '#d97706';
  const paxOffsets = [[-9, 0], [0, 0], [9, 0]];
  const paxHtml = pax.slice(0, 3).map((e, i) => {
    const owner = playerMap[e.ownerId];
    const fill = owner ? owner.color.hex : '#cbd5e1';
    const [dx, dy] = paxOffsets[i];
    const mine = e.ownerId === myId;
    const canMoveExp = mine && Boolean(explorerTargets && explorerTargets[e.id]);
    return `
      <g class="sv-boat-pax ${canMoveExp ? 'clickable' : ''}" data-sv-exp="${esc(e.id)}" transform="translate(${dx},${dy})">
        <circle r="4.8" fill="${fill}" stroke="#0f172a" stroke-width="1.1" />
        ${e.value != null ? `<text y="2.6" text-anchor="middle" font-size="7.4" font-weight="900" fill="#0f172a">${e.value}</text>` : ''}
      </g>
    `;
  }).join('');

  return `
    <g class="sv-boat ${canClick ? 'clickable' : ''} ${isSelected ? 'selected' : ''}" data-sv-boat="${esc(boat.id)}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
      <path d="M-16,-4 L-12,7 L12,7 L16,-4 Q0,-7 -16,-4 Z" fill="#92400e" stroke="${stroke}" stroke-width="${isSelected ? 2.4 : 1.5}" />
      ${paxHtml}
    </g>
  `;
}

function explorerSvg(e, owner, cx, cy, clickable, selected) {
  const fill = owner ? owner.color.hex : '#e2e8f0';
  const ring = selected ? '#fde047' : clickable ? '#ffffff' : '#0f172a';
  const sw = selected ? 2.6 : clickable ? 1.9 : 1.2;
  const swimWave = e.status === 'swimmer'
    ? `<path d="M-8,8 Q-4,5 0,8 T8,8" fill="none" stroke="#7dd3fc" stroke-width="1.5" stroke-linecap="round" />`
    : '';
  return `
    <g class="sv-exp ${clickable ? 'clickable' : ''} ${selected ? 'selected' : ''}" data-sv-exp="${esc(e.id)}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
      ${swimWave}
      <circle r="8.2" fill="${fill}" stroke="${ring}" stroke-width="${sw}" />
      <text y="3.2" text-anchor="middle" font-size="9.8" font-weight="900" fill="#0f172a">${e.value != null ? e.value : '?'}</text>
    </g>
  `;
}

function terrainAccentSvg(terrain, cx, cy) {
  if (terrain === 'beach') {
    return `<circle cx="${(cx - 8).toFixed(1)}" cy="${(cy + 11).toFixed(1)}" r="1.4" fill="rgba(120,53,15,0.32)" /><circle cx="${(cx + 9).toFixed(1)}" cy="${(cy + 10).toFixed(1)}" r="1.2" fill="rgba(120,53,15,0.28)" />`;
  }
  if (terrain === 'forest') {
    return `<polygon points="${(cx - 11).toFixed(1)},${(cy + 13).toFixed(1)} ${(cx - 7).toFixed(1)},${(cy + 5).toFixed(1)} ${(cx - 3).toFixed(1)},${(cy + 13).toFixed(1)}" fill="rgba(6,78,59,0.5)" /><polygon points="${(cx + 5).toFixed(1)},${(cy + 13).toFixed(1)} ${(cx + 9).toFixed(1)},${(cy + 6).toFixed(1)} ${(cx + 13).toFixed(1)},${(cy + 13).toFixed(1)}" fill="rgba(6,78,59,0.45)" />`;
  }
  if (terrain === 'mountain') {
    return `<path d="M${(cx - 11).toFixed(1)},${(cy + 13).toFixed(1)} L${(cx - 3).toFixed(1)},${(cy + 1).toFixed(1)} L${(cx + 4).toFixed(1)},${(cy + 13).toFixed(1)} M${(cx + 1).toFixed(1)},${(cy + 13).toFixed(1)} L${(cx + 8).toFixed(1)},${(cy + 4).toFixed(1)} L${(cx + 14).toFixed(1)},${(cy + 13).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.26)" stroke-width="1.5" stroke-linejoin="round" />`;
  }
  return '';
}

export function renderSurviveScreen({ room, game, youId, selection }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const myTurn = game.currentPlayerId === youId && game.phase !== 'finished';
  const active = game.players.find((p) => p.id === game.currentPlayerId);
  const playerMap = {};
  for (const p of game.players) playerMap[p.id] = p;

  const legal = game.legalTargets || { explorerTargets: {}, boatTargets: {}, creatureTargets: {} };

  $('sv-room-code').textContent = room.code;
  $('sv-round-pill').textContent = `第 ${game.round} 轮`;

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
    turnEl.textContent = '亚特兰蒂斯终局结算';
  } else if (game.phase === 'move') {
    turnEl.textContent = myTurn ? `1/3 移动阶段 · 剩 ${game.movesLeft} 步` : `轮到 ${active ? active.name : ''} 移动 (${game.movesLeft}步)`;
  } else if (game.phase === 'hand_monster') {
    turnEl.textContent = myTurn ? '手牌调度：点选海怪与落点' : `${active ? active.name : ''} 调度海怪…`;
  } else if (game.phase === 'sink') {
    const tName = game.terrainMeta[tierNow] ? game.terrainMeta[tierNow].name : '岛屿';
    turnEl.textContent = myTurn ? `2/3 沉岛阶段 · 点 1 块${tName}沉没` : `轮到 ${active ? active.name : ''} 沉没${tName}`;
  } else if (game.phase === 'creature') {
    const cMeta = game.creatureMeta[game.dieResult];
    turnEl.textContent = myTurn
      ? `3/3 海怪骰【${cMeta ? cMeta.name : ''}】· 最多移 ${cMeta ? cMeta.maxSteps : 1} 格`
      : `${active ? active.name : ''} 移动【${cMeta ? cMeta.name : ''}】`;
  }

  // 解析当前选中实体的高亮可达格
  const destMap = new Map(); // hexId -> { kind: 'safe'|'move'|'danger', mode, boatId }
  if (myTurn && selection) {
    if (game.phase === 'move' && selection.kind === 'explorer') {
      const list = legal.explorerTargets[selection.id] || [];
      for (const t of list) {
        destMap.set(t.hexId, {
          kind: t.mode === 'rescue' ? 'safe' : 'move',
          mode: t.mode,
          boatId: t.boatId,
        });
      }
    } else if (game.phase === 'move' && selection.kind === 'boat') {
      const list = legal.boatTargets[selection.id] || [];
      for (const t of list) {
        const isDanger = t.hazards && (t.hazards.includes('whale') || t.hazards.includes('serpent'));
        destMap.set(t.hexId, { kind: isDanger ? 'danger' : 'move', mode: 'boat' });
      }
    } else if ((game.phase === 'creature' || game.phase === 'hand_monster') && selection.kind === 'creature') {
      const list = legal.creatureTargets[selection.id] || [];
      for (const hId of list) {
        destMap.set(hId, { kind: 'danger', mode: 'creature' });
      }
    }
  }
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

  // 1) 渲染六角格底板
  const hexLayer = [];
  const overlayLayer = [];

  for (const cell of BOARD_CELLS) {
    const tile = game.tiles[cell.id];
    const dest = destMap.get(cell.id);
    const isSinkable = sinkableSet.has(cell.id);

    let fillClass = 'sv-hex-sea';
    if (cell.isSafe) fillClass = 'sv-hex-safe';
    else if (tile) fillClass = `sv-hex-${tile.terrain}`;

    const actionClass = dest
      ? `sv-hex-target target-${dest.kind}`
      : isSinkable
        ? 'sv-hex-sinkable'
        : '';

    const dataAttrs = dest
      ? `data-sv-dest="${cell.id}"`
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
          const dx = (idx - 0.5) * 14;
          return `<g transform="translate(${(cell.x + dx).toFixed(1)},${(cell.y + 10).toFixed(1)})"><circle r="5.5" fill="${p.color.hex}" stroke="#022c22" stroke-width="1" /><text y="2.8" text-anchor="middle" font-size="7.6" font-weight="900" fill="#022c22">${rescuedMap[p.id]}</text></g>`;
        }).join('');
      overlayLayer.push(`
        <g pointer-events="none">
          <text x="${cell.x.toFixed(1)}" y="${(cell.y - 7).toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="900" fill="#fef08a">${cell.safeShort}</text>
          <text x="${cell.x.toFixed(1)}" y="${(cell.y + 3).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="800" fill="#ecfdf5">安全岛</text>
          ${dots}
        </g>
      `);
    }

    if (dest) {
      const label = dest.kind === 'safe' ? '登岛' : dest.mode === 'board' || dest.mode === 'board_same' ? '登船' : '';
      if (label) {
        overlayLayer.push(`<text x="${cell.x.toFixed(1)}" y="${(cell.y - 14).toFixed(1)}" text-anchor="middle" font-size="8.8" font-weight="900" fill="#fef08a" pointer-events="none">${label}</text>`);
      }
    }
  }

  // 2) 渲染船只、探险者、海怪
  const unitLayer = [];
  for (const cell of BOARD_CELLS) {
    const boats = boatByHex[cell.id] || [];
    const exps = expByHex[cell.id] || [];
    const crs = crByHex[cell.id] || [];

    // 船
    for (const b of boats) {
      const canClickBoat = myTurn && game.phase === 'move' && Boolean(legal.boatTargets[b.id]);
      const isSel = Boolean(selection && selection.kind === 'boat' && selection.id === b.id);
      const byOffset = crs.length > 0 ? -7 : exps.length > 0 ? -5 : 2;
      unitLayer.push(
        boatSvg(b, paxByBoat[b.id] || [], playerMap, cell.x, cell.y + byOffset, canClickBoat, isSel, youId, legal.explorerTargets)
      );
    }

    // 陆地探险者 / 水中游泳者
    if (exps.length > 0) {
      const offsets =
        exps.length === 1
          ? [[0, boats.length > 0 ? 11 : 0]]
          : exps.length === 2
            ? [[-9, 2], [9, 2]]
            : [[-9, -6], [9, -6], [0, 9]];
      exps.slice(0, 3).forEach((e, idx) => {
        const [dx, dy] = offsets[idx] || [0, 0];
        const clickable = myTurn && game.phase === 'move' && e.ownerId === youId && Boolean(legal.explorerTargets[e.id]);
        const isSel = Boolean(selection && selection.kind === 'explorer' && selection.id === e.id);
        unitLayer.push(explorerSvg(e, playerMap[e.ownerId], cell.x + dx, cell.y + dy, clickable, isSel));
      });
      if (exps.length > 3) {
        unitLayer.push(`<text x="${cell.x.toFixed(1)}" y="${(cell.y + 18).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#fde68a" pointer-events="none">+${exps.length - 3}</text>`);
      }
    }

    // 海怪
    crs.forEach((c, idx) => {
      const selectable = myTurn && (game.phase === 'creature' || game.phase === 'hand_monster') && Boolean(legal.creatureTargets[c.id]);
      const isSel = Boolean(selection && selection.kind === 'creature' && selection.id === c.id);
      const dx = crs.length > 1 ? (idx === 0 ? -9 : 9) : 0;
      const dy = boats.length > 0 ? 9 : 0;
      unitLayer.push(creatureSvg(c.type, cell.x + dx, cell.y + dy, selectable, isSel, c.id));
    });
  }

  // 高亮目的地的最顶层透明点击热区（确保即使目标格内有船/海怪也能一击命中！）
  const destHitLayer = [];
  for (const [hId, info] of destMap.entries()) {
    const cell = BOARD_CELLS.find((c) => c.id === hId);
    if (!cell) continue;
    destHitLayer.push(`
      <polygon class="sv-dest-hit target-${info.kind}" points="${cell.points}" data-sv-dest="${hId}" />
    `);
  }

  $('sv-board-wrap').innerHTML = `
    <svg class="sv-board-svg" viewBox="0 0 ${VB_W} ${VB_H}" role="img" aria-label="逃离绝命岛六角海岛棋盘">
      <g class="sv-layer-hex">${hexLayer.join('')}</g>
      <g class="sv-layer-overlay">${overlayLayer.join('')}</g>
      <g class="sv-layer-units">${unitLayer.join('')}</g>
      <g class="sv-layer-hits">${destHitLayer.join('')}</g>
    </svg>
  `;

  // 最新动态 1 行
  const lastLogText = game.lastAction ? game.lastAction.text : '等待开局行动…';
  $('sv-live-feed').innerHTML = `<span class="live-inline-tag">动态</span> ${esc(lastLogText)}`;

  // 右侧控制台：三步进度 + 实时操作按钮 + 绿色秘宝手牌 + 玩家战况
  const stepHtml = `
    <div class="sv-stepper">
      <span class="${game.phase === 'move' || game.phase === 'hand_monster' ? 'on' : ''}">1 移动 (${game.movesLeft})</span>
      <span class="${game.phase === 'sink' ? 'on' : ''}">2 沉岛</span>
      <span class="${game.phase === 'creature' ? 'on' : ''}">3 海怪</span>
    </div>
  `;

  let ctrlHtml = '';
  if (game.phase === 'finished') {
    ctrlHtml = `<div class="sv-ctrl-box"><div class="sv-ctrl-msg">对局已结束！点击上方或结算窗查看总分。</div></div>`;
  } else if (!myTurn) {
    ctrlHtml = `
      <div class="sv-ctrl-box">
        <div class="sv-ctrl-msg">当前由 <b>${esc(active ? active.name : '')}</b> 行动中…</div>
        ${game.lastEvent ? `<div class="sv-event-chip">上次沉岛：${esc(game.lastEvent.terrain)} → <b>${esc(game.lastEvent.effectName)}</b></div>` : ''}
      </div>
    `;
  } else if (game.phase === 'move') {
    const selTip = selection
      ? (selection.kind === 'boat'
          ? '已选中你的船只：点击高亮蓝格航行（红格有海怪）'
          : '已选中探险者：点击高亮绿/蓝格移动或登岛登船')
      : '点地图上带白框的己方探险者或蓝框船只';
    // 若选中的探险者可以同格登船/同格下水，额外提供显眼快捷按钮
    let quickSameBtn = '';
    if (selection && selection.kind === 'explorer') {
      const sameAct = (legal.explorerTargets[selection.id] || []).find((t) => t.mode === 'board_same' || t.mode === 'disembark_water');
      if (sameAct) {
        quickSameBtn = `<button type="button" class="btn btn-emerald small" data-sv-dest="${sameAct.hexId}">${sameAct.mode === 'board_same' ? '同格登船' : '同格跳水'}</button>`;
      }
    }
    ctrlHtml = `
      <div class="sv-ctrl-box mine">
        <div class="sv-ctrl-msg">剩余 <b>${game.movesLeft}</b> 步 · ${selTip}</div>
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
        <div class="sv-ctrl-msg">手牌调度：先点红圈海怪，再点高亮海域格！</div>
        <div class="sv-ctrl-btns">
          <button type="button" class="btn btn-outline small" id="sv-btn-cancel-hand">跳过调度</button>
        </div>
      </div>
    `;
  } else if (game.phase === 'sink') {
    const tName = game.terrainMeta[tierNow] ? game.terrainMeta[tierNow].name : '岛屿';
    ctrlHtml = `
      <div class="sv-ctrl-box mine">
        <div class="sv-ctrl-msg">请点击棋盘上任意发金光的<b>${tName}</b>板块使其沉没！</div>
      </div>
    `;
  } else if (game.phase === 'creature') {
    const cMeta = game.creatureMeta[game.dieResult] || { name: '海怪', maxSteps: 1, desc: '' };
    ctrlHtml = `
      <div class="sv-ctrl-box mine">
        <div class="sv-die-badge">海怪骰：<b>${cMeta.name}</b>（最多 ${cMeta.maxSteps} 格）</div>
        <div class="sv-ctrl-msg">${selection ? '点击高亮红格发动移动/袭击' : `先点地图上红圈【${cMeta.name}】再选落点`}</div>
        <div class="sv-ctrl-btns">
          <button type="button" class="btn btn-outline small" id="sv-btn-skip-cr">不移动海怪</button>
        </div>
      </div>
    `;
  }

  // 我的绿色秘宝手牌
  const canUseHand = myTurn && game.phase === 'move' && !game.usedHandTileThisTurn;
  const handHtml = me.handTiles.length > 0
    ? `
      <div class="sv-hand-box">
        <div class="sv-sec-title">我的秘宝板块（${me.handTiles.length}）${game.usedHandTileThisTurn ? ' · 本回合已用' : ''}</div>
        <div class="sv-hand-list">
          ${me.handTiles.map((t) => `
            <button type="button" class="sv-hand-btn" data-sv-hand="${esc(t.id)}" ${canUseHand ? '' : 'disabled'} title="${esc(t.desc)}">
              <b>${esc(t.name)}</b>
              <small>${esc(t.desc)}</small>
            </button>
          `).join('')}
        </div>
      </div>
    `
    : '';

  // 全部玩家状态卡
  const playersHtml = game.players.map((p) => {
    const isAct = p.id === game.currentPlayerId && game.phase !== 'finished';
    const isMe = p.id === youId;
    return `
      <div class="sv-player-card ${isAct ? 'active-turn' : ''}" style="--pc:${p.color.hex}">
        <div class="sv-pc-top">
          <span class="sv-pc-dot"></span>
          <span class="sv-pc-name">${esc(p.name)}${isMe ? ' (我)' : ''}</span>
          ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
          ${isAct ? '<span class="badge active-pill">行动中</span>' : ''}
        </div>
        <div class="sv-pc-stats">
          <span>获救 <b>${p.rescuedCount}</b>${p.rescuedScore != null ? ` (${p.rescuedScore}分)` : ''}</span>
          <span>在逃 <b>${p.aliveCount}</b></span>
          <span>遇难 <b>${p.deadCount}</b></span>
          <span>秘宝 <b>${p.handCount}</b></span>
        </div>
      </div>
    `;
  }).join('');

  $('sv-side-panel').innerHTML = `
    ${stepHtml}
    ${ctrlHtml}
    ${handHtml}
    <div class="sv-players-list">${playersHtml}</div>
    <div class="sv-legend-bar">
      <span><b>鲨</b> 吃泳者(2格)</span>
      <span><b>鲸</b> 翻船(3格)</span>
      <span><b>蛇</b> 全灭(1格)</span>
    </div>
  `;

  $('log-list').innerHTML = game.log.slice().reverse().map((item) => `
    <div class="log-item ${esc(item.type)}"><span class="log-turn">R${item.round}</span><span>${esc(item.text)}</span></div>
  `).join('');
}
