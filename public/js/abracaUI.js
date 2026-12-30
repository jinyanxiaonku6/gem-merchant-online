'use strict';

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function spellColor(val) {
  return ['', '#dc2626', '#7e22ce', '#ec4899', '#d97706', '#2563eb', '#06b6d4', '#ea580c', '#10b981'][val] || '#64748b';
}

export function stoneBadge(val, name = '', blind = false) {
  if (blind) {
    return '<div class="ab-stone blind"><span>?</span><small>盲石</small></div>';
  }
  return `<div class="ab-stone" style="--sc:${spellColor(val)}" title="${val} ${name}"><span>${val}</span><small>${esc(name.slice(0, 2))}</small></div>`;
}

export function renderAbracaScreen({ room, game, youId }) {
  const me = game.players.find((p) => p.id === youId);
  if (!me) return;

  const isMyTurn = game.phase === 'casting' && game.currentPlayerId === youId;
  const active = game.players.find((p) => p.id === game.currentPlayerId);
  const spells = game.spells;

  $('ab-room-code').textContent = room.code;
  $('ab-round-pill').textContent = `第 ${game.round} 局 · 牌堆 ${game.deckCount} · 秘石 ${game.secretLeft}`;

  const turnEl = $('ab-turn-indicator');
  turnEl.classList.toggle('mine', isMyTurn);
  if (game.phase === 'finished') turnEl.textContent = '对局已结束';
  else if (game.phase === 'round_end') turnEl.textContent = '本局结算中…';
  else if (isMyTurn) {
    turnEl.textContent = game.castCountThisTurn > 0
      ? `连锁中！可继续喊 ≥ ${game.chainMin} 号法术，或结束回合`
      : '轮到你！看对手石头推理，盲猜施法（1–8）';
  } else {
    turnEl.textContent = `轮到 ${active ? active.name : ''} 施法`;
  }

  // 对手席位（明牌展示对手全部法术石！）
  const myIdx = game.players.findIndex((p) => p.id === youId);
  const opps = [];
  for (let i = 1; i < game.players.length; i++) opps.push(game.players[(myIdx + i) % game.players.length]);

  $('ab-opponents-row').innerHTML = opps.map((p) => {
    const isAct = game.phase === 'casting' && p.id === game.currentPlayerId;
    const hpHearts = '❤'.repeat(p.hp) + '♡'.repeat(Math.max(0, 6 - p.hp));
    const stonesHtml = p.hand.map((s) => stoneBadge(s.value, spells[s.value].name)).join('');
    return `
      <div class="ab-opp-card ${isAct ? 'active-turn' : ''}">
        <div class="opp-top">
          <div class="opp-name-wrap">
            <span class="opp-name">${esc(p.name)}</span>
            ${p.isAI ? '<span class="badge ai">AI</span>' : ''}
            ${isAct ? '<span class="badge active-pill">施法中</span>' : ''}
            ${p.secretCount > 0 ? `<span class="badge">秘石+${p.secretCount}</span>` : ''}
          </div>
          <span class="score-badge">${p.score}/${game.targetScore}分</span>
        </div>
        <div class="ab-hp">${hpHearts} <small>(${p.hp}/6)</small></div>
        <div class="ab-stones-row">${stonesHtml || '<span class="muted">已清空</span>'}</div>
      </div>
    `;
  }).join('');

  // 中央法术书（1–8 常驻效果表 + 未知剩余数 + 一键施法按钮！）
  const stage = $('ab-stage');
  if (game.phase === 'round_end' && game.lastRoundSummary) {
    const sum = game.lastRoundSummary;
    stage.innerHTML = `
      <div class="ll-round-end">
        <h3>第 ${sum.round} 局结束！</h3>
        <p class="modal-desc">${esc(sum.reason)}</p>
        <div class="ll-reveal-list">
          ${sum.details.map((d) => `<div class="ll-reveal-row"><span><b>${esc(d.name)}</b>（剩${d.hp}血）</span><span>基础+${d.base} / 秘石+${d.secret}</span><span class="score-badge">共${d.total}分</span></div>`).join('')}
        </div>
        <button type="button" class="btn btn-gold" id="ab-btn-next-round">立刻进入下一小局</button>
      </div>
    `;
  } else {
    const spellBtns = [1, 2, 3, 4, 5, 6, 7, 8].map((v) => {
      const sp = spells[v];
      const unk = Math.max(0, game.unknownCounts[v] || 0);
      const used = game.usedCounts[v] || 0;
      const lockedChain = game.castCountThisTurn > 0 && v < game.chainMin;
      const disabled = !isMyTurn || lockedChain;
      return `
        <button type="button" class="ab-spell-btn ${isMyTurn && !lockedChain ? 'clickable' : ''} ${unk === 0 ? 'zero' : ''}" style="--sc:${spellColor(v)}" data-ab-cast="${v}" ${disabled ? 'disabled' : ''}>
          <div class="ab-sp-head">
            <span class="ab-sp-num">${v}</span>
            <b>${sp.name}</b>
            <span class="ab-sp-meta">已出${used}/${sp.count} · <b>可能${unk}</b></span>
          </div>
          <div class="ab-sp-desc">${sp.short}</div>
        </button>
      `;
    }).join('');

    const chainBar = isMyTurn && game.castCountThisTurn > 0
      ? `<div class="ab-chain-bar"><span>已连续施法 <b>${game.castCountThisTurn}</b> 次 · 可继续喊 <b>≥ ${game.chainMin}</b> 号</span><button type="button" class="btn btn-emerald small" id="ab-btn-end-turn">结束回合（补满5石）</button></div>`
      : `<div class="ab-chain-bar muted-bar">${game.lastAction ? `最新动态：${esc(game.lastAction.text)}` : '等待施法…'}</div>`;

    stage.innerHTML = `<div class="ab-spell-grid">${spellBtns}</div>${chainBar}`;
  }

  // 底部自己（盲石状态 + 血量 + 分数）
  const myHp = '❤'.repeat(me.hp) + '♡'.repeat(Math.max(0, 6 - me.hp));
  const myStones = game.phase === 'casting'
    ? Array.from({ length: me.handCount }, () => stoneBadge(0, '', true)).join('')
    : me.hand.map((s) => stoneBadge(s.value, spells[s.value].name)).join('');

  $('ab-my-dashboard').innerHTML = `
    <div class="ab-my-meta">
      <div class="my-head">
        <span class="my-name">${esc(me.name)}（我）</span>
        <span class="score-badge">${me.score}/${game.targetScore}分</span>
        ${me.secretCount > 0 ? `<span class="badge">偷看秘石+${me.secretCount}</span>` : ''}
      </div>
      <div class="ab-hp">${myHp} <small>(${me.hp}/6)</small></div>
    </div>
    <div class="ab-my-stones-wrap">
      <span class="muted">我面前的法术石（${me.handCount} 块，对他人可见，自己盲猜）：</span>
      <div class="ab-stones-row">${myStones || '<span class="muted">已全部施放！</span>'}</div>
    </div>
  `;

  $('log-list').innerHTML = game.log.slice().reverse().map((item) => `
    <div class="log-item ${esc(item.type)}"><span class="log-turn">R${item.round}</span><span>${esc(item.text)}</span></div>
  `).join('');
}
