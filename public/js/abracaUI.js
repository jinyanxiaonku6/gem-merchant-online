'use strict';

import { renderLogDrawer, formatRichLogText } from './logUI.js';
import { sound } from './sound.js';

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

function miniStoneChip(val, spells) {
  const sp = spells[val] || { name: `${val}号` };
  return `<span class="ab-mini-chip" style="--sc:${spellColor(val)}"><b>${val}</b> ${esc(sp.name)}</span>`;
}

function dieFaceSvg(val) {
  const pips =
    val === 1
      ? '<circle cx="18" cy="18" r="4.2" fill="#fde047" />'
      : val === 2
        ? '<circle cx="11.5" cy="11.5" r="3.4" fill="#fde047" /><circle cx="24.5" cy="24.5" r="3.4" fill="#fde047" />'
        : '<circle cx="10.5" cy="10.5" r="3.2" fill="#fde047" /><circle cx="18" cy="18" r="3.2" fill="#fde047" /><circle cx="25.5" cy="25.5" r="3.2" fill="#fde047" />';
  return `
    <svg class="ab-die-svg" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
      <rect x="2" y="2" width="32" height="32" rx="7" fill="url(#abDieGrad)" stroke="#fde68a" stroke-width="1.8" />
      <defs>
        <linearGradient id="abDieGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#4c1d95" />
          <stop offset="100%" stop-color="#1e1b4b" />
        </linearGradient>
      </defs>
      ${pips}
    </svg>
  `;
}

let lastAnimatedDieId = 0;
let dieRollTimer = null;

function triggerDieAnimation(dieRoll) {
  if (!dieRoll || dieRoll.id === lastAnimatedDieId) return;
  lastAnimatedDieId = dieRoll.id;
  if (dieRollTimer) { clearInterval(dieRollTimer); dieRollTimer = null; }
  sound.dice();

  const box = document.getElementById('ab-die-face-wrap');
  if (!box) return;
  box.classList.remove('rolling');
  void box.offsetWidth;
  box.classList.add('rolling');

  const frames = [1, 3, 2, 1, 3, 2];
  let step = 0;
  dieRollTimer = setInterval(() => {
    const curBox = document.getElementById('ab-die-face-wrap');
    if (!curBox) { clearInterval(dieRollTimer); dieRollTimer = null; return; }
    if (step < frames.length) {
      curBox.innerHTML = dieFaceSvg(frames[step]);
      step++;
    } else {
      curBox.innerHTML = dieFaceSvg(dieRoll.result);
      curBox.classList.remove('rolling');
      clearInterval(dieRollTimer);
      dieRollTimer = null;
    }
  }, 85);
}

export function renderAbracaRoundSummaryHtml(sum, spells, { targetScore = 8, showCountdown = false, autoNextAt = null } = {}) {
  if (!sum) return '<div class="muted">暂无小局结算记录</div>';
  const rows = (sum.details || []).map((d) => {
    const alive = d.hp > 0;
    const handHtml = (d.remainingHand && d.remainingHand.length > 0)
      ? d.remainingHand.map((v) => miniStoneChip(v, spells)).join('')
      : '<span class="muted">已全部施放清空</span>';
    return `
      <div class="ab-sum-row ${alive ? '' : 'dead'}">
        <div class="ab-sum-left">
          <div class="ab-sum-head">
            <b>${esc(d.name)}</b>
            <span class="ab-sum-hp ${alive ? 'ok' : 'dead'}">${alive ? `存活 ${d.hp}/6血` : '阵亡 0血'}</span>
          </div>
          <div class="ab-sum-formula">${esc(d.formula || `基础+${d.base} · 秘石+${d.secret}`)}</div>
          <div class="ab-sum-hand"><span>局末剩余法术石：</span>${handHtml}</div>
        </div>
        <div class="ab-sum-right">
          <span class="ab-sum-gain ${d.gain > 0 ? 'pos' : ''}">+${d.gain} 分</span>
          <span class="score-badge">总 ${d.total}/${targetScore}</span>
        </div>
      </div>
    `;
  }).join('');

  const secretsHtml = (sum.allSecrets && sum.allSecrets.length > 0)
    ? `<div class="ab-sum-secrets"><span>本局 4 块秘密石全公开：</span>${sum.allSecrets.map((v) => miniStoneChip(v, spells)).join('')}</div>`
    : '';

  const secs = autoNextAt ? Math.max(1, Math.ceil((autoNextAt - Date.now()) / 1000)) : 12;
  const nextBtnHtml = showCountdown
    ? `<button type="button" class="btn btn-gold" id="ab-btn-next-round" data-countdown-btn data-countdown-at="${autoNextAt || ''}" data-countdown-label="立即进入下一小局">立即进入下一小局（${secs}）</button>`
    : '';

  return `
    <div class="ab-round-card">
      <div class="ab-round-card-head">
        <h3>第 ${sum.round} 局结算</h3>
        <span class="ab-round-reason">${esc(sum.reason)}</span>
      </div>
      <div class="ab-sum-list">${rows}</div>
      ${secretsHtml}
      ${nextBtnHtml ? `<div class="ab-sum-actions">${nextBtnHtml}</div>` : ''}
    </div>
  `;
}

function renderAbracaLogItem(item, idx, youId, spells) {
  const rnd = `R${item.round || 1}`;
  const isLatest = idx === 0;
  const isMe = Boolean(item.actorId && item.actorId === youId);
  const actorLabel = item.actorName ? `${esc(item.actorName)}${isMe ? '(我)' : ''}` : '';

  // 1) 施法成功 / 施法出包：高对比度视觉事件卡（彩色法术芯片 + 清晰掉血/回血/秘石徽章）
  if (item.spellValue && (item.outcome === 'hit' || item.outcome === 'miss')) {
    const v = item.spellValue;
    const spName = item.spellName || (spells[v] && spells[v].name) || `${v}号`;
    const isMiss = item.outcome === 'miss';

    const spellPill = isMiss
      ? `<span class="ab-vc-spell miss" style="--sc:${spellColor(v)}"><i>✕</i><b>${v}</b> ${esc(spName)}</span>`
      : `<span class="ab-vc-spell hit" style="--sc:${spellColor(v)}"><b>${v}</b> ${esc(spName)}</span>`;

    const badges = [];
    if (isMiss) {
      badges.push(`<span class="ab-vc-pill miss">${v === 1 ? '喊错反噬' : '手里没有'}</span>`);
    }
    if (item.dieResult) {
      badges.push(`<span class="ab-vc-pill die">骰 ${item.dieResult}</span>`);
    }
    if (item.secretGain) {
      badges.push('<span class="ab-vc-pill owl">偷看秘石 +1</span>');
    }
    if (Array.isArray(item.hpChanges) && item.hpChanges.length > 0) {
      for (const ch of item.hpChanges) {
        const hitMe = ch.id === youId;
        const targetNm = hitMe ? '我' : ch.name;
        if (ch.delta < 0) {
          badges.push(`<span class="ab-vc-pill ${hitMe ? 'dmg-me' : 'dmg'}">${esc(targetNm)} ${ch.delta}❤ <em>(剩${ch.hp})</em></span>`);
        } else if (ch.delta > 0) {
          badges.push(`<span class="ab-vc-pill heal">${esc(targetNm)} +${ch.delta}❤ <em>(现${ch.hp})</em></span>`);
        }
      }
    } else if (!isMiss && (v === 3 || v === 8)) {
      badges.push('<span class="ab-vc-pill mute">已满血 (6/6)</span>');
    }

    return `
      <div class="ab-vlog-card ${isMiss ? 'is-miss' : 'is-hit'} ${isMe ? 'is-me' : ''} ${isLatest ? 'is-latest' : ''}">
        <span class="ab-vc-actor ${isMe ? 'me' : ''}">${actorLabel}</span>
        ${spellPill}
        <div class="ab-vc-badges">${badges.join('')}</div>
        <span class="ab-vc-rnd">${rnd}</span>
      </div>
    `;
  }

  // 2) 结束回合 / 系统开局：弱化为轻盈单行分割提示，不抢核心施法视觉重心
  if (item.type === 'pass') {
    return `
      <div class="ab-vlog-slim pass ${isLatest ? 'is-latest' : ''}">
        <span>— ${actorLabel || esc(item.text)} 结束回合，补满 5 石 —</span>
        <em>${rnd}</em>
      </div>
    `;
  }
  if (item.type === 'round' || item.type === 'system') {
    return `
      <div class="ab-vlog-slim sys ${isLatest ? 'is-latest' : ''}">
        <span>✦ ${formatRichLogText(item.text)}</span>
        <em>${rnd}</em>
      </div>
    `;
  }

  // 3) 小局结算 / 终局结算：醒目金色总结条
  return `
    <div class="ab-vlog-summary ${isLatest ? 'is-latest' : ''}">
      <span class="ab-vc-pill gold">结算</span>
      <span class="ab-vs-txt">${formatRichLogText(item.text)}</span>
      <span class="ab-vc-rnd">${rnd}</span>
    </div>
  `;
}

export function renderAbracaScreen({ room, game, youId, logFilter = 'all' }) {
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
  else if (game.phase === 'round_end') turnEl.textContent = `第 ${game.round} 局结算 · 细看得分明细`;
  else if (isMyTurn) {
    turnEl.textContent = game.castCountThisTurn > 0
      ? `连锁中！可继续喊 ≥ ${game.chainMin} 号法术，或结束回合`
      : '轮到你！看对手石头推理，盲猜施法（1–8）';
  } else {
    turnEl.textContent = `轮到 ${active ? active.name : ''} 施法`;
  }

  // 对手席位（明牌展示对手全部法术石）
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

  // 中央舞台：小局结算卡 OR 法术书 + 魔法骰 + 常驻可筛选施法战报
  const stage = $('ab-stage');
  if (game.phase === 'round_end' && game.lastRoundSummary) {
    stage.innerHTML = renderAbracaRoundSummaryHtml(game.lastRoundSummary, spells, {
      targetScore: game.targetScore,
      showCountdown: true,
      autoNextAt: game.autoNextAt,
    });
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

    // 魔法骰子展示条（1 号古代巨龙 / 3 号甜蜜梦境 / 巨龙反噬时炫酷滚骰）
    const dieRoll = game.lastDieRoll && game.lastDieRoll.round === game.round ? game.lastDieRoll : null;
    const dieBannerHtml = dieRoll
      ? `
        <div class="ab-die-banner kind-${esc(dieRoll.kind)}">
          <div class="ab-die-face-wrap" id="ab-die-face-wrap">${dieFaceSvg(dieRoll.result)}</div>
          <div class="ab-die-info">
            <span class="ab-die-title">魔法木骰 · 掷出 <b>${dieRoll.result} 点</b></span>
            <span class="ab-die-desc">${esc(dieRoll.summary)}</span>
          </div>
        </div>
      `
      : '';

    // 常驻可筛选施法战报（支持「全部 / 仅看我 / 任意玩家」一键筛选，方便核对喊过哪些没有的！）
    const activeFilter = logFilter === 'me' ? youId : logFilter;
    const filterButtons = [
      { id: 'all', label: '全部记录' },
      { id: 'me', label: '仅看我' },
      ...opps.map((p) => ({ id: p.id, label: p.name })),
    ].map((f) => {
      const on = logFilter === f.id;
      return `<button type="button" class="ab-filter-btn ${on ? 'active' : ''}" data-ab-filter="${esc(f.id)}">${esc(f.label)}</button>`;
    }).join('');

    const filteredLogs = (activeFilter === 'all'
      ? game.log
      : game.log.filter((item) => item.actorId === activeFilter)
    ).slice(-28).reverse();

    const replayBtnHtml = game.roundHistory && game.roundHistory.length > 0
      ? `<button type="button" class="btn btn-outline small" id="ab-btn-replay-round">回看上局结算 (${game.roundHistory.length})</button>`
      : '';

    const inlineLogHtml = `
      <div class="ab-inline-log">
        <div class="ab-log-head">
          <span class="ab-log-title">施法战报</span>
          <div class="ab-filter-bar">${filterButtons}</div>
          ${replayBtnHtml}
        </div>
        <div class="ab-log-list">
          ${filteredLogs.length > 0
            ? filteredLogs.map((item, idx) => renderAbracaLogItem(item, idx, youId, spells)).join('')
            : '<div class="muted" style="padding:10px;text-align:center;">该玩家本局暂无施法记录</div>'}
        </div>
      </div>
    `;

    stage.innerHTML = `<div class="ab-spell-grid">${spellBtns}</div>${chainBar}${dieBannerHtml}${inlineLogHtml}`;

    if (dieRoll) triggerDieAnimation(dieRoll);
  }

  // 底部自己（盲石状态 + 血量 + 分数 + 猫头鹰偷看秘密石清晰面板！）
  const myHp = '❤'.repeat(me.hp) + '♡'.repeat(Math.max(0, 6 - me.hp));
  const myStones = game.phase === 'casting'
    ? Array.from({ length: me.handCount }, () => stoneBadge(0, '', true)).join('')
    : me.hand.map((s) => stoneBadge(s.value, spells[s.value].name)).join('');

  const mySecrets = game.mySecretsSeen || [];
  const secretsPanelHtml = mySecrets.length > 0
    ? `
      <div class="ab-my-secrets">
        <span class="ab-sec-lbl">猫头鹰偷看的秘密石（仅你可见 · 存活+1分/块）：</span>
        <div class="ab-sec-chips">${mySecrets.map((v) => miniStoneChip(v, spells)).join('')}</div>
      </div>
    `
    : '';

  $('ab-my-dashboard').innerHTML = `
    <div class="ab-my-meta">
      <div class="my-head">
        <span class="my-name">${esc(me.name)}（我）</span>
        <span class="score-badge">${me.score}/${game.targetScore}分</span>
        ${me.secretCount > 0 ? `<span class="badge">秘石+${me.secretCount}</span>` : ''}
      </div>
      <div class="ab-hp">${myHp} <small>(${me.hp}/6)</small></div>
    </div>
    <div class="ab-my-stones-wrap">
      <span class="muted">我面前的法术石（${me.handCount} 块，对他人可见，自己盲猜）：</span>
      <div class="ab-stones-row">${myStones || '<span class="muted">已全部施放！</span>'}</div>
    </div>
    ${secretsPanelHtml}
  `;

  renderLogDrawer(game.log, 'R', (item, idx) => renderAbracaLogItem(item, idx, youId, spells));
}
