// Synthesised sound: every effect and the ambient pad are built with WebAudio
// oscillators, so the game ships no audio files. Sound starts on the first
// user gesture, as browsers require, and M mutes it.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientNodes = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, { type = 'sine', duration = 0.2, volume = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  noise({ duration = 0.15, volume = 0.12, filterFreq = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t0);
  }

  // A slow two-chord pad under everything, quiet enough to forget.
  startAmbient() {
    if (!this.ctx || this.ambientNodes) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    gain.connect(this.master);
    const notes = [110, 164.8, 220, 261.6];
    const oscs = notes.map((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.037;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = freq * 0.004;
      lfo.connect(lfoGain).connect(osc.frequency);
      osc.connect(gain);
      osc.start();
      lfo.start();
      return osc;
    });
    this.ambientNodes = { gain, oscs };
  }

  step(deadEndNear) {
    this.noise({ duration: 0.07, volume: 0.05, filterFreq: deadEndNear ? 500 : 1100 });
    if (deadEndNear) this.tone(196, { type: 'sine', duration: 0.18, volume: 0.05 });
  }

  bump() {
    this.tone(90, { type: 'triangle', duration: 0.1, volume: 0.12, slideTo: 60 });
  }

  star() {
    this.tone(1318, { duration: 0.16, volume: 0.14 });
    this.tone(1975, { duration: 0.24, volume: 0.1, delay: 0.06 });
  }

  key() {
    [880, 1174, 1568].forEach((freq, i) => this.tone(freq, { type: 'triangle', duration: 0.22, volume: 0.14, delay: i * 0.07 }));
  }

  gate() {
    this.noise({ duration: 0.5, volume: 0.16, filterFreq: 420 });
    this.tone(146, { type: 'sawtooth', duration: 0.5, volume: 0.06, slideTo: 98 });
    this.tone(587, { duration: 0.4, volume: 0.1, delay: 0.32 });
  }

  portal() {
    this.tone(392, { duration: 0.45, volume: 0.14, slideTo: 1568 });
    this.tone(1568, { duration: 0.4, volume: 0.08, slideTo: 523, delay: 0.18 });
  }

  wispHit() {
    this.tone(740, { type: 'sawtooth', duration: 0.35, volume: 0.1, slideTo: 185 });
    this.noise({ duration: 0.3, volume: 0.1, filterFreq: 2400 });
  }

  levelClear() {
    [523, 659, 784, 1046, 1318].forEach((freq, i) =>
      this.tone(freq, { type: 'triangle', duration: 0.5, volume: 0.15, delay: i * 0.11 }));
  }

  lanternOut() {
    this.tone(440, { duration: 0.9, volume: 0.14, slideTo: 110 });
  }

  flare() {
    this.noise({ duration: 0.55, volume: 0.16, filterFreq: 3200 });
    this.tone(523, { type: 'sine', duration: 0.6, volume: 0.12, slideTo: 2093 });
    this.tone(2093, { type: 'sine', duration: 0.5, volume: 0.07, delay: 0.12, slideTo: 1046 });
  }

  heartbeat() {
    this.tone(58, { type: 'sine', duration: 0.16, volume: 0.22, slideTo: 44 });
    this.tone(52, { type: 'sine', duration: 0.14, volume: 0.16, delay: 0.19, slideTo: 40 });
  }

  uiClick() {
    this.tone(988, { type: 'triangle', duration: 0.09, volume: 0.08 });
  }
}
