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

function spellKey(val) {
  return ['', 'dragon', 'ghost', 'dream', 'owl', 'lightning', 'blizzard', 'fireball', 'potion'][val] || 'dragon';
}

function spellSigilSvg(val) {
  const svgs = {
    1: '<svg viewBox="0 0 48 48" width="44" height="44"><path d="M24 6c4 7 12 10 12 20a12 12 0 1 1-24 0c0-6 4-11 6-15 1 4 3 6 5 6-1-5 0-8 1-11z" fill="#fb923c" stroke="#fef08a" stroke-width="2"/><path d="M24 21c3 4 5 7 5 11a5 5 0 1 1-10 0c0-4 2-7 5-11z" fill="#fef08a"/></svg>',
    2: '<svg viewBox="0 0 48 48" width="44" height="44"><path d="M12 38V22a12 12 0 0 1 24 0v16l-5-4-4 4-3-4-3 4-4-4-5 4z" fill="#c084fc" stroke="#f5d0fe" stroke-width="2"/><circle cx="19" cy="21" r="2.6" fill="#1e1b4b"/><circle cx="29" cy="21" r="2.6" fill="#1e1b4b"/></svg>',
    3: '<svg viewBox="0 0 48 48" width="44" height="44"><path d="M31 11a14 14 0 1 0 6 24 11 11 0 1 1-6-24z" fill="#f9a8d4" stroke="#fdf2f8" stroke-width="1.8"/><path d="M35 12l1.6 3.8 3.9 1.6-3.9 1.5L35 22.8l-1.5-3.9-3.9-1.5 3.9-1.6z" fill="#fde047"/></svg>',
    4: '<svg viewBox="0 0 48 48" width="44" height="44"><path d="M13 14l5 5h12l5-5v16a11 11 0 0 1-22 0V14z" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.8"/><circle cx="19" cy="24" r="4.2" fill="#fffbeb"/><circle cx="29" cy="24" r="4.2" fill="#fffbeb"/><circle cx="19" cy="24" r="2" fill="#1e1b4b"/><circle cx="29" cy="24" r="2" fill="#1e1b4b"/><path d="M24 27l-2.6 4h5.2z" fill="#b45309"/></svg>',
    5: '<svg viewBox="0 0 48 48" width="44" height="44"><path d="M27 5L12 26h10l-3 17 17-23H25z" fill="#93c5fd" stroke="#eff6ff" stroke-width="2" stroke-linejoin="round"/></svg>',
    6: '<svg viewBox="0 0 48 48" width="44" height="44"><g stroke="#a5f3fc" stroke-width="2.5" stroke-linecap="round"><line x1="24" y1="6" x2="24" y2="42"/><line x1="8" y1="15" x2="40" y2="33"/><line x1="40" y1="15" x2="8" y2="33"/><path d="M20 10l4 4 4-4M20 38l4-4 4 4M11 20l4-2-1-4M37 28l-4 2 1 4M37 20l-4-2 1-4M11 28l4 2-1 4" fill="none"/></g><circle cx="24" cy="24" r="3.5" fill="#ecfeff"/></svg>',
    7: '<svg viewBox="0 0 48 48" width="44" height="44"><circle cx="25" cy="26" r="12" fill="#f97316" stroke="#fde047" stroke-width="2.2"/><path d="M16 18c-3-4-2-9 2-11 0 4 3 6 7 6 5-5 10-4 12 2-3 0-5 2-6 5" fill="#fb923c"/><circle cx="26" cy="27" r="6" fill="#fef08a"/></svg>',
    8: '<svg viewBox="0 0 48 48" width="44" height="44"><path d="M19 8h10v4h-2v6l9 13a6 6 0 0 1-5 9H17a6 6 0 0 1-5-9l9-13v-6h-2V8z" fill="#34d399" stroke="#d1fae5" stroke-width="2"/><path d="M15 31h18l2 3a4 4 0 0 1-3 5H16a4 4 0 0 1-3-5l2-3z" fill="#a7f3d0"/><circle cx="22" cy="28" r="1.8" fill="#ecfdf5"/><circle cx="27" cy="24" r="1.4" fill="#ecfdf5"/></svg>',
  };
  return svgs[val] || svgs[1];
}

let lastVfxRoomKey = '';
let lastVfxLogId = 0;
let vfxClearTimer = null;

function buildHitEffectMarkup(val) {
  const k = spellKey(val);
  if (k === 'lightning') {
    return `
      <div class="ab-vfx-fx fx-lightning">
        <svg class="ab-bolt left" viewBox="0 0 220 80" preserveAspectRatio="none"><polyline points="220,40 165,24 140,46 90,18 60,44 0,34" fill="none" stroke="#93c5fd" stroke-width="5" stroke-linejoin="round"/><polyline points="220,40 165,24 140,46 90,18 60,44 0,34" fill="none" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/></svg>
        <svg class="ab-bolt right" viewBox="0 0 220 80" preserveAspectRatio="none"><polyline points="0,40 55,22 82,48 134,16 164,45 220,35" fill="none" stroke="#93c5fd" stroke-width="5" stroke-linejoin="round"/><polyline points="0,40 55,22 82,48 134,16 164,45 220,35" fill="none" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/></svg>
      </div>
    `;
  }
  if (k === 'fireball') {
    return `
      <div class="ab-vfx-fx fx-fireball">
        <div class="ab-fire-meteor"></div>
        <div class="ab-fire-burst"></div>
        ${Array.from({ length: 8 }, (_, i) => `<i class="ab-spark" style="--a:${i * 45}deg;--d:${58 + (i % 3) * 20}px"></i>`).join('')}
      </div>
    `;
  }
  if (k === 'blizzard') {
    return `
      <div class="ab-vfx-fx fx-blizzard">
        <div class="ab-ice-ring"></div>
        ${Array.from({ length: 10 }, (_, i) => `<i class="ab-flake" style="--y:${-48 + i * 11}px;--dl:${(i % 5) * 0.06}s">❄</i>`).join('')}
      </div>
    `;
  }
  if (k === 'dragon') {
    return `
      <div class="ab-vfx-fx fx-dragon">
        <div class="ab-dragon-ring r1"></div>
        <div class="ab-dragon-ring r2"></div>
        ${Array.from({ length: 10 }, (_, i) => `<i class="ab-spark hot" style="--a:${i * 36}deg;--d:${76 + (i % 2) * 24}px"></i>`).join('')}
      </div>
    `;
  }
  if (k === 'ghost') {
    return `
      <div class="ab-vfx-fx fx-ghost">
        <div class="ab-ghost-ring"></div>
        ${Array.from({ length: 8 }, (_, i) => `<i class="ab-wisp" style="--a:${i * 45}deg"></i>`).join('')}
      </div>
    `;
  }
  if (k === 'dream' || k === 'potion') {
    return `
      <div class="ab-vfx-fx fx-${k}">
        <div class="ab-heal-ring"></div>
        ${Array.from({ length: 8 }, (_, i) => `<i class="ab-bubble" style="--x:${-68 + i * 20}px;--dl:${(i % 4) * 0.09}s">${k === 'dream' ? '✦' : '●'}</i>`).join('')}
      </div>
    `;
  }
  return `
    <div class="ab-vfx-fx fx-owl">
      <div class="ab-owl-scan"></div>
      <div class="ab-owl-stone">? 秘石+1</div>
    </div>
  `;
}

function triggerSpellCastVfx(item, youId, spells) {
  const layer = $('ab-vfx-layer');
  if (!layer || !item || !item.spellValue) return;

  const v = item.spellValue;
  const sc = spellColor(v);
  const spName = item.spellName || (spells[v] && spells[v].name) || `${v}号`;
  const isMe = Boolean(item.actorId && item.actorId === youId);
  const actorLabel = `${item.actorName || ''}${isMe ? '(我)' : ''}`;
  const isMiss = item.outcome === 'miss';

  // 构建战果浮标胶囊
  const pills = [];
  if (item.dieResult) pills.push(`<span class="ab-vc-pill die">骰 ${item.dieResult}</span>`);
  if (item.secretGain) pills.push('<span class="ab-vc-pill owl">偷看秘石 +1</span>');
  if (Array.isArray(item.hpChanges) && item.hpChanges.length > 0) {
    for (const ch of item.hpChanges) {
      const hitMe = ch.id === youId;
      const tName = hitMe ? '我' : ch.name;
      if (ch.delta < 0) pills.push(`<span class="ab-vc-pill ${hitMe ? 'dmg-me' : 'dmg'}">${esc(tName)} ${ch.delta}❤</span>`);
      else if (ch.delta > 0) pills.push(`<span class="ab-vc-pill heal">${esc(tName)} +${ch.delta}❤</span>`);
    }
  } else if (!isMiss && (v === 3 || v === 8)) {
    pills.push('<span class="ab-vc-pill mute">已满血</span>');
  }

  const cardInner = `
    <div class="ab-vfx-cnum">${v}</div>
    <div class="ab-vfx-csigil">${spellSigilSvg(v)}</div>
    <div class="ab-vfx-cname">${esc(spName)}</div>
  `;

  if (vfxClearTimer) {
    clearTimeout(vfxClearTimer);
    vfxClearTimer = null;
  }

  if (isMiss) {
    const shards = Array.from({ length: 10 }, (_, i) => {
      const angle = (i * 36) + 12;
      const dist = 70 + (i % 3) * 28;
      const rot = (i % 2 === 0 ? 1 : -1) * (120 + i * 24);
      return `<i class="ab-shard" style="--a:${angle}deg;--d:${dist}px;--r:${rot}deg"></i>`;
    }).join('');

    layer.innerHTML = `
      <div class="ab-vfx-stage is-miss" style="--sc:${sc}">
        <div class="ab-vfx-backfire"></div>
        <div class="ab-vfx-shatter-wrap">
          <div class="ab-vfx-card ab-vfx-half left">${cardInner}</div>
          <div class="ab-vfx-card ab-vfx-half right">${cardInner}</div>
          <svg class="ab-crack-svg" viewBox="0 0 120 160" aria-hidden="true">
            <polyline points="68,0 56,34 72,62 48,96 64,126 52,160" fill="none" stroke="#fecdd3" stroke-width="4" stroke-linejoin="round"/>
            <polyline points="68,0 56,34 72,62 48,96 64,126 52,160" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
          </svg>
          ${shards}
        </div>
        <div class="ab-vfx-banner miss">
          <span class="ab-vfx-actor">${esc(actorLabel)} 喊「${v} ${esc(spName)}」出包！</span>
          <span class="ab-vfx-pills">${pills.join('')}</span>
        </div>
      </div>
    `;
  } else {
    layer.innerHTML = `
      <div class="ab-vfx-stage is-hit fx-${spellKey(v)}" style="--sc:${sc}">
        <div class="ab-vfx-wave"></div>
        <div class="ab-vfx-wave w2"></div>
        ${buildHitEffectMarkup(v)}
        <div class="ab-vfx-card hit">
          ${cardInner}
          <span class="ab-vfx-ribbon">✦ 施法命中</span>
        </div>
        <div class="ab-vfx-banner hit">
          <span class="ab-vfx-actor">${esc(actorLabel)} 施放「${v} ${esc(spName)}」</span>
          <span class="ab-vfx-pills">${pills.join('')}</span>
        </div>
      </div>
    `;
  }

  // 联动棋盘上受击/回血玩家卡片抖动与发光
  if (Array.isArray(item.hpChanges)) {
    for (const ch of item.hpChanges) {
      const targetEl = ch.id === youId
        ? $('ab-my-dashboard')
        : document.querySelector(`.ab-opp-card[data-ab-pid="${ch.id}"]`);
      if (!targetEl) continue;
      const cls = ch.delta < 0 ? 'ab-card-damaged' : 'ab-card-healed';
      targetEl.classList.remove('ab-card-damaged', 'ab-card-healed');
      void targetEl.offsetWidth;
      targetEl.classList.add(cls);
      setTimeout(() => targetEl.classList.remove(cls), 950);
    }
  }

  vfxClearTimer = setTimeout(() => {
    if (layer) layer.innerHTML = '';
    vfxClearTimer = null;
  }, 1950);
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
      <div class="ab-opp-card ${isAct ? 'active-turn' : ''}" data-ab-pid="${esc(p.id)}">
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
      ? `<button type="button" class="btn btn-outline small" id="ab-btn-replay-round">回看各局结算 (${game.roundHistory.length})</button>`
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

  const myStonesLabel = game.phase === 'casting'
    ? `我面前的法术石（${me.handCount} 块，对他人可见，自己盲猜）：`
    : `终局亮牌 · 我最后剩下的法术石（${me.hand.length} 块）：`;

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
      <span class="muted">${myStonesLabel}</span>
      <div class="ab-stones-row">${myStones || '<span class="muted">已全部施放！</span>'}</div>
    </div>
    ${secretsPanelHtml}
  `;

  renderLogDrawer(game.log, 'R', (item, idx) => renderAbracaLogItem(item, idx, youId, spells));

  // 检测最新施法记录并触发动态出牌/特效/毁牌动画
  const roomKey = `${room.code}_${game.startedAt || ''}`;
  const latestLog = game.log && game.log.length > 0 ? game.log[game.log.length - 1] : null;
  const latestCast = (game.log || []).slice().reverse().find((it) => it && it.spellValue && (it.outcome === 'hit' || it.outcome === 'miss'));
  if (roomKey !== lastVfxRoomKey) {
    lastVfxRoomKey = roomKey;
    const isFresh = latestCast && latestCast.at && (Date.now() - latestCast.at < 2500);
    lastVfxLogId = isFresh ? (latestCast.id - 1) : (latestLog ? latestLog.id : 0);
  }
  if (latestCast && latestCast.id > lastVfxLogId) {
    lastVfxLogId = latestCast.id;
    triggerSpellCastVfx(latestCast, youId, spells);
  }
}
