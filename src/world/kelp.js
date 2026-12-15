// Giant kelp (Macrocystis pyrifera): stipes rising from holdfasts to a surface canopy, each
// blade buoyed by a small gas bladder. Shape and sway are computed in the vertex shader from
// the same swell that moves the particles and the caustics.

import * as THREE from 'three';
import { oceanMaterial } from '../core/shading.js';
import { floorY, kelpSuitability } from './geography.js';
import { mulberry32 } from '../core/rng.js';

function strandGeometry(blades, bladeSegs, stipeSegs, withBladders) {
  const pos = [], uv = [], nrm = [], idx = [];
  let v = 0;
  // Stipe: a thin four-sided tube.
  for (let i = 0; i <= stipeSegs; i++) {
    const s = i / stipeSegs;
    for (let k = 0; k < 4; k++) { pos.push(s, (k * Math.PI) / 2, 0); uv.push(s, 0); nrm.push(0, 0, 0); }
  }
  for (let i = 0; i < stipeSegs; i++) {
    for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = a + 4, d = b + 4;
      idx.push(a, b, c, b, d, c);
    }
  }
  v = (stipeSegs + 1) * 4;
  for (let b = 0; b < blades; b++) {
    const s = 0.035 + ((b + 0.5) / blades) * 0.955;
    const az = b * 2.39996 + (b % 3) * 0.4;
    for (let j = 0; j <= bladeSegs; j++) {
      const u = j / bladeSegs;
      pos.push(s, az, 1, s, az, 1, s, az, 1);
      uv.push(u, -1, u, 0, u, 1);
      nrm.push(0, 0, 0, 0, 0, 0, 0, 0, 0);
    }
    for (let j = 0; j < bladeSegs; j++) {
      const a = v + j * 3;
      idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
    v += (bladeSegs + 1) * 3;
    if (withBladders) {
      // Octahedron; the unit offset rides in the normal attribute.
      const o = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]];
      for (const p of o) { pos.push(s, az, 2); uv.push(0, 0); nrm.push(p[0], p[1], p[2]); }
      const f = [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]];
      for (const t of f) idx.push(v + t[0], v + t[1], v + t[2]);
      v += 6;
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

const VERT_PARS = /* glsl */ `
attribute vec3 aBase;
attribute vec4 aParm; // length, seed, canopy azimuth, spread
varying float vKind;
varying float vShade;
vec3 strandPoint(float a, float H, vec2 cdir, out vec3 tang){
  float r = 1.7;
  float a1 = H - r, a2 = a1 + r * 1.5708;
  if (a < a1){ tang = vec3(0.0, 1.0, 0.0); return vec3(0.0, a, 0.0); }
  if (a < a2){
    float th = (a - a1) / r; float c = cos(th), s = sin(th);
    tang = vec3(cdir.x * s, c, cdir.y * s);
    return vec3(cdir.x * r * (1.0 - c), a1 + r * s, cdir.y * r * (1.0 - c));
  }
  float e = a - a2;
  tang = vec3(cdir.x, 0.0, cdir.y);
  return vec3(cdir.x * (r + e), H, cdir.y * (r + e));
}
`;

const VERT = /* glsl */ `
float s = position.x, az = position.y, kind = position.z;
float L = aParm.x, seed = aParm.y;
float H = max(-aBase.y - 0.3, 1.0);
// The canopy trails down-swell and swings with it.
float swing = sin(uSwell.w * uTime - dot(uSwell.xy, aBase.xz) * 0.05) * 0.35;
vec2 cdir = vec2(cos(aParm.z + swing), sin(aParm.z + swing));
float a = s * L;
vec3 tang;
vec3 c = strandPoint(a, H, cdir, tang);
float hgt = clamp(c.y / H, 0.0, 1.0);
float flex = pow(hgt, 1.2);
vec3 wb = aBase + c;
vec3 sw = swellAt(wb, uTime - a * 0.045);
vec3 sw2 = swellAt(wb, uTime - a * 0.045 + 0.7);
vec3 off = vec3(sw.x, 0.0, sw.z) * (flex * 2.6);
off.x += sin(a * 0.31 + seed * 6.283 + uTime * 0.19) * 0.4 * flex;
off.z += cos(a * 0.27 + seed * 4.1 - uTime * 0.15) * 0.4 * flex;
off.xz += vec2(cos(seed * 43.0), sin(seed * 43.0)) * (0.08 + 0.85 * hgt) * aParm.w;
vec3 center = aBase + c + off;
// Lean the tangent with the sway so blades follow the stipe.
tang = normalize(tang + vec3(off.x, 0.0, off.z) * (0.5 / max(H, 2.0)) + vec3(sw.x, 0.0, sw.z) * 0.12);
vec3 X = normalize(cross(tang, vec3(0.31, 0.13, 0.94)));
vec3 Z = cross(tang, X);
vec3 rad = X * cos(az) + Z * sin(az);
vKind = kind;
vShade = 0.75 + 0.5 * hash11(az * 7.1 + seed * 91.0);
if (kind < 0.5){
  transformed = center + rad * (0.012 + 0.006 * (1.0 - hgt));
  objectNormal = rad;
} else {
  vec3 flow = vec3(sw2.x - sw.x, 0.0, sw2.z - sw.z) * 2.2;
  vec3 d = normalize(rad * 0.42 + tang * 0.22 + vec3(uSwell.x, 0.0, uSwell.y) * 0.62 + flow);
  vec3 w = normalize(cross(d, tang) + vec3(1e-3));
  vec3 n = normalize(cross(w, d));
  if (kind < 1.5){
    float u = uv.x, v = uv.y;
    float len = 0.85 * (0.65 + 0.7 * hash11(az * 3.3 + seed * 17.0));
    float wid = 0.1 * pow(max(sin(3.14159 * pow(u, 0.5)), 0.0), 0.7) * (1.0 + 0.2 * sin(u * 30.0 + az * 5.0)) + 0.003;
    float flutter = sin(u * 4.2 - uTime * 1.5 + az * 3.0 + seed * 9.0) * 0.11 * u
                  + sin(u * 27.0 + v * 2.4 + seed * 5.0) * 0.012 * abs(v);
    float cup = (1.0 - v * v) * 0.014;
    // Blades leave the stipe buoyed by their bladder, then sag along their length.
    vec3 sag = vec3(0.0, -1.0, 0.0) * (u * u * len * 0.42);
    transformed = center + rad * 0.03 + d * (0.07 + u * len) + sag + w * (v * wid) + n * (flutter + cup);
    objectNormal = normalize(n + w * (v * 0.45) + d * (cos(u * 5.0 - uTime * 1.6 + az * 3.0 + seed * 9.0) * 0.3 * u));
  } else {
    vec3 o = normal;
    transformed = center + rad * 0.03 + d * 0.035 + (o.x * w + o.z * n) * 0.013 + d * (o.y * 0.03);
    objectNormal = normalize(o.x * w + o.z * n + o.y * d);
  }
}
`;

const FRAG_PARS = /* glsl */ `
varying float vKind;
varying float vShade;
`;

const FRAG = /* glsl */ `
if (vKind < 0.5){
  albedo = vec3(0.7, 0.3, 0.06);
  trans = 0.3; spec = 0.2;
  transCol = vec3(1.8, 0.7, 0.08);
} else if (vKind < 1.5){
  float mid = 1.0 - smoothstep(0.0, 0.16, abs(vUv.y));
  float vein = 0.5 + 0.5 * sin(vUv.y * 21.0 + vUv.x * 3.0);
  // Deliberately rich in red: kelp reads as amber even where the water has taken most red light.
  vec3 amber = mix(vec3(1.05, 0.4, 0.04), vec3(1.5, 0.58, 0.07), vShade - 0.5);
  albedo = amber * (0.8 + 0.2 * vein) * (1.0 - mid * 0.4);
  albedo = mix(albedo, vec3(0.5, 0.25, 0.04), smoothstep(0.7, 1.0, vUv.x) * 0.4);
  trans = 1.0; spec = 0.3; gloss = 30.0;
  transCol = vec3(3.0, 0.95, 0.06) * (0.7 + 0.5 * vShade) * (1.0 - mid * 0.45);
} else {
  albedo = vec3(1.2, 0.55, 0.1);
  trans = 0.9; spec = 0.6; gloss = 40.0;
  transCol = vec3(2.6, 1.0, 0.12);
}
`;

export class Kelp {
  constructor(scene) {
    this.material = oceanMaterial({ name: 'kelp', side: THREE.DoubleSide, vertexPars: VERT_PARS, vertexDeform: VERT, fragPars: FRAG_PARS, fragSurface: FRAG });
    this.near = this._layer(strandGeometry(30, 6, 30, true), 900);
    this.far = this._layer(strandGeometry(12, 3, 12, false), 7000);
    scene.add(this.near.mesh, this.far.mesh);
    this.plants = [];
    this.grid = new Map();
    this.cell = 24;
    this._scatter();
    this._last = new THREE.Vector3(1e9, 0, 0);
  }

  _layer(geo, max) {
    const base = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    const parm = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    base.setUsage(THREE.DynamicDrawUsage);
    parm.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aBase', base);
    geo.setAttribute('aParm', parm);
    geo.instanceCount = 0;
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.frustumCulled = false;
    return { mesh, geo, base, parm, max };
  }

  _addPlant(x, z, rand, force = false) {
    const y = floorY(x, z);
    const depth = -y;
    if (!force && (depth < 7 || depth > 31)) return;
    const stipes = 4 + Math.floor(rand() * 6);
    const plant = { x, y, z, depth, strands: [] };
    const az0 = Math.atan2(0.34, 0.94) + (rand() - 0.5) * 0.9;
    for (let i = 0; i < stipes; i++) {
      // Most stipes reach the surface and trail along it; young ones stop short.
      const reach = rand() < 0.72 ? depth + 1.5 + rand() * 7 : depth * (0.35 + rand() * 0.55);
      plant.strands.push({ len: reach, seed: rand(), az: az0 + (rand() - 0.5) * 0.7, spread: 0.6 + rand() * 0.8 });
    }
    this.plants.push(plant);
    const key = `${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`;
    let list = this.grid.get(key);
    if (!list) this.grid.set(key, (list = []));
    list.push(plant);
  }

  _scatter() {
    const rand = mulberry32(7719);
    // Random candidates thinned by habitat suitability: clumps and clearings, never rows.
    for (let i = 0; i < 16000; i++) {
      const x = -330 + rand() * 520, z = -420 + rand() * 840;
      const suit = kelpSuitability(x, z);
      if (rand() < suit * suit * 0.5) this._addPlant(x, z, rand);
    }
    // A loose ring of plants around the arrival point so the first view looks up through fronds.
    const ring = [[-44.5, 10.5], [-34, 20.5], [-41, 22], [-30.5, 8.5], [-47, 17.5], [-36.5, 4.5], [-28, 15.5], [-33, 26.5], [-50, 9], [-39.5, 29]];
    for (const [x, z] of ring) this._addPlant(x, z, rand, true);
  }

  /** Nearest plants to a point, for animals that weave through or shelter in the kelp. */
  plantsNear(x, z, r, out = []) {
    out.length = 0;
    const c = this.cell;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const list = this.grid.get(`${i},${j}`);
      if (!list) continue;
      for (const p of list) if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) out.push(p);
    }
    return out;
  }

  /** How crowded with kelp a spot is (0..1), used when framing an animal against quiet water. */
  density(x, z) {
    const key = `${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`;
    return Math.min(1, (this.grid.get(key)?.length || 0) / 6);
  }

  update(camera, detail = 1) {
    const p = camera.position;
    const visible = p.y > -140 && p.x < 420;
    this.near.mesh.visible = this.far.mesh.visible = visible;
    if (!visible) return;
    if (this._last.distanceToSquared(p) < 9 && this._detail === detail) return;
    this._last.copy(p);
    this._detail = detail;
    const nearR = 26 * detail, farR = 84;
    let n = 0, f = 0;
    const N = this.near, F = this.far;
    const c = this.cell;
    const x0 = Math.floor((p.x - farR) / c), x1 = Math.floor((p.x + farR) / c), z0 = Math.floor((p.z - farR) / c), z1 = Math.floor((p.z + farR) / c);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const list = this.grid.get(`${i},${j}`);
      if (!list) continue;
      for (const pl of list) {
        const d2 = (pl.x - p.x) ** 2 + (pl.z - p.z) ** 2;
        if (d2 > farR * farR) continue;
        const L = d2 < nearR * nearR ? N : F;
        for (const s of pl.strands) {
          const k = L === N ? n : f;
          if (k >= L.max) break;
          L.base.array[k * 3] = pl.x; L.base.array[k * 3 + 1] = pl.y; L.base.array[k * 3 + 2] = pl.z;
          L.parm.array[k * 4] = s.len; L.parm.array[k * 4 + 1] = s.seed; L.parm.array[k * 4 + 2] = s.az; L.parm.array[k * 4 + 3] = s.spread;
          if (L === N) n++; else f++;
        }
      }
    }
    N.geo.instanceCount = n; F.geo.instanceCount = f;
    N.base.needsUpdate = N.parm.needsUpdate = F.base.needsUpdate = F.parm.needsUpdate = true;
    N.base.clearUpdateRanges?.(); F.base.clearUpdateRanges?.();
  }
}

