// Sun, time of day, water optics and the visitor's lamp. Everything here is continuous in
// depth and position, so light and visibility blend as the visitor moves.

import * as THREE from 'three';
import { U } from '../core/shading.js';
import { makeWater, waterAt } from './geography.js';
import { smoothstep, damp, clamp } from '../core/rng.js';

const tmp = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const fwd = new THREE.Vector3();

export class Environment {
  constructor() {
    this.water = makeWater();
    this.sunAir = new THREE.Vector3(0.3, 0.8, 0.3).normalize();
    this.day = 1;
    this.lampOn = false;
    this.lampLevel = 0;
    this.depth = 0;
    this.shaft = 0;
    this.examine = 0; // 1 while the visitor studies an animal up close: a soft fill light in dark water
    this.examineLevel = 0;
    this.exposure = 1; // the eye adapts: looking up at the bright surface stops the view down
    this.skyZenith = new THREE.Vector3();
    this.skyHorizon = new THREE.Vector3();
    this.sunCol = new THREE.Vector3();
  }

  /** hours: 0..24 simulation time of day. */
  update(hours, simTime, camera, realDt) {
    const p = camera.position;
    this.depth = Math.max(0, -p.y);

    // Sun path: rises at 06:00, sets at 18:00, peaks about 64 degrees up.
    const ang = ((hours - 6) / 12) * Math.PI;
    const elev = Math.sin(ang);
    const along = Math.cos(ang);
    this.sunAir.set(along * 0.86, elev * 0.9, 0.38 * (0.4 + 0.6 * Math.max(elev, 0))).normalize();
    const day = smoothstep(-0.1, 0.22, this.sunAir.y);
    const low = 1 - smoothstep(0.05, 0.5, this.sunAir.y); // warm light near dawn and dusk
    this.day = day;

    // Refract the sun direction into the water (Snell, n = 1.333).
    const sa = this.sunAir;
    const sy = Math.max(sa.y, 0.02);
    const hx = sa.x / 1.333, hz = sa.z / 1.333;
    const hLen = Math.min(0.99, Math.hypot(hx, hz) / Math.max(1e-4, Math.hypot(sa.x, sy, sa.z)));
    const hn = Math.hypot(hx, hz) || 1;
    U.uSunDir.value.set((hx / hn) * hLen, Math.sqrt(1 - hLen * hLen), (hz / hn) * hLen).normalize();

    const w = waterAt(p.x, p.y, p.z, this.water);
    // Night: a little moonlight keeps the shallows readable.
    const lightScale = day + (1 - day) * 0.022;
    const warm = low * day;
    U.uAmb.value.set(w.amb[0] * lightScale * (1 + warm * 0.9), w.amb[1] * lightScale * (1 - warm * 0.12), w.amb[2] * lightScale * (1 - warm * 0.3));
    U.uC.value.set(w.c[0], w.c[1], w.c[2]);
    U.uKd.value.set(w.kd[0], w.kd[1], w.kd[2]);
    U.uSilt.value = w.silt;
    U.uWarm.value.set(0.34, 0.1, 0.0).multiplyScalar(day * Math.exp(-this.depth / 11) * (1 + warm));
    U.uDay.value = day;
    U.uSunGlow.value = day * Math.exp(-this.depth / 70);
    U.uDirect.value = day * Math.exp(-this.depth / 48);
    U.uCaustic.value = day * (1 - smoothstep(40, 120, this.depth));
    // Light shafts belong to the sunlit layer only.
    this.shaft = day * (1 - smoothstep(55, 165, this.depth)) * (0.55 + 0.45 * w.coastal);

    U.uTime.value = simTime;
    U.uCamPos.value.copy(p);
    const ox = Math.round(p.x / 64) * 64, oy = Math.round(p.y / 64) * 64, oz = Math.round(p.z / 64) * 64;
    U.uOrigin.value.set(ox, oy, oz);
    U.uCamRel.value.set(p.x - ox, p.y - oy, p.z - oz);

    // Sky seen through the surface.
    this.skyZenith.set(0.2, 0.42, 0.95).multiplyScalar(2.4 * day + 0.01);
    this.skyHorizon.set(1.05 + warm * 0.9, 1.25, 1.5 - warm * 0.5).multiplyScalar(1.9 * day + 0.012);
    this.sunCol.set(1.0, 0.95 - warm * 0.2, 0.85 - warm * 0.45).multiplyScalar(day);

    // Lamp: mounted low and to the right of the eye so its beam reads as a cone and rakes the seabed.
    this.lampLevel = damp(this.lampLevel, this.lampOn ? 1 : 0, 9, realDt);
    camera.matrixWorld.extractBasis(right, up, fwd);
    tmp.copy(p).addScaledVector(right, 0.5).addScaledVector(up, -0.34);
    U.uLampPos.value.set(tmp.x, tmp.y, tmp.z, this.lampLevel);
    // Aim so the beam centre meets the view axis about 14 m out.
    tmp.copy(fwd).multiplyScalar(-14).addScaledVector(right, -0.5).addScaledVector(up, 0.34).normalize();
    U.uLampDir.value.set(tmp.x, tmp.y, tmp.z, Math.cos(THREE.MathUtils.degToRad(13.5)));
    // Adaptation, as an eye or a camera would: facing the surface from the sunlit layer is far
    // brighter than facing the reef, so the view stops down smoothly instead of washing out.
    const upward = smoothstep(0.7, 0.98, -fwd.y);
    const sd = U.uSunDir.value;
    const sunward = smoothstep(0.8, 0.985, -(fwd.x * sd.x + fwd.y * sd.y + fwd.z * sd.z));
    const shallow = day * Math.exp(-this.depth / 45);
    this.exposure = damp(this.exposure, 1 / (1 + shallow * (1.9 * upward + 5 * sunward)), 1.6, realDt || 1);
    // A faint glow from the visitor's own instruments once daylight is gone.
    const dark = clamp(smoothstep(350, 950, this.depth) + (1 - day) * 0.6, 0, 1);
    this.examineLevel = damp(this.examineLevel, this.examine, 2.5, realDt);
    const dim = 1 - smoothstep(0.02, 0.2, U.uAmb.value.y);
    U.uSelfGlow.value = dark * 0.02 + this.examineLevel * dim * 0.55;
  }
}
