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
import { oceanMaterial } from '../core/shading.js';
import { mulberry32, clamp, lerp, damp, smoothstep } from '../core/rng.js';
import { floorY, rockCover } from '../world/geography.js';

const TAU = Math.PI * 2;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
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
  // Funnel: leaves the mantle opening under the neck and points out past the left eye.
  {
    const f0 = bodyPoint(0.97, -2.2, new THREE.Vector3(), 0.1), f1 = bodyPoint(1.02, -1.95, new THREE.Vector3(), -0.02), f2 = bodyPoint(1.1, -1.72, new THREE.Vector3(), -0.13);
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
