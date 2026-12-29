'use strict';

import { GEM_COLORS, ALL_COLORS, GEM_META, gemSvg, crownSvg, cardChipSvg } from './icons.js';
import { renderForSaleScreen } from './forSaleUI.js';
import { sound } from './sound.js';

const STORAGE_KEY = 'gem_merchant_session_v1';
const NAME_KEY = 'gem_merchant_name_v1';

const GAME_NAMES = {
  'gem-merchant': '宝石商人',
  'for-sale': '房地产大亨',
};

const state = {
  socket: null,
  connected: false,
  room: null,
  youId: null,
  token: null,
  game: null,
  createGameType: 'gem-merchant',
  createMaxPlayers: 4,
  selectedTokens: [],
  returnSelection: { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 },
  fsCustomBid: 1,
  lastLogId: 0,
  lastTurnKey: '',
  bannerTimer: null,
};

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, type = 'info') {
  const wrap = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2900);
}

function showBanner(msg) {
  const el = $('banner');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(state.bannerTimer);
  state.bannerTimer = setTimeout(() => el.classList.add('hidden'), 3400);
}

function saveSession(code, token, name) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ code, token }));
    if (name) localStorage.setItem(NAME_KEY, name);
  } catch {}
}

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

function calcPayment(player, card) {
  const pay = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
  const missing = { white: 0, blue: 0, green: 0, red: 0, black: 0 };
  let goldNeeded = 0;
  let totalPayTokens = 0;
  for (const c of GEM_COLORS) {
    const net = Math.max(0, (card.cost[c] || 0) - (player.bonuses[c] || 0));
    const fromTokens = Math.min(player.tokens[c] || 0, net);
    pay[c] = fromTokens;
    totalPayTokens += fromTokens;
    const miss = net - fromTokens;
    missing[c] = miss;
    goldNeeded += miss;
  }
  pay.gold = goldNeeded;
  const goldHave = player.tokens.gold || 0;
  const affordable = goldNeeded <= goldHave;
  const shortfall = Math.max(0, goldNeeded - goldHave);
  const goldUsable = Math.min(goldNeeded, goldHave);
  const isFree = affordable && totalPayTokens === 0 && goldNeeded === 0;
  return { affordable, pay, goldNeeded, shortfall, goldUsable, missing, isFree };
}

function getMe() {
  if (!state.game) return null;
  return state.game.players.find((p) => p.id === state.youId) || null;
}

function isMyTurn() {
  return Boolean(
    state.game &&
    state.game.phase !== 'finished' &&
    state.game.currentPlayerId === state.youId
  );
}

function showScreen(name) {
  $('lobby-screen').classList.toggle('hidden', name !== 'lobby');
  $('waiting-screen').classList.toggle('hidden', name !== 'waiting');
  $('game-screen').classList.toggle('hidden', name !== 'gem-merchant');
  $('forsale-screen').classList.toggle('hidden', name !== 'for-sale');
}

function openModal(id) {
  $(id).classList.remove('hidden');
}

function closeModal(id) {
  $(id).classList.add('hidden');
}

function switchRuleTab(gameType) {
  const target = gameType === 'for-sale' ? 'for-sale' : 'gem-merchant';
  document.querySelectorAll('[data-rule-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.ruleTab === target);
  });
  $('rules-gem-merchant').classList.toggle('hidden', target !== 'gem-merchant');
  $('rules-for-sale').classList.toggle('hidden', target !== 'for-sale');
}

// ==================== 渲染：等待厅 ====================
function renderWaiting() {
  const room = state.room;
  if (!room) return;
  const isHost = room.hostId === state.youId;
  const gt = room.gameType || 'gem-merchant';

  $('wait-game-badge').textContent = `当前游戏：${GAME_NAMES[gt] || gt}`;
  $('wait-room-code').textContent = room.code;
  $('host-controls').classList.toggle('hidden', !isHost);
  $('guest-wait-hint').classList.toggle('hidden', isHost);

  document.querySelectorAll('[data-wait-game]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.waitGame === gt);
    btn.disabled = !isHost;
  });

  document.querySelectorAll('[data-wait-max]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.waitMax) === room.maxPlayers);
  });

  const addAiBtn = $('btn-add-ai');
  addAiBtn.disabled = room.members.length >= room.maxPlayers;

  const startBtn = $('btn-start-game');
  startBtn.disabled = room.members.length < 2;
  startBtn.textContent = room.members.length < 2 ? '至少需要 2 人' : `开始游戏（${room.members.length}人）`;

  const seatsEl = $('waiting-seats');
  const html = [];
  for (let i = 0; i < room.maxPlayers; i++) {
    const m = room.members[i];
    if (m) {
      const badges = [];
      if (m.isHost) badges.push('<span class="badge">房主</span>');
      if (m.isAI) badges.push('<span class="badge ai">AI 机器人</span>');
      if (m.id === state.youId) badges.push('<span class="badge">我</span>');
      if (!m.isAI && !m.connected) badges.push('<span class="badge off">已断线</span>');

      const kickBtn = isHost && !m.isHost
        ? `<button type="button" class="icon-btn danger" data-kick="${esc(m.id)}">移除</button>`
        : '';

      html.push(`
        <div class="seat-card">
          <div>
            <div class="seat-name-row">
              <span class="seat-name">${esc(m.name)}</span>
              ${badges.join('')}
            </div>
            <div class="seat-sub">座位 ${i + 1} · ${m.isAI ? '自动决策陪玩' : (m.connected ? '在线就绪' : '等待重连')}</div>
          </div>
          ${kickBtn}
        </div>
      `);
    } else {
      html.push(`
        <div class="seat-card empty">
          <span>空座位 ${i + 1} · 等待好友加入或点击“添加 AI”</span>
        </div>
      `);
    }
  }
  seatsEl.innerHTML = html.join('');
}

// ==================== 渲染：宝石商人（一屏紧凑版） ====================
function findCardById(cardId) {
  if (!state.game || !cardId || !state.game.board) return null;
  for (const lv of [1, 2, 3]) {
    const hit = state.game.board[lv].find((c) => c.id === cardId);
    if (hit) return hit;
  }
  const me = getMe();
  if (me && me.reserved) {
    return me.reserved.find((c) => c.id === cardId) || null;
  }
  return null;
}

function updateHoverAssetLink(card) {
  const boxes = document.querySelectorAll('.my-gem-box');
  boxes.forEach((box) => {
    box.classList.remove('link-ok', 'link-miss', 'link-dim');
    const tag = box.querySelector('.link-tag');
    if (tag) tag.remove();
  });
  const me = getMe();
  if (!card || !me || !me.bonuses) return;
  const pay = calcPayment(me, card);
  boxes.forEach((box) => {
    const c = box.dataset.assetColor;
    if (c === 'gold') {
      if (pay.goldNeeded > 0) {
        box.classList.add(pay.affordable ? 'link-ok' : 'link-miss');
        const tag = document.createElement('span');
        tag.className = `link-tag ${pay.affordable ? 'ok' : 'miss'}`;
        tag.textContent = pay.affordable ? `用${pay.goldNeeded}` : `差${pay.shortfall}`;
        box.appendChild(tag);
      } else {
        box.classList.add('link-dim');
      }
      return;
    }
    if ((card.cost[c] || 0) === 0) {
      box.classList.add('link-dim');
      return;
    }
    const miss = pay.missing[c];
    box.classList.add(miss > 0 ? 'link-miss' : 'link-ok');
    const tag = document.createElement('span');
    tag.className = `link-tag ${miss > 0 ? 'miss' : 'ok'}`;
    tag.textContent = miss > 0 ? `差${miss}` : '够用';
    box.appendChild(tag);
  });
}

function renderCardHtml(card, viewer, { affordableHighlight = false, dataAttr = '', showStatus = true } = {}) {
  const pay = viewer ? calcPayment(viewer, card) : null;
  const afford = Boolean(affordableHighlight && pay && pay.affordable);
  const costs = GEM_COLORS
    .filter((c) => (card.cost[c] || 0) > 0)
    .map((c) => {
      const raw = card.cost[c];
      const discount = viewer ? (viewer.bonuses[c] || 0) : 0;
      const net = Math.max(0, raw - discount);
      const done = viewer && net === 0;
      const haveTok = viewer ? (viewer.tokens[c] || 0) : 0;
      const enoughHere = viewer && net <= haveTok;
      const tip = `${GEM_META[c].name} 原价 ${raw}${discount > 0 ? `，方牌已减 ${Math.min(discount, raw)}，实付 ${net}` : ''}${viewer ? `（你有筹码 ${haveTok}）` : ''}`;
      if (done) return `<span class="cost-pip c-${c} discounted" title="${tip}">✓</span>`;
      const strike = discount > 0 ? `<em class="raw-strike">${raw}</em>` : '';
      return `<span class="cost-pip c-${c} ${enoughHere ? 'have-enough' : 'need-more'}" title="${tip}">${strike}${net}</span>`;
    })
    .join('');

  let statusHtml = '';
  if (showStatus && viewer && pay) {
    if (pay.isFree) {
      statusHtml = '<div class="card-status status-free">免费可购!</div>';
    } else if (pay.affordable) {
      const goldNote = pay.goldNeeded > 0 ? `·用${pay.goldNeeded}金` : '';
      statusHtml = `<div class="card-status status-ok">${affordableHighlight ? '可购买' : '买得起'}${goldNote}</div>`;
    } else {
      const missChips = GEM_COLORS
        .filter((c) => pay.missing[c] > 0)
        .map((c) => `<span class="miss-dot c-${c}" title="还差 ${pay.missing[c]} 枚${GEM_META[c].name}">${pay.missing[c]}</span>`)
        .join('');
      const goldHint = pay.goldUsable > 0 ? `<span class="miss-gold">−${pay.goldUsable}金</span>` : '';
      statusHtml = `<div class="card-status status-miss"><span class="miss-lbl">缺</span>${missChips}${goldHint}</div>`;
    }
  }

  return `
    <div class="dev-card bonus-${card.bonus} ${afford ? 'affordable' : ''}" data-card-hover="${esc(card.id)}" ${dataAttr}>
      <div class="card-top">
        <span class="card-pts ${card.points === 0 ? 'zero' : ''}">${card.points || ''}</span>
        <span class="card-bonus-badge">${gemSvg(card.bonus, 20)}</span>
      </div>
      <div class="card-costs">${costs}</div>
      ${statusHtml}
    </div>
  `;
}

function renderNobleHtml(noble, viewer, clickable = false) {
  let missingTotal = 0;
  const reqs = GEM_COLORS
    .filter((c) => (noble.req[c] || 0) > 0)
    .map((c) => {
      const have = viewer ? (viewer.bonuses[c] || 0) : 0;
      const need = noble.req[c];
      const met = have >= need;
      missingTotal += Math.max(0, need - have);
      const pct = Math.min(100, Math.round((have / need) * 100));
      return `
        <div class="noble-req-row ${met ? 'met' : ''}" title="${GEM_META[c].name}方牌折扣：${have}/${need}">
          <span class="noble-req-icon">${cardChipSvg(c, 13)}</span>
          <span class="noble-req-bar"><i style="width:${pct}%"></i></span>
          <span class="noble-req-num">${met ? '✓' : `${have}/${need}`}</span>
        </div>
      `;
    })
    .join('');

  const ready = Boolean(viewer && missingTotal === 0);
  const foot = clickable ? '点击领取 +3分' : (ready ? '已达标·自动来访' : `差 ${missingTotal} 张`);

  return `
    <div class="noble-tile ${ready ? 'ready' : ''} ${clickable ? 'clickable' : ''}" ${clickable ? `data-choose-noble="${esc(noble.id)}"` : ''}>
      <div class="noble-head">
        <span class="noble-name">${esc(noble.name)}</span>
        <span class="noble-pts">${crownSvg(12)}+${noble.points}</span>
      </div>
      <div class="noble-reqs">${reqs}</div>
      <div class="noble-foot ${ready ? 'ready' : ''}">${foot}</div>
    </div>
  `;
}

function renderBankSummary(me) {
  const sumEl = $('bank-selection-summary');
  const clearBtn = $('btn-clear-pick');
  const confirmBtn = $('btn-confirm-pick');
  const myTurn = isMyTurn() && state.game.phase === 'action';
  const picked = state.selectedTokens;

  clearBtn.classList.toggle('hidden', picked.length === 0);

  if (!myTurn) {
    sumEl.innerHTML = '等待当前玩家行动';
    confirmBtn.disabled = true;
    confirmBtn.textContent = '确认拿取';
    return;
  }

  const availColorsCount = GEM_COLORS.filter((c) => state.game.bank[c] > 0).length;
  const maxDiff = Math.min(3, availColorsCount);

  if (picked.length === 0) {
    sumEl.innerHTML = availColorsCount === 0 ? '常规堆已空' : `选 ${maxDiff} 异色 或 双击拿 2 同色`;
    confirmBtn.disabled = true;
    confirmBtn.textContent = '确认拿取';
    return;
  }

  const isSamePair = picked.length === 2 && picked[0] === picked[1];
  const uniqueCount = new Set(picked).size;
  const namesText = isSamePair
    ? `2枚${GEM_META[picked[0]].name}`
    : picked.map((c) => GEM_META[c].short).join('/');

  const futureTotal = me.tokenCount + picked.length;
  const excessNote = futureTotal > 10 ? ` <span class="warn">(需退${futureTotal - 10})</span>` : '';

  if (isSamePair) {
    sumEl.innerHTML = `已选：<strong>${namesText}</strong>${excessNote}`;
    confirmBtn.disabled = false;
    confirmBtn.textContent = '拿 2 同色';
  } else if (uniqueCount === picked.length && picked.length === maxDiff) {
    sumEl.innerHTML = `已选：<strong>${namesText}</strong>${excessNote}`;
    confirmBtn.disabled = false;
    confirmBtn.textContent = `拿 ${picked.length} 异色`;
  } else {
    sumEl.innerHTML = `已选：<strong>${namesText}</strong>（还需选 ${maxDiff - picked.length} 色）`;
    confirmBtn.disabled = true;
    confirmBtn.textContent = '确认拿取';
  }
}

function renderGemGame() {
  const game = state.game;
  const me = getMe();
  if (!game || !me) return;

  const activePlayer = game.players[game.currentPlayerIndex];
  const myTurn = isMyTurn();

  $('game-room-code').textContent = state.room.code;
  $('game-round').textContent = game.round;
  $('final-round-pill').classList.toggle('hidden', !game.finalRound);

  const turnEl = $('turn-indicator');
  turnEl.classList.toggle('mine', myTurn);
  if (game.phase === 'finished') {
    turnEl.textContent = '对局已结束';
  } else if (myTurn) {
    if (game.phase === 'return_tokens') turnEl.textContent = `请退回 ${game.pendingReturnCount} 枚多余筹码`;
    else if (game.phase === 'choose_noble') turnEl.textContent = '请选择 1 位来访贵族';
    else turnEl.textContent = '轮到你行动了（4 选 1）';
  } else {
    turnEl.textContent = `轮到 ${activePlayer ? activePlayer.name : ''} 行动`;
  }

  // 左侧竖栏对手
  const myIdx = game.players.findIndex((p) => p.id === state.youId);
  const opponents = [];
  for (let i = 1; i < game.players.length; i++) {
    opponents.push(game.players[(myIdx + i) % game.players.length]);
  }
  $('opponents-row').innerHTML = opponents.map((p) => {
    const isAct = p.id === game.currentPlayerId && game.phase !== 'finished';
    const roomMember = state.room.members.find((m) => m.id === p.id);
    const offTag = roomMember && !roomMember.isAI && !roomMember.connected ? '<span class="badge off">离线</span>' : '';
    const resHtml = GEM_COLORS.map((c) => `
      <span class="mini-resource" title="${GEM_META[c].name}：折扣 ${p.bonuses[c]} / 筹码 ${p.tokens[c]}">
        ${gemSvg(c, 12)}
        <span class="disc">${p.bonuses[c]}</span>/<span class="tok">${p.tokens[c]}</span>
      </span>
    `).join('') + (p.tokens.gold > 0 ? `<span class="mini-resource">${gemSvg('gold', 12)}<span class="tok">${p.tokens.gold}</span></span>` : '');

    const reservedPills = p.reserved.map((r) => {
      if (r.hidden) return `<span class="res-dot lv${r.level} blind">?·${r.level}</span>`;
      return `<span class="res-dot lv${r.level}" data-inspect-opp="${esc(p.id)}" data-card-id="${esc(r.id)}">${r.level}级</span>`;
    }).join('');

    return `
      <div class="opp-card ${isAct ? 'active-turn' : ''}">
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}</span>
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
            ${offTag}
          </div>
          <span class="score-badge">${crownSvg(12)}${p.score}</span>
        </div>
        <div class="opp-stats">${resHtml}</div>
        <div class="opp-foot">
          <span>筹 ${p.tokenCount}/10 · 牌 ${p.cardsCount} · 贵 ${p.nobles.length}</span>
          <div class="opp-reserved-pills">${reservedPills || '<span>无留牌</span>'}</div>
        </div>
      </div>
    `;
  }).join('');

  // 贵族横排
  $('nobles-list').innerHTML = game.nobles.length > 0
    ? game.nobles.map((n) => renderNobleHtml(n, me, false)).join('')
    : '<span style="font-size:12px;color:var(--text-muted)">贵族已全部被迎回</span>';

  // 3 行发展卡
  const romanMap = { 1: 'I', 2: 'II', 3: 'III' };
  $('market-grid').innerHTML = [3, 2, 1].map((lv) => {
    const deckCount = game.deckCounts[lv];
    const rowCards = game.board[lv];
    const cells = [];
    for (let i = 0; i < 4; i++) {
      const card = rowCards[i];
      if (card) {
        cells.push(renderCardHtml(card, me, {
          affordableHighlight: myTurn && game.phase === 'action',
          dataAttr: `data-open-card="${esc(card.id)}"`,
        }));
      } else {
        cells.push('<div class="dev-card empty-slot"></div>');
      }
    }
    return `
      <div class="market-row">
        <div class="deck-slot lv${lv} ${deckCount === 0 ? 'empty' : ''}" data-deck-level="${lv}">
          <span class="deck-roman">${romanMap[lv]}</span>
          <span class="deck-count">余 ${deckCount}</span>
          <span class="deck-hint">${deckCount > 0 ? '盲抽保留' : '已空'}</span>
        </div>
        ${cells.join('')}
      </div>
    `;
  }).join('');

  // 宝石银行
  const countsMap = {};
  for (const c of state.selectedTokens) countsMap[c] = (countsMap[c] || 0) + 1;
  $('bank-tokens').innerHTML = ALL_COLORS.map((c) => {
    const count = game.bank[c] || 0;
    const mineCount = me.tokens[c] || 0;
    const isGold = c === 'gold';
    const pickedN = countsMap[c] || 0;
    const disabled = isGold || !myTurn || game.phase !== 'action' || count === 0;
    return `
      <div class="bank-token-wrap">
        <button type="button" class="token-btn t-${c} ${pickedN > 0 ? 'selected' : ''}" data-bank-gem="${c}" ${disabled ? 'disabled' : ''} title="${GEM_META[c].name}：剩 ${count} · 我有 ${mineCount}">
          ${pickedN > 0 ? `<span class="token-pick-badge">+${pickedN}</span>` : ''}
          ${gemSvg(c, 22)}
          <span class="token-label">${GEM_META[c].short}</span>
          <span class="token-count-pill">${count}</span>
        </button>
        <span class="token-mine-sub">我有<b>${mineCount}</b></span>
      </div>
    `;
  }).join('');

  // 简洁引导
  const guideEl = $('guide-tip');
  if (myTurn && game.phase === 'action') {
    const affordCount = [...game.board[1], ...game.board[2], ...game.board[3], ...me.reserved]
      .filter((c) => calcPayment(me, c).affordable).length;
    guideEl.innerHTML = affordCount > 0
      ? `亮金框 <strong>${affordCount} 张</strong>可购，或拿宝石`
      : '先点左方筹码拿宝石（3异色 / 2同色堆≥4）';
  } else {
    guideEl.innerHTML = '悬停卡牌可在底部看「够用 / 差几」';
  }
  renderBankSummary(me);

  // 底部紧凑大字号资产栏
  const myDash = $('my-dashboard');
  myDash.classList.toggle('my-turn', myTurn);
  const myGemBoxes = ALL_COLORS.map((c) => {
    if (c === 'gold') {
      return `
        <div class="my-gem-box asset-gold" data-asset-color="gold">
          <div class="asset-head">${gemSvg('gold', 16)}<span>黄金</span></div>
          <div class="asset-nums single">
            <div class="asset-stat stat-tok">
              <span class="stat-val">${me.tokens.gold}</span>
              <span class="stat-lbl">百搭筹码</span>
            </div>
          </div>
          <div class="asset-total">可顶任意色</div>
        </div>
      `;
    }
    const disc = me.bonuses[c] || 0;
    const tok = me.tokens[c] || 0;
    const totalPower = disc + tok;
    return `
      <div class="my-gem-box asset-${c}" data-asset-color="${c}">
        <div class="asset-head">${gemSvg(c, 16)}<span>${GEM_META[c].name}</span></div>
        <div class="asset-nums">
          <div class="asset-stat stat-disc" title="已买卡永久折扣（算贵族）">
            <span class="stat-val">${disc}</span>
            <span class="stat-lbl">${cardChipSvg(c, 10)} 折扣</span>
          </div>
          <div class="asset-stat stat-tok" title="手里圆形筹码">
            <span class="stat-val">${tok}</span>
            <span class="stat-lbl"><i class="round-mini c-${c}"></i> 筹码</span>
          </div>
        </div>
        <div class="asset-total ${totalPower === 0 ? 'empty' : ''}">可付 <b>${totalPower}</b></div>
      </div>
    `;
  }).join('');

  const resSlots = [];
  for (let i = 0; i < 3; i++) {
    const card = me.reserved[i];
    if (card) {
      resSlots.push(renderCardHtml(card, me, {
        affordableHighlight: myTurn && game.phase === 'action',
        dataAttr: `data-reserved-card="${esc(card.id)}"`,
        showStatus: true,
      }));
    } else {
      resSlots.push('<div class="res-empty">留牌位</div>');
    }
  }

  myDash.innerHTML = `
    <div class="my-info-col">
      <div class="my-head">
        <span class="my-name">${esc(me.name)}（我）</span>
        <span class="score-badge">${crownSvg(12)} ${me.score}/15 分</span>
        <span class="my-meta">牌 <b>${me.cardPoints}</b>分(${me.cardsCount}) · 贵 <b>${me.noblePoints}</b>分(${me.nobles.length}) · 筹码 <b class="${me.tokenCount >= 9 ? 'warn-num' : ''}">${me.tokenCount}/10</b></span>
      </div>
      <div class="my-resources-row">${myGemBoxes}</div>
    </div>
    <div class="my-reserved-col">
      <span class="my-reserved-title">保留卡（${me.reserved.length}/3）</span>
      <div class="my-reserved-list">${resSlots.join('')}</div>
    </div>
  `;

  // 战报
  $('log-list').innerHTML = game.log.slice().reverse().map((item) => `
    <div class="log-item ${esc(item.type)}">
      <span class="log-turn">${item.turn > 0 ? `#${item.turn}` : '开局'}</span>
      <span>${esc(item.text)}</span>
    </div>
  `).join('');

  // 阶段必选弹窗
  if (myTurn && game.phase === 'return_tokens') openReturnModal();
  else closeModal('return-modal');

  if (myTurn && game.phase === 'choose_noble') openNobleModal();
  else closeModal('noble-modal');
}

// ==================== 宝石商人弹窗 ====================
function openCardModal(card, mode, ownerName = '') {
  const me = getMe();
  const pay = calcPayment(me, card);
  const myTurn = isMyTurn() && state.game.phase === 'action';
  const isInspect = mode === 'inspect';

  const rows = GEM_COLORS.filter((c) => (card.cost[c] || 0) > 0).map((c) => {
    const cost = card.cost[c];
    const disc = me.bonuses[c] || 0;
    const net = Math.max(0, cost - disc);
    const tokPay = pay.pay[c];
    const shortHere = Math.max(0, net - tokPay);
    return `
      <div class="pay-row">
        <span class="lhs">${gemSvg(c, 16)} ${GEM_META[c].name} 原价 ${cost}</span>
        <span class="rhs ${shortHere === 0 ? 'ok' : 'gold'}">${disc > 0 ? `减${Math.min(disc, cost)} · ` : ''}付筹码 ${tokPay}${shortHere > 0 ? `（缺${shortHere}用金）` : ''}</span>
      </div>
    `;
  });

  if (!isInspect && pay.goldNeeded > 0) {
    rows.push(`
      <div class="pay-row">
        <span class="lhs">${gemSvg('gold', 16)} 需动用黄金</span>
        <span class="rhs ${pay.affordable ? 'gold' : 'bad'}">${pay.goldNeeded} / 你有 ${me.tokens.gold}</span>
      </div>
    `);
  }

  const canReserve = mode === 'open' && myTurn && me.reserved.length < 3;
  const canBuy = !isInspect && myTurn && pay.affordable;
  const goldHint = state.game.bank.gold > 0 ? '保留 +1 黄金' : '保留（无金）';

  const title = isInspect
    ? `${ownerName} 公开保留的卡`
    : `${card.level} 级 · ${GEM_META[card.bonus].name}发展卡${card.points > 0 ? `（${card.points} 分）` : ''}`;

  const actionsHtml = isInspect
    ? `<button type="button" class="btn btn-outline" data-close="card-modal">知道了</button>`
    : `
      ${mode === 'open' ? `<button type="button" class="btn btn-emerald" id="modal-btn-reserve" ${canReserve ? '' : 'disabled'}>${me.reserved.length >= 3 ? '保留已满(3/3)' : goldHint}</button>` : ''}
      <button type="button" class="btn btn-gold" id="modal-btn-buy" ${canBuy ? '' : 'disabled'}>${pay.affordable ? '立即购买' : `筹码不足（差${pay.shortfall}金）`}</button>
    `;

  $('card-modal-body').innerHTML = `
    <h3>${esc(title)}</h3>
    <div class="card-preview-wrap">
      ${renderCardHtml(card, me, { affordableHighlight: false, showStatus: true })}
      <div class="card-preview-info">
        <div class="pay-table">${rows.join('') || '<div class="pay-row"><span>免费</span></div>'}</div>
        ${!myTurn && !isInspect ? '<p style="font-size:12px;color:var(--text-muted)">当前非你的回合，仅可预览费用。</p>' : ''}
        <div class="modal-actions" style="margin-top:4px">${actionsHtml}</div>
      </div>
    </div>
  `;

  openModal('card-modal');

  const buyBtn = $('modal-btn-buy');
  if (buyBtn) {
    buyBtn.addEventListener('click', () => {
      sendAction({ type: mode === 'reserved' ? 'buy_reserved' : 'buy_open', cardId: card.id }, () => {
        state.selectedTokens = [];
        closeModal('card-modal');
      });
    });
  }
  const reserveBtn = $('modal-btn-reserve');
  if (reserveBtn) {
    reserveBtn.addEventListener('click', () => {
      sendAction({ type: 'reserve_open', cardId: card.id }, () => {
        state.selectedTokens = [];
        closeModal('card-modal');
      });
    });
  }
}

function openReturnModal() {
  const me = getMe();
  const need = state.game.pendingReturnCount;
  const curSum = ALL_COLORS.reduce((s, c) => s + state.returnSelection[c], 0);
  const invalid = ALL_COLORS.some((c) => state.returnSelection[c] > me.tokens[c]);
  if (curSum > need || invalid) {
    state.returnSelection = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
  }
  renderReturnModalBody();
  openModal('return-modal');
}

function renderReturnModalBody() {
  const me = getMe();
  const need = state.game.pendingReturnCount;
  const chosen = ALL_COLORS.reduce((s, c) => s + state.returnSelection[c], 0);
  $('return-modal-desc').innerHTML = `你当前持有 <strong>${me.tokenCount}</strong> 枚筹码，须刚好退回 <strong>${need}</strong> 枚（已选 <strong>${chosen}/${need}</strong>）。`;

  $('return-grid').innerHTML = ALL_COLORS.filter((c) => me.tokens[c] > 0).map((c) => {
    const val = state.returnSelection[c];
    const have = me.tokens[c];
    return `
      <div class="return-item">
        ${gemSvg(c, 26)}
        <strong>${GEM_META[c].name}</strong>
        <span class="have">持有 ${have}</span>
        <div class="return-stepper">
          <button type="button" class="step-btn" data-ret-dec="${c}" ${val <= 0 ? 'disabled' : ''}>−</button>
          <strong>${val}</strong>
          <button type="button" class="step-btn" data-ret-inc="${c}" ${(val >= have || chosen >= need) ? 'disabled' : ''}>+</button>
        </div>
      </div>
    `;
  }).join('');

  $('btn-return-confirm').disabled = chosen !== need;
}

function openNobleModal() {
  const me = getMe();
  const eligible = state.game.nobles.filter((n) => state.game.pendingNobleIds.includes(n.id));
  $('noble-choose-list').innerHTML = eligible.map((n) => renderNobleHtml(n, me, true)).join('');
  openModal('noble-modal');
}

function openResultModal() {
  const game = state.game;
  const gt = state.room ? state.room.gameType : 'gem-merchant';
  const winnerNames = game.winners.map((w) => w.name).join('、');
  const iWon = game.winners.some((w) => w.id === state.youId);
  $('result-title').textContent = iWon ? '恭喜你获胜！' : `${winnerNames} 获胜！`;

  if (gt === 'for-sale') {
    $('result-rankings').innerHTML = game.rankings.map((r) => `
      <div class="rank-row ${r.rank === 1 ? 'winner' : ''}">
        <div class="rank-num">#${r.rank}</div>
        <div>
          <div class="rank-name">${esc(r.name)} ${r.id === state.youId ? '<span class="badge">我</span>' : ''} ${r.isAI ? '<span class="badge ai">AI</span>' : ''}</div>
          <div class="rank-sub">剩余现金 $${r.cash}k · 卖房支票 $${r.checksTotal}k</div>
        </div>
        <div class="rank-score">$${r.total}k</div>
      </div>
    `).join('');
  } else {
    $('result-rankings').innerHTML = game.rankings.map((r) => `
      <div class="rank-row ${r.rank === 1 ? 'winner' : ''}">
        <div class="rank-num">#${r.rank}</div>
        <div>
          <div class="rank-name">${esc(r.name)} ${r.id === state.youId ? '<span class="badge">我</span>' : ''} ${r.isAI ? '<span class="badge ai">AI</span>' : ''}</div>
          <div class="rank-sub">发展卡 ${r.cardPoints} 分（共 ${r.cardsCount} 张） · 贵族 ${r.noblePoints} 分（${r.noblesCount} 位）</div>
        </div>
        <div class="rank-score">${r.score} 分</div>
      </div>
    `).join('');
  }

  const isHost = state.room && state.room.hostId === state.youId;
  $('result-actions').innerHTML = isHost
    ? `
      <button type="button" class="btn btn-outline" id="btn-back-lobby">返回房间换游戏</button>
      <button type="button" class="btn btn-gold" id="btn-rematch">再来一局</button>
    `
    : '<span style="color:var(--text-muted);font-size:13px">等待房主发起再来一局…</span>';

  const rematchBtn = $('btn-rematch');
  if (rematchBtn) {
    rematchBtn.addEventListener('click', () => {
      state.socket.emit('game:rematch', {}, (res) => { if (!res.ok) showToast(res.error, 'error'); });
    });
  }
  const backBtn = $('btn-back-lobby');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      state.socket.emit('game:backToLobby', {}, (res) => { if (!res.ok) showToast(res.error, 'error'); });
    });
  }
  openModal('result-modal');
}

// ==================== 音效与提示 ====================
function handleSoundEffects() {
  const game = state.game;
  if (!game) return;
  const latest = game.lastAction;
  if (latest && latest.id !== state.lastLogId) {
    state.lastLogId = latest.id;
    if (latest.type === 'noble' || latest.type === 'win_prop' || latest.type === 'sell_reveal') {
      sound.noble();
      if (latest.type === 'noble' || latest.type === 'win_prop') showBanner(latest.text);
    } else if (latest.type === 'final') {
      sound.yourTurn();
      showBanner(latest.text);
    } else if (latest.type === 'buy') {
      sound.buy();
    } else if (latest.type === 'reserve' || latest.type === 'sell_pick') {
      sound.reserve();
    } else if (latest.type === 'take' || latest.type === 'bid' || latest.type === 'pass') {
      sound.chip();
    }
  }

  const turnKey = `${game.round}-${game.phase}-${game.currentPlayerId}`;
  if (isMyTurn() && (game.phase === 'action' || game.phase === 'bidding') && state.lastTurnKey !== turnKey) {
    sound.yourTurn();
  }
  state.lastTurnKey = turnKey;
}

// ==================== 网络通信 ====================
function sendAction(action, onOk) {
  if (!state.socket || !state.connected) {
    showToast('当前连接断开，正在重连…', 'error');
    return;
  }
  state.socket.emit('game:action', action, (res) => {
    if (!res || !res.ok) {
      sound.error();
      showToast((res && res.error) || '操作失败', 'error');
      return;
    }
    if (typeof onOk === 'function') onOk();
  });
}

function handleRoomUpdate(payload) {
  state.room = payload.room;
  state.youId = payload.youId;
  state.game = payload.game;

  if (state.room.status === 'waiting') {
    state.lastLogId = 0;
    state.lastTurnKey = '';
    state.selectedTokens = [];
    state.fsCustomBid = 1;
    closeModal('result-modal');
    closeModal('return-modal');
    closeModal('noble-modal');
    closeModal('card-modal');
    showScreen('waiting');
    renderWaiting();
    return;
  }

  const gt = state.room.gameType || 'gem-merchant';
  showScreen(gt);
  if (gt === 'for-sale') {
    renderForSaleScreen({
      room: state.room,
      game: state.game,
      youId: state.youId,
      customBid: state.fsCustomBid,
      onCustomBidChange: (v) => { state.fsCustomBid = v; },
    });
  } else {
    renderGemGame();
  }
  handleSoundEffects();

  if (state.game.phase === 'finished') {
    openResultModal();
  } else {
    closeModal('result-modal');
  }
}

function initSocket() {
  const socket = io({ transports: ['websocket', 'polling'] });
  state.socket = socket;

  const setConn = (ok, text) => {
    state.connected = ok;
    $('conn-dot').className = `conn-dot ${ok ? 'online' : 'offline'}`;
    $('conn-text').textContent = text;
  };

  socket.on('connect', () => {
    setConn(true, '已连接服务器');
    const saved = loadSession();
    const params = new URLSearchParams(window.location.search);
    const urlRoom = (params.get('room') || '').toUpperCase();
    if (saved && saved.code && saved.token && (!urlRoom || urlRoom === saved.code)) {
      socket.emit('room:join', {
        code: saved.code,
        token: saved.token,
        name: $('player-name').value,
      }, (res) => {
        if (res && res.ok) {
          state.token = res.token;
          if (res.reconnected) showToast(`已自动回到房间 ${res.code}`, 'success');
        } else {
          clearSession();
        }
      });
    }
  });

  socket.on('disconnect', () => setConn(false, '连接中断，重连中…'));
  socket.on('room:update', handleRoomUpdate);
  socket.on('room:kicked', (payload = {}) => {
    clearSession();
    state.room = null;
    state.game = null;
    showScreen('lobby');
    showToast(payload.reason || '你已被移出房间', 'error');
  });
}

// ==================== 事件绑定 ====================
function bindEvents() {
  $('lobby-brand-gems').innerHTML = ALL_COLORS.map((c) => gemSvg(c, 28)).join('');

  try {
    const savedName = localStorage.getItem(NAME_KEY);
    if (savedName) $('player-name').value = savedName;
  } catch {}
  const urlRoom = new URLSearchParams(window.location.search).get('room');
  if (urlRoom) $('join-code').value = urlRoom.toUpperCase();

  // 大厅选择游戏与人数
  $('create-game-group').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-game-type]');
    if (!btn) return;
    state.createGameType = btn.dataset.gameType;
    $('create-game-group').querySelectorAll('.game-pick-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
  });

  $('create-count-group').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-count]');
    if (!btn) return;
    state.createMaxPlayers = Number(btn.dataset.count);
    $('create-count-group').querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
  });

  $('btn-create-room').addEventListener('click', () => {
    const name = $('player-name').value.trim();
    state.socket.emit('room:create', {
      name,
      maxPlayers: state.createMaxPlayers,
      gameType: state.createGameType,
    }, (res) => {
      if (!res || !res.ok) return showToast((res && res.error) || '创建失败', 'error');
      state.token = res.token;
      saveSession(res.code, res.token, name);
      history.replaceState(null, '', `?room=${res.code}`);
      showToast(`已创建「${GAME_NAMES[res.gameType]}」房间 ${res.code}`, 'success');
    });
  });

  const doJoin = () => {
    const name = $('player-name').value.trim();
    const code = $('join-code').value.trim().toUpperCase();
    if (!code) return showToast('请输入 4 位房间码', 'error');
    const saved = loadSession();
    const token = saved && saved.code === code ? saved.token : undefined;
    state.socket.emit('room:join', { code, name, token }, (res) => {
      if (!res || !res.ok) return showToast((res && res.error) || '加入失败', 'error');
      state.token = res.token;
      saveSession(res.code, res.token, name);
      history.replaceState(null, '', `?room=${res.code}`);
      showToast(`已进入房间 ${res.code}`, 'success');
    });
  };
  $('btn-join-room').addEventListener('click', doJoin);
  $('join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });

  // 等待厅交互
  $('btn-copy-code').addEventListener('click', async () => {
    if (!state.room) return;
    try { await navigator.clipboard.writeText(state.room.code); showToast(`已复制房间码：${state.room.code}`, 'success'); }
    catch { showToast(`房间码：${state.room.code}`); }
  });
  $('btn-copy-link').addEventListener('click', async () => {
    if (!state.room) return;
    const url = `${window.location.origin}/?room=${state.room.code}`;
    try { await navigator.clipboard.writeText(url); showToast('已复制邀请链接，发给好友即可直接加入', 'success'); }
    catch { showToast(url); }
  });
  document.querySelectorAll('[data-wait-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.socket.emit('room:setGameType', { gameType: btn.dataset.waitGame }, (res) => {
        if (!res.ok) showToast(res.error, 'error');
      });
    });
  });
  document.querySelectorAll('[data-wait-max]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.socket.emit('room:setMaxPlayers', { maxPlayers: Number(btn.dataset.waitMax) }, (res) => {
        if (!res.ok) showToast(res.error, 'error');
      });
    });
  });
  $('btn-add-ai').addEventListener('click', () => {
    state.socket.emit('room:addAI', {}, (res) => { if (!res.ok) showToast(res.error, 'error'); });
  });
  $('btn-start-game').addEventListener('click', () => {
    state.socket.emit('game:start', {}, (res) => { if (!res.ok) showToast(res.error, 'error'); });
  });
  $('waiting-seats').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kick]');
    if (!btn) return;
    state.socket.emit('room:removeMember', { memberId: btn.dataset.kick }, (res) => {
      if (!res.ok) showToast(res.error, 'error');
    });
  });

  const leaveRoom = () => {
    state.socket.emit('room:leave', {}, () => {
      clearSession();
      state.room = null;
      state.game = null;
      state.selectedTokens = [];
      history.replaceState(null, '', '/');
      showScreen('lobby');
    });
  };
  $('btn-leave-room').addEventListener('click', leaveRoom);

  // 共用顶栏按钮委托
  document.body.addEventListener('click', (e) => {
    const closeId = e.target.dataset && e.target.dataset.close;
    if (closeId) closeModal(closeId);

    if (e.target.closest('[data-open-log]')) $('log-drawer').classList.toggle('hidden');
    const ruleBtn = e.target.closest('[data-open-rules]');
    if (ruleBtn) {
      switchRuleTab(ruleBtn.dataset.openRules);
      openModal('rules-modal');
    }
    const ruleTab = e.target.closest('[data-rule-tab]');
    if (ruleTab) switchRuleTab(ruleTab.dataset.ruleTab);

    if (e.target.closest('[data-toggle-sound]')) {
      sound.enabled = !sound.enabled;
      document.querySelectorAll('.sound-toggle-btn').forEach((b) => {
        b.textContent = sound.enabled ? '音效开' : '音效关';
      });
    }
    if (e.target.closest('[data-leave-ingame]')) {
      if (confirm('确认退出当前房间？')) leaveRoom();
    }
  });

  $('btn-lobby-rules').addEventListener('click', () => {
    switchRuleTab(state.createGameType);
    openModal('rules-modal');
  });
  $('btn-close-log').addEventListener('click', () => $('log-drawer').classList.add('hidden'));

  // 宝石商人事件
  $('bank-tokens').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bank-gem]');
    if (!btn || btn.disabled) return;
    const color = btn.dataset.bankGem;
    if (!GEM_COLORS.includes(color)) return;
    const picked = state.selectedTokens;
    const avail = state.game.bank[color] || 0;
    const countOfColor = picked.filter((c) => c === color).length;

    sound.chip();
    if (picked.length === 1 && picked[0] === color) {
      if (avail >= 4) picked.push(color);
      else {
        picked.length = 0;
        showToast(`${GEM_META[color].name}剩不足 4 枚，不能一次拿 2 同色`, 'error');
      }
    } else if (countOfColor === 2) {
      state.selectedTokens = [];
    } else if (picked.includes(color)) {
      state.selectedTokens = picked.filter((c) => c !== color);
    } else if (picked.length === 2 && picked[0] === picked[1]) {
      state.selectedTokens = [color];
    } else if (picked.length >= 3) {
      showToast('一次最多选择 3 种不同颜色宝石', 'error');
    } else {
      picked.push(color);
    }
    renderGemGame();
  });

  $('btn-clear-pick').addEventListener('click', () => {
    state.selectedTokens = [];
    renderGemGame();
  });

  $('btn-confirm-pick').addEventListener('click', () => {
    const picked = state.selectedTokens;
    if (picked.length === 0) return;
    if (picked.length === 2 && picked[0] === picked[1]) {
      sendAction({ type: 'take_same', color: picked[0] }, () => { state.selectedTokens = []; });
    } else {
      sendAction({ type: 'take_different', colors: picked }, () => { state.selectedTokens = []; });
    }
  });

  $('market-grid').addEventListener('click', (e) => {
    const cardEl = e.target.closest('[data-open-card]');
    if (cardEl) {
      const card = findCardById(cardEl.dataset.openCard);
      if (card) openCardModal(card, 'open');
      return;
    }
    const deckEl = e.target.closest('[data-deck-level]');
    if (deckEl) {
      const lv = Number(deckEl.dataset.deckLevel);
      if (!isMyTurn() || state.game.phase !== 'action') return showToast('尚未轮到你的回合');
      if (state.game.deckCounts[lv] <= 0) return;
      const me = getMe();
      if (me.reserved.length >= 3) return showToast('最多同时保留 3 张发展卡', 'error');
      const tip = state.game.bank.gold > 0 ? '并获得 1 枚百搭黄金筹码' : '（当前黄金已空）';
      $('card-modal-body').innerHTML = `
        <h3>盲抽保留 · ${lv} 级牌堆</h3>
        <p class="modal-desc">从 <strong>${lv} 级</strong>牌堆顶暗抽 1 张卡保留到你的保留位，${tip}。<br/>盲抽卡只有你能看到正面，对手只知道等级。</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline" data-close="card-modal">取消</button>
          <button type="button" class="btn btn-emerald" id="modal-btn-blind-reserve">确认盲抽保留</button>
        </div>
      `;
      openModal('card-modal');
      $('modal-btn-blind-reserve').addEventListener('click', () => {
        sendAction({ type: 'reserve_deck', level: lv }, () => {
          state.selectedTokens = [];
          closeModal('card-modal');
        });
      });
    }
  });

  const bindCardHover = (containerId) => {
    const el = $(containerId);
    el.addEventListener('mouseover', (e) => {
      const cardEl = e.target.closest('[data-card-hover]');
      if (!cardEl) return;
      updateHoverAssetLink(findCardById(cardEl.dataset.cardHover));
    });
    el.addEventListener('mouseleave', () => updateHoverAssetLink(null));
  };
  bindCardHover('market-grid');
  bindCardHover('my-dashboard');

  $('my-dashboard').addEventListener('click', (e) => {
    const cardEl = e.target.closest('[data-reserved-card]');
    if (!cardEl) return;
    const me = getMe();
    const card = me.reserved.find((c) => c.id === cardEl.dataset.reservedCard);
    if (card) openCardModal(card, 'reserved');
  });

  $('opponents-row').addEventListener('click', (e) => {
    const el = e.target.closest('[data-inspect-opp]');
    if (!el) return;
    const opp = state.game.players.find((p) => p.id === el.dataset.inspectOpp);
    if (!opp) return;
    const card = opp.reserved.find((r) => r.id === el.dataset.cardId && !r.hidden);
    if (card) openCardModal(card, 'inspect', opp.name);
  });

  $('return-grid').addEventListener('click', (e) => {
    const inc = e.target.dataset && e.target.dataset.retInc;
    const dec = e.target.dataset && e.target.dataset.retDec;
    if (inc) { state.returnSelection[inc] += 1; renderReturnModalBody(); }
    else if (dec) { state.returnSelection[dec] -= 1; renderReturnModalBody(); }
  });
  $('btn-return-reset').addEventListener('click', () => {
    state.returnSelection = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
    renderReturnModalBody();
  });
  $('btn-return-confirm').addEventListener('click', () => {
    sendAction({ type: 'return_tokens', tokens: { ...state.returnSelection } }, () => {
      state.returnSelection = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
      closeModal('return-modal');
    });
  });

  $('noble-choose-list').addEventListener('click', (e) => {
    const tile = e.target.closest('[data-choose-noble]');
    if (!tile) return;
    sendAction({ type: 'choose_noble', nobleId: tile.dataset.chooseNoble }, () => closeModal('noble-modal'));
  });

  // 房地产大亨事件
  $('forsale-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'for-sale' || !state.game) return;
    const me = getMe();
    if (!me) return;
    const minBid = state.game.highestBid + 1;

    if (e.target.closest('#fs-bid-dec')) {
      state.fsCustomBid = Math.max(minBid, state.fsCustomBid - 1);
      renderForSaleScreen({ room: state.room, game: state.game, youId: state.youId, customBid: state.fsCustomBid, onCustomBidChange: (v) => { state.fsCustomBid = v; } });
      return;
    }
    if (e.target.closest('#fs-bid-inc')) {
      state.fsCustomBid = Math.min(me.cash, state.fsCustomBid + 1);
      renderForSaleScreen({ room: state.room, game: state.game, youId: state.youId, customBid: state.fsCustomBid, onCustomBidChange: (v) => { state.fsCustomBid = v; } });
      return;
    }
    const quick = e.target.closest('[data-fs-quick]');
    if (quick) {
      state.fsCustomBid = Math.min(me.cash, Math.max(minBid, Number(quick.dataset.fsQuick)));
      renderForSaleScreen({ room: state.room, game: state.game, youId: state.youId, customBid: state.fsCustomBid, onCustomBidChange: (v) => { state.fsCustomBid = v; } });
      return;
    }
    if (e.target.closest('#fs-btn-bid')) {
      sendAction({ type: 'bid', amount: state.fsCustomBid });
      return;
    }
    if (e.target.closest('#fs-btn-pass')) {
      sendAction({ type: 'pass' });
      return;
    }
    if (e.target.closest('#fs-btn-skip-reveal')) {
      sendAction({ type: 'continue_reveal' });
      return;
    }
    const sellBtn = e.target.closest('[data-fs-sell]');
    if (sellBtn && !sellBtn.disabled) {
      sendAction({ type: 'sell', propertyId: sellBtn.dataset.fsSell });
    }
  });
}

bindEvents();
initSocket();
