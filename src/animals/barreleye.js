// Barreleye (Macropinna microstoma). One eye angle, advanced on the simulation clock, turns
// both tubular eyes inside the clear shield; the behaviour only ever sets where that angle
// should go. Tail beat, fin sculling and gill rhythm are phases advanced in update(), and the
// skin, muscle, bones, gut and gills all read the same ones.

import * as THREE from 'three';
import { Animal } from './base.js';
import { Anatomy } from './anatomy.js';
import { SPECIES } from './species.js';
import { fishGeometry, fishMaterial, SHAPES, LOOKS } from './fish.js';
import { oceanMaterial } from '../core/shading.js';
import { mulberry32, clamp, lerp, damp, smoothstep } from '../core/rng.js';
import { floorY } from '../world/geography.js';

const TAU = Math.PI * 2, HALF_PI = Math.PI / 2;

// ------------------------------------------------------------------ body plan
// Body units: the fish runs from z = +1 (snout) to z = -1 (tail tip), back toward +y.
// Rows: z, top, bottom, half-width.
const PROFILE = [
  [-0.64, 0.082, -0.078, 0.03],
  [-0.55, 0.1, -0.095, 0.044],
  [-0.4, 0.14, -0.14, 0.072],
  [-0.2, 0.2, -0.205, 0.112],
  [0.0, 0.255, -0.25, 0.146],
  [0.18, 0.285, -0.265, 0.168],
  [0.34, 0.3, -0.255, 0.18],
  [0.48, 0.3, -0.23, 0.182],
  [0.6, 0.275, -0.205, 0.174],
  [0.72, 0.215, -0.175, 0.15],
  [0.82, 0.135, -0.14, 0.114],
  [0.9, 0.055, -0.105, 0.075],
  [0.96, 0.012, -0.07, 0.042],
  [1.0, -0.018, -0.042, 0.016],
];
const Z_TAIL = -0.64, Z_SNOUT = 1.0;
const ZB = 0.36, ZF = 0.93; // the shield runs from behind the eyes to the top of the snout
const EYE_X = 0.078, EYE_Y = 0.03, EYE_Z = 0.55; // the point each eye turns about
const EYE_R = 0.062; // tube radius at its base
const MOUTH_Y = -0.03;
const VERTEBRAE = 32;
const SPINE_Z0 = 0.33, SPINE_Z1 = -0.63;

const E = [0, 0, 0], CK = [0, 0];

/** Outline of the body at z: o = [top, bottom, half-width]. Rounded off past either end. */
function envAt(z, o) {
  const P = PROFILE, n = P.length;
  const zc = clamp(z, Z_TAIL, Z_SNOUT);
  let i = 0;
  while (i < n - 2 && zc > P[i + 1][0]) i++;
  const a = P[i], b = P[i + 1], p0 = P[Math.max(i - 1, 0)], p3 = P[Math.min(i + 2, n - 1)];
  const h = b[0] - a[0], t = (zc - a[0]) / h, t2 = t * t, t3 = t2 * t;
  for (let k = 1; k <= 3; k++) {
    const m0 = ((b[k] - p0[k]) / (b[0] - p0[0])) * h, m1 = ((p3[k] - a[k]) / (p3[0] - a[0])) * h;
    o[k - 1] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1;
  }
  const q = z > Z_SNOUT ? (z - Z_SNOUT) / 0.01 : z < Z_TAIL ? (Z_TAIL - z) / 0.035 : 0;
  if (q > 0) {
    const s = Math.sqrt(Math.max(0, 1 - q * q)), yc = (o[0] + o[1]) / 2;
    o[0] = yc + (o[0] - yc) * s; o[1] = yc + (o[1] - yc) * s; o[2] *= s;
  }
  return o;
}

/** A point on the body outline. a: angle round the body (0 = +x flank, 90 degrees = back). */
function envPoint(z, a, inset, o) {
  envAt(z, E);
  const yc = (E[0] + E[1]) / 2, hh = (E[0] - E[1]) / 2;
  o[0] = E[2] * Math.cos(a) * inset; o[1] = yc + hh * Math.sin(a) * inset; o[2] = z;
  return o;
}

/**
 * The line where clear shield meets opaque skin. o[0]: sine of the angle round the body at
 * which the seam lies (1 = no shield here), o[1]: 0..1 how far the cockpit under it has opened.
 */
function cockpit(z, o) {
  if (z <= ZB || z >= ZF) { o[0] = 1; o[1] = 0; return o; }
  const t = (z - ZB) / (ZF - ZB);
  envAt(z, E);
  const yc = (E[0] + E[1]) / 2, hh = (E[0] - E[1]) / 2;
  const w = smoothstep(0, 0.2, t) * (1 - smoothstep(0.7, 1, t));
  o[0] = clamp(lerp(1, (lerp(0.0, -0.02, t) - yc) / hh, w), -0.9, 1);
  o[1] = w;
  return o;
}

const axisY = (z) => { envAt(z, E); return (E[0] + E[1]) / 2 + 0.1 * (E[0] - E[1]); };

// ------------------------------------------------------------------ geometry builder
class Builder {
  constructor(extraName = null, extraSize = 0) {
    this.p = []; this.n = []; this.t = []; this.i = []; this.x = [];
    this.xn = extraName; this.xs = extraSize;
  }

  /**
   * A parametric patch. fn(u, v, o) writes a point. Normals come from finite differences and
   * are turned to agree with out(p, u, v, o), a rough outward direction; the winding follows,
   * because the shading flips normals on back faces.
   */
  patch(nu, nv, fn, out, uv, extra) {
    const base = this.p.length / 3, w = nv + 1, eu = 0.25 / nu, ev = 0.25 / nv;
    const P = [0, 0, 0], A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0], H = [0, 0, 0], T = [0, 0];
    let sgn = 1;
    const normal = (u, v) => {
      fn(u, v, P);
      fn(Math.min(u + eu, 1), v, A); fn(Math.max(u - eu, 0), v, B);
      fn(u, Math.min(v + ev, 1), C); fn(u, Math.max(v - ev, 0), D);
      const ax = A[0] - B[0], ay = A[1] - B[1], az = A[2] - B[2], bx = C[0] - D[0], by = C[1] - D[1], bz = C[2] - D[2];
      A[0] = ay * bz - az * by; A[1] = az * bx - ax * bz; A[2] = ax * by - ay * bx;
      return Math.hypot(A[0], A[1], A[2]);
    };
    if (normal(0.5, 0.37) > 0) { out(P, 0.5, 0.37, H); if (A[0] * H[0] + A[1] * H[1] + A[2] * H[2] < 0) sgn = -1; }
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv;
      const len = normal(u, v);
      this.p.push(P[0], P[1], P[2]);
      // Collapsed rows (poles, tips) have no surface to difference: fall back on the hint.
      if (len < 1e-11) {
        out(P, u, v, H);
        const hl = Math.hypot(H[0], H[1], H[2]);
        if (hl > 1e-9) this.n.push(H[0] / hl, H[1] / hl, H[2] / hl); else this.n.push(0, 1, 0);
      }
      else this.n.push((A[0] / len) * sgn, (A[1] / len) * sgn, (A[2] / len) * sgn);
      uv(u, v, T); this.t.push(T[0], T[1]);
      if (extra) extra(u, v, P, this.x);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = base + i * w + j, b = a + w, c = a + 1, d = b + 1;
      if (sgn > 0) this.i.push(a, b, c, b, d, c); else this.i.push(a, c, b, b, c, d);
    }
  }

  /** A round tube along path(t, o) with radius rad(t). uv = (part, t). */
  tube(nt, ns, path, rad, part) {
    const C0 = [0, 0, 0], C1 = [0, 0, 0];
    this.patch(nt, ns, (u, v, o) => {
      const ua = Math.max(u - 0.01, 0), ub = Math.min(u + 0.01, 1);
      path(ua, C0); path(ub, C1);
      let tx = C1[0] - C0[0], ty = C1[1] - C0[1], tz = C1[2] - C0[2];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // Any direction off the path will do to start a frame.
      let rx = 0, ry = Math.abs(tz) > 0.7 ? 1 : 0, rz = Math.abs(tz) > 0.7 ? 0 : 1;
      const d = rx * tx + ry * ty + rz * tz;
      rx -= tx * d; ry -= ty * d; rz -= tz * d;
      const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
      const sx = ty * rz - tz * ry, sy = tz * rx - tx * rz, sz = tx * ry - ty * rx;
      path(u, C0);
      const r = rad(u), c = Math.cos(v * TAU) * r, s = Math.sin(v * TAU) * r;
      o[0] = C0[0] + rx * c + sx * s; o[1] = C0[1] + ry * c + sy * s; o[2] = C0[2] + rz * c + sz * s;
    }, (P, u, v, H) => {
      path(u, C0);
      H[0] = P[0] - C0[0]; H[1] = P[1] - C0[1]; H[2] = P[2] - C0[2];
      if (Math.hypot(H[0], H[1], H[2]) < 1e-9) {
        // A closed end: the surface faces along the path, away from the rest of the tube.
        path(u < 0.5 ? u + 0.02 : u - 0.02, C1);
        H[0] = C0[0] - C1[0]; H[1] = C0[1] - C1[1]; H[2] = C0[2] - C1[2];
      }
    }, (u, v, T) => { T[0] = part; T[1] = u; });
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    if (this.xn) g.setAttribute(this.xn, new THREE.Float32BufferAttribute(this.x, this.xs));
    g.setIndex(this.i);
    // Fins and eyes move in the vertex shader; one generous sphere covers every pose.
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.35);
    return g;
  }
}

// Ring positions shared by skin and shield, so the two meet vertex for vertex along the seam.
const HEAD_RINGS = 20;
const RING_Z = (() => {
  const zs = [1.01, 1.0, 0.985, 0.97, 0.95];
  for (let i = 0; i <= HEAD_RINGS; i++) zs.push(lerp(ZF, ZB, i / HEAD_RINGS));
  for (let i = 1; i <= 24; i++) zs.push(lerp(ZB, Z_TAIL, i / 24));
  zs.push(Z_TAIL - 0.035);
  return zs;
})();
const ringZ = (u) => {
  const f = clamp(u, 0, 1) * (RING_Z.length - 1), i = Math.min(Math.floor(f), RING_Z.length - 2);
  return lerp(RING_Z[i], RING_Z[i + 1], f - i);
};

const FINS = [
  // root: [z, angle round the body] at the leading and trailing ends; d0, d1: leading and trailing ray
  { lead: [0.31, -0.3], trail: [0.25, -0.9], d0: [0.66, -0.16, -0.74], d1: [0.3, -0.5, -0.81], len: 0.54, amp: 0.085, ph: 0, pair: true },
  { lead: [-0.02, -0.95], trail: [-0.11, -1.2], d0: [0.6, -0.48, -0.64], d1: [0.2, -0.6, -0.78], len: 0.44, amp: 0.06, ph: 1.9, pair: true },
  { lead: [-0.16, HALF_PI], trail: [-0.42, HALF_PI], d0: [0, 0.8, -0.6], d1: [0, 0.42, -0.9], len: 0.2, amp: 0.02, ph: 0.7 },
  { lead: [-0.3, -HALF_PI], trail: [-0.5, -HALF_PI], d0: [0, -0.75, -0.66], d1: [0, -0.4, -0.92], len: 0.15, amp: 0.02, ph: 2.6 },
  { lead: [-0.6, HALF_PI], trail: [-0.6, -HALF_PI], d0: [0, 0.52, -0.85], d1: [0, -0.52, -0.85], len: 0.43, amp: 0.012, ph: 3.3, fork: true },
];

let GEO = null;
function buildGeometry() {
  if (GEO) return GEO;
  const G = {};
  const radial = (P, u, v, H) => {
    envAt(P[2], E);
    H[0] = P[0]; H[1] = P[1] - (E[0] + E[1]) / 2; H[2] = P[2] > 0.99 ? 0.4 : P[2] < Z_TAIL ? -0.4 : 0;
    if (Math.abs(H[0]) + Math.abs(H[1]) + Math.abs(H[2]) < 1e-9) H[2] = P[2] > 0 ? 1 : -1;
  };
  const upward = (P, u, v, H) => { H[0] = 0; H[1] = 1; H[2] = 0; };

  // -- skin: the outer wall, and the floor of the cockpit the eyes sit in
  {
    const B = new Builder();
    const nu = RING_Z.length - 1;
    B.patch(nu, 28, (u, v, o) => {
      const z = ringZ(u);
      const a0 = Math.asin(cockpit(z, CK)[0]);
      envPoint(z, Math.PI - a0 + v * (Math.PI + 2 * a0), 1, o);
    }, radial, (u, v, T) => {
      const z = ringZ(u), a0 = Math.asin(cockpit(z, CK)[0]);
      T[0] = z; T[1] = (HALF_PI - a0 + v * (Math.PI + 2 * a0)) / TAU;
    });
    B.patch(nu, 10, (u, v, o) => {
      const z = ringZ(u);
      cockpit(z, CK);
      envAt(z, E);
      const yc = (E[0] + E[1]) / 2, hh = (E[0] - E[1]) / 2, k = 1 - 2 * v;
      o[0] = E[2] * Math.sqrt(1 - CK[0] * CK[0]) * k;
      o[1] = yc + hh * CK[0] - 0.042 * CK[1] * (1 - k * k);
      o[2] = z;
    }, upward, (u, v, T) => { T[0] = ringZ(u); T[1] = -1 - v; });
    G.skin = B.build();
  }

  // -- shield: the rest of the outline, over the cockpit
  {
    const B = new Builder('aEdge', 1);
    const zOf = (u) => { const f = clamp(u, 0, 1) * HEAD_RINGS, i = Math.min(Math.floor(f), HEAD_RINGS - 1); return lerp(RING_Z[5 + i], RING_Z[6 + i], f - i); };
    B.patch(HEAD_RINGS, 22, (u, v, o) => {
      const z = zOf(u), a0 = Math.asin(cockpit(z, CK)[0]);
      envPoint(z, a0 + v * (Math.PI - 2 * a0), 1, o);
    }, radial, (u, v, T) => { T[0] = u; T[1] = v; }, (u, v, P, X) => {
      // Rough distance to the seam, for the bright line where the shield joins the head.
      const z = zOf(u), a0 = Math.asin(cockpit(z, CK)[0]);
      envAt(z, E);
      X.push(Math.min(v, 1 - v) * (Math.PI - 2 * a0) * 0.5 * (E[2] + (E[0] - E[1]) / 2));
    });
    G.shield = B.build();
  }

  // -- muscle: a shell just under the skin of the trunk
  {
    const B = new Builder();
    B.patch(36, 24, (u, v, o) => {
      const z = lerp(0.385, -0.63, u), cap = u < 0.06 ? Math.sqrt(1 - (1 - u / 0.06) ** 2) : 1;
      envPoint(Math.min(z, 0.345), HALF_PI + v * TAU, 0.9 * cap, o);
      o[2] = z;
    }, radial, (u, v, T) => { T[0] = lerp(0.385, -0.63, u); T[1] = v; });
    G.muscle = B.build();
  }

  // -- fins
  {
    const B = new Builder('aFin', 4);
    const R0 = [0, 0, 0], R1 = [0, 0, 0];
    for (const f of FINS) for (const sx of f.pair ? [1, -1] : [1]) {
      const outline = (v) => f.fork ? f.len * (0.55 + 0.45 * Math.abs(2 * v - 1) ** 1.2)
        : f.pair ? f.len * (1 - 0.5 * v ** 1.6) * (0.9 + 0.1 * Math.sin(Math.PI * v)) : f.len * (1 - 0.65 * v);
      B.patch(7, 12, (u, v, o) => {
        envPoint(f.lead[0], f.lead[1], 0.9, R0); envPoint(f.trail[0], f.trail[1], 0.9, R1);
        let dx = lerp(f.d0[0], f.d1[0], v), dy = lerp(f.d0[1], f.d1[1], v), dz = lerp(f.d0[2], f.d1[2], v);
        const dl = Math.hypot(dx, dy, dz), L = (outline(v) * u) / dl;
        o[0] = sx * (lerp(R0[0], R1[0], v) + dx * L); o[1] = lerp(R0[1], R1[1], v) + dy * L; o[2] = lerp(R0[2], R1[2], v) + dz * L;
      }, f.pair ? upward : (P, u, v, H) => { H[0] = 1; H[1] = 0; H[2] = 0; },
      (u, v, T) => { T[0] = u; T[1] = v; },
      (u, v, P, X) => { X.push(u, v, f.ph, f.amp); });
    }
    G.fins = B.build();
  }

  // -- tubular eyes: the rounded retina end, the tube, and the lens that caps it
  {
    const B = new Builder();
    const RIM = 0.05, LENS_R = 0.052, TUBE = 0.168;
    const th0 = Math.asin(RIM / LENS_R), lensC = TUBE - LENS_R * Math.cos(th0);
    const parts = [
      [8, (t, o) => { o[0] = -EYE_R * Math.cos(t * HALF_PI); o[1] = EYE_R * Math.sin(t * HALF_PI); }, 0],
      [8, (t, o) => { o[0] = TUBE * t; o[1] = t > 0.92 ? lerp(0.056, RIM, (t - 0.92) / 0.08) : lerp(EYE_R, 0.056, smoothstep(0, 0.85, t)); }, 0.08],
      [10, (t, o) => { const th = th0 * (1 - t); o[0] = lensC + LENS_R * Math.cos(th); o[1] = LENS_R * Math.sin(th); }, lensC],
    ];
    const S = [0, 0];
    for (const sx of [1, -1]) parts.forEach(([n, prof, mid], part) => {
      B.patch(n, 18, (u, v, o) => {
        prof(u, S);
        o[0] = sx * EYE_X + S[1] * Math.cos(v * TAU); o[1] = EYE_Y + S[0]; o[2] = EYE_Z + S[1] * Math.sin(v * TAU);
      }, (P, u, v, H) => { H[0] = P[0] - sx * EYE_X; H[1] = P[1] - EYE_Y - mid; H[2] = P[2] - EYE_Z; },
      (u, v, T) => { T[0] = part; T[1] = u; });
    });
    G.eyes = B.build();
  }

  // -- nostrils: two small capsules on the snout, above the mouth
  {
    const B = new Builder();
    envAt(0.955, E);
    const top = E[0];
    for (const sx of [1, -1]) {
      const cx = sx * 0.027, cy = top - 0.012, cz = 0.955;
      // Each faces up, out and forward.
      let ax = sx * 0.4, ay = 0.8, az = 0.45;
      const al = Math.hypot(ax, ay, az); ax /= al; ay /= al; az /= al;
      let bx = ay, by = -ax, bz = 0;
      const bl = Math.hypot(bx, by, bz); bx /= bl; by /= bl;
      const qx = ay * bz - az * by, qy = az * bx - ax * bz, qz = ax * by - ay * bx;
      B.patch(7, 12, (u, v, o) => {
        const th = u * 2.3, r = 0.02 * Math.sin(th), h = 0.02 * Math.cos(th), c = Math.cos(v * TAU) * r, s = Math.sin(v * TAU) * r;
        o[0] = cx + ax * h + bx * c + qx * s; o[1] = cy + ay * h + by * c + qy * s; o[2] = cz + az * h + bz * c + qz * s;
      }, (P, u, v, H) => { H[0] = P[0] - cx; H[1] = P[1] - cy; H[2] = P[2] - cz; }, (u, v, T) => { T[0] = u; T[1] = v; });
    }
    G.nostrils = B.build();
  }

  // -- skeleton: backbone, the spines above and below it, ribs round the body cavity
  {
    const B = new Builder();
    const zAt = (t) => lerp(SPINE_Z0, SPINE_Z1, t);
    B.tube(VERTEBRAE * 4, 6, (t, o) => { const z = zAt(t); o[0] = 0; o[1] = axisY(z); o[2] = z; },
      (t) => lerp(0.02, 0.007, t) * (0.72 + 0.4 * Math.abs(Math.sin(Math.PI * t * VERTEBRAE)) ** 0.6) * Math.min(1, t * 60, (1 - t) * 60), 0);
    const Q = [0, 0, 0];
    for (let k = 1; k < VERTEBRAE; k++) {
      const z = zAt((k + 0.5) / VERTEBRAE), y0 = axisY(z);
      envAt(z - 0.04, E);
      const yT = lerp(y0, E[0], 0.74), yB = lerp(y0, E[1], 0.74);
      B.tube(3, 4, (t, o) => { o[0] = 0; o[1] = lerp(y0, yT, t); o[2] = z - 0.045 * t; }, (t) => lerp(0.0055, 0.0012, t), 1);
      if (z < -0.13) B.tube(3, 4, (t, o) => { o[0] = 0; o[1] = lerp(y0, yB, t); o[2] = z - 0.045 * t; }, (t) => lerp(0.0055, 0.0012, t), 1);
      else if (z < 0.3) for (const sx of [1, -1]) {
        B.tube(8, 4, (t, o) => {
          envPoint(z - 0.05 * t, lerp(0.35, -1.2, t), 0.8, Q);
          const k2 = smoothstep(0, 0.22, t);
          o[0] = sx * Q[0] * k2; o[1] = lerp(y0, Q[1], k2); o[2] = Q[2];
        }, (t) => lerp(0.0048, 0.0018, t), 1);
      }
    }
    G.skeleton = B.build();
  }

  // -- gills: four arches a side, each trailing a fringe of filaments
  {
    const B = new Builder();
    for (const sx of [1, -1]) for (let k = 0; k < 4; k++) {
      const zk = 0.44 - 0.026 * k, xin = 0.05 + 0.008 * k;
      B.patch(14, 4, (u, v, o) => {
        const bow = Math.sin(Math.PI * u);
        o[0] = sx * (xin + 0.05 * bow + 0.012 * v * bow);
        o[1] = lerp(-0.015, -0.165, u);
        o[2] = zk + 0.015 * bow - 0.045 * v * (0.25 + 0.75 * bow);
      }, (P, u, v, H) => { H[0] = sx; H[1] = 0; H[2] = 0.6; }, (u, v, T) => { T[0] = u; T[1] = v; });
    }
    G.gills = B.build();
  }

  // -- gut: gullet, stomach, intestine
  {
    const pts = [[-0.075, 0.47, 0.012], [-0.085, 0.36, 0.018], [-0.1, 0.25, 0.034], [-0.115, 0.15, 0.055], [-0.125, 0.04, 0.046], [-0.14, -0.06, 0.024], [-0.165, -0.17, 0.016], [-0.185, -0.27, 0.009]];
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(0, p[0], p[1])), false, 'catmullrom', 0.5);
    const V = new THREE.Vector3();
    const B = new Builder();
    B.tube(42, 10, (t, o) => { curve.getPoint(t, V); o[0] = V.x; o[1] = V.y; o[2] = V.z; }, (t) => {
      const f = t * (pts.length - 1), i = Math.min(Math.floor(f), pts.length - 2);
      return lerp(pts[i][2], pts[i + 1][2], smoothstep(0, 1, f - i)) * Math.min(1, t * 40, (1 - t) * 40);
    }, 0);
    G.gut = B.build();
  }

  GEO = G;
  return G;
}

// ------------------------------------------------------------------ materials
const f4 = (x) => x.toFixed(4);

const VERT = /* glsl */ `
uniform float uEye;       // 0 = eyes straight up, 1.5708 = straight ahead, in the body's frame
uniform float uSwim;      // tail-beat phase
uniform float uBeat;      // tail-beat strength
uniform float uScull;     // fin sculling phase
uniform float uScullAmp;
uniform float uBreath;    // gill rhythm phase
uniform float uGape;      // 0..1 mouth opening
varying vec3 vRest;
// The tail beat: a wave that grows toward the tail. Skin, muscle, bones, gut and fins ride it together.
vec3 bodyWarp(vec3 p){
  float s = clamp((0.3 - p.z) / 1.3, 0.0, 1.0);
  p.x += sin(uSwim - 3.6 * s) * uBeat * (0.008 + 0.17 * s * s);
  return p;
}
`;
const FRAG = /* glsl */ `
uniform float uSwim;
uniform float uBeat;
uniform float uBreath;
uniform float uNear;      // 1 close by; 0 where the small parts have faded out with distance
uniform float uSeed;
varying vec3 vRest;
`;
const WARP = /* glsl */ `
  vRest = position;
  transformed = bodyWarp(position);
`;

function buildMaterials(ub, anatomy) {
  const solid = { anatomy: true, dither: true, side: THREE.DoubleSide, vertexPars: VERT, fragPars: FRAG };
  const thin = { anatomy: true, premult: true, side: THREE.DoubleSide, vertexPars: VERT, fragPars: FRAG };
  const M = {};

  M.skin = oceanMaterial({
    ...solid, name: 'barreleye-skin', uniforms: { ...ub, ...anatomy.uniformsFor('skin') },
    vertexDeform: /* glsl */ `
      vRest = position;
      // The lower jaw drops about its hinge; the gill covers flare with each breath.
      float jw = smoothstep(0.885, 0.93, position.z) * smoothstep(0.0, 0.012, ${f4(MOUTH_Y)} - position.y);
      float ga = (uGape + 0.06 * (0.5 + 0.5 * sin(uBreath + 1.6))) * 0.55 * jw;
      vec2 jd = transformed.yz - vec2(${f4(MOUTH_Y)}, 0.885);
      transformed.yz = vec2(${f4(MOUTH_Y)}, 0.885) + vec2(jd.x * cos(ga) - jd.y * sin(ga), jd.x * sin(ga) + jd.y * cos(ga));
      float op = exp(-pow((position.z - 0.38) / 0.06, 2.0)) * smoothstep(0.02, -0.08, position.y) * smoothstep(0.03, 0.1, abs(position.x));
      transformed.x += sign(position.x) * op * 0.012 * (0.5 + 0.5 * sin(uBreath));
      transformed = bodyWarp(transformed);
    `,
    fragSurface: /* glsl */ `
      float bz = vUv.x, ang = vUv.y;
      float isFloor = step(ang, -0.5);
      float dors = cos(ang * 6.2831853);
      vec3 base = mix(vec3(0.1, 0.082, 0.075), vec3(0.055, 0.048, 0.05), smoothstep(-0.3, 0.8, dors));
      // Scales, fading in with distance so they never shimmer.
      vec2 sc = vec2(bz * 21.0, ang * 30.0);
      float fw = max(fwidth(sc.x), fwidth(sc.y));
      sc.x += 0.5 * mod(floor(sc.y), 2.0);
      vec2 sf = fract(sc) - 0.5;
      // Each scale is paler toward its free edge, with a dark line where the next one overlaps it.
      float gap = smoothstep(0.3, 0.52, length(sf * vec2(0.9, 1.0)));
      float plate = (0.5 - sf.x) * (1.0 - gap);
      float det = uDetail * (1.0 - smoothstep(0.3, 1.0, fw)) * (1.0 - smoothstep(0.78, 0.9, bz)) * smoothstep(-0.64, -0.56, bz) * (1.0 - isFloor);
      albedo = base * (1.0 + det * (0.55 * plate - 0.5 * gap));
      spec = 0.1 + det * 0.6 * plate * hash12(floor(sc));
      gloss = 40.0;
      // The cockpit floor under the shield is smooth, wet tissue.
      albedo = mix(albedo, vec3(0.05, 0.042, 0.048), isFloor);
      spec = mix(spec, 0.5, isFloor);
      gloss = mix(gloss, 70.0, isFloor);
      float mouth = (1.0 - smoothstep(0.0025, 0.006, abs(vRest.y - (${f4(MOUTH_Y)})))) * smoothstep(0.895, 0.92, vRest.z);
      albedo *= 1.0 - 0.85 * mouth;
      if (!gl_FrontFacing && isFloor < 0.5) { albedo = vec3(0.2, 0.1, 0.1); spec = 0.08; }
    `,
  });

  M.muscle = oceanMaterial({
    ...solid, name: 'barreleye-muscle', uniforms: { ...ub, ...anatomy.uniformsFor('muscle') }, vertexDeform: WARP,
    fragSurface: /* glsl */ `
      float bz = vUv.x, vert = cos(vUv.y * 6.2831853);
      // One block per vertebra, folded into a zigzag down each flank.
      float fz = (bz - ${f4(SPINE_Z1)} + abs(abs(vert) - 0.5) * 0.11) * ${f4(VERTEBRAE / (SPINE_Z0 - SPINE_Z1))};
      float septum = smoothstep(0.36, 0.5, abs(fract(fz) - 0.5)) * (1.0 - smoothstep(0.5, 1.6, fwidth(fz))) * mix(0.35, 1.0, uDetail);
      // The flank on the inside of each bend is the one shortening.
      float s = clamp((0.3 - vRest.z) / 1.3, 0.0, 1.0);
      float work = max(sign(vRest.x) * sin(uSwim - 3.6 * s + 0.9), 0.0) * uBeat;
      albedo = vec3(0.6, 0.34, 0.31) * (1.0 - 0.5 * septum) * (1.0 + 0.45 * work);
      if (!gl_FrontFacing) albedo *= 0.55;
      trans = 0.25; spec = 0.25; gloss = 26.0;
    `,
  });

  M.skeleton = oceanMaterial({
    ...solid, name: 'barreleye-skeleton', uniforms: { ...ub, ...anatomy.uniformsFor('skeleton') }, vertexDeform: WARP,
    fragSurface: /* glsl */ `
      float joint = (1.0 - vUv.x) * pow(abs(cos(3.14159265 * vUv.y * ${f4(VERTEBRAE)})), 8.0);
      albedo = vec3(0.74, 0.71, 0.62) * (1.0 - 0.45 * joint);
      spec = 0.3; gloss = 36.0;
    `,
  });

  M.gills = oceanMaterial({
    ...solid, name: 'barreleye-gills', uniforms: { ...ub, ...anatomy.uniformsFor('gills') },
    vertexDeform: /* glsl */ `
      vRest = position;
      transformed.x += sign(position.x) * 0.012 * (0.5 + 0.5 * sin(uBreath)) * sin(3.14159265 * uv.x);
    `,
    fragSurface: /* glsl */ `
      float arch = 1.0 - smoothstep(0.1, 0.16, vUv.y);
      float fl = vUv.x * 150.0;
      float fil = (0.5 + 0.5 * sin(fl)) * (1.0 - smoothstep(0.6, 2.4, fwidth(fl))) * uDetail;
      albedo = mix(vec3(0.62, 0.09, 0.075) * (0.75 + 0.5 * fil), vec3(0.72, 0.64, 0.55), arch);
      trans = 0.5; transCol = vec3(0.9, 0.2, 0.15); spec = 0.3; gloss = 40.0;
    `,
  });

  M.gut = oceanMaterial({
    ...solid, name: 'barreleye-gut', uniforms: { ...ub, ...anatomy.uniformsFor('gut') }, vertexDeform: WARP,
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      albedo = mix(vec3(0.5, 0.33, 0.3), vec3(0.66, 0.5, 0.44), vnoise3(vRest * 60.0)) * (0.8 + 0.2 * nv);
      if (!gl_FrontFacing) albedo *= 0.5;
      trans = 0.4; spec = 0.45; gloss = 50.0;
    `,
  });

  M.nostrils = oceanMaterial({
    ...solid, name: 'barreleye-nostrils', uniforms: { ...ub, ...anatomy.uniformsFor('nostrils') },
    vertexDeform: 'vRest = position;',
    fragSurface: /* glsl */ `
      // A dark opening in a paler capsule: easy to take for an eye.
      float spot = 1.0 - smoothstep(0.3, 0.4, vUv.x);
      albedo = mix(vec3(0.2, 0.17, 0.16), vec3(0.008), spot);
      spec = mix(0.5, 1.1, spot); gloss = 70.0;
      alpha = uNear;
    `,
  });

  M.eyes = oceanMaterial({
    ...solid, name: 'barreleye-eyes', uniforms: { ...ub, ...anatomy.uniformsFor('eyes') },
    vertexDeform: /* glsl */ `
      vRest = position;
      // Both tubes turn about the same cross-body axis, by the same angle.
      float ec = cos(uEye), es = sin(uEye);
      vec2 ep = position.yz - vec2(${f4(EYE_Y)}, ${f4(EYE_Z)});
      transformed.yz = vec2(${f4(EYE_Y)}, ${f4(EYE_Z)}) + vec2(ep.x * ec - ep.y * es, ep.x * es + ep.y * ec);
      objectNormal.yz = vec2(normal.y * ec - normal.z * es, normal.y * es + normal.z * ec);
    `,
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      if (vUv.x > 1.5) {
        // The lens: clear green, so light entering one side lights the whole bead.
        float fr = pow(1.0 - nv, 2.0);
        albedo = mix(vec3(0.07, 0.62, 0.07), vec3(0.34, 1.1, 0.2), 0.2 + 0.8 * fr);
        transCol = vec3(0.2, 1.0, 0.14);
        trans = 0.9; spec = 1.5; gloss = 120.0;
      } else if (vUv.x > 0.5) {
        float around = atan(vRest.z - ${f4(EYE_Z)}, abs(vRest.x) - ${f4(EYE_X)});
        float streak = vnoise(vec2(around * 14.0, vUv.y * 3.0 + uSeed)) * uDetail;
        float lip = smoothstep(0.9, 0.96, vUv.y);
        albedo = mix(vec3(0.1, 0.115, 0.13) * (0.75 + 0.5 * streak), vec3(0.015), lip);
        spec = mix(0.9, 0.3, lip); gloss = 40.0;
      } else {
        albedo = vec3(0.07, 0.075, 0.09);
        spec = 0.6; gloss = 34.0;
      }
      alpha = uNear;
    `,
  });

  M.fins = oceanMaterial({
    ...solid, name: 'barreleye-fins', uniforms: { ...ub, ...anatomy.uniformsFor('fins') },
    vertexPars: VERT + 'attribute vec4 aFin; // root to tip, along the root, phase, flap amplitude',
    vertexDeform: /* glsl */ `
      vRest = position;
      // A slow wave runs back along each fin; that is all the effort hovering takes.
      float fw = aFin.x * aFin.x;
      transformed += normal * (aFin.w * uScullAmp * fw * sin(uScull + aFin.z - 2.4 * aFin.y - 1.3 * aFin.x));
      transformed = bodyWarp(transformed);
    `,
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      float rl = vUv.y * 13.0;
      float ray = (1.0 - smoothstep(0.1, 0.24, abs(fract(rl) - 0.5))) * (1.0 - smoothstep(0.3, 1.3, fwidth(rl))) * mix(0.3, 1.0, uDetail);
      albedo = mix(vec3(0.075, 0.064, 0.066), vec3(0.17, 0.145, 0.13), ray);
      transCol = vec3(0.3, 0.24, 0.2);
      // Opaque, so a fin hides the lamp beam behind it as the body does; only the margin thins out.
      alpha = 1.0 - smoothstep(0.93, 1.0, vUv.x);
      trans = 0.8; spec = 0.3 + 0.2 * (1.0 - nv); gloss = 44.0;
    `,
  });

  M.shield = oceanMaterial({
    ...thin, name: 'barreleye-shield', uniforms: { ...ub, ...anatomy.uniformsFor('shield') },
    vertexPars: VERT + 'attribute float aEdge; varying float vEdge;',
    vertexDeform: 'vRest = position; vEdge = aEdge;',
    fragPars: FRAG + 'varying float vEdge;',
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      float g = 1.0 - nv;
      float fres = pow(g, 3.0);
      // Clear fluid shows only where the view grazes it: a bright rim, and just inside it a
      // darker band where a real dome would bend the scene behind out of line.
      float rim = smoothstep(0.62, 0.97, g);
      float band = smoothstep(0.34, 0.56, g) * (1.0 - smoothstep(0.56, 0.8, g));
      float seam = 1.0 - smoothstep(0.0, 0.016, vEdge);
      float body = 0.012 + 0.5 * fres + 0.55 * rim + 0.4 * seam;
      albedo = vec3(0.72, 0.9, 1.0) * body;
      transCol = albedo;
      trans = 1.0; spec = 2.2; gloss = 150.0;
      // A broad sheen under the lamp, and under the examining light, on top of the pinpoint glint.
      vec3 Ls; vec3 lampS = lampAt(wp, Ls);
      emissive = lampS * (pow(max(dot(N, normalize(Ls + V)), 0.0), 22.0) * 0.07 + fres * 0.05);
      emissive += selfGlowAt(vRel) * vec3(0.8, 0.95, 1.0) * (rim * 0.9 + seam * 0.5 + fres * 0.4);
      alpha = (0.02 + 0.3 * fres + 0.16 * band + 0.3 * seam) * uNear;
      lit = uNear;
    `,
  });
  return M;
}

const STRUCTURES = [
  ['shield', { name: 'Shield', layer: 0.14, focus: [0, 0.2, 0.62], view: 1.7, note: 'A clear, fluid-filled dome over the top of the head. The eyes sit inside it and look out through it.' }],
  ['fins', { name: 'Fins', layer: 0.26, focus: [-0.3, -0.16, 0.02], view: 2.6, note: 'Large, flat fins. With them the barreleye hangs almost motionless in the water and turns with precision.' }],
  ['skin', { name: 'Body wall', layer: 0.38, focus: [0, 0, 0], view: 3.0, note: 'The dark outer wall of the body. The fish grows to about 15 cm long.', illustrative: 'The scale pattern is schematic.' }],
  ['muscle', { name: 'Swimming muscle', layer: 0.5, focus: [0, 0.03, -0.18], view: 2.3, note: 'Blocks of muscle along each flank bend the body and tail from side to side.', illustrative: 'Drawn as in a typical bony fish.' }],
  ['skeleton', { name: 'Skeleton', layer: 0.62, focus: [0, 0.05, -0.15], view: 2.3, note: 'A backbone with spines above and below it, and ribs round the body cavity.', illustrative: 'Placed as in a typical bony fish. The skull is left out.' }],
  ['gills', { name: 'Gills', layer: 0.74, focus: [-0.1, -0.09, 0.39], view: 1.1, note: 'Gill arches under a cover on each side of the head take up oxygen from water drawn in through the mouth.', illustrative: 'Position and breathing rhythm follow a typical bony fish.' }],
  ['gut', { name: 'Stomach and gut', layer: 0.86, focus: [0, -0.11, 0.1], view: 1.5, note: 'The stomachs of the two barreleyes caught in nets held fragments of jellies. The fish is thought to eat small drifting animals and jellies.', illustrative: 'Shape and position follow a typical bony fish.' }],
  ['nostrils', { name: 'Nostrils', layer: 1.0, focus: [0, 0.0, 0.96], view: 0.8, note: 'The two spots above the mouth are nostrils (nares), organs of smell, not eyes.' }],
  ['eyes', { name: 'Tubular eyes', layer: 1.12, focus: [0, 0.12, 0.6], view: 1.1, note: 'Two tube-shaped eyes, each capped by a bright green lens. They turn together inside the shield, from looking straight up to looking straight ahead.', illustrative: 'Tube proportions, and the colours below the lens, are schematic.' }],
];

// ------------------------------------------------------------------ the animal
const SIGHT = 0.9; // metres at which it picks out a copepod
const CONE = Math.cos(0.68); // half-angle of the field the tubes cover
const EYE_RATE = 1.7; // radians per second
const APPROACH = 0.075, STRIKE_V = 0.6, STRIKE_T = 0.3; // metres per second, seconds
const ESCAPE = 0.4; // share of strikes the copepod jumps clear of
const DEMO_ARC = 8; // seconds the demonstration prey takes from overhead to in front

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const eul = new THREE.Euler(0, 0, 0, 'YXZ');
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const toward = (cur, delta, k, rate, dt) => cur + clamp(delta * (1 - Math.exp(-k * dt)), -rate * dt, rate * dt);

const ACT = {
  ahead: { id: 'ahead', label: 'Look ahead', key: 'action1' },
  up: { id: 'up', label: 'Look up', key: 'action1' },
  track: { id: 'track', label: 'Track prey', key: 'action2' },
  release: { id: 'release', label: 'Let prey go', key: 'action2' },
  strike: { id: 'strike', label: 'Strike', key: 'action3' },
};

export class Barreleye extends Animal {
  /** opts: length (metres, snout to tail tip), size (metres per body unit), yaw, range (metres from home), band [yMin, yMax] */
  constructor(id, seed, pos, opts = {}) {
    super(id, SPECIES.barreleye);
    const rand = (this.rand = mulberry32(seed));
    this.scale = opts.size ?? (opts.length ?? lerp(0.115, 0.15, rand())) / 2;
    this.radius = this.scale * 1.15;
    this.pos.set(pos[0], pos[1], pos[2]);
    this.home = new THREE.Vector3(pos[0], pos[1], pos[2]);
    this.homeR = opts.range ?? 2.5;
    this.band = opts.band ?? [-790, -610];
    this.yaw = opts.yaw ?? rand() * TAU; this.wantYaw = this.yaw;
    this.pitch = 0; this.wantPitch = 0;
    this.eye = 0; this.eyeWant = 0; // 0 = straight up, pi/2 = straight ahead
    this.state = rand() < 0.3 ? 'rest' : 'hover';
    this.stateT = 0; this.modeT = 8 + rand() * 25;
    this.cooldown = rand() * 4; this.scanT = rand() * 0.3;
    this.waryT = 0; this.outcome = 0; // after a strike: 1 caught, 2 missed; 0 lost sight
    this.thrust = 0; this.turn = 0;
    this.swim = rand() * TAU; this.scull = rand() * TAU; this.breath = rand() * TAU;
    this.beat = 0; this.scullAmp = 0.7; this.gape = 0;
    this.fwd = new THREE.Vector3(0, 0, 1); this.up = new THREE.Vector3(0, 1, 0); this.right = new THREE.Vector3(1, 0, 0);
    this.eyeW = new THREE.Vector3(); this.mouthW = new THREE.Vector3();
    // Prey: a member of a copepod swarm, named by swarm and index.
    this.preyShoal = null; this.preyI = -1; this.preyDist = 0; this.inReach = false;
    this.seenShoal = null; this.seenI = -1; this._scanG = null;
    this._inCone = (i) => {
      const g = this._scanG;
      if (g.ctrl === i || g.members?.get(i)?.watched) return false; // never take an animal the visitor is with
      v3.subVectors(g.pos[i], this.eyeW);
      const d = v3.length();
      return d > 1e-4 && (v3.x * v2.x + v3.y * v2.y + v3.z * v2.z) / d > CONE;
    };
    this._free = (i) => this._scanG.ctrl !== i && !this._scanG.members?.get(i)?.watched;
    this.strikeDir = new THREE.Vector3(); this.escape = false; this.darted = false;
    this.threat = { pos: new THREE.Vector3(), radius: 0.22, power: 5 };
    this.demoOn = false; this.demoT = 0; this.demoA = 3; this.demoYaw = 0; this.demoFrom = new THREE.Vector3(); this.demoPrev = new THREE.Vector3();
    this.own = null; // a stand-in copepod, made only if the demonstration finds no swarm to borrow from
    // Inhabiting.
    this.cmd = new THREE.Vector3(); this.cmdOn = false; this.cmdFast = false; this.cmdAlong = false;
    this.lookAhead = false; this.eyeHold = false;
    this._acts = [];
    this._demos = [{ id: 'prey', label: 'Send prey overhead', on: false }, { id: 'eyes', label: 'Turn the eyes forward', on: false }];
    this.activeRange = 45; this.drawRange = 32; this.pickRange = 16;

    const G = buildGeometry();
    this.anatomy = new Anatomy();
    for (const [sid, info] of STRUCTURES) this.anatomy.add(sid, info);
    // The cut takes away the fish's left side, a little off centre so the backbone stays whole.
    this.anatomy.setCutNormal(1, 0, 0, -0.024);
    this.ub = {
      uEye: { value: 0 }, uSwim: { value: 0 }, uBeat: { value: 0 }, uScull: { value: 0 }, uScullAmp: { value: 0.7 },
      uBreath: { value: 0 }, uGape: { value: 0 }, uNear: { value: 0 }, uSeed: { value: rand() * 50 },
    };
    const M = (this.materials = buildMaterials(this.ub, this.anatomy));
    const group = (this.object = new THREE.Group());
    // The one see-through part is made last, so it is drawn over everything inside it.
    const mk = (key, inner, small) => {
      const m = new THREE.Mesh(G[key], M[key]);
      m.userData.inner = inner; m.userData.small = small;
      group.add(m);
      return m;
    };
    this.parts = {
      skin: mk('skin', false, false), muscle: mk('muscle', true, false), skeleton: mk('skeleton', true, false),
      gills: mk('gills', true, false), gut: mk('gut', true, false), nostrils: mk('nostrils', false, true),
      eyes: mk('eyes', false, true), fins: mk('fins', false, false), shield: mk('shield', false, true),
    };
    this.skinIso = this.anatomy.get('skin').uIso;
    group.scale.setScalar(this.scale);
    this.fine = 0; this.nearK = 0;
    this._pose();
  }

  // ---------------------------------------------------------------- frame of the body
  _pose() {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.fwd.set(sy * cp, sp, cy * cp);
    this.up.set(-sy * sp, cp, -cy * sp);
    this.right.set(cy, 0, -sy);
    this.quat.setFromEuler(eul.set(-this.pitch, this.yaw, 0));
    const s = this.scale;
    this.eyeW.copy(this.pos).addScaledVector(this.up, (EYE_Y + 0.02) * s).addScaledVector(this.fwd, EYE_Z * s);
    this.mouthW.copy(this.pos).addScaledVector(this.up, MOUTH_Y * s).addScaledVector(this.fwd, s);
  }

  focusPoint(out) { return out.copy(this.pos); }
  heading() { return this.yaw; }

  doing() {
    const st = this.state;
    if (st === 'strike') return 'striking';
    if (st === 'settle') return this.outcome === 1 ? 'swallowing its catch' : this.outcome === 2 ? 'settling after a miss' : 'losing sight of its prey';
    if (st === 'track') {
      if (this.demoOn && this.eye < 0.06) return 'watching prey drift overhead';
      if (this.preyDist < this.scale * 3 && this.eye > 1.1) return 'closing on prey, eyes turned forward';
      if (this.pitch > 0.25) return 'pivoting upward, eyes following the prey';
      return this.eye < 0.3 ? 'eyes locked on prey overhead' : 'following prey with its eyes';
    }
    if (this.controlled) return this.cmdOn ? 'swimming slowly' : this.eye > 0.8 ? 'hovering, eyes ahead' : 'hovering, eyes up';
    if (st === 'wary') return 'turning away and sinking';
    if (this.eyeHold) return 'hovering, eyes turned forward';
    return st === 'rest' ? 'resting, fins barely moving' : 'hovering, eyes turned upward';
  }

  _enter(state) {
    this.state = state; this.stateT = 0; this.thrust = 0;
    if (state === 'hover' || state === 'rest') this.modeT = state === 'hover' ? 14 + this.rand() * 30 : 8 + this.rand() * 14;
  }

  // ---------------------------------------------------------------- prey
  _prey() {
    const g = this.preyShoal;
    return g && this.preyI >= 0 && this.preyI < g.count ? g.pos[this.preyI] : null;
  }

  _dropPrey() { this.preyShoal = null; this.preyI = -1; this.inReach = false; this.demoOn = false; }

  /** The nearest copepod inside the cone the eyes are pointing along. */
  _scan(world) {
    this.seenShoal = null; this.seenI = -1;
    const groups = world.animals?.groups;
    if (!groups) return;
    v2.copy(this.up).multiplyScalar(Math.cos(this.eye)).addScaledVector(this.fwd, Math.sin(this.eye));
    let best = SIGHT;
    for (let k = 0; k < groups.length; k++) {
      const g = groups[k];
      if (g.species?.id !== 'copepod' || !g.pos || !g.nearest) continue;
      this._scanG = g;
      const i = g.nearest(this.eyeW, best, this._inCone);
      if (i >= 0) { best = g.pos[i].distanceTo(this.eyeW); this.seenShoal = g; this.seenI = i; }
    }
  }

  _lock(shoal, i) {
    this.preyShoal = shoal; this.preyI = i; this.outcome = 0;
    this._enter('track');
  }

  _lose() {
    this._dropPrey();
    this.outcome = 0; this.cooldown = 4 + this.rand() * 6;
    this._enter(this.controlled ? 'hover' : 'settle');
  }

  /** Eyes on the prey; if `steer`, the body turns and pivots toward it; if `auto`, it closes and strikes. */
  _track(world, steer, auto) {
    const p = this._prey();
    if (!p) { this._lose(); return; }
    v1.subVectors(p, this.eyeW);
    const dist = v1.length();
    // The tubes swing in one plane only: nose to tail. The body does the rest.
    this.eyeWant = clamp(Math.atan2(v1.dot(this.fwd), v1.dot(this.up)), 0, HALF_PI);
    if (!this.demoOn && (dist > SIGHT * 1.6 || (auto && this.stateT > 32))) { this._lose(); return; }
    v1.subVectors(p, this.mouthW);
    const md = v1.length(), h = Math.hypot(v1.x, v1.z);
    const aim = md > 1e-5 ? v1.dot(this.fwd) / md : 1;
    this.preyDist = md;
    this.inReach = md < this.scale * (this.controlled ? 1.7 : 1.15) && aim > (this.controlled ? 0.75 : 0.86);
    if (steer) {
      if (this.demoOn) this.wantYaw = this.demoYaw;
      else if (h > this.scale * 0.5) this.wantYaw = Math.atan2(v1.x, v1.z);
      // While the prey is being shown overhead the body stays nearly level, so the eyes do the turning.
      this.wantPitch = clamp(Math.atan2(v1.y, h), -0.6, 1.25) * (this.demoOn ? 0.35 : 1);
    }
    if (auto && !this.demoOn) {
      this.thrust = APPROACH * smoothstep(0.2, 0.9, aim);
      if (this.inReach) this._strike(world);
    }
  }

  _strike(world) {
    const p = this._prey();
    if (!p) return;
    this.strikeDir.subVectors(p, this.mouthW);
    if (this.strikeDir.lengthSq() < 1e-10) this.strikeDir.copy(this.fwd);
    this.strikeDir.normalize();
    // Copepods jump at the first push of water; some strikes close on nothing.
    this.escape = this.rand() < ESCAPE;
    this.darted = false;
    if (this.watched && !this.controlled) world.slowFor?.(1.2, 0.3);
    this._enter('strike');
  }

  _resolveStrike(dt, world) {
    const g = this.preyShoal, i = this.preyI, p = this._prey();
    this.gape = damp(this.gape, this.stateT < STRIKE_T * 0.75 ? 1 : 0, 28, dt);
    if (p) {
      if (this.escape) {
        if (!this.darted && this.stateT > 0.04) {
          this.darted = true;
          const side = this.rand() < 0.5 ? -1 : 1;
          v1.copy(this.strikeDir).multiplyScalar(0.5).addScaledVector(this.right, side).addScaledVector(this.up, this.rand() - 0.3).normalize();
          g.vel[i].copy(v1).multiplyScalar((g.opts?.speed?.max ?? 0.25) * 1.3);
        }
        // The same push of water that warns the prey keeps it running.
        this.threat.pos.copy(this.mouthW); this.threat.radius = this.scale * 3;
        if (world.threats) world.threats.push(this.threat);
      } else if (v1.subVectors(p, this.mouthW).dot(this.strikeDir) < this.scale * 0.2) {
        g.respawn(i, this.pos);
        this._dropPrey();
        this.outcome = 1;
      }
    }
    if (this.stateT >= STRIKE_T) {
      if (this.outcome !== 1) this.outcome = 2;
      this._dropPrey();
      this.cooldown = 6 + this.rand() * 8;
      this._enter('settle');
    }
  }

  // ---------------------------------------------------------------- behaviour
  _decide(dt, world) {
    // Water pushed by a visitor moving close by: turn away and sink.
    const vp = world.visitor;
    if (vp && !vp.quiet && vp.speed > 0.6 && this.state !== 'strike') {
      v1.subVectors(this.pos, vp.pos);
      if (v1.lengthSq() < 1.8 * 1.8) {
        if (this.state !== 'wary') { this._dropPrey(); this._enter('wary'); }
        this.waryT = 3.5;
        if (Math.hypot(v1.x, v1.z) > 0.05) this.wantYaw = Math.atan2(v1.x, v1.z);
      }
    }
    switch (this.state) {
      case 'track': this._track(world, true, true); break;
      case 'strike': break;
      case 'settle':
        this.wantPitch = 0; this.eyeWant = 0;
        if (this.stateT > 2.4) this._enter('hover');
        break;
      case 'wary':
        this.wantPitch = -0.14; this.eyeWant = 0;
        this.waryT -= dt;
        if (this.waryT <= 0) this._enter('hover');
        break;
      default:
        this.modeT -= dt;
        if (this.modeT <= 0) {
          this._enter(this.state === 'hover' ? 'rest' : 'hover');
          if (this.state === 'hover') this.wantYaw = this.yaw + (this.rand() - 0.5) * 1.6;
        }
        this.wantPitch = 0;
        this.eyeWant = this.eyeHold ? HALF_PI : 0;
        if (this.seenShoal && this.cooldown <= 0 && !this.eyeHold) this._lock(this.seenShoal, this.seenI);
    }
  }

  /** While inhabited the visitor decides; the eyes and the strike still run on the same rules. */
  _commanded(dt, world) {
    if (this.state === 'strike') return;
    if (this.state === 'track') { this._track(world, !this.cmdOn, false); if (this.state !== 'track') return; }
    else {
      if (this.state !== 'hover' && (this.state !== 'settle' || this.stateT > 1.2)) this._enter('hover');
      this.eyeWant = this.lookAhead ? HALF_PI : 0;
      if (!this.cmdOn) this.wantPitch = 0;
    }
    if (this.cmdOn) {
      const h = Math.hypot(this.cmd.x, this.cmd.z);
      if (h > 0.2) this.wantYaw = Math.atan2(this.cmd.x, this.cmd.z);
      if (this.state !== 'track' || !this.cmdAlong) this.wantPitch = Math.asin(clamp(this.cmd.y, -1, 1)) * 0.55;
    }
  }

  // ---------------------------------------------------------------- demonstration prey
  _ownPrey() {
    if (this.own) return this.own;
    const mesh = new THREE.Mesh(fishGeometry(SHAPES.copepod), fishMaterial(LOOKS.copepod));
    mesh.visible = false;
    this.object.add(mesh);
    const own = (this.own = { species: SPECIES.copepod, count: 1, pos: [new THREE.Vector3()], vel: [new THREE.Vector3()], dir: new THREE.Vector3(0, 0, 1), size: 0.016, mesh, life: 0, ctrl: -1 });
    own.respawn = () => { mesh.visible = false; own.life = 0; };
    return own;
  }

  _sendPrey(world) {
    if (this.state === 'strike') return;
    // Borrow the nearest copepod if there is a swarm; otherwise make one for the occasion.
    let g = null, gi = -1, best = Infinity;
    const groups = world.animals?.groups;
    if (groups) for (let k = 0; k < groups.length; k++) {
      const s = groups[k];
      if (s.species?.id !== 'copepod' || !s.pos || !s.nearest || !s.respawn) continue;
      this._scanG = s;
      const i = s.nearest(this.pos, best, this._free);
      if (i >= 0) { best = s.pos[i].distanceTo(this.pos); g = s; gi = i; }
    }
    this._pose();
    const sc = this.scale;
    const start = v1.copy(this.eyeW).addScaledVector(this.fwd, -4.5 * sc).addScaledVector(this.up, 8 * sc).addScaledVector(this.right, 1.2 * sc);
    if (!g) {
      g = this._ownPrey(); gi = 0;
      g.pos[0].copy(start); g.mesh.visible = true; g.life = 60;
    } else if (best > 1.4) g.pos[gi].copy(start); // too far to swim in while anyone waits: it arrives out of the dark
    this.demoFrom.copy(g.pos[gi]); this.demoPrev.copy(g.pos[gi]);
    this.demoA = clamp(this.demoFrom.distanceTo(this.eyeW) / 0.13, 2.5, 9);
    this.demoT = 0; this.demoYaw = this.yaw; this.demoOn = true;
    this.cooldown = 0; this.eyeHold = false;
    this._lock(g, gi);
  }

  /** Carry the borrowed copepod in over the head, then down an arc to just in front of the mouth. */
  _runDemo(dt) {
    const p = this._prey();
    if (!p || this.state !== 'track') { this.demoOn = false; return; }
    this.demoT += dt;
    const sc = this.scale, cy = Math.cos(this.demoYaw), sy = Math.sin(this.demoYaw);
    // Anchored to the eyes but not to the body's tilt, so the path holds still while the fish pivots.
    const ex = this.pos.x + sy * EYE_Z * sc, ey = this.pos.y + (EYE_Y + 0.02) * sc, ez = this.pos.z + cy * EYE_Z * sc;
    const t = this.demoT - this.demoA;
    if (t < 0) {
      const k = smoothstep(0, 1, this.demoT / this.demoA);
      p.set(lerp(this.demoFrom.x, ex, k), lerp(this.demoFrom.y, ey + 4.2 * sc, k), lerp(this.demoFrom.z, ez, k));
    } else {
      const k = smoothstep(0, 1, Math.min(t / DEMO_ARC, 1));
      const th = k * (HALF_PI + 0.07), r = lerp(4.2, 1.2, k) * sc, f = Math.sin(th) * r;
      const wob = Math.sin(this.demoT * 2.3) * 0.12 * sc * (1 - k);
      p.set(ex + sy * f + cy * wob, ey + Math.cos(th) * r, ez + cy * f - sy * wob);
      if (t >= DEMO_ARC) this.demoOn = false; // from here it is ordinary prey, and the fish is free to strike
    }
    const g = this.preyShoal;
    if (dt > 0) g.vel[this.preyI].subVectors(p, this.demoPrev).multiplyScalar(1 / dt);
    this.demoPrev.copy(p);
  }

  // ---------------------------------------------------------------- update
  update(dt, world) {
    this.stateT += dt;
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.eyeHold && !this.watched) this.eyeHold = false;
    this._pose();
    this.scanT -= dt;
    if (this.scanT <= 0) { this.scanT = 0.3; this._scan(world); }
    if (this.demoOn) this._runDemo(dt);
    if (this.controlled) this._commanded(dt, world); else this._decide(dt, world);
    this._move(dt, world);
    const own = this.own;
    if (own && own.mesh.visible && !(this.demoOn && this.preyShoal === own)) {
      // The stand-in copepod coasts on after a miss, then is put away.
      own.pos[0].addScaledVector(own.vel[0], dt);
      own.vel[0].multiplyScalar(Math.exp(-1.5 * dt));
      own.life -= dt;
      if (own.life <= 0 && this.preyShoal !== own) own.mesh.visible = false;
    }
    this.anatomy.update(dt);
  }

  _move(dt, world) {
    const st = this.state, sc = this.scale, ctl = this.controlled;
    // -- turn the body and the eyes
    const yawRate = st === 'track' ? 1.0 : st === 'wary' ? 0.7 : ctl ? 1.3 : 0.22;
    const y0 = this.yaw;
    this.yaw = toward(this.yaw, angDiff(this.yaw, this.wantYaw), 3, yawRate, dt);
    this.turn = damp(this.turn, (this.yaw - y0) / Math.max(dt, 1e-4), 4, dt);
    this.pitch = toward(this.pitch, this.wantPitch - this.pitch, 3, st === 'track' ? 0.55 : 0.45, dt);
    this.eye = clamp(toward(this.eye, this.eyeWant - this.eye, 7, EYE_RATE, dt), 0, HALF_PI);
    // -- swim
    if (st === 'strike') {
      const k = this.stateT / STRIKE_T;
      this.vel.copy(this.strikeDir).multiplyScalar(STRIKE_V * (sc / 0.07) * Math.max(0, 1 - k * k));
      this._resolveStrike(dt, world);
    } else {
      this.gape = damp(this.gape, 0, 12, dt);
      if (ctl) {
        if (this.cmdOn) v1.copy(this.cmd).multiplyScalar(this.cmdFast ? 0.17 : 0.085); else v1.set(0, 0, 0);
      } else if (st === 'track') v1.copy(this.fwd).multiplyScalar(this.thrust);
      else if (st === 'wary') v1.copy(this.fwd).multiplyScalar(0.05).setY(-0.035);
      else {
        // Hold station: ease back toward home ground and home depth, otherwise stay put.
        v1.subVectors(this.home, this.pos);
        const h = Math.hypot(v1.x, v1.z), k = h > this.homeR ? 0.03 / h : 0;
        v1.set(v1.x * k, Math.abs(v1.y) > 0.6 ? clamp(v1.y * 0.03, -0.02, 0.02) : 0, v1.z * k);
      }
      this.vel.lerp(v1, 1 - Math.exp(-1.8 * dt));
    }
    this.pos.addScaledVector(this.vel, dt);
    const lo = Math.max(this.band[0], floorY(this.pos.x, this.pos.z) + 1.5);
    if (!ctl && this.pos.y < lo) this.vel.y += 0.04 * dt;
    if (this.pos.y > this.band[1]) { this.vel.y -= 0.04 * dt; if (this.pos.y > this.band[1] + 15) this.pos.y = this.band[1] + 15; }
    // -- the phases every part of the body reads
    const sp = this.vel.length() * (0.075 / sc);
    this.beat = damp(this.beat, st === 'strike' ? 1 : clamp(sp / 0.2, 0, 0.85), 6, dt);
    this.swim += (3 + 70 * sp) * dt;
    const busy = st === 'rest' ? 0.22 : st === 'hover' || st === 'settle' ? 0.7 : 1;
    this.scullAmp = damp(this.scullAmp, Math.min(1.4, busy + Math.abs(this.turn) * 1.2 + sp * 3), 2.5, dt);
    this.scull += (st === 'rest' ? 1.2 : 2.4 + 12 * sp + 2 * Math.abs(this.turn)) * dt;
    this.breath += (st === 'settle' || st === 'strike' ? 3.6 : 2.2) * dt;
    this._pose();
  }

  updateFar(dt, world) {
    // Out of sight it keeps its rhythm and its station; hunting waits until someone can see it.
    if (this.state !== 'hover' && this.state !== 'rest') { this._dropPrey(); this._enter('hover'); }
    this.modeT -= dt;
    if (this.modeT <= 0) this._enter(this.state === 'hover' ? 'rest' : 'hover');
    this.wantPitch = 0; this.eyeWant = 0;
    this._move(dt, world);
  }

  render(world, camera) {
    const o = this.object, ub = this.ub, A = this.anatomy;
    o.position.copy(this.pos);
    o.quaternion.copy(this.quat);
    ub.uEye.value = this.eye; ub.uSwim.value = this.swim; ub.uBeat.value = this.beat;
    ub.uScull.value = this.scull; ub.uScullAmp.value = this.scullAmp; ub.uBreath.value = this.breath; ub.uGape.value = this.gape;
    // Fine structure and the small parts fade in on approach; nothing pops.
    const dist = camera.position.distanceTo(this.pos), rdt = world.realDt ?? 0.016;
    this.fine = damp(this.fine, this.watched ? 1 : 1 - smoothstep(1.2, 3.2, dist), 5, rdt);
    this.nearK = damp(this.nearK, this.watched ? 1 : 1 - smoothstep(5.5, 7.5, dist), 5, rdt);
    A.detail = this.fine;
    ub.uNear.value = this.nearK;
    if (world.realDt && world.clock.paused) A.update(world.realDt);
    // The organs are drawn only while something has opened the body to view.
    const open = A.peel > 0 || A.cut || A.isolated != null || A.shared.uPeel.value > 0.002 || A.shared.uCutOn.value > 0.002 || this.skinIso.value < 0.995;
    const small = this.nearK > 0.01;
    for (const k in this.parts) {
      const m = this.parts[k];
      const vis = m.userData.inner ? open && small : m.userData.small ? small : true;
      if (m.visible !== vis) m.visible = vis;
    }
    const own = this.own;
    if (own && own.mesh.visible) {
      // The stand-in lives in the world, not on the fish: undo the fish's own placement.
      const m = own.mesh, v = own.vel[0];
      if (v.lengthSq() > 1e-8) own.dir.lerp(v1.copy(v).normalize(), 0.2).normalize();
      q1.copy(this.quat).invert();
      m.position.subVectors(own.pos[0], this.pos).applyQuaternion(q1).multiplyScalar(1 / this.scale);
      v1.copy(own.dir).applyQuaternion(q1);
      m.quaternion.setFromUnitVectors(v2.set(0, 0, 1), v1);
      m.scale.setScalar(own.size / this.scale);
    }
  }

  // ---------------------------------------------------------------- inhabiting
  actions() {
    const out = this._acts;
    out.length = 0;
    if (this.state === 'strike') return out;
    if (this.state === 'track') {
      out.push(ACT.release);
      if (this.inReach) out.push(ACT.strike);
      return out;
    }
    out.push(this.lookAhead ? ACT.up : ACT.ahead);
    if (this.seenShoal) out.push(ACT.track);
    return out;
  }

  controlHint() { return 'Swim slowly with the movement keys. Look up for prey, track it, and strike once it is within reach.'; }

  act(id, world) {
    if (id === 'ahead') this.lookAhead = true;
    else if (id === 'up') this.lookAhead = false;
    else if (id === 'track' && this.state !== 'track' && this.state !== 'strike') {
      if (!this.seenShoal) this._scan(world);
      if (this.seenShoal) this._lock(this.seenShoal, this.seenI);
    } else if (id === 'release' && this.state === 'track') {
      this._dropPrey();
      this.lookAhead = this.eye > 0.8;
      this._enter('hover');
    } else if (id === 'strike' && this.state === 'track' && this.inReach) this._strike(world);
  }

  control(input, dt, world, camYaw) {
    const m = input.move(v1);
    this.cmdOn = m.lengthSq() > 0;
    this.cmdFast = input.held('fast');
    this.cmdAlong = false;
    if (!this.cmdOn) return;
    if (this.state === 'track' && m.z > 0 && m.x === 0 && m.y === 0) {
      // Forward, while watching prey, means along the body: toward what the eyes are on.
      this.cmd.copy(this.fwd); this.cmdAlong = true;
      return;
    }
    const cy = Math.cos(camYaw), sy = Math.sin(camYaw);
    this.cmd.set(-sy * m.z + cy * m.x, m.y, -cy * m.z - sy * m.x).normalize();
  }

  onInhabit() {
    this.controlled = true;
    this.cmdOn = false; this.waryT = 0; this.eyeHold = false;
    this.lookAhead = this.eye > 0.8;
    if (this.state !== 'track' && this.state !== 'strike') this._enter('hover');
  }

  onRelease() {
    // It carries on from here: still tracking if it was, otherwise hovering where it was left.
    this.controlled = false;
    this.cmdOn = false; this.lookAhead = false;
    this.wantYaw = this.yaw;
    if (this.state !== 'track' && this.state !== 'strike' && this.state !== 'settle') this._enter('hover');
  }

  // ---------------------------------------------------------------- anatomy view
  demos() {
    const d = this._demos;
    d[0].on = this.demoOn || this.state === 'strike';
    d[1].on = this.eyeHold;
    return d;
  }

  demo(id, world) {
    if (id === 'prey') this._sendPrey(world);
    else if (id === 'eyes' && this.state !== 'track' && this.state !== 'strike') {
      this.eyeHold = !this.eyeHold;
      if (this.controlled) this.lookAhead = this.eyeHold;
    }
  }

  save() {
    const rest = this.state === 'rest' ? 1 : 0;
    return [this.pos.x, this.pos.y, this.pos.z, this.vel.x, this.vel.y, this.vel.z, this.yaw % TAU, this.pitch, this.eye,
      rest, Math.max(this.modeT, 0), Math.max(this.cooldown, 0), this.swim % TAU, this.scull % TAU, this.breath % TAU];
  }

  load(a) {
    if (!Array.isArray(a) || a.length < 15 || !a.every(Number.isFinite)) return;
    this.pos.set(a[0], a[1], a[2]); this.vel.set(a[3], a[4], a[5]);
    this.yaw = a[6]; this.wantYaw = a[6];
    this.pitch = clamp(a[7], -0.6, 1.25); this.eye = clamp(a[8], 0, HALF_PI);
    // Prey is not saved; a fish caught mid-hunt comes back hovering, with its eyes where they were.
    this._dropPrey();
    this._enter(a[9] ? 'rest' : 'hover');
    this.modeT = clamp(a[10], 0, 60); this.cooldown = clamp(a[11], 0, 30);
    this.swim = a[12]; this.scull = a[13]; this.breath = a[14];
    this._pose();
  }
}
