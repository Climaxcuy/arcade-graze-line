// Synthesised sound for GRAZE LINE — WebAudio only, no audio files.
// Every sound is built from oscillators and filtered noise at run time,
// so the game loads nothing over the network and works offline.

// Notes of a small acid line, in Hz, for the bass sequencer.
const BASS_LINE = [55.0, 55.0, 65.41, 49.0, 55.0, 73.42, 65.41, 49.0];
const HAT_TICK = 0.03;

export function createAudio() {
  const audio = {
    ctx: null, master: null, musicGain: null, sfxGain: null,
    muted: false, musicOn: false, step: 0, nextStepTime: 0,
    chargeHum: null, chargeHumGain: null,
  };

  // Lazily create the context on first user gesture (browser rule).
  audio.ensure = function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(audio.ctx.destination);
      audio.musicGain = audio.ctx.createGain();
      audio.musicGain.gain.value = 0.16;
      audio.musicGain.connect(audio.master);
      audio.sfxGain = audio.ctx.createGain();
      audio.sfxGain.gain.value = 0.9;
      audio.sfxGain.connect(audio.master);
      return true;
    } catch (err) { return false; }
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  function blip(freq, dur, type, vol, slideTo) {
    if (!audio.ctx) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(audio.sfxGain);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!audio.ctx) return;
    const t = audio.ctx.currentTime;
    const len = Math.floor(audio.ctx.sampleRate * dur);
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filt = audio.ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = filterFreq || 1200;
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt); filt.connect(g); g.connect(audio.sfxGain);
    src.start(t);
  }

  audio.graze = function graze() { blip(1320, 0.05, 'sine', 0.12, 1760); };
  audio.shoot = function shoot() { blip(880, 0.04, 'square', 0.06, 660); };
  audio.chargeFull = function chargeFull() { blip(523, 0.12, 'sine', 0.2, 1046); blip(784, 0.18, 'sine', 0.15, 1568); };
  audio.cashIn = function cashIn() {
    blip(392, 0.1, 'sawtooth', 0.2, 784);
    blip(523, 0.12, 'sawtooth', 0.18, 1046);
    blip(659, 0.2, 'sawtooth', 0.18, 1318);
    noiseBurst(0.35, 0.25, 2400);
  };
  audio.hit = function hit() { noiseBurst(0.5, 0.4, 900); blip(220, 0.4, 'sawtooth', 0.3, 55); };
  audio.bossAlarm = function bossAlarm() { blip(110, 0.5, 'sawtooth', 0.25, 220); blip(110, 0.5, 'sawtooth', 0.25, 220); };
  audio.pick = function pick() { blip(660, 0.08, 'triangle', 0.2, 990); blip(990, 0.12, 'triangle', 0.15, 1320); };
  audio.sectorClear = function sectorClear() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => blip(f, 0.15, 'triangle', 0.2), i * 90);
    });
  };

  // A tiny step sequencer: acid bass + hat, called from the game loop.
  audio.musicTick = function musicTick(nowMs) {
    if (!audio.ctx || audio.muted) return;
    if (nowMs < audio.nextStepTime) return;
    const stepDur = 140; // ms per 16th at ~107 BPM
    audio.nextStepTime = nowMs + stepDur;
    const s = audio.step % 16;
    const t = audio.ctx.currentTime;
    if (s % 2 === 0) {
      const freq = BASS_LINE[Math.floor(s / 2) % BASS_LINE.length];
      const osc = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      const filt = audio.ctx.createBiquadFilter();
      osc.type = 'sawtooth'; osc.frequency.value = freq;
      filt.type = 'lowpass'; filt.frequency.setValueAtTime(900, t);
      filt.frequency.exponentialRampToValueAtTime(180, t + 0.12);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(filt); filt.connect(g); g.connect(audio.musicGain);
      osc.start(t); osc.stop(t + 0.16);
    }
    if (s % 4 === 2) {
      const len = Math.floor(audio.ctx.sampleRate * HAT_TICK);
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audio.ctx.createBufferSource(); src.buffer = buf;
      const hp = audio.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000;
      const g = audio.ctx.createGain(); g.gain.value = 0.12;
      src.connect(hp); hp.connect(g); g.connect(audio.musicGain);
      src.start(t);
    }
    audio.step++;
  };

  return audio;
}
