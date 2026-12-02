// audio.js — GRAZE LINE. One job: all sound, synthesised, no files.
// WebAudio oscillators + a seeded noise buffer (mulberry32, fixed seed —
// never Math.random). Nothing here touches game state; the game calls
// named events and this module turns them into sound. Mute is a flag the
// HUD button and the M key both flip. AudioContext is created lazily on
// the first user gesture so headless runs stay silent and error-free.
import { mulberry32 } from './rng.js';

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.bassTimer = 0;
    this.bassStep = 0;
    this.noiseBuf = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Seeded noise buffer for the death boom — deterministic bytes.
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      const rnd = mulberry32(20261202);
      for (let i = 0; i < len; i += 1) data[i] = rnd() * 2 - 1;
    } catch (err) {
      this.ctx = null;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol || 0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (err) {
      // Sound is garnish; a failed blip never fails the game.
    }
  }

  noise(dur, vol) {
    if (!this.ctx || this.muted || !this.noiseBuf) return;
    try {
      const t0 = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      const filt = this.ctx.createBiquadFilter();
      src.buffer = this.noiseBuf;
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(2400, t0);
      filt.frequency.exponentialRampToValueAtTime(120, t0 + dur);
      gain.gain.setValueAtTime(vol || 0.3, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch (err) {
      // Sound is garnish; a failed boom never fails the game.
    }
  }
}

// Named game events. Pitch rises with the graze streak so the player
// hears the chain climbing — the streak is audible, not just visible.
AudioSys.prototype.graze = function graze(streak) {
  const base = 660 + Math.min(streak, 40) * 18;
  this.tone(base, 0.06, 'sine', 0.07);
};

AudioSys.prototype.cashIn = function cashIn() {
  this.tone(220, 0.5, 'sawtooth', 0.16, 1760);
  this.tone(440, 0.4, 'sine', 0.1, 880);
};

AudioSys.prototype.death = function death() {
  this.noise(0.7, 0.35);
  this.tone(160, 0.6, 'sawtooth', 0.2, 40);
};

AudioSys.prototype.shieldBreak = function shieldBreak() {
  this.tone(1200, 0.25, 'triangle', 0.18, 300);
  this.noise(0.25, 0.18);
};

AudioSys.prototype.draft = function draft() {
  this.tone(523, 0.12, 'sine', 0.12);
  this.tone(784, 0.2, 'sine', 0.12);
};

AudioSys.prototype.bossHit = function bossHit() {
  this.tone(180, 0.12, 'square', 0.1, 90);
};

AudioSys.prototype.waveClear = function waveClear() {
  this.tone(392, 0.1, 'sine', 0.1);
  this.tone(587, 0.16, 'sine', 0.1);
  this.tone(784, 0.24, 'sine', 0.1);
};

AudioSys.prototype.gameOver = function gameOver() {
  this.tone(392, 0.3, 'sine', 0.12, 196);
  this.tone(311, 0.4, 'sine', 0.12, 155);
  this.tone(233, 0.7, 'sine', 0.12, 116);
};

// A slow bass pulse that the main loop drives with game time. Two notes
// alternating, low and quiet — a heartbeat under the curtain.
AudioSys.prototype.bass = function bass(t) {
  if (!this.ctx || this.muted) return;
  const step = Math.floor(t * 2);
  if (step === this.bassStep) return;
  this.bassStep = step;
  this.tone(step % 2 === 0 ? 55 : 82.4, 0.4, 'triangle', 0.09);
};
