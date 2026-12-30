'use strict';

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const LOG_META = {
  boom:       { tag: '危险', cls: 'ev-danger' },
  elim:       { tag: '淘汰', cls: 'ev-danger' },
  warn:       { tag: '警戒', cls: 'ev-warn' },
  final:      { tag: '终局', cls: 'ev-final' },
  finish:     { tag: '结算', cls: 'ev-final' },
  win_prop:   { tag: '收获', cls: 'ev-good' },
  round_win:  { tag: '胜局', cls: 'ev-good' },
  win_round:  { tag: '胜局', cls: 'ev-good' },
  noble:      { tag: '秘宝', cls: 'ev-good' },
  score:      { tag: '计分', cls: 'ev-good' },
  sell_reveal:{ tag: '亮牌', cls: 'ev-good' },
  buy:        { tag: '行动', cls: 'ev-act' },
  draft:      { tag: '行动', cls: 'ev-act' },
  play:       { tag: '出牌', cls: 'ev-act' },
  bid:        { tag: '叫价', cls: 'ev-act' },
  flip_ok:    { tag: '安全', cls: 'ev-good' },
  flip_start: { tag: '挑战', cls: 'ev-warn' },
  reveal:     { tag: '揭示', cls: 'ev-info' },
  place:      { tag: '部署', cls: 'ev-muted' },
  reserve:    { tag: '暗藏', cls: 'ev-info' },
  sell_pick:  { tag: '盖牌', cls: 'ev-muted' },
  discard:    { tag: '弃盘', cls: 'ev-warn' },
  pass:       { tag: '跳过', cls: 'ev-muted' },
  round:      { tag: '回合', cls: 'ev-round' },
  system:     { tag: '系统', cls: 'ev-muted' },
};

function metaFor(type) {
  return LOG_META[type] || { tag: '记录', cls: 'ev-muted' };
}

function defaultRoundLabel(item, prefix = 'R') {
  if (item.turn != null) return item.turn > 0 ? `#${item.turn}` : '开局';
  if (item.round != null) return `${prefix}${item.round}`;
  return '—';
}

// 共用抽屉的按人筛选上下文（全 9 款游戏自动生效！）
const drawerCtx = {
  players: [],
  youId: null,
  filterId: 'all', // 'all' | playerId
  lastItems: [],
  lastPrefix: 'R',
  lastRenderer: null,
};

export function setLogDrawerContext(players, youId) {
  drawerCtx.players = Array.isArray(players) ? players : [];
  drawerCtx.youId = youId || null;
  if (drawerCtx.filterId !== 'all' && !drawerCtx.players.some((p) => p.id === drawerCtx.filterId)) {
    drawerCtx.filterId = 'all';
  }
}

export function setLogDrawerFilter(filterId) {
  drawerCtx.filterId = filterId || 'all';
  renderLogDrawer(drawerCtx.lastItems, drawerCtx.lastPrefix, drawerCtx.lastRenderer);
}

// 自动把纯文字战报中的关键卡牌名、扣血/加分/金额高亮成清晰视觉芯片
export function formatRichLogText(rawText) {
  let html = esc(rawText);
  html = html.replace(/「([^」]+)」/g, '<span class="lt-quote">$1</span>');
  html = html.replace(/【([^】]+)】/g, '<span class="lt-bracket">$1</span>');
  html = html.replace(/((?:自爆|自扣|各\s*)?-\d+\s*血|遇难|阵亡|吞噬了[^！。，]+)/g, '<span class="lt-dmg">$1</span>');
  html = html.replace(/(\+\d+\s*(?:血|分)|永久获救|登船|\+\$\d+k|\$\d+k)/g, '<span class="lt-gain">$1</span>');
  return html;
}

function matchesPlayerFilter(item, targetPlayer) {
  if (!targetPlayer) return true;
  if (item.actorId) return item.actorId === targetPlayer.id;
  if (item.playerId) return item.playerId === targetPlayer.id;
  return Boolean(item.text && targetPlayer.name && item.text.includes(targetPlayer.name));
}

function renderDrawerFilterBar() {
  const bar = document.getElementById('log-filter-bar');
  if (!bar) return;
  if (!drawerCtx.players.length) {
    bar.innerHTML = '';
    return;
  }
  const me = drawerCtx.players.find((p) => p.id === drawerCtx.youId);
  const others = drawerCtx.players.filter((p) => p.id !== drawerCtx.youId);
  const tabs = [
    { id: 'all', label: '全部' },
    ...(me ? [{ id: me.id, label: '仅看我' }] : []),
    ...others.map((p) => ({ id: p.id, label: p.name })),
  ];
  bar.innerHTML = tabs
    .map((t) => `<button type="button" class="ab-filter-btn ${drawerCtx.filterId === t.id ? 'active' : ''}" data-drawer-filter="${esc(t.id)}">${esc(t.label)}</button>`)
    .join('');
}

export function renderLogDrawer(logItems, roundPrefix = 'R', customRenderer = null) {
  drawerCtx.lastItems = logItems || [];
  drawerCtx.lastPrefix = roundPrefix;
  drawerCtx.lastRenderer = customRenderer;
  renderDrawerFilterBar();

  const el = document.getElementById('log-list');
  if (!el) return;
  const targetPlayer = drawerCtx.filterId === 'all'
    ? null
    : drawerCtx.players.find((p) => p.id === drawerCtx.filterId);

  const list = (logItems || [])
    .filter((item) => matchesPlayerFilter(item, targetPlayer))
    .slice()
    .reverse();

  if (!list.length) {
    el.innerHTML = `<div class="muted" style="padding:10px;text-align:center;">${targetPlayer ? `暂无与「${esc(targetPlayer.name)}」相关的记录` : '暂无战报记录'}</div>`;
    return;
  }
  if (typeof customRenderer === 'function') {
    el.innerHTML = list.map((item, idx) => customRenderer(item, idx)).join('');
    return;
  }
  el.innerHTML = list.map((item, idx) => {
    const m = metaFor(item.type);
    const label = defaultRoundLabel(item, roundPrefix);
    return `
      <div class="log-card ${m.cls} ${idx === 0 ? 'latest' : ''}">
        <div class="log-card-meta">
          <span class="log-tag ${m.cls}">${m.tag}</span>
          <span class="log-round">${esc(label)}</span>
          ${idx === 0 ? '<span class="log-new-dot">最新</span>' : ''}
        </div>
        <div class="log-card-text">${formatRichLogText(item.text)}</div>
      </div>
    `;
  }).join('');
}

export function renderRecentFeedHtml(logItems, limit = 5, roundPrefix = 'R') {
  const list = (logItems || []).slice(-limit).reverse();
  if (!list.length) return '<div class="muted">等待开局动态…</div>';
  return list.map((item, idx) => {
    const m = metaFor(item.type);
    const label = defaultRoundLabel(item, roundPrefix);
    return `
      <div class="feed-row ${m.cls} ${idx === 0 ? 'is-latest' : ''}">
        <span class="feed-tag ${m.cls}">${m.tag}</span>
        <span class="feed-text">${formatRichLogText(item.text)}</span>
        <span class="feed-rnd">${esc(label)}</span>
      </div>
    `;
  }).join('');
}
