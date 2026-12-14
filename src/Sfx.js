// Sfx.js
// Sound effects, made from simple tones and noise in code, so there are no sound files yet.
// Later these can be swapped for real recordings.

class Sfx {
  constructor(scene) {
    this.scene = scene;
    this.lastPlayed = {};
  }

  get context() {
    const sound = this.scene.sound;
    return sound && sound.context ? sound.context : null; // null when Web Audio isn't available
  }

  // Plays a named effect. `amount` (0 to 1) changes it a little, e.g. how hard the ball was hit.
  play(name, amount = 1) {
    const ctx = this.context;
    if (!ctx || Save.isMuted() || ctx.state !== 'running') return;

    // Don't stack the same sound many times in a few milliseconds (e.g. lots of tiny bounces).
    const now = ctx.currentTime;
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < 0.06) return;
    this.lastPlayed[name] = now;

    switch (name) {
      case 'swing':
        this.noise(now, 0.12, 0.25 + 0.35 * amount, 1800, 6000);
        this.tone(now, 'triangle', 900 + 500 * amount, 300, 0.08, 0.25);
        break;
      case 'bounce':
        this.tone(now, 'sine', 220 + 180 * amount, 120, 0.06, 0.15 + 0.35 * amount);
        break;
      case 'jump':
        this.tone(now, 'square', 330, 660, 0.09, 0.08);
        break;
      case 'switch':
        this.tone(now, 'square', 660, 660, 0.08, 0.12);
        this.tone(now + 0.09, 'square', 990, 990, 0.12, 0.12);
        break;
      case 'door':
        this.noise(now, 0.4, 0.2, 200, 800);
        break;
      case 'out':
        this.tone(now, 'sawtooth', 400, 90, 0.45, 0.15);
        break;
      case 'cup':
        this.tone(now, 'sine', 180, 120, 0.12, 0.5); // the rattle in the cup
        [523, 659, 784, 1047].forEach((f, i) => this.tone(now + 0.15 + i * 0.1, 'triangle', f, f, 0.18, 0.25));
        break;
      case 'select':
        this.tone(now, 'square', 520, 520, 0.05, 0.1);
        break;
      default:
        break;
    }
  }

  // A tone that slides from one pitch to another and fades out.
  tone(start, type, fromHz, toHz, seconds, volume) {
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  // A short burst of filtered noise (whooshes and thuds).
  noise(start, seconds, volume, lowHz, highHz) {
    const ctx = this.context;
    const length = Math.ceil(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(highHz, start);
    filter.frequency.exponentialRampToValueAtTime(lowHz, start + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(start);
  }
}
