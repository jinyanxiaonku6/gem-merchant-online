'use strict';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function skullDiscSvg(type, size = 44) {
  if (type === 'flower') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#3b1d2e" stroke="#f472b6" stroke-width="2.4"/>
      <circle cx="24" cy="15" r="5.5" fill="#fb7185"/>
      <circle cx="32.5" cy="21" r="5.5" fill="#f43f5e"/>
      <circle cx="29" cy="31" r="5.5" fill="#fb7185"/>
      <circle cx="19" cy="31" r="5.5" fill="#f43f5e"/>
      <circle cx="15.5" cy="21" r="5.5" fill="#fb7185"/>
      <circle cx="24" cy="24" r="5" fill="#fde047" stroke="#92400e" stroke-width="1"/>
    </svg>`;
  }
  if (type === 'skull') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#18181b" stroke="#f87171" stroke-width="2.4"/>
      <path d="M14 23C14 15.5 18.5 11 24 11C29.5 11 34 15.5 34 23C34 27 31.8 29.8 30 31V35H18V31C16.2 29.8 14 27 14 23Z" fill="#f4f4f5" stroke="#52525b" stroke-width="1.4"/>
      <circle cx="19.5" cy="22" r="3" fill="#09090b"/>
      <circle cx="28.5" cy="22" r="3" fill="#09090b"/>
      <path d="M24 25L22.5 28H25.5Z" fill="#09090b"/>
      <line x1="21" y1="31" x2="21" y2="35" stroke="#52525b" stroke-width="1.4"/>
      <line x1="24" y1="31" x2="24" y2="35" stroke="#52525b" stroke-width="1.4"/>
      <line x1="27" y1="31" x2="27" y2="35" stroke="#52525b" stroke-width="1.4"/>
    </svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="21" fill="#2e1a47" stroke="#d4af5f" stroke-width="2.2"/>
    <circle cx="24" cy="24" r="14" fill="none" stroke="#d4af5f" stroke-width="1.2" stroke-dasharray="3 3"/>
    <polygon points="24,13 31,24 24,35 17,24" fill="#d4af5f" opacity="0.65"/>
  </svg>`;
}

export function renderSkullScreen({ room, game, youId, customBid, onCustomBidChange }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isMyTurn = game.currentPlayerId === youId;
  const active = game.players.find((p) => p.id === game.currentPlayerId);
  const challenger = game.players.find((p) => p.id === game.challengerId);

  $('sk-room-code').textContent = room.code;
  $('sk-round-pill').textContent = `第 ${game.round} 轮 · 桌上共 ${game.totalPlaced} 张盘`;

  const turnEl = $('sk-turn-indicator');
  turnEl.classList.toggle('mine', isMyTurn || (game.phase === 'setup' && me.alive && me.stackCount === 0));
  if (game.phase === 'finished') turnEl.textContent = '对局已结束';
  else if (game.phase === 'setup') turnEl.textContent = me.stackCount > 0 ? '你已首垫，等待其他人…' : '开局首垫：暗放 1 张玫瑰或骷髅';
  else if (game.phase === 'play') turnEl.textContent = isMyTurn ? '轮到你：继续暗放 1 张，或发起叫价' : `轮到 ${active ? active.name : ''}`;
  else if (game.phase === 'bid') turnEl.textContent = isMyTurn ? `当前最高 ${game.highestBid}，请加价或放弃` : `竞价中：等待 ${active ? active.name : ''}`;
  else if (game.phase === 'flip') {
    turnEl.textContent = isMyTurn
      ? (me.unrevealedCount > 0 ? `请先翻开【你自己】叠顶（${game.flippedCount}/${game.highestBid}）` : `请点任意对手叠顶翻牌（${game.flippedCount}/${game.highestBid}）`)
      : `${challenger ? challenger.name : ''} 正在翻牌（${game.flippedCount}/${game.highestBid}）`;
  } else if (game.phase === 'discard_own') {
    turnEl.textContent = isMyTurn ? '踩到自己骷髅！请自选丢弃 1 张圆盘' : `${active ? active.name : ''} 正在弃盘…`;
  } else if (game.phase === 'round_end') {
    turnEl.textContent = '本轮结束，即将开下一轮…';
  }

  // 所有玩家圆盘叠（包括自己和其他人，直观展示谁可以翻！）
  const myUnrevealed = me.unrevealedCount || 0;
  $('sk-table-grid').innerHTML = game.players.map((p) => {
    const isSelf = p.id === youId;
    const isAct = p.id === game.currentPlayerId && game.phase !== 'round_end' && game.phase !== 'finished';
    const canFlipThis =
      game.phase === 'flip' &&
      isMyTurn &&
      p.alive &&
      p.unrevealedCount > 0 &&
      (myUnrevealed > 0 ? isSelf : true);

    const stackHtml = p.stack.length > 0
      ? p.stack.map((d, i) => `<span class="sk-disc-chip ${d.revealed ? 'revealed' : ''}" style="--idx:${i}" title="${d.revealed ? '已翻开' : (isSelf ? '我暗放的' : '未翻开')}">${skullDiscSvg(d.type, 46)}</span>`).join('')
      : '<span class="sk-empty-stack">未放盘</span>';

    const crowns = '♛'.repeat(p.score) + '·'.repeat(Math.max(0, 2 - p.score));
    return `
      <div class="sk-seat-card ${isAct ? 'active-turn' : ''} ${!p.alive ? 'out' : ''} ${p.passed && game.phase === 'bid' ? 'passed' : ''} ${canFlipThis ? 'flip-target' : ''}" ${canFlipThis ? `data-sk-flip="${esc(p.id)}"` : ''}>
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}${isSelf ? '（我）' : ''}</span>
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
            ${isAct ? `<span class="badge active-pill">${game.phase === 'flip' ? '翻牌中' : game.phase === 'bid' ? '竞价中' : '行动中'}</span>` : ''}
            ${p.passed && game.phase === 'bid' ? '<span class="badge off">放弃</span>' : ''}
            ${!p.alive ? '<span class="badge off">出局</span>' : ''}
          </div>
          <span class="sk-score" title="赢得 ${p.score}/2 次挑战">${crowns}</span>
        </div>
        <div class="sk-stack-row">${stackHtml}</div>
        <div class="sk-seat-foot">
          <span>余盘 <b>${p.discsTotal}</b> · 叠 <b>${p.stackCount}</b></span>
          ${canFlipThis ? '<span class="sk-flip-hint">点击翻开顶盘 ↑</span>' : (p.id === game.challengerId && game.highestBid > 0 ? `<span class="badge">挑战 ${game.highestBid}</span>` : '')}
        </div>
      </div>
    `;
  }).join('');

  // 中央控制条
  const ctrl = $('sk-action-panel');
  if (game.phase === 'round_end' && game.lastRoundOutcome) {
    ctrl.innerHTML = `
      <div class="sk-outcome ${game.lastRoundOutcome.success ? 'ok' : 'boom'}">
        <strong>${esc(game.lastRoundOutcome.text)}</strong>
        <button type="button" class="btn btn-gold small" id="sk-btn-next-round">立刻下一轮</button>
      </div>
    `;
  } else if (game.phase === 'setup') {
    if (!me.alive || me.stackCount > 0) {
      ctrl.innerHTML = '<div class="sk-wait">你已完成首垫，等待其他玩家暗放…</div>';
    } else {
      ctrl.innerHTML = `
        <div class="sk-pick-wrap">
          <span class="sk-ctrl-lbl">请暗放首张圆盘</span>
          <div class="sk-disc-btns">
            <button type="button" class="btn sk-btn-flower" data-sk-place="flower" ${me.handFlowers > 0 ? '' : 'disabled'}>${skullDiscSvg('flower', 28)} 放玫瑰 (${me.handFlowers})</button>
            <button type="button" class="btn sk-btn-skull" data-sk-place="skull" ${me.handSkulls > 0 ? '' : 'disabled'}>${skullDiscSvg('skull', 28)} 放骷髅 (${me.handSkulls})</button>
          </div>
        </div>
      `;
    }
  } else if (game.phase === 'discard_own' && isMyTurn) {
    ctrl.innerHTML = `
      <div class="sk-pick-wrap">
        <span class="sk-ctrl-lbl danger-txt">踩到自己骷髅！请选择永久丢弃 1 张圆盘：</span>
        <div class="sk-disc-btns">
          <button type="button" class="btn sk-btn-flower" data-sk-discard="flower" ${me.poolFlowers > 0 ? '' : 'disabled'}>${skullDiscSvg('flower', 26)} 弃玫瑰 (余${me.poolFlowers})</button>
          <button type="button" class="btn sk-btn-skull" data-sk-discard="skull" ${me.poolSkulls > 0 ? '' : 'disabled'}>${skullDiscSvg('skull', 26)} 弃骷髅 (余${me.poolSkulls})</button>
        </div>
      </div>
    `;
  } else if ((game.phase === 'play' || game.phase === 'bid') && isMyTurn) {
    const maxBid = game.totalPlaced;
    const minBid = game.phase === 'bid' ? game.highestBid + 1 : 1;
    const bidVal = Math.min(maxBid, Math.max(minBid, customBid || minBid));
    if (bidVal !== customBid && typeof onCustomBidChange === 'function') onCustomBidChange(bidVal);
    const canPlaceMore = game.phase === 'play' && me.handCount > 0;
    const canBid = minBid <= maxBid;

    ctrl.innerHTML = `
      <div class="sk-dual-ctrl">
        ${canPlaceMore ? `
          <div class="sk-disc-btns">
            <button type="button" class="btn sk-btn-flower small" data-sk-place="flower" ${me.handFlowers > 0 ? '' : 'disabled'}>${skullDiscSvg('flower', 22)} 再盖玫瑰(${me.handFlowers})</button>
            <button type="button" class="btn sk-btn-skull small" data-sk-place="skull" ${me.handSkulls > 0 ? '' : 'disabled'}>${skullDiscSvg('skull', 22)} 再盖骷髅(${me.handSkulls})</button>
          </div>
        ` : ''}
        <div class="sk-bid-row">
          <button type="button" class="btn btn-outline small" id="sk-bid-dec" ${bidVal <= minBid ? 'disabled' : ''}>−</button>
          <span class="sk-bid-num">${bidVal} 朵</span>
          <button type="button" class="btn btn-outline small" id="sk-bid-inc" ${bidVal >= maxBid ? 'disabled' : ''}>+</button>
          <button type="button" class="btn btn-gold" id="sk-btn-bid" ${canBid ? '' : 'disabled'}>${game.phase === 'bid' ? `加价到 ${bidVal}` : `发起挑战 ${bidVal} 朵`}</button>
          ${game.phase === 'bid' ? '<button type="button" class="btn btn-outline" id="sk-btn-pass">放弃竞价</button>' : ''}
        </div>
      </div>
    `;
  } else if (game.phase === 'flip' && isMyTurn) {
    ctrl.innerHTML = `<div class="sk-wait bright">已翻开 <b>${game.flippedCount}/${game.highestBid}</b> 朵玫瑰 · ${myUnrevealed > 0 ? '请点击【你自己】高亮卡片翻顶盘！' : '可点击任意高亮对手卡片翻顶盘！'}</div>`;
  } else {
    const latest = game.lastAction;
    ctrl.innerHTML = `<div class="sk-wait">${latest ? esc(latest.text) : '等待玩家行动…'}</div>`;
  }

  $('sk-my-footer').innerHTML = `
    <div class="sk-my-pool">
      <span>我的手盘：</span>
      <span class="sk-pool-pill">${skullDiscSvg('flower', 20)} 玫瑰 <b>${me.handFlowers ?? 0}</b>（总${me.poolFlowers ?? 0}）</span>
      <span class="sk-pool-pill">${skullDiscSvg('skull', 20)} 骷髅 <b>${me.handSkulls ?? 0}</b>（总${me.poolSkulls ?? 0}）</span>
      <span class="sk-pool-pill gold">胜场 <b>${me.score}/2</b></span>
      ${game.lastAction ? `<span class="sk-guide-inline">动态：${esc(game.lastAction.text)}</span>` : ''}
    </div>
  `;

  $('log-list').innerHTML = game.log.slice().reverse().map((item) => `
    <div class="log-item ${esc(item.type)}"><span class="log-turn">R${item.round}</span><span>${esc(item.text)}</span></div>
  `).join('');
}
