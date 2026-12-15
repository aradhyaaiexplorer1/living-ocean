// "Show me around": a short, optional demonstration of movement, descent, staying with an
// animal, inhabiting it and its anatomy. The moment the visitor moves, it stops where it is.

import * as THREE from 'three';

const v = new THREE.Vector3();

export class Tour {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.i = -1; this.t = 0; this.stage = 0;
    this.subject = null;
    this.steps = [
      {
        text: (k) => `${k.forward} ${k.left} ${k.back} ${k.right} swim, and dragging looks around. Like this.`,
        begin: () => this._glide(6.5, 0, 0.12),
        done: () => this.app.rig.mode !== 'journey' && this.t > 3,
      },
      {
        text: (k) => `${k.down} sinks and ${k.up} rises. ${k.fast} travels faster, and Depths (${k.depth}) crosses whole zones.`,
        begin: () => this._glide(3, -4.5, -0.1),
        done: () => this.app.rig.mode !== 'journey' && this.t > 3.5,
      },
      {
        text: () => 'Click any animal to stay with it. It keeps living its own life; you match its pace.',
        begin: () => {
          const a = this._nearest('moonjelly');
          this.subject = a;
          if (a) { this.app.pendingVisit = a; this.app.rig.travelTo([a.pos.x - 1.1, a.pos.y + 0.25, a.pos.z + 1.2], null, null); }
        },
        done: () => !this.subject || (this.app.selected === this.subject && this.t > 6.5),
      },
      {
        text: (k) => `Inhabit an animal to move as it does. For a jelly, ${k.action1} pulses the bell and letting go coasts.`,
        begin: () => { if (this.subject) this.app.select(this.subject, 'inhabit'); this.pulseAt = 0.8; },
        tick: () => { if (this.subject && this.t > this.pulseAt && this.t < 6) { this.subject.act('pulse', this.app.world); this.pulseAt += 2.2; } },
        done: () => this.t > 7.5,
      },
      {
        text: () => 'Explore anatomy: slide through the layers, open a cutaway, slow one pulse and watch the water it moves.',
        begin: () => { if (this.subject) this.app.select(this.subject, 'anatomy'); this.stage = 0; },
        tick: () => {
          const a = this.subject;
          if (!a?.anatomy) return;
          // Sweep the layer slider in and back, then slow one pulse.
          if (this.t > 2 && this.t < 8) { a.anatomy.peel = 0.62 * Math.sin(((this.t - 2) / 6) * Math.PI) ** 2; this.app.ui.syncLayer?.(a.anatomy.peel); }
          else if (this.t >= 8 && this.stage === 0) { a.anatomy.peel = 0; this.app.ui.syncLayer?.(0); a.demo('slowpulse', this.app.world); this.stage = 1; }
        },
        done: () => this.t > 15 && !this.app.slow,
      },
      {
        text: (k) => `${k.release} releases. The animal carries on from that moment, and so does everything else. The ocean is yours.`,
        begin: () => this.app.release(),
        done: () => this.t > 5,
      },
    ];
  }

  _keys() {
    const s = this.app.settings.keys;
    const out = {};
    for (const a of Object.keys(s)) out[a] = this.app.ui.keyLabel(s[a]);
    return out;
  }

  _nearest(speciesId) {
    let best = null, bd = Infinity;
    for (const a of this.app.animals.list) {
      if (a.species.id !== speciesId || !a.alive) continue;
      const d = a.pos.distanceToSquared(this.app.rig.pos);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  /** A short scripted swim: forward along the view, with a change of depth and pitch. */
  _glide(forward, dy, pitch) {
    const rig = this.app.rig;
    v.set(-Math.sin(rig.yaw), 0, -Math.cos(rig.yaw)).multiplyScalar(forward);
    rig.travelTo([rig.pos.x + v.x, Math.min(rig.pos.y + dy, -1.5), rig.pos.z + v.z], rig.yaw, pitch);
  }

  start() {
    if (this.active) return;
    this.app.release();
    this.active = true;
    this.i = -1;
    this._next();
  }

  _next() {
    this.i++;
    this.t = 0;
    if (this.i >= this.steps.length) { this.stop(true); return; }
    const s = this.steps[this.i];
    this.app.ui.setTour(s.text(this._keys()), this.i + 1, this.steps.length);
    s.begin();
  }

  /** Hand control back at once, wherever the visitor is. */
  stop(finished = false) {
    if (!this.active) return;
    this.active = false;
    const app = this.app;
    app.pendingVisit = null;
    if (app.rig.mode === 'journey') { app.rig.mode = 'free'; app.rig.journey = null; }
    if (!finished && app.selected) app.release();
    this.subject = null;
    app.ui.setTour(null);
    if (!finished) app.ui.showHint('You have the controls.', 3);
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const s = this.steps[this.i];
    if (s.tick) s.tick();
    if (s.done()) this._next();
  }
}
