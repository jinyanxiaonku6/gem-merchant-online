'use strict';

import { renderLogDrawer, formatRichLogText } from './logUI.js';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function dnaSvg(size = 15) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" class="cb-dna-svg" aria-hidden="true"><path d="M5 4c3 3 11 3 14 0M5 20c3-3 11-3 14 0M7 4c0 6 10 10 10 16M17 4c0 6-10 10-10 16" fill="none" stroke="#60a5fa" stroke-width="2.2" stroke-linecap="round"/><line x1="8" y1="8.5" x2="16" y2="8.5" stroke="#fde047" stroke-width="1.8"/><line x1="8" y1="15.5" x2="16" y2="15.5" stroke="#fde047" stroke-width="1.8"/></svg>`;
}

// 低多边形立方风格恐龙 SVG
export function dinoSvg(type, size = 44, eggColor = '#eab308') {
  const svgs = {
    trex: `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><polygon points="22,8 40,8 40,21 28,21 28,28 33,28 33,31 26,31 26,41 21,41 21,33 14,33 8,37 8,30 16,24 22,16" fill="#f97316" stroke="#ffedd5" stroke-width="1.4" stroke-linejoin="round"/><polygon points="22,8 31,8 26,18" fill="#fdba74"/><rect x="33" y="11" width="3" height="3" fill="#1e293b"/><polygon points="31,21 34,24 36,21 39,24 40,21" fill="#fff"/></svg>`,
    stegosaurus: `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><polygon points="15,17 20,7 25,17" fill="#f59e0b"/><polygon points="22,16 28,6 33,17" fill="#fbbf24"/><polygon points="10,22 14,13 18,21" fill="#f59e0b"/><polygon points="8,31 15,20 33,18 42,27 42,32 35,32 34,40 29,40 29,33 19,33 18,40 13,40 13,33 6,35" fill="#2563eb" stroke="#dbeafe" stroke-width="1.4" stroke-linejoin="round"/><polygon points="15,20 26,19 22,30" fill="#60a5fa"/><circle cx="38" cy="28" r="1.8" fill="#0f172a"/></svg>`,
    brontosaurus: `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><polygon points="29,7 39,7 39,14 33,14 30,27 36,30 34,41 29,41 29,35 19,35 18,41 13,41 13,34 6,38 6,32 15,26 24,25 27,10" fill="#a855f7" stroke="#f3e8ff" stroke-width="1.4" stroke-linejoin="round"/><polygon points="24,25 30,27 20,34" fill="#d8b4fe"/><circle cx="35.5" cy="10" r="1.6" fill="#0f172a"/></svg>`,
    pterodactyl: `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><polygon points="4,22 20,16 24,24 14,31" fill="#ec4899" stroke="#fce7f3" stroke-width="1.3" stroke-linejoin="round"/><polygon points="44,18 28,15 24,24 35,30" fill="#f472b6" stroke="#fce7f3" stroke-width="1.3" stroke-linejoin="round"/><polygon points="17,12 24,18 33,12 26,27 22,27" fill="#db2777"/><polygon points="23,12 31,9 26,16" fill="#fde047"/><circle cx="24" cy="16" r="1.5" fill="#0f172a"/></svg>`,
    pentaceratops: `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><polygon points="26,10 38,8 37,20 43,24 41,30 34,30 34,40 29,40 29,33 17,33 16,40 11,40 11,32 6,34 8,24 22,21" fill="#16a34a" stroke="#dcfce7" stroke-width="1.4" stroke-linejoin="round"/><polygon points="26,10 33,10 30,22" fill="#4ade80"/><polygon points="36,12 44,7 38,16" fill="#fef08a"/><polygon points="39,22 45,21 40,25" fill="#fef08a"/><circle cx="35" cy="22" r="1.6" fill="#0f172a"/></svg>`,
    raptor_grey: `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><polygon points="25,10 39,10 39,18 31,18 28,26 32,29 28,31 24,31 27,40 22,40 19,32 13,32 6,26 9,23 18,25 23,16" fill="#94a3b8" stroke="#f1f5f9" stroke-width="1.4" stroke-linejoin="round"/><polygon points="25,10 33,10 28,18" fill="#cbd5e1"/><circle cx="34.5" cy="13" r="1.6" fill="#0f172a"/></svg>`,
    raptor_black: `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><polygon points="25,10 39,10 39,18 31,18 28,26 32,29 28,31 24,31 27,40 22,40 19,32 13,32 6,26 9,23 18,25 23,16" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5" stroke-linejoin="round"/><polygon points="25,10 33,10 28,18" fill="#475569"/><circle cx="34.5" cy="13" r="1.7" fill="#fde047"/></svg>`,
    egg: `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><path d="M10 35h28l-3 5H13z" fill="#78350f"/><ellipse cx="18" cy="27" rx="6.5" ry="9" fill="${eggColor}" stroke="#fef9c3" stroke-width="1.3"/><ellipse cx="29" cy="26" rx="7.5" ry="10.5" fill="${eggColor}" stroke="#ffffff" stroke-width="1.5"/><circle cx="27" cy="22" r="2.2" fill="rgba(255,255,255,0.45)"/></svg>`,
  };
  return svgs[type] || svgs.trex;
}

function fmtSigned(n) {
  return n > 0 ? `+${n}` : `${n}`;
}

function cardAccent(card, speciesMeta) {
  if (card.type === 'egg') return card.eggColor || '#eab308';
  return (speciesMeta[card.type] && speciesMeta[card.type].color) || '#64748b';
}

// 计算某张牌在当前玩家收集区或手牌中的简明得分条
function renderCardScoreStrip(card, speciesMeta, currentCount = 0) {
  if (card.type === 'egg') {
    return `
      <div class="cb-score-strip egg">
        <span class="cb-sc-cell neg">非最多 ${card.eggLose}</span>
        <span class="cb-sc-cell pos">最多 +${card.eggWin}</span>
      </div>
    `;
  }
  if (card.type === 'raptor_grey' || card.type === 'raptor_black') {
    return `
      <div class="cb-score-strip raptor">
        <span class="cb-sc-cell pos">配对 +${card.raptorVal}</span>
        <span class="cb-sc-cell neg">落单 -${card.raptorVal}</span>
      </div>
    `;
  }
  const scores = (speciesMeta[card.type] && speciesMeta[card.type].scores) || [0, 0, 0, 0];
  const activeSlot = currentCount > 0 ? Math.min(currentCount, 4) - 1 : -1;
  return `
    <div class="cb-score-strip std">
      ${scores.map((v, i) => `
        <span class="cb-sc-cell ${v > 0 ? 'pos' : 'neg'} ${i === activeSlot ? 'cur' : ''}" title="${i === 3 ? '4张及以上' : `${i + 1}张`}：${fmtSigned(v)}分">
          <small>${i === 3 ? '4+' : i + 1}</small><b>${fmtSigned(v)}</b>
        </span>
      `).join('')}
    </div>
  `;
}

export function renderDinoCardHtml(card, speciesMeta, {
  currentCount = 0,
  selectable = false,
  selected = false,
  locked = false,
  compact = false,
  dataAttr = '',
} = {}) {
  const accent = cardAccent(card, speciesMeta);
  const tag = selectable ? 'button' : 'div';
  const extra = selectable ? `type="button" ${dataAttr}` : dataAttr;
  return `
    <${tag} class="cb-card ${compact ? 'compact' : ''} ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''} ${locked ? 'locked' : ''}" style="--cc:${accent}" ${extra}>
      <div class="cb-card-top">
        <span class="cb-card-name">${esc(card.name)}</span>
        ${card.hasDna ? `<span class="cb-card-dna" title="收入收集区时获 1 枚 DNA">${dnaSvg(14)}</span>` : ''}
      </div>
      <div class="cb-card-art">${dinoSvg(card.type, compact ? 38 : 48, card.eggColor)}</div>
      ${renderCardScoreStrip(card, speciesMeta, currentCount)}
      ${selected ? '<span class="cb-card-badge">待贴出</span>' : ''}
      ${locked ? '<span class="cb-card-lock">手牌已有</span>' : ''}
    </${tag}>
  `;
}

// 轮末结算卡片（复用于第 1 轮停顿 & 终局弹窗复盘 & 回看弹窗）
export function renderCubosaursRoundSummaryHtml(sum, { showCountdown = false, autoNextAt = null } = {}) {
  if (!sum) return '<div class="muted">暂无轮末结算记录</div>';
  const rows = (sum.details || []).map((d) => {
    const itemsHtml = (d.items || []).map((it) => `
      <span class="cb-sum-pill ${it.pts > 0 ? 'pos' : it.pts < 0 ? 'neg' : ''}">${esc(it.label)} <b>${fmtSigned(it.pts)}</b></span>
    `).join('');
    return `
      <div class="cb-sum-row">
        <div class="cb-sum-left">
          <div class="cb-sum-head">
            <b>${esc(d.name)}</b>
            ${d.isAI ? '<span class="badge ai">AI</span>' : ''}
            <span class="cb-dna-chip">${dnaSvg(13)} ${d.dna}</span>
          </div>
          <div class="cb-sum-items">${itemsHtml || '<span class="muted">无卡牌</span>'}</div>
        </div>
        <div class="cb-sum-right">
          <span class="cb-sum-gain ${d.roundScore >= 0 ? 'pos' : 'neg'}">${fmtSigned(d.roundScore)} 分</span>
          <span class="score-badge">累计 ${d.cumScore}</span>
        </div>
      </div>
    `;
  }).join('');

  const nextRoundNum = (sum.round || 1) + 1;
  const secs = autoNextAt ? Math.max(1, Math.ceil((autoNextAt - Date.now()) / 1000)) : 12;
  const nextDir = nextRoundNum % 2 === 1 ? '顺时针 ↻' : '逆时针 ↺';
  const nextBtnHtml = showCountdown
    ? `<button type="button" class="btn btn-gold" id="cb-btn-next-round" data-countdown-btn data-countdown-at="${autoNextAt || ''}" data-countdown-label="立即进入第 ${nextRoundNum} 轮">立即进入第 ${nextRoundNum} 轮（${secs}）</button>`
    : '';

  return `
    <div class="cb-round-card">
      <div class="ab-round-card-head">
        <h3>第 ${sum.round}/${sum.totalRounds} 轮结算</h3>
        <span class="ab-round-reason">${sum.round < sum.totalRounds ? `下轮由 ${esc(sum.nextStarterName)} 先手（${nextDir}）· 剩余 DNA 保留` : '全部轮次完成 · 未用 DNA 按每 2 枚 +1 分计入总分'}</span>
      </div>
      <div class="cb-sum-list">${rows}</div>
      ${nextBtnHtml ? `<div class="ab-sum-actions">${nextBtnHtml}</div>` : ''}
    </div>
  `;
}

// 交互式 DNA 进化能力选择弹窗（销毁/偷取/强塞/互换）
export function renderDnaTileModalHtml(tile, game, youId, draft = {}) {
  const me = game.players.find((p) => p.id === youId);
  const opps = game.players.filter((p) => p.id !== youId);
  const needMine = tile.id === 't6_destroy_self' || tile.id === 't9_give' || tile.id === 't10_swap';
  const needOpp = tile.id === 't7_destroy_opp' || tile.id === 't8_steal' || tile.id === 't9_give' || tile.id === 't10_swap';
  const needOppCard = tile.id === 't7_destroy_opp' || tile.id === 't8_steal' || tile.id === 't10_swap';

  let myPickHtml = '';
  if (needMine) {
    const cards = (me && me.collection) || [];
    myPickHtml = `
      <div class="cb-modal-sec">
        <div class="cb-modal-sec-title">1. 选择你收集区的 1 张卡：</div>
        <div class="cb-modal-card-grid">
          ${cards.length > 0
            ? cards.map((c) => renderDinoCardHtml(c, game.speciesMeta, {
                compact: true,
                selectable: true,
                selected: draft.myCardId === c.id,
                dataAttr: `data-cb-dna-my="${esc(c.id)}"`,
              })).join('')
            : '<span class="muted">你的收集区暂无卡牌</span>'}
        </div>
      </div>
    `;
  }

  let oppPickHtml = '';
  if (needOpp) {
    const stepNum = needMine ? '2' : '1';
    if (needOppCard) {
      oppPickHtml = `
        <div class="cb-modal-sec">
          <div class="cb-modal-sec-title">${stepNum}. 选择任意对手收集区的 1 张卡：</div>
          ${opps.map((o) => `
            <div class="cb-modal-opp-group">
              <div class="cb-modal-opp-name">${esc(o.name)}（${o.collection.length} 张）</div>
              <div class="cb-modal-card-grid">
                ${o.collection.length > 0
                  ? o.collection.map((c) => renderDinoCardHtml(c, game.speciesMeta, {
                      compact: true,
                      selectable: true,
                      selected: draft.targetPlayerId === o.id && draft.targetCardId === c.id,
                      dataAttr: `data-cb-dna-opp="${esc(o.id)}" data-cb-dna-opp-card="${esc(c.id)}"`,
                    })).join('')
                  : '<span class="muted">暂无卡牌</span>'}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else {
      oppPickHtml = `
        <div class="cb-modal-sec">
          <div class="cb-modal-sec-title">${stepNum}. 选择要塞给哪位对手：</div>
          <div class="cb-modal-opp-btns">
            ${opps.map((o) => `
              <button type="button" class="chip-btn ${draft.targetPlayerId === o.id ? 'active' : ''}" data-cb-dna-opp="${esc(o.id)}">${esc(o.name)}（本轮预估 ${fmtSigned(o.liveRoundScore)}）</button>
            `).join('')}
          </div>
        </div>
      `;
    }
  }

  const ready =
    (!needMine || Boolean(draft.myCardId)) &&
    (!needOpp || Boolean(draft.targetPlayerId)) &&
    (!needOppCard || Boolean(draft.targetCardId));

  return `
    <h3>${esc(tile.name)} · 花费 ${tile.cost} DNA</h3>
    <p class="modal-desc">${esc(tile.desc)}</p>
    ${myPickHtml}
    ${oppPickHtml}
    <div class="modal-actions">
      <button type="button" class="btn btn-outline" data-close="card-modal">取消</button>
      <button type="button" class="btn btn-gold" id="cb-btn-confirm-dna" ${ready ? '' : 'disabled'}>确认发动（-${tile.cost} DNA）</button>
    </div>
  `;
}

// 本地预估：若本人执行 Keep 或 Pass 后的本轮分数变化（免心算！）
function estimateSelfScore(game, youId, nextMyCollection) {
  const col = nextMyCollection;
  const simPlayers = game.players.map((p) => (p.id === youId ? { ...p, collection: col } : p));
  const me = simPlayers.find((p) => p.id === youId);
  let total = 0;

  for (const type of ['trex', 'stegosaurus', 'brontosaurus', 'pterodactyl', 'pentaceratops']) {
    const cnt = col.filter((c) => c.type === type).length;
    if (cnt === 0) continue;
    const sc = game.speciesMeta[type].scores;
    total += sc[Math.min(cnt, 4) - 1];
  }
  const greys = col.filter((c) => c.type === 'raptor_grey').sort((a, b) => b.raptorVal - a.raptorVal);
  const blacks = col.filter((c) => c.type === 'raptor_black').sort((a, b) => b.raptorVal - a.raptorVal);
  const pairs = Math.min(greys.length, blacks.length);
  for (let i = 0; i < pairs; i++) total += greys[i].raptorVal + blacks[i].raptorVal;
  for (let i = pairs; i < greys.length; i++) total -= greys[i].raptorVal;
  for (let i = pairs; i < blacks.length; i++) total -= blacks[i].raptorVal;

  const countForEgg = (pl, target) => (
    target === 'raptors'
      ? pl.collection.filter((c) => c.type === 'raptor_grey' || c.type === 'raptor_black').length
      : pl.collection.filter((c) => c.type === target).length
  );
  const eggs = col.filter((c) => c.type === 'egg');
  for (const eg of eggs) {
    const myC = countForEgg(me, eg.eggTarget);
    const maxC = Math.max(...simPlayers.map((p) => countForEgg(p, eg.eggTarget)));
    total += myC >= maxC ? eg.eggWin : eg.eggLose;
  }
  for (const tid of (me.endRoundTiles || [])) {
    if (tid === 't1_types') total += new Set(col.map((c) => c.type)).size;
    if (tid === 't2_eggs') total += eggs.length * 2;
  }
  return total;
}

const SPECIES_ORDER = ['trex', 'stegosaurus', 'brontosaurus', 'pterodactyl', 'pentaceratops', 'raptor_grey', 'raptor_black', 'egg'];

function sortCollection(cards) {
  return cards.slice().sort((a, b) => {
    const ia = SPECIES_ORDER.indexOf(a.type);
    const ib = SPECIES_ORDER.indexOf(b.type);
    if (ia !== ib) return ia - ib;
    if (a.raptorVal && b.raptorVal) return b.raptorVal - a.raptorVal;
    return String(a.id).localeCompare(String(b.id));
  });
}

function summarizeCollectionPills(p, speciesMeta) {
  const pills = [];
  for (const type of ['trex', 'stegosaurus', 'brontosaurus', 'pterodactyl', 'pentaceratops']) {
    const cnt = p.collection.filter((c) => c.type === type).length;
    if (cnt === 0) continue;
    const m = speciesMeta[type];
    const pts = m.scores[Math.min(cnt, 4) - 1];
    pills.push(`<span class="cb-mini-pill" style="--cc:${m.color}" title="${m.name} ×${cnt}（当前 ${fmtSigned(pts)} 分）">${m.name.slice(0, 2)}<b>×${cnt}</b></span>`);
  }
  const gList = p.collection.filter((c) => c.type === 'raptor_grey');
  const bList = p.collection.filter((c) => c.type === 'raptor_black');
  if (gList.length > 0) {
    pills.push(`<span class="cb-mini-pill" style="--cc:#94a3b8" title="灰迅猛龙 ${gList.map((c) => c.raptorVal).join('/')}">灰迅<b>×${gList.length}</b></span>`);
  }
  if (bList.length > 0) {
    pills.push(`<span class="cb-mini-pill" style="--cc:#475569" title="黑迅猛龙 ${bList.map((c) => c.raptorVal).join('/')}">黑迅<b>×${bList.length}</b></span>`);
  }
  const eggs = p.collection.filter((c) => c.type === 'egg');
  for (const eg of eggs) {
    pills.push(`<span class="cb-mini-pill egg" style="--cc:${eg.eggColor}" title="${eg.name}（最多+${eg.eggWin}/否则${eg.eggLose}）">🥚${eg.eggTargetName.slice(0, 2)}</span>`);
  }
  return pills.join('') || '<span class="muted">暂无卡牌</span>';
}

export function renderCubosaursScreen({ room, game, youId, selectedPassCardId }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isMyTurn = game.phase === 'decision' && game.currentPlayerId === youId;
  const active = game.players.find((p) => p.id === game.currentPlayerId);
  const dirText = game.direction === 1 ? '顺时针 ↻' : '逆时针 ↺';

  $('cb-room-code').textContent = room.code;
  $('cb-round-pill').textContent = `第 ${game.round}/${game.totalRounds} 轮 · 牌堆 ${game.deckCount} 张 · ${dirText} · DNA池 ${game.dnaPool}`;

  const turnEl = $('cb-turn-indicator');
  turnEl.classList.toggle('mine', isMyTurn);
  if (game.phase === 'finished') turnEl.textContent = '对局已结束';
  else if (game.phase === 'round_end') turnEl.textContent = `第 ${game.round} 轮结算 · 即将开新轮`;
  else if (isMyTurn) {
    turnEl.textContent = game.allowDuplicatePass
      ? '已发动破规贴牌！可收下或贴任意 1 张卡传给下家'
      : `轮到你！收下这 ${game.hand.length} 张牌，或贴 1 张不同类卡传给 ${game.nextPlayerName}`;
  } else {
    turnEl.textContent = `轮到 ${active ? active.name : ''} 决策`;
  }

  // 顶部全员对比栏（本人置最左，一眼对比所有人的恐龙数量、蛋多数竞争与 DNA）
  const myIdx = game.players.findIndex((p) => p.id === youId);
  const ordered = [];
  for (let i = 0; i < game.players.length; i++) ordered.push(game.players[(myIdx + i) % game.players.length]);

  $('cb-players-row').innerHTML = ordered.map((p) => {
    const isSelf = p.id === youId;
    const isAct = game.phase === 'decision' && p.id === game.currentPlayerId;
    const endBadges = (p.endRoundTiles || []).map((tid) => {
      const t = game.dnaTilesCatalog && game.dnaTilesCatalog[tid];
      return t ? `<span class="cb-end-tile-badge" title="${esc(t.desc)}">★${esc(t.name)}</span>` : '';
    }).join('');
    return `
      <div class="cb-player-card ${isSelf ? 'is-self' : ''} ${isAct ? 'active-turn' : ''}">
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}${isSelf ? '（我）' : ''}</span>
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
            ${isAct ? '<span class="badge active-pill">决策中</span>' : ''}
          </div>
          <div class="cb-p-scores">
            <span class="cb-dna-chip" title="剩余 DNA 指示物（终局每 2 枚 +1 分）">${dnaSvg(13)}<b>${p.dna}</b></span>
            <span class="cb-live-pill ${p.liveRoundScore >= 0 ? 'pos' : 'neg'}" title="按当前恐龙园实时估算本轮得分">估 ${fmtSigned(p.liveRoundScore)}</span>
            <span class="score-badge">总 ${p.score}</span>
          </div>
        </div>
        <div class="cb-p-pills">${summarizeCollectionPills(p, game.speciesMeta)}${endBadges}</div>
      </div>
    `;
  }).join('');

  // 中央舞台
  const stage = $('cb-stage');
  if (game.phase === 'round_end' && game.lastRoundSummary) {
    stage.innerHTML = renderCubosaursRoundSummaryHtml(game.lastRoundSummary, {
      showCountdown: true,
      autoNextAt: game.autoNextAt,
    });
  } else {
    const handFrom = game.lastPassedById
      ? `上家 ${esc((game.players.find((p) => p.id === game.lastPassedById) || {}).name || '')} 传来的待决手牌（${game.hand.length} 张）`
      : `从牌堆翻出的待决手牌（${game.hand.length} 张）`;

    const handCardsHtml = game.hand.length > 0
      ? game.hand.map((c) => renderDinoCardHtml(c, game.speciesMeta, { compact: false })).join('')
      : '<div class="muted">本轮牌堆已抽空</div>';

    // 实时算好「全收」与「贴选中牌传走」的得分变化，彻底免心算
    const legalPassSet = new Set(game.legalPassCardIds || []);
    const validSelectedId = isMyTurn && selectedPassCardId && legalPassSet.has(selectedPassCardId) ? selectedPassCardId : null;
    const selectedCard = validSelectedId ? me.collection.find((c) => c.id === validSelectedId) : null;

    let actionBarHtml = '';
    if (isMyTurn) {
      const keepAfter = estimateSelfScore(game, youId, me.collection.concat(game.hand));
      const keepDelta = keepAfter - me.liveRoundScore;
      const keepDnaGain = game.hand.filter((c) => c.hasDna).length;

      let passBtnHtml = '';
      if (legalPassSet.size === 0) {
        passBtnHtml = '<span class="cb-must-keep">你收集区没有不同种类卡牌可贴，必须收下这手牌（或购买上方 DNA 进化破局）</span>';
      } else if (selectedCard) {
        const passAfter = estimateSelfScore(game, youId, me.collection.filter((c) => c.id !== selectedCard.id));
        const passDelta = passAfter - me.liveRoundScore;
        passBtnHtml = `
          <button type="button" class="btn btn-emerald" id="cb-btn-pass">
            贴出「${esc(selectedCard.name)}」并传给 ${esc(game.nextPlayerName)}（预估 ${fmtSigned(passDelta)} 分）
          </button>
        `;
      } else {
        passBtnHtml = `<span class="cb-pass-tip">想拒收传给 <b>${esc(game.nextPlayerName)}</b>？先点底部带绿框的 1 张恐龙卡</span>`;
      }

      actionBarHtml = `
        <div class="cb-action-bar active">
          <button type="button" class="btn btn-gold" id="cb-btn-keep">
            全部收入恐龙园（预估 ${fmtSigned(keepDelta)} 分${keepDnaGain > 0 ? ` · +${keepDnaGain} DNA` : ''}）
          </button>
          ${passBtnHtml}
        </div>
      `;
    } else if (game.phase === 'decision') {
      actionBarHtml = `<div class="cb-action-bar"><span class="muted">等待 <b>${esc(active ? active.name : '')}</b> 决定收牌还是贴牌传走…</span></div>`;
    }

    // DNA 进化市场
    const marketHtml = game.dnaMarket.length > 0
      ? game.dnaMarket.map((t) => {
          const canBuy = isMyTurn && !game.boughtTileThisTurn && me.dna >= t.cost &&
            !(t.id === 't3_draw' && game.deckCount === 0) &&
            !((t.id === 't5_pass_any' || t.id === 't6_destroy_self' || t.id === 't9_give' || t.id === 't10_swap') && me.collection.length === 0);
          return `
            <button type="button" class="cb-dna-tile ${t.kind} ${canBuy ? 'can-buy' : ''}" data-cb-buy-tile="${esc(t.id)}" ${canBuy ? '' : 'disabled'} title="${esc(t.desc)}">
              <div class="cb-dt-head">
                <span class="cb-dt-cost">${t.cost} ${dnaSvg(13)}</span>
                <span class="cb-dt-kind">${t.kind === 'end' ? '★ 轮末' : '⚡ 即时'}</span>
              </div>
              <div class="cb-dt-name">${esc(t.name)}</div>
              <div class="cb-dt-short">${esc(t.short)}</div>
            </button>
          `;
        }).join('')
      : '<span class="muted">本轮 DNA 进化板块已全部售罄</span>';

    const replayBtnHtml = game.roundHistory && game.roundHistory.length > 0
      ? `<button type="button" class="btn btn-outline small" id="cb-btn-replay-round">回看第 ${game.roundHistory.length} 轮结算</button>`
      : '';

    const feedHtml = game.lastAction
      ? `<div class="cb-feed-row"><span class="cb-feed-txt">最新动态：${formatRichLogText(game.lastAction.text)}</span>${replayBtnHtml}</div>`
      : '';

    stage.innerHTML = `
      <div class="cb-stage-grid">
        <div class="cb-hand-panel">
          <div class="cb-panel-head">
            <span class="cb-panel-title">${handFrom}</span>
            <span class="cb-dir-pill">${dirText} → 下一位：<b>${esc(game.nextPlayerName)}</b></span>
          </div>
          <div class="cb-hand-cards">${handCardsHtml}</div>
          ${actionBarHtml}
          ${feedHtml}
        </div>
        <aside class="cb-dna-panel">
          <div class="cb-panel-head">
            <span class="cb-panel-title">DNA 进化市场</span>
            <span class="cb-dna-hint">我有 <b>${me.dna}</b> ${dnaSvg(13)}${game.boughtTileThisTurn ? ' · 本回合已购' : ' · 每回合限买1张'}</span>
          </div>
          <div class="cb-dna-list">${marketHtml}</div>
        </aside>
      </div>
    `;
  }

  // 底部：我的恐龙园（按物种排列，当前数量档位高亮；轮到自己时合法可贴卡牌发绿光！）
  const legalPassSet = new Set(game.legalPassCardIds || []);
  const mySorted = sortCollection(me.collection);
  const countsByType = {};
  for (const c of mySorted) countsByType[c.type] = (countsByType[c.type] || 0) + 1;

  const myCardsHtml = mySorted.length > 0
    ? mySorted.map((c) => {
        const canSelect = isMyTurn && legalPassSet.has(c.id);
        const locked = isMyTurn && !legalPassSet.has(c.id);
        const selected = canSelect && selectedPassCardId === c.id;
        return renderDinoCardHtml(c, game.speciesMeta, {
          currentCount: countsByType[c.type] || 0,
          compact: true,
          selectable: canSelect,
          selected,
          locked,
          dataAttr: canSelect ? `data-cb-pick-pass="${esc(c.id)}"` : '',
        });
      }).join('')
    : '<span class="muted">你的恐龙园暂时空空如也</span>';

  const myBreakHtml = (me.liveBreakdown || []).map((it) => `
    <span class="cb-bk-pill ${it.pts > 0 ? 'pos' : it.pts < 0 ? 'neg' : ''}">${esc(it.label)} <b>${fmtSigned(it.pts)}</b></span>
  `).join('');

  $('cb-my-dashboard').innerHTML = `
    <div class="cb-my-head">
      <div class="cb-my-title-wrap">
        <span class="my-name">${esc(me.name)}（我的恐龙园 · ${me.collection.length} 张）</span>
        <span class="cb-live-pill ${me.liveRoundScore >= 0 ? 'pos' : 'neg'}">本轮实时预估 ${fmtSigned(me.liveRoundScore)} 分</span>
        <span class="cb-dna-chip">${dnaSvg(14)} <b>${me.dna}</b> DNA <small>(终局每2枚+1分)</small></span>
      </div>
      <div class="cb-bk-strip">${myBreakHtml}</div>
    </div>
    <div class="cb-my-cards-row">${myCardsHtml}</div>
  `;

  renderLogDrawer(game.log, 'R');
}
