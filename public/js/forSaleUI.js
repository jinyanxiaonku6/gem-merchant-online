'use strict';

import { houseSvg, moneySvg } from './forSaleIcons.js';
import { crownSvg } from './icons.js';
import { renderLogDrawer, formatRichLogText } from './logUI.js';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tierLabel(tier) {
  return ['', '简陋', '入门', '宜居', '中产', '豪宅', '巅峰'][tier] || '';
}

function fmtMoney(k) {
  return `$${k}k`;
}

export function renderForSaleScreen({ room, game, youId, customBid, onCustomBidChange }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isMyBidTurn = game.phase === 'bidding' && game.currentPlayerId === youId;
  const activePlayer = game.players.find((p) => p.id === game.currentPlayerId);

  $('fs-room-code').textContent = room.code;
  const phaseLabel =
    game.phase === 'bidding'
      ? `买房竞拍 · 第 ${game.round}/${game.totalRounds} 轮`
      : game.phase === 'selling' || game.phase === 'reveal'
        ? `卖房暗拍 · 第 ${game.round}/${game.totalRounds} 轮`
        : '终局结算';
  $('fs-phase-pill').textContent = phaseLabel;

  const turnEl = $('fs-turn-indicator');
  turnEl.classList.toggle('mine', isMyBidTurn || (game.phase === 'selling' && !me.submittedSell));
  if (game.phase === 'finished') {
    turnEl.textContent = '对局已结束';
  } else if (game.phase === 'bidding') {
    turnEl.textContent = isMyBidTurn
      ? '轮到你叫价（加价或半价放弃）'
      : `轮到 ${activePlayer ? activePlayer.name : ''} 叫价`;
  } else if (game.phase === 'selling') {
    turnEl.textContent = me.submittedSell
      ? '你已暗选盖牌，等待其他人…'
      : '请点击底部 1 套房产暗拍出售';
  } else if (game.phase === 'reveal') {
    turnEl.textContent = '本轮揭晓！即将进入下一轮…';
  }

  // 左侧全员状态竖栏（本人放最顶部，与对手同屏对比现金、叫价与房产数）
  const myIdx = game.players.findIndex((p) => p.id === youId);
  const ordered = [];
  for (let i = 0; i < game.players.length; i++) {
    ordered.push(game.players[(myIdx + i) % game.players.length]);
  }
  $('fs-opponents-col').innerHTML = ordered.map((p) => {
    const isSelf = p.id === youId;
    const isAct = game.phase === 'bidding' && p.id === game.currentPlayerId;
    const roomMember = room.members.find((m) => m.id === p.id);
    const offTag = roomMember && !roomMember.isAI && !roomMember.connected ? '<span class="badge off">离线</span>' : '';

    let statusPill = '';
    if (game.phase === 'bidding') {
      if (isAct) {
        statusPill = `<span class="fs-state acting">叫价中${p.currentBid > 0 ? ` ($${p.currentBid}k)` : ''}</span>`;
      } else if (p.passedThisRound) {
        statusPill = '<span class="fs-state pass">已放弃</span>';
      } else if (p.currentBid > 0) {
        statusPill = `<span class="fs-state bid">叫价 ${fmtMoney(p.currentBid)}</span>`;
      } else {
        statusPill = '<span class="fs-state wait">未出价</span>';
      }
    } else if (game.phase === 'selling') {
      statusPill = p.submittedSell
        ? '<span class="fs-state done">已盖牌</span>'
        : '<span class="fs-state wait">思考中…</span>';
    } else if (game.phase === 'finished') {
      statusPill = `<span class="fs-state bid">总资产 ${fmtMoney(p.cash + (p.checksTotal || 0))}</span>`;
    }

    return `
      <div class="fs-opp-card ${isSelf ? 'is-self' : ''} ${isAct ? 'active-turn' : ''} ${p.passedThisRound && game.phase === 'bidding' ? 'passed' : ''}">
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}${isSelf ? '（我）' : ''}</span>
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
            ${offTag}
          </div>
          ${statusPill}
        </div>
        <div class="fs-opp-stats">
          <span>${moneySvg(14)} 现金 <b>${fmtMoney(p.cash)}</b></span>
          <span>房产 <b>${p.propertiesCount}</b></span>
          <span>支票 <b>${p.checksCount}</b></span>
        </div>
      </div>
    `;
  }).join('');

  // 中央舞台
  const stageEl = $('fs-stage');
  if (game.phase === 'bidding') {
    const props = game.marketProperties;
    const minBid = game.highestBid + 1;
    const canBid = isMyBidTurn && me.cash >= minBid;
    const bidVal = Math.min(me.cash, Math.max(minBid, customBid || minBid));
    if (bidVal !== customBid && typeof onCustomBidChange === 'function') {
      onCustomBidChange(bidVal);
    }
    const passPay = Math.floor(me.currentBid / 2);
    const minProp = props[0];

    const cardsHtml = props.map((pr, idx) => {
      const isMin = idx === 0;
      const isMax = idx === props.length - 1;
      return `
        <div class="fs-prop-card tier-${pr.tier} ${isMin ? 'is-min' : ''} ${isMax ? 'is-max' : ''}">
          ${isMin ? '<span class="fs-tag tag-min">放弃拿走</span>' : ''}
          ${isMax ? '<span class="fs-tag tag-max">最后赢家</span>' : ''}
          <div class="fs-prop-num">${pr.value}</div>
          <div class="fs-prop-art">${houseSvg(pr.tier, 64)}</div>
          <div class="fs-prop-name">${esc(pr.name)}</div>
          <div class="fs-prop-tier">${tierLabel(pr.tier)}</div>
        </div>
      `;
    }).join('');

    const highBidder = game.highestBidderId
      ? (game.players.find((p) => p.id === game.highestBidderId) || {}).name || ''
      : '';
    const highBidHtml = game.highestBid > 0
      ? `<div class="fs-high-pill has-bid"><span>最高叫价</span><strong>${fmtMoney(game.highestBid)}</strong><em>${esc(highBidder)}</em></div>`
      : '<div class="fs-high-pill"><span>最高叫价</span><strong>$0k</strong><em>待开价</em></div>';

    const recentFeed = (game.log || [])
      .filter((item) => item && item.type !== 'system')
      .slice(-2)
      .reverse()
      .map((item, idx) => {
        const tag = item.type === 'bid' ? '加价' : item.type === 'pass' ? '弃权拿房' : item.type === 'win_prop' ? '全额拍下' : '新轮';
        const tagCls = item.type === 'bid' ? 'bid' : item.type === 'pass' ? 'pass' : item.type === 'win_prop' ? 'win' : 'rnd';
        return `<div class="fs-feed-item ${idx === 0 ? 'latest' : ''}"><span class="fs-feed-tag ${tagCls}">${tag}</span><span class="fs-feed-txt">${formatRichLogText(item.text)}</span></div>`;
      })
      .join('');

    stageEl.innerHTML = `
      <div class="fs-stage-head">
        <div class="fs-stage-title-wrap">
          <span class="fs-stage-badge">第一阶段 · 买房竞拍</span>
          <span class="fs-deck-pill">余牌 <b>${game.remainingPropertyDeck}</b> 张</span>
        </div>
        ${highBidHtml}
      </div>
      ${recentFeed ? `<div class="fs-feed-strip">${recentFeed}</div>` : ''}

      <div class="fs-market-row">${cardsHtml}</div>

      <div class="fs-action-bar ${isMyBidTurn ? 'active' : ''}">
        ${isMyBidTurn ? `
          <div class="fs-bid-controls">
            <div class="fs-bid-input-wrap">
              <button type="button" class="btn btn-outline small" id="fs-bid-dec" ${bidVal <= minBid ? 'disabled' : ''}>−</button>
              <span class="fs-bid-display">${fmtMoney(bidVal)}</span>
              <button type="button" class="btn btn-outline small" id="fs-bid-inc" ${bidVal >= me.cash ? 'disabled' : ''}>+</button>
              <button type="button" class="chip-btn small" data-fs-quick="${minBid}" ${minBid > me.cash ? 'disabled' : ''}>最小${fmtMoney(minBid)}</button>
              <button type="button" class="chip-btn small" data-fs-quick="${minBid + 1}" ${minBid + 1 > me.cash ? 'disabled' : ''}>+2</button>
              <button type="button" class="chip-btn small" data-fs-quick="${minBid + 2}" ${minBid + 2 > me.cash ? 'disabled' : ''}>+3</button>
            </div>
            <div class="fs-bid-btns">
              <button type="button" class="btn btn-gold" id="fs-btn-bid" ${canBid ? '' : 'disabled'}>
                ${canBid ? `确认出价 ${fmtMoney(bidVal)}` : '现金不足以加价'}
              </button>
              <button type="button" class="btn btn-emerald" id="fs-btn-pass">
                放弃并拿 #${minProp ? minProp.value : ''}（${passPay === 0 ? '免费' : `付一半 ${fmtMoney(passPay)}`}）
              </button>
            </div>
          </div>
          <div class="fs-helper-line">你本轮已叫价 <b>${fmtMoney(me.currentBid)}</b> · 放弃只扣一半向下取整 = <b>${fmtMoney(passPay)}</b> · 若赢最大房须全额付款。</div>
        ` : `
          <div class="fs-waiting-line">等待 <strong>${esc(activePlayer ? activePlayer.name : '')}</strong> 做出决定（你可以先看底部自己的现金规划下轮）</div>
        `}
      </div>
    `;
  } else if (game.phase === 'selling') {
    const checksHtml = game.marketChecks.map((ck, idx) => {
      const isTop = idx === game.marketChecks.length - 1;
      const isLow = idx === 0;
      return `
        <div class="fs-check-card ${ck.value === 0 ? 'zero' : ''} ${isTop ? 'top' : ''}">
          ${isTop ? '<span class="fs-tag tag-max">最大房得</span>' : ''}
          ${isLow ? '<span class="fs-tag tag-min">最小房得</span>' : ''}
          <div class="fs-check-label">银行支票</div>
          <div class="fs-check-val">${fmtMoney(ck.value)}</div>
          <div class="fs-check-sub">${ck.value === 0 ? '空头支票' : '现金兑付'}</div>
        </div>
      `;
    }).join('');

    const seatsStatus = game.players.map((p) => {
      const done = p.submittedSell;
      return `
        <div class="fs-submit-slot ${done ? 'done' : ''}">
          <span class="fs-slot-name">${esc(p.name)}${p.id === youId ? '（我）' : ''}</span>
          <span class="fs-slot-card">${done ? '已盖牌 ✓' : '挑选中…'}</span>
        </div>
      `;
    }).join('');

    stageEl.innerHTML = `
      <div class="fs-stage-head">
        <div class="fs-stage-title-wrap">
          <span class="fs-stage-badge sell">第二阶段 · 暗拍卖房</span>
          <span class="fs-deck-pill">余票 <b>${game.remainingCheckDeck}</b> 张</span>
        </div>
        <div class="fs-high-pill"><span>结算规则</span><em>亮牌后数字越大拿支票越贵</em></div>
      </div>
      ${game.lastAction ? `<div class="fs-feed-strip"><div class="fs-feed-item latest"><span class="fs-feed-tag rnd">动态</span><span class="fs-feed-txt">${formatRichLogText(game.lastAction.text)}</span></div></div>` : ''}

      <div class="fs-market-row">${checksHtml}</div>

      <div class="fs-submit-row">${seatsStatus}</div>

      <div class="fs-action-bar ${!me.submittedSell ? 'active' : ''}">
        <div class="fs-waiting-line">
          ${me.submittedSell
            ? '你已提交暗拍房产，等其他玩家全员选好后自动揭晓！'
            : '请直接点击<strong>底部手牌中的 1 套房产</strong>暗拍出售（别人暂时看不到你选哪套）。'}
        </div>
      </div>
    `;
  } else if (game.phase === 'reveal' && game.lastReveal) {
    const revealCards = game.lastReveal.results.map((r) => `
      <div class="fs-reveal-item">
        <div class="fs-reveal-name">${esc(r.playerName)}${r.playerId === youId ? '（我）' : ''}</div>
        <div class="fs-reveal-pair">
          <div class="fs-prop-mini tier-${r.property.tier}">
            ${houseSvg(r.property.tier, 36)}
            <b>#${r.property.value} ${esc(r.property.name)}</b>
          </div>
          <span class="fs-arrow">→</span>
          <div class="fs-check-mini ${r.check.value === 0 ? 'zero' : ''}">${fmtMoney(r.check.value)}</div>
        </div>
      </div>
    `).join('');

    const secs = game.autoNextAt ? Math.max(1, Math.ceil((game.autoNextAt - Date.now()) / 1000)) : 8;
    stageEl.innerHTML = `
      <div class="fs-stage-head">
        <div class="fs-stage-title">第 ${game.lastReveal.round} 轮 · 亮牌揭晓！</div>
        <div class="fs-high-bid">可细看配对，倒计时结束后自动继续</div>
      </div>
      <div class="fs-reveal-grid">${revealCards}</div>
      <div class="fs-action-bar">
        <button type="button" class="btn btn-gold small" id="fs-btn-skip-reveal" data-countdown-btn data-countdown-at="${game.autoNextAt || ''}" data-countdown-label="立即进入下一轮">立即进入下一轮（${secs}）</button>
      </div>
    `;
  } else {
    stageEl.innerHTML = `
      <div class="fs-stage-head">
        <div class="fs-stage-title">本局全部交易完成！请查看结算排行。</div>
      </div>
    `;
  }

  // 底部我的控制台
  const checksSum = me.checksTotal || 0;
  const propsHtml = me.properties.length > 0
    ? me.properties.map((pr) => {
        const selected = me.mySelectedPropertyId === pr.id;
        const canClick = game.phase === 'selling' && !me.submittedSell;
        return `
          <button type="button" class="fs-hand-prop tier-${pr.tier} ${selected ? 'selected' : ''} ${canClick ? 'clickable' : ''}" data-fs-sell="${esc(pr.id)}" ${canClick ? '' : 'disabled'} title="${esc(pr.name)} #${pr.value}${canClick ? '（点击暗拍出售）' : ''}">
            <span class="fs-hand-num">${pr.value}</span>
            ${houseSvg(pr.tier, 30)}
            <span class="fs-hand-name">${esc(pr.name)}</span>
            ${selected ? '<span class="fs-hand-badge">已选</span>' : ''}
          </button>
        `;
      }).join('')
    : '<span class="fs-hand-empty">暂无房产（第一阶段竞拍获取）</span>';

  const checksBadges = me.checks
    .slice()
    .sort((a, b) => b.value - a.value)
    .map((c) => `<span class="fs-ck-pill ${c.value === 0 ? 'zero' : ''}">${fmtMoney(c.value)}</span>`)
    .join('');

  $('fs-my-dashboard').innerHTML = `
    <div class="fs-my-summary">
      <div class="my-head">
        <span class="my-name">${esc(me.name)}（我）</span>
        <span class="score-badge">${crownSvg(13)} 总资产 ${fmtMoney(me.cash + checksSum)}</span>
      </div>
      <div class="fs-my-money-row">
        <div class="fs-money-box">
          <span>手里现金</span>
          <b>${fmtMoney(me.cash)}</b>
        </div>
        <div class="fs-money-box gold">
          <span>已卖支票 (${me.checksCount})</span>
          <b>${fmtMoney(checksSum)}</b>
        </div>
      </div>
      ${checksBadges ? `<div class="fs-ck-list">${checksBadges}</div>` : ''}
    </div>
    <div class="fs-my-hand">
      <div class="my-reserved-title">我的房产（${me.properties.length} 套）${game.phase === 'selling' && !me.submittedSell ? ' · 点击 1 套暗拍出售' : ''}</div>
      <div class="fs-hand-row">${propsHtml}</div>
    </div>
  `;

  renderLogDrawer(game.log, 'R');
}
