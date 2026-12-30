'use strict';

import { renderLogDrawer } from './logUI.js';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function artSvg(artistId, size = 48) {
  const map = {
    yoko:    `<rect width="48" height="48" rx="6" fill="#0f2547"/><circle cx="18" cy="20" r="10" fill="#60a5fa"/><path d="M10 38L26 16L40 38Z" fill="#93c5fd" opacity="0.85"/><circle cx="34" cy="14" r="4" fill="#fef08a"/>`,
    krypto:  `<rect width="48" height="48" rx="6" fill="#2e1065"/><polygon points="24,6 42,24 24,42 6,24" fill="#a855f7"/><polygon points="24,13 35,24 24,35 13,24" fill="#e9d5ff"/><circle cx="24" cy="24" r="4" fill="#facc15"/>`,
    cristin: `<rect width="48" height="48" rx="6" fill="#450a0a"/><rect x="8" y="8" width="16" height="32" fill="#ef4444"/><circle cx="31" cy="18" r="9" fill="#fca5a5"/><rect x="22" y="29" width="18" height="11" fill="#fde047"/>`,
    gitter:  `<rect width="48" height="48" rx="6" fill="#052e20"/><path d="M0 16H48M0 32H48M16 0V48M32 0V48" stroke="#34d399" stroke-width="2.5"/><rect x="17" y="17" width="14" height="14" fill="#10b981"/><rect x="1" y="1" width="14" height="14" fill="#fde047"/>`,
    lite:    `<rect width="48" height="48" rx="6" fill="#451a03"/><circle cx="24" cy="24" r="15" fill="#f59e0b"/><circle cx="24" cy="24" r="9" fill="#fef08a"/><path d="M6 40L24 24L42 40Z" fill="#b45309"/>`,
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${map[artistId] || map.lite}</svg>`;
}

function phaseActionLabel(game) {
  if (game.phase === 'play_card') return '选画上拍';
  if (game.phase === 'double_pick') {
    const isSteal = game.lot && game.currentPlayerId !== game.lot.sellerId;
    return isSteal ? '可接盘搭售' : '挑搭售画';
  }
  if (game.phase === 'set_fixed') return '定一口价';
  if (game.phase === 'bid_fixed') return '决定是否买';
  if (game.phase === 'bid_open' || game.phase === 'bid_once') return '报价中';
  return '行动中';
}

function getPlayerStatusBadge(game, p) {
  const isSealed = game.phase === 'bid_sealed';
  const lot = game.lot;
  const isAct = !isSealed && p.id === game.currentPlayerId && game.phase !== 'finished' && game.phase !== 'season_end';

  if (isSealed && lot) {
    return lot.sealedSubmittedIds.includes(p.id)
      ? '<span class="ma-pbadge done">已暗标 ✓</span>'
      : '<span class="ma-pbadge active">暗标中…</span>';
  }
  if (isAct) {
    return `<span class="ma-pbadge active">${phaseActionLabel(game)}</span>`;
  }
  if (lot && lot.playerBids && lot.playerBids[p.id]) {
    const info = lot.playerBids[p.id];
    if (lot.highestBidderId === p.id && lot.highestBid > 0) {
      return `<span class="ma-pbadge lead">领先 $${lot.highestBid}k</span>`;
    }
    if (info.status === 'bid' && info.amount != null) {
      return `<span class="ma-pbadge bid">出价 $${info.amount}k</span>`;
    }
    if (info.status === 'pass') {
      return '<span class="ma-pbadge pass">已放弃</span>';
    }
  }
  return '';
}

export function renderModernArtSeasonSummaryHtml(sum, youId, { showCountdown = false, autoNextAt = null } = {}) {
  if (!sum) return '<div class="muted">暂无季末结算记录</div>';
  const artistRows = (sum.artistResults || []).map((a) => {
    const isTop3 = a.add > 0;
    return `
      <div class="ma-ss-artist ${isTop3 ? 'top3' : 'zero'}" style="--ac:${a.color}">
        <span class="ma-ss-rank">#${a.rank}</span>
        <span class="ma-ac-dot"></span>
        <b class="ma-ss-aname">${esc(a.name)}</b>
        <span class="ma-ss-cnt">本季 ${a.count} 张</span>
        ${isTop3
          ? `<span class="ma-ss-bonus">+$${a.add}k</span><span class="ma-ss-price">每张兑现 <b>$${a.payoutPerCard}k</b></span>`
          : '<span class="ma-ss-zero">未进前三 · $0k 废纸</span>'}
      </div>
    `;
  }).join('');

  const playerRows = (sum.playerPayouts || []).map((p) => {
    const isMe = p.id === youId;
    const pills = (p.breakdown || []).length > 0
      ? p.breakdown.map((b) => `
          <span class="ma-gal-pill ${b.subtotal > 0 ? 'paid' : 'zero'}" style="border-color:${b.color}">
            ${esc(b.artistName.split(' ')[0])}×${b.qty} → ${b.subtotal > 0 ? `+$${b.subtotal}k` : '$0k'}
          </span>
        `).join('')
      : '<span class="muted">本季未持有画作</span>';
    return `
      <div class="ma-ss-player ${isMe ? 'me' : ''}">
        <div class="ma-ss-phead">
          <b>${esc(p.name)}${isMe ? '（我）' : ''}</b>
          <span class="ma-ss-earn ${p.earned > 0 ? 'pos' : ''}">本季变现 +$${p.earned}k</span>
        </div>
        <div class="ma-opp-gal">${pills}</div>
      </div>
    `;
  }).join('');

  const secs = autoNextAt ? Math.max(1, Math.ceil((autoNextAt - Date.now()) / 1000)) : 11;
  const nextSeasonNum = (sum.season || 1) + 1;
  const nextBtnHtml = showCountdown
    ? `<button type="button" class="btn btn-gold" id="ma-btn-next-season" data-countdown-btn data-countdown-at="${autoNextAt || ''}" data-countdown-label="立即进入第 ${nextSeasonNum} 季">立即进入第 ${nextSeasonNum} 季（${secs}）</button>`
    : '';

  return `
    <div class="ma-season-card">
      <div class="ab-round-card-head">
        <h3>第 ${sum.season} 季结季战报</h3>
        <span class="ab-round-reason">${esc(sum.triggerText || '本季拍卖结束')}</span>
      </div>
      <div class="ma-ss-grid">
        <div class="ma-ss-col">
          <div class="ma-ss-sec">画家身价榜单</div>
          <div class="ma-ss-list">${artistRows}</div>
        </div>
        <div class="ma-ss-col">
          <div class="ma-ss-sec">全员画作变现</div>
          <div class="ma-ss-list">${playerRows}</div>
        </div>
      </div>
      ${nextBtnHtml ? `<div class="ab-sum-actions">${nextBtnHtml}</div>` : ''}
    </div>
  `;
}

export function renderModernArtScreen({ room, game, youId, bidAmount, onBidChange }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isSealedPhase = game.phase === 'bid_sealed';
  const isSeasonEnd = game.phase === 'season_end';
  const myTurn = game.currentPlayerId === youId;
  const active = game.players.find((p) => p.id === game.currentPlayerId);
  const currentSellerId = game.lot ? game.lot.auctioneerId : game.sellerId;
  const seller = game.players.find((p) => p.id === currentSellerId);
  const highestBidder = game.lot && game.lot.highestBidderId
    ? game.players.find((p) => p.id === game.lot.highestBidderId)
    : null;
  const aTypes = game.auctionTypes;
  const isDoubleSteal = game.phase === 'double_pick' && game.lot && game.currentPlayerId !== game.lot.sellerId;

  $('ma-room-code').textContent = room.code;
  $('ma-season-pill').textContent = `第 ${game.season}/${game.totalSeasons} 季`;

  const turnEl = $('ma-turn-indicator');
  const mySealedDone = game.lot && game.lot.sealedSubmittedIds.includes(youId);
  turnEl.classList.toggle('mine', (isSealedPhase && !mySealedDone) || myTurn);
  if (game.phase === 'finished') turnEl.textContent = '4 季结算结束';
  else if (isSeasonEnd) turnEl.textContent = `第 ${game.season} 季结季结算 · 查看画作变现`;
  else if (game.phase === 'play_card') turnEl.textContent = myTurn ? '轮到你出画发起拍卖' : `轮到 ${active ? active.name : ''} 出画`;
  else if (game.phase === 'double_pick') {
    if (isDoubleSteal) turnEl.textContent = myTurn ? '双重接盘：可搭售抢当卖家或放弃' : `征询 ${active ? active.name : ''} 是否接盘搭售…`;
    else turnEl.textContent = myTurn ? '双重拍卖：搭售同画家画作或顺延征询' : `${active ? active.name : ''} 挑搭售画…`;
  }
  else if (game.phase === 'set_fixed') turnEl.textContent = myTurn ? '请设定一口价' : `等待 ${active ? active.name : ''} 定一口价`;
  else if (game.phase === 'bid_fixed') turnEl.textContent = myTurn ? `一口价 $${game.lot.fixedPrice}k · 买下或放弃` : `轮到 ${active ? active.name : ''} 决定`;
  else if (game.phase === 'bid_sealed') turnEl.textContent = mySealedDone ? '你已暗标，等待其他人…' : '暗标竞拍 · 请秘密出价';
  else if (game.phase === 'bid_once') turnEl.textContent = myTurn ? '轮流一次 · 你的报价机会' : `轮到 ${active ? active.name : ''} 报价`;
  else if (game.phase === 'bid_open') turnEl.textContent = myTurn ? '公开竞价 · 请加价或放弃' : `轮到 ${active ? active.name : ''} 竞价`;

  // 顶部画家实时看板
  const rankedArtists = game.artists
    .map((a, idx) => ({ id: a.id, cnt: game.seasonCounts[a.id] || 0, idx }))
    .sort((a, b) => (b.cnt !== a.cnt ? b.cnt - a.cnt : a.idx - b.idx));
  const projBonus = {};
  const bonusList = [30, 20, 10];
  rankedArtists.forEach((r, i) => {
    if (i < 3 && r.cnt > 0) projBonus[r.id] = bonusList[i];
  });

  $('ma-artists-bar').innerHTML = game.artists.map((a) => {
    const cnt = game.seasonCounts[a.id] || 0;
    const val = game.artistValues[a.id] || 0;
    const proj = projBonus[a.id];
    return `
      <div class="ma-artist-chip ${cnt >= 4 ? 'hot' : ''}" style="--ac:${a.color}">
        <span class="ma-ac-dot"></span>
        <span class="ma-ac-name">${esc(a.name)}</span>
        <span class="ma-ac-stat">本季 <b>${cnt}</b>/5 · 累计 <b>$${val}k</b>${proj ? ` <em class="ma-proj">+${proj}</em>` : ''}</span>
      </div>
    `;
  }).join('');

  // 左侧全员画廊对比栏（将本人放最顶部与对手一起对照看画作持有！）
  const myIdx = game.players.findIndex((p) => p.id === youId);
  const orderedPlayers = [];
  for (let i = 0; i < game.players.length; i++) {
    orderedPlayers.push(game.players[(myIdx + i) % game.players.length]);
  }

  $('ma-opponents-col').innerHTML = orderedPlayers.map((p) => {
    const isSelf = p.id === youId;
    const isAct = !isSealedPhase && !isSeasonEnd && p.id === game.currentPlayerId && game.phase !== 'finished';
    const isSeller = !isSeasonEnd && p.id === currentSellerId && game.phase !== 'finished';
    const galCounts = game.artists
      .map((a) => ({ name: a.name.split(' ')[0], cnt: p.gallery.filter((c) => c.artistId === a.id).length, color: a.color }))
      .filter((x) => x.cnt > 0)
      .map((x) => `<span class="ma-gal-pill" style="border-color:${x.color}">${x.name}×${x.cnt}</span>`)
      .join('');
    const badge = getPlayerStatusBadge(game, p);
    const metaText = isSelf
      ? `现金 <b class="ma-self-cash">$${p.cash}k</b> · 手牌 ${p.handCount} 张`
      : `手牌 ${p.handCount} 张 · 资金屏风保密`;
    return `
      <div class="ma-opp-card ${isSelf ? 'is-self' : ''} ${isAct ? 'active-turn' : ''}">
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}${isSelf ? '（我）' : ''}</span>
            ${isSeller ? '<span class="badge">卖家</span>' : ''}
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
          </div>
          ${badge}
        </div>
        <div class="ma-opp-sub">
          <span class="muted">${metaText}</span>
          <div class="ma-opp-gal">${galCounts || '<span class="muted">本季未购画</span>'}</div>
        </div>
      </div>
    `;
  }).join('');

  // 上笔成交公开栏 + 回看历季结算按钮
  const replaySeasonBtn = game.seasonHistory && game.seasonHistory.length > 0 && !isSeasonEnd
    ? `<button type="button" class="btn btn-outline small" id="ma-btn-replay-season">回看历季战绩 (${game.seasonHistory.length})</button>`
    : '';

  let lastSaleHtml = '';
  if (game.lastSale) {
    const s = game.lastSale;
    const titles = s.cards.map((c) => c.title).join(' + ');
    const payText = s.freeKeep
      ? '免费收下（$0k）'
      : s.selfBuy
        ? `自购付银行 $${s.amount}k`
        : `付给 ${esc(s.sellerName)} $${s.amount}k`;
    const sealedText = s.sealedBreakdown
      ? `<span class="ma-sale-sealed">暗标：${s.sealedBreakdown.map((b) => `${esc(b.name)} $${b.amount}k`).join(' · ')}</span>`
      : '';
    lastSaleHtml = `
      <div class="ma-last-sale">
        <div class="ma-last-sale-row">
          <span>上笔成交：<b>${esc(s.winnerName)}</b> ${s.freeKeep ? '收下' : `以 <b>$${s.amount}k</b> 拍得`}「${esc(titles)}」（${payText}）</span>
          ${replaySeasonBtn}
        </div>
        ${sealedText}
      </div>
    `;
  } else if (replaySeasonBtn) {
    const prev = game.seasonHistory[game.seasonHistory.length - 1];
    lastSaleHtml = `
      <div class="ma-last-sale">
        <div class="ma-last-sale-row">
          <span>第 ${prev.season} 季前三：${prev.top3.map((x) => `${esc(x.name)} +$${x.add}k(总$${x.total}k)`).join(' · ')}</span>
          ${replaySeasonBtn}
        </div>
      </div>
    `;
  }

  // 中央拍卖舞台：季末战绩展示 OR 出画/竞拍舞台
  const stage = $('ma-stage');
  if (isSeasonEnd && game.lastSeasonSummary) {
    stage.innerHTML = renderModernArtSeasonSummaryHtml(game.lastSeasonSummary, youId, {
      showCountdown: true,
      autoNextAt: game.autoNextAt,
    });
  } else if (!game.lot) {
    stage.innerHTML = `
      <div class="ma-idle">
        <div class="ma-turn-banner">
          <span class="badge">本轮卖家</span>
          <strong>${esc(seller ? seller.name : '')}</strong>
          <span>${myTurn ? '请点击底部 1 张画作发起拍卖' : '正在挑选上拍画作…'}</span>
        </div>
        <div class="ma-seat-strip">
          ${game.players.map((p) => {
            const cnt = p.gallery.length;
            return `<div class="ma-seat-pill ${p.id === currentSellerId ? 'seller' : ''}"><b>${esc(p.name)}${p.id === youId ? '(我)' : ''}</b><span>手牌 ${p.handCount} · 已购 ${cnt}</span></div>`;
          }).join('')}
        </div>
        ${lastSaleHtml}
      </div>
    `;
  } else {
    const modeInfo = aTypes[game.lot.type] || aTypes.open;
    const lotCardsHtml = game.lot.cards.map((c) => `
      <div class="ma-lot-card">
        ${artSvg(c.artistId, 54)}
        <div>
          <div class="ma-lot-title">${esc(c.title)}</div>
          <span class="ma-type-badge t-${c.auctionType}" title="${modeInfo.short}">${aTypes[c.auctionType].name}</span>
        </div>
      </div>
    `).join('');

    const liveSeatsHtml = `
      <div class="ma-seat-strip">
        ${game.players.map((p) => {
          const isSeller = p.id === game.lot.auctioneerId;
          const isAct = !isSealedPhase && p.id === game.currentPlayerId;
          const badge = getPlayerStatusBadge(game, p) || '<span class="ma-pbadge wait">待表态</span>';
          return `
            <div class="ma-seat-pill ${isAct ? 'acting' : ''} ${isSeller ? 'seller' : ''}">
              <span class="ma-sp-name">${esc(p.name)}${p.id === youId ? '(我)' : ''}${isSeller ? ' <em>[卖]</em>' : ''}</span>
              ${badge}
            </div>
          `;
        }).join('')}
      </div>
    `;

    let ctrlHtml = '';
    const minNext = (game.lot.highestBid || 0) + 1;
    const curVal = Math.min(me.cash, Math.max(game.phase === 'set_fixed' || game.phase === 'bid_sealed' ? 0 : minNext, bidAmount || minNext));
    if (curVal !== bidAmount && typeof onBidChange === 'function') onBidChange(curVal);

    if (game.phase === 'double_pick' && myTurn) {
      const pairs = me.hand.filter((c) => c.artistId === game.lot.artistId && c.auctionType !== 'double');
      const skipLabel = isDoubleSteal ? '放弃接盘' : '不搭售（顺延征询，无人接盘则免费白拿）';
      ctrlHtml = `
        <div class="ma-ctrl-box">
          <div class="ma-pair-row">
            ${pairs.map((c) => `<button type="button" class="btn btn-gold small" data-ma-pair="${esc(c.id)}">${isDoubleSteal ? '接盘抢当卖家：' : '搭售 '}${esc(c.title)}（${aTypes[c.auctionType].name}）</button>`).join('')}
            <button type="button" class="btn btn-outline small" id="ma-btn-skip-double">${skipLabel}</button>
          </div>
        </div>
      `;
    } else if (game.phase === 'set_fixed' && myTurn) {
      ctrlHtml = `
        <div class="ma-ctrl-box">
          <div class="ma-bid-row">
            <button type="button" class="btn btn-outline small" data-ma-step="-5">−5</button>
            <button type="button" class="btn btn-outline small" data-ma-step="-1">−1</button>
            <span class="ma-bid-num">$${curVal}k</span>
            <button type="button" class="btn btn-outline small" data-ma-step="1">+1</button>
            <button type="button" class="btn btn-outline small" data-ma-step="5">+5</button>
            <button type="button" class="btn btn-gold" id="ma-btn-set-fixed">定一口价 $${curVal}k</button>
          </div>
        </div>
      `;
    } else if (game.phase === 'bid_fixed' && myTurn) {
      ctrlHtml = `
        <div class="ma-ctrl-box">
          <div class="ma-bid-row">
            <button type="button" class="btn btn-gold" id="ma-btn-buy-fixed" ${me.cash >= game.lot.fixedPrice ? '' : 'disabled'}>一口价买下 ($${game.lot.fixedPrice}k)</button>
            <button type="button" class="btn btn-outline" id="ma-btn-pass">放弃</button>
          </div>
        </div>
      `;
    } else if (game.phase === 'bid_sealed' && !mySealedDone) {
      ctrlHtml = `
        <div class="ma-ctrl-box">
          <div class="ma-bid-row">
            <button type="button" class="btn btn-outline small" data-ma-step="-5">−5</button>
            <button type="button" class="btn btn-outline small" data-ma-step="-1">−1</button>
            <span class="ma-bid-num">$${curVal}k</span>
            <button type="button" class="btn btn-outline small" data-ma-step="1">+1</button>
            <button type="button" class="btn btn-outline small" data-ma-step="5">+5</button>
            <button type="button" class="btn btn-gold" id="ma-btn-sealed">提交暗标 $${curVal}k</button>
          </div>
        </div>
      `;
    } else if ((game.phase === 'bid_open' || game.phase === 'bid_once') && myTurn) {
      ctrlHtml = `
        <div class="ma-ctrl-box">
          <div class="ma-bid-row">
            <button type="button" class="btn btn-outline small" data-ma-step="-5">−5</button>
            <button type="button" class="btn btn-outline small" data-ma-step="-1">−1</button>
            <span class="ma-bid-num">$${curVal}k</span>
            <button type="button" class="btn btn-outline small" data-ma-step="1">+1</button>
            <button type="button" class="btn btn-outline small" data-ma-step="5">+5</button>
            <button type="button" class="btn btn-gold" id="ma-btn-bid" ${me.cash >= minNext ? '' : 'disabled'}>${me.cash >= minNext ? `出价 $${curVal}k` : '现金不足'}</button>
            <button type="button" class="btn btn-outline" id="ma-btn-pass">放弃</button>
          </div>
        </div>
      `;
    } else {
      ctrlHtml = `<div class="ma-wait">等待 <b>${esc(isSealedPhase ? '其他玩家提交暗标' : (active ? active.name : ''))}</b>…</div>`;
    }

    const priceHeader = game.phase === 'bid_fixed'
      ? `<span class="ma-high-bid">一口价：<b>$${game.lot.fixedPrice}k</b></span>`
      : game.phase === 'bid_open' || game.phase === 'bid_once'
        ? `<span class="ma-high-bid">最高：<b>$${game.lot.highestBid}k</b>${highestBidder ? ` (${esc(highestBidder.name)})` : ''}</span>`
        : '';

    stage.innerHTML = `
      <div class="ma-lot-head">
        <span class="ma-type-badge big t-${game.lot.type}" title="${modeInfo.short}">${modeInfo.name}</span>
        <span class="ma-who-tag">卖家：<b>${esc(seller ? seller.name : '')}</b></span>
        ${!isSealedPhase && active ? `<span class="ma-who-tag active">当前轮到：<b>${esc(active.name)}</b></span>` : ''}
        ${priceHeader}
      </div>
      <div class="ma-lot-cards">${lotCardsHtml}</div>
      ${liveSeatsHtml}
      ${ctrlHtml}
      ${lastSaleHtml}
    `;
  }

  // 底部我的控制台与手牌
  const myGal = game.artists
    .map((a) => ({ name: a.name.split(' ')[0], cnt: me.gallery.filter((c) => c.artistId === a.id).length, color: a.color }))
    .filter((x) => x.cnt > 0)
    .map((x) => `<span class="ma-gal-pill" style="border-color:${x.color}">${x.name}×${x.cnt}</span>`)
    .join('');

  const canPlay = game.phase === 'play_card' && myTurn;
  const handHtml = me.hand.map((c) => `
    <button type="button" class="ma-hand-card ${canPlay ? 'clickable' : ''}" data-ma-play="${esc(c.id)}" ${canPlay ? '' : 'disabled'} title="${esc(c.title)} · ${aTypes[c.auctionType].name}">
      ${artSvg(c.artistId, 34)}
      <span class="ma-hc-name">${esc(c.artistName.split(' ')[0])}</span>
      <span class="ma-type-badge t-${c.auctionType}">${aTypes[c.auctionType].name}</span>
    </button>
  `).join('');

  $('ma-my-dashboard').innerHTML = `
    <div class="ma-my-meta">
      <div class="my-head">
        <span class="my-name">${esc(me.name)}（我）</span>
        ${youId === currentSellerId && game.phase !== 'finished' && !isSeasonEnd ? '<span class="badge">卖家</span>' : ''}
        <span class="score-badge">$${me.cash}k</span>
      </div>
      <div class="ma-opp-gal">本季已拍：${myGal || '<span class="muted">暂无</span>'}</div>
    </div>
    <div class="ma-hand-row">${handHtml || '<span class="muted">本季手牌已出完</span>'}</div>
  `;

  renderLogDrawer(game.log, 'S');
}
