// Sound made in the browser: surge near the surface, the crackle of a living reef, a low
// rumble that deepens, and near silence in the trench. Every level glides; nothing switches.

import { U } from '../core/shading.js';
import { smoothstep, clamp } from '../core/rng.js';
import { waterAt, makeWater } from '../world/geography.js';

export class Sound {
  constructor(app) {
    this.app = app;
    this.ctx = null;
    this.water = makeWater();
    this.nextClick = 0;
  }

  /** Must be called from a user gesture. Failing quietly is fine: the dive works without sound. */
  start() {
    if (this.ctx) { this.ctx.resume?.().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      const master = (this.master = ctx.createGain());
      master.gain.value = 0;
      const muffle = (this.muffle = ctx.createBiquadFilter());
      muffle.type = 'lowpass'; muffle.frequency.value = 9000;
      muffle.connect(master); master.connect(ctx.destination);

      // One looping noise source feeds every water layer.
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.985 * b0 + 0.15 * w; d[i] = w * 0.35 + b0 * 0.9; }
      this.noiseBuf = buf;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true; src.start();
      const layer = (type, freq, q) => {
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(muffle);
        return { f, g };
      };
      this.surge = layer('bandpass', 300, 0.5);
      this.rumble = layer('lowpass', 140, 0.3);
      this.fizz = layer('highpass', 3200, 0.3);
      this.motion = layer('bandpass', 620, 0.7);

      // A very low, slow pair of tones for deep water.
      const drone = (this.drone = ctx.createGain());
      drone.gain.value = 0; drone.connect(muffle);
      for (const [hz, det] of [[41.2, 0], [61.9, 4], [82.6, -5]]) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz; o.detune.value = det;
        const g = ctx.createGain(); g.gain.value = hz < 50 ? 0.5 : 0.22;
        o.connect(g); g.connect(drone); o.start();
      }
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.045;
      const lg = ctx.createGain(); lg.gain.value = 0.25;
      lfo.connect(lg); lg.connect(drone.gain); lfo.start();

      this.clicks = ctx.createGain(); this.clicks.gain.value = 0.5; this.clicks.connect(muffle);
      this.setVolume(app_volume(this.app));
      addEventListener('pointerdown', () => this.ctx?.resume?.().catch(() => {}), { passive: true });
    } catch {
      this.ctx = null;
    }
  }

  setVolume(v) {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(v * v * 0.9, this.ctx.currentTime, 0.25);
  }

  /** A soft confirmation tone. kind: 0 select, 1 inhabit, 2 lamp */
  blip(kind = 0) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    const f = [392, 294, 523][kind] ?? 392;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.35);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.5);
    o.connect(g); g.connect(this.muffle);
    o.start(t); o.stop(t + 0.55);
  }

  _crackle(t) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600 + Math.random() * 4200; f.Q.value = 3;
    const g = ctx.createGain();
    const a = 0.03 + Math.random() * 0.1;
    g.gain.setValueAtTime(a, t);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 0.012 + Math.random() * 0.02);
    s.connect(f); f.connect(g); g.connect(this.clicks);
    s.start(t, Math.random() * 3.5, 0.05);
  }

  update(dt) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const app = this.app, t = ctx.currentTime;
    const p = app.rig.pos;
    const depth = Math.max(0, -p.y);
    const w = waterAt(p.x, p.y, p.z, this.water);
    const k = 0.35; // seconds: how slowly levels follow the visitor
    const set = (param, v) => param.setTargetAtTime(v, t, k);
    const near = Math.exp(-depth / 22);
    // The swell that moves the kelp also shapes the surge.
    const sw = U.uSwell.value;
    const ph = sw.w * U.uTime.value - (sw.x * p.x + sw.y * p.z) * 0.05;
    set(this.surge.g.gain, near * (0.1 + 0.07 * Math.sin(ph)));
    set(this.fizz.g.gain, 0.012 * Math.exp(-depth / 9));
    set(this.rumble.g.gain, 0.16 * (0.35 + 0.65 * Math.exp(-depth / 900)) * (1 - 0.55 * smoothstep(6000, 10500, depth)));
    set(this.rumble.f.frequency, 60 + 130 * Math.exp(-depth / 500));
    set(this.motion.g.gain, clamp(app.rig.speed / 40, 0, 1) * 0.22 + clamp(app.rig.speed / 4, 0, 1) * 0.03);
    set(this.motion.f.frequency, 420 + clamp(app.rig.speed, 0, 60) * 22);
    set(this.drone.gain, 0.05 * smoothstep(500, 2600, depth) * (1 - 0.5 * smoothstep(6500, 10500, depth)));
    set(this.muffle.frequency, 2400 + 6600 * Math.exp(-depth / 160));
    // Reef crackle: dense on the shelf, gone in open water.
    const reef = w.coastal * Math.exp(-depth / 45);
    if (reef > 0.02) {
      if (this.nextClick < t) this.nextClick = t;
      while (this.nextClick < t + 0.12) {
        this._crackle(this.nextClick);
        this.nextClick += (0.04 + Math.random() * 0.22) / reef;
      }
    }
  }
}

function app_volume(app) { return app.settings.volume; }
