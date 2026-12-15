// Streamed seafloor. Chunks of heightfield are generated a few milliseconds at a time around
// the visitor (or ahead of a long journey), so nothing stalls a frame.

import * as THREE from 'three';
import { oceanMaterial } from '../core/shading.js';
import { floorRaw, rockCover, GROUND_CELL } from './geography.js';

const CS = 96; // chunk size, metres
const N = 32; // cells per side
const CELL = CS / N; // must equal GROUND_CELL: floorY() reproduces this mesh
if (CELL !== GROUND_CELL) throw new Error('terrain grid and ground grid differ');
const RADIUS = 2; // chunks kept around the centre (5 x 5)

const TERRAIN_FRAG_PARS = /* glsl */ `
float h13m(vec3 i){ return hash13(mod(i, 1024.0)); }
// Value noise on a lattice offset by whole cells, so it stays exact far from the origin.
float vn3o(vec3 p, vec3 o){
  vec3 i = floor(p) + o, f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13m(i), h13m(i + vec3(1,0,0)), f.x), mix(h13m(i + vec3(0,1,0)), h13m(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13m(i + vec3(0,0,1)), h13m(i + vec3(1,0,1)), f.x), mix(h13m(i + vec3(0,1,1)), h13m(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float n3(vec3 q, float s){ return vn3o(q * s, uOrigin * s); }
float fb3(vec3 q, float s){ return 0.5 * n3(q, s) + 0.25 * n3(q, s * 2.0) + 0.125 * n3(q, s * 4.0) + 0.0625 * n3(q, s * 8.0); }
vec3 bumpN(vec3 N, vec3 p, float h, float strength){
  vec3 dpdx = dFdx(p), dpdy = dFdy(p);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * N - strength * g);
}
`;

const TERRAIN_FRAG = /* glsl */ `
vec3 q = uCamRel + vRel;
float dist = length(vRel);
float x = wp.x;
float depth = -wp.y;
float slope = 1.0 - N.y;
float shelf = 1.0 - smoothstep(120.0, 300.0, x);
float deepW = smoothstep(2300.0, 2600.0, x);
float trench = smoothstep(5250.0, 5420.0, x);
float m1 = fb3(q, 0.25);
float m2 = n3(q, 0.0625);
float fine = fb3(q, 2.0);
// Steep ground is bare rock; flatter ground collects sand or sediment.
float rock = smoothstep(0.05, 0.2, slope + (m1 - 0.5) * 0.16 - mix(0.0, 0.035, deepW));
// On the shelf the reef map decides: vUv.x carries rock cover computed with the heights.
rock = max(rock, smoothstep(0.3, 0.6, vUv.x + (m1 - 0.5) * 0.5));
float nearFade = 1.0 - smoothstep(18.0, 60.0, dist);

// Rock: lumpy, pitted; on the deep walls it is fractured along thin dark joints.
float lump = fb3(q, 1.0);
float joint = 1.0 - smoothstep(0.0, 0.035, abs(n3(q * vec3(1.0, 2.2, 1.0), 0.5) - 0.5));
joint = max(joint, 1.0 - smoothstep(0.0, 0.03, abs(n3(q * vec3(2.0, 0.7, 2.0), 0.25) - 0.5)));
float fract_ = joint * (1.0 - shelf) * rock;
float hRock = lump * 0.9 + fine * 0.2 * nearFade - fract_ * 0.3 + n3(q, 0.25) * 1.4;

// Sediment: current ripples whose crests wander; sharper on the abyssal plain.
float warp = (m1 - 0.5) * 9.0 + (n3(q, 0.5) - 0.5) * 3.0 + (n3(q * vec3(0.4, 1.0, 1.9), 1.0) - 0.5) * 2.4;
float rp = q.x * 6.2831853 * 2.6 + warp;
// Rounded crests: a low lamp then shades each ripple softly instead of ruling hard lines.
float crest = 0.5 + 0.5 * sin(rp);
crest = mix(crest, crest * crest, 0.3);
float rippleAA = 1.0 - smoothstep(0.7, 2.2, fwidth(rp));
float ripple = crest * (0.35 + 0.65 * m2) * rippleAA * (1.0 - trench * 0.7);
float hSed = ripple * mix(0.024, 0.02, shelf) + fine * 0.006 * nearFade;

float h = mix(hSed, hRock, rock);
N = bumpN(N, vRel, h, 1.0);

// Colour.
vec3 sandShelf = mix(vec3(0.62, 0.56, 0.44), vec3(0.74, 0.69, 0.57), m2);
vec3 ooze = mix(vec3(0.42, 0.39, 0.33), vec3(0.56, 0.53, 0.46), m2);
vec3 silt = mix(vec3(0.3, 0.27, 0.23), vec3(0.4, 0.37, 0.32), m1);
vec3 sediment = mix(mix(sandShelf, ooze, smoothstep(140.0, 600.0, x)), silt, trench);
sediment *= 0.86 + 0.22 * crest * rippleAA;
// Shelf rock carries pink coralline crust and dark red turf; deep rock is bare basalt.
vec3 rockShelf = mix(vec3(0.26, 0.23, 0.2), vec3(0.4, 0.36, 0.3), lump);
float crust = smoothstep(0.52, 0.66, n3(q, 1.0) * 0.6 + m1 * 0.5);
rockShelf = mix(rockShelf, vec3(0.62, 0.34, 0.44), crust * 0.75);
float turf = smoothstep(0.55, 0.7, n3(q + 7.0, 2.0) * 0.5 + m2 * 0.55) * (1.0 - crust);
rockShelf = mix(rockShelf, vec3(0.3, 0.09, 0.07), turf * 0.7);
vec3 basalt = mix(vec3(0.11, 0.11, 0.115), vec3(0.24, 0.23, 0.22), lump);
basalt = mix(basalt, vec3(0.2, 0.15, 0.1), smoothstep(0.6, 0.8, m2) * 0.5);
// A thin dusting of sediment on deep ledges.
vec3 rockCol = mix(rockShelf, basalt, 1.0 - shelf);
rockCol *= 1.0 - fract_ * 0.72;
rockCol = mix(rockCol, sediment, (1.0 - shelf) * smoothstep(0.34, 0.1, slope) * 0.6);
albedo = mix(sediment, rockCol, rock);
albedo *= 0.8 + 0.4 * fine;
spec = mix(0.02, 0.06, rock);
gloss = 14.0;
`;

export class Terrain {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'terrain';
    scene.add(this.group);
    this.material = oceanMaterial({ name: 'terrain', fragPars: TERRAIN_FRAG_PARS, fragSurface: TERRAIN_FRAG });
    this.chunks = new Map(); // key -> { mesh, cx, cz, ready }
    this.pool = [];
    this.queue = [];
    this.job = null;
    this.center = { cx: 1e9, cz: 1e9 };
    this.heights = new Float32Array((N + 3) * (N + 3));
    this.index = this._buildIndex();
    this.pendingCount = 0;
  }

  _buildIndex() {
    const idx = new Uint16Array(N * N * 6);
    let k = 0;
    const V = N + 1;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * V + i, b = a + 1, c = a + V, d = c + 1;
        idx[k++] = a; idx[k++] = c; idx[k++] = b;
        idx[k++] = b; idx[k++] = c; idx[k++] = d;
      }
    }
    return new THREE.BufferAttribute(idx, 1);
  }

  _acquire() {
    let mesh = this.pool.pop();
    if (!mesh) {
      const V = N + 1;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * V * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V * V * 3), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(V * V * 2), 2));
      geo.setIndex(this.index);
      geo.boundingSphere = new THREE.Sphere();
      mesh = new THREE.Mesh(geo, this.material);
      mesh.matrixAutoUpdate = false;
    }
    return mesh;
  }

  /** Re-centre streaming on a world position. */
  setCenter(x, z) {
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
    if (cx === this.center.cx && cz === this.center.cz) return;
    this.center.cx = cx; this.center.cz = cz;
    for (const [key, ch] of this.chunks) {
      if (Math.abs(ch.cx - cx) > RADIUS + 1 || Math.abs(ch.cz - cz) > RADIUS + 1) {
        if (ch.mesh) { this.group.remove(ch.mesh); this.pool.push(ch.mesh); }
        this.chunks.delete(key);
      }
    }
    this.queue.length = 0;
    for (let dz = -RADIUS; dz <= RADIUS; dz++) {
      for (let dx = -RADIUS; dx <= RADIUS; dx++) {
        const key = `${cx + dx},${cz + dz}`;
        if (!this.chunks.has(key)) this.queue.push({ cx: cx + dx, cz: cz + dz, key, d: dx * dx + dz * dz });
      }
    }
    this.queue.sort((a, b) => b.d - a.d); // nearest last, popped first
    if (this.job && !this.queue.some((q) => q.key === this.job.key) && (Math.abs(this.job.cx - cx) > RADIUS || Math.abs(this.job.cz - cz) > RADIUS)) this.job = null;
    this.pendingCount = this.queue.length + (this.job ? 1 : 0);
  }

  /** Spend up to `budgetMs` building chunks. */
  update(budgetMs = 2.5) {
    const start = performance.now();
    while (performance.now() - start < budgetMs) {
      if (!this.job) {
        const next = this.queue.pop();
        if (!next) break;
        if (this.chunks.has(next.key)) continue;
        this.job = { ...next, row: 0 };
      }
      if (this._step(this.job, start, budgetMs)) {
        this._finish(this.job);
        this.job = null;
      }
    }
    this.pendingCount = this.queue.length + (this.job ? 1 : 0);
  }

  _step(job, start, budgetMs) {
    const H = this.heights, W = N + 3;
    const x0 = job.cx * CS - CELL, z0 = job.cz * CS - CELL;
    while (job.row < W) {
      const j = job.row;
      for (let i = 0; i < W; i++) H[j * W + i] = floorRaw(x0 + i * CELL, z0 + j * CELL);
      job.row++;
      if ((job.row & 3) === 0 && performance.now() - start > budgetMs) return job.row >= W;
    }
    return true;
  }

  _finish(job) {
    const mesh = this._acquire();
    const H = this.heights, W = N + 3, V = N + 1;
    const pos = mesh.geometry.attributes.position.array, nrm = mesh.geometry.attributes.normal.array, uvs = mesh.geometry.attributes.uv.array;
    const x0 = job.cx * CS, z0 = job.cz * CS;
    let minY = Infinity, maxY = -Infinity;
    // Positions are local to a chunk origin placed at mid height for precision.
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < V; i++) {
        const h = H[(j + 1) * W + (i + 1)];
        if (h < minY) minY = h;
        if (h > maxY) maxY = h;
      }
    }
    const oy = Math.round((minY + maxY) * 0.5);
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < V; i++) {
        const c = (j + 1) * W + (i + 1), k = (j * V + i) * 3;
        pos[k] = i * CELL; pos[k + 1] = H[c] - oy; pos[k + 2] = j * CELL;
        uvs[(j * V + i) * 2] = rockCover(x0 + i * CELL, z0 + j * CELL);
        const dx = H[c + 1] - H[c - 1], dz = H[c + W] - H[c - W];
        const inv = 1 / Math.hypot(dx, 2 * CELL, dz);
        nrm[k] = -dx * inv; nrm[k + 1] = 2 * CELL * inv; nrm[k + 2] = -dz * inv;
      }
    }
    mesh.geometry.attributes.position.needsUpdate = true;
    mesh.geometry.attributes.normal.needsUpdate = true;
    mesh.geometry.attributes.uv.needsUpdate = true;
    const ry = (maxY - minY) * 0.5;
    mesh.geometry.boundingSphere.center.set(CS / 2, (minY + maxY) * 0.5 - oy, CS / 2);
    mesh.geometry.boundingSphere.radius = Math.hypot(CS * 0.71, ry) + 1;
    mesh.position.set(job.cx * CS, oy, job.cz * CS);
    mesh.updateMatrix();
    mesh.updateMatrixWorld(true);
    this.group.add(mesh);
    this.chunks.set(job.key, { mesh, cx: job.cx, cz: job.cz });
  }

  /** True when every chunk around the current centre is built. */
  get ready() {
    return this.pendingCount === 0;
  }
}
