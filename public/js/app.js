'use strict';

import { GEM_COLORS, ALL_COLORS, GEM_META, gemSvg, crownSvg, cardChipSvg } from './icons.js';
import { renderForSaleScreen } from './forSaleUI.js';
import { renderLoveLetterScreen } from './loveLetterUI.js';
import { renderSkullScreen } from './skullUI.js';
import { renderAzulScreen } from './azulUI.js';
import { renderTake6Screen } from './take6UI.js';
import { renderModernArtScreen, renderModernArtSeasonSummaryHtml } from './modernArtUI.js';
import { renderAbracaScreen, renderAbracaRoundSummaryHtml } from './abracaUI.js';
import { renderSurviveScreen } from './surviveUI.js';
import { renderCubosaursScreen, renderCubosaursRoundSummaryHtml, renderDnaTileModalHtml } from './cubosaursUI.js';
import { renderLogDrawer, setLogDrawerContext, setLogDrawerFilter } from './logUI.js';
import {
  recordMatchIfFinished,
  renderHistoryModalHtml,
  renderLobbySyncBarHtml,
  clearHistory,
  getSyncCode,
  clearSyncCode,
  fetchSyncStatus,
  apiCreateSyncCode,
  apiLoginSyncCode,
  apiRefreshCloudHistory,
  apiPushSingleMatch,
} from './history.js';
import { RULES_DATA } from './rulesData.js';
import { sound } from './sound.js';

const STORAGE_KEY = 'gem_merchant_session_v1';
const NAME_KEY = 'gem_merchant_name_v1';
const CLIENT_ID_KEY = 'fangcun_client_id_v1';

const GAME_NAMES = {
  'gem-merchant': '宝石商人',
  'for-sale': '房地产大亨',
  'love-letter': '情书',
  'skull': '骷髅牌',
  'azul': '花砖物语',
  'take6': '谁是牛头王',
  'modern-art': '现代艺术',
  'abraca': '出包魔法师',
  'survive': '逃离绝命岛',
  'cubosaurs': '方块恐龙',
};

const state = {
  socket: null,
  connected: false,
  room: null,
  youId: null,
  token: null,
  game: null,
  createGameType: 'gem-merchant',
  // 宝石商人
  selectedTokens: [],
  returnSelection: { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 },
  // 房地产大亨
  fsCustomBid: 1,
  // 情书
  llSelectedCardId: null,
  llSelectedTargetId: null,
  llSelectedGuess: null,
  // 骷髅牌
  skCustomBid: 1,
  // 花砖物语
  azPick: null, // { source, factoryIndex, color, count }
  // 现代艺术
  maBid: 10,
  // 出包魔法师
  abLogFilter: 'all', // 'all' | 'me' | playerId
  abLastSecretsLen: 0,
  abLastRoundNum: 0,
  // 逃离绝命岛
  svSelection: null, // { kind: 'explorer'|'boat'|'creature', id }
  svSetupValue: 6,
  // 方块恐龙
  cbPassCardId: null,
  cbDnaDraft: null, // { tileId, myCardId, targetPlayerId, targetCardId }
  // 规则弹窗 & 对局记录筛选 & 云端登录码同步
  ruleGame: 'gem-merchant',
  ruleMode: 'brief', // 'brief' | 'detailed'
  histFilter: 'all',
  cloudSyncEnabled: false,
  syncCode: getSyncCode(),
  syncBusy: false,
  syncNote: '',
  roomActionBusy: false,
  roomActionTimer: null,
  clientId: null,
  resultDismissedKey: '',
  resultReviewIdx: -1,
  // 音效去重 & 受击状态追踪
  lastLogId: 0,
  lastTurnKey: '',
  prevSurviveDeadMine: 0,
  prevSurviveDeadOpp: 0,
  bannerTimer: null,
};

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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

function readCookie(name) {
  try {
    const prefix = `${name}=`;
    const parts = (document.cookie || '').split(';');
    for (const part of parts) {
      const s = part.trim();
      if (s.startsWith(prefix)) return decodeURIComponent(s.slice(prefix.length));
    }
  } catch {}
  return null;
}

function writeCookie(name, value, maxAgeSec) {
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSec}; SameSite=Lax`;
  } catch {}
}

function getOrCreateClientId() {
  if (state.clientId) return state.clientId;
  let cid = null;
  try { cid = localStorage.getItem(CLIENT_ID_KEY); } catch {}
  if (!cid) cid = readCookie('fc_cid');
  if (!cid || cid.length < 8) {
    const rand = (window.crypto && typeof window.crypto.randomUUID === 'function')
      ? window.crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    cid = `c_${rand.slice(0, 24)}`;
  }
  state.clientId = cid;
  try { localStorage.setItem(CLIENT_ID_KEY, cid); } catch {}
  writeCookie('fc_cid', cid, 30 * 24 * 3600);
  return cid;
}

function saveSession(code, token, name) {
  const payload = JSON.stringify({ code, token });
  try {
    localStorage.setItem(STORAGE_KEY, payload);
    if (name) localStorage.setItem(NAME_KEY, name);
  } catch {}
  writeCookie('fc_sess', payload, 12 * 3600);
  if (name) writeCookie('fc_name', name, 30 * 24 * 3600);
}
function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.code && parsed.token) return parsed;
    }
  } catch {}
  try {
    const cRaw = readCookie('fc_sess');
    if (cRaw) {
      const parsed = JSON.parse(cRaw);
      if (parsed && parsed.code && parsed.token) return parsed;
    }
  } catch {}
  return null;
}
function clearSession() {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  writeCookie('fc_sess', '', 0);
}

function setRoomActionBusy(busy, label = '') {
  state.roomActionBusy = busy;
  if (state.roomActionTimer) {
    clearTimeout(state.roomActionTimer);
    state.roomActionTimer = null;
  }
  const createBtn = $('btn-create-room');
  const joinBtn = $('btn-join-room');
  if (createBtn) {
    createBtn.disabled = busy;
    createBtn.textContent = busy && label === 'create' ? '创建中…' : '创建房间';
  }
  if (joinBtn) {
    joinBtn.disabled = busy;
    joinBtn.textContent = busy && label === 'join' ? '加入中…' : busy && label === 'rejoin' ? '正在回到房间…' : '加入房间';
  }
  if (busy) {
    // 10 秒兜底释放，避免弱网/休眠唤醒丢包导致按钮卡死
    state.roomActionTimer = setTimeout(() => {
      state.roomActionBusy = false;
      state.roomActionTimer = null;
      if (createBtn) { createBtn.disabled = false; createBtn.textContent = '创建房间'; }
      if (joinBtn) { joinBtn.disabled = false; joinBtn.textContent = '加入房间'; }
      showToast('请求超时，服务器可能正在唤醒，请重试', 'error');
    }, 10000);
  }
}

function getMe() {
  return state.game ? (state.game.players.find((p) => p.id === state.youId) || null) : null;
}

function isMyTurn() {
  return Boolean(state.game && state.game.phase !== 'finished' && state.game.currentPlayerId === state.youId);
}

function showScreen(name) {
  const map = {
    lobby: 'lobby-screen',
    waiting: 'waiting-screen',
    'gem-merchant': 'game-screen',
    'for-sale': 'forsale-screen',
    'love-letter': 'loveletter-screen',
    skull: 'skull-screen',
    azul: 'azul-screen',
    take6: 'take6-screen',
    'modern-art': 'modernart-screen',
    abraca: 'abraca-screen',
    survive: 'survive-screen',
    cubosaurs: 'cubosaurs-screen',
  };
  for (const [key, id] of Object.entries(map)) {
    $(id).classList.toggle('hidden', key !== name);
  }
}

function openModal(id) { $(id).classList.remove('hidden'); }
function closeModal(id) { $(id).classList.add('hidden'); }

function renderRulesModal() {
  const data = RULES_DATA[state.ruleGame] || RULES_DATA['gem-merchant'];
  const mode = state.ruleMode === 'detailed' ? 'detailed' : 'brief';
  $('rules-modal-title').textContent = `${data.name} · ${mode === 'detailed' ? '正式详规' : '简略速览'}`;
  $('rules-modal-sub').textContent = data.subtitle;
  $('rules-body').innerHTML = data[mode] || data.brief;

  document.querySelectorAll('[data-rule-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.ruleTab === state.ruleGame);
  });
  document.querySelectorAll('[data-rule-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.ruleMode === mode);
  });
}

function switchRuleTab(gameType) {
  state.ruleGame = RULES_DATA[gameType] ? gameType : 'gem-merchant';
  renderRulesModal();
}

function switchRuleMode(mode) {
  state.ruleMode = mode === 'detailed' ? 'detailed' : 'brief';
  renderRulesModal();
}

// ==================== 等待厅 ====================
function renderWaiting() {
  const room = state.room;
  if (!room) return;
  const isHost = room.hostId === state.youId;
  const gt = room.gameType || 'gem-merchant';

  const minP = room.minPlayers || 2;
  const hostMember = room.members.find((m) => m.id === room.hostId);
  const hostOffline = Boolean(!isHost && hostMember && !hostMember.isAI && !hostMember.connected);
  $('wait-game-badge').textContent = `当前游戏：${GAME_NAMES[gt] || gt}（${minP}–${room.maxPlayers} 人）`;
  $('wait-room-code').textContent = room.code;
  $('host-controls').classList.toggle('hidden', !isHost);
  $('guest-wait-hint').classList.toggle('hidden', isHost || hostOffline);
  const offWrap = $('offline-host-wrap');
  if (offWrap) offWrap.classList.toggle('hidden', !hostOffline);

  document.querySelectorAll('[data-wait-game]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.waitGame === gt);
    btn.disabled = !isHost;
  });

  $('btn-add-ai').disabled = room.members.length >= room.maxPlayers;
  const startBtn = $('btn-start-game');
  startBtn.disabled = room.members.length < minP;
  startBtn.textContent = room.members.length < minP ? `至少需要 ${minP} 人` : `开始游戏（${room.members.length}人）`;

  const seatsEl = $('waiting-seats');
  seatsEl.classList.toggle('many-seats', room.maxPlayers > 4);
  const html = [];
  for (let i = 0; i < room.maxPlayers; i++) {
    const m = room.members[i];
    if (m) {
      const badges = [];
      if (m.isHost) badges.push('<span class="badge">房主</span>');
      if (m.isAI) badges.push('<span class="badge ai">AI 机器人</span>');
      if (m.id === state.youId) badges.push('<span class="badge">我</span>');
      if (!m.isAI && !m.connected) badges.push('<span class="badge off">已断线</span>');
      const kickBtn = isHost && !m.isHost ? `<button type="button" class="icon-btn danger" data-kick="${esc(m.id)}">移除</button>` : '';
      html.push(`
        <div class="seat-card">
          <div>
            <div class="seat-name-row"><span class="seat-name">${esc(m.name)}</span>${badges.join('')}</div>
            <div class="seat-sub">座位 ${i + 1} · ${m.isAI ? '自动决策陪玩' : (m.connected ? '在线就绪' : '等待重连')}</div>
          </div>${kickBtn}
        </div>
      `);
    } else {
      html.push(`<div class="seat-card empty"><span>空座位 ${i + 1} · 等待加入</span></div>`);
    }
  }
  seatsEl.innerHTML = html.join('');
}

// ==================== 宝石商人 ====================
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
    missing[c] = net - fromTokens;
    goldNeeded += missing[c];
  }
  pay.gold = goldNeeded;
  const goldHave = player.tokens.gold || 0;
  return {
    affordable: goldNeeded <= goldHave,
    pay,
    goldNeeded,
    shortfall: Math.max(0, goldNeeded - goldHave),
    goldUsable: Math.min(goldNeeded, goldHave),
    missing,
    isFree: goldNeeded <= goldHave && totalPayTokens === 0 && goldNeeded === 0,
  };
}

function findCardById(cardId) {
  if (!state.game || !cardId || !state.game.board) return null;
  for (const lv of [1, 2, 3]) {
    const hit = state.game.board[lv].find((c) => c.id === cardId);
    if (hit) return hit;
  }
  const me = getMe();
  return me && me.reserved ? (me.reserved.find((c) => c.id === cardId) || null) : null;
}

function updateHoverAssetLink(card) {
  document.querySelectorAll('.my-gem-box').forEach((box) => {
    box.classList.remove('link-ok', 'link-miss', 'link-dim');
    const tag = box.querySelector('.link-tag');
    if (tag) tag.remove();
  });
  const me = getMe();
  if (!card || !me || !me.bonuses) return;
  const pay = calcPayment(me, card);
  document.querySelectorAll('.my-gem-box').forEach((box) => {
    const c = box.dataset.assetColor;
    if (c === 'gold') {
      if (pay.goldNeeded > 0) {
        box.classList.add(pay.affordable ? 'link-ok' : 'link-miss');
        const tag = document.createElement('span');
        tag.className = `link-tag ${pay.affordable ? 'ok' : 'miss'}`;
        tag.textContent = pay.affordable ? `用${pay.goldNeeded}` : `差${pay.shortfall}`;
        box.appendChild(tag);
      } else box.classList.add('link-dim');
      return;
    }
    if ((card.cost[c] || 0) === 0) { box.classList.add('link-dim'); return; }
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
  const costs = GEM_COLORS.filter((c) => (card.cost[c] || 0) > 0).map((c) => {
    const raw = card.cost[c];
    const discount = viewer ? (viewer.bonuses[c] || 0) : 0;
    const net = Math.max(0, raw - discount);
    const done = viewer && net === 0;
    const haveTok = viewer ? (viewer.tokens[c] || 0) : 0;
    const tip = `${GEM_META[c].name} 原价 ${raw}${discount > 0 ? `，方牌已减 ${Math.min(discount, raw)}，实付 ${net}` : ''}`;
    if (done) return `<span class="cost-pip c-${c} discounted" title="${tip}">✓</span>`;
    const strike = discount > 0 ? `<em class="raw-strike">${raw}</em>` : '';
    return `<span class="cost-pip c-${c} ${net <= haveTok ? 'have-enough' : 'need-more'}" title="${tip}">${strike}${net}</span>`;
  }).join('');

  let statusHtml = '';
  if (showStatus && viewer && pay) {
    if (pay.isFree) statusHtml = '<div class="card-status status-free">免费可购!</div>';
    else if (pay.affordable) statusHtml = `<div class="card-status status-ok">${affordableHighlight ? '可购买' : '买得起'}${pay.goldNeeded > 0 ? `·用${pay.goldNeeded}金` : ''}</div>`;
    else {
      const missChips = GEM_COLORS.filter((c) => pay.missing[c] > 0).map((c) => `<span class="miss-dot c-${c}">${pay.missing[c]}</span>`).join('');
      statusHtml = `<div class="card-status status-miss"><span class="miss-lbl">缺</span>${missChips}${pay.goldUsable > 0 ? `<span class="miss-gold">−${pay.goldUsable}金</span>` : ''}</div>`;
    }
  }
  return `
    <div class="dev-card bonus-${card.bonus} ${afford ? 'affordable' : ''}" data-card-hover="${esc(card.id)}" ${dataAttr}>
      <div class="card-top"><span class="card-pts ${card.points === 0 ? 'zero' : ''}">${card.points || ''}</span><span class="card-bonus-badge">${gemSvg(card.bonus, 20)}</span></div>
      <div class="card-costs">${costs}</div>${statusHtml}
    </div>
  `;
}

function renderNobleHtml(noble, viewer, clickable = false) {
  let missingTotal = 0;
  const reqs = GEM_COLORS.filter((c) => (noble.req[c] || 0) > 0).map((c) => {
    const have = viewer ? (viewer.bonuses[c] || 0) : 0;
    const need = noble.req[c];
    const met = have >= need;
    missingTotal += Math.max(0, need - have);
    return `<div class="noble-req-row ${met ? 'met' : ''}"><span class="noble-req-icon">${cardChipSvg(c, 13)}</span><span class="noble-req-bar"><i style="width:${Math.min(100, Math.round((have / need) * 100))}%"></i></span><span class="noble-req-num">${met ? '✓' : `${have}/${need}`}</span></div>`;
  }).join('');
  const ready = Boolean(viewer && missingTotal === 0);
  return `<div class="noble-tile ${ready ? 'ready' : ''} ${clickable ? 'clickable' : ''}" ${clickable ? `data-choose-noble="${esc(noble.id)}"` : ''}><div class="noble-head"><span class="noble-name">${esc(noble.name)}</span><span class="noble-pts">${crownSvg(12)}+${noble.points}</span></div><div class="noble-reqs">${reqs}</div><div class="noble-foot ${ready ? 'ready' : ''}">${clickable ? '点击领取 +3分' : (ready ? '已达标·自动来访' : `差 ${missingTotal} 张`)}</div></div>`;
}

function renderBankSummary(me) {
  const sumEl = $('bank-selection-summary');
  const clearBtn = $('btn-clear-pick');
  const confirmBtn = $('btn-confirm-pick');
  const myTurn = isMyTurn() && state.game.phase === 'action';
  const picked = state.selectedTokens;
  clearBtn.classList.toggle('hidden', picked.length === 0);
  if (!myTurn) { sumEl.innerHTML = '等待当前玩家行动'; confirmBtn.disabled = true; confirmBtn.textContent = '确认拿取'; return; }
  const maxDiff = Math.min(3, GEM_COLORS.filter((c) => state.game.bank[c] > 0).length);
  if (picked.length === 0) { sumEl.innerHTML = maxDiff === 0 ? '常规堆已空' : `选 ${maxDiff} 异色 或 双击拿 2 同色`; confirmBtn.disabled = true; confirmBtn.textContent = '确认拿取'; return; }
  const isSamePair = picked.length === 2 && picked[0] === picked[1];
  const uniqueCount = new Set(picked).size;
  const namesText = isSamePair ? `2枚${GEM_META[picked[0]].name}` : picked.map((c) => GEM_META[c].short).join('/');
  const excess = me.tokenCount + picked.length - 10;
  const note = excess > 0 ? ` <span class="warn">(需退${excess})</span>` : '';
  if (isSamePair) { sumEl.innerHTML = `已选：<strong>${namesText}</strong>${note}`; confirmBtn.disabled = false; confirmBtn.textContent = '拿 2 同色'; }
  else if (uniqueCount === picked.length && picked.length === maxDiff) { sumEl.innerHTML = `已选：<strong>${namesText}</strong>${note}`; confirmBtn.disabled = false; confirmBtn.textContent = `拿 ${picked.length} 异色`; }
  else { sumEl.innerHTML = `已选：<strong>${namesText}</strong>（还需 ${maxDiff - picked.length} 色）`; confirmBtn.disabled = true; confirmBtn.textContent = '确认拿取'; }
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
  turnEl.textContent = game.phase === 'finished' ? '对局已结束' : myTurn ? (game.phase === 'return_tokens' ? `请退回 ${game.pendingReturnCount} 枚多余筹码` : game.phase === 'choose_noble' ? '请选择 1 位来访贵族' : '轮到你行动了（4 选 1）') : `轮到 ${activePlayer ? activePlayer.name : ''} 行动`;

  // 左侧全员状态栏（本人放最顶部，与对手同屏对比分数、折扣与筹码）
  const myIdx = game.players.findIndex((p) => p.id === state.youId);
  const ordered = [];
  for (let i = 0; i < game.players.length; i++) ordered.push(game.players[(myIdx + i) % game.players.length]);
  $('opponents-row').innerHTML = ordered.map((p) => {
    const isSelf = p.id === state.youId;
    const isAct = p.id === game.currentPlayerId && game.phase !== 'finished';
    const resHtml = GEM_COLORS.map((c) => `<span class="mini-resource">${gemSvg(c, 12)}<span class="disc">${p.bonuses[c]}</span>/<span class="tok">${p.tokens[c]}</span></span>`).join('') + (p.tokens.gold > 0 ? `<span class="mini-resource">${gemSvg('gold', 12)}<span class="tok">${p.tokens.gold}</span></span>` : '');
    const reservedPills = p.reserved.map((r) => r.hidden ? `<span class="res-dot lv${r.level} blind">?·${r.level}</span>` : `<span class="res-dot lv${r.level}" ${isSelf ? `data-reserved-card="${esc(r.id)}"` : `data-inspect-opp="${esc(p.id)}" data-card-id="${esc(r.id)}"`}>${r.level}级</span>`).join('');
    return `<div class="opp-card ${isSelf ? 'is-self' : ''} ${isAct ? 'active-turn' : ''}"><div class="opp-top"><div class="opp-name-wrap"><span class="opp-name">${esc(p.name)}${isSelf ? '（我）' : ''}</span>${p.isAI ? '<span class="badge ai">AI</span>' : ''}${isAct ? '<span class="badge active-pill">行动中</span>' : ''}</div><span class="score-badge">${crownSvg(12)}${p.score}</span></div><div class="opp-stats">${resHtml}</div><div class="opp-foot"><span>筹 ${p.tokenCount}/10 · 牌 ${p.cardsCount} · 贵 ${p.nobles.length}</span><div class="opp-reserved-pills">${reservedPills || '<span>无留牌</span>'}</div></div></div>`;
  }).join('');

  $('nobles-list').innerHTML = game.nobles.length > 0 ? game.nobles.map((n) => renderNobleHtml(n, me, false)).join('') : '<span class="muted">贵族已全部被迎回</span>';

  const romanMap = { 1: 'I', 2: 'II', 3: 'III' };
  $('market-grid').innerHTML = [3, 2, 1].map((lv) => {
    const dc = game.deckCounts[lv];
    const cells = [0, 1, 2, 3].map((i) => game.board[lv][i] ? renderCardHtml(game.board[lv][i], me, { affordableHighlight: myTurn && game.phase === 'action', dataAttr: `data-open-card="${esc(game.board[lv][i].id)}"` }) : '<div class="dev-card empty-slot"></div>').join('');
    return `<div class="market-row"><div class="deck-slot lv${lv} ${dc === 0 ? 'empty' : ''}" data-deck-level="${lv}"><span class="deck-roman">${romanMap[lv]}</span><span class="deck-count">余 ${dc}</span><span class="deck-hint">${dc > 0 ? '盲抽保留' : '已空'}</span></div>${cells}</div>`;
  }).join('');

  const countsMap = {};
  for (const c of state.selectedTokens) countsMap[c] = (countsMap[c] || 0) + 1;
  $('bank-tokens').innerHTML = ALL_COLORS.map((c) => {
    const count = game.bank[c] || 0;
    const mine = me.tokens[c] || 0;
    const disabled = c === 'gold' || !myTurn || game.phase !== 'action' || count === 0;
    return `<div class="bank-token-wrap"><button type="button" class="token-btn t-${c} ${countsMap[c] ? 'selected' : ''}" data-bank-gem="${c}" ${disabled ? 'disabled' : ''}>${countsMap[c] ? `<span class="token-pick-badge">+${countsMap[c]}</span>` : ''}${gemSvg(c, 22)}<span class="token-label">${GEM_META[c].short}</span><span class="token-count-pill">${count}</span></button><span class="token-mine-sub">我有<b>${mine}</b></span></div>`;
  }).join('');

  const guideEl = $('guide-tip');
  if (game.lastAction && game.lastAction.turn > 0) {
    guideEl.innerHTML = `<span class="live-inline-tag">上步</span> ${esc(game.lastAction.text)}`;
  } else if (myTurn && game.phase === 'action') {
    const affordCount = [...game.board[1], ...game.board[2], ...game.board[3], ...me.reserved].filter((c) => calcPayment(me, c).affordable).length;
    guideEl.innerHTML = affordCount > 0 ? `亮金框 <strong>${affordCount} 张</strong>可购` : '选宝石或购/留发展卡';
  } else guideEl.innerHTML = '等待开局行动';
  renderBankSummary(me);

  const myDash = $('my-dashboard');
  myDash.classList.toggle('my-turn', myTurn);
  const myGemBoxes = ALL_COLORS.map((c) => {
    if (c === 'gold') return `<div class="my-gem-box asset-gold" data-asset-color="gold"><div class="asset-head">${gemSvg('gold', 16)}<span>黄金</span></div><div class="asset-nums single"><div class="asset-stat stat-tok"><span class="stat-val">${me.tokens.gold}</span><span class="stat-lbl">百搭筹码</span></div></div><div class="asset-total">可顶任意色</div></div>`;
    const disc = me.bonuses[c] || 0;
    const tok = me.tokens[c] || 0;
    return `<div class="my-gem-box asset-${c}" data-asset-color="${c}"><div class="asset-head">${gemSvg(c, 16)}<span>${GEM_META[c].name}</span></div><div class="asset-nums"><div class="asset-stat stat-disc"><span class="stat-val">${disc}</span><span class="stat-lbl">${cardChipSvg(c, 10)} 折扣</span></div><div class="asset-stat stat-tok"><span class="stat-val">${tok}</span><span class="stat-lbl"><i class="round-mini c-${c}"></i> 筹码</span></div></div><div class="asset-total ${disc + tok === 0 ? 'empty' : ''}">可付 <b>${disc + tok}</b></div></div>`;
  }).join('');
  const resSlots = [0, 1, 2].map((i) => me.reserved[i] ? renderCardHtml(me.reserved[i], me, { affordableHighlight: myTurn && game.phase === 'action', dataAttr: `data-reserved-card="${esc(me.reserved[i].id)}"` }) : '<div class="res-empty">留牌位</div>').join('');
  myDash.innerHTML = `<div class="my-info-col"><div class="my-head"><span class="my-name">${esc(me.name)}（我）</span><span class="score-badge">${crownSvg(12)} ${me.score}/15 分</span><span class="my-meta">牌 <b>${me.cardPoints}</b>分(${me.cardsCount}) · 贵 <b>${me.noblePoints}</b>分(${me.nobles.length}) · 筹码 <b class="${me.tokenCount >= 9 ? 'warn-num' : ''}">${me.tokenCount}/10</b></span></div><div class="my-resources-row">${myGemBoxes}</div></div><div class="my-reserved-col"><span class="my-reserved-title">保留卡（${me.reserved.length}/3）</span><div class="my-reserved-list">${resSlots}</div></div>`;

  renderLogDrawer(game.log, '#');

  if (myTurn && game.phase === 'return_tokens') openReturnModal(); else closeModal('return-modal');
  if (myTurn && game.phase === 'choose_noble') openNobleModal(); else closeModal('noble-modal');
}

function openCardModal(card, mode, ownerName = '') {
  const me = getMe();
  const pay = calcPayment(me, card);
  const myTurn = isMyTurn() && state.game.phase === 'action';
  const isInspect = mode === 'inspect';
  const rows = GEM_COLORS.filter((c) => (card.cost[c] || 0) > 0).map((c) => {
    const cost = card.cost[c];
    const disc = me.bonuses[c] || 0;
    const shortHere = Math.max(0, Math.max(0, cost - disc) - pay.pay[c]);
    return `<div class="pay-row"><span class="lhs">${gemSvg(c, 16)} ${GEM_META[c].name} 原价 ${cost}</span><span class="rhs ${shortHere === 0 ? 'ok' : 'gold'}">${disc > 0 ? `减${Math.min(disc, cost)} · ` : ''}付 ${pay.pay[c]}${shortHere > 0 ? `（缺${shortHere}用金）` : ''}</span></div>`;
  });
  if (!isInspect && pay.goldNeeded > 0) rows.push(`<div class="pay-row"><span class="lhs">${gemSvg('gold', 16)} 需动用黄金</span><span class="rhs ${pay.affordable ? 'gold' : 'bad'}">${pay.goldNeeded} / 有 ${me.tokens.gold}</span></div>`);
  const canReserve = mode === 'open' && myTurn && me.reserved.length < 3;
  const actionsHtml = isInspect ? `<button type="button" class="btn btn-outline" data-close="card-modal">知道了</button>` : `${mode === 'open' ? `<button type="button" class="btn btn-emerald" id="modal-btn-reserve" ${canReserve ? '' : 'disabled'}>${me.reserved.length >= 3 ? '保留已满(3/3)' : (state.game.bank.gold > 0 ? '保留 +1 黄金' : '保留(无金)')}</button>` : ''}<button type="button" class="btn btn-gold" id="modal-btn-buy" ${myTurn && pay.affordable ? '' : 'disabled'}>${pay.affordable ? '立即购买' : `筹码不足（差${pay.shortfall}金）`}</button>`;
  $('card-modal-body').innerHTML = `<h3>${esc(isInspect ? `${ownerName} 公开保留的卡` : `${card.level} 级 · ${GEM_META[card.bonus].name}发展卡${card.points > 0 ? `（${card.points} 分）` : ''}`)}</h3><div class="card-preview-wrap">${renderCardHtml(card, me, { affordableHighlight: false })}<div class="card-preview-info"><div class="pay-table">${rows.join('') || '<div class="pay-row"><span>免费</span></div>'}</div><div class="modal-actions">${actionsHtml}</div></div></div>`;
  openModal('card-modal');
  const buyBtn = $('modal-btn-buy');
  if (buyBtn) buyBtn.addEventListener('click', () => sendAction({ type: mode === 'reserved' ? 'buy_reserved' : 'buy_open', cardId: card.id }, () => { state.selectedTokens = []; closeModal('card-modal'); }));
  const resBtn = $('modal-btn-reserve');
  if (resBtn) resBtn.addEventListener('click', () => sendAction({ type: 'reserve_open', cardId: card.id }, () => { state.selectedTokens = []; closeModal('card-modal'); }));
}

function openReturnModal() {
  const me = getMe();
  const need = state.game.pendingReturnCount;
  const curSum = ALL_COLORS.reduce((s, c) => s + state.returnSelection[c], 0);
  if (curSum > need || ALL_COLORS.some((c) => state.returnSelection[c] > me.tokens[c])) state.returnSelection = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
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
    return `<div class="return-item">${gemSvg(c, 26)}<strong>${GEM_META[c].name}</strong><span class="have">持有 ${have}</span><div class="return-stepper"><button type="button" class="step-btn" data-ret-dec="${c}" ${val <= 0 ? 'disabled' : ''}>−</button><strong>${val}</strong><button type="button" class="step-btn" data-ret-inc="${c}" ${(val >= have || chosen >= need) ? 'disabled' : ''}>+</button></div></div>`;
  }).join('');
  $('btn-return-confirm').disabled = chosen !== need;
}

function openNobleModal() {
  const me = getMe();
  $('noble-choose-list').innerHTML = state.game.nobles.filter((n) => state.game.pendingNobleIds.includes(n.id)).map((n) => renderNobleHtml(n, me, true)).join('');
  openModal('noble-modal');
}

function getFinishedMatchKey() {
  if (!state.room || !state.game) return '';
  return `${state.room.code}_${state.game.startedAt || ''}`;
}

function renderResultReviewPanel() {
  const reviewEl = $('result-review');
  if (!reviewEl || !state.game || !state.room) return;
  const gt = state.room.gameType || 'gem-merchant';
  const game = state.game;

  if (gt === 'abraca' && Array.isArray(game.roundHistory) && game.roundHistory.length > 0) {
    const list = game.roundHistory;
    const idx = state.resultReviewIdx >= 0 && state.resultReviewIdx < list.length ? state.resultReviewIdx : list.length - 1;
    const tabs = list.length > 1
      ? `<div class="ab-replay-tabs">${list.map((s, i) => `<button type="button" class="chip-btn small ${i === idx ? 'active' : ''}" data-res-review-idx="${i}">${i === list.length - 1 ? `第 ${s.round} 局（终局）` : `第 ${s.round} 局`}</button>`).join('')}</div>`
      : '';
    reviewEl.innerHTML = `
      <div class="res-review-box">
        <div class="res-review-head"><span>各小局手牌与秘密石复盘</span><small>已亮明你的盲石与全员剩余法术石</small></div>
        ${tabs}
        ${renderAbracaRoundSummaryHtml(list[idx], game.spells, { targetScore: game.targetScore, showCountdown: false })}
      </div>
    `;
    return;
  }

  if (gt === 'modern-art' && Array.isArray(game.seasonHistory) && game.seasonHistory.length > 0) {
    const list = game.seasonHistory;
    const idx = state.resultReviewIdx >= 0 && state.resultReviewIdx < list.length ? state.resultReviewIdx : list.length - 1;
    const tabs = list.length > 1
      ? `<div class="ab-replay-tabs">${list.map((s, i) => `<button type="button" class="chip-btn small ${i === idx ? 'active' : ''}" data-res-review-idx="${i}">${i === list.length - 1 ? `第 ${s.season} 季（终局）` : `第 ${s.season} 季`}</button>`).join('')}</div>`
      : '';
    reviewEl.innerHTML = `
      <div class="res-review-box">
        <div class="res-review-head"><span>历季身价与卖画复盘</span><small>可切换查看每一季的画家榜单与收益</small></div>
        ${tabs}
        ${renderModernArtSeasonSummaryHtml(list[idx], state.youId, { showCountdown: false })}
      </div>
    `;
    return;
  }

  if (gt === 'love-letter' && game.lastRoundSummary) {
    const sum = game.lastRoundSummary;
    const defs = game.cardDefs || {};
    const chips = (sum.reveals || []).map((r) => {
      const cardTxt = r.handValue && defs[r.handValue] ? `${r.handValue} ${defs[r.handValue].name}` : (r.alive ? '无牌' : '已出局');
      return `<span class="res-mini-chip ${r.id === state.youId ? 'me' : ''} ${r.alive ? '' : 'out'}"><b>${esc(r.name)}${r.id === state.youId ? '(我)' : ''}</b> · ${esc(cardTxt)}</span>`;
    }).join('');
    const burned = sum.burnedCard && defs[sum.burnedCard.value]
      ? ` · 本局暗扣牌「${sum.burnedCard.value} ${defs[sum.burnedCard.value].name}」`
      : '';
    reviewEl.innerHTML = `
      <div class="res-review-box compact">
        <div class="res-review-head"><span>第 ${sum.round} 局（终局）手牌复盘</span><small>${esc(sum.reason)}${esc(burned)}</small></div>
        <div class="res-mini-chips">${chips}</div>
      </div>
    `;
    return;
  }

  if (gt === 'for-sale' && game.lastReveal && Array.isArray(game.lastReveal.results)) {
    const chips = game.lastReveal.results.map((r) => `
      <span class="res-mini-chip ${r.playerId === state.youId ? 'me' : ''}">
        <b>${esc(r.playerName)}${r.playerId === state.youId ? '(我)' : ''}</b> · #${r.property.value} → <em>$${r.check.value}k</em>
      </span>
    `).join('');
    reviewEl.innerHTML = `
      <div class="res-review-box compact">
        <div class="res-review-head"><span>最后一轮卖房配对复盘</span><small>第 ${game.lastReveal.round} 轮亮牌结果</small></div>
        <div class="res-mini-chips">${chips}</div>
      </div>
    `;
    return;
  }

  if (gt === 'skull' && game.lastRoundOutcome) {
    reviewEl.innerHTML = `
      <div class="res-review-box compact">
        <div class="res-review-head"><span>决胜轮复盘</span></div>
        <div class="res-review-note">${esc(game.lastRoundOutcome.text)}</div>
      </div>
    `;
    return;
  }

  if (gt === 'cubosaurs' && Array.isArray(game.roundHistory) && game.roundHistory.length > 0) {
    const list = game.roundHistory;
    const idx = state.resultReviewIdx >= 0 && state.resultReviewIdx < list.length ? state.resultReviewIdx : list.length - 1;
    const tabs = list.length > 1
      ? `<div class="ab-replay-tabs">${list.map((s, i) => `<button type="button" class="chip-btn small ${i === idx ? 'active' : ''}" data-res-review-idx="${i}">${i === list.length - 1 ? `第 ${s.round} 轮（终局）` : `第 ${s.round} 轮`}</button>`).join('')}</div>`
      : '';
    reviewEl.innerHTML = `
      <div class="res-review-box">
        <div class="res-review-head"><span>各轮恐龙园得分复盘</span><small>可切换查看每一轮的物种计分与蛋多数判定</small></div>
        ${tabs}
        ${renderCubosaursRoundSummaryHtml(list[idx], { showCountdown: false })}
      </div>
    `;
    return;
  }

  reviewEl.innerHTML = '<div class="res-review-hint">可点「查看终局牌面」查看最终棋盘与公开信息，或点「本局战报」按玩家回看全场记录。</div>';
}

// ==================== 统一终局结算 ====================
function openResultModal({ forceOpen = false } = {}) {
  const game = state.game;
  const gt = state.room ? state.room.gameType : 'gem-merchant';
  const iWon = game.winners.some((w) => w.id === state.youId);
  $('result-title').textContent = iWon ? '恭喜你获胜！' : `${game.winners.map((w) => w.name).join('、')} 获胜！`;

  $('result-rankings').innerHTML = game.rankings.map((r) => {
    let sub = '';
    let scoreText = '';
    if (gt === 'for-sale') { sub = `现金 $${r.cash}k · 支票 $${r.checksTotal}k`; scoreText = `$${r.total}k`; }
    else if (gt === 'love-letter') { sub = `累计弃牌点数 ${r.discardSum}`; scoreText = `${r.tokens} 蜡封`; }
    else if (gt === 'skull') { sub = `${r.alive ? '存活' : '已淘汰'} · 余盘 ${r.discsLeft}`; scoreText = `${r.score} 胜`; }
    else if (gt === 'azul') { sub = `终局奖励 +${r.bonusPoints}（行${r.completedRows}/列${r.completedCols}/色${r.completedColors}）`; scoreText = `${r.score} 分`; }
    else if (gt === 'take6') { sub = `共吃牌 ${r.takenCount} 张（牛头越少越棒）`; scoreText = `${r.bulls} 头牛`; }
    else if (gt === 'modern-art') { sub = '4 季画作变现后现金总额'; scoreText = `$${r.cash}k`; }
    else if (gt === 'abraca') { sub = `终局剩余生命 ${r.hp}/6`; scoreText = `${r.score} 分`; }
    else if (gt === 'survive') { sub = `获救 ${r.rescuedCount} 人 · 遇难 ${r.deadCount} 人${r.rescuedValues && r.rescuedValues.length ? `（分值：${r.rescuedValues.join('+')}）` : ''}`; scoreText = `${r.score} 分`; }
    else if (gt === 'cubosaurs') { sub = `各轮 ${(r.roundScores || []).map((x) => (x >= 0 ? `+${x}` : `${x}`)).join(' / ')} · 余DNA ${r.dna} (+${r.dnaBonus}分)`; scoreText = `${r.score} 分`; }
    else { sub = `发展卡 ${r.cardPoints} 分(${r.cardsCount}张) · 贵族 ${r.noblePoints} 分(${r.noblesCount}位)`; scoreText = `${r.score} 分`; }
    return `<div class="rank-row ${r.rank === 1 ? 'winner' : ''}"><div class="rank-num">#${r.rank}</div><div><div class="rank-name">${esc(r.name)} ${r.id === state.youId ? '<span class="badge">我</span>' : ''} ${r.isAI ? '<span class="badge ai">AI</span>' : ''}</div><div class="rank-sub">${sub}</div></div><div class="rank-score">${scoreText}</div></div>`;
  }).join('');

  renderResultReviewPanel();

  const isHost = state.room && state.room.hostId === state.youId;
  const reviewBtns = '<button type="button" class="btn btn-outline" data-peek-result>查看终局牌面</button><button type="button" class="btn btn-outline" data-open-log>本局战报</button><button type="button" class="btn btn-outline" data-open-history>对局记录</button>';
  $('result-actions').innerHTML = isHost
    ? `${reviewBtns}<button type="button" class="btn btn-outline" id="btn-back-lobby">返回房间换游戏</button><button type="button" class="btn btn-gold" id="btn-rematch">再来一局</button>`
    : `${reviewBtns}<span class="muted">等待房主发起再来一局…</span>`;

  const rematchBtn = $('btn-rematch');
  if (rematchBtn) rematchBtn.addEventListener('click', () => state.socket.emit('game:rematch', {}, (res) => { if (!res.ok) showToast(res.error, 'error'); }));
  const backBtn = $('btn-back-lobby');
  if (backBtn) backBtn.addEventListener('click', () => state.socket.emit('game:backToLobby', {}, (res) => { if (!res.ok) showToast(res.error, 'error'); }));

  const matchKey = getFinishedMatchKey();
  const peekBar = $('finished-peek-bar');
  if (forceOpen || state.resultDismissedKey !== matchKey) {
    state.resultDismissedKey = '';
    if (peekBar) peekBar.classList.add('hidden');
    openModal('result-modal');
  } else {
    if (peekBar) peekBar.classList.remove('hidden');
  }
}

function triggerSelfHitFlash() {
  const el = $('ab-my-dashboard');
  if (!el) return;
  el.classList.remove('hit-flash');
  void el.offsetWidth;
  el.classList.add('hit-flash');
  setTimeout(() => el.classList.remove('hit-flash'), 480);
}

function handleSoundEffects() {
  const game = state.game;
  if (!game) return;
  const gt = state.room ? state.room.gameType : '';
  const latest = game.lastAction;

  if (latest && latest.id !== state.lastLogId) {
    state.lastLogId = latest.id;

    // 1) 《出包魔法师》精准区分：自己出包自爆 vs 被对手打中掉血 vs 打中对手掉血 vs 回血 vs 猫头鹰
    if (gt === 'abraca' && (latest.outcome === 'hit' || latest.outcome === 'miss')) {
      const changes = Array.isArray(latest.hpChanges) ? latest.hpChanges : [];
      const meLost = changes.some((c) => c.id === state.youId && c.delta < 0);
      const oppLost = changes.some((c) => c.id !== state.youId && c.delta < 0);
      const anyHeal = changes.some((c) => c.delta > 0);
      const isMyMiss = latest.outcome === 'miss' && latest.actorId === state.youId;

      if (isMyMiss) {
        sound.selfBoom();
        triggerSelfHitFlash();
        showBanner(latest.text);
      } else if (meLost) {
        sound.hitSelf();
        triggerSelfHitFlash();
        showBanner(latest.text);
      } else if (oppLost) {
        sound.hitOpponent();
        if (latest.outcome === 'miss') showBanner(latest.text);
      } else if (latest.spellValue === 4) {
        sound.owl();
      } else if (anyHeal || latest.spellValue === 3 || latest.spellValue === 8) {
        sound.heal();
      } else {
        sound.buy();
      }
    } else if (gt === 'survive') {
      // 2) 《逃离绝命岛》区分己方探险者遇难 vs 对手探险者遇难
      const me = getMe();
      const myDead = me ? (me.deadCount || 0) : 0;
      const oppDead = (game.players || []).filter((p) => p.id !== state.youId).reduce((s, p) => s + (p.deadCount || 0), 0);
      if (myDead > state.prevSurviveDeadMine) {
        sound.hitSelf();
        showBanner(latest.text);
      } else if (oppDead > state.prevSurviveDeadOpp) {
        sound.hitOpponent();
        showBanner(latest.text);
      } else if (['noble', 'win_prop', 'round_win', 'win_round', 'score'].includes(latest.type)) {
        sound.noble();
        showBanner(latest.text);
      } else if (['boom', 'elim', 'final', 'warn'].includes(latest.type)) {
        sound.error();
        showBanner(latest.text);
      } else if (['buy', 'draft', 'reveal'].includes(latest.type)) sound.buy();
      else if (['reserve', 'place'].includes(latest.type)) sound.reserve();
      else sound.chip();
      state.prevSurviveDeadMine = myDead;
      state.prevSurviveDeadOpp = oppDead;
    } else if (['noble', 'win_prop', 'sell_reveal', 'round_win', 'win_round', 'score'].includes(latest.type)) {
      sound.noble();
      if (['noble', 'win_prop', 'round_win', 'win_round'].includes(latest.type)) showBanner(latest.text);
    } else if (['boom', 'elim', 'final', 'warn'].includes(latest.type)) {
      sound.error();
      showBanner(latest.text);
    } else if (['buy', 'draft', 'flip_ok', 'reveal'].includes(latest.type)) sound.buy();
    else if (['reserve', 'sell_pick', 'place'].includes(latest.type)) sound.reserve();
    else sound.chip();
  }
  const turnKey = `${game.round || 0}-${game.phase}-${game.currentPlayerId}`;
  if (isMyTurn() && state.lastTurnKey !== turnKey) sound.yourTurn();
  state.lastTurnKey = turnKey;
}

function sendAction(action, onOk) {
  if (!state.socket || !state.connected) return showToast('连接断开，重连中…', 'error');
  state.socket.emit('game:action', action, (res) => {
    if (!res || !res.ok) { sound.error(); return showToast((res && res.error) || '操作失败', 'error'); }
    if (typeof onOk === 'function') onOk();
  });
}

function renderActiveGame() {
  const gt = state.room.gameType || 'gem-merchant';
  if (gt === 'for-sale') renderForSaleScreen({ room: state.room, game: state.game, youId: state.youId, customBid: state.fsCustomBid, onCustomBidChange: (v) => { state.fsCustomBid = v; } });
  else if (gt === 'love-letter') renderLoveLetterScreen({ room: state.room, game: state.game, youId: state.youId, selectedCardId: state.llSelectedCardId, selectedTargetId: state.llSelectedTargetId, selectedGuess: state.llSelectedGuess });
  else if (gt === 'skull') renderSkullScreen({ room: state.room, game: state.game, youId: state.youId, customBid: state.skCustomBid, onCustomBidChange: (v) => { state.skCustomBid = v; } });
  else if (gt === 'azul') renderAzulScreen({ room: state.room, game: state.game, youId: state.youId, pick: state.azPick });
  else if (gt === 'take6') renderTake6Screen({ room: state.room, game: state.game, youId: state.youId });
  else if (gt === 'modern-art') renderModernArtScreen({ room: state.room, game: state.game, youId: state.youId, bidAmount: state.maBid, onBidChange: (v) => { state.maBid = v; } });
  else if (gt === 'abraca') renderAbracaScreen({ room: state.room, game: state.game, youId: state.youId, logFilter: state.abLogFilter });
  else if (gt === 'survive') renderSurviveScreen({
    room: state.room,
    game: state.game,
    youId: state.youId,
    selection: state.svSelection,
    setupValue: state.svSetupValue,
    onSetupValueChange: (v) => { state.svSetupValue = v; },
  });
  else if (gt === 'cubosaurs') renderCubosaursScreen({
    room: state.room,
    game: state.game,
    youId: state.youId,
    selectedPassCardId: state.cbPassCardId,
  });
  else renderGemGame();
}

function handleRoomUpdate(payload) {
  state.room = payload.room;
  state.youId = payload.youId;
  state.game = payload.game;

  if (state.room.status === 'waiting') {
    state.lastLogId = 0; state.lastTurnKey = '';
    state.prevSurviveDeadMine = 0; state.prevSurviveDeadOpp = 0;
    state.selectedTokens = []; state.fsCustomBid = 1;
    state.llSelectedCardId = null; state.llSelectedTargetId = null; state.llSelectedGuess = null;
    state.skCustomBid = 1; state.azPick = null; state.svSelection = null; state.svSetupValue = 6;
    state.abLogFilter = 'all'; state.abLastSecretsLen = 0; state.abLastRoundNum = 0;
    ['result-modal', 'return-modal', 'noble-modal', 'card-modal'].forEach(closeModal);
    showScreen('waiting');
    renderWaiting();
    return;
  }

  // 若轮次切换或已不是我回合，清理暂存选态
  if (!isMyTurn()) {
    state.llSelectedCardId = null; state.llSelectedTargetId = null; state.llSelectedGuess = null;
    state.azPick = null; state.svSelection = null;
  } else if (state.room.gameType === 'survive' && state.game) {
    // 逃离绝命岛：自动校验选态有效性，并在仅 1 只海怪可动时自动选中以减少点击
    const lt = state.game.legalTargets || { explorerTargets: {}, boatTargets: {}, creatureTargets: {} };
    if (state.game.phase === 'move') {
      if (state.svSelection) {
        if (state.svSelection.kind === 'explorer' && !lt.explorerTargets[state.svSelection.id]) state.svSelection = null;
        else if (state.svSelection.kind === 'boat' && !lt.boatTargets[state.svSelection.id]) state.svSelection = null;
        else if (state.svSelection.kind === 'creature') state.svSelection = null;
      }
    } else if (state.game.phase === 'creature' || state.game.phase === 'hand_monster') {
      const crIds = Object.keys(lt.creatureTargets || {});
      if (crIds.length === 1) {
        state.svSelection = { kind: 'creature', id: crIds[0] };
      } else if (!state.svSelection || state.svSelection.kind !== 'creature' || !lt.creatureTargets[state.svSelection.id]) {
        state.svSelection = null;
      }
    } else {
      state.svSelection = null;
    }
  }

  const gt = state.room.gameType || 'gem-merchant';
  if (state.game && Array.isArray(state.game.players)) {
    setLogDrawerContext(state.game.players, state.youId);
  }
  // 出包魔法师：猫头鹰刚偷看到新秘密石时立刻弹清晰私密提示！
  if (gt === 'abraca' && state.game) {
    if (state.game.round !== state.abLastRoundNum) {
      state.abLastRoundNum = state.game.round;
      state.abLastSecretsLen = 0;
    }
    const seen = state.game.mySecretsSeen || [];
    if (seen.length > state.abLastSecretsLen) {
      const latestVal = seen[seen.length - 1];
      const spName = state.game.spells && state.game.spells[latestVal] ? state.game.spells[latestVal].name : `${latestVal}号`;
      showToast(`猫头鹰偷看秘密石：「${latestVal} ${spName}」（已记录于底部面板）`, 'success');
      state.abLastSecretsLen = seen.length;
    }
  }
  showScreen(gt);
  renderActiveGame();
  handleSoundEffects();
  if (state.game.phase === 'finished') {
    const entry = recordMatchIfFinished({ room: state.room, game: state.game, youId: state.youId, gameNames: GAME_NAMES });
    if (entry && state.syncCode && state.cloudSyncEnabled) {
      apiPushSingleMatch(state.syncCode, $('player-name').value.trim(), entry).then(() => {
        if (!$('history-modal').classList.contains('hidden')) renderHistoryModal();
      });
    }
    openResultModal();
  } else {
    state.resultDismissedKey = '';
    state.resultReviewIdx = -1;
    const peekBar = $('finished-peek-bar');
    if (peekBar) peekBar.classList.add('hidden');
    closeModal('result-modal');
  }
}

function renderLobbySyncBar() {
  const el = $('lobby-sync-bar');
  if (!el) return;
  el.innerHTML = renderLobbySyncBarHtml({
    cloudEnabled: state.cloudSyncEnabled,
    syncCode: state.syncCode,
    syncing: state.syncBusy,
  });
}

function renderHistoryModal() {
  $('history-body').innerHTML = renderHistoryModalHtml(state.histFilter, GAME_NAMES, {
    cloudEnabled: state.cloudSyncEnabled,
    syncCode: state.syncCode,
    syncing: state.syncBusy,
    syncNote: state.syncNote,
  });
}

function renderSyncViews() {
  renderLobbySyncBar();
  if (!$('history-modal').classList.contains('hidden')) renderHistoryModal();
}

function notifyRoomSyncCode() {
  if (state.socket && state.connected && state.room) {
    state.socket.emit('player:setSyncCode', { syncCode: state.syncCode || null });
  }
}

function applySyncedNickname(nick) {
  if (!nick) return;
  const input = $('player-name');
  if (input && !input.value.trim()) {
    input.value = nick;
    try { localStorage.setItem(NAME_KEY, nick); } catch {}
  }
}

async function handleCreateSyncCode() {
  if (state.syncBusy) return;
  state.syncBusy = true;
  renderSyncViews();
  try {
    const res = await apiCreateSyncCode({ nickname: $('player-name').value.trim() });
    if (!res || !res.ok) {
      showToast((res && res.error) || '生成登录码失败', 'error');
      return;
    }
    state.syncCode = res.code;
    state.syncNote = res.mergedCount > 0 ? `已合并上传本机 ${res.mergedCount} 局战绩` : '已就绪';
    notifyRoomSyncCode();
    showToast(`专属登录码已生成：${res.code}（已开启云端同步）`, 'success');
  } finally {
    state.syncBusy = false;
    renderSyncViews();
  }
}

async function handleLoginSyncCode(rawCode, { silentIfEmpty = false } = {}) {
  const code = String(rawCode || '').trim();
  if (!code) {
    if (!silentIfEmpty) showToast('请输入登录码（如 FC-8K3M-92QP）', 'error');
    return;
  }
  if (state.syncBusy) return;
  state.syncBusy = true;
  renderSyncViews();
  try {
    const res = await apiLoginSyncCode({ code, nickname: $('player-name').value.trim() });
    if (!res || !res.ok) {
      showToast((res && res.error) || '登录码无效，请核对后重试', 'error');
      return;
    }
    state.syncCode = res.code;
    applySyncedNickname(res.nickname);
    state.syncNote = `共同步 ${(res.matches || []).length} 局${res.mergedCount > 0 ? `（含本机合并 ${res.mergedCount} 局）` : ''}`;
    notifyRoomSyncCode();
    showToast(`云端同步成功：${res.code}（共 ${(res.matches || []).length} 局战绩）`, 'success');
  } finally {
    state.syncBusy = false;
    renderSyncViews();
  }
}

async function handleRefreshCloudHistory({ silent = false } = {}) {
  if (!state.syncCode || !state.cloudSyncEnabled || state.syncBusy) return;
  state.syncBusy = true;
  renderSyncViews();
  try {
    const res = await apiRefreshCloudHistory(state.syncCode, $('player-name').value.trim());
    if (res && res.ok) {
      applySyncedNickname(res.nickname);
      state.syncNote = `已与云端同步（共 ${(res.matches || []).length} 局）`;
      if (!silent) showToast(`已同步云端最新战绩（共 ${(res.matches || []).length} 局）`, 'success');
    } else if (!silent) {
      showToast((res && res.error) || '云端同步失败', 'error');
    }
  } finally {
    state.syncBusy = false;
    renderSyncViews();
  }
}

async function initCloudSync() {
  renderLobbySyncBar();
  state.cloudSyncEnabled = await fetchSyncStatus();
  renderSyncViews();

  const params = new URLSearchParams(window.location.search);
  const urlSync = (params.get('sync') || '').trim();
  if (urlSync) {
    params.delete('sync');
    const qs = params.toString();
    history.replaceState(null, '', qs ? `?${qs}` : '/');
    if (state.cloudSyncEnabled) {
      await handleLoginSyncCode(urlSync);
    } else {
      showToast('云端同步尚未启用，请稍后再试', 'error');
    }
    return;
  }

  if (state.cloudSyncEnabled && state.syncCode) {
    await handleRefreshCloudHistory({ silent: true });
  }
}

function openModernArtReplayModal(idx = -1) {
  const game = state.game;
  if (!game || !game.seasonHistory || game.seasonHistory.length === 0) return;
  const targetIdx = idx >= 0 && idx < game.seasonHistory.length ? idx : game.seasonHistory.length - 1;
  const tabsHtml = game.seasonHistory.length > 1
    ? `<div class="ab-replay-tabs">${game.seasonHistory.map((s, i) => `<button type="button" class="chip-btn small ${i === targetIdx ? 'active' : ''}" data-ma-replay-idx="${i}">第 ${s.season} 季</button>`).join('')}</div>`
    : '';
  const bodyHtml = renderModernArtSeasonSummaryHtml(game.seasonHistory[targetIdx], state.youId, { showCountdown: false });
  $('card-modal-body').innerHTML = `
    ${tabsHtml}
    ${bodyHtml}
    <div class="modal-actions center" style="margin-top:10px;"><button type="button" class="btn btn-gold" data-close="card-modal">返回拍卖</button></div>
  `;
  openModal('card-modal');
}

function openAbracaReplayModal(idx = -1) {
  const game = state.game;
  if (!game || !game.roundHistory || game.roundHistory.length === 0) return;
  const targetIdx = idx >= 0 && idx < game.roundHistory.length ? idx : game.roundHistory.length - 1;
  const tabsHtml = game.roundHistory.length > 1
    ? `<div class="ab-replay-tabs">${game.roundHistory.map((s, i) => `<button type="button" class="chip-btn small ${i === targetIdx ? 'active' : ''}" data-ab-replay-idx="${i}">第 ${s.round} 局</button>`).join('')}</div>`
    : '';
  const bodyHtml = renderAbracaRoundSummaryHtml(game.roundHistory[targetIdx], game.spells, {
    targetScore: game.targetScore,
    showCountdown: false,
  });
  $('card-modal-body').innerHTML = `
    ${tabsHtml}
    ${bodyHtml}
    <div class="modal-actions center" style="margin-top:10px;"><button type="button" class="btn btn-gold" data-close="card-modal">返回对局</button></div>
  `;
  openModal('card-modal');
}

function openCubosaursReplayModal(idx = -1) {
  const game = state.game;
  if (!game || !game.roundHistory || game.roundHistory.length === 0) return;
  const targetIdx = idx >= 0 && idx < game.roundHistory.length ? idx : game.roundHistory.length - 1;
  const tabsHtml = game.roundHistory.length > 1
    ? `<div class="ab-replay-tabs">${game.roundHistory.map((s, i) => `<button type="button" class="chip-btn small ${i === targetIdx ? 'active' : ''}" data-cb-replay-idx="${i}">第 ${s.round} 轮</button>`).join('')}</div>`
    : '';
  const bodyHtml = renderCubosaursRoundSummaryHtml(game.roundHistory[targetIdx], { showCountdown: false });
  $('card-modal-body').innerHTML = `
    ${tabsHtml}
    ${bodyHtml}
    <div class="modal-actions center" style="margin-top:10px;"><button type="button" class="btn btn-gold" data-close="card-modal">返回对局</button></div>
  `;
  openModal('card-modal');
}

function openCubosaursDnaModal(tileId) {
  if (!state.game || state.room.gameType !== 'cubosaurs') return;
  const tile = (state.game.dnaMarket || []).find((t) => t.id === tileId);
  if (!tile) return;
  state.cbDnaDraft = { tileId, myCardId: null, targetPlayerId: null, targetCardId: null };
  $('card-modal-body').innerHTML = renderDnaTileModalHtml(tile, state.game, state.youId, state.cbDnaDraft);
  openModal('card-modal');
}

// 统一刷新全站小局/揭晓倒计时按钮
setInterval(() => {
  const btns = document.querySelectorAll('[data-countdown-btn]');
  if (!btns.length) return;
  const now = Date.now();
  btns.forEach((btn) => {
    const at = Number(btn.dataset.countdownAt);
    const label = btn.dataset.countdownLabel || '立即继续';
    if (!at) return;
    const secs = Math.max(0, Math.ceil((at - now) / 1000));
    btn.textContent = secs > 0 ? `${label}（${secs}）` : `${label}…`;
  });
}, 250);

function initSocket() {
  const socket = io({ transports: ['websocket', 'polling'] });
  state.socket = socket;
  const setConn = (ok, text) => { $('conn-dot').className = `conn-dot ${ok ? 'online' : 'offline'}`; $('conn-text').textContent = text; state.connected = ok; };
  socket.on('connect', () => {
    setConn(true, '已连接服务器');
    const cid = getOrCreateClientId();
    const saved = loadSession();
    const urlRoom = (new URLSearchParams(window.location.search).get('room') || '').toUpperCase();
    if (saved && saved.code && saved.token && (!urlRoom || urlRoom === saved.code) && !state.roomActionBusy) {
      setRoomActionBusy(true, 'rejoin');
      socket.emit('room:join', {
        code: saved.code,
        token: saved.token,
        clientId: cid,
        name: $('player-name').value,
        syncCode: state.syncCode,
      }, (res) => {
        setRoomActionBusy(false);
        if (res && res.ok) {
          state.token = res.token;
          saveSession(res.code, res.token, $('player-name').value.trim());
          if (res.reconnected) showToast(`已回到房间 ${res.code}`, 'success');
        } else {
          clearSession();
        }
      });
    }
  });
  socket.on('disconnect', () => {
    setConn(false, '连接中断，重连中…');
    if (state.roomActionBusy) setRoomActionBusy(false);
  });
  socket.on('room:update', handleRoomUpdate);
  socket.on('room:kicked', (p = {}) => {
    setRoomActionBusy(false);
    clearSession();
    state.room = null;
    state.game = null;
    state.resultDismissedKey = '';
    state.resultReviewIdx = -1;
    const peekBar = $('finished-peek-bar');
    if (peekBar) peekBar.classList.add('hidden');
    closeModal('result-modal');
    showScreen('lobby');
    showToast(p.reason || '已移出房间', 'error');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && socket && !socket.connected) {
      socket.connect();
    }
  });
}

function bindEvents() {
  getOrCreateClientId();
  $('lobby-brand-gems').innerHTML = ALL_COLORS.map((c) => gemSvg(c, 26)).join('');
  try {
    const n = localStorage.getItem(NAME_KEY) || readCookie('fc_name');
    if (n) $('player-name').value = n;
  } catch {}
  const urlRoom = new URLSearchParams(window.location.search).get('room');
  if (urlRoom) $('join-code').value = urlRoom.toUpperCase();

  $('create-game-group').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-game-type]');
    if (!btn) return;
    state.createGameType = btn.dataset.gameType;
    $('create-game-group').querySelectorAll('.game-pick-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });
  $('btn-create-room').addEventListener('click', () => {
    if (state.roomActionBusy) return;
    if (!state.connected) return showToast('正在连接服务器（休眠唤醒约需数秒），请稍候…', 'info');
    const name = $('player-name').value.trim();
    setRoomActionBusy(true, 'create');
    state.socket.emit('room:create', {
      name,
      gameType: state.createGameType,
      syncCode: state.syncCode,
      clientId: getOrCreateClientId(),
    }, (res) => {
      setRoomActionBusy(false);
      if (!res || !res.ok) return showToast((res && res.error) || '创建失败', 'error');
      state.token = res.token; saveSession(res.code, res.token, name); history.replaceState(null, '', `?room=${res.code}`);
      showToast(`已创建「${GAME_NAMES[res.gameType]}」房间 ${res.code}`, 'success');
    });
  });

  const doJoin = () => {
    if (state.roomActionBusy) return;
    if (!state.connected) return showToast('正在连接服务器（休眠唤醒约需数秒），请稍候…', 'info');
    const name = $('player-name').value.trim();
    const code = $('join-code').value.trim().toUpperCase();
    if (!code) return showToast('请输入 4 位房间码', 'error');
    const saved = loadSession();
    setRoomActionBusy(true, 'join');
    state.socket.emit('room:join', {
      code,
      name,
      token: saved && saved.code === code ? saved.token : undefined,
      clientId: getOrCreateClientId(),
      syncCode: state.syncCode,
    }, (res) => {
      setRoomActionBusy(false);
      if (!res || !res.ok) return showToast((res && res.error) || '加入失败', 'error');
      state.token = res.token; saveSession(res.code, res.token, name); history.replaceState(null, '', `?room=${res.code}`);
      showToast(res.reconnected ? `已回到原席位（房间 ${res.code}）` : `已进入房间 ${res.code}`, 'success');
    });
  };
  $('btn-join-room').addEventListener('click', doJoin);
  $('join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });

  $('btn-copy-code').addEventListener('click', async () => { if (!state.room) return; try { await navigator.clipboard.writeText(state.room.code); showToast(`已复制房间码：${state.room.code}`, 'success'); } catch { showToast(state.room.code); } });
  $('btn-copy-link').addEventListener('click', async () => { if (!state.room) return; const url = `${location.origin}/?room=${state.room.code}`; try { await navigator.clipboard.writeText(url); showToast('已复制邀请链接', 'success'); } catch { showToast(url); } });
  document.querySelectorAll('[data-wait-game]').forEach((b) => b.addEventListener('click', () => state.socket.emit('room:setGameType', { gameType: b.dataset.waitGame }, (r) => { if (!r.ok) showToast(r.error, 'error'); })));
  $('btn-add-ai').addEventListener('click', () => state.socket.emit('room:addAI', {}, (r) => { if (!r.ok) showToast(r.error, 'error'); }));
  $('btn-start-game').addEventListener('click', () => state.socket.emit('game:start', {}, (r) => { if (!r.ok) showToast(r.error, 'error'); }));
  const claimBtn = $('btn-claim-host');
  if (claimBtn) {
    claimBtn.addEventListener('click', () => state.socket.emit('room:claimHost', {}, (r) => {
      if (!r || !r.ok) return showToast((r && r.error) || '接管失败', 'error');
      showToast('你已成为新房主，现在可以开始游戏或管理座位！', 'success');
    }));
  }
  $('waiting-seats').addEventListener('click', (e) => { const b = e.target.closest('[data-kick]'); if (b) state.socket.emit('room:removeMember', { memberId: b.dataset.kick }, (r) => { if (!r.ok) showToast(r.error, 'error'); }); });

  const leaveRoom = () => state.socket.emit('room:leave', {}, () => {
    clearSession();
    state.room = null;
    state.game = null;
    state.resultDismissedKey = '';
    state.resultReviewIdx = -1;
    const peekBar = $('finished-peek-bar');
    if (peekBar) peekBar.classList.add('hidden');
    closeModal('result-modal');
    $('banner').classList.add('hidden');
    history.replaceState(null, '', '/');
    showScreen('lobby');
  });
  $('btn-leave-room').addEventListener('click', leaveRoom);

  document.body.addEventListener('click', (e) => {
    if (e.target.dataset && e.target.dataset.close) closeModal(e.target.dataset.close);
    if (e.target.closest('[data-peek-result]')) {
      state.resultDismissedKey = getFinishedMatchKey();
      closeModal('result-modal');
      const peekBar = $('finished-peek-bar');
      if (peekBar && state.game && state.game.phase === 'finished') peekBar.classList.remove('hidden');
      return;
    }
    if (e.target.closest('#btn-reopen-result')) {
      if (state.game && state.game.phase === 'finished') openResultModal({ forceOpen: true });
      return;
    }
    const revBtn = e.target.closest('[data-res-review-idx]');
    if (revBtn) {
      state.resultReviewIdx = Number(revBtn.dataset.resReviewIdx);
      renderResultReviewPanel();
      return;
    }
    if (e.target.closest('[data-open-log]')) $('log-drawer').classList.toggle('hidden');
    if (e.target.closest('[data-open-history]')) {
      renderHistoryModal();
      openModal('history-modal');
      if (state.syncCode && state.cloudSyncEnabled) handleRefreshCloudHistory({ silent: true });
    }
    if (e.target.closest('[data-sync-create]')) {
      handleCreateSyncCode();
    }
    if (e.target.closest('#btn-sync-login')) {
      const inp = $('sync-code-input');
      handleLoginSyncCode(inp ? inp.value : '');
    }
    if (e.target.closest('[data-sync-refresh]')) {
      handleRefreshCloudHistory({ silent: false });
    }
    if (e.target.closest('[data-sync-copy-code]')) {
      if (!state.syncCode) return;
      navigator.clipboard.writeText(state.syncCode)
        .then(() => showToast(`已复制登录码：${state.syncCode}`, 'success'))
        .catch(() => showToast(state.syncCode));
    }
    if (e.target.closest('[data-sync-copy-link]')) {
      if (!state.syncCode) return;
      const url = `${location.origin}/?sync=${encodeURIComponent(state.syncCode)}`;
      navigator.clipboard.writeText(url)
        .then(() => showToast('已复制一键同步链接，发到手机点开即可同步！', 'success'))
        .catch(() => showToast(url));
    }
    if (e.target.closest('[data-sync-logout]')) {
      if (confirm(`确认退出当前登录码（${state.syncCode}）？\n云端数据会永久保留，之后随时可凭登录码重新登录。`)) {
        clearSyncCode();
        clearHistory();
        state.syncCode = null;
        state.syncNote = '';
        notifyRoomSyncCode();
        renderSyncViews();
        showToast('已退出登录码（云端战绩仍安全保留）', 'info');
      }
    }
    const histFilter = e.target.closest('[data-hist-filter]');
    if (histFilter) { state.histFilter = histFilter.dataset.histFilter; renderHistoryModal(); }
    if (e.target.closest('#btn-clear-history')) {
      if (confirm('确认清空本机保存的全部对局记录？')) { clearHistory(); renderHistoryModal(); showToast('已清空对局记录', 'info'); }
    }
    const drawerFilter = e.target.closest('[data-drawer-filter]');
    if (drawerFilter) setLogDrawerFilter(drawerFilter.dataset.drawerFilter);
    const ruleBtn = e.target.closest('[data-open-rules]');
    if (ruleBtn) { switchRuleTab(ruleBtn.dataset.openRules); openModal('rules-modal'); }
    const ruleTab = e.target.closest('[data-rule-tab]');
    if (ruleTab) switchRuleTab(ruleTab.dataset.ruleTab);
    const ruleModeBtn = e.target.closest('[data-rule-mode]');
    if (ruleModeBtn) switchRuleMode(ruleModeBtn.dataset.ruleMode);
    if (e.target.closest('[data-toggle-sound]')) { sound.enabled = !sound.enabled; document.querySelectorAll('.sound-toggle-btn').forEach((b) => { b.textContent = sound.enabled ? '音效开' : '音效关'; }); }
    if (e.target.closest('[data-leave-ingame]')) { if (confirm('确认退出当前房间？')) leaveRoom(); }
  });
  $('history-modal').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && e.target.id === 'sync-code-input') {
      handleLoginSyncCode(e.target.value);
    }
  });
  $('btn-lobby-rules').addEventListener('click', () => { switchRuleTab(state.createGameType); openModal('rules-modal'); });
  $('btn-close-log').addEventListener('click', () => $('log-drawer').classList.add('hidden'));

  // 宝石商人
  $('bank-tokens').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bank-gem]');
    if (!btn || btn.disabled) return;
    const c = btn.dataset.bankGem;
    if (!GEM_COLORS.includes(c)) return;
    const p = state.selectedTokens;
    sound.chip();
    if (p.length === 1 && p[0] === c) { if ((state.game.bank[c] || 0) >= 4) p.push(c); else { p.length = 0; showToast(`${GEM_META[c].name}剩不足 4 枚，不能拿 2 同色`, 'error'); } }
    else if (p.filter((x) => x === c).length === 2) state.selectedTokens = [];
    else if (p.includes(c)) state.selectedTokens = p.filter((x) => x !== c);
    else if (p.length === 2 && p[0] === p[1]) state.selectedTokens = [c];
    else if (p.length >= 3) showToast('一次最多拿 3 种不同色', 'error');
    else p.push(c);
    renderGemGame();
  });
  $('btn-clear-pick').addEventListener('click', () => { state.selectedTokens = []; renderGemGame(); });
  $('btn-confirm-pick').addEventListener('click', () => {
    const p = state.selectedTokens;
    if (!p.length) return;
    sendAction(p.length === 2 && p[0] === p[1] ? { type: 'take_same', color: p[0] } : { type: 'take_different', colors: p }, () => { state.selectedTokens = []; });
  });
  $('market-grid').addEventListener('click', (e) => {
    const cardEl = e.target.closest('[data-open-card]');
    if (cardEl) { const c = findCardById(cardEl.dataset.openCard); if (c) openCardModal(c, 'open'); return; }
    const deckEl = e.target.closest('[data-deck-level]');
    if (!deckEl) return;
    const lv = Number(deckEl.dataset.deckLevel);
    if (!isMyTurn() || state.game.phase !== 'action') return showToast('尚未轮到你的回合');
    if (state.game.deckCounts[lv] <= 0) return;
    if (getMe().reserved.length >= 3) return showToast('最多同时保留 3 张发展卡', 'error');
    $('card-modal-body').innerHTML = `<h3>盲抽保留 · ${lv} 级牌堆</h3><p class="modal-desc">暗抽 1 张卡保留到你的保留位，${state.game.bank.gold > 0 ? '并获 1 枚黄金' : '（黄金已空）'}。</p><div class="modal-actions"><button type="button" class="btn btn-outline" data-close="card-modal">取消</button><button type="button" class="btn btn-emerald" id="modal-btn-blind-reserve">确认盲抽</button></div>`;
    openModal('card-modal');
    $('modal-btn-blind-reserve').addEventListener('click', () => sendAction({ type: 'reserve_deck', level: lv }, () => { state.selectedTokens = []; closeModal('card-modal'); }));
  });
  ['market-grid', 'my-dashboard'].forEach((id) => {
    $(id).addEventListener('mouseover', (e) => { const c = e.target.closest('[data-card-hover]'); if (c) updateHoverAssetLink(findCardById(c.dataset.cardHover)); });
    $(id).addEventListener('mouseleave', () => updateHoverAssetLink(null));
  });
  $('my-dashboard').addEventListener('click', (e) => { const c = e.target.closest('[data-reserved-card]'); if (c) { const card = getMe().reserved.find((x) => x.id === c.dataset.reservedCard); if (card) openCardModal(card, 'reserved'); } });
  $('opponents-row').addEventListener('click', (e) => {
    const myRes = e.target.closest('[data-reserved-card]');
    if (myRes) { const card = getMe().reserved.find((x) => x.id === myRes.dataset.reservedCard); if (card) openCardModal(card, 'reserved'); return; }
    const el = e.target.closest('[data-inspect-opp]'); if (!el) return;
    const opp = state.game.players.find((p) => p.id === el.dataset.inspectOpp);
    const card = opp && opp.reserved.find((r) => r.id === el.dataset.cardId && !r.hidden);
    if (card) openCardModal(card, 'inspect', opp.name);
  });
  $('return-grid').addEventListener('click', (e) => { const inc = e.target.dataset && e.target.dataset.retInc; const dec = e.target.dataset && e.target.dataset.retDec; if (inc) { state.returnSelection[inc]++; renderReturnModalBody(); } else if (dec) { state.returnSelection[dec]--; renderReturnModalBody(); } });
  $('btn-return-reset').addEventListener('click', () => { state.returnSelection = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 }; renderReturnModalBody(); });
  $('btn-return-confirm').addEventListener('click', () => sendAction({ type: 'return_tokens', tokens: { ...state.returnSelection } }, () => { state.returnSelection = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 }; closeModal('return-modal'); }));
  $('noble-choose-list').addEventListener('click', (e) => { const t = e.target.closest('[data-choose-noble]'); if (t) sendAction({ type: 'choose_noble', nobleId: t.dataset.chooseNoble }, () => closeModal('noble-modal')); });

  // 房地产大亨
  $('forsale-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'for-sale' || !state.game) return;
    const me = getMe(); if (!me) return;
    const minBid = state.game.highestBid + 1;
    if (e.target.closest('#fs-bid-dec')) { state.fsCustomBid = Math.max(minBid, state.fsCustomBid - 1); return renderActiveGame(); }
    if (e.target.closest('#fs-bid-inc')) { state.fsCustomBid = Math.min(me.cash, state.fsCustomBid + 1); return renderActiveGame(); }
    const q = e.target.closest('[data-fs-quick]'); if (q) { state.fsCustomBid = Math.min(me.cash, Math.max(minBid, Number(q.dataset.fsQuick))); return renderActiveGame(); }
    if (e.target.closest('#fs-btn-bid')) return sendAction({ type: 'bid', amount: state.fsCustomBid });
    if (e.target.closest('#fs-btn-pass')) return sendAction({ type: 'pass' });
    if (e.target.closest('#fs-btn-skip-reveal')) return sendAction({ type: 'continue_reveal' });
    const s = e.target.closest('[data-fs-sell]'); if (s && !s.disabled) sendAction({ type: 'sell', propertyId: s.dataset.fsSell });
  });

  // 情书
  $('loveletter-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'love-letter' || !state.game) return;
    const infoBtn = e.target.closest('[data-ll-info]');
    if (infoBtn) {
      const val = infoBtn.dataset.llInfo;
      const defs = state.game.cardDefs;
      const list = val === 'all' ? [1, 2, 3, 4, 5, 6, 7, 8] : [Number(val)];
      const rows = list.map((v) => `
        <div class="ll-modal-role-row">
          <span class="ll-cheat-num">${v}</span>
          <div><strong>${defs[v].name}</strong> <small class="muted">（全副 ${defs[v].count} 张 · 当前未见 ${state.game.remainingCounts[v] ?? 0} 张）</small><div class="ll-modal-role-desc">${defs[v].short}</div></div>
        </div>
      `).join('');
      $('card-modal-body').innerHTML = `<h3>${val === 'all' ? '情书 · 8 种角色效果全览' : `角色说明 · ${val} ${defs[Number(val)].name}`}</h3><div class="ll-modal-roles">${rows}</div><div class="modal-actions"><button type="button" class="btn btn-gold" data-close="card-modal">知道了</button></div>`;
      openModal('card-modal');
      return;
    }
    const cardBtn = e.target.closest('[data-ll-card]');
    if (cardBtn && !cardBtn.disabled) {
      state.llSelectedCardId = cardBtn.dataset.llCard;
      state.llSelectedTargetId = null;
      state.llSelectedGuess = null;
      sound.chip();
      return renderActiveGame();
    }
    const targetBtn = e.target.closest('[data-ll-target]');
    if (targetBtn) { state.llSelectedTargetId = targetBtn.dataset.llTarget; sound.chip(); return renderActiveGame(); }
    const guessBtn = e.target.closest('[data-ll-guess]');
    if (guessBtn) { state.llSelectedGuess = Number(guessBtn.dataset.llGuess); sound.chip(); return renderActiveGame(); }
    if (e.target.closest('#ll-btn-cancel-card')) { state.llSelectedCardId = null; state.llSelectedTargetId = null; state.llSelectedGuess = null; return renderActiveGame(); }
    if (e.target.closest('#ll-btn-next-round')) return sendAction({ type: 'next_round' });
    if (e.target.closest('#ll-btn-confirm-play')) {
      sendAction({
        type: 'play',
        cardId: state.llSelectedCardId,
        targetId: state.llSelectedTargetId,
        guessValue: state.llSelectedGuess,
      }, () => { state.llSelectedCardId = null; state.llSelectedTargetId = null; state.llSelectedGuess = null; });
    }
  });

  // 骷髅牌
  $('skull-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'skull' || !state.game) return;
    const placeBtn = e.target.closest('[data-sk-place]');
    if (placeBtn && !placeBtn.disabled) return sendAction({ type: 'place', discType: placeBtn.dataset.skPlace });
    const discBtn = e.target.closest('[data-sk-discard]');
    if (discBtn && !discBtn.disabled) return sendAction({ type: 'discard', discType: discBtn.dataset.skDiscard });
    const flipEl = e.target.closest('[data-sk-flip]');
    if (flipEl) return sendAction({ type: 'flip', targetId: flipEl.dataset.skFlip });
    const minBid = state.game.phase === 'bid' ? state.game.highestBid + 1 : 1;
    if (e.target.closest('#sk-bid-dec')) { state.skCustomBid = Math.max(minBid, state.skCustomBid - 1); return renderActiveGame(); }
    if (e.target.closest('#sk-bid-inc')) { state.skCustomBid = Math.min(state.game.totalPlaced, state.skCustomBid + 1); return renderActiveGame(); }
    if (e.target.closest('#sk-btn-bid')) return sendAction({ type: 'bid', amount: state.skCustomBid });
    if (e.target.closest('#sk-btn-pass')) return sendAction({ type: 'pass' });
    if (e.target.closest('#sk-btn-next-round')) return sendAction({ type: 'next_round' });
  });

  // 花砖物语
  $('azul-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'azul' || !state.game) return;
    const pickBtn = e.target.closest('[data-az-pick]');
    if (pickBtn && !pickBtn.disabled) {
      const source = pickBtn.dataset.azPick;
      const factoryIndex = Number(pickBtn.dataset.azFidx);
      const color = pickBtn.dataset.azColor;
      const count = source === 'center'
        ? state.game.center.filter((t) => t === color).length
        : state.game.factories[factoryIndex].filter((t) => t === color).length;
      state.azPick = { source, factoryIndex, color, count };
      sound.chip();
      return renderActiveGame();
    }
    if (e.target.closest('#az-btn-cancel-pick')) { state.azPick = null; return renderActiveGame(); }
    const rowBtn = e.target.closest('[data-az-row]');
    if (rowBtn && !rowBtn.disabled && state.azPick) {
      const p = state.azPick;
      sendAction({
        type: 'draft',
        source: p.source,
        factoryIndex: p.factoryIndex,
        color: p.color,
        targetRow: Number(rowBtn.dataset.azRow),
      }, () => { state.azPick = null; });
    }
  });

  // 谁是牛头王
  $('take6-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'take6' || !state.game) return;
    const pickBtn = e.target.closest('[data-t6-pick]');
    if (pickBtn && !pickBtn.disabled) {
      sound.chip();
      return sendAction({ type: 'pick', value: Number(pickBtn.dataset.t6Pick) });
    }
    const rowBtn = e.target.closest('[data-t6-row]');
    if (rowBtn && !rowBtn.disabled) {
      sound.error();
      return sendAction({ type: 'choose_row', rowIndex: Number(rowBtn.dataset.t6Row) });
    }
  });

  // 现代艺术
  $('modernart-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'modern-art' || !state.game) return;
    const me = getMe(); if (!me) return;
    const playBtn = e.target.closest('[data-ma-play]');
    if (playBtn && !playBtn.disabled) { sound.chip(); return sendAction({ type: 'play_card', cardId: playBtn.dataset.maPlay }); }
    const pairBtn = e.target.closest('[data-ma-pair]');
    if (pairBtn) return sendAction({ type: 'pair_double', cardId: pairBtn.dataset.maPair });
    if (e.target.closest('#ma-btn-skip-double')) return sendAction({ type: 'skip_double' });
    const step = e.target.closest('[data-ma-step]');
    if (step) {
      const minVal = state.game.phase === 'set_fixed' || state.game.phase === 'bid_sealed' ? 0 : ((state.game.lot && state.game.lot.highestBid) || 0) + 1;
      state.maBid = Math.min(me.cash, Math.max(minVal, state.maBid + Number(step.dataset.maStep)));
      return renderActiveGame();
    }
    if (e.target.closest('#ma-btn-next-season')) return sendAction({ type: 'next_season' });
    if (e.target.closest('#ma-btn-replay-season')) return openModernArtReplayModal(-1);
    if (e.target.closest('#ma-btn-set-fixed')) return sendAction({ type: 'set_fixed', price: state.maBid });
    if (e.target.closest('#ma-btn-buy-fixed')) return sendAction({ type: 'buy_fixed' });
    if (e.target.closest('#ma-btn-sealed')) return sendAction({ type: 'sealed_bid', amount: state.maBid });
    if (e.target.closest('#ma-btn-bid')) return sendAction({ type: 'bid', amount: state.maBid });
    if (e.target.closest('#ma-btn-pass')) return sendAction({ type: 'pass' });
  });

  // 出包魔法师
  $('abraca-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'abraca' || !state.game) return;
    const filterBtn = e.target.closest('[data-ab-filter]');
    if (filterBtn) {
      state.abLogFilter = filterBtn.dataset.abFilter;
      return renderActiveGame();
    }
    if (e.target.closest('#ab-btn-replay-round')) {
      return openAbracaReplayModal(-1);
    }
    const castBtn = e.target.closest('[data-ab-cast]');
    if (castBtn && !castBtn.disabled) {
      sound.chip();
      return sendAction({ type: 'cast', spellValue: Number(castBtn.dataset.abCast) });
    }
    if (e.target.closest('#ab-btn-end-turn')) return sendAction({ type: 'end_turn' });
    if (e.target.closest('#ab-btn-next-round')) return sendAction({ type: 'next_round' });
  });
  $('card-modal').addEventListener('click', (e) => {
    const rBtn = e.target.closest('[data-ab-replay-idx]');
    if (rBtn) openAbracaReplayModal(Number(rBtn.dataset.abReplayIdx));
    const maBtn = e.target.closest('[data-ma-replay-idx]');
    if (maBtn) openModernArtReplayModal(Number(maBtn.dataset.maReplayIdx));
    const cbBtn = e.target.closest('[data-cb-replay-idx]');
    if (cbBtn) openCubosaursReplayModal(Number(cbBtn.dataset.cbReplayIdx));

    // 方块恐龙：DNA 进化交互目标挑选
    if (state.cbDnaDraft && state.game && state.room && state.room.gameType === 'cubosaurs') {
      const tile = (state.game.dnaMarket || []).find((t) => t.id === state.cbDnaDraft.tileId);
      if (tile) {
        const myPick = e.target.closest('[data-cb-dna-my]');
        if (myPick) {
          state.cbDnaDraft.myCardId = myPick.dataset.cbDnaMy;
          sound.chip();
          $('card-modal-body').innerHTML = renderDnaTileModalHtml(tile, state.game, state.youId, state.cbDnaDraft);
          return;
        }
        const oppPick = e.target.closest('[data-cb-dna-opp]');
        if (oppPick) {
          state.cbDnaDraft.targetPlayerId = oppPick.dataset.cbDnaOpp;
          state.cbDnaDraft.targetCardId = oppPick.dataset.cbDnaOppCard || null;
          sound.chip();
          $('card-modal-body').innerHTML = renderDnaTileModalHtml(tile, state.game, state.youId, state.cbDnaDraft);
          return;
        }
        if (e.target.closest('#cb-btn-confirm-dna')) {
          const payload = { type: 'buy_tile', ...state.cbDnaDraft };
          state.cbDnaDraft = null;
          state.cbPassCardId = null;
          closeModal('card-modal');
          sound.noble();
          return sendAction(payload);
        }
      }
    }
  });

  // 方块恐龙 (Cubosaurs)
  $('cubosaurs-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'cubosaurs' || !state.game) return;
    if (e.target.closest('#cb-btn-next-round')) return sendAction({ type: 'next_round' });
    if (e.target.closest('#cb-btn-replay-round')) return openCubosaursReplayModal(-1);

    const pickBtn = e.target.closest('[data-cb-pick-pass]');
    if (pickBtn) {
      const cid = pickBtn.dataset.cbPickPass;
      state.cbPassCardId = state.cbPassCardId === cid ? null : cid;
      sound.chip();
      return renderActiveGame();
    }
    if (e.target.closest('#cb-btn-keep')) {
      state.cbPassCardId = null;
      sound.buy();
      return sendAction({ type: 'keep' });
    }
    if (e.target.closest('#cb-btn-pass')) {
      if (!state.cbPassCardId) return showToast('请先从底部恐龙园点击 1 张可贴出的卡', 'info');
      const cid = state.cbPassCardId;
      state.cbPassCardId = null;
      sound.reserve();
      return sendAction({ type: 'pass', cardId: cid });
    }
    const buyBtn = e.target.closest('[data-cb-buy-tile]');
    if (buyBtn && !buyBtn.disabled) {
      const tileId = buyBtn.dataset.cbBuyTile;
      const needsTarget = ['t6_destroy_self', 't7_destroy_opp', 't8_steal', 't9_give', 't10_swap'].includes(tileId);
      if (needsTarget) {
        return openCubosaursDnaModal(tileId);
      }
      state.cbPassCardId = null;
      sound.noble();
      return sendAction({ type: 'buy_tile', tileId });
    }
  });

  // 逃离绝命岛
  $('survive-screen').addEventListener('click', (e) => {
    if (!state.room || state.room.gameType !== 'survive' || !state.game) return;
    const game = state.game;
    const lt = game.legalTargets || { explorerTargets: {}, boatTargets: {}, creatureTargets: {} };

    if (e.target.closest('#sv-btn-end-move')) { state.svSelection = null; return sendAction({ type: 'end_move' }); }
    if (e.target.closest('#sv-btn-clear-sel')) { state.svSelection = null; return renderActiveGame(); }
    if (e.target.closest('#sv-btn-cancel-hand')) { state.svSelection = null; return sendAction({ type: 'cancel_hand_monster' }); }
    if (e.target.closest('#sv-btn-skip-cr')) { state.svSelection = null; return sendAction({ type: 'skip_creature' }); }
    if (e.target.closest('#sv-btn-auto-one')) { sound.chip(); return sendAction({ type: 'auto_place_one' }); }
    if (e.target.closest('#sv-btn-auto-rest')) { sound.reserve(); return sendAction({ type: 'auto_setup_rest' }); }

    const pickValBtn = e.target.closest('[data-sv-pick-val]');
    if (pickValBtn && !pickValBtn.disabled) {
      state.svSetupValue = Number(pickValBtn.dataset.svPickVal);
      sound.chip();
      return renderActiveGame();
    }

    const handBtn = e.target.closest('[data-sv-hand]');
    if (handBtn && !handBtn.disabled) {
      state.svSelection = null;
      sound.reserve();
      return sendAction({ type: 'play_hand_tile', tileId: handBtn.dataset.svHand });
    }

    if (!isMyTurn()) return;

    // 0) 开局布放：点击空岛屿落人 / 点击近海落船
    const setupLandEl = e.target.closest('[data-sv-setup-land]');
    if (setupLandEl && game.phase === 'setup_explorers') {
      const hexId = setupLandEl.dataset.svSetupLand;
      const val = state.svSetupValue;
      sound.chip();
      return sendAction({ type: 'place_explorer', value: val, hexId }, () => {
        showToast(`已将 ${val} 分探险者暗放到岛屿（请牢记位置）`, 'info');
      });
    }
    const setupBoatEl = e.target.closest('[data-sv-setup-boat]');
    if (setupBoatEl && game.phase === 'setup_boats') {
      sound.reserve();
      return sendAction({ type: 'place_boat', hexId: setupBoatEl.dataset.svSetupBoat });
    }

    // 1) 优先命中高亮目的地（最顶层热区，避免被船/海怪遮挡）
    const destEl = e.target.closest('[data-sv-dest]');
    if (destEl && state.svSelection) {
      const toHexId = destEl.dataset.svDest;
      if (game.phase === 'move' && state.svSelection.kind === 'explorer') {
        const t = (lt.explorerTargets[state.svSelection.id] || []).find((x) => x.hexId === toHexId);
        if (t) {
          sound.chip();
          return sendAction({ type: 'move_explorer', explorerId: state.svSelection.id, toHexId, boatId: t.boatId });
        }
      } else if (game.phase === 'move' && state.svSelection.kind === 'boat') {
        sound.chip();
        return sendAction({ type: 'move_boat', boatId: state.svSelection.id, toHexId });
      } else if ((game.phase === 'creature' || game.phase === 'hand_monster') && state.svSelection.kind === 'creature') {
        sound.buy();
        return sendAction({ type: 'move_creature', creatureId: state.svSelection.id, toHexId }, () => { state.svSelection = null; });
      }
    }

    // 2) 沉岛阶段点击发金光的合法板块
    const sinkEl = e.target.closest('[data-sv-sink]');
    if (sinkEl && game.phase === 'sink') {
      sound.reserve();
      return sendAction({ type: 'sink_tile', hexId: sinkEl.dataset.svSink });
    }

    // 3) 选中己方探险者
    const expEl = e.target.closest('[data-sv-exp]');
    if (expEl && game.phase === 'move') {
      const id = expEl.dataset.svExp;
      if (lt.explorerTargets[id]) {
        state.svSelection = state.svSelection && state.svSelection.kind === 'explorer' && state.svSelection.id === id ? null : { kind: 'explorer', id };
        sound.chip();
        return renderActiveGame();
      }
    }

    // 4) 选中可控船只
    const boatEl = e.target.closest('[data-sv-boat]');
    if (boatEl && game.phase === 'move') {
      const id = boatEl.dataset.svBoat;
      if (lt.boatTargets[id]) {
        state.svSelection = state.svSelection && state.svSelection.kind === 'boat' && state.svSelection.id === id ? null : { kind: 'boat', id };
        sound.chip();
        return renderActiveGame();
      }
    }

    // 5) 选中可调度海怪
    const crEl = e.target.closest('[data-sv-creature]');
    if (crEl && (game.phase === 'creature' || game.phase === 'hand_monster')) {
      const id = crEl.dataset.svCreature;
      if (lt.creatureTargets[id]) {
        state.svSelection = { kind: 'creature', id };
        sound.chip();
        return renderActiveGame();
      }
    }
  });
}

bindEvents();
initSocket();
initCloudSync();
