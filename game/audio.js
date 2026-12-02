// Lumen Drift — synthesized sound effects. No audio files: every sound is
// built with the Web Audio API so the game loads nothing over the network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create the audio context on the first user gesture (browsers require it). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** One short oscillator blip with a pitch slide and a quick fade. */
  blip(freqFrom, freqTo, seconds, type, gain) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** A catch: a bright two-note chirp that climbs with the combo. */
  catch(combo) {
    const base = 520 + Math.min(combo, 5) * 70;
    this.blip(base, base * 1.6, 0.12, 'sine', 0.16);
    window.setTimeout(() => this.blip(base * 1.5, base * 2.1, 0.1, 'sine', 0.1), 45);
  }

  /** A prism: a sparkling arpeggio. */
  prism() {
    [880, 1108, 1318, 1760].forEach((f, i) => {
      window.setTimeout(() => this.blip(f, f * 1.05, 0.14, 'triangle', 0.12), i * 55);
    });
  }

  /** A hit: a low thud plus a noise-ish saw drop. */
  hit() {
    this.blip(220, 55, 0.28, 'sawtooth', 0.2);
    this.blip(110, 40, 0.32, 'square', 0.12);
  }

  /** A near-miss dare: a quick airy whoosh. */
  dare() {
    this.blip(1400, 2400, 0.09, 'sine', 0.07);
  }

  /** A new wave: a rising chime. */
  wave() {
    [392, 523, 659].forEach((f, i) => {
      window.setTimeout(() => this.blip(f, f, 0.16, 'triangle', 0.11), i * 70);
    });
  }

  /** Game over: a slow descending line. */
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => {
      window.setTimeout(() => this.blip(f, f * 0.94, 0.3, 'triangle', 0.13), i * 160);
    });
  }
}
