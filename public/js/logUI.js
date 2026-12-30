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

// 自动把纯文字战报中的关键卡牌名、扣血/加分/金额高亮成清晰视觉芯片
export function formatRichLogText(rawText) {
  let html = esc(rawText);
  // 「...」与【...】高亮
  html = html.replace(/「([^」]+)」/g, '<span class="lt-quote">$1</span>');
  html = html.replace(/【([^】]+)】/g, '<span class="lt-bracket">$1</span>');
  // 扣血 / 阵亡 / 吞噬高亮（亮红）
  html = html.replace(/((?:自爆|自扣|各\s*)?-\d+\s*血|遇难|阵亡|吞噬了[^！。，]+)/g, '<span class="lt-dmg">$1</span>');
  // 回血 / 得分 / 获救 / 金额高亮（亮绿/亮金）
  html = html.replace(/(\+\d+\s*(?:血|分)|永久获救|登船|\+\$\d+k|\$\d+k)/g, '<span class="lt-gain">$1</span>');
  return html;
}

export function renderLogDrawer(logItems, roundPrefix = 'R', customRenderer = null) {
  const el = document.getElementById('log-list');
  if (!el) return;
  const list = (logItems || []).slice().reverse();
  if (!list.length) {
    el.innerHTML = '<div class="muted">暂无战报记录</div>';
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
