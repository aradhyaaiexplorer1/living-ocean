// Fish and other small swimmers that live in groups: one instanced draw call per group,
// one flocking simulation per group, and every member individually selectable.

import * as THREE from 'three';
import { oceanMaterial } from '../core/shading.js';
import { Animal } from './base.js';
import { floorY } from '../world/geography.js';
import { mulberry32, clamp, smoothstep, lerp } from '../core/rng.js';

// ---------------------------------------------------------------- geometry

function sampleProfile(profile, t) {
  let i = 0;
  while (i < profile.length - 2 && t > profile[i + 1][0]) i++;
  const a = profile[i], b = profile[i + 1];
  const u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
  const s = u * u * (3 - 2 * u);
  return [lerp(a[1], b[1], s), lerp(a[2], b[2], s), lerp(a[3] || 0, b[3] || 0, s)];
}

/**
 * Build a unit-length fish facing +Z. profile rows: [t, halfHeight, halfWidth, yOffset]
 * with t from 0 (snout) to 1 (tail base).
 */
export function fishGeometry(spec) {
  const { profile, body = 0.82, rings = 14, seg = 10, tail = { h: 0.16, fork: 0.07 }, dorsal, anal, pectoral = true } = spec;
  const pos = [], nrm = [], uv = [], fin = [], idx = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const [hh, hw, yo] = sampleProfile(profile, t);
    const z = 0.5 - t * body;
    for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos.push(hw * ca, yo + hh * sa, z);
      const nx = ca / Math.max(hw, 1e-3), ny = sa / Math.max(hh, 1e-3);
      const nl = Math.hypot(nx, ny) || 1;
      nrm.push(nx / nl, ny / nl, r === 0 ? 0.6 : 0);
      uv.push(t * body, sa);
      fin.push(0);
    }
  }
  for (let r = 0; r < rings; r++) for (let k = 0; k < seg; k++) {
    const a = r * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const addTri = (p, uvs) => {
    const base = pos.length / 3;
    for (let i = 0; i < 3; i++) { pos.push(p[i][0], p[i][1], p[i][2]); nrm.push(1, 0, 0); uv.push(uvs[i][0], uvs[i][1]); fin.push(1); }
    idx.push(base, base + 1, base + 2);
  };
  const [ph, , pyo] = sampleProfile(profile, 1);
  const z0 = 0.5 - body;
  if (tail) {
    const P1 = [0, pyo + ph, z0], P2 = [0, pyo - ph, z0], T1 = [0, pyo + tail.h, -0.5], T2 = [0, pyo - tail.h, -0.5], F = [0, pyo, -0.5 + tail.fork];
    addTri([P1, T1, F], [[body, 0.5], [1, 1], [0.95, 0]]);
    addTri([P1, F, P2], [[body, 0.5], [0.95, 0], [body, -0.5]]);
    addTri([P2, F, T2], [[body, -0.5], [0.95, 0], [1, -1]]);
  }
  const strip = (f, sign) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const ta = lerp(f.t0, f.t1, i / n), tb = lerp(f.t0, f.t1, (i + 1) / n);
      const A = sampleProfile(profile, ta), B = sampleProfile(profile, tb);
      const za = 0.5 - ta * body, zb = 0.5 - tb * body;
      const ha = f.h * Math.sin(Math.PI * Math.pow(i / n, f.skew ?? 0.7)), hb = f.h * Math.sin(Math.PI * Math.pow((i + 1) / n, f.skew ?? 0.7));
      const ya = A[2] + sign * A[0] * 0.92, yb = B[2] + sign * B[0] * 0.92;
      const lean = f.lean ?? 0.04;
      addTri([[0, ya, za], [0, yb, zb], [0, ya + sign * ha, za - lean]], [[ta, sign], [tb, sign], [ta, sign * 1.5]]);
      addTri([[0, yb, zb], [0, yb + sign * hb, zb - lean], [0, ya + sign * ha, za - lean]], [[tb, sign], [tb, sign * 1.5], [ta, sign * 1.5]]);
    }
  };
  if (dorsal) strip(dorsal, 1);
  if (anal) strip(anal, -1);
  if (pectoral) {
    const t = 0.27;
    const [hh, hw, yo] = sampleProfile(profile, t);
    const z = 0.5 - t * body;
    for (const s of [-1, 1]) {
      addTri([[s * hw * 0.95, yo - hh * 0.15, z], [s * hw * 0.9, yo - hh * 0.5, z - 0.03], [s * (hw + 0.1), yo - hh * 0.55, z - 0.15]], [[t, -0.3], [t, -0.5], [t + 0.1, -0.6]]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aFin', new THREE.Float32BufferAttribute(fin, 1));
  g.setIndex(idx);
  return g;
}

export const SHAPES = {
  // Deep-bodied damselfish.
  damsel: { profile: [[0, 0.02, 0.012, 0], [0.1, 0.1, 0.04, 0.005], [0.35, 0.185, 0.062, 0.01], [0.6, 0.16, 0.05, 0.008], [0.85, 0.07, 0.022, 0], [1, 0.035, 0.01, 0]], tail: { h: 0.17, fork: 0.1 }, dorsal: { t0: 0.25, t1: 0.9, h: 0.08, skew: 0.5 }, anal: { t0: 0.6, t1: 0.9, h: 0.06 } },
  slender: { profile: [[0, 0.015, 0.012, 0], [0.12, 0.062, 0.04, 0], [0.4, 0.088, 0.052, 0], [0.75, 0.055, 0.03, 0], [1, 0.022, 0.008, 0]], tail: { h: 0.11, fork: 0.09 }, dorsal: { t0: 0.42, t1: 0.58, h: 0.06 }, anal: { t0: 0.72, t1: 0.86, h: 0.03 } },
  lantern: { profile: [[0, 0.03, 0.02, 0], [0.12, 0.095, 0.055, 0], [0.35, 0.105, 0.058, 0], [0.7, 0.06, 0.03, 0], [1, 0.025, 0.008, 0]], tail: { h: 0.1, fork: 0.08 }, dorsal: { t0: 0.4, t1: 0.6, h: 0.07 }, anal: { t0: 0.6, t1: 0.82, h: 0.05 } },
  // Grenadier: heavy head, body tapering to a whip with no tail fin.
  rattail: { profile: [[0, 0.03, 0.03, 0], [0.08, 0.1, 0.075, 0.005], [0.2, 0.12, 0.08, 0.005], [0.4, 0.075, 0.045, 0], [0.7, 0.03, 0.016, 0], [1, 0.004, 0.003, 0]], body: 1.0, rings: 18, tail: null, dorsal: { t0: 0.2, t1: 0.34, h: 0.1, skew: 0.4 }, anal: { t0: 0.3, t1: 0.98, h: 0.028, skew: 0.5 } },
  // Snailfish: soft tadpole body with long low fins.
  snail: { profile: [[0, 0.04, 0.04, 0], [0.1, 0.105, 0.095, 0], [0.26, 0.115, 0.1, 0], [0.5, 0.07, 0.045, 0], [0.8, 0.035, 0.015, 0], [1, 0.012, 0.005, 0]], body: 0.94, rings: 16, tail: { h: 0.035, fork: 0.0 }, dorsal: { t0: 0.28, t1: 0.99, h: 0.035, skew: 0.5 }, anal: { t0: 0.36, t1: 0.99, h: 0.03, skew: 0.5 } },
  // Amphipod and copepod: a curled, segmented crustacean silhouette.
  amphipod: { profile: [[0, 0.06, 0.05, 0.02], [0.15, 0.13, 0.085, 0.03], [0.45, 0.15, 0.09, 0.0], [0.75, 0.11, 0.07, -0.06], [1, 0.04, 0.03, -0.14]], body: 1.0, rings: 10, seg: 8, tail: null, pectoral: false, anal: { t0: 0.1, t1: 0.95, h: 0.13, skew: 0.5, lean: 0.0 } },
  copepod: { profile: [[0, 0.05, 0.05, 0], [0.2, 0.14, 0.13, 0], [0.5, 0.12, 0.11, 0], [0.7, 0.05, 0.045, 0], [1, 0.02, 0.02, 0]], body: 1.0, rings: 8, seg: 6, tail: { h: 0.1, fork: 0.05 }, pectoral: true },
};

// ---------------------------------------------------------------- material

const FISH_VERT_PARS = /* glsl */ `
attribute vec4 aAnim; // swim phase, amplitude, tint, glow
attribute float aFin;
uniform float uWaveK;
uniform float uTailAmp;
varying float vFin;
varying vec2 vTint;
`;
const FISH_VERT = /* glsl */ `
float s = clamp(0.5 - position.z, 0.0, 1.0);
float ph = aAnim.x - s * uWaveK;
float amp = aAnim.y * (0.012 + s * s * uTailAmp);
transformed.x += sin(ph) * amp;
// Tilt normals with the bend so the flank catches light as it flexes.
objectNormal = normalize(objectNormal + vec3(0.0, 0.0, 1.0) * (cos(ph) * amp * uWaveK * 0.8 * objectNormal.x));
vFin = aFin;
vTint = aAnim.zw;
#ifdef USE_INSTANCING
{
  // A far fish is thinner than a pixel and would flicker out between them. Hold its width near a
  // pixel and a half so a distant school still reads as bodies; close up this does nothing.
  float sz = length(instanceMatrix[2].xyz);
  float mpp = uPxAngle * length((modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz);
  transformed.x *= clamp(1.6 * mpp / (0.14 * sz), 1.0, 3.5);
  transformed.y *= clamp(1.6 * mpp / (0.24 * sz), 1.0, 2.5);
}
#endif
`;
const FISH_FRAG_PARS = /* glsl */ `
uniform vec3 uBack; uniform vec3 uFlank; uniform vec3 uBelly; uniform vec3 uFinCol; uniform vec3 uGlowCol;
uniform float uPattern; uniform float uSilver; uniform float uTransl; uniform vec3 uEye;
varying float vFin;
varying vec2 vTint;
`;
const FISH_FRAG = /* glsl */ `
float fu = vUv.x, fv = vUv.y;
vec3 base = mix(uBelly, uFlank, smoothstep(-0.95, -0.15, fv));
base = mix(base, uBack, smoothstep(0.15, 0.9, fv));
if (uPattern > 0.5 && uPattern < 1.5){
  // Blacksmith: dark speckles toward the tail.
  vec2 cell = floor(vec2(fu * 46.0, (fv + 1.0) * 7.0));
  float sp = step(0.62, hash12(cell)) * smoothstep(0.32, 0.6, fu);
  vec2 f = fract(vec2(fu * 46.0, (fv + 1.0) * 7.0)) - 0.5;
  base *= 1.0 - 0.7 * sp * smoothstep(0.42, 0.2, length(f));
} else if (uPattern > 1.5 && uPattern < 2.5){
  // Sardine: a row of dark spots along the flank.
  float row = smoothstep(0.16, 0.0, abs(fv - 0.22));
  float dots = smoothstep(0.3, 0.12, abs(fract(fu * 16.0) - 0.5)) * step(0.2, fu) * step(fu, 0.7);
  base *= 1.0 - 0.55 * row * dots;
} else if (uPattern > 2.5 && uPattern < 3.5){
  // Lanternfish: light organs along the belly.
  float row = smoothstep(0.14, 0.0, abs(fv + 0.72)) + smoothstep(0.1, 0.0, abs(fv + 0.4)) * step(0.5, fu);
  float dots = smoothstep(0.22, 0.05, abs(fract(fu * 22.0) - 0.5)) * step(0.1, fu) * step(fu, 0.8);
  emissive += uGlowCol * row * dots * (0.5 + vTint.y);
}
albedo = base * (0.82 + 0.36 * vTint.x);
// Eye.
float ed = length(vec2(vObj.z - uEye.x, vObj.y - uEye.y));
float eye = 1.0 - smoothstep(uEye.z * 0.8, uEye.z, ed);
albedo = mix(albedo, vec3(0.015), eye * (1.0 - vFin));
float ring = smoothstep(uEye.z * 1.5, uEye.z, ed) * (1.0 - eye);
albedo = mix(albedo, uFlank * 1.4 + 0.1, ring * 0.5 * (1.0 - vFin));
spec = mix(uSilver, 0.9, eye);
gloss = mix(34.0, 90.0, eye);
trans = uTransl;
if (vFin > 0.5){
  albedo = uFinCol * (0.85 + 0.3 * vTint.x);
  trans = max(uTransl, 0.75);
  spec = 0.1;
}
`;

export function fishMaterial(look) {
  const c = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  return oceanMaterial({
    name: 'fish', side: THREE.DoubleSide,
    vertexPars: FISH_VERT_PARS, vertexDeform: FISH_VERT, fragPars: FISH_FRAG_PARS, fragSurface: FISH_FRAG,
    uniforms: {
      uWaveK: { value: look.waveK ?? 3.6 }, uTailAmp: { value: look.tailAmp ?? 0.15 },
      uBack: { value: c(look.back) }, uFlank: { value: c(look.flank) }, uBelly: { value: c(look.belly) },
      uFinCol: { value: c(look.fin ?? look.flank) }, uGlowCol: { value: c(look.glow ?? [0, 0, 0]) },
      uPattern: { value: look.pattern ?? 0 }, uSilver: { value: look.silver ?? 0.25 }, uTransl: { value: look.transl ?? 0 },
      uEye: { value: c(look.eye ?? [0.4, 0.02, 0.022]) },
    },
  });
}

export const LOOKS = {
  blacksmith: { back: [0.08, 0.13, 0.22], flank: [0.2, 0.3, 0.42], belly: [0.34, 0.42, 0.5], fin: [0.07, 0.1, 0.16], pattern: 1, silver: 0.3, eye: [0.39, 0.03, 0.024] },
  garibaldi: { back: [1.5, 0.36, 0.03], flank: [1.9, 0.5, 0.04], belly: [1.9, 0.6, 0.08], fin: [1.6, 0.4, 0.03], pattern: 0, silver: 0.15, eye: [0.39, 0.04, 0.02] },
  sardine: { back: [0.08, 0.2, 0.26], flank: [0.62, 0.7, 0.74], belly: [0.9, 0.93, 0.95], fin: [0.3, 0.38, 0.42], pattern: 2, silver: 1.3, eye: [0.42, 0.012, 0.018] },
  lanternfish: { back: [0.05, 0.05, 0.06], flank: [0.2, 0.22, 0.26], belly: [0.16, 0.17, 0.2], fin: [0.1, 0.1, 0.12], pattern: 3, silver: 0.7, glow: [0.25, 0.75, 1.6], eye: [0.4, 0.02, 0.036] },
  grenadier: { back: [0.17, 0.15, 0.15], flank: [0.26, 0.23, 0.23], belly: [0.3, 0.27, 0.27], fin: [0.12, 0.1, 0.11], silver: 0.18, waveK: 6.5, tailAmp: 0.1, eye: [0.41, 0.035, 0.034] },
  snailfish: { back: [0.86, 0.62, 0.64], flank: [0.95, 0.72, 0.74], belly: [1.0, 0.82, 0.83], fin: [0.9, 0.7, 0.74], silver: 0.2, transl: 0.7, waveK: 5.0, tailAmp: 0.12, eye: [0.42, 0.04, 0.014] },
  amphipod: { back: [0.86, 0.8, 0.7], flank: [0.92, 0.86, 0.76], belly: [0.95, 0.9, 0.82], fin: [0.9, 0.82, 0.7], silver: 0.35, transl: 0.5, waveK: 2.0, tailAmp: 0.05, eye: [0.42, 0.07, 0.02] },
  copepod: { back: [0.8, 0.5, 0.3], flank: [0.9, 0.7, 0.5], belly: [0.9, 0.8, 0.7], fin: [0.9, 0.75, 0.6], silver: 0.4, transl: 0.9, waveK: 1.0, tailAmp: 0.03, eye: [0.44, 0.0, 0.03] },
};

// ---------------------------------------------------------------- shoal

const HASH_SIZE = 4096;
const tmp = new THREE.Vector3();
const UPV = new THREE.Vector3(0, 1, 0);

class Member extends Animal {
  constructor(shoal, i) {
    super(`${shoal.id}#${i}`, shoal.species);
    this.shoal = shoal;
    this.i = i;
    this.pos = shoal.pos[i];
    this.vel = shoal.vel[i];
    this.radius = Math.max(shoal.size[i] * 0.5, shoal.species.radius * 0.6);
    this.near = true;
    this.burst = 0;
  }

  // Watching a member keeps its whole group simulated at full detail.
  get watched() { return this._watched || false; }
  set watched(v) {
    this._watched = v;
    if (this.shoal) this.shoal.watchCount = Math.max(0, (this.shoal.watchCount || 0) + (v ? 1 : -1));
  }

  doing() {
    const s = this.shoal.state[this.i];
    if (this.controlled) return 'under your control';
    return s === 1 ? 'feeding' : s === 2 ? 'resting' : s === 3 ? 'startled' : this.shoal.opts.behaviour === 'loner' ? 'patrolling' : this.shoal.opts.behaviour === 'swarm' ? 'swarming' : 'schooling';
  }

  actions() {
    const out = [{ id: 'dart', label: 'Dart', key: 'action1' }];
    if (this.shoal.opts.behaviour === 'school') out.push({ id: 'rejoin', label: 'Rejoin the school', key: 'action2' });
    return out;
  }

  act(id) {
    if (id === 'dart') this.burst = 0.6;
    if (id === 'rejoin') this.rejoin = 4;
  }

  onInhabit() { this.shoal.ctrl = this.i; this.controlled = true; }
  onRelease() { this.shoal.ctrl = -1; this.controlled = false; }

  control(input, dt, world, camYaw) {
    const o = this.shoal.opts;
    const mv = input.move(tmp);
    const cy = Math.cos(camYaw), sy = Math.sin(camYaw);
    // Steer relative to the camera: W swims away from the lens.
    let wx = -sy * mv.z + cy * mv.x, wz = -cy * mv.z - sy * mv.x, wy = mv.y;
    const len = Math.hypot(wx, wy, wz);
    this.burst = Math.max(0, this.burst - dt);
    this.rejoin = Math.max(0, (this.rejoin || 0) - dt);
    let speed = len > 0 ? (input.held('fast') ? o.speed.max : o.speed.cruise * 1.2) : o.speed.cruise * 0.25;
    if (this.burst > 0) speed = o.speed.max * 1.5;
    const v = this.vel;
    if (this.rejoin > 0 && len === 0) {
      const l = this.shoal.centroid;
      wx = l.x - this.pos.x; wy = l.y - this.pos.y; wz = l.z - this.pos.z;
      const d = Math.hypot(wx, wy, wz) || 1;
      wx /= d; wy /= d; wz /= d; speed = o.speed.cruise * 1.6;
      if (d < o.sep * 2) this.rejoin = 0;
    } else if (len > 0) { wx /= len; wy /= len; wz /= len; } else {
      const s = v.length() || 1; wx = v.x / s; wy = v.y / s * 0.5; wz = v.z / s;
    }
    const k = 1 - Math.exp(-5 * dt);
    v.x += (wx * speed - v.x) * k; v.y += (wy * speed - v.y) * k; v.z += (wz * speed - v.z) * k;
  }
}

export class Shoal {
  /**
   * opts: count, shape, look, size [min,max] metres, region { c:[x,y,z], r, yMin, yMax },
   * speed { cruise, max }, sep, tether, behaviour 'school' | 'loner' | 'swarm',
   * floor [min,max] height above the seabed (bottom dwellers), dvm(hours) -> {yMin,yMax}, flee
   */
  constructor(id, species, opts, seed = 1) {
    this.id = id;
    this.species = species;
    this.opts = { sep: 0.4, tether: 8, flee: 3.5, behaviour: 'school', ...opts };
    const n = (this.count = opts.count);
    const rand = (this.rand = mulberry32(seed));
    this.pos = []; this.vel = []; this.dir = []; this.home = [];
    this.size = new Float32Array(n);
    this.phase = new Float32Array(n);
    this.state = new Uint8Array(n);
    this.timer = new Float32Array(n);
    this.tint = new Float32Array(n);
    this.ctrl = -1;
    this.watchCount = 0;
    this.members = new Map();
    const R = this.opts.region;
    this.lead = new THREE.Vector3(R.c[0], R.c[1], R.c[2]);
    this.leadVel = new THREE.Vector3();
    this.leadTarget = this.lead.clone();
    this.leadTimer = 0;
    this.centroid = this.lead.clone();
    this.anchor = this.lead.clone().round();
    this.near = false;
    const spread = this.opts.behaviour === 'loner' ? R.r : Math.min(this.opts.tether * 0.6, R.r);
    for (let i = 0; i < n; i++) {
      const th = rand() * 6.283, rr = Math.cbrt(rand()) * spread, el = (rand() - 0.5) * 1.4;
      const p = new THREE.Vector3(this.lead.x + Math.cos(th) * Math.cos(el) * rr, this.lead.y + Math.sin(el) * rr * 0.5, this.lead.z + Math.sin(th) * Math.cos(el) * rr);
      if (this.opts.floor) p.y = floorY(p.x, p.z) + lerp(this.opts.floor[0], this.opts.floor[1], rand());
      p.y = Math.min(p.y, -0.8);
      this.pos.push(p);
      const hd = rand() * 6.283;
      this.vel.push(new THREE.Vector3(Math.cos(hd), 0, Math.sin(hd)).multiplyScalar(this.opts.speed.cruise * 0.5));
      this.dir.push(new THREE.Vector3(Math.cos(hd), 0, Math.sin(hd)));
      this.home.push(p.clone());
      this.size[i] = lerp(opts.size[0], opts.size[1], rand());
      this.phase[i] = rand() * 6.283;
      this.timer[i] = 2 + rand() * 12;
      this.tint[i] = rand();
    }
    // Rendering.
    const geo = fishGeometry(SHAPES[opts.shape]);
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAnim', this.anim);
    this.material = opts.material || fishMaterial(LOOKS[opts.look]);
    this.mesh = new THREE.InstancedMesh(geo, this.material, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.object = this.mesh;
    // Spatial hash, allocated once.
    this.cellStart = new Int32Array(HASH_SIZE + 1);
    this.cellItems = new Int32Array(n);
    this.cellOf = new Int32Array(n);
    this._t = rand() * 100;
    this._write();
  }

  member(i) {
    let m = this.members.get(i);
    if (!m) { m = new Member(this, i); this.members.set(i, m); }
    return m;
  }

  pick(test) {
    if (!this.near || !this.mesh.visible) return;
    // No range of its own: whatever is drawn at a visible size can be picked.
    for (let i = 0; i < this.count; i++) test(this.pos[i], Math.max(this.size[i] * 0.5, 0.02), () => this.member(i), Infinity);
  }

  /** Index of the nearest member to a point within maxDist, or -1. `ok(i)` can veto candidates. */
  nearest(point, maxDist = Infinity, ok = null) {
    let best = -1, bd = maxDist * maxDist;
    for (let i = 0; i < this.count; i++) {
      const d = this.pos[i].distanceToSquared(point);
      if (d < bd && (!ok || ok(i))) { bd = d; best = i; }
    }
    return best;
  }

  /** A member was eaten or lost: it rejoins the group somewhere away from `away`. */
  respawn(i, away, minDist = 6) {
    const R = this.opts.region, rand = this.rand, p = this.pos[i];
    for (let k = 0; k < 12; k++) {
      const th = rand() * 6.283, rr = Math.sqrt(rand()) * R.r;
      p.set(R.c[0] + Math.cos(th) * rr, lerp(R.yMin ?? R.c[1] - 2, R.yMax ?? R.c[1] + 2, rand()), R.c[2] + Math.sin(th) * rr);
      if (this.opts.floor) p.y = floorY(p.x, p.z) + lerp(this.opts.floor[0], this.opts.floor[1], rand());
      if (!away || p.distanceTo(away) >= minDist) break;
    }
    p.y = Math.min(p.y, -0.8);
    this.vel[i].set(0, 0, 0);
    this.home[i].copy(p);
    this.state[i] = 0; this.timer[i] = 2 + rand() * 6;
  }

  save() {
    const out = [this.lead.x, this.lead.y, this.lead.z];
    // Small groups keep every individual's place, so a bookmarked animal is found where it was left.
    if (this.count <= 80) for (let i = 0; i < this.count; i++) { const p = this.pos[i], v = this.vel[i]; out.push(p.x, p.y, p.z, v.x, v.y, v.z); }
    return out.map((n) => Math.round(n * 1000) / 1000);
  }
  load(a) {
    if (!Array.isArray(a) || a.length < 3 || !a.every(Number.isFinite)) return;
    if (a.length === 3 + this.count * 6) {
      this.lead.set(a[0], a[1], a[2]); this.leadTarget.copy(this.lead);
      for (let i = 0; i < this.count; i++) { const o = 3 + i * 6; this.pos[i].set(a[o], a[o + 1], a[o + 2]); this.vel[i].set(a[o + 3], a[o + 4], a[o + 5]); }
      return;
    }
    if (this.opts.behaviour === 'loner') return;
    const dx = a[0] - this.lead.x, dy = a[1] - this.lead.y, dz = a[2] - this.lead.z;
    this.lead.set(a[0], a[1], a[2]); this.leadTarget.copy(this.lead);
    for (const p of this.pos) { p.x += dx; p.y += dy; p.z += dz; }
  }

  _region(world) {
    const R = this.opts.region;
    if (this.opts.dvm) {
      const d = this.opts.dvm(world.clock.hours);
      return { c: R.c, r: R.r, yMin: d.yMin, yMax: d.yMax };
    }
    return R;
  }

  _moveLead(dt, world) {
    const o = this.opts;
    if (o.behaviour === 'loner') return;
    const R = this._region(world);
    this.leadTimer -= dt;
    const l = this.lead;
    if (this.leadTimer <= 0 || l.distanceToSquared(this.leadTarget) < 4) {
      const r = this.rand;
      this.leadTimer = 9 + r() * 16;
      const th = r() * 6.283, rr = Math.sqrt(r()) * R.r;
      let x = R.c[0] + Math.cos(th) * rr, z = R.c[2] + Math.sin(th) * rr;
      // Bottom dwellers follow the seabed wherever it goes; swimmers keep to their depth band.
      let y = o.floor ? -Infinity : lerp(R.yMin, R.yMax, r());
      const fl = floorY(x, z) + (o.floor ? o.floor[0] : 1.5);
      if (y < fl) y = fl + (o.floor ? (o.floor[1] - o.floor[0]) * r() : r() * 3);
      this.leadTarget.set(x, Math.min(y, -1.5), z);
    }
    tmp.subVectors(this.leadTarget, l);
    const d = tmp.length() || 1;
    // Vertical migration can ask for large depth changes; let the lead move faster then.
    const far = smoothstep(40, 200, Math.abs(this.leadTarget.y - l.y));
    const sp = o.speed.cruise * (0.55 + 2.5 * far) * (this.resting ? 0.4 : 1);
    tmp.multiplyScalar(sp / d);
    const k = 1 - Math.exp(-0.6 * dt);
    this.leadVel.lerp(tmp, k);
    l.addScaledVector(this.leadVel, dt);
  }

  update(dt, world, camera, frame) {
    const o = this.opts;
    const cp = camera.position;
    const reach = (o.behaviour === 'loner' ? o.region.r : o.tether) + 110;
    const ref = o.behaviour === 'loner' ? tmp.set(o.region.c[0], this.pos[0].y, o.region.c[2]) : this.lead;
    const d2 = ref.distanceToSquared(cp);
    this.near = d2 < reach * reach || this.ctrl >= 0 || this.watchCount > 0;
    const vis = d2 < (reach + 40) * (reach + 40);
    if (this.mesh.visible !== vis) this.mesh.visible = vis;
    if (dt <= 0) { return; }
    // Blacksmith and other reef fish settle low and slow at night.
    this.resting = !!o.nightRest && (world.clock.hours < 5.5 || world.clock.hours > 19.5);
    if (!this.near) {
      // Out of sight: the group drifts as a whole on a slow tick.
      if (frame % 30 === 0) {
        const step = Math.min(dt * 30, 2);
        // (_moveLead uses the shared scratch vector, so keep the old position in plain numbers.)
        const bx = this.lead.x, by = this.lead.y, bz = this.lead.z;
        this._moveLead(step, world);
        const dx = this.lead.x - bx, dy = this.lead.y - by, dz = this.lead.z - bz;
        if (o.behaviour !== 'loner') for (const p of this.pos) { p.x += dx; p.y += dy; p.z += dz; }
      }
      return;
    }
    // Cap the step so sped-up time stays stable; run a second step if needed.
    const steps = dt > 0.05 ? Math.min(4, Math.ceil(dt / 0.05)) : 1;
    const h = Math.min(dt / steps, 0.08);
    for (let s = 0; s < steps; s++) { this._moveLead(h, world); this._flock(h, world); }
    this._write();
  }

  _flock(dt, world) {
    const o = this.opts, n = this.count, P = this.pos, V = this.vel;
    const cell = Math.max(o.sep * 2.2, 0.25);
    const inv = 1 / cell;
    const start = this.cellStart, items = this.cellItems, cellOf = this.cellOf;
    const social = o.behaviour === 'school';
    if (social) {
      start.fill(0);
      for (let i = 0; i < n; i++) {
        const p = P[i];
        const hsh = ((Math.floor(p.x * inv) * 73856093) ^ (Math.floor(p.y * inv) * 19349663) ^ (Math.floor(p.z * inv) * 83492791)) & (HASH_SIZE - 1);
        cellOf[i] = hsh;
        start[hsh + 1]++;
      }
      for (let c = 0; c < HASH_SIZE; c++) start[c + 1] += start[c];
      // Fill using a moving cursor stored temporarily in cellOf order.
      const cursor = this._cursor || (this._cursor = new Int32Array(HASH_SIZE));
      cursor.set(start.subarray(0, HASH_SIZE));
      for (let i = 0; i < n; i++) items[cursor[cellOf[i]]++] = i;
    }
    this._t += dt;
    const t = this._t;
    const vp = world.visitor.pos, vs = world.visitor.speed;
    const lead = this.lead;
    const R = this._region(world);
    const cruise = o.speed.cruise * (this.resting ? 0.35 : 1), maxS = o.speed.max;
    let cx = 0, cy = 0, cz = 0;
    const sep2 = o.sep * o.sep, nb2 = cell * cell;
    const threat = world.threats || [];
    const nThreat = threat.length;
    for (let i = 0; i < n; i++) {
      const p = P[i], v = V[i];
      cx += p.x; cy += p.y; cz += p.z;
      if (i === this.ctrl) { p.addScaledVector(v, dt); this._bounds(p, v, o); this.phase[i] += (3 + v.length() * 9 / Math.max(this.size[i], 0.05) * 0.12) * dt; continue; }
      let ax = 0, ay = 0, az = 0;
      if (social) {
        let cnt = 0, sx = 0, sy = 0, sz = 0, avx = 0, avy = 0, avz = 0, apx = 0, apy = 0, apz = 0;
        const ix = Math.floor(p.x * inv), iy = Math.floor(p.y * inv), iz = Math.floor(p.z * inv);
        for (let dx = -1; dx <= 1 && cnt < 9; dx++) for (let dy = -1; dy <= 1 && cnt < 9; dy++) for (let dz = -1; dz <= 1 && cnt < 9; dz++) {
          const hsh = (((ix + dx) * 73856093) ^ ((iy + dy) * 19349663) ^ ((iz + dz) * 83492791)) & (HASH_SIZE - 1);
          for (let k = start[hsh], e = start[hsh + 1]; k < e && cnt < 9; k++) {
            const j = items[k];
            if (j === i) continue;
            const q = P[j];
            const ex = p.x - q.x, ey = p.y - q.y, ez = p.z - q.z;
            const dd = ex * ex + ey * ey + ez * ez;
            if (dd > nb2 || dd < 1e-8) continue;
            cnt++;
            if (dd < sep2) { const w = (1 - dd / sep2) / Math.sqrt(dd); sx += ex * w; sy += ey * w; sz += ez * w; }
            const u = V[j];
            avx += u.x; avy += u.y; avz += u.z; apx += q.x; apy += q.y; apz += q.z;
          }
        }
        if (cnt > 0) {
          const ic = 1 / cnt;
          ax += sx * 9 + (avx * ic - v.x) * 1.6 + (apx * ic - p.x) * 0.7;
          ay += sy * 9 + (avy * ic - v.y) * 1.6 + (apy * ic - p.y) * 0.7;
          az += sz * 9 + (avz * ic - v.z) * 1.6 + (apz * ic - p.z) * 0.7;
        }
      }
      // Stay with the group (or, for loners, near home ground).
      const hx = o.behaviour === 'loner' ? this.home[i].x : lead.x, hy = o.behaviour === 'loner' ? this.home[i].y : lead.y, hz = o.behaviour === 'loner' ? this.home[i].z : lead.z;
      const tx = hx - p.x, ty = hy - p.y, tz = hz - p.z;
      const td = Math.sqrt(tx * tx + ty * ty + tz * tz) + 1e-5;
      const leash = o.behaviour === 'loner' ? (o.roam ?? 6) : o.tether;
      const pull = smoothstep(leash * 0.35, leash, td) * 2.2 + 0.12;
      ax += (tx / td) * pull * cruise; ay += (ty / td) * pull * cruise * 1.4; az += (tz / td) * pull * cruise;
      // Individual wandering.
      const f = o.behaviour === 'swarm' ? 2.6 : 0.45;
      const wn = o.behaviour === 'swarm' ? 2.4 : 0.6;
      ax += Math.sin(t * f + i * 1.7) * wn * cruise + Math.sin(t * f * 0.37 + i * 0.3) * wn * 0.5 * cruise;
      ay += Math.sin(t * f * 0.8 + i * 2.9) * wn * 0.45 * cruise;
      az += Math.cos(t * f * 0.9 + i * 1.3) * wn * cruise + Math.cos(t * f * 0.41 + i * 0.7) * wn * 0.5 * cruise;
      // Moods: feeding darts, rest, alarm.
      this.timer[i] -= dt;
      let st = this.state[i];
      if (this.timer[i] <= 0) {
        if (st === 0 && !this.resting) { st = 1; this.timer[i] = 0.35 + (i % 5) * 0.05; }
        else { st = this.resting ? 2 : 0; this.timer[i] = 3 + ((i * 7.31) % 11); }
      }
      if (st === 1) { ax += Math.sin(i * 12.9 + t) * 6 * cruise; ay += 4.5 * cruise * (o.floor ? -0.4 : 1); az += Math.cos(i * 4.1 + t) * 6 * cruise; }
      // Respond to nearby movement: the visitor, or a hunter.
      const flee = o.flee;
      let ex = p.x - vp.x, ey = p.y - vp.y, ez = p.z - vp.z;
      let dd = ex * ex + ey * ey + ez * ez;
      if (dd < flee * flee && vs > 0.7 && !world.visitor.quiet) {
        const d = Math.sqrt(dd) + 1e-4;
        const w = (1 - d / flee) * Math.min(vs, 6) * 5;
        ax += (ex / d) * w; ay += (ey / d) * w * 0.6; az += (ez / d) * w;
        st = 3; this.timer[i] = 0.9;
      }
      for (let k = 0; k < nThreat; k++) {
        const th = threat[k];
        ex = p.x - th.pos.x; ey = p.y - th.pos.y; ez = p.z - th.pos.z;
        dd = ex * ex + ey * ey + ez * ez;
        const tr = th.radius;
        if (dd < tr * tr) {
          const d = Math.sqrt(dd) + 1e-4;
          const w = (1 - d / tr) * th.power;
          ax += (ex / d) * w; ay += (ey / d) * w * 0.7; az += (ez / d) * w;
          st = 3; this.timer[i] = 1.1;
        }
      }
      this.state[i] = st;
      const sm = st === 3 ? maxS : st === 2 ? cruise * 0.5 : cruise;
      v.x += ax * dt; v.y += ay * dt; v.z += az * dt;
      // Fish hold a preferred speed; they do not coast to a stop.
      const sp = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) + 1e-6;
      const want = sp + (sm - sp) * (1 - Math.exp(-2.5 * dt));
      const lim = Math.min(Math.max(want, o.speed.min ?? cruise * 0.35), st === 3 ? maxS * 1.3 : maxS);
      const sc = lim / sp;
      v.x *= sc; v.y *= sc * (1 - 0.5 * dt); v.z *= sc;
      p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
      // Stay inside the water column and the group's depth band.
      if (o.floor) {
        const fl = floorY(p.x, p.z);
        const lo = fl + o.floor[0], hi = fl + o.floor[1];
        if (p.y < lo) { p.y = lo; if (v.y < 0) v.y *= -0.3; } else if (p.y > hi) v.y -= (p.y - hi) * 2 * dt;
      } else {
        if (p.y < R.yMin - 6) v.y += 1.5 * dt * cruise; else if (p.y > R.yMax + 6) v.y -= 1.5 * dt * cruise;
        if ((i + (this._bf = (this._bf | 0) + 1)) % 6 === 0) this._bounds(p, v, o);
      }
      if (p.y > -0.6) { p.y = -0.6; if (v.y > 0) v.y = -0.1; }
      this.phase[i] += (2.5 + (sp / Math.max(this.size[i], 0.03)) * 3.2) * dt;
    }
    const ic = 1 / n;
    this.centroid.set(cx * ic, cy * ic, cz * ic);
  }

  _bounds(p, v, o) {
    const fl = floorY(p.x, p.z) + 0.25;
    if (p.y < fl) { p.y = fl; if (v.y < 0) v.y = Math.abs(v.y) * 0.4 + 0.1; }
    if (p.y > -0.6) { p.y = -0.6; if (v.y > 0) v.y = -0.1; }
  }

  _write() {
    const n = this.count, P = this.pos, V = this.vel, D = this.dir;
    const M = this.mesh.instanceMatrix.array, A = this.anim.array;
    // Re-anchor rarely so instance positions stay small numbers.
    const ref = this.opts.behaviour === 'loner' ? P[0] : this.lead;
    if (this.anchor.distanceToSquared(ref) > 300 * 300) this.anchor.copy(ref).round();
    const an = this.anchor;
    this.mesh.position.copy(an);
    const swimAmp = this.opts.swimAmp ?? 1;
    for (let i = 0; i < n; i++) {
      const p = P[i], v = V[i], d = D[i];
      const sp = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
      if (sp > 1e-3) {
        // Turn the body toward the direction of travel without snapping.
        d.x += (v.x / sp - d.x) * 0.25; d.y += (v.y / sp - d.y) * 0.25; d.z += (v.z / sp - d.z) * 0.25;
        const dl = Math.sqrt(d.x * d.x + d.y * d.y + d.z * d.z) || 1;
        d.x /= dl; d.y /= dl; d.z /= dl;
      }
      // Basis: forward d, right = up x d, up' = d x right. No roll.
      let rx = d.z, rz = -d.x;
      const rl = Math.sqrt(rx * rx + rz * rz) || 1;
      rx /= rl; rz /= rl;
      const ux = d.y * rz, uy = d.z * rx - d.x * rz, uz = -d.y * rx;
      const s = this.size[i];
      const k = i * 16;
      M[k] = rx * s; M[k + 1] = 0; M[k + 2] = rz * s; M[k + 3] = 0;
      M[k + 4] = ux * s; M[k + 5] = uy * s; M[k + 6] = uz * s; M[k + 7] = 0;
      M[k + 8] = d.x * s; M[k + 9] = d.y * s; M[k + 10] = d.z * s; M[k + 11] = 0;
      M[k + 12] = p.x - an.x; M[k + 13] = p.y - an.y; M[k + 14] = p.z - an.z; M[k + 15] = 1;
      const a = i * 4;
      A[a] = this.phase[i];
      A[a + 1] = swimAmp * (0.55 + Math.min(sp / Math.max(this.opts.speed.cruise, 0.01), 2) * 0.45);
      A[a + 2] = this.tint[i];
      A[a + 3] = this.state[i] === 3 ? 1 : 0.3 + 0.4 * Math.sin(this.phase[i] * 0.07 + i);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.anim.needsUpdate = true;
  }
}
