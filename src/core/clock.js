// One simulation clock drives every animation, inside and outside the animals.
// Real time keeps running for the camera so the visitor can still look around while paused.

export const SPEEDS = [0.1, 0.25, 0.5, 1, 2, 4, 8, 16];

export class SimClock {
  constructor() {
    this.time = 0; // seconds of simulated time since the dive began
    this.startHour = 10.6; // time of day when time = 0
    this.scale = 1;
    this.paused = false;
    this.dt = 0; // simulated seconds this frame
    this.realDt = 0;
    this.real = 0;
  }

  get effectiveScale() {
    return this.paused ? 0 : this.scale;
  }

  /** Time of day in hours, 0..24. */
  get hours() {
    return (((this.startHour + this.time / 3600) % 24) + 24) % 24;
  }

  tick(realDt) {
    this.realDt = realDt;
    this.real += realDt;
    this.dt = realDt * this.effectiveScale;
    this.time += this.dt;
  }

  setScale(s) {
    this.scale = s;
  }

  faster() {
    const i = SPEEDS.findIndex((s) => s >= this.scale - 1e-6);
    this.scale = SPEEDS[Math.min(SPEEDS.length - 1, (i < 0 ? SPEEDS.length - 1 : i) + 1)];
    this.paused = false;
  }

  slower() {
    const i = SPEEDS.findIndex((s) => s >= this.scale - 1e-6);
    this.scale = SPEEDS[Math.max(0, (i < 0 ? SPEEDS.length - 1 : i) - 1)];
    this.paused = false;
  }

  realTime() {
    this.scale = 1;
    this.paused = false;
  }

  label() {
    if (this.paused) return 'Paused';
    if (Math.abs(this.scale - 1) < 1e-6) return 'Real time';
    return this.scale < 1 ? `${this.scale}× slow` : `${this.scale}× fast`;
  }

  hourLabel() {
    const h = this.hours;
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
}
