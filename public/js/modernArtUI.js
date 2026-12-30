'use strict';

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
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${map[artistId] || map.yoko}</svg>`;
}

export function renderModernArtScreen({ room, game, youId, bidAmount, onBidChange }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isSealedPhase = game.phase === 'bid_sealed';
  const myTurn = game.currentPlayerId === youId;
  const active = game.players.find((p) => p.id === game.currentPlayerId);
  const seller = game.lot ? game.players.find((p) => p.id === game.lot.auctioneerId) : null;
  const aTypes = game.auctionTypes;

  $('ma-room-code').textContent = room.code;
  $('ma-season-pill').textContent = `第 ${game.season}/${game.totalSeasons} 季`;

  const turnEl = $('ma-turn-indicator');
  const mySealedDone = game.lot && game.lot.sealedSubmittedIds.includes(youId);
  turnEl.classList.toggle('mine', (isSealedPhase && !mySealedDone) || myTurn);
  if (game.phase === 'finished') turnEl.textContent = '4 季结算结束';
  else if (game.phase === 'play_card') turnEl.textContent = myTurn ? '轮到你！选底部 1 张画作发起拍卖' : `轮到 ${active ? active.name : ''} 出画`;
  else if (game.phase === 'double_pick') turnEl.textContent = myTurn ? '双重拍卖：选同画家第 2 张搭售，或跳过' : `${active ? active.name : ''} 挑选搭售画作…`;
  else if (game.phase === 'set_fixed') turnEl.textContent = myTurn ? '一口价：请设定售价（没人买需自购）' : `等待 ${active ? active.name : ''} 定一口价…`;
  else if (game.phase === 'bid_fixed') turnEl.textContent = myTurn ? `一口价 $${game.lot.fixedPrice}k，买下或放弃？` : `等待 ${active ? active.name : ''} 回应一口价`;
  else if (game.phase === 'bid_sealed') turnEl.textContent = mySealedDone ? '你已提交暗标，等待其他人…' : '暗标竞拍：全员同时秘密出价！';
  else if (game.phase === 'bid_once') turnEl.textContent = myTurn ? '轮流一次：只有 1 次加价或放弃机会！' : `轮到 ${active ? active.name : ''} 报价`;
  else if (game.phase === 'bid_open') turnEl.textContent = myTurn ? '公开竞价：加价或暂不跟价' : `轮到 ${active ? active.name : ''} 竞价`;

  // 顶部画家实时身价与卖出计数榜（满 5 张立即结季）
  $('ma-artists-bar').innerHTML = game.artists.map((a) => {
    const cnt = game.seasonCounts[a.id] || 0;
    const val = game.artistValues[a.id] || 0;
    return `
      <div class="ma-artist-chip ${cnt >= 4 ? 'hot' : ''}" style="--ac:${a.color}">
        <span class="ma-ac-dot"></span>
        <span class="ma-ac-name">${esc(a.name)}</span>
        <span class="ma-ac-stat">本季 <b>${cnt}</b>/5 · 累计 <b>$${val}k</b></span>
      </div>
    `;
  }).join('');

  // 对手栏
  const myIdx = game.players.findIndex((p) => p.id === youId);
  const opps = [];
  for (let i = 1; i < game.players.length; i++) opps.push(game.players[(myIdx + i) % game.players.length]);

  $('ma-opponents-col').innerHTML = opps.map((p) => {
    const isAct = !isSealedPhase && p.id === game.currentPlayerId;
    const galCounts = game.artists
      .map((a) => ({ name: a.name.split(' ')[0], cnt: p.gallery.filter((c) => c.artistId === a.id).length, color: a.color }))
      .filter((x) => x.cnt > 0)
      .map((x) => `<span class="ma-gal-pill" style="border-color:${x.color}">${x.name}×${x.cnt}</span>`)
      .join('');
    const sealBadge = isSealedPhase
      ? (game.lot.sealedSubmittedIds.includes(p.id) ? '<span class="badge ll-shield">已出暗标</span>' : '<span class="badge">出价中</span>')
      : '';
    return `
      <div class="ma-opp-card ${isAct ? 'active-turn' : ''}">
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}</span>
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
            ${sealBadge}
          </div>
          <span class="muted">手牌 ${p.handCount}</span>
        </div>
        <div class="ma-opp-gal">已购：${galCounts || '<span class="muted">暂无</span>'}</div>
      </div>
    `;
  }).join('');

  // 中央拍卖舞台
  const stage = $('ma-stage');
  if (!game.lot) {
    stage.innerHTML = `
      <div class="ma-idle">
        <h3>${myTurn ? '轮到你担任卖家！点击底部 1 张画作上拍' : `等待卖家 ${active ? esc(active.name) : ''} 摆出画作`}</h3>
        <div class="ma-mode-cheat">
          ${Object.values(aTypes).map((t) => `<span class="ma-mc-item"><b>${t.name}</b>：${t.short}</span>`).join('')}
        </div>
        <p class="muted">季末估值：本季卖出前 3 名的画家分别 <b>+$30k / +$20k / +$10k</b>（可与前几季累加），没进前 3 本季废纸 <b>$0k</b>。任意画家出现第 5 张画作立即结季！</p>
      </div>
    `;
  } else {
    const modeInfo = aTypes[game.lot.type] || aTypes.open;
    const lotCardsHtml = game.lot.cards.map((c) => `
      <div class="ma-lot-card">
        ${artSvg(c.artistId, 56)}
        <div>
          <div class="ma-lot-title">${esc(c.title)}</div>
          <span class="ma-type-badge t-${c.auctionType}">${aTypes[c.auctionType].name}</span>
        </div>
      </div>
    `).join('');

    let ctrlHtml = '';
    const minNext = (game.lot.highestBid || 0) + 1;
    const curVal = Math.min(me.cash, Math.max(game.phase === 'set_fixed' || game.phase === 'bid_sealed' ? 0 : minNext, bidAmount || minNext));
    if (curVal !== bidAmount && typeof onBidChange === 'function') onBidChange(curVal);

    if (game.phase === 'double_pick' && myTurn) {
      const pairs = me.hand.filter((c) => c.artistId === game.lot.artistId && c.auctionType !== 'double');
      ctrlHtml = `
        <div class="ma-ctrl-box">
          <p class="ma-ctrl-tip">选 1 张同画家画作打包一起拍（按第 2 张的拍卖方式）：</p>
          <div class="ma-pair-row">
            ${pairs.map((c) => `<button type="button" class="btn btn-gold small" data-ma-pair="${esc(c.id)}">${esc(c.title)}（${aTypes[c.auctionType].name}）</button>`).join('')}
            <button type="button" class="btn btn-outline small" id="ma-btn-skip-double">不搭售，单拍</button>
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
          <span class="muted">若其他玩家都放弃，你将按 $${curVal}k 付给银行自购。</span>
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
          <span class="muted">可填 $0k；同时亮价后最高者得（平手离卖家顺时针近者赢）。</span>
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
      ctrlHtml = `<div class="ma-wait">正在等待其他玩家响应…</div>`;
    }

    stage.innerHTML = `
      <div class="ma-lot-head">
        <span class="ma-type-badge big t-${game.lot.type}">${modeInfo.name}</span>
        <span>${modeInfo.short}</span>
        <span class="muted">卖家：${esc(seller ? seller.name : '')}</span>
        ${game.phase !== 'set_fixed' && game.phase !== 'bid_fixed' && game.phase !== 'bid_sealed' ? `<span class="ma-high-bid">当前最高：<b>$${game.lot.highestBid}k</b></span>` : ''}
      </div>
      <div class="ma-lot-cards">${lotCardsHtml}</div>
      ${ctrlHtml}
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
    <button type="button" class="ma-hand-card ${canPlay ? 'clickable' : ''}" data-ma-play="${esc(c.id)}" ${canPlay ? '' : 'disabled'} title="${esc(c.title)} · ${aTypes[c.auctionType].name}：${aTypes[c.auctionType].short}">
      ${artSvg(c.artistId, 34)}
      <span class="ma-hc-name">${esc(c.artistName.split(' ')[0])}</span>
      <span class="ma-type-badge t-${c.auctionType}">${aTypes[c.auctionType].name}</span>
    </button>
  `).join('');

  $('ma-my-dashboard').innerHTML = `
    <div class="ma-my-meta">
      <div class="my-head">
        <span class="my-name">${esc(me.name)}（我）</span>
        <span class="score-badge">$${me.cash}k</span>
      </div>
      <div class="ma-opp-gal">本季已拍：${myGal || '<span class="muted">暂无画作</span>'}</div>
    </div>
    <div class="ma-hand-row">${handHtml || '<span class="muted">本季手牌已出完</span>'}</div>
  `;

  $('log-list').innerHTML = game.log.slice().reverse().map((item) => `
    <div class="log-item ${esc(item.type)}"><span class="log-turn">S${item.round}</span><span>${esc(item.text)}</span></div>
  `).join('');
}
