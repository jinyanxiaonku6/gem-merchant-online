'use strict';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function bullSvg(size = 12, color = '#991b1b') {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 5C3 9 6 10 8 10L6 15L12 21L18 15L16 10C18 10 21 9 21 5C19 7 17 7.5 15 7L12 9L9 7C7 7.5 5 7 3 5Z" fill="${color}"/>
    <circle cx="9.5" cy="13.5" r="1.2" fill="#fff"/>
    <circle cx="14.5" cy="13.5" r="1.2" fill="#fff"/>
  </svg>`;
}

function bullTier(bulls) {
  if (bulls >= 7) return 't7';
  if (bulls >= 5) return 't5';
  if (bulls >= 3) return 't3';
  if (bulls >= 2) return 't2';
  return 't1';
}

function bullIcons(bulls, size = 10) {
  const color = bulls >= 5 ? '#fef08a' : bulls >= 3 ? '#78350f' : bulls >= 2 ? '#1e3a8a' : '#7f1d1d';
  return bullSvg(size, color).repeat(Math.min(bulls, 7));
}

function predictRisk(rows, value) {
  let bestIdx = -1;
  let bestLast = -1;
  for (let i = 0; i < rows.length; i++) {
    const last = rows[i].cards[rows[i].cards.length - 1].value;
    if (last < value && last > bestLast) {
      bestLast = last;
      bestIdx = i;
    }
  }
  if (bestIdx === -1) return { cls: 'min', text: '最小·选排吃' };
  const len = rows[bestIdx].cards.length;
  if (len >= 5) return { cls: 'bust', text: `危! 排${bestIdx + 1}爆6` };
  if (len === 4) return { cls: 'warn', text: `排${bestIdx + 1}·差1爆` };
  return { cls: 'safe', text: `排${bestIdx + 1}·安` };
}

function renderCardHtml(card, cls = '') {
  const t = bullTier(card.bulls);
  return `
    <div class="t6-card ${t} ${cls}">
      <span class="t6-c-num">${card.value}</span>
      <span class="t6-c-bulls" title="${card.bulls} 头牛">${bullIcons(card.bulls, card.bulls >= 5 ? 9 : 10)}</span>
      <span class="t6-c-cnt">-${card.bulls}</span>
    </div>
  `;
}

export function renderTake6Screen({ room, game, youId }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isChoosingRow = game.phase === 'choose_row' && game.choosingPlayerId === youId;
  const chooser = game.players.find((p) => p.id === game.choosingPlayerId);

  $('t6-room-code').textContent = room.code;
  $('t6-round-pill').textContent = `第 ${game.turn}/${game.totalTurns} 回合`;

  const turnEl = $('t6-turn-indicator');
  turnEl.classList.toggle('mine', (game.phase === 'pick' && !me.submitted) || isChoosingRow);
  if (game.phase === 'finished') turnEl.textContent = '对局已结束';
  else if (isChoosingRow) turnEl.textContent = `你的 ${game.choosingCard.value} 号太小！请点选 1 排吃掉`;
  else if (game.phase === 'choose_row') turnEl.textContent = `等待 ${chooser ? chooser.name : ''} 选择吃掉哪一排…`;
  else if (me.submitted) turnEl.textContent = `你已暗出 ${me.myPick.value} 号，等待其他人…`;
  else turnEl.textContent = '轮到你啦！点底部 1 张牌暗出';

  // 玩家状态横排
  $('t6-players-bar').innerHTML = game.players.map((p) => {
    const isSelf = p.id === youId;
    const stateTag = game.phase === 'pick'
      ? (p.submitted ? '<span class="t6-pstate done">已盖牌 ✓</span>' : '<span class="t6-pstate wait">思考中…</span>')
      : (p.id === game.choosingPlayerId ? '<span class="t6-pstate warn">选排中</span>' : '');
    return `
      <div class="t6-player-chip ${isSelf ? 'self' : ''} ${p.id === game.choosingPlayerId ? 'choosing' : ''}">
        <span class="t6-pname">${esc(p.name)}${isSelf ? '(我)' : ''}${p.isAI ? '<span class="badge ai">AI</span>' : ''}</span>
        <span class="t6-pbulls">${bullSvg(13, '#ef4444')}<b>${p.bulls}</b>牛</span>
        ${stateTag}
      </div>
    `;
  }).join('');

  // 找到牛头最少的一排用于新手推荐
  const minBulls = Math.min(...game.rows.map((r) => r.bulls));

  // 中央 4 排牌桌
  $('t6-rows-board').innerHTML = game.rows.map((row, idx) => {
    const isRec = isChoosingRow && row.bulls === minBulls;
    const slots = [];
    for (let s = 0; s < 5; s++) {
      if (row.cards[s]) slots.push(renderCardHtml(row.cards[s]));
      else slots.push(`<div class="t6-slot-empty">${s + 1}</div>`);
    }
    slots.push('<div class="t6-slot-bust"><span>6</span><small>爆吃!</small></div>');

    return `
      <button type="button" class="t6-row ${isChoosingRow ? 'selectable' : ''} ${isRec ? 'recommended' : ''} ${row.cards.length === 5 ? 'danger-row' : ''}" ${isChoosingRow ? `data-t6-row="${idx}"` : 'disabled'}>
        <div class="t6-row-meta">
          <span class="t6-ridx">第 ${idx + 1} 排</span>
          <span class="t6-rbulls">${bullSvg(12, '#fca5a5')} ${row.bulls}牛</span>
          ${isRec ? '<span class="t6-rec-tag">推荐</span>' : ''}
        </div>
        <div class="t6-row-cards">${slots.join('')}</div>
      </button>
    `;
  }).join('');

  // 上回合落位战报条
  const resBar = $('t6-res-bar');
  if (game.lastResolution && game.lastResolution.length > 0) {
    resBar.innerHTML = `<span class="t6-res-lbl">上轮结算：</span>` + game.lastResolution.map((r) => {
      if (r.bullsTaken > 0) {
        return `<span class="t6-res-chip bust">${esc(r.playerName)}(${r.card.value})→排${r.rowIdx + 1} <b>吃${r.bullsTaken}牛!</b></span>`;
      }
      return `<span class="t6-res-chip">${esc(r.playerName)}(${r.card.value})→排${r.rowIdx + 1}</span>`;
    }).join('');
  } else {
    resBar.innerHTML = '<span class="t6-res-lbl">速懂规则：<b>①</b> 全员同时暗出 1 张 → <b>②</b> 从小到大接在最接近的小数字末尾 → <b>③</b> 第 6 张吃整排牛头 · <b>牛头最少夺冠！</b></span>';
  }

  // 底部手牌（每张直接标注风险预演）
  const canPick = game.phase === 'pick' && !me.submitted;
  const handHtml = me.hand.map((c) => {
    const risk = predictRisk(game.rows, c.value);
    const t = bullTier(c.bulls);
    return `
      <button type="button" class="t6-hand-card ${t} ${canPick ? 'clickable' : ''}" data-t6-pick="${c.value}" ${canPick ? '' : 'disabled'} title="${c.value} 号 · ${c.bulls} 头牛 · ${risk.text}">
        <span class="t6-risk ${risk.cls}">${risk.text}</span>
        <span class="t6-c-num">${c.value}</span>
        <span class="t6-c-bulls">${bullIcons(c.bulls, c.bulls >= 5 ? 8 : 9)}</span>
        <span class="t6-c-cnt">-${c.bulls}牛</span>
      </button>
    `;
  }).join('');

  const myStatus = me.submitted
    ? `<span class="t6-picked-badge">已暗出：<b>${me.myPick.value} 号</b>（等待揭晓）</span>`
    : (isChoosingRow ? '<span class="t6-picked-badge warn">请先在上方选 1 排吃掉！</span>' : '<span class="t6-mini-tip">角标按当前局面预演，注意别人插队可能把你顶成第 6 张</span>');

  $('t6-my-hand').innerHTML = `
    <div class="t6-hand-head">
      <span class="my-name">${esc(me.name)} 的手牌（剩 ${me.hand.length} 张）</span>
      ${myStatus}
    </div>
    <div class="t6-hand-row">${handHtml || '<span class="muted">本局手牌已全部打出</span>'}</div>
  `;

  $('log-list').innerHTML = game.log.slice().reverse().map((item) => `
    <div class="log-item ${esc(item.type)}"><span class="log-turn">R${item.round}</span><span>${esc(item.text)}</span></div>
  `).join('');
}
