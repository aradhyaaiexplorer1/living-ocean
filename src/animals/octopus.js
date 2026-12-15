// Two-spot octopus (Octopus bimaculatus) and the reef crabs it hunts.
//
// One field of chromatophore expansion drives the skin at every distance: far away it is
// read as coverage, close up the same numbers size each pigment sac, so zooming in never
// swaps one picture for another. The arms are kinematic chains bent in the vertex shader
// from a few numbers per arm.

import * as THREE from 'three';
import { Animal } from './base.js';
import { Anatomy } from './anatomy.js';
import { SPECIES } from './species.js';
import { oceanMaterial, U } from '../core/shading.js';
import { mulberry32, clamp, lerp, damp, smoothstep } from '../core/rng.js';
import { floorY, rockCover } from '../world/geography.js';

const TAU = Math.PI * 2;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const m4 = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
const f5 = (x) => x.toFixed(5);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };

// ------------------------------------------------------------------ the seabed as drawn
// The terrain mesh is a 3 m lattice of floorY samples (terrain.js: CS / N), split into two
// triangles per cell. An animal a few centimetres tall has to stand on that surface, not
// on the finer analytic one, or it floats or sinks.
const CELL = 3;
class Ground {
  constructor() { this.ix = NaN; this.iz = NaN; this.a = 0; this.b = 0; this.c = 0; this.d = 0; this.nx = 0; this.ny = 1; this.nz = 0; }
  /** Height of the drawn seabed; also leaves the surface normal in nx, ny, nz. */
  at(x, z) {
    const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
    if (ix !== this.ix || iz !== this.iz) {
      this.ix = ix; this.iz = iz;
      const x0 = ix * CELL, z0 = iz * CELL;
      this.a = floorY(x0, z0); this.b = floorY(x0 + CELL, z0); this.c = floorY(x0, z0 + CELL); this.d = floorY(x0 + CELL, z0 + CELL);
    }
    const fx = x / CELL - ix, fz = z / CELL - iz;
    let gx, gz, y;
    if (fx + fz <= 1) { gx = this.b - this.a; gz = this.c - this.a; y = this.a + gx * fx + gz * fz; }
    else { gx = this.d - this.c; gz = this.d - this.b; y = this.d - gx * (1 - fx) - gz * (1 - fz); }
    const inv = 1 / Math.hypot(gx, CELL, gz);
    this.nx = -gx * inv; this.ny = CELL * inv; this.nz = -gz * inv;
    return y;
  }
}
const groundProbe = new Ground();

// ------------------------------------------------------------------ rest shape (body units: mantle length = 1)
const ARM_L = 3.3, ARM_R = 0.088, ARM_TIP = 0.004;
const CROWN_R = 0.17, CROWN_Y = 0.14;
const WEB_X = 0.3; // how far out along the arms the web reaches, as a fraction of arm length
const A_END = 1.62; // spine length from the mantle tip to the mouth
const EYE_A = 1.19, EYE_TH = 0.92, EYE_H = 0.085, EYE_S = 0.1, EYE_R = 0.07;
const OCE_A = 1.455, OCE_TH = 1.52, OCE_R = 0.1;
// Lattice pitch of the largest pigment sacs. Sizes are not verified for this species; the
// spacing is chosen so single sacs resolve when the camera is a few centimetres away.
const PITCH = 0.0036;
const armRad = (x) => ARM_R * Math.pow(Math.max(1 - x, 0), 0.8) + ARM_TIP;

const PROF_PTS = [[0.42, 0.33], [0.72, 0.305], [1.0, 0.205], [1.17, 0.24], [1.33, 0.225], [1.52, 0.31], [A_END, 0.325]];
function bodyR(a) {
  if (a <= 0.42) { const x = 1 - a / 0.42; return 0.33 * Math.sqrt(Math.max(0, 1 - x * x)); }
  const P = PROF_PTS;
  let i = 0;
  while (i < P.length - 2 && a > P[i + 1][0]) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
  const t = clamp((a - p1[0]) / (p2[0] - p1[0]), 0, 1);
  const m1 = i === 0 ? 0 : ((p2[1] - p0[1]) / (p2[0] - p0[0])) * (p2[0] - p1[0]);
  const m2 = ((p3[1] - p1[1]) / Math.max(p3[0] - p1[0], 1e-6)) * (p2[0] - p1[0]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}
// The spine runs level along the mantle, then bends down through the head into the arm crown.
const spineTilt = (a) => -0.1 + 1.45 * smoothstep(0.92, 1.5, a);
const SPINE_N = 324;
const SPINE = new Float32Array((SPINE_N + 1) * 2);
{
  let y = 0.11, z = 0.0;
  const h = A_END / SPINE_N;
  SPINE[SPINE_N * 2] = y; SPINE[SPINE_N * 2 + 1] = z;
  for (let i = SPINE_N - 1; i >= 0; i--) {
    const g = spineTilt((i + 0.5) * h);
    y += Math.sin(g) * h; z -= Math.cos(g) * h;
    SPINE[i * 2] = y; SPINE[i * 2 + 1] = z;
  }
}
function spineAt(a, out) {
  const f = clamp(a / A_END, 0, 1) * SPINE_N, i = Math.min(SPINE_N - 1, Math.floor(f)), t = f - i;
  return out.set(0, lerp(SPINE[i * 2], SPINE[i * 2 + 2], t), lerp(SPINE[i * 2 + 1], SPINE[i * 2 + 3], t));
}
const mantleW = (a) => 1 - smoothstep(0.86, 1.08, a);
const crownW = (a) => smoothstep(1.2, 1.48, a);
/** A point on the resting body: `a` along the spine, `th` round it from the dorsal midline. */
function bodyPoint(a, th, out, inset = 0) {
  const g = spineTilt(a);
  let r = bodyR(a);
  const r0 = r;
  for (let s = -1; s <= 1; s += 2) {
    const dth = angDiff(s * EYE_TH, th), da = a - EYE_A;
    r += EYE_H * Math.exp(-(da * da + r0 * dth * r0 * dth) / (EYE_S * EYE_S));
  }
  r = Math.max(r - inset, 0);
  const wm = mantleW(a), head = Math.exp(-((a - 1.22) * (a - 1.22)) / 0.035);
  const sx = Math.sin(th), cn = Math.cos(th);
  const wx = 1 + 0.07 * wm;
  // The belly is flatter than the back, and the throat is tucked in where the spine bends.
  const wy = cn >= 0 ? 1 - 0.07 * wm : (1 - 0.3 * wm) * (1 - 0.5 * head);
  spineAt(a, out);
  out.x = sx * r * wx;
  out.y += cn * r * wy * Math.cos(g);
  out.z += cn * r * wy * Math.sin(g);
  return out;
}
const NECK = spineAt(1.0, new THREE.Vector3());
const HEAD_PIVOT = spineAt(1.24, new THREE.Vector3());
const FOCUS0 = new THREE.Vector3(0, NECK.y - 0.06, NECK.z + 0.06); // where a camera should look: between head and mantle
// Frames for the features painted onto the right side of the head; the left is mirrored.
function surfaceFrame(a, th) {
  const p = bodyPoint(a, th, new THREE.Vector3());
  const pa = bodyPoint(a + 0.004, th, new THREE.Vector3()).sub(p).normalize();
  const pt = bodyPoint(a, th + 0.01, new THREE.Vector3()).sub(p).normalize();
  const n = new THREE.Vector3().crossVectors(pa, pt).normalize();
  return { p, pa, pt, n };
}
const EYE_F = surfaceFrame(EYE_A, EYE_TH);
const OCE_F = surfaceFrame(OCE_A, OCE_TH);
// The pupil stays level: its long axis is the horizontal direction lying in the eye's surface.
const EYE_HZ = new THREE.Vector3(0, 1, 0).cross(EYE_F.n).normalize();
const EYE_UP = new THREE.Vector3().crossVectors(EYE_F.n, EYE_HZ).normalize();
const OCE_HZ = new THREE.Vector3(0, 1, 0).cross(OCE_F.n).normalize();
const OCE_UP = new THREE.Vector3().crossVectors(OCE_F.n, OCE_HZ).normalize();
const vec3s = (v) => `vec3(${f5(v.x)}, ${f5(v.y)}, ${f5(v.z)})`;

// Meridian arc length against girth, so the fragment shader can lay rows of sacs round the body.
const PROF_N = 32;
const PROF = new Float32Array(PROF_N + 1);
let BODY_M = 0;
const meridian = (() => {
  const n = 400, tab = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) {
    const a0 = ((i - 1) / n) * A_END, a1 = (i / n) * A_END;
    tab[i] = tab[i - 1] + Math.hypot(a1 - a0, bodyR(a1) - bodyR(a0));
  }
  BODY_M = tab[n];
  for (let k = 0; k <= PROF_N; k++) {
    const m = (k / PROF_N) * BODY_M;
    let i = 0;
    while (i < n && tab[i + 1] < m) i++;
    PROF[k] = Math.max(bodyR(((i + (m - tab[i]) / Math.max(tab[i + 1] - tab[i], 1e-9)) / n) * A_END), 0.004);
  }
  return (a) => { const f = clamp(a / A_END, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)); return lerp(tab[i], tab[i + 1], f - i); };
})();

// ------------------------------------------------------------------ geometry
class Builder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.part = []; this.warp = []; this.idx = []; }
  get count() { return this.pos.length / 3; }
  vert(px, py, pz, nx, ny, nz, u, v, part, w0 = 0, w1 = 0) {
    this.pos.push(px, py, pz); this.nor.push(nx, ny, nz); this.uv.push(u, v); this.part.push(part); this.warp.push(w0, w1);
    return this.pos.length / 3 - 1;
  }
  /** Add a finished piece in rest pose. `weights(p)` says how far each point follows the mantle and the arm crown. */
  add(geo, id, weights, part = 0) {
    const base = this.count, p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      v1.fromBufferAttribute(p, i);
      const w = weights(v1);
      this.vert(v1.x, v1.y, v1.z, n.getX(i), n.getY(i), n.getZ(i), id, u ? u.getY(i) : 0, part, w[0], w[1]);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(base + geo.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    geo.dispose();
    return this;
  }
  build(radius = 4.4) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aWarp', new THREE.Float32BufferAttribute(this.warp, 2));
    g.setIndex(this.idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), radius);
    return g;
  }
}

function addBag(B, rings, segs) {
  const base = B.count, w = segs + 1;
  const pa = new THREE.Vector3(), pt = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    // Rows crowd toward the closed tip of the mantle, where the surface turns fastest.
    const a = Math.max(A_END * Math.pow(i / rings, 1.35), 0.0015);
    for (let j = 0; j <= segs; j++) {
      const th = -Math.PI + (j / segs) * TAU; // the seam runs along the belly
      bodyPoint(a, th, p);
      bodyPoint(a + 0.004, th, pa).sub(p);
      bodyPoint(a, th + 0.012, pt).sub(p);
      n.crossVectors(pa, pt).normalize();
      B.vert(p.x, p.y, p.z, n.x, n.y, n.z, meridian(a), j / segs, 0, mantleW(a), crownW(a));
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = base + i * w + j, b = a + w, c = a + 1, d = b + 1;
    B.idx.push(a, b, c, c, b, d);
  }
}
function addArms(B, nu, nv, part = 1) {
  for (let k = 0; k < 8; k++) {
    const base = B.count, w = nv + 1;
    for (let i = 0; i <= nu; i++) {
      const x = 1 - Math.pow(1 - i / nu, 1.5); // more rings toward the tip, where the arm curls
      for (let j = 0; j <= nv; j++) B.vert(x, (j / nv) * TAU, k, 0, 1, 0, x, j / nv, part);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = base + i * w + j, b = a + 1, c = a + w, d = c + 1;
      B.idx.push(a, b, c, b, d, c);
    }
  }
}
function addWeb(B, nx, nw) {
  for (let k = 0; k < 8; k++) {
    const base = B.count, w = nw + 1;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nw; j++) B.vert(i / nx, j / nw, k, 0, 1, 0, i / nx, j / nw, 2);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nw; j++) {
      const a = base + i * w + j, b = a + w, c = a + 1, d = b + 1;
      B.idx.push(a, b, c, b, d, c);
    }
  }
}
// Two staggered rows of suckers down each arm, shrinking with the arm.
const CUP = [[0.44, 0.3, -0.55, 0.83], [0.76, 0.62, 0.25, 0.97], [1.0, 0.0, 0.8, 0.6]]; // radius, height, normal out, normal up
function addSuckers(B, segs) {
  let count = 0;
  for (let k = 0; k < 8; k++) {
    let x = 0.05, row = 1;
    while (x < 0.93) {
      const base = B.count;
      B.vert(x, row, k, 0.14, 0, 1, 0, 0, 3);
      for (const [rho, h, no, nu] of CUP) for (let s = 0; s < segs; s++) B.vert(x, row, k, h, no, nu, rho, (s / segs) * TAU, 3);
      for (let s = 0; s < segs; s++) {
        const s1 = (s + 1) % segs;
        B.idx.push(base, base + 1 + s, base + 1 + s1);
        for (let r = 0; r < CUP.length - 1; r++) {
          const i0 = base + 1 + r * segs, o0 = i0 + segs;
          B.idx.push(i0 + s, o0 + s, o0 + s1, i0 + s, o0 + s1, i0 + s1);
        }
      }
      x += (0.42 * armRad(x) * 1.22) / ARM_L;
      row = -row;
      count++;
    }
  }
  return count;
}

const ellipsoid = (rx, ry, rz, x, y, z, ws = 14, hs = 10) => { const g = new THREE.SphereGeometry(1, ws, hs); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
const tube = (pts, r, segs = 20, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), segs, r, rad, false);
const W_MANTLE = () => [1, 0], W_HEAD = () => [0, 0], W_CROWN = () => [0, 1];

let GEO = null;
function buildGeometry() {
  if (GEO) return GEO;
  const G = {};
  let B = new Builder();
  addBag(B, 46, 44); addArms(B, 46, 10); addWeb(B, 9, 10);
  G.skin = B.build();
  B = new Builder();
  addBag(B, 16, 16); addArms(B, 14, 5); addWeb(B, 3, 3);
  G.skinLow = B.build();
  B = new Builder();
  addBag(B, 36, 36);
  G.bag = B.build(1.8);
  B = new Builder();
  addArms(B, 30, 8);
  G.suckerCount = addSuckers(B, 8);
  G.arms = B.build();

  const s = (a) => spineAt(a, new THREE.Vector3());
  // Funnel: leaves the mantle opening under the neck and points out low on the left side.
  {
    const f0 = bodyPoint(0.97, -2.2, new THREE.Vector3(), 0.1), f1 = bodyPoint(1.02, -2.05, new THREE.Vector3(), 0.0), f2 = bodyPoint(1.1, -1.95, new THREE.Vector3(), -0.08);
    f2.z += 0.05; f2.y -= 0.02;
    const g = tube([[f0.x, f0.y, f0.z], [f1.x, f1.y, f1.z], [f2.x, f2.y, f2.z]], 1, 14, 12);
    // Taper toward the open end and remember how far along each ring is.
    const p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal;
    const curve = new THREE.CatmullRomCurve3([f0, f1, f2]);
    for (let i = 0; i < p.count; i++) {
      const t = u.getX(i);
      curve.getPointAt(clamp(t, 0, 1), v1);
      const r = lerp(0.085, 0.05, t);
      p.setXYZ(i, v1.x + n.getX(i) * r, v1.y + n.getY(i) * r, v1.z + n.getZ(i) * r);
      u.setXY(i, 0, t);
    }
    B = new Builder();
    B.add(g, 0, () => [0.45, 0]);
    G.funnel = B.build(1.2);
    G.funnelTip = f2.clone();
  }
  // Eyes: the globes that sit under the painted pupils.
  {
    B = new Builder();
    for (let sgn = -1; sgn <= 1; sgn += 2) {
      const c = EYE_F.p.clone().addScaledVector(EYE_F.n, -0.052);
      c.x *= sgn;
      B.add(ellipsoid(EYE_R, EYE_R, EYE_R, c.x, c.y, c.z, 20, 14), sgn, W_HEAD);
    }
    G.eyes = B.build(1.2);
  }
  // Gills and the three hearts, in the mantle cavity.
  {
    B = new Builder();
    const sys = s(0.5);
    for (let sgn = -1; sgn <= 1; sgn += 2) {
      const a0 = s(0.42), a1 = s(0.68), a2 = s(0.9);
      const g = tube([[sgn * 0.1, a0.y - 0.1, a0.z], [sgn * 0.17, a1.y - 0.11, a1.z], [sgn * 0.13, a2.y - 0.1, a2.z]], 1, 24, 10);
      const p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal;
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(sgn * 0.1, a0.y - 0.1, a0.z), new THREE.Vector3(sgn * 0.17, a1.y - 0.11, a1.z), new THREE.Vector3(sgn * 0.13, a2.y - 0.1, a2.z)]);
      for (let i = 0; i < p.count; i++) {
        const t = u.getX(i);
        curve.getPointAt(clamp(t, 0, 1), v1);
        // A feather: widest near the base, with a ruffle for the leaflets.
        const r = 0.062 * Math.pow(Math.sin(Math.PI * clamp(0.08 + t * 0.9, 0, 1)), 0.6) * (1 + 0.22 * Math.sin(t * 95));
        p.setXYZ(i, v1.x + n.getX(i) * r * 0.7, v1.y + n.getY(i) * r * 1.15, v1.z + n.getZ(i) * r);
        u.setXY(i, 0, t);
      }
      g.computeVertexNormals();
      B.add(g, 0, W_MANTLE);
      B.add(ellipsoid(0.045, 0.045, 0.05, sgn * 0.085, a0.y - 0.1, a0.z - 0.035), 1, W_MANTLE);
      B.add(tube([[sgn * 0.085, a0.y - 0.1, a0.z - 0.03], [sgn * 0.045, sys.y - 0.085, sys.z - 0.02], [0, sys.y - 0.07, sys.z]], 0.012, 8, 6), 2, W_MANTLE);
    }
    B.add(ellipsoid(0.05, 0.045, 0.075, 0, sys.y - 0.07, sys.z), 2, W_MANTLE);
    G.gills = B.build(1.6);
    G.gillFocus = new THREE.Vector3(0.15, s(0.66).y - 0.1, s(0.66).z);
    G.heartFocus = new THREE.Vector3(0, sys.y - 0.07, sys.z);
  }
  // Ink sac under the digestive gland, with its duct running forward to the funnel.
  {
    B = new Builder();
    const c = s(0.66), d1 = s(0.86), d2 = s(0.98);
    B.add(ellipsoid(0.15, 0.12, 0.2, 0, c.y + 0.035, c.z, 18, 12), 0, W_MANTLE);
    B.add(ellipsoid(0.042, 0.036, 0.1, 0, c.y - 0.115, c.z + 0.03), 1, W_MANTLE);
    B.add(tube([[0, c.y - 0.115, c.z + 0.11], [-0.02, d1.y - 0.13, d1.z], [-0.07, d2.y - 0.13, d2.z + 0.02]], 0.011, 10, 6), 1, W_MANTLE);
    G.ink = B.build(1.6);
    G.inkFocus = new THREE.Vector3(0, c.y - 0.115, c.z + 0.03);
  }
  // Brain: a ring round the gullet between the eyes, an optic lobe behind each eye, and a nerve cord down every arm.
  {
    B = new Builder();
    const c = s(1.2), g = spineTilt(1.2), g0 = s(0.95), g1 = s(1.42), g2 = s(A_END);
    const ring = new THREE.TorusGeometry(0.05, 0.03, 10, 20);
    ring.rotateX(-g);
    ring.translate(c.x, c.y, c.z);
    B.add(ring, 0, W_HEAD);
    for (let sgn = -1; sgn <= 1; sgn += 2) {
      const e = EYE_F.p.clone().addScaledVector(EYE_F.n, -0.16);
      B.add(ellipsoid(0.05, 0.04, 0.045, sgn * e.x * 0.9, e.y, e.z), 0, W_HEAD);
      B.add(tube([[sgn * 0.05, c.y, c.z], [sgn * e.x * 0.6, (c.y + e.y) / 2, (c.z + e.z) / 2], [sgn * e.x * 0.9, e.y, e.z]], 0.014, 6, 6), 0, W_HEAD);
    }
    B.add(tube([[0, g0.y - 0.02, g0.z], [c.x, c.y, c.z], [0, g1.y, g1.z], [0, g2.y + 0.02, g2.z]], 0.012, 16, 6), 1, (p) => [0, smoothstep(c.y - 0.02, g2.y, p.y)]);
    for (let k = 0; k < 8; k++) {
      const phi = (k + 0.5) * (Math.PI / 4);
      const bx = Math.sin(phi) * CROWN_R, bz = Math.cos(phi) * CROWN_R;
      B.add(tube([[bx * 0.25, c.y - 0.03, c.z + bz * 0.2], [bx * 0.75, (c.y + CROWN_Y) / 2, bz * 0.75 + c.z * 0.4], [bx, CROWN_Y, bz]], ARM_R * 0.16, 8, 5), 0, (p) => [0, smoothstep(c.y - 0.03, CROWN_Y, p.y)]);
    }
    addArms(B, 24, 5);
    G.brain = B.build();
    G.brainFocus = c.clone();
  }
  // Beak, in the middle of the arm crown.
  {
    B = new Builder();
    const m = s(A_END);
    for (let sgn = -1; sgn <= 1; sgn += 2) {
      const g = new THREE.ConeGeometry(0.048, 0.1, 12, 4);
      const p = g.attributes.position;
      // Hook the tip toward the other half.
      for (let i = 0; i < p.count; i++) { const t = (0.05 - p.getY(i)) / 0.1; p.setZ(i, p.getZ(i) * (sgn > 0 ? 1 : 0.8) - sgn * 0.035 * t * t); p.setX(i, p.getX(i) * 0.8); }
      g.computeVertexNormals();
      g.rotateX(Math.PI);
      g.translate(0, m.y - 0.045, m.z + sgn * 0.03);
      B.add(g, sgn, W_CROWN);
    }
    B.add(ellipsoid(0.07, 0.05, 0.07, 0, m.y + 0.01, m.z), 2, W_CROWN);
    G.beak = B.build(1.2);
    G.beakFocus = new THREE.Vector3(0, m.y - 0.05, m.z);
  }
  GEO = G;
  return G;
}

// ------------------------------------------------------------------ shaders
const CONSTS = /* glsl */ `
const float ARM_L = ${f5(ARM_L)};
const float ARM_R = ${f5(ARM_R)};
const float ARM_TIP = ${f5(ARM_TIP)};
const float CROWN_R = ${f5(CROWN_R)};
const float CROWN_Y = ${f5(CROWN_Y)};
const float WEB_X = ${f5(WEB_X)};
const float BODY_M = ${f5(BODY_M)};
const float PITCH = ${f5(PITCH)};
const vec3 NECK = ${vec3s(NECK)};
const vec3 HEAD_PIVOT = ${vec3s(HEAD_PIVOT)};
`;

const OCTO_VERT = /* glsl */ `
uniform vec4 uArmA[8];  // per arm: swing, lift at the base, bend, extra bend toward the tip (radians)
uniform vec4 uArmB[8];  // per arm: curl upward, extra curl at the tip, stretch, how far the base lift carries
uniform float uArmT;
uniform float uWig;
uniform float uGroundY; // the seabed in body units; far below while swimming
uniform vec4 uPose;     // breath, flatten, jet stretch, swing of the arm crown
uniform vec4 uPose2;    // mantle pitch, mantle yaw, jet squeeze
uniform float uRadK;    // 1 for the skin; smaller for what runs inside the arms
uniform float uInset;   // depth of this layer beneath the skin
uniform float uDetail;
attribute float aPart;
attribute vec2 aWarp;   // how far a rest-pose point follows the mantle (x) and the arm crown (y)
varying vec4 vSkin;     // along, around, part, distance along the whole animal
varying vec3 vRest;
varying float vOral;
${CONSTS}
float armRad(float x){ return ARM_R * pow(max(1.0 - x, 0.0), 0.8) + ARM_TIP; }
// When jetting the arm crown swings up behind the head so the arms can trail.
vec3 crownSwing(vec3 p, float w){
  float a = -uPose.w * w, c = cos(a), s = sin(a);
  vec3 q = p - HEAD_PIVOT;
  q.yz = vec2(q.y * c - q.z * s, q.y * s + q.z * c);
  return HEAD_PIVOT + q;
}
float groundLift(float y, float g){ float d = y - g; return g + 0.5 * (d + sqrt(d * d + 0.0012)); }
// Everything built in the rest pose (skin of the body, eyes, organs) moves through this.
vec3 bodyWarp(vec3 p, vec2 w){
  vec3 q = p - NECK;
  q.xy *= 1.0 + w.x * (0.05 * uPose.x - 0.2 * uPose2.z);
  q.z *= 1.0 + w.x * 0.24 * uPose.z;
  float a = uPose2.x * w.x, c = cos(a), s = sin(a);
  q.yz = vec2(q.y * c - q.z * s, q.y * s + q.z * c);
  a = uPose2.y * w.x; c = cos(a); s = sin(a);
  q.xz = vec2(q.x * c + q.z * s, -q.x * s + q.z * c);
  p = crownSwing(NECK + q, w.y);
  p.y *= 1.0 - 0.36 * uPose.y;
  p.x *= 1.0 + 0.16 * uPose.y * w.x;
  p.y = groundLift(p.y, uGroundY + 0.004);
  return p;
}
vec3 armDir(vec4 A, vec4 B, float phi, float k, float x){
  float wig = uWig * x;
  float az = phi + A.x + A.z * x + A.w * x * x * x + wig * sin(x * 7.0 - uArmT * 1.1 + k * 2.4);
  float el = A.y * mix(exp(-7.0 * x), 1.0, B.w) + B.x * x + B.y * x * x * x + wig * 0.6 * sin(x * 5.0 - uArmT * 0.8 + k * 1.3);
  float ce = cos(el);
  return vec3(sin(az) * ce, sin(el), cos(az) * ce);
}
// Centre line of an arm: integrate its direction from the crown out to x (0 base .. 1 tip).
void armFrame(float k, float x, out vec3 P, out vec3 T, out float rad){
  int ik = int(k + 0.5);
  vec4 A = uArmA[ik], B = uArmB[ik];
  float phi = (k + 0.5) * 0.7853982;
  float L = ARM_L * B.z, thin = inversesqrt(max(B.z, 0.2));
  vec3 p = crownSwing(vec3(sin(phi) * CROWN_R, CROWN_Y, cos(phi) * CROWN_R), 1.0);
  p.y *= 1.0 - 0.36 * uPose.y;
  float cs = cos(-uPose.w), sn = sin(-uPose.w);
  float h = x / 14.0;
  for (int j = 0; j < 14; j++){
    float xi = (float(j) + 0.5) * h;
    vec3 d = armDir(A, B, phi, k, xi);
    d.yz = vec2(d.y * cs - d.z * sn, d.y * sn + d.z * cs);
    p += d * (h * L);
    p.y = max(p.y, uGroundY + armRad(xi) * thin * 0.8);
  }
  vec3 d = armDir(A, B, phi, k, x);
  d.yz = vec2(d.y * cs - d.z * sn, d.y * sn + d.z * cs);
  P = p; T = d; rad = armRad(x) * thin;
}
void armBasis(float k, vec3 T, out vec3 side, out vec3 up){
  side = cross(vec3(0.0, 1.0, 0.0), T);
  float sl = length(side);
  float phi = (k + 0.5) * 0.7853982;
  side = sl > 0.05 ? side / sl : vec3(cos(phi), 0.0, -sin(phi));
  up = cross(T, side);
}
float webReach(float w){ return WEB_X * (1.0 - 0.55 * pow(max(sin(3.14159265 * clamp(w, 0.0, 1.0)), 0.0), 0.7)); }
vec3 webPoint(float k, float xw, float w){
  float x = xw * webReach(w);
  vec3 Pa, Ta, Pb, Tb; float ra, rb;
  armFrame(k, x, Pa, Ta, ra);
  armFrame(mod(k + 1.0, 8.0), x, Pb, Tb, rb);
  return mix(Pa, Pb, w);
}
`;

const OCTO_DEFORM = /* glsl */ `
  if (aPart < 0.5) {
    vec3 P0 = bodyWarp(position, aWarp);
    vec3 t1 = normalize(cross(normal, abs(normal.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 t2 = cross(normal, t1);
    objectNormal = normalize(cross(bodyWarp(position + t1 * 0.01, aWarp) - P0, bodyWarp(position + t2 * 0.01, aWarp) - P0));
    transformed = P0 - objectNormal * uInset;
    vSkin = vec4(uv.x, uv.y, 0.0, uv.x);
    vRest = position; vOral = 0.0;
  } else if (aPart < 1.5) {
    float k = position.z, th = position.y;
    vec3 P, T, side, up; float r;
    armFrame(k, position.x, P, T, r);
    armBasis(k, T, side, up);
    objectNormal = cos(th) * side + sin(th) * up;
    transformed = P + objectNormal * (r * uRadK);
    float m = position.x * ARM_L, phi = (k + 0.5) * 0.7853982;
    vec3 rd = vec3(sin(phi), 0.0, cos(phi));
    vSkin = vec4(m, uv.y, 1.0, BODY_M + m);
    vRest = rd * (CROWN_R + m * 0.6) + vec3(0.0, CROWN_Y, 0.0) + (cos(th) * vec3(rd.z, 0.0, -rd.x) + sin(th) * vec3(0.0, 1.0, 0.0)) * armRad(position.x);
    vOral = smoothstep(0.15, 0.85, -sin(th));
  } else if (aPart < 2.5) {
    float k = position.z;
    vec3 W0 = webPoint(k, position.x, position.y);
    vec3 Wx = webPoint(k, position.x + 0.04, position.y) - W0;
    vec3 Ww = webPoint(k, position.x, position.y + 0.04) - W0;
    objectNormal = normalize(cross(Wx, Ww));
    transformed = W0 - objectNormal * uInset;
    float m = position.x * webReach(position.y) * ARM_L, phi = (k + 0.5 + position.y) * 0.7853982;
    vSkin = vec4(m, position.y, 2.0, BODY_M + m);
    vRest = vec3(sin(phi), 0.0, cos(phi)) * (CROWN_R + m * 0.6) + vec3(0.0, CROWN_Y, 0.0);
    vOral = 0.0;
  } else {
    float k = position.z;
    vec3 P, T, side, up; float r;
    armFrame(k, position.x, P, T, r);
    armBasis(k, T, side, up);
    float th = -1.5707963 + position.y * 0.52;
    vec3 n = cos(th) * side + sin(th) * up;
    vec3 radial = T * cos(uv.y) + cross(n, T) * sin(uv.y);
    // Suckers grow in as the camera comes close enough to resolve them.
    float R = 0.42 * r * smoothstep(0.0, 0.6, uDetail);
    transformed = P + n * (r * 0.9 + R * normal.x) + radial * (R * uv.x);
    objectNormal = normalize(n * normal.z + radial * normal.y);
    vSkin = vec4(position.x * ARM_L, uv.x, 3.0, 0.0);
    vRest = vec3(0.0); vOral = 1.0;
  }
`;

const BUMP = /* glsl */ `
vec3 bumpN(vec3 N, vec3 p, float h, float strength){
  vec3 dpdx = dFdx(p), dpdy = dFdy(p);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * N - strength * g);
}
`;

const OCTO_FRAG_PARS = /* glsl */ `
varying vec4 vSkin;
varying vec3 vRest;
varying float vOral;
uniform float uProf[${PROF_N + 1}];
uniform vec4 uPat;    // overall expansion, blotches, bands, fine patches
uniform vec4 uPat2;   // drive to the yellow, red and brown sacs; papillae
uniform vec4 uWave;   // a wave of drive: where it is along the animal, strength, width; w: how much each sac wanders
uniform float uSkinT;
uniform float uPupil;
uniform float uSeed;
uniform float uMetres;
${CONSTS}
const vec3 EYE_P = ${vec3s(EYE_F.p)};
const vec3 EYE_N = ${vec3s(EYE_F.n)};
const vec3 EYE_HZ = ${vec3s(EYE_HZ)};
const vec3 EYE_UP = ${vec3s(EYE_UP)};
const vec3 OCE_P = ${vec3s(OCE_F.p)};
const vec3 OCE_N = ${vec3s(OCE_F.n)};
const vec3 OCE_HZ = ${vec3s(OCE_HZ)};
const vec3 OCE_UP = ${vec3s(OCE_UP)};
const float EYE_R = ${f5(EYE_R)};
const float OCE_R = ${f5(OCE_R)};
// Light passed by each class of pigment, and the share of skin a sac covers when shut and when open.
const vec3 T_YEL = vec3(0.93, 0.70, 0.22);
const vec3 T_RED = vec3(0.78, 0.27, 0.13);
const vec3 T_BRN = vec3(0.21, 0.12, 0.08);
const float A0 = 0.02;
const float A1 = 0.78;
${BUMP}
float profR(float m){
  float x = clamp(m / BODY_M, 0.0, 1.0) * ${f5(PROF_N)};
  int i = int(min(x, ${f5(PROF_N - 1)}));
  return mix(uProf[i], uProf[i + 1], x - float(i));
}
float rowCirc(float m, float part){
  if (part < 0.5) return 6.2831853 * profR(m);
  if (part < 1.5) return 6.2831853 * (ARM_R * pow(max(1.0 - m / ARM_L, 0.0), 0.8) + ARM_TIP);
  return 0.7654 * (CROWN_R + m);
}
// One row of sacs round the body. Each sac takes the drive at this spot, plus a little of its own.
float sacRow(float row, float mf, float c, float part, float pitch, float cls, float drive, float aa, inout float strands){
  float circ = rowCirc((row + 0.5) * pitch, part);
  float n = max(floor(circ / pitch + 0.5), 1.0);
  float cc = c * n + hash12(vec2(row, cls * 7.3 + uSeed));
  float j = floor(cc), fj = cc - j;
  float cw = circ / (n * pitch);
  float sum = 0.0;
  for (int s = 0; s < 2; s++){
    float jj = s == 0 ? j : j + (fj > 0.5 ? 1.0 : -1.0);
    float id = mod(jj, n);
    vec2 h = hash22(vec2(row * 1.37 + cls * 31.0, id * 1.91 + uSeed));
    float h2 = hash12(vec2(id * 3.7 + 11.0, row * 2.3 + cls * 5.0));
    vec2 d = vec2(mf - (row + 0.5 + (h.y - 0.5) * 0.4), (cc - (jj + 0.5 + (h.x - 0.5) * 0.4)) * cw);
    float e = clamp(drive + uWave.w * (0.2 * (h2 - 0.5) + 0.09 * sin(uSkinT * (1.2 + 2.6 * h.x) + h.y * 6.2831853)), 0.02, 1.0);
    float rho = sqrt((A0 + (A1 - A0) * e) / 3.14159265);
    float re = max(rho, aa), dist = length(d);
    // Blurred edges keep the sac's area, so a patch of skin averages to the same tone at any zoom.
    float mk = (rho * rho / (re * re + 0.2 * aa * aa)) * (1.0 - smoothstep(re - aa, re + aa, dist));
    sum += mk * mix(0.97, 0.74, e) * (0.86 + 0.14 * (1.0 - smoothstep(0.0, rho, dist)));
    // The radial muscles that pull the sac open, as faint strands; only at the closest views.
    float sp = pow(abs(cos(atan(d.y, d.x) * 8.0 + h.x * 6.0)), 24.0);
    strands = max(strands, sp * smoothstep(rho, rho + 0.03, dist) * (1.0 - smoothstep(rho + 0.1, rho + 0.42, dist)));
  }
  return sum;
}
float sacs(vec2 sk, float part, float pitch, float cls, float drive, out float wNear, inout float strands){
  float mf = sk.x / pitch + cls * 0.37;
  float fw = max(fwidth(sk.x), fwidth(sk.y) * rowCirc(sk.x, part)) / pitch;
  float e = clamp(drive, 0.02, 1.0);
  float far = (A0 + (A1 - A0) * e) * mix(0.97, 0.74, e) * 0.902;
  wNear = 1.0 - smoothstep(0.2, 0.55, fw);
  if (wNear <= 0.0) return far;
  float row = floor(mf);
  float aa = max(0.7 * fw, 0.03);
  float st = 0.0;
  float near = sacRow(row, mf, sk.y, part, pitch, cls, drive, aa, st) + sacRow(row + (mf - row > 0.5 ? 1.0 : -1.0), mf, sk.y, part, pitch, cls, drive, aa, st);
  strands = max(strands, st * (1.0 - smoothstep(0.02, 0.07, fw)));
  return mix(far, min(near, 1.0), wNear);
}
// Pale reflecting cells under the pigment.
vec3 reflectBase(vec3 rp, float nv, float close){
  float leuco = vnoise3(rp * 22.0 + 9.0);
  vec3 base = mix(vec3(0.64, 0.64, 0.61), vec3(0.9, 0.89, 0.85), leuco);
  vec3 irid = 0.5 + 0.5 * cos(6.2831853 * (nv * 1.3 + vnoise3(rp * 900.0) * 0.8 + vec3(0.0, 0.33, 0.67)));
  return mix(base, base * (0.7 + 0.6 * irid), 0.24 * close);
}
`;

const SKIN_FRAG = /* glsl */ `
  float part = vSkin.z;
  vec3 rp = vRest;
  float along = vSkin.w;
  float onBody = 1.0 - step(0.5, part);
  // The field of drive to the pigment sacs: how far open they are told to be, everywhere on the skin.
  float big = fbm3(rp * 2.6 + uSeed);
  float mid = vnoise3(rp * 9.0 + uSeed * 1.3 + 5.0);
  float fine = vnoise3(rp * 60.0 + 3.0);
  float band = sin(along * 8.5 + (big - 0.5) * 5.0);
  float cloud = sin(dot(rp, vec3(2.1, 1.3, 3.4)) - uSkinT * 0.6 + 4.0 * mid);
  float wv = (along - uWave.x) / uWave.z;
  float raw = uPat.x + uPat.y * ((big - 0.5) * 2.4 + (mid - 0.5) * 0.9) + uPat.z * 0.42 * band + uPat.w * (fine - 0.5) * 0.9
    + 0.04 * cloud + uWave.y * exp(-wv * wv) - 0.4 * vOral;
  vec3 dr = (vec3(raw) + vec3(0.08, 0.0, -0.08) + uPat.y * 0.22 * vec3(sin(big * 19.0), sin(big * 19.0 + 2.1), sin(mid * 13.0 + 4.2))) * uPat2.xyz;
  // False eyespot below each eye: a dark spot holding a blue ring with a spiked outline.
  vec3 rm = vec3(abs(rp.x), rp.y, rp.z);
  vec3 qo = rm - OCE_P;
  vec2 po = vec2(dot(qo, OCE_HZ), dot(qo, OCE_UP)) / OCE_R;
  float dO = length(po);
  float spot = (1.0 - smoothstep(0.84, 1.0, dO)) * onBody * (1.0 - smoothstep(0.07, 0.11, abs(dot(qo, OCE_N))));
  float tooth = pow(abs(cos(atan(po.y, po.x) * 5.5 + 0.4)), 3.0);
  float ring = smoothstep(0.33, 0.4, dO) * (1.0 - smoothstep(0.5 + 0.25 * tooth, 0.57 + 0.25 * tooth, dO)) * spot;
  dr = mix(dr, vec3(0.5, 0.9, 1.0), spot);
  dr = clamp(mix(dr, vec3(0.03), ring), 0.0, 1.0);
  float wN, wN2, strands = 0.0;
  float cY = sacs(vSkin.xy, part, PITCH * 0.62, 1.0, dr.x, wN2, strands);
  float cR = sacs(vSkin.xy, part, PITCH * 0.8, 2.0, dr.y, wN2, strands);
  float cB = sacs(vSkin.xy, part, PITCH, 3.0, dr.z, wN, strands);
  float nv = max(dot(N, V), 0.0);
  vec3 base = reflectBase(rp, nv, wN);
  base = mix(base, vec3(0.1, 0.34, 0.95), ring);
  base += strands * 0.1 * uDetail;
  vec3 skinC = base * mix(vec3(1.0), T_YEL, cY) * mix(vec3(1.0), T_RED, cR) * mix(vec3(1.0), T_BRN, cB);
  // The eye: an iris coloured like the skin round a level slit of a pupil.
  vec3 qe = rm - EYE_P;
  vec2 pe = vec2(dot(qe, EYE_HZ), dot(qe, EYE_UP)) / EYE_R;
  float dE = length(pe);
  float aaE = max(fwidth(dE) * 1.2, 0.01);
  float eyeM = (1.0 - smoothstep(0.9, 1.06, dE)) * onBody * (1.0 - smoothstep(0.06, 0.1, abs(dot(qe, EYE_N))));
  float hs = mix(0.17, 0.6, uPupil);
  float sd = length(max(abs(pe) - vec2(0.62 - hs, 0.0), 0.0)) - hs;
  float streak = vnoise(vec2(atan(pe.y, pe.x) * 9.0, dE * 5.0) + uSeed);
  vec3 iris = mix(vec3(0.5, 0.36, 0.16), vec3(0.88, 0.76, 0.46), streak) * (1.0 - 0.45 * smoothstep(0.6, 1.0, dE));
  eyeM *= 1.0 - smoothstep(0.6, 0.9, abs(pe.y)); // skin closes over the top and bottom of the globe
  skinC = mix(skinC, mix(iris, vec3(0.012), 1.0 - smoothstep(-aaE, aaE, sd)), eyeM);
  // Papillae: the skin can raise itself into bumps.
  float pf = 1.0 - smoothstep(0.3, 1.0, length(fwidth(rp)) * 40.0);
  float hgt = (vnoise3(rp * 38.0 + 2.0) * 0.65 + fine * 0.35) * uPat2.w * pf * (1.0 - eyeM);
  N = bumpN(N, vRel, hgt * 0.014 * uMetres, 1.0);
  albedo = skinC;
  spec = mix(0.2, 0.8, eyeM); gloss = mix(34.0, 150.0, eyeM);
  trans = 0.1 * (1.0 - eyeM); transCol = vec3(0.9, 0.45, 0.3);
`;

const REFLECT_FRAG = /* glsl */ `
  float nvr = max(dot(N, V), 0.0);
  float fwr = max(fwidth(vSkin.x), fwidth(vSkin.y) * rowCirc(vSkin.x, vSkin.z)) / PITCH;
  albedo = reflectBase(vRest, nvr, 1.0 - smoothstep(0.2, 0.55, fwr)) * mix(vec3(1.0), 0.6 + 0.6 * cos(6.2831853 * (nvr * 1.2 + vec3(0.0, 0.33, 0.67))), 0.12);
  spec = 0.5; gloss = 60.0; trans = 0.15;
`;
const MUSCLE_FRAG = /* glsl */ `
  // Fibres run round the mantle.
  float fm = vSkin.x * 240.0 + vnoise(vec2(vSkin.y * 40.0, vSkin.x * 30.0)) * 3.0;
  float fibm = mix(0.5, 0.5 + 0.5 * sin(fm), 1.0 - smoothstep(0.7, 2.6, fwidth(fm)));
  albedo = mix(vec3(0.74, 0.5, 0.5), vec3(0.95, 0.8, 0.78), fibm);
  alpha = 1.0 - smoothstep(${f5(meridian(1.0))}, ${f5(meridian(1.07))}, vSkin.x);
  spec = 0.2; gloss = 30.0; trans = 0.2; transCol = vec3(1.0, 0.6, 0.55);
`;
const ARMS_FRAG = /* glsl */ `
  if (vSkin.z > 2.5) {
    float rho = vSkin.y;
    albedo = mix(vec3(0.72, 0.52, 0.5), vec3(0.95, 0.89, 0.83), smoothstep(0.2, 0.7, rho));
    albedo = mix(albedo, vec3(0.82, 0.72, 0.64), smoothstep(0.85, 1.0, rho));
    spec = 0.35; gloss = 60.0; trans = 0.2; transCol = vec3(1.0, 0.7, 0.6);
  } else {
    float fa = vSkin.y * 163.0 + vnoise(vec2(vSkin.x * 14.0, vSkin.y * 20.0)) * 3.0;
    float fiba = mix(0.5, 0.5 + 0.5 * sin(fa), 1.0 - smoothstep(0.7, 2.6, fwidth(fa)));
    albedo = mix(vec3(0.78, 0.58, 0.57), vec3(0.95, 0.84, 0.8), fiba);
    spec = 0.15; trans = 0.15; transCol = vec3(1.0, 0.6, 0.55);
  }
`;
const FUNNEL_FRAG = /* glsl */ `
  float nf = fbm3(vRest * 9.0 + uSeed);
  vec3 outer = mix(vec3(0.7, 0.62, 0.52), vec3(0.3, 0.17, 0.11), clamp(uPat.x * 0.9 + (nf - 0.5) * uPat.y, 0.0, 1.0));
  albedo = gl_FrontFacing ? outer : vec3(0.42, 0.2, 0.2);
  albedo *= 1.0 - 0.25 * smoothstep(0.85, 1.0, vUv.y);
  spec = 0.3; gloss = 40.0; trans = 0.2; transCol = vec3(1.0, 0.55, 0.45);
`;
const EYES_FRAG = /* glsl */ `
  vec3 ce = EYE_P - EYE_N * 0.052;
  vec3 de3 = normalize(vec3(abs(vRest.x), vRest.y, vRest.z) - ce);
  vec2 pg = vec2(dot(de3, EYE_HZ), dot(de3, EYE_UP)) / 0.8;
  float dg = length(pg), front = smoothstep(0.1, 0.3, dot(de3, EYE_N));
  float hg = mix(0.17, 0.6, uPupil);
  float sg = length(max(abs(pg) - vec2(0.62 - hg, 0.0), 0.0)) - hg;
  vec3 irisg = mix(vec3(0.5, 0.36, 0.16), vec3(0.88, 0.76, 0.46), vnoise(vec2(atan(pg.y, pg.x) * 9.0, dg * 5.0)));
  vec3 globe = mix(vec3(0.86, 0.84, 0.8), irisg, (1.0 - smoothstep(0.9, 1.0, dg)) * front);
  albedo = mix(globe, vec3(0.012), (1.0 - smoothstep(-0.02, 0.02, sg)) * front);
  spec = 0.8; gloss = 150.0;
`;
const GILLS_FRAG = /* glsl */ `
  if (vUv.x < 0.5) {
    float leaf = 0.5 + 0.5 * sin(vUv.y * 95.0);
    albedo = mix(vec3(0.7, 0.42, 0.44), vec3(0.96, 0.84, 0.8), leaf);
    trans = 0.4; transCol = vec3(1.0, 0.6, 0.6);
  } else albedo = vUv.x < 1.5 ? vec3(0.58, 0.3, 0.42) : vec3(0.66, 0.22, 0.3);
  spec = 0.3; gloss = 40.0;
`;
const INK_FRAG = /* glsl */ `
  if (vUv.x < 0.5) { albedo = mix(vec3(0.5, 0.34, 0.2), vec3(0.72, 0.56, 0.34), fbm3(vRest * 14.0)); spec = 0.2; }
  else { albedo = vec3(0.02, 0.02, 0.03); spec = 0.6; gloss = 80.0; }
`;
const BRAIN_FRAG = /* glsl */ `
  albedo = vSkin.z < 0.5 && vUv.x > 0.5 ? vec3(0.8, 0.5, 0.5) : vec3(0.95, 0.88, 0.62);
  spec = 0.25; gloss = 40.0; trans = 0.3; transCol = vec3(1.0, 0.9, 0.6);
`;
const BEAK_FRAG = /* glsl */ `
  if (vUv.x > 1.5) { albedo = vec3(0.78, 0.5, 0.48); spec = 0.2; }
  else { albedo = mix(vec3(0.05, 0.03, 0.02), vec3(0.3, 0.17, 0.08), smoothstep(-0.02, 0.06, vRest.y - ${f5(spineAt(A_END, new THREE.Vector3()).y - 0.045)})); spec = 0.7; gloss = 90.0; }
`;

function buildMaterials(uo, anatomy) {
  const mk = (id, frag, radK = 1, inset = 0) => {
    const m = oceanMaterial({
      name: 'octopus-' + id, anatomy: true, transparent: true, depthWrite: true, side: THREE.DoubleSide,
      vertexPars: OCTO_VERT, vertexDeform: OCTO_DEFORM, fragPars: OCTO_FRAG_PARS, fragSurface: frag,
      uniforms: { ...uo, uRadK: { value: radK }, uInset: { value: inset }, ...anatomy.uniformsFor(id) },
    });
    // Drawn as solid until a layer is peeled, cut or ghosted; see Octopus.render.
    m.transparent = false;
    return m;
  };
  return {
    skin: mk('skin', SKIN_FRAG),
    reflective: mk('reflective', REFLECT_FRAG, 0.97, 0.006),
    muscle: mk('muscle', MUSCLE_FRAG, 1, 0.022),
    funnel: mk('funnel', FUNNEL_FRAG),
    arms: mk('arms', ARMS_FRAG, 0.86),
    eyes: mk('eyes', EYES_FRAG),
    gills: mk('gills', GILLS_FRAG),
    ink: mk('ink', INK_FRAG),
    brain: mk('brain', BRAIN_FRAG, 0.16),
    beak: mk('beak', BEAK_FRAG),
  };
}

// ------------------------------------------------------------------ rocks: the den, and crevices for crabs
function rockGeometry(seed, blobs, cavity) {
  const rand = mulberry32(seed);
  let nv = 0, ni = 0;
  const parts = [];
  for (const [x, y, z, rx, ry, rz] of blobs) {
    const g = new THREE.SphereGeometry(1, 30, 18);
    const p = g.attributes.position, u = g.attributes.uv;
    const f = [];
    for (let i = 0; i < 6; i++) f.push([(rand() - 0.5) * 9, (rand() - 0.5) * 9, (rand() - 0.5) * 9, rand() * TAU]);
    for (let i = 0; i < p.count; i++) {
      v1.fromBufferAttribute(p, i);
      let n = 0;
      for (const w of f) n += Math.sin(v1.x * w[0] + v1.y * w[1] + v1.z * w[2] + w[3]);
      const k = 1 + 0.085 * n;
      v1.set(x + v1.x * rx * k, y + v1.y * ry * k, z + v1.z * rz * k);
      let ao = 0;
      if (cavity) {
        // Hollow the rock where the animal shelters, and shade the hollow.
        v2.set(v1.x - cavity[0], v1.y - cavity[1], v1.z - cavity[2]);
        const d = v2.length();
        if (d < cavity[3]) v1.set(cavity[0], cavity[1], cavity[2]).addScaledVector(v2, cavity[3] / Math.max(d, 1e-4));
        ao = 1 - smoothstep(cavity[3] * 0.95, cavity[3] * 1.7, d);
      }
      p.setXYZ(i, v1.x, v1.y, v1.z);
      u.setXY(i, ao, 0);
    }
    g.computeVertexNormals();
    parts.push(g);
    nv += p.count; ni += g.index.count;
  }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3); uv.set(g.attributes.uv.array, vo * 2);
    for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo;
    vo += g.attributes.position.count; io += g.index.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}
let ROCK = null;
function rockAssets() {
  if (ROCK) return ROCK;
  ROCK = {
    // Sized for a mantle of 0.15 m; the den faces +z and the animal's head sits at the origin.
    den: rockGeometry(71, [[0, 0.06, -0.43, 0.42, 0.25, 0.3], [-0.37, 0.02, -0.17, 0.2, 0.14, 0.24], [0.38, 0.01, -0.14, 0.19, 0.12, 0.22], [0.13, -0.02, -0.78, 0.3, 0.16, 0.25]], [0, 0.05, -0.13, 0.215]),
    crevice: [
      rockGeometry(5, [[0, 0.02, -0.17, 0.2, 0.12, 0.17], [0.18, -0.01, -0.05, 0.1, 0.07, 0.1]], [0, 0.0, 0.0, 0.085]),
      rockGeometry(9, [[-0.04, 0.02, -0.19, 0.17, 0.14, 0.18], [-0.19, -0.01, -0.03, 0.11, 0.06, 0.09], [0.16, -0.02, -0.1, 0.1, 0.06, 0.12]], [0, 0.0, 0.0, 0.085]),
    ],
    // Shelf rock as the terrain shades it, so these stones belong to the reef they sit on.
    material: oceanMaterial({
      name: 'reef-rock',
      fragPars: /* glsl */ `
        float h13m(vec3 i){ return hash13(mod(i, 1024.0)); }
        float vn3o(vec3 p, vec3 o){
          vec3 i = floor(p) + o, f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h13m(i), h13m(i + vec3(1,0,0)), f.x), mix(h13m(i + vec3(0,1,0)), h13m(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h13m(i + vec3(0,0,1)), h13m(i + vec3(1,0,1)), f.x), mix(h13m(i + vec3(0,1,1)), h13m(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float n3(vec3 q, float s){ return vn3o(q * s, uOrigin * s); }
        float fb3(vec3 q, float s){ return 0.5 * n3(q, s) + 0.25 * n3(q, s * 2.0) + 0.125 * n3(q, s * 4.0) + 0.0625 * n3(q, s * 8.0); }
        ${BUMP}`,
      fragSurface: /* glsl */ `
        vec3 q = uCamRel + vRel;
        float m1 = fb3(q, 0.25), m2 = n3(q, 0.0625), lump = fb3(q, 1.0), fine = fb3(q, 2.0);
        float nearFade = 1.0 - smoothstep(18.0, 60.0, length(vRel));
        N = bumpN(N, vRel, lump * 0.9 + fine * 0.2 * nearFade + fb3(q, 9.0) * 0.03 * nearFade, 1.0);
        vec3 rock = mix(vec3(0.26, 0.23, 0.2), vec3(0.4, 0.36, 0.3), lump);
        float crust = smoothstep(0.52, 0.66, n3(q, 1.0) * 0.6 + m1 * 0.5);
        rock = mix(rock, vec3(0.62, 0.34, 0.44), crust * 0.75);
        float turf = smoothstep(0.55, 0.7, n3(q + 7.0, 2.0) * 0.5 + m2 * 0.55) * (1.0 - crust);
        rock = mix(rock, vec3(0.3, 0.09, 0.07), turf * 0.7);
        albedo = rock * (0.8 + 0.4 * fine) * (1.0 - 0.72 * vUv.x);
        spec = 0.06; gloss = 14.0;
      `,
    }),
  };
  return ROCK;
}

// ------------------------------------------------------------------ crab geometry (body units: carapace width = 1)
let CRAB_GEO = null;
function crabGeometry() {
  if (CRAB_GEO) return CRAB_GEO;
  const pos = [], nor = [], uv = [], piv = [], leg = [], idx = [];
  const add = (g, id, pivot, kind, phase) => {
    const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(id, 0); piv.push(pivot[0], pivot[1], pivot[2]); leg.push(kind, phase);
    }
    for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
    g.dispose();
  };
  const limb = (pts, r0, r1, segs) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])), false, 'catmullrom', 0.2);
    const g = new THREE.TubeGeometry(curve, segs, 1, 6, false);
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const t = u.getX(i);
      curve.getPointAt(clamp(t, 0, 1), v1);
      const r = lerp(r0, r1, t);
      p.setXYZ(i, v1.x + n.getX(i) * r, v1.y + n.getY(i) * r, v1.z + n.getZ(i) * r);
    }
    return g;
  };
  // Carapace: broad across the front, narrower behind, flat underneath.
  {
    const g = new THREE.SphereGeometry(1, 20, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v1.fromBufferAttribute(p, i);
      const taper = 1 - 0.32 * smoothstep(0.1, -1, v1.z);
      p.setXYZ(i, v1.x * 0.5 * taper, (v1.y > 0 ? v1.y * 0.17 : v1.y * 0.09) + 0.02, v1.z * 0.36);
    }
    g.computeVertexNormals();
    add(g, 0, [0, 0, 0], 0, 0);
  }
  for (let s = -1; s <= 1; s += 2) {
    add(limb([[s * 0.17, 0.08, 0.3], [s * 0.19, 0.17, 0.35]], 0.022, 0.02, 2), 0, [0, 0, 0], 0, 0);
    add(ellipsoid(0.04, 0.04, 0.04, s * 0.19, 0.19, 0.355, 8, 6), 3, [0, 0, 0], 0, 0);
    // Claws: arm out to the elbow, then the hand turned in across the front.
    const sh = [s * 0.4, 0.02, 0.2], ph = s > 0 ? 0 : Math.PI;
    add(limb([sh, [s * 0.66, 0.05, 0.4], [s * 0.6, 0.03, 0.55]], 0.07, 0.075, 6), 2, sh, 2, ph);
    add(ellipsoid(0.14, 0.095, 0.12, s * 0.5, 0.02, 0.63, 10, 8), 2, sh, 2, ph);
    add(limb([[s * 0.42, 0.05, 0.68], [s * 0.26, 0.04, 0.72], [s * 0.17, 0.02, 0.7]], 0.05, 0.012, 4), 4, sh, 2, ph);
    add(limb([[s * 0.42, -0.02, 0.66], [s * 0.27, -0.03, 0.69], [s * 0.18, -0.01, 0.69]], 0.04, 0.012, 4), 4, sh, 2, ph);
    // Four walking legs a side: up to the knee, down to a pointed foot.
    for (let i = 0; i < 4; i++) {
      const z = 0.18 - i * 0.15, sp = (i - 1.3) * -0.16;
      const hip = [s * 0.4, 0.0, z];
      add(limb([hip, [s * 0.68, 0.2, z + sp * 0.5], [s * 0.88, 0.03, z + sp * 0.85], [s * 0.97, -0.3, z + sp]], 0.07, 0.018, 9), 1, hip, 1, (i % 2 ? Math.PI : 0) + (s > 0 ? 0 : Math.PI));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPivot', new THREE.Float32BufferAttribute(piv, 3));
  g.setAttribute('aLeg', new THREE.Float32BufferAttribute(leg, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0.1), 1.6);
  CRAB_GEO = g;
  return g;
}
function crabMaterial(ug) {
  return oceanMaterial({
    name: 'crab', uniforms: ug,
    vertexPars: /* glsl */ `
      attribute vec3 aPivot;
      attribute vec2 aLeg;   // 0 body, 1 walking leg, 2 claw; phase
      uniform vec4 uGait;    // step phase, stride, picking phase, tuck
    `,
    vertexDeform: /* glsl */ `
      if (aLeg.x > 0.5) {
        vec3 q = position - aPivot;
        float sd = sign(aPivot.x);
        float a = 0.0;
        if (aLeg.x < 1.5) {
          float ph = uGait.x + aLeg.y;
          // Sideways walking: each leg lifts, reaches out, plants and pulls.
          a = sd * (0.32 * max(sin(ph), 0.0) * uGait.y - 0.5 * uGait.w);
          q.x *= 1.0 + 0.2 * cos(ph) * uGait.y - 0.3 * uGait.w;
          float c = cos(a), s = sin(a);
          q.xy = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
        } else {
          // Claws take turns dipping to the rock and lifting to the mouth.
          a = 0.5 * max(sin(uGait.z + aLeg.y), 0.0) * (1.0 - uGait.w) + 0.25 * uGait.w;
          float c = cos(a), s = sin(a);
          q.yz = vec2(q.y * c + q.z * s, -q.y * s + q.z * c);
          q.x *= 1.0 - 0.25 * uGait.w;
        }
        transformed = aPivot + q;
      }
    `,
    fragPars: 'uniform vec4 uTint;',
    fragSurface: /* glsl */ `
      float nc = fbm3(vObj * 7.0 + uTint.w);
      vec3 shell = uTint.rgb * mix(0.5, 1.15, nc);
      if (vUv.x > 3.5) shell = vec3(0.06, 0.04, 0.04);                       // claw fingers
      else if (vUv.x > 2.5) shell = vec3(0.02);                               // eyes
      else if (vUv.x > 0.5) shell = mix(shell, vec3(0.8, 0.62, 0.5), 0.25 + 0.2 * sin(vObj.y * 30.0));
      albedo = shell * mix(0.75, 1.0, smoothstep(-0.05, 0.1, vObj.y));
      spec = 0.35; gloss = 50.0;
    `,
  });
}

// ------------------------------------------------------------------ the octopus
// Skin states: overall expansion, blotches, bands, fine patches, drive to yellow / red / brown, papillae.
const P_NORMAL = [0.62, 0.5, 0.2, 0.5, 1.0, 0.9, 0.82, 0.25];
const P_DEN = [0.7, 0.55, 0.12, 0.55, 1.0, 0.95, 0.9, 0.45];
const P_PALE = [0.02, 0.04, 0, 0.15, 0.6, 0.5, 0.4, 0.05];
const P_DARK = [0.97, 0.12, 0, 0.25, 1, 1.05, 1.15, 0.35];
const P_BANDS = [0.45, 0.2, 1.0, 0.4, 1, 0.9, 0.75, 0.3];
const P_UNIFORM = [0.33, 0.06, 0, 0.3, 1.05, 0.7, 0.4, 0.1];
const P_MOTTLE = [0.5, 0.9, 0.1, 0.7, 1, 0.9, 0.75, 0.8];
const SKIN_SHOW = [P_PALE, P_MOTTLE, P_DARK, P_BANDS, P_UNIFORM, P_NORMAL];
const P_ROCK = [0.6, 0.85, 0.05, 0.8, 0.95, 0.95, 0.8, 1.0], P_SAND = [0.2, 0.14, 0.05, 0.6, 1.1, 0.35, 0.18, 0.2];

const MODES = ['den', 'forage', 'probe', 'home', 'stalk', 'pounce', 'grope', 'carry', 'eat', 'jet', 'settle', 'flat', 'idle'];
const POUNCE_R = 0.5; // metres: how close it must be to pounce
const PHI = Array.from({ length: 8 }, (_, k) => { const a = (k + 0.5) * (Math.PI / 4); return a > Math.PI ? a - TAU : a; });
const HUNTERS = [], CRABS = [];
let reviveAt = -1;
// A crab that has been eaten is no longer updated by the manager, so its return is timed here.
function reviveCrabs(time) {
  const dt = time - reviveAt;
  reviveAt = time;
  if (!(dt > 0) || dt > 60) return;
  for (let i = 0; i < CRABS.length; i++) {
    const c = CRABS[i];
    if (!c.alive && c.respawnT > 0 && (c.respawnT -= dt) <= 0) c.respawn();
  }
}

const ACT = {
  reach: { id: 'reach', label: 'Reach', key: 'action1', hold: true },
  camoOn: { id: 'camo', label: 'Camouflage', key: 'action2' },
  camoOff: { id: 'camo', label: 'Drop camouflage', key: 'action2' },
  hunt: { id: 'hunt', label: 'Hunt', key: 'action3' },
  huntNone: { id: 'hunt', label: 'Hunt (no crab in sight)', key: 'action3', disabled: true },
  cancel: { id: 'cancel', label: 'Call off the hunt', key: 'action3' },
  pounce: { id: 'pounce', label: 'Pounce', key: 'action4' },
};

function structures(G) {
  const rel = (p) => [p.x - FOCUS0.x, p.y - FOCUS0.y, p.z - FOCUS0.z];
  const skinAt = bodyPoint(0.56, 0.5, new THREE.Vector3());
  const schematic = 'Position and shape are schematic.';
  const list = [
    ['skin', { name: 'Skin and pigment sacs', focus: rel(skinAt), view: 0.5, el: 0.7, note: 'Thousands of chromatophores: elastic sacs of yellow, orange, red, brown or black pigment, each pulled open by its own radial muscles under direct nerve control. Zoom in until the pattern breaks up into single sacs growing and shrinking.', illustrative: 'The size and spacing of the sacs and the muscle strands drawn round them are schematic.' }],
    ['reflective', { name: 'Reflecting layer', focus: rel(skinAt), view: 0.5, el: 0.7, note: 'Under the pigment sacs lie reflecting cells, iridophores and leucophores, that send light back out through the skin. Where the sacs above shrink to dots, this paler layer shows.' }],
    ['muscle', { name: 'Mantle muscle', focus: rel(bodyPoint(0.5, 1.2, new THREE.Vector3())), view: 0.9, note: 'The muscular wall of the mantle. It fills the cavity inside with water and squeezes it out through the funnel: gently over the gills to breathe, hard to jet away.' }],
    ['funnel', { name: 'Funnel', focus: rel(G.funnelTip), view: 0.6, note: 'The mantle cavity opens to the sea through this tube, also called the siphon. Water for breathing and jetting leaves through it, and so does ink.' }],
    ['arms', { name: 'Arms and suckers', focus: [0, CROWN_Y - FOCUS0.y, 0.75 - FOCUS0.z], view: 1.5, note: 'Eight arms, each with two rows of suckers. About two-thirds of the roughly 500 million nerve cells in an octopus are in its arms.' }],
    ['eyes', { name: 'Eyes', focus: rel(EYE_F.p), view: 0.55, note: 'The pupil is a level slit in bright light and opens wide in the dark. The blue-ringed spot below each eye is a false eyespot, not an eye.' }],
    ['gills', { name: 'Gills and three hearts', focus: rel(G.gillFocus), view: 0.7, note: 'A pair of gills sits in the mantle cavity. Two branchial hearts push blood through the gills, and a third, systemic heart sends it on round the body.', illustrative: schematic }],
    ['ink', { name: 'Ink sac', focus: rel(G.inkFocus), view: 0.7, note: 'The dark sac lies beneath the digestive gland, the larger mass above it, and empties through the funnel.', illustrative: schematic }],
    ['brain', { name: 'Brain and arm nerves', focus: rel(G.brainFocus), view: 0.7, note: 'A doughnut-shaped brain wraps round the gullet, flanked by two large optic lobes. A nerve cord runs down the middle of every arm.', illustrative: schematic }],
    ['beak', { name: 'Beak', focus: rel(G.beakFocus), view: 0.6, el: -0.2, note: 'A hard beak sits at the mouth, in the middle of the ring of arms.', illustrative: schematic }],
  ];
  list.forEach(([, info], i) => { info.layer = 0.14 + i * 0.108; });
  return list;
}

export class Octopus extends Animal {
  /** opts: size (mantle length, metres), denYaw (which way the den opens), range (how far it forages), restFor (seconds before the first outing). */
  constructor(id, seed, pos, opts = {}) {
    super(id, SPECIES.octopus);
    const rand = (this.rand = mulberry32(seed));
    this.scale = opts.size ?? lerp(0.12, 0.18, rand());
    this.radius = this.scale * 1.7;
    this.anatomyZoomMin = 0.012;
    this.ground = new Ground();
    this.home = new THREE.Vector3(pos[0], 0, pos[2]);
    this.home.y = this.ground.at(pos[0], pos[2]);
    this.gn = new THREE.Vector3(this.ground.nx, this.ground.ny, this.ground.nz);
    this.denYaw = opts.denYaw ?? rand() * TAU;
    this.homeR = opts.range ?? 6;
    this.pos.copy(this.home);
    this.yaw = this._yaw = this.denYaw;
    this.mode = 'den'; this.modeT = opts.restFor ?? 25 + rand() * 60;
    this.forageT = 0; this.hungerT = 40 + rand() * 120; this.eatT = 0;
    this.goX = this.home.x; this.goZ = this.home.z; this.goSpeed = 0;
    this.speed = 0; this.gait = 0; this.height = 0;
    this.air = false; this.jetT = 0; this.jetAge = 0; this.jetPh = 0; this.jetCool = 0; this.thrust = 0;
    this.jetDir = new THREE.Vector3();
    this.p0 = new THREE.Vector3(); this.p1 = new THREE.Vector3(); this.pounceT = 0; this.caught = false; this.escapes = false; this.odds = 0;
    this.alarm = 0; this.calmT = 99; this.visD = 99; this.visDir = new THREE.Vector3(1, 0, 0);
    this.camo = false; this.camoLevel = 0; this.dark = 0; this.reachT = 0; this.reachHeld = false;
    this.prey = null; this.preyD = 99; this.lastPreyD = 99; this.approach = 0; this.lost = 0;
    this.demoSkin = false; this.demoT = 0; this.demoI = 0; this.waveX = 99; this.pupilT = 0;
    this.inX = 0; this.inZ = 0; this.inUp = 0;
    this.breath = rand() * TAU; this.probeI = 0;
    this.pose = new Float32Array(7); // flatten, jet, crown swing, mantle pitch, mantle yaw, squeeze, wiggle
    this.pat = new Float32Array(P_DEN); this.patT = new Float32Array(P_DEN);
    this.armA = new Float32Array(32); this.armB = new Float32Array(32);
    this.tA = new Float32Array(32); this.tB = new Float32Array(32);
    this.armRnd = new Float32Array(24);
    for (let i = 0; i < 24; i++) this.armRnd[i] = rand();
    this.threat = { pos: this.pos, radius: 1.2, power: 3 };
    this.activeRange = 60; this.drawRange = 55; this.pickRange = 30;
    this._acts = []; this._cands = []; this._choice = { prompt: 'Choose a crab', candidates: this._cands };
    this._demos = [{ id: 'skin', label: 'Watch the skin change', on: false }, { id: 'wave', label: 'Send a wave across the skin' }, { id: 'pupil', label: 'Dim the light on the eye' }];

    const G = buildGeometry();
    this.anatomy = new Anatomy();
    for (const [sid, info] of structures(G)) this.anatomy.add(sid, info);
    this.anatomy.setCutNormal(1, 0, 0, 0);
    this.uo = {
      uArmA: { value: this.armA }, uArmB: { value: this.armB }, uArmT: { value: rand() * 100 }, uWig: { value: 0.05 }, uGroundY: { value: 0 },
      uPose: { value: new THREE.Vector4() }, uPose2: { value: new THREE.Vector4() }, uProf: { value: PROF },
      uPat: { value: new THREE.Vector4() }, uPat2: { value: new THREE.Vector4() }, uWave: { value: new THREE.Vector4(99, 0, 0.4, 1) },
      uSkinT: { value: rand() * 100 }, uPupil: { value: 0 }, uSeed: { value: rand() * 40 }, uMetres: { value: this.scale },
    };
    const M = (this.materials = buildMaterials(this.uo, this.anatomy));
    const R = rockAssets();
    const group = (this.object = new THREE.Group());
    const den = (this.den = new THREE.Mesh(R.den, R.material));
    den.scale.setScalar(this.scale / 0.15);
    this._placeDen();
    group.add(den);
    const body = (this.body = new THREE.Group());
    body.scale.setScalar(this.scale);
    group.add(body);
    // Deepest first, so a ghosted or cut outer layer blends over what lies inside it.
    const mk = (key, geo, order, inner) => {
      const m = new THREE.Mesh(geo, M[key]);
      m.renderOrder = order;
      m.userData.inner = inner;
      m.userData.st = this.anatomy.get(key);
      body.add(m);
      return m;
    };
    this.parts = {
      beak: mk('beak', G.beak, 1, true), brain: mk('brain', G.brain, 2, true), ink: mk('ink', G.ink, 3, true), gills: mk('gills', G.gills, 4, true),
      eyes: mk('eyes', G.eyes, 5, true), arms: mk('arms', G.arms, 6, false), funnel: mk('funnel', G.funnel, 7, false),
      muscle: mk('muscle', G.bag, 8, true), reflective: mk('reflective', G.skin, 9, true), skin: mk('skin', G.skin, 10, false),
    };
    this.fine = 0;
    HUNTERS.push(this);
    this._posture(0, 0);
    this.armA.set(this.tA); this.armB.set(this.tB);
    this._orient(1e3);
    group.position.copy(this.home);
  }

  // The hollow is set so the mantle lies inside it and the head looks out.
  _placeDen() {
    const k = this.scale / 0.15;
    this.den.rotation.y = this.denYaw;
    this.den.position.set(Math.sin(this.denYaw) * 0.14 * k, 0, Math.cos(this.denYaw) * 0.14 * k);
  }
  /** Slide round a rock instead of crawling through it. */
  _avoid(cx, cz, r, step) {
    const p = this.pos;
    let dx = p.x - cx, dz = p.z - cz;
    const d = Math.hypot(dx, dz);
    if (d >= r || d < 1e-4) return;
    dx /= d; dz /= d;
    const side = -dz * (this.goX - p.x) + dx * (this.goZ - p.z) >= 0 ? 1 : -1;
    p.x = cx + dx * r - dz * side * step; p.z = cz + dz * r + dx * side * step;
  }

  focusPoint(out) { return out.copy(FOCUS0).multiplyScalar(this.scale).applyQuaternion(this.quat).add(this.pos); }

  heading() {
    // Jetting goes mantle first: the camera follows the travel, not the way the arms point.
    this._yaw = this.air && this.vel.x * this.vel.x + this.vel.z * this.vel.z > 0.01 ? Math.atan2(this.vel.x, this.vel.z) : this.yaw;
    return this._yaw;
  }

  doing() {
    const m = this.mode;
    if (this.targetChoice) return 'choosing a crab';
    if (m === 'pounce') return 'pouncing';
    if (m === 'grope') return this.caught ? 'holding a crab under its web' : 'missed: feeling under its web';
    if (m === 'jet') return 'jetting away';
    if (m === 'carry') return 'carrying a crab to its den';
    if (m === 'eat') return 'eating a crab';
    if (m === 'flat' || m === 'settle') return 'flattened against the rock';
    if (this.alarm > 0.15 && !this.controlled) return 'gone pale, watching you';
    if (m === 'stalk') return this.camoLevel > 0.5 ? 'stalking a crab, camouflaged' : 'stalking a crab';
    if (this.lost > 0) return 'lost the crab';
    if (m === 'den') return 'resting in its den';
    if (m === 'probe') return 'feeling under the rock with its arms';
    if (m === 'home') return 'heading back to its den';
    if (m === 'forage') return 'crawling over the reef';
    if (this.reachHeld || this.reachT > 0) return 'reaching out an arm';
    if (this.speed > 0.01) return 'crawling';
    return this.camo ? 'camouflaged' : 'waiting';
  }

  _setMode(m, t = 0) { this.mode = m; this.modeT = t; }
  _homeDist() { return Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z); }
  _waypoint() {
    const a = this.rand() * TAU, r = this.homeR * (0.3 + 0.7 * Math.sqrt(this.rand()));
    this.goX = this.home.x + Math.sin(a) * r; this.goZ = this.home.z + Math.cos(a) * r;
  }
  /** Crabs in the open within `range` metres; fills `out` if given. */
  _crabsNear(world, range, out) {
    const L = world.animals?.list;
    let n = 0;
    if (out) out.length = 0;
    if (!L) return 0;
    for (let i = 0; i < L.length; i++) {
      const c = L[i];
      if (c.species !== SPECIES.crab || !c.alive || c.state === 'hide' || c.state === 'held') continue;
      const dx = c.pos.x - this.pos.x, dz = c.pos.z - this.pos.z;
      if (dx * dx + dz * dz > range * range) continue;
      if (out) out.push(c);
      n++;
    }
    return n;
  }

  _startJet(dir, seconds) {
    this.air = true; this.jetT = seconds; this.jetAge = 0; this.jetPh = 0; this.jetCool = 6;
    this.jetDir.copy(dir).normalize();
    this.vel.copy(this.jetDir).multiplyScalar(0.5);
    this.pos.y += 0.02;
    this.prey = null; this.targetChoice = null;
    this._setMode('jet');
  }

  _pounce() {
    const c = this.prey;
    this.p0.copy(this.pos);
    this.p1.set(c.pos.x, groundProbe.at(c.pos.x, c.pos.z), c.pos.z);
    // The crab can see it coming: a long leap, a fast approach or a wary crab favour escape; camouflage helps the hunter.
    const p = 0.14 + 0.4 * clamp(this.preyD / POUNCE_R, 0, 1) ** 2 + 0.3 * smoothstep(0.05, 0.16, this.approach) + 0.35 * c.wary
      + (c.state === 'flee' ? 0.3 : 0) + 0.2 * Math.min(c.alarm, 1) - (this.camoLevel > 0.5 ? 0.22 : 0);
    this.odds = clamp(p, 0.04, 0.96);
    this.escapes = this.rand() < this.odds;
    // A crab that has not seen it stays put for the moment the leap takes.
    if (this.escapes) c.bolt(); else c.freezeT = 0.6;
    this.yaw = Math.atan2(this.p1.x - this.p0.x, this.p1.z - this.p0.z);
    this.pounceT = 0; this.caught = false;
    this._setMode('pounce');
  }

  _land() {
    const c = this.prey;
    this.caught = !this.escapes && !!c && c.alive && c.state !== 'hide';
    if (this.caught) { c.seize(this); this.hungerT = 300 + this.rand() * 300; }
    else {
      // A miss changes things: the octopus flushes dark and the crab stays wary in its crevice.
      this.dark = 8;
      if (c && c.alive) c.wary = 1;
      this.prey = null;
    }
    this.speed = 0; this.height = 0; this.vel.set(0, 0, 0);
    this._setMode('grope', this.caught ? 1.8 : 3.4);
  }

  _finishMeal() {
    if (this.prey) this.prey.consumed();
    this.prey = null; this.caught = false; this.eatT = 0;
    this._setMode(this.controlled ? 'idle' : 'den', 40 + this.rand() * 80);
  }

  update(dt, world) {
    reviveCrabs(world.clock.time);
    this.hungerT -= dt; this.jetCool -= dt; this.dark -= dt; this.lost -= dt; this.reachT -= dt; this.pupilT -= dt;
    // -- the visitor, when moving about nearby
    const vp = world.visitor;
    let concern = 0;
    this.visD = 99;
    if (vp && !vp.quiet && !this.controlled) {
      const d = v1.subVectors(this.pos, vp.pos).length();
      this.visD = d;
      if (d > 1e-3) this.visDir.copy(v1).multiplyScalar(1 / d);
      concern = smoothstep(3.2, 0.9, d) * smoothstep(0.25, 1.4, vp.speed) + 0.6 * smoothstep(0.8, 0.35, d);
    }
    this.alarm = clamp(this.alarm + (concern * 1.6 - 0.22) * dt, 0, 2);
    this.calmT = concern > 0.05 ? 0 : this.calmT + dt;
    // -- prey being hunted or held
    const c = this.prey;
    if (c) {
      if (this.caught) {
        c.pos.set(this.pos.x + Math.sin(this.yaw) * 0.34 * this.scale, this.pos.y + 0.02 * this.scale, this.pos.z + Math.cos(this.yaw) * 0.34 * this.scale);
        c.yaw = this.yaw;
      } else if (!c.alive || c.state === 'hide' || c.state === 'held') {
        this.prey = null; this.lost = 5;
        if (this.mode === 'stalk') { this._setMode(this.controlled ? 'idle' : 'forage'); this._waypoint(); }
      } else {
        const d = Math.hypot(c.pos.x - this.pos.x, c.pos.z - this.pos.z);
        if (dt > 0) this.approach = damp(this.approach, Math.max(0, (this.lastPreyD - d) / dt), 1.5, dt);
        this.lastPreyD = this.preyD = d;
      }
    } else this.preyD = 99;
    if (this.mode === 'grope' && (this.modeT -= dt) <= 0) {
      if (this.caught) this._setMode('carry');
      else { this._setMode(this.controlled ? 'idle' : 'forage'); this._waypoint(); this.forageT = Math.max(this.forageT, 40); }
    }
    if (this.mode === 'carry' && this._homeDist() < 0.06) { this._setMode('eat'); this.eatT = 70 + this.rand() * 50; }
    if (this.mode === 'eat' && (this.eatT -= dt) <= 0) this._finishMeal();
    if (this.mode === 'pounce' || this.mode === 'jet') world.threats?.push(this.threat);

    if (this.controlled) this._drive(dt, world); else this._decide(dt, world);
    this._move(dt);
    this._orient(dt);
    this._posture(dt, world.clock.time);
    this.anatomy.update(dt);
  }

  _decide(dt, world) {
    const m = this.mode, home = this.home;
    this.goSpeed = 0;
    const free = m === 'den' || m === 'forage' || m === 'probe' || m === 'home' || m === 'stalk' || m === 'settle';
    const atDen = this._homeDist() < 0.4;
    // Startled: it has already gone pale; now flatten where it is, or jet clear.
    if (free && this.alarm > 0.75) {
      this.prey = null;
      if (!atDen && this.jetCool <= 0 && world.visitor.speed > 0.9 && this.visD < 2.2) {
        v1.copy(this.visDir); v1.y = 0.3;
        this._startJet(v1, 1.4 + this.rand() * 0.8);
      } else this._setMode('flat');
      return;
    }
    if (free && m !== 'settle' && this.alarm > 0.15) return; // frozen, watching
    const sz = this.scale / 0.15;
    switch (m) {
      case 'flat':
        if (this.alarm > 1.6 && !atDen && this.jetCool <= 0 && this.visD < 1.1) { v1.copy(this.visDir); v1.y = 0.3; this._startJet(v1, 1.6); }
        else if (this.alarm < 0.1 && this.calmT > 4) this._setMode(atDen ? 'den' : 'home', 20 + this.rand() * 30);
        break;
      case 'den':
        this.goX = home.x; this.goZ = home.z; this.goSpeed = 0.05;
        if ((this.modeT -= dt) <= 0) { this._setMode('forage'); this.forageT = 80 + this.rand() * 140; this._waypoint(); }
        break;
      case 'forage':
        this.forageT -= dt;
        this.goSpeed = 0.075 * sz;
        if (Math.hypot(this.goX - this.pos.x, this.goZ - this.pos.z) < 0.08) { this._setMode('probe', 5 + this.rand() * 9); this.probeI = Math.floor(this.rand() * 8); }
        break;
      case 'probe':
        if ((this.modeT -= dt) <= 0) {
          if (this.hungerT <= 0 && this._crabsNear(world, 5, this._cands)) {
            // Take the nearest crab in the open.
            let best = null, bd = 1e9;
            for (let i = 0; i < this._cands.length; i++) { const k = this._cands[i], d = k.pos.distanceToSquared(this.pos); if (d < bd) { bd = d; best = k; } }
            this.prey = best; this.lastPreyD = this.preyD = Math.sqrt(bd); this.approach = 0; this.caught = false;
            this._setMode('stalk');
          } else if (this.forageT <= 0) this._setMode('home');
          else { this._setMode('forage'); this._waypoint(); }
        }
        break;
      case 'idle': this._setMode('probe', 3); break;
      case 'home':
        this.goX = home.x; this.goZ = home.z; this.goSpeed = 0.09 * sz;
        if (this._homeDist() < 0.05) this._setMode('den', 50 + this.rand() * 110);
        break;
      case 'stalk':
        if (!this.prey) break;
        this.goX = this.prey.pos.x; this.goZ = this.prey.pos.z;
        this.goSpeed = this.preyD > 1.1 ? 0.06 * sz : 0.022;
        if (this.preyD < 0.28 + 0.1 * this.armRnd[3]) this._pounce();
        break;
      case 'carry': this.goX = home.x; this.goZ = home.z; this.goSpeed = 0.06 * sz; break;
      case 'eat': this.goX = home.x; this.goZ = home.z; this.goSpeed = 0.05; break;
      case 'settle':
        if ((this.modeT -= dt) <= 0 && this.alarm < 0.3) this._setMode(atDen ? 'den' : 'home', 30);
        break;
      default: break;
    }
  }

  _drive(dt) {
    const m = this.mode, mag = Math.hypot(this.inX, this.inZ);
    this.goSpeed = 0;
    if (m === 'pounce' || m === 'grope') return;
    if (m === 'jet') {
      // Keep jetting while the visitor holds "up", steering toward where they point.
      if (this.inUp > 0.5) this.jetT = Math.max(this.jetT, 0.3);
      if (mag > 0.1) { v1.set(this.inX / mag, 0.12, this.inZ / mag).normalize(); this.jetDir.lerp(v1, 1 - Math.exp(-3 * dt)).normalize(); }
      return;
    }
    if (m !== 'stalk' && m !== 'carry' && m !== 'eat' && m !== 'idle') this._setMode('idle');
    if (this.inUp > 0.5 && this.jetCool <= 0 && this.mode === 'idle') {
      if (mag > 0.1) v1.set(this.inX / mag, 0.45, this.inZ / mag); else v1.set(-Math.sin(this.yaw), 0.45, -Math.cos(this.yaw));
      this._startJet(v1, 0.5);
      this.jetCool = 0.4;
      return;
    }
    if (mag > 0.1) {
      this.goX = this.pos.x + (this.inX / mag) * 2; this.goZ = this.pos.z + (this.inZ / mag) * 2;
      this.goSpeed = 0.2 * (this.scale / 0.15) * Math.min(mag, 1) * (this.camo ? 0.5 : 1) * (this.mode === 'idle' ? 1 : 0.6);
    } else if (this.mode === 'carry') { this.goX = this.home.x; this.goZ = this.home.z; this.goSpeed = 0.06; }
  }

  _move(dt) {
    const p = this.pos, g = this.ground;
    if (dt <= 0) return;
    if (this.mode === 'pounce') {
      const px = p.x, py = p.y, pz = p.z;
      const t = (this.pounceT = Math.min(1, this.pounceT + dt / 0.42));
      p.lerpVectors(this.p0, this.p1, t * t * (3 - 2 * t));
      const gy = g.at(p.x, p.z);
      p.y = Math.max(p.y, gy) + 0.36 * t * (1 - t);
      this.height = p.y - gy;
      this.vel.set((p.x - px) / dt, (p.y - py) / dt, (p.z - pz) / dt);
      if (t >= 1) this._land();
    } else if (this.air) {
      this.jetAge += dt; this.jetT -= dt;
      this.jetPh += dt / 0.62;
      // Each squeeze of the mantle is a push; between them it coasts and refills.
      const push = this.jetT > 0 && this.jetPh % 1 < 0.38 ? 1 : 0;
      this.thrust = damp(this.thrust, push, 14, dt);
      this.vel.addScaledVector(this.jetDir, this.thrust * 3.6 * dt);
      this.vel.multiplyScalar(Math.exp(-1.4 * dt));
      this.vel.y -= (this.jetT > 0 ? 0.05 : 0.5) * dt;
      p.addScaledVector(this.vel, dt);
      if (p.y > -1.5) { p.y = -1.5; this.vel.y = Math.min(this.vel.y, 0); }
      const gy = g.at(p.x, p.z);
      if (p.y <= gy) {
        p.y = gy;
        if (this.jetT <= 0 || (this.jetAge > 0.5 && this.vel.y < -0.05)) {
          this.air = false; this.thrust = 0; this.speed = 0; this.vel.set(0, 0, 0);
          this._setMode(this.controlled ? 'idle' : 'settle', 5 + this.rand() * 4);
        } else { this.vel.y = Math.max(this.vel.y, 0); this.jetDir.y = Math.max(this.jetDir.y, 0.25); this.jetDir.normalize(); }
      }
      this.height = p.y - gy;
      const hs = Math.hypot(this.vel.x, this.vel.z);
      if (hs > 0.05) this.yaw += angDiff(this.yaw, Math.atan2(-this.vel.x, -this.vel.z)) * (1 - Math.exp(-8 * dt));
    } else {
      let sp = 0, want = this.yaw;
      const dx = this.goX - p.x, dz = this.goZ - p.z, d = Math.hypot(dx, dz);
      if (this.goSpeed > 0 && d > 0.02) { want = Math.atan2(dx, dz); sp = Math.min(this.goSpeed, d * 2.5); }
      else if (this.mode === 'den' || this.mode === 'eat') want = this.denYaw;
      const off = angDiff(this.yaw, want);
      this.yaw += clamp(off, -1.5 * dt, 1.5 * dt);
      // The arms pull it along; it does not slide sideways while still turning.
      sp *= Math.max(0, Math.cos(Math.min(Math.abs(off) * 1.2, Math.PI / 2)));
      this.speed = damp(this.speed, sp, 4, dt);
      const py = p.y;
      p.x += Math.sin(this.yaw) * this.speed * dt; p.z += Math.cos(this.yaw) * this.speed * dt;
      const k = this.scale / 0.15, step = this.speed * dt;
      this._avoid(this.home.x - Math.sin(this.denYaw) * 0.36 * k, this.home.z - Math.cos(this.denYaw) * 0.36 * k, 0.33 * k, step);
      for (let i = 0; i < CRABS.length; i++) {
        const c = CRABS[i];
        this._avoid(c.home.x - Math.sin(c.rockYaw) * 0.15, c.home.z - Math.cos(c.rockYaw) * 0.15, 0.2, step);
      }
      p.y = g.at(p.x, p.z);
      this.vel.set(Math.sin(this.yaw) * this.speed, (p.y - py) / dt, Math.cos(this.yaw) * this.speed);
      this.gait += (this.speed * dt) / (0.8 * this.scale);
      this.height = 0;
      v1.set(g.nx, g.ny, g.nz);
      this.gn.lerp(v1, 1 - Math.exp(-6 * dt)).normalize();
    }
  }

  _orient(dt) {
    const y = v2, z = v1, x = v3;
    if (this.mode === 'pounce') {
      // Tip forward over the prey.
      const a = 0.6 * Math.sin(Math.PI * this.pounceT);
      z.set(Math.sin(this.yaw) * Math.cos(a), -Math.sin(a), Math.cos(this.yaw) * Math.cos(a));
      x.crossVectors(UP, z).normalize(); y.crossVectors(z, x);
    } else if (this.air) {
      const s = this.vel.length();
      if (s > 0.08) z.copy(this.vel).multiplyScalar(-1 / s); else z.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      if (Math.abs(z.y) > 0.95) z.set(Math.sin(this.yaw) * 0.3, z.y, Math.cos(this.yaw) * 0.3).normalize();
      x.crossVectors(UP, z).normalize(); y.crossVectors(z, x);
    } else {
      y.copy(this.gn);
      z.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      x.crossVectors(y, z).normalize(); z.crossVectors(x, y);
    }
    q1.setFromRotationMatrix(m4.makeBasis(x, y, z));
    this.quat.slerp(q1, 1 - Math.exp(-10 * dt));
  }

  /** Set every pose, arm and skin target from what the animal is doing, and ease toward them. */
  _posture(dt, t) {
    const m = this.mode, P = this.pose, uo = this.uo;
    const jet = this.air && m !== 'pounce';
    const moving = smoothstep(0.004, 0.03, this.speed);
    const g = this.gait * TAU;
    const hide = m === 'flat' || m === 'settle';
    const scared = Math.max(hide ? 1 : 0, smoothstep(0.75, 1.1, this.alarm));
    const reach = this.reachHeld || this.reachT > 0;
    // -- body
    const rate = jet || m === 'pounce' ? 10 : 3.5;
    const flat = Math.max(scared, m === 'den' ? 0.3 : m === 'eat' || m === 'grope' ? 0.25 : m === 'stalk' ? 0.4 : this.camo ? 0.3 : 0);
    P[0] = damp(P[0], jet || m === 'pounce' ? 0 : flat, rate, dt);
    P[1] = damp(P[1], jet ? 1 : 0, rate, dt);
    P[2] = damp(P[2], jet ? 1.1 : m === 'pounce' ? 0.45 : 0, rate, dt);
    P[3] = damp(P[3], jet ? 0.08 : (m === 'den' || m === 'eat' || hide ? -0.42 : -0.22) + 0.3 * moving + 0.04 * moving * Math.sin(g * 2), rate, dt);
    P[4] = damp(P[4], moving * 0.13 * Math.sin(g), rate, dt);
    P[5] = damp(P[5], this.thrust, 12, dt);
    P[6] = damp(P[6], jet ? 0.1 : m === 'probe' || m === 'grope' ? 0.2 : reach ? 0.14 : 0.05 + 0.12 * moving, 3, dt);
    this.breath += dt * (0.9 + 1.6 * moving + 1.2 * Math.min(this.alarm, 1)) * (jet ? 0 : 1);
    uo.uPose.value.set(jet ? 0 : Math.sin(this.breath), P[0], P[1], P[2]);
    uo.uPose2.value.set(P[3], P[4], P[5], 0);
    uo.uWig.value = P[6];
    uo.uArmT.value += dt * (m === 'probe' || m === 'grope' ? 2.2 : 1);
    uo.uGroundY.value = -this.height / this.scale;
    this.materials.funnel.uniforms.uInset.value = -0.012 * (jet ? this.thrust * 2 : Math.max(0, -Math.sin(this.breath)));

    // -- arms
    const A = this.tA, B = this.tB, R = this.armRnd;
    for (let k = 0; k < 8; k++) {
      const phi = PHI[k], side = phi > 0 ? 1 : -1, lead = Math.max(Math.cos(phi), 0), trail = Math.max(-Math.cos(phi), 0);
      const ra = R[k], rb = R[k + 8], rc = R[k + 16];
      // At rest: lying out from the crown, curled back along the body, the tip coiled.
      let bend = side * (0.9 + 1.2 * rb) * (rc > 0.2 ? 1 : -1);
      let swing = side * (0.18 - 0.36 * ra), lift = -0.6, bendTip = Math.sign(bend) * (4.5 + 3.5 * ra);
      // Most tips lie coiled on the rock; one or two are held up off it.
      let curl = 0, curlTip = rb > 0.8 ? 1.3 : -0.15, stretch = 0.74 + 0.1 * rb, hold = 0;
      if (jet) {
        // Trailing in a bundle behind the head, flaring a little as the mantle refills.
        swing = -phi; lift = -1.1 + 0.14 * (1 - this.thrust); hold = 1; bend = 0; bendTip = side * 0.25; curlTip = 0; stretch = 1.08;
      } else if (m === 'pounce') {
        // Spread wide with the web stretched between them, tips arching down round the prey.
        swing = 0; lift = 0.35; hold = 1; bend = 0; bendTip = 0; curl = -1.4 * this.pounceT - 0.3; curlTip = -0.7; stretch = 1.05;
      } else if (m === 'grope' || (this.caught && lead > 0.5)) {
        // Web down over the spot, arm tips turned in underneath to feel for what is there.
        swing = 0.25 * Math.sin(t * 1.3 + k * 2.1) * (m === 'grope' ? 1 : 0.2); lift = -0.3; bend = side * 0.5; bendTip = side * (3.2 + 1.5 * Math.sin(t * 1.7 + k));
        curlTip = 0; stretch = m === 'grope' ? 0.66 : 0.55;
      } else if (scared > 0.5 || m === 'den' || m === 'eat') {
        const tuck = scared > 0.5 ? 1 : 0.7;
        bend *= 1 + 0.8 * tuck; bendTip *= 1 + 0.35 * tuck; stretch -= 0.16 * tuck; curlTip *= 1 - 0.6 * tuck;
      } else if (m === 'probe' && (k + this.probeI) % 3 === 0) {
        // Poking about: a few arms stretch out and sweep, tips pressed to the rock.
        swing = 0.45 * Math.sin(t * 0.7 + k); bend = side * 0.3 * Math.sin(t * 0.5 + k * 2); bendTip = 1.5 * Math.sin(t * 0.9 + k);
        curlTip = -0.4; stretch = 1.05 + 0.08 * Math.sin(t * 1.3 + k);
      }
      if (moving > 0 && !jet && m !== 'pounce' && m !== 'grope') {
        // Crawling: the front arms reach ahead in turn, plant and pull; the rear ones trail.
        const r = Math.sin(g + (k % 2 ? Math.PI : 0) + side * 0.6), held = this.caught && lead > 0.5 ? 0.25 : 1;
        const cs = -phi * 0.36 * lead + side * 0.3 * trail + side * 0.2 * r * lead;
        const cb = side * (0.7 - 1.1 * r) * lead + side * (0.9 + 0.5 * rb) * trail;
        const w = moving * held;
        swing = lerp(swing, cs, w); lift = lerp(lift, -0.55 + 0.3 * Math.max(r, 0) * lead, w);
        bend = lerp(bend, cb, w); bendTip = lerp(bendTip, side * (lead > 0 ? 3.4 - 2.2 * r : 3.2 + 2 * ra), w);
        curlTip = lerp(curlTip, 0.2 + 0.7 * Math.max(r, 0) * lead, w); stretch = lerp(stretch, 0.64 + 0.14 * r * lead + 0.06 * trail, w);
      }
      if (reach && k === 0 && !jet && m !== 'pounce') {
        // The leading arm stretches out the way the animal faces, tip searching.
        swing = -phi + 0.12 * Math.sin(t * 1.7); lift = 0.22; hold = 0.55; bend = 0.15 * Math.sin(t * 1.1); bendTip = 0.8 * Math.sin(t * 2.3);
        curl = 0.1; curlTip = -0.5 + 0.5 * Math.sin(t * 1.9); stretch = 1.22;
      }
      const i = k * 4;
      A[i] = swing; A[i + 1] = lift; A[i + 2] = bend; A[i + 3] = bendTip;
      B[i] = curl; B[i + 1] = curlTip; B[i + 2] = stretch; B[i + 3] = hold;
    }
    const ar = 1 - Math.exp(-(jet ? 9 : m === 'pounce' ? 14 : m === 'grope' ? 7 : 3.5) * dt);
    for (let i = 0; i < 32; i++) { this.armA[i] += (A[i] - this.armA[i]) * ar; this.armB[i] += (B[i] - this.armB[i]) * ar; }

    // -- skin
    const T = this.patT;
    const wantCamo = this.camo || hide || (m === 'stalk' && !this.controlled);
    this.camoLevel = damp(this.camoLevel, wantCamo ? 1 : 0, 3, dt);
    let src = m === 'den' || m === 'eat' ? P_DEN : P_NORMAL, speedUp = 3;
    if (this.demoSkin) {
      // Step through the repertoire so the sacs can be watched opening and closing.
      if ((this.demoT += dt) > 2.6) { this.demoT = 0; this.demoI = (this.demoI + 1) % SKIN_SHOW.length; }
      src = SKIN_SHOW[this.demoI];
    } else if (this.dark > 0) { src = P_DARK; speedUp = 7; }
    else if (jet || (this.alarm > 0.15 && !hide && !this.controlled)) { src = P_PALE; speedUp = 10; }
    if (src === P_NORMAL || src === P_DEN) {
      // Camouflage reads the ground under the animal: mottled and rough on reef, pale and even on sand.
      const rc = rockCover(this.pos.x, this.pos.z), cl = this.camoLevel;
      for (let i = 0; i < 8; i++) T[i] = lerp(src[i], lerp(P_SAND[i], P_ROCK[i], rc), cl);
      if (m === 'forage' || m === 'home') T[2] = lerp(0.35, T[2], cl);
    } else for (let i = 0; i < 8; i++) T[i] = src[i];
    const pr = 1 - Math.exp(-speedUp * dt);
    for (let i = 0; i < 8; i++) this.pat[i] += (T[i] - this.pat[i]) * pr;
    uo.uPat.value.set(this.pat[0], this.pat[1], this.pat[2], this.pat[3]);
    uo.uPat2.value.set(this.pat[4], this.pat[5], this.pat[6], this.pat[7]);
    uo.uSkinT.value += dt;
    if (this.waveX < BODY_M + ARM_L) this.waveX += dt * 0.55;
    uo.uWave.value.set(this.waveX, this.waveX < BODY_M + ARM_L ? 0.6 : 0, 0.4, 1);
    uo.uPupil.value = damp(uo.uPupil.value, this.pupilT > 0 ? 1 : 1 - U.uDay.value, 1.5, dt);
  }

  updateFar(dt, world) { this.update(dt, world); }

  render(world, camera) {
    const b = this.body, an = this.anatomy, P = this.parts;
    this.object.position.copy(this.home);
    b.position.copy(this.pos).sub(this.home);
    b.quaternion.copy(this.quat);
    const dist = camera.position.distanceTo(this.pos);
    // Fine structure fades in on approach; nothing pops.
    this.fine = damp(this.fine, this.watched ? 1 : 1 - smoothstep(4, 8, dist), 5, world.realDt ?? 0.016);
    an.detail = this.fine;
    if (world.realDt && world.clock.paused) an.update(world.realDt);
    // Solid while whole; once a layer is peeled, cut or ghosted the body is blended, deepest first.
    let open = !an.resting;
    for (let i = 0; i < an.structures.length; i++) if (an.structures[i].uIso.value < 0.995) open = true;
    const far = dist > 10 && !this.watched, near = this.fine > 0.01 && !far;
    for (const k in P) {
      const mesh = P[k], mat = mesh.material;
      const vis = k === 'skin' || (near && (open || !mesh.userData.inner));
      if (mesh.visible !== vis) mesh.visible = vis;
      if (mat.transparent !== open) mat.transparent = open;
      const dw = !open || mesh.userData.st.uIso.value > 0.5;
      if (mat.depthWrite !== dw) mat.depthWrite = dw;
    }
    const lod = far ? GEO.skinLow : GEO.skin;
    if (P.skin.geometry !== lod) P.skin.geometry = lod;
  }

  // -- inhabiting
  actions(world) {
    const out = this._acts, m = this.mode;
    out.length = 0;
    if (m === 'pounce' || m === 'grope' || m === 'jet') return out;
    if (m !== 'carry' && m !== 'eat') out.push(ACT.reach);
    out.push(this.camo ? ACT.camoOff : ACT.camoOn);
    if (m === 'carry' || m === 'eat') return out;
    if (this.targetChoice || m === 'stalk') {
      out.push(ACT.cancel);
      if (m === 'stalk' && this.preyD < POUNCE_R) out.push(ACT.pounce);
    } else out.push(this._crabsNear(world, 7, null) ? ACT.hunt : ACT.huntNone);
    return out;
  }
  controlHint() {
    if (this.mode === 'stalk') return 'Creep up on the crab: camouflage and a slow approach keep it from seeing you. Pounce when close.';
    if (this.mode === 'carry' || this.mode === 'eat') return 'It has its crab. Leave the keys alone and it carries it home to eat.';
    return 'Crawl with the movement keys; the arms lead. Rise to jet a short way, mantle first.';
  }
  act(id, world) {
    if (id === 'reach') this.reachT = 0.8;
    else if (id === 'camo') this.camo = !this.camo;
    else if (id === 'hunt') {
      if (this._crabsNear(world, 7, this._cands)) this.targetChoice = this._choice;
    } else if (id === 'cancel') {
      this.targetChoice = null; this.prey = null;
      if (this.mode === 'stalk') this._setMode('idle');
    } else if (id === 'pounce') {
      if (this.mode === 'stalk' && this.prey && this.preyD < POUNCE_R) this._pounce();
    }
  }
  chooseTarget(animal) {
    if (!animal || animal.species !== SPECIES.crab || !animal.alive || animal.state === 'held') return;
    this.prey = animal; this.targetChoice = null; this.caught = false; this.approach = 0;
    this.lastPreyD = this.preyD = Math.hypot(animal.pos.x - this.pos.x, animal.pos.z - this.pos.z);
    this._setMode('stalk');
  }
  control(input, dt, world, camYaw) {
    const mv = input.move(v4);
    const cy = Math.cos(camYaw), sy = Math.sin(camYaw);
    this.inX = -sy * mv.z + cy * mv.x; this.inZ = -cy * mv.z - sy * mv.x; this.inUp = mv.y;
    this.reachHeld = input.held('action1') && this.mode !== 'carry' && this.mode !== 'eat';
  }
  onInhabit() { this.alarm = 0; this.inX = this.inZ = this.inUp = 0; }
  onRelease() { this.inX = this.inZ = this.inUp = 0; this.reachHeld = false; this.targetChoice = null; }

  demos() { this._demos[0].on = this.demoSkin; return this._demos; }
  demo(id) {
    if (id === 'skin') { this.demoSkin = !this.demoSkin; this.demoT = 0; this.demoI = 0; }
    else if (id === 'wave') this.waveX = -0.5;
    else if (id === 'pupil') this.pupilT = 6;
  }

  save() {
    const p = this.pos, v = this.vel, h = this.home;
    return [p.x, p.y, p.z, this.yaw, MODES.indexOf(this.mode), this.modeT, this.forageT, this.hungerT, this.eatT, this.alarm, this.camo ? 1 : 0,
      this.air ? 1 : 0, v.x, v.y, v.z, Math.max(this.jetT, 0), h.x, h.z, this.denYaw, this.goX, this.goZ];
  }
  load(a) {
    if (!Array.isArray(a) || a.length < 21 || !a.every(Number.isFinite)) return;
    this.pos.set(a[0], a[1], a[2]); this.yaw = a[3];
    let m = MODES[a[4] | 0] ?? 'den';
    // The crab being hunted is not part of this record; a hunt in progress becomes a search.
    if (m === 'stalk' || m === 'pounce' || m === 'grope' || m === 'carry' || (m === 'eat' && !this.prey)) m = 'forage';
    if (m === 'jet' && !a[11]) m = 'settle';
    this.mode = m; this.modeT = a[5]; this.forageT = a[6]; this.hungerT = a[7]; this.eatT = a[8]; this.alarm = clamp(a[9], 0, 2); this.camo = !!a[10];
    this.air = !!a[11] && m === 'jet'; this.vel.set(a[12], a[13], a[14]); this.jetT = a[15];
    this.home.set(a[16], this.ground.at(a[16], a[17]), a[17]); this.denYaw = a[18]; this.goX = a[19]; this.goZ = a[20];
    this._placeDen();
    const gy = this.ground.at(this.pos.x, this.pos.z);
    if (!this.air || this.pos.y < gy) this.pos.y = gy;
    if (!this.air) this.gn.set(this.ground.nx, this.ground.ny, this.ground.nz);
    this.prey = null; this.caught = false; this.targetChoice = null;
    this._orient(1e3);
  }
}

// ------------------------------------------------------------------ the crab
const CRAB_STATES = ['graze', 'walk', 'flee', 'hide', 'peek', 'held', 'gone'];
const CRAB_SAY = { graze: 'picking at the rock', walk: 'scuttling sideways', flee: 'bolting for its crevice', hide: 'hiding in its crevice', peek: 'peering out of its crevice', held: 'caught by the octopus', gone: 'gone' };

export class Crab extends Animal {
  /** opts: size (carapace width, metres), rockYaw (which way its crevice opens), range (how far it wanders, metres). */
  constructor(id, seed, pos, opts = {}) {
    super(id, SPECIES.crab);
    const rand = (this.rand = mulberry32(seed));
    this.scale = opts.size ?? lerp(0.045, 0.065, rand());
    this.radius = Math.max(0.06, this.scale * 1.4);
    this.ground = new Ground();
    this.rockYaw = opts.rockYaw ?? rand() * TAU;
    this.home = new THREE.Vector3(pos[0], 0, pos[2]);
    // Not inside an octopus's den: that rock would swallow this one.
    for (let i = 0; i < HUNTERS.length; i++) {
      const h = HUNTERS[i], dx = this.home.x - h.home.x, dz = this.home.z - h.home.z, d = Math.hypot(dx, dz), min = 1.3 * (h.scale / 0.15);
      if (d >= min) continue;
      const a = d > 1e-3 ? Math.atan2(dx, dz) : this.rockYaw;
      this.home.x = h.home.x + Math.sin(a) * min; this.home.z = h.home.z + Math.cos(a) * min;
    }
    this.home.y = this.ground.at(this.home.x, this.home.z);
    this.gn = new THREE.Vector3(this.ground.nx, this.ground.ny, this.ground.nz);
    this.roam = opts.range ?? 1.1;
    this.pos.copy(this.home);
    this.yaw = this.rockYaw;
    this.state = 'hide'; this.stateT = 2 + rand() * 10;
    this.wary = 0; this.alarm = 0; this.freezeT = 0; this.respawnT = 0;
    this.goX = this.home.x; this.goZ = this.home.z; this.speed = 0;
    this.step = rand() * TAU; this.pick = rand() * TAU; this.tuck = 1; this.stride = 0;
    this.activeRange = 40; this.drawRange = 35; this.pickRange = 14;

    const R = rockAssets();
    const tint = new THREE.Vector3(0.5, 0.2, 0.12).lerp(v1.set(0.36, 0.3, 0.16), rand());
    this.ug = { uGait: { value: new THREE.Vector4(0, 0, 0, 1) }, uTint: { value: new THREE.Vector4(tint.x, tint.y, tint.z, rand() * 30) } };
    const group = (this.object = new THREE.Group());
    this.rock = new THREE.Mesh(R.crevice[seed % 2 ? 1 : 0], R.material);
    this.rock.rotation.y = this.rockYaw;
    group.add(this.rock);
    this.mesh = new THREE.Mesh(crabGeometry(), crabMaterial(this.ug));
    this.mesh.scale.setScalar(this.scale);
    group.add(this.mesh);
    group.position.copy(this.home);
    CRABS.push(this);
    this._orient(1e3);
  }

  focusPoint(out) { return out.set(this.pos.x, this.pos.y + 0.3 * this.scale, this.pos.z); }
  heading() { return this.yaw; }
  doing() { return CRAB_SAY[this.state] ?? this.state; }

  /** Run for the crevice; called by whatever frightened it. */
  bolt() {
    if (!this.alive || this.state === 'held' || this.state === 'hide') return;
    this.state = 'flee'; this.alarm = 1; this.wary = Math.max(this.wary, 0.6);
    this.goX = this.home.x; this.goZ = this.home.z;
  }
  seize(holder) { this.state = 'held'; this.holder = holder; this.speed = 0; }
  consumed() {
    this.alive = false; this.state = 'gone'; this.holder = null;
    this.mesh.visible = false;
    this.respawnT = 240 + this.rand() * 180;
  }
  /** Another crab moves in at a different crevice some way off. */
  respawn() {
    const g = this.ground;
    for (let i = 0; i < 8; i++) {
      const a = this.rand() * TAU, r = 3 + this.rand() * 5;
      const x = this.home.x + Math.sin(a) * r, z = this.home.z + Math.cos(a) * r;
      let clear = rockCover(x, z) >= 0.35;
      for (let k = 0; k < HUNTERS.length; k++) if (Math.hypot(x - HUNTERS[k].home.x, z - HUNTERS[k].home.z) < 1.5) clear = false;
      if (i < 7 && !clear) continue;
      this.home.set(x, g.at(x, z), z);
      break;
    }
    this.rockYaw = this.rand() * TAU; this.rock.rotation.y = this.rockYaw;
    this.pos.copy(this.home); this.yaw = this.rockYaw;
    this.alive = true; this.mesh.visible = true; this.respawnT = 0;
    this.state = 'hide'; this.stateT = 10 + this.rand() * 20; this.wary = 0; this.alarm = 0; this.tuck = 1;
    this.gn.set(g.nx, g.ny, g.nz);
    this._orient(1e3);
  }

  _startle(world) {
    // An octopus is noticed sooner when it moves fast, later when it matches the rock; a crab that has been missed watches harder.
    let danger = 0;
    for (let i = 0; i < HUNTERS.length; i++) {
      const h = HUNTERS[i];
      const dx = h.pos.x - this.pos.x, dz = h.pos.z - this.pos.z, d2 = dx * dx + dz * dz;
      if (d2 > 4) continue;
      const hs = Math.hypot(h.vel.x, h.vel.z);
      const r = 0.3 * (1 + 1.3 * this.wary) * (1 - 0.5 * h.camoLevel) * (0.6 + Math.min(hs / 0.1, 1.6));
      if (d2 < r * r) danger = 1;
    }
    const vp = world.visitor;
    if (vp && !vp.quiet && vp.speed > 0.6 && vp.pos.distanceToSquared(this.pos) < 1.44) danger = 2;
    const T = world.threats;
    if (T) for (let i = 0; i < T.length; i++) {
      const t = T[i], r = t.radius ?? 1;
      if (t.pos.distanceToSquared(this.pos) < r * r) danger = 2;
    }
    return danger;
  }

  update(dt, world) {
    const s = this.state, p = this.pos, g = this.ground;
    this.wary = Math.max(0, this.wary - dt / 150);
    if (s === 'held' || s === 'gone') { this.tuck = damp(this.tuck, 1, 8, dt); this.stride = 0; this._orient(dt); return; }
    if ((this.freezeT -= dt) > 0) return;
    if (s !== 'hide' && s !== 'flee') {
      const danger = this._startle(world);
      this.alarm = clamp(this.alarm + (danger ? 2.5 * danger : -0.6) * dt, 0, 1);
      if (this.alarm >= 1) this.bolt();
    }
    let sp = 0;
    switch (this.state) {
      case 'hide':
        this.alarm = Math.max(0, this.alarm - dt * 0.2);
        if ((this.stateT -= dt) <= 0 && this.wary < 0.75) { this.state = 'peek'; this.stateT = 3 + this.rand() * 5 + 20 * this.wary; }
        break;
      case 'peek':
        // Edge out to the mouth of the crevice and wait before trusting the open.
        this.goX = this.home.x + Math.sin(this.rockYaw) * 0.07; this.goZ = this.home.z + Math.cos(this.rockYaw) * 0.07;
        sp = 0.03;
        if ((this.stateT -= dt) <= 0) { this.state = 'graze'; this.stateT = 2 + this.rand() * 6; }
        break;
      case 'graze':
        this.pick += dt * 3.2;
        if ((this.stateT -= dt) <= 0) {
          if (this.rand() < 0.12) { this.state = 'flee'; this.alarm = 0; this.goX = this.home.x; this.goZ = this.home.z; }
          else {
            const a = this.rockYaw + (this.rand() - 0.5) * 2.6, r = 0.2 + this.rand() * this.roam;
            this.goX = this.home.x + Math.sin(a) * r; this.goZ = this.home.z + Math.cos(a) * r;
            this.state = 'walk';
          }
        }
        break;
      case 'walk':
        sp = 0.09;
        if (Math.hypot(this.goX - p.x, this.goZ - p.z) < 0.03) { this.state = 'graze'; this.stateT = 4 + this.rand() * 12; }
        break;
      case 'flee':
        sp = this.alarm > 0.5 ? 0.55 : 0.12;
        if (Math.hypot(this.home.x - p.x, this.home.z - p.z) < 0.03) { this.state = 'hide'; this.stateT = 8 + this.rand() * 14 + 90 * this.wary; }
        break;
      default: break;
    }
    const dx = this.goX - p.x, dz = this.goZ - p.z, d = Math.hypot(dx, dz);
    let want = this.yaw;
    if (sp > 0 && d > 1e-3) {
      // Crabs walk sideways: turn whichever flank is nearer toward the way it is going.
      const dir = Math.atan2(dx, dz), a = dir - Math.PI / 2, b = dir + Math.PI / 2;
      want = Math.abs(angDiff(this.yaw, a)) < Math.abs(angDiff(this.yaw, b)) ? a : b;
      sp = Math.min(sp, d * 8);
      p.x += (dx / d) * sp * dt; p.z += (dz / d) * sp * dt;
    } else if (this.state === 'hide') want = this.rockYaw;
    this.yaw += clamp(angDiff(this.yaw, want), -6 * dt, 6 * dt);
    p.y = g.at(p.x, p.z);
    this.speed = damp(this.speed, sp, 10, dt);
    if (sp > 0 && d > 1e-3) this.vel.set((dx / d) * sp, 0, (dz / d) * sp); else this.vel.set(0, 0, 0);
    this.step += (this.speed * dt) / (0.5 * this.scale) * TAU * 0.5;
    this.stride = damp(this.stride, smoothstep(0.005, 0.05, this.speed), 10, dt);
    this.tuck = damp(this.tuck, this.state === 'hide' ? 1 : this.state === 'peek' ? 0.5 : 0, 6, dt);
    v1.set(g.nx, g.ny, g.nz);
    this.gn.lerp(v1, 1 - Math.exp(-8 * dt)).normalize();
    this._orient(dt);
  }

  _orient(dt) {
    const y = v2.copy(this.gn), z = v1.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), x = v3;
    x.crossVectors(y, z).normalize(); z.crossVectors(x, y);
    q1.setFromRotationMatrix(m4.makeBasis(x, y, z));
    this.quat.slerp(q1, 1 - Math.exp(-14 * dt));
  }

  render() {
    const m = this.mesh;
    this.object.position.copy(this.home);
    // Legs reach 0.3 below the shell; tucked in, the body settles onto the rock.
    m.position.copy(this.pos).sub(this.home).addScaledVector(this.gn, this.scale * (0.3 - 0.14 * this.tuck));
    m.quaternion.copy(this.quat);
    this.ug.uGait.value.set(this.step, this.stride, this.pick, this.tuck);
  }

  save() {
    const p = this.pos, h = this.home;
    return [p.x, p.y, p.z, this.yaw, CRAB_STATES.indexOf(this.state), this.stateT, this.wary, this.alive ? 1 : 0, this.respawnT, h.x, h.z, this.rockYaw, this.goX, this.goZ];
  }
  load(a) {
    if (!Array.isArray(a) || a.length < 14 || !a.every(Number.isFinite)) return;
    const g = this.ground;
    this.home.set(a[9], g.at(a[9], a[10]), a[10]);
    this.rockYaw = a[11]; this.rock.rotation.y = this.rockYaw;
    this.pos.set(a[0], g.at(a[0], a[2]), a[2]); this.yaw = a[3];
    this.gn.set(g.nx, g.ny, g.nz);
    let s = CRAB_STATES[a[4] | 0] ?? 'hide';
    this.alive = !!a[7]; this.respawnT = a[8];
    // Whoever held it is not part of this record: it is back in its crevice.
    if (this.alive && (s === 'held' || s === 'gone')) { s = 'hide'; this.pos.copy(this.home); }
    if (!this.alive) { s = 'gone'; if (!(this.respawnT > 0)) this.respawnT = 60; }
    this.state = s; this.stateT = a[5]; this.wary = clamp(a[6], 0, 1); this.goX = a[12]; this.goZ = a[13];
    this.holder = null; this.mesh.visible = this.alive;
    this._orient(1e3);
  }
}
