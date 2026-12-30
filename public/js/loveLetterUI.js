'use strict';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function llIconSvg(val, size = 34) {
  const icons = {
    1: `<circle cx="16" cy="16" r="13" fill="#334155" stroke="#cbd5e1" stroke-width="1.5"/><path d="M16 6L23 9V16C23 20.5 19.5 24 16 26C12.5 24 9 20.5 9 16V9L16 6Z" fill="#94a3b8" stroke="#f8fafc" stroke-width="1.2"/>`,
    2: `<circle cx="16" cy="16" r="13" fill="#1e3a8a" stroke="#93c5fd" stroke-width="1.5"/><ellipse cx="16" cy="16" rx="9" ry="5.5" fill="none" stroke="#dbeafe" stroke-width="1.6"/><circle cx="16" cy="16" r="2.6" fill="#fef08a"/>`,
    3: `<circle cx="16" cy="16" r="13" fill="#7c2d12" stroke="#fdba74" stroke-width="1.5"/><path d="M10 22L22 10M22 22L10 10" stroke="#fef3c7" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="2.5" fill="#fbbf24"/>`,
    4: `<circle cx="16" cy="16" r="13" fill="#065f46" stroke="#6ee7b7" stroke-width="1.5"/><path d="M16 7L24 13C24 20 20 24 16 25C12 24 8 20 8 13L16 7Z" fill="#34d399" stroke="#ecfdf5" stroke-width="1.2"/>`,
    5: `<circle cx="16" cy="16" r="13" fill="#581c87" stroke="#d8b4fe" stroke-width="1.5"/><path d="M8 21L10 12L16 16L22 12L24 21H8Z" fill="#f5d0fe" stroke="#fae8ff" stroke-width="1"/>`,
    6: `<circle cx="16" cy="16" r="13" fill="#9a3412" stroke="#fde047" stroke-width="1.5"/><path d="M7 21L8.5 11L13 15L16 8L19 15L23.5 11L25 21H7Z" fill="#fbbf24" stroke="#fef9c3" stroke-width="1"/>`,
    7: `<circle cx="16" cy="16" r="13" fill="#831843" stroke="#f9a8d4" stroke-width="1.5"/><path d="M9 21A8 8 0 0 1 23 21Z" fill="#fbcfe8" stroke="#fdf2f8" stroke-width="1.2"/><line x1="16" y1="21" x2="16" y2="12" stroke="#831843" stroke-width="1.2"/>`,
    8: `<circle cx="16" cy="16" r="13" fill="#9f1239" stroke="#fde68a" stroke-width="1.8"/><polygon points="16,6 22,14 16,25 10,14" fill="#fef08a" stroke="#fff" stroke-width="1.2"/>`,
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">${icons[val] || icons[1]}</svg>`;
}

export function renderLoveLetterScreen({ room, game, youId, selectedCardId, selectedTargetId, selectedGuess }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isMyTurn = game.phase === 'playing' && game.currentPlayerId === youId;
  const active = game.players.find((p) => p.id === game.currentPlayerId);
  const defs = game.cardDefs;

  $('ll-room-code').textContent = room.code;
  $('ll-round-pill').textContent = `第 ${game.round} 小局 · 牌堆剩 ${game.deckCount}`;
  $('ll-target-pill').textContent = `先赢 ${game.targetTokens} 蜡封夺冠`;

  const turnEl = $('ll-turn-indicator');
  turnEl.classList.toggle('mine', isMyTurn);
  if (game.phase === 'finished') turnEl.textContent = '对局已结束';
  else if (game.phase === 'round_end') turnEl.textContent = '本小局结算中…';
  else if (isMyTurn) turnEl.textContent = game.mustPlayCountess ? '你手握王室与伯爵夫人，必须打出「7 伯爵夫人」' : '轮到你了！点底部 1 张手牌打出';
  else turnEl.textContent = `轮到 ${active ? active.name : ''} 出牌`;

  // 顶部记牌器（1–8 还剩几张；点击任意角色可在弹窗查看完整效果）
  $('ll-tracker').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map((v) => {
    const left = game.remainingCounts[v] ?? 0;
    return `
      <button type="button" class="ll-track-chip ${left === 0 ? 'zero' : ''}" data-ll-info="${v}" title="点击查看：${defs[v].name} — ${defs[v].short}">
        <b>${v}</b>${defs[v].name}<i>${left}</i>
      </button>
    `;
  }).join('') + `<button type="button" class="ll-track-all-btn" data-ll-info="all">全角色效果表</button>`;

  // 对手区
  const myIdx = game.players.findIndex((p) => p.id === youId);
  const opps = [];
  for (let i = 1; i < game.players.length; i++) opps.push(game.players[(myIdx + i) % game.players.length]);

  $('ll-opponents-col').innerHTML = opps.map((p) => {
    const isAct = game.phase === 'playing' && p.id === game.currentPlayerId;
    const discs = p.discards.map((d) => `<span class="ll-mini-disc v-${d.value}" title="${defs[d.value].name}：${defs[d.value].short}">${d.value}${defs[d.value].name.slice(0, 1)}</span>`).join('');
    const hearts = '♥'.repeat(p.tokens) + '♡'.repeat(Math.max(0, game.targetTokens - p.tokens));
    return `
      <div class="ll-opp-card ${isAct ? 'active-turn' : ''} ${!p.alive ? 'out' : ''} ${p.protected ? 'shielded' : ''}">
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}</span>
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
            ${isAct ? '<span class="badge active-pill">出牌中</span>' : ''}
            ${p.protected ? '<span class="badge ll-shield">免疫</span>' : ''}
            ${!p.alive ? '<span class="badge off">已出局</span>' : ''}
          </div>
          <span class="ll-hearts" title="蜡封 ${p.tokens}/${game.targetTokens}">${hearts}</span>
        </div>
        <div class="ll-opp-discards">弃牌：${discs || '<span class="muted">暂无</span>'}</div>
      </div>
    `;
  }).join('');

  // 中央操作舞台
  const stage = $('ll-stage');
  if (game.phase === 'round_end' && game.lastRoundSummary) {
    const sum = game.lastRoundSummary;
    const wNames = sum.winners.map((w) => w.name).join('、');
    const reveals = sum.reveals.map((r) => `
      <div class="ll-reveal-row ${r.alive ? '' : 'out'}">
        <span><strong>${esc(r.name)}</strong> ${r.alive ? '' : '(出局)'}</span>
        <span>${r.handValue ? `${r.handValue} ${defs[r.handValue].name}` : '—'} · 弃牌和 ${r.discardSum}</span>
        <span class="ll-hearts">${'♥'.repeat(r.tokens)}</span>
      </div>
    `).join('');
    stage.innerHTML = `
      <div class="ll-round-end">
        <h3>第 ${sum.round} 局结束 · ${esc(wNames)} 赢 1 枚蜡封！</h3>
        <p class="modal-desc">${esc(sum.reason)}${sum.burnedCard ? ` · 本局暗扣牌为「${sum.burnedCard.value} ${defs[sum.burnedCard.value].name}」` : ''}</p>
        <div class="ll-reveal-list">${reveals}</div>
        <button type="button" class="btn btn-gold" id="ll-btn-next-round">立刻进入下一小局</button>
      </div>
    `;
  } else {
    const faceUpHtml = game.faceUpRemoved.length > 0
      ? `<div class="ll-removed-bar">2人局明置移除：${game.faceUpRemoved.map((c) => `<span class="ll-mini-disc v-${c.value}">${c.value} ${defs[c.value].name}</span>`).join('')}</div>`
      : '';

    let actionPanel = '';
    const selCard = isMyTurn && selectedCardId ? me.hand.find((c) => c.id === selectedCardId) : null;
    if (selCard) {
      const def = defs[selCard.value];
      const aliveTargets = game.players.filter((p) => {
        if (!p.alive) return false;
        if (!def.needTarget) return false;
        if (p.id === youId) return def.allowSelf;
        return !p.protected;
      });
      const needsTargetPick = def.needTarget && aliveTargets.length > 0;
      const needsGuessPick = def.guessCard && needsTargetPick;
      const readyToPlay = (!needsTargetPick || Boolean(selectedTargetId)) && (!needsGuessPick || Boolean(selectedGuess));

      const targetBtns = needsTargetPick
        ? `<div class="ll-pick-row"><span class="ll-pick-lbl">选择目标：</span>${aliveTargets.map((t) => `<button type="button" class="chip-btn small ${selectedTargetId === t.id ? 'active' : ''}" data-ll-target="${esc(t.id)}">${esc(t.name)}${t.id === youId ? '(自己)' : ''}</button>`).join('')}</div>`
        : (def.needTarget ? '<p class="ll-empty-target">所有对手都处于「侍女免疫」中，这张牌可无目标直接打出。</p>' : '');

      const guessBtns = needsGuessPick
        ? `<div class="ll-pick-row"><span class="ll-pick-lbl">猜对方手牌：</span>${[2, 3, 4, 5, 6, 7, 8].map((v) => `<button type="button" class="chip-btn small ${selectedGuess === v ? 'active' : ''}" data-ll-guess="${v}">${v} ${defs[v].name}<em>(${game.remainingCounts[v] ?? 0})</em></button>`).join('')}</div>`
        : '';

      const guessHintLine = needsGuessPick && selectedGuess
        ? `<div class="ll-guess-desc">已选猜测：<strong>${selectedGuess} ${defs[selectedGuess].name}</strong> — ${defs[selectedGuess].short}</div>`
        : '';

      actionPanel = `
        <div class="ll-play-panel">
          <div class="ll-play-head">
            <strong>准备打出：${selCard.value} ${def.name}</strong>
            <span>${def.short}</span>
          </div>
          ${targetBtns}
          ${guessBtns}
          ${guessHintLine}
          <div class="ll-play-actions">
            <button type="button" class="btn btn-outline small" id="ll-btn-cancel-card">取消重选</button>
            <button type="button" class="btn btn-gold" id="ll-btn-confirm-play" ${readyToPlay ? '' : 'disabled'}>确认打出「${selCard.value} ${def.name}」</button>
          </div>
        </div>
      `;
    } else {
      const latest = game.lastAction;
      actionPanel = `
        <div class="ll-center-status">
          <div class="ll-deck-pill">牌堆 <b>${game.deckCount}</b> 张 · 暗扣 <b>1</b> 张</div>
          <div class="ll-latest-event">${latest ? esc(latest.text) : '等待出牌…'}</div>
          ${isMyTurn ? '<div class="ll-hint-glow">请点击底部你的 1 张手牌来查看目标并打出</div>' : ''}
        </div>
      `;
    }

    const noticeHtml = game.privateNotice
      ? `<div class="ll-secret-banner"><strong>私密情报 · ${esc(game.privateNotice.title)}：</strong>${esc(game.privateNotice.text)}</div>`
      : '';

    // 常驻 1–8 角色效果速查表（无需 hover，手机/电脑一眼看全每张牌的作用）
    const cheatRows = [1, 2, 3, 4, 5, 6, 7, 8].map((v) => {
      const left = game.remainingCounts[v] ?? 0;
      return `
        <div class="ll-cheat-item ${left === 0 ? 'zero' : ''}">
          <span class="ll-cheat-num">${v}</span>
          <span class="ll-cheat-body">
            <b>${defs[v].name}</b>
            <small>${defs[v].short}</small>
          </span>
          <span class="ll-cheat-cnt">剩${left}/${defs[v].count}</span>
        </div>
      `;
    }).join('');
    const cheatHtml = `<div class="ll-cheat-grid">${cheatRows}</div>`;

    stage.innerHTML = `${faceUpHtml}${noticeHtml}${actionPanel}${cheatHtml}`;
  }

  // 底部我的控制台
  const myDiscs = me.discards.map((d) => `<span class="ll-mini-disc v-${d.value}">${d.value}${defs[d.value].name}</span>`).join('');
  const myHearts = '♥'.repeat(me.tokens) + '♡'.repeat(Math.max(0, game.targetTokens - me.tokens));

  const handCardsHtml = me.alive && me.hand.length > 0
    ? me.hand.map((c) => {
        const def = defs[c.value];
        const locked = Boolean(game.mustPlayCountess && c.value !== 7);
        const sel = selectedCardId === c.id;
        const canClick = isMyTurn && !locked;
        return `
          <button type="button" class="ll-card v-${c.value} ${sel ? 'selected' : ''} ${locked ? 'locked' : ''} ${canClick ? 'clickable' : ''}" data-ll-card="${esc(c.id)}" ${canClick ? '' : 'disabled'}>
            <div class="ll-card-top">
              <span class="ll-card-num">${c.value}</span>
              <span class="ll-card-name">${def.name}</span>
              ${locked ? '<span class="badge off">须先打伯爵夫人</span>' : ''}
            </div>
            <div class="ll-card-art">${llIconSvg(c.value, 42)}</div>
            <div class="ll-card-desc">${def.short}</div>
          </button>
        `;
      }).join('')
    : `<div class="ll-out-tip">${me.alive ? '等待发牌…' : '本小局你已出局，静待其他玩家分出胜负'}</div>`;

  $('ll-my-dashboard').innerHTML = `
    <div class="ll-my-meta">
      <div class="my-head">
        <span class="my-name">${esc(me.name)}（我）</span>
        <span class="ll-hearts big">${myHearts} (${me.tokens}/${game.targetTokens})</span>
        ${me.protected ? '<span class="badge ll-shield">侍女免疫中</span>' : ''}
      </div>
      <div class="ll-opp-discards">我的弃牌：${myDiscs || '<span class="muted">暂无</span>'}</div>
    </div>
    <div class="ll-my-hand">${handCardsHtml}</div>
  `;

  $('log-list').innerHTML = game.log.slice().reverse().map((item) => `
    <div class="log-item ${esc(item.type)}"><span class="log-turn">R${item.round}</span><span>${esc(item.text)}</span></div>
  `).join('');
}
