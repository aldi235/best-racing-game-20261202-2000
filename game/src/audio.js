// Tiny WebAudio engine hum and event blips, generated in code: no audio
// files, nothing loaded. Starts on the first user gesture; M mutes.

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureStarted() {
    if (this.ctx || this.muted) return;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.osc = this.ctx.createOscillator();
      this.osc.type = 'sawtooth';
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 420;
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;
      this.osc.connect(this.filter).connect(this.gain).connect(this.ctx.destination);
      this.osc.start();
    } catch (err) {
      this.ctx = null;
    }
  }

  setEngine(speedRatio, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.osc.frequency.setTargetAtTime(58 + speedRatio * 190 + (boosting ? 34 : 0), t, 0.05);
    this.filter.frequency.setTargetAtTime(360 + speedRatio * 900, t, 0.08);
    this.gain.gain.setTargetAtTime(this.muted ? 0 : 0.028 + speedRatio * 0.03, t, 0.09);
  }

  silence() {
    if (this.ctx) this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }

  blip(freq, seconds = 0.16) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + seconds);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.silence();
    return this.muted;
  }
}
