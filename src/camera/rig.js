// The visitor's camera. Free swimming, user-started journeys, and riding along with an
// animal (observe, follow, inhabit, anatomy). The horizon never rolls, stops are eased, and
// nothing here moves the camera during free exploration unless the visitor asked for it.

import * as THREE from 'three';
import { floorY, BOUNDS } from '../world/geography.js';
import { damp, clamp, smoothstep, lerp } from '../core/rng.js';

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const move = new THREE.Vector3();
const TAU = Math.PI * 2;

function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

export class CameraRig {
  constructor(camera, input, settings) {
    this.camera = camera;
    this.input = input;
    this.settings = settings;
    this.pos = new THREE.Vector3(-38, -10.5, 14);
    this.vel = new THREE.Vector3();
    this.yaw = -1.05; this.pitch = 0.62;
    this.fov = 62; this.fovTarget = 62;
    this.mode = 'free';
    this.target = null; // attached animal
    this.orbit = { az: 0, el: 0, dist: 3, azOff: 0 };
    this.blend = 1; // 0..1 progress of easing into an attached view
    this.blendFrom = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, fov: 62 };
    this.focusLocal = new THREE.Vector3(); // anatomy: point of interest in the animal's frame
    this.focusWorld = new THREE.Vector3();
    this.boost = 0;
    this.journey = null;
    this.script = null; // tour-driven pose
    this.speed = 0;
    this.onRelease = null;
    this.kelp = null;
    this.zoomMin = 0.25; this.zoomMax = 30;
    this.userTouchedLook = false;
    this.lastMoveInputAt = -1;
  }

  // ---------------------------------------------------------------- free swimming
  _free(dt) {
    const inp = this.input;
    const s = this.settings;
    // Look.
    if (inp.lookDX || inp.lookDY) {
      const k = 0.0034 * s.sensitivity * (this.fov / 62);
      this.yaw -= inp.lookDX * k;
      this.pitch = clamp(this.pitch - inp.lookDY * k * (s.invertY ? -1 : 1), -1.5, 1.5);
      this.userTouchedLook = true;
    }
    // Move: forward follows the view, including up and down; Q/E are always vertical.
    inp.move(move);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const fx = -sy * cp, fy = sp, fz = -cy * cp;
    const rx = cy, rz = -sy;
    v1.set(fx * move.z + rx * move.x, fy * move.z + move.y, fz * move.z + rz * move.x);
    const len = v1.length();
    const fast = inp.held('fast');
    if (len > 0) {
      v1.multiplyScalar(1 / len);
      this.lastMoveInputAt = performance.now();
    }
    // Shift travels faster straight away, and keeps building in open water for long hauls.
    const clearance = this.pos.y - floorY(this.pos.x, this.pos.z);
    const open = smoothstep(12, 60, clearance);
    if (fast && len > 0) this.boost = Math.min(1, this.boost + dt / 5);
    else this.boost = Math.max(0, this.boost - dt * 1.5);
    const speed = fast ? lerp(8.5, 60, this.boost * this.boost * open) : 2.3;
    v1.multiplyScalar(len > 0 ? speed : 0);
    // Ease in quickly, ease out gently.
    const rate = len > 0 ? 4.2 : 2.6;
    this.vel.x = damp(this.vel.x, v1.x, rate, dt);
    this.vel.y = damp(this.vel.y, v1.y, rate, dt);
    this.vel.z = damp(this.vel.z, v1.z, rate, dt);
    this.pos.addScaledVector(this.vel, dt);
    this._collide(dt);
    this.fovTarget = 62;
  }

  _collide(dt) {
    const p = this.pos;
    if (p.x < BOUNDS.minX) { p.x = damp(p.x, BOUNDS.minX, 6, dt); this.vel.x = Math.max(this.vel.x, 0); }
    if (p.x > BOUNDS.maxX) { p.x = damp(p.x, BOUNDS.maxX, 6, dt); this.vel.x = Math.min(this.vel.x, 0); }
    if (p.z < BOUNDS.minZ) { p.z = damp(p.z, BOUNDS.minZ, 6, dt); this.vel.z = Math.max(this.vel.z, 0); }
    if (p.z > BOUNDS.maxZ) { p.z = damp(p.z, BOUNDS.maxZ, 6, dt); this.vel.z = Math.min(this.vel.z, 0); }
    const top = -0.7;
    if (p.y > top) { p.y = top; if (this.vel.y > 0) this.vel.y = 0; }
    const floor = floorY(p.x, p.z) + 0.55;
    if (p.y < floor) {
      p.y = floor;
      if (this.vel.y < 0) this.vel.y = 0;
    }
  }

  // ---------------------------------------------------------------- journeys
  /** Travel to a pose. Started only by the visitor (depth picker, bookmarks, resume). */
  travelTo(pos, yaw, pitch, { instant = false } = {}) {
    this.release(true);
    const from = this.pos.clone();
    const to = new THREE.Vector3(pos[0], pos[1], pos[2]);
    const dist = from.distanceTo(to);
    if (instant || dist < 0.5) {
      this.pos.copy(to); this.vel.set(0, 0, 0);
      if (yaw != null) { this.yaw = yaw; this.pitch = pitch; }
      // Arriving at once also ends any journey that was under way.
      this.journey = null;
      if (this.mode === 'journey') this.mode = 'free';
      return;
    }
    // Keep the path clear of the seabed: sample it and lift it where needed.
    const N = 72;
    const ys = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = lerp(from.x, to.x, t), z = lerp(from.z, to.z, t);
      const edge = Math.min(t, 1 - t) * N; // no extra clearance right at the ends
      ys[i] = Math.max(lerp(from.y, to.y, t), floorY(x, z) + Math.min(40, 2 + edge * 9));
      ys[i] = Math.min(ys[i], -0.8);
    }
    for (let pass = 0; pass < 3; pass++) {
      const c = Float32Array.from(ys);
      for (let i = 1; i < N; i++) ys[i] = Math.max(c[i], (c[i - 1] + c[i] + c[i + 1]) / 3);
    }
    ys[0] = from.y; ys[N] = to.y;
    const duration = this.settings.reducedMotion ? 1.1 : clamp(3.2 + Math.log10(1 + dist) * 1.7, 3.5, 10);
    this.journey = { from, to, ys, N, t: 0, duration, yaw0: this.yaw, pitch0: this.pitch, yaw1: yaw, pitch1: pitch, cut: this.settings.reducedMotion, done: false };
    this.userTouchedLook = false;
    this.mode = 'journey';
    this.vel.set(0, 0, 0);
  }

  _journey(dt) {
    const j = this.journey;
    if (!j) { this.mode = 'free'; return; }
    const inp = this.input;
    if (inp.lookDX || inp.lookDY) {
      const k = 0.0034 * this.settings.sensitivity;
      this.yaw -= inp.lookDX * k;
      this.pitch = clamp(this.pitch - inp.lookDY * k * (this.settings.invertY ? -1 : 1), -1.5, 1.5);
      this.userTouchedLook = true;
    }
    if (inp.moving) {
      // Any movement hands control straight back, wherever the visitor happens to be.
      this.mode = 'free';
      this.journey = null;
      return;
    }
    j.t = Math.min(1, j.t + dt / j.duration);
    if (j.cut) {
      // Reduced motion: no flight. Fade out, move, fade in.
      this.fadeRequest = j.t < 0.5 ? j.t * 2 : (1 - j.t) * 2;
      if (j.t >= 0.5 && !j.done) {
        j.done = true;
        this.pos.copy(j.to);
        if (j.yaw1 != null && !this.userTouchedLook) { this.yaw = j.yaw1; this.pitch = j.pitch1; }
      }
    } else {
      const e = smoother(j.t);
      const prev = v2.copy(this.pos);
      const f = e * j.N, i = Math.min(j.N - 1, Math.floor(f)), u = f - i;
      this.pos.set(lerp(j.from.x, j.to.x, e), lerp(j.ys[i], j.ys[i + 1], u), lerp(j.from.z, j.to.z, e));
      this.vel.subVectors(this.pos, prev).multiplyScalar(1 / Math.max(dt, 1e-4));
      if (j.yaw1 != null && !this.userTouchedLook) {
        const a = smoothstep(0.55, 1, j.t);
        this.yaw = j.yaw0 + angDiff(j.yaw0, j.yaw1) * a;
        this.pitch = lerp(j.pitch0, j.pitch1, a);
      }
    }
    if (j.t >= 1) {
      this.mode = 'free';
      this.journey = null;
      this.vel.set(0, 0, 0);
      this.fadeRequest = 0;
    }
  }

  get travelProgress() {
    return this.journey ? this.journey.t : -1;
  }

  // ---------------------------------------------------------------- riding with an animal
  /**
   * Attach to an animal. kind: 'observe' | 'follow' | 'inhabit' | 'anatomy'.
   * The camera eases from wherever it is; the animal carries on undisturbed.
   */
  attach(animal, kind) {
    const sameTarget = this.target === animal && this.mode !== 'free';
    this.target = animal;
    const r = animal.radius;
    const o = this.orbit;
    animal.focusPoint(this.focusWorld);
    v1.subVectors(this.pos, this.focusWorld);
    const curDist = v1.length();
    const curAz = Math.atan2(v1.x, v1.z), curEl = Math.asin(clamp(v1.y / Math.max(curDist, 1e-3), -1, 1));
    this.blendFrom.pos.copy(this.pos); this.blendFrom.yaw = this.yaw; this.blendFrom.pitch = this.pitch; this.blendFrom.fov = this.fov;
    this.blend = 0;
    this.blendTime = this.settings.reducedMotion ? 0.5 : kind === 'anatomy' ? 1.6 : 1.9;
    this.focusLocal.set(0, 0, 0);
    this.zoomMin = animal.species.zoomMin ?? r * 1.6;
    this.zoomMax = Math.max(18, r * 30);
    if (kind === 'observe') {
      // A gentle change of angle toward the quietest background.
      o.dist = sameTarget ? clamp(o.dist, r * 3, r * 9) : clamp(r * 5.2, 0.38, 14);
      o.az = this._quietAzimuth(animal, curAz, o.dist);
      o.el = clamp(curEl * 0.4 - 0.08, -0.5, 0.5);
      o.azOff = 0;
    } else if (kind === 'follow') {
      o.dist = clamp(r * 6.5, 0.9, 18);
      o.azOff = 0;
      o.az = animal.heading() + Math.PI;
      o.el = 0.16;
    } else if (kind === 'inhabit') {
      o.dist = clamp(r * 4.6, 0.6, 12);
      o.azOff = 0;
      o.az = animal.heading() + Math.PI;
      o.el = 0.24;
    } else if (kind === 'anatomy') {
      o.dist = clamp(r * 2.5, 0.16, 8);
      o.az = sameTarget ? curAz : this._quietAzimuth(animal, curAz, o.dist);
      o.el = clamp(curEl, -0.3, 0.45);
      o.azOff = 0;
      this.zoomMin = animal.anatomyZoomMin ?? animal.species.anatomyZoomMin ?? r * 0.04;
      this.zoomMax = r * 9;
    }
    this.mode = kind;
    this.boost = 0;
  }

  _quietAzimuth(animal, curAz, dist) {
    // Score candidate bearings within about 40 degrees of the current one by what would sit
    // behind the animal: kelp, seabed, or open water.
    const f = this.focusWorld;
    let best = curAz, bestScore = Infinity;
    for (let i = -4; i <= 4; i++) {
      const az = curAz + i * 0.17;
      const dx = -Math.sin(az), dz = -Math.cos(az); // view direction (camera looks back toward the focus and beyond)
      let score = Math.abs(i) * 0.06;
      for (const d of [3, 7, 13, 22]) {
        const x = f.x + dx * d, z = f.z + dz * d;
        const fl = floorY(x, z);
        if (f.y - fl < 2.5) score += 1.2;
        if (this.kelp && f.y > fl && f.y > -32) score += this.kelp.density(x, z) * 0.6;
      }
      if (score < bestScore) { bestScore = score; best = az; }
    }
    return best;
  }

  /** Let go of the animal. The camera stays exactly where it is. */
  release(silent = false) {
    if (!this.target) { if (this.mode !== 'journey') this.mode = 'free'; return; }
    const a = this.target;
    this.target = null;
    this.mode = 'free';
    // Carry the animal's motion for a moment so the hand-over has no jolt.
    this.vel.copy(a.vel);
    this.fovTarget = 62;
    if (this.onRelease) this.onRelease(a, silent);
  }

  setFocusLocal(v) {
    this.focusLocal.copy(v);
  }

  _attached(dt) {
    const a = this.target;
    const inp = this.input;
    const o = this.orbit;
    const s = this.settings;
    if (!a || !a.alive) { this.release(); return; }
    // Moving off on your own releases the animal immediately (except while inhabiting it,
    // where the same keys steer the animal).
    if (this.mode !== 'inhabit' && inp.moving) {
      this.release();
      this._free(dt);
      return;
    }
    if (inp.lookDX || inp.lookDY) {
      const k = 0.0052 * s.sensitivity;
      if (this.mode === 'follow' || this.mode === 'inhabit') o.azOff -= inp.lookDX * k;
      else o.az -= inp.lookDX * k;
      o.el = clamp(o.el + inp.lookDY * k * (s.invertY ? -1 : 1), -1.35, 1.35);
    }
    if (inp.wheel) o.dist = clamp(o.dist * Math.exp(inp.wheel * 0.0011), this.zoomMin, this.zoomMax);

    if (this.mode === 'follow' || this.mode === 'inhabit') {
      // Swing round behind the animal as it turns, without snapping.
      const want = a.heading() + Math.PI;
      o.az += angDiff(o.az, want) * (1 - Math.exp(-(this.mode === 'inhabit' ? 2.2 : 1.1) * dt));
    }
    a.focusPoint(this.focusWorld);
    if (this.mode === 'anatomy' && this.focusLocal.lengthSq() > 0) {
      // Structure positions are given from the body's own origin.
      v3.copy(this.focusLocal).multiplyScalar(a.scale ?? 1).applyQuaternion(a.quat);
      this.focusWorld.copy(a.object.position).add(v3);
    }
    const az = o.az + o.azOff;
    const ce = Math.cos(o.el);
    v1.set(Math.sin(az) * ce, Math.sin(o.el), Math.cos(az) * ce).multiplyScalar(o.dist).add(this.focusWorld);
    // Stay in the water column.
    const fl = floorY(v1.x, v1.z) + 0.12;
    if (v1.y < fl) v1.y = fl;
    if (v1.y > -0.25) v1.y = -0.25;
    // Look at the focus.
    v2.subVectors(this.focusWorld, v1);
    const wantYaw = Math.atan2(-v2.x, -v2.z);
    const wantPitch = Math.asin(clamp(v2.y / Math.max(v2.length(), 1e-4), -1, 1));
    // In anatomy mode, very close views narrow the lens instead of pushing the camera into tissue.
    let wantFov = 62;
    if (this.mode === 'anatomy') {
      const r = a.radius;
      wantFov = lerp(62, 20, smoothstep(r * 1.2, r * 0.15, o.dist));
    }
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / this.blendTime);
      const e = smoother(this.blend);
      // Blend relative to the moving animal so the camera matches its pace while easing in.
      this.pos.lerpVectors(this.blendFrom.pos.addScaledVector(a.vel, dt), v1, e);
      this.yaw = this.blendFrom.yaw + angDiff(this.blendFrom.yaw, wantYaw) * e;
      this.pitch = lerp(this.blendFrom.pitch, wantPitch, e);
      this.fovTarget = lerp(this.blendFrom.fov, wantFov, e);
    } else {
      const k = 1 - Math.exp(-14 * dt);
      this.pos.lerp(v1, k);
      this.yaw += angDiff(this.yaw, wantYaw) * k;
      this.pitch += (wantPitch - this.pitch) * k;
      this.fovTarget = wantFov;
    }
    this.vel.copy(a.vel);
  }

  // ---------------------------------------------------------------- frame
  update(dt) {
    const prev = v3.copy(this.pos);
    this.fadeRequest = 0;
    if (this.script) {
      // The tour positions the camera; the visitor takes over the moment they move.
      const sc = this.script;
      this.pos.copy(sc.pos); this.yaw = sc.yaw; this.pitch = sc.pitch;
      this.vel.set(0, 0, 0);
    } else if (this.mode === 'free') this._free(dt);
    else if (this.mode === 'journey') this._journey(dt);
    else this._attached(dt);

    this.fov = damp(this.fov, this.fovTarget, 6, dt);
    const cam = this.camera;
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    const near = this.mode === 'anatomy' ? 0.004 : this.mode === 'free' || this.mode === 'journey' ? 0.07 : 0.02;
    if (cam.near !== near) { cam.near = near; cam.updateProjectionMatrix(); }
    cam.position.copy(this.pos);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    cam.updateMatrixWorld(true);
    this.speed = prev.distanceTo(this.pos) / Math.max(dt, 1e-4);
  }

  pose() {
    return { pos: [this.pos.x, this.pos.y, this.pos.z], yaw: this.yaw, pitch: this.pitch };
  }
}
