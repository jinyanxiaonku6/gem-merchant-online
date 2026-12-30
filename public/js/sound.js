'use strict';

class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur = 0.08, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  glide(freqStart, freqEnd, dur = 0.18, type = 'sawtooth', gainPeak = 0.09, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur = 0.12, gainPeak = 0.06, cutoff = 900, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  chip() {
    this.tone(820, 0.06, 'sine', 0.06);
    this.tone(1240, 0.05, 'triangle', 0.04, 0.03);
  }

  buy() {
    this.tone(523.25, 0.11, 'triangle', 0.08, 0);
    this.tone(659.25, 0.11, 'triangle', 0.08, 0.06);
    this.tone(783.99, 0.16, 'triangle', 0.09, 0.12);
  }

  reserve() {
    this.tone(440, 0.09, 'sine', 0.07, 0);
    this.tone(554.37, 0.12, 'sine', 0.07, 0.06);
  }

  noble() {
    this.tone(523.25, 0.22, 'triangle', 0.08, 0);
    this.tone(659.25, 0.22, 'triangle', 0.08, 0.09);
    this.tone(783.99, 0.22, 'triangle', 0.09, 0.18);
    this.tone(1046.5, 0.38, 'sine', 0.09, 0.27);
  }

  yourTurn() {
    this.tone(660, 0.12, 'sine', 0.06, 0);
    this.tone(880, 0.16, 'sine', 0.06, 0.1);
  }

  dice() {
    this.tone(420, 0.045, 'square', 0.04, 0);
    this.tone(540, 0.045, 'square', 0.04, 0.07);
    this.tone(620, 0.045, 'square', 0.04, 0.14);
    this.tone(490, 0.05, 'square', 0.04, 0.22);
    this.tone(760, 0.14, 'triangle', 0.08, 0.34);
  }

  // 自己挨打掉血：低沉重击 + 闷响下坠（有明显受击痛感）
  hitSelf() {
    this.glide(165, 52, 0.24, 'triangle', 0.14, 0);
    this.glide(230, 88, 0.18, 'sawtooth', 0.07, 0.01);
    this.noise(0.14, 0.08, 520, 0);
  }

  // 自己出包自爆：法术哑火滋啦 + 滑稽爆裂闷响
  selfBoom() {
    this.glide(380, 140, 0.11, 'square', 0.05, 0);
    this.glide(190, 48, 0.28, 'sawtooth', 0.09, 0.08);
    this.noise(0.22, 0.09, 780, 0.07);
  }

  // 对手掉血（打中别人或别人自爆）：爽脆电击命中 + 亮音反馈
  hitOpponent() {
    this.glide(620, 260, 0.13, 'triangle', 0.09, 0);
    this.tone(880, 0.09, 'sine', 0.07, 0.05);
    this.noise(0.08, 0.045, 1600, 0.01);
  }

  // 回血：轻盈上扬治愈晶铃
  heal() {
    this.tone(523.25, 0.11, 'sine', 0.06, 0);
    this.tone(659.25, 0.12, 'sine', 0.06, 0.07);
    this.tone(880, 0.16, 'sine', 0.07, 0.14);
    this.tone(1046.5, 0.22, 'triangle', 0.06, 0.21);
  }

  // 猫头鹰偷看秘密石：神秘空灵双音
  owl() {
    this.tone(440, 0.14, 'triangle', 0.06, 0);
    this.tone(622.25, 0.22, 'sine', 0.07, 0.1);
  }

  error() {
    this.tone(210, 0.14, 'sawtooth', 0.04, 0);
  }
}

export const sound = new SoundFX();
