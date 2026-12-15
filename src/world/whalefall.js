// The whale fall on the abyssal plain, the bone-eating worms living on it, and the sea
// cucumbers that creep over the sediment round it.
//
// The skeleton is a RECONSTRUCTION of a generic baleen whale about 14.6 m long, lying on its
// back with its tail toward the arrival point. It is not modelled on any one species: bone
// counts, proportions and the way the carcass has come apart (which ribs have fallen or
// snapped, how far the tail has scattered) are illustrative and come from a seeded generator.
// The bones have no light of their own; they show only where the visitor's lamp touches them.

import * as THREE from 'three';
import { Animal, lookQuat } from '../animals/base.js';
import { SPECIES } from '../animals/species.js';
import { oceanMaterial } from '../core/shading.js';
import { mulberry32, clamp, lerp, damp, smoothstep, vnoise2 } from '../core/rng.js';
import { floorY, WHALE_FALL, SITES } from './geography.js';

const V3 = THREE.Vector3;
const LENGTH = 14.6;
const HALF = LENGTH / 2;

// The body lies roughly along the line from the arrival point to the fall, turned a little
// aside so the ribs stand staggered across the lamp beam instead of hiding one behind another.
// AXIS points from the tail (nearest the arrival point) toward the skull.
const ARRIVE = SITES.find((s) => s.id === 'ossuary')?.pos ?? [WHALE_FALL.x - 28, 0, WHALE_FALL.z + 6];
const AXIS = (() => {
  const a = Math.atan2(WHALE_FALL.z - ARRIVE[2], WHALE_FALL.x - ARRIVE[0]) - 0.17;
  return new V3(Math.cos(a), 0, Math.sin(a));
})();
const LAT = new V3(-AXIS.z, 0, AXIS.x);
// Slow bottom current. It runs across the ripple crests the terrain draws, as the current
// that made them would.
const FLOW = new V3(0.92, 0, 0.39).normalize();

const v1 = new V3(), v2 = new V3(), v3 = new V3();
const q1 = new THREE.Quaternion();

// ------------------------------------------------------------------ the drawn seabed
// The terrain mesh has a vertex every 3 m (terrain.js: 96 m chunks of 32 cells) and is flat
// between them, so anything that must sit on the seabed as drawn follows the same triangles
// rather than the smooth floorY between its vertices.
const CELL = 3;
function groundY(x, z) {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  const fx = x / CELL - i, fz = z / CELL - j;
  const x0 = i * CELL, z0 = j * CELL;
  const hb = floorY(x0 + CELL, z0), hc = floorY(x0, z0 + CELL);
  if (fx + fz <= 1) { const ha = floorY(x0, z0); return ha + (hb - ha) * fx + (hc - ha) * fz; }
  const hd = floorY(x0 + CELL, z0 + CELL);
  return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
}
function groundNormal(x, z, out) {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  const fx = x / CELL - i, fz = z / CELL - j;
  const x0 = i * CELL, z0 = j * CELL;
  const hb = floorY(x0 + CELL, z0), hc = floorY(x0, z0 + CELL);
  let gx, gz;
  if (fx + fz <= 1) { const ha = floorY(x0, z0); gx = hb - ha; gz = hc - ha; } else { const hd = floorY(x0 + CELL, z0 + CELL); gx = hd - hc; gz = hd - hb; }
  return out.set(-gx / CELL, 1, -gz / CELL).normalize();
}
// Build-time version that remembers the grid heights it has already asked for.
function makeGround() {
  const cache = new Map();
  const H = (i, j) => {
    const k = i * 1048576 + j;
    let h = cache.get(k);
    if (h === undefined) { h = floorY(i * CELL, j * CELL); cache.set(k, h); }
    return h;
  };
  return (x, z) => {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    const fx = x / CELL - i, fz = z / CELL - j;
    if (fx + fz <= 1) { const ha = H(i, j); return ha + (H(i + 1, j) - ha) * fx + (H(i, j + 1) - ha) * fz; }
    const hd = H(i + 1, j + 1);
    return hd + (H(i, j + 1) - hd) * (1 - fx) + (H(i + 1, j) - hd) * (1 - fz);
  };
}

// ------------------------------------------------------------------ geometry: skinned paths
// Every bone (and the sea cucumber) is a tube skinned round a path with an elliptical section.
const lumpOf = (rec, u, ca, sa) => 1 + rec.lump * 2 * (vnoise2(ca * 1.3 + u * rec.lumpF + rec.seed, sa * 1.3 + rec.seed * 0.37, 3) - 0.5);

class Skin {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.info = []; this.idx = []; this.feet = []; }
  get count() { return this.pos.length / 3; }

  /**
   * path: [[x, y, z, a, b], ...] where a and b are the half-axes of the section; `side` is the
   * direction of the a axis at the first point. Per-vertex info is (id, kind, fraction along).
   * Returns the frames so points on the surface can be found again later.
   */
  sweep(path, side, o = {}) {
    const { segs = 8, id = 0, kind = 0, lump = 0.05, lumpF = 3, cap = -1, capEnd = cap, shape = null, foot = true, jag = 0 } = o;
    const n = path.length, W = segs + 1, base = this.count;
    const rec = { c: [], T: [], S: [], B: [], a: [], b: [], u: [], lump, lumpF, seed: id };
    const S = side.clone();
    let u = 0;
    for (let i = 0; i < n; i++) {
      const p0 = path[Math.max(i - 1, 0)], p1 = path[Math.min(i + 1, n - 1)], pc = path[i];
      const T = new V3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize();
      S.addScaledVector(T, -S.dot(T)).normalize();
      if (i > 0) u += Math.hypot(pc[0] - path[i - 1][0], pc[1] - path[i - 1][1], pc[2] - path[i - 1][2]);
      rec.c.push(new V3(pc[0], pc[1], pc[2])); rec.T.push(T); rec.S.push(S.clone()); rec.B.push(new V3().crossVectors(T, S));
      rec.a.push(pc[3]); rec.b.push(pc[4]); rec.u.push(u);
    }
    const P = new Float32Array(n * W * 3);
    for (let i = 0; i < n; i++) {
      const c = rec.c[i], Sv = rec.S[i], Bv = rec.B[i], Tv = rec.T[i], t = i / (n - 1);
      for (let k = 0; k < W; k++) {
        const th = ((k % segs) / segs) * Math.PI * 2;
        const ca = Math.cos(th), sa = Math.sin(th);
        const m = lumpOf(rec, rec.u[i], ca, sa);
        let ra = rec.a[i] * m, rb = rec.b[i] * m;
        if (shape) { const s = shape(th, t); ra *= s[0]; rb *= s[1]; }
        // A snapped end is ragged.
        const along = jag && i === n - 1 ? (vnoise2(k % segs * 7.3 + id, id * 1.7, 9) - 0.5) * jag : 0;
        const o3 = (i * W + k) * 3;
        P[o3] = c.x + Sv.x * ra * ca + Bv.x * rb * sa + Tv.x * along;
        P[o3 + 1] = c.y + Sv.y * ra * ca + Bv.y * rb * sa + Tv.y * along;
        P[o3 + 2] = c.z + Sv.z * ra * ca + Bv.z * rb * sa + Tv.z * along;
      }
    }
    // Normals from the grid of points itself, so lumps and tapers shade correctly.
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(i - 1, 0) * W, i1 = Math.min(i + 1, n - 1) * W;
      for (let k = 0; k < W; k++) {
        const kk = k % segs, k0 = (kk + segs - 1) % segs, k1 = (kk + 1) % segs;
        const a = (i0 + kk) * 3, b = (i1 + kk) * 3, c = (i * W + k0) * 3, d = (i * W + k1) * 3;
        v1.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);
        v2.set(P[d] - P[c], P[d + 1] - P[c + 1], P[d + 2] - P[c + 2]);
        v3.crossVectors(v2, v1);
        if (v3.lengthSq() < 1e-16) v3.copy(rec.T[i]).multiplyScalar(i === 0 ? -1 : 1); else v3.normalize();
        const o3 = (i * W + k) * 3;
        this.pos.push(P[o3], P[o3 + 1], P[o3 + 2]);
        this.nrm.push(v3.x, v3.y, v3.z);
        this.uv.push(rec.u[i], k / segs);
        this.info.push(id, kind, i / (n - 1));
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < segs; k++) {
      const a = base + i * W + k, b = a + 1, c = a + W, d = c + 1;
      this.idx.push(a, b, c, b, d, c);
    }
    const capAt = (i, sgn, capKind) => {
      const c0 = this.count, T = rec.T[i];
      let mx = 0, my = 0, mz = 0;
      for (let k = 0; k < segs; k++) {
        const o3 = (i * W + k) * 3;
        this.pos.push(P[o3], P[o3 + 1], P[o3 + 2]);
        this.nrm.push(T.x * sgn, T.y * sgn, T.z * sgn);
        this.uv.push(rec.u[i], k / segs);
        this.info.push(id, capKind, i / (n - 1));
        mx += P[o3]; my += P[o3 + 1]; mz += P[o3 + 2];
      }
      this.pos.push(mx / segs, my / segs, mz / segs);
      this.nrm.push(T.x * sgn, T.y * sgn, T.z * sgn);
      this.uv.push(rec.u[i] + 0.03, 0.5);
      this.info.push(id, capKind, i / (n - 1));
      for (let k = 0; k < segs; k++) {
        const a = c0 + k, b = c0 + ((k + 1) % segs);
        if (sgn > 0) this.idx.push(c0 + segs, a, b); else this.idx.push(c0 + segs, b, a);
      }
    };
    if (cap >= 0) capAt(0, -1, cap);
    if (capEnd >= 0) capAt(n - 1, 1, capEnd);
    // Where the bone touches the seabed: the sediment skirt is built from these.
    if (foot) for (let i = 0; i < n; i++) {
      const c = rec.c[i];
      if (c.y - Math.max(rec.a[i], rec.b[i]) > 0.08) continue;
      const Sv = rec.S[i], Bv = rec.B[i];
      this.feet.push(c.x, c.z, Math.hypot(rec.a[i] * Math.hypot(Sv.x, Sv.z), rec.b[i] * Math.hypot(Bv.x, Bv.z)));
    }
    return rec;
  }

  geometry(infoName = 'aInfo') {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute(infoName, new THREE.Float32BufferAttribute(this.info, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** A point on a skinned bone: f is the fraction along its path, th the angle round it. */
function surfaceAt(rec, f, th, outP, outN) {
  const n = rec.c.length, x = clamp(f, 0, 1) * (n - 1);
  const i = Math.min(Math.floor(x), n - 2), w = x - i, j = i + 1;
  const ca = Math.cos(th), sa = Math.sin(th);
  const u = lerp(rec.u[i], rec.u[j], w), m = lumpOf(rec, u, ca, sa);
  const a = lerp(rec.a[i], rec.a[j], w), b = lerp(rec.b[i], rec.b[j], w);
  v1.copy(rec.S[i]).lerp(rec.S[j], w).normalize();
  v2.copy(rec.B[i]).lerp(rec.B[j], w).normalize();
  outP.copy(rec.c[i]).lerp(rec.c[j], w).addScaledVector(v1, a * m * ca).addScaledVector(v2, b * m * sa);
  outN.set(0, 0, 0).addScaledVector(v1, ca / Math.max(a, 1e-4)).addScaledVector(v2, sa / Math.max(b, 1e-4)).normalize();
}
/** The angle round a bone whose surface faces most nearly along `dir`. */
function angleToward(rec, f, dir) {
  const P = new V3(), N = new V3();
  let best = 0, bd = -2;
  for (let k = 0; k < 24; k++) {
    const th = (k / 24) * Math.PI * 2;
    surfaceAt(rec, f, th, P, N);
    const d = N.dot(dir);
    if (d > bd) { bd = d; best = th; }
  }
  return best;
}

// ------------------------------------------------------------------ the skeleton
// Built in the body frame: +x toward the skull, +y out of the seabed, z across the body,
// origin on the seabed under the middle of the animal. The whale lies on its back, so the
// neural spines point down into the sediment and the ribs rise from the spine like a cradle.
const RIB_LEN = [1.0, 1.42, 1.76, 1.95, 2.05, 2.1, 2.1, 2.05, 1.95, 1.85, 1.7, 1.56, 1.38, 1.15];

function ribCurve(L, phi0, turn, pw, n) {
  const pts = [[0, 0]];
  let o = 0, u = 0;
  for (let i = 1; i <= n; i++) {
    // Whale ribs bend most near the spine and run straighter toward the tip.
    const t = (i - 0.5) / n, ph = phi0 + turn * (1 - Math.pow(1 - t, pw));
    o += (Math.cos(ph) * L) / n; u += (Math.sin(ph) * L) / n;
    pts.push([o, u]);
  }
  return pts;
}

function buildSkeleton() {
  const rand = mulberry32(3400);
  const R = (a, b) => a + (b - a) * rand();
  const sk = new Skin();
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new V3(), one = new V3(1, 1, 1);
  const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
  const xf = (path, m) => { for (const p of path) { v.set(p[0], p[1], p[2]).applyMatrix4(m); p[0] = v.x; p[1] = v.y; p[2] = v.z; } return path; };
  const dirOf = (d, m) => d.clone().transformDirection(m);
  const bone = (path, side, o = {}) => sk.sweep(path, side, { id: R(1, 99), ...o });
  const blob = (m, x, y, z, rx, ry, rz, segs = 8) => {
    const path = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5, s = Math.max(Math.sin(Math.PI * t), 0.12); path.push([x - rx + 2 * rx * t, y, z, rz * s, ry * s]); }
    return bone(xf(path, m), dirOf(Z, m), { segs, lump: 0.12, lumpF: 9, cap: 0 });
  };
  const sites = {}, ribs = [];

  // ---- vertebral column, from the skull back to the tail
  const spec = [];
  for (let i = 0; i < 7; i++) spec.push({ k: 'C', i, len: 0.05, r: 0.15, tp: 0.1, ns: 0.1, gap: 0.014 });
  for (let i = 0; i < 14; i++) { const f = i / 13; spec.push({ k: 'T', i, len: lerp(0.165, 0.205, f), r: lerp(0.15, 0.168, f), tp: lerp(0.17, 0.26, f), ns: lerp(0.26, 0.38, f), gap: 0.05 }); }
  for (let i = 0; i < 12; i++) { const f = i / 11; spec.push({ k: 'L', i, len: lerp(0.21, 0.25, f), r: lerp(0.17, 0.18, f), tp: lerp(0.4, 0.3, f), ns: lerp(0.4, 0.36, f), gap: 0.055 }); }
  for (let i = 0; i < 21; i++) { const f = i / 20; spec.push({ k: 'A', i, len: lerp(0.25, 0.06, f ** 0.9), r: lerp(0.18, 0.035, f ** 0.8), tp: lerp(0.26, 0, Math.min(1, f * 1.8)), ns: lerp(0.32, 0, Math.min(1, f * 1.5)), gap: lerp(0.05, 0.03, f) }); }
  const X_OCC = 3.62, X_TAIL = -6.95;
  let sumLen = 0, sumGap = 0;
  for (const s of spec) { sumLen += s.len; sumGap += s.gap; }
  const gs = (X_OCC - X_TAIL - sumLen) / sumGap; // the discs have rotted: bones lie a little apart
  const colZ = (x) => 0.13 * Math.sin(x * 0.5 + 0.8) + 0.04 * Math.sin(x * 1.9);
  const thor = [];

  const vertebra = (m, s) => {
    const h = s.len / 2, r = s.r;
    const cen = bone(xf([[-h, 0, 0, r * 0.9, r * 0.84], [-h * 0.7, 0, 0, r * 1.04, r * 0.97], [0, 0, 0, r * 0.95, r * 0.9], [h * 0.7, 0, 0, r * 1.04, r * 0.97], [h, 0, 0, r * 0.9, r * 0.84]], m), dirOf(Z, m), { segs: 12, cap: 1, lump: 0.05, lumpF: 7 });
    if (s.tp > 0.04) for (const sg of [-1, 1]) {
      const y = -r * 0.25; // toward the belly, which faces up
      bone(xf([[0, y * 0.4, sg * r * 0.6, s.len * 0.34, 0.036], [-0.01, y, sg * (r + s.tp * 0.45), s.len * 0.42, 0.024], [-0.02, y, sg * (r + s.tp * 0.9), s.len * 0.38, 0.018], [-0.02, y, sg * (r + s.tp), s.len * 0.2, 0.012]], m), dirOf(X, m), { segs: 6, cap: 0, lump: 0.1, lumpF: 6 });
    }
    if (s.ns > 0.04) bone(xf([[0, r * 0.7, 0, s.len * 0.34, 0.05], [-s.len * 0.1, r + s.ns * 0.45, 0, s.len * 0.32, 0.03], [-s.len * 0.25, r + s.ns * 0.9, 0, s.len * 0.26, 0.016], [-s.len * 0.3, r + s.ns, 0, s.len * 0.14, 0.01]], m), dirOf(X, m), { segs: 6, cap: 0, lump: 0.08 });
    return cen;
  };

  let x = X_OCC;
  for (const s of spec) {
    x -= s.gap * gs * 0.5 + s.len * 0.5;
    // The last of the tail has been pulled about and lies scattered.
    const loose = s.k === 'A' ? smoothstep(10, 17, s.i) : 0;
    const px = x + loose * R(-0.3, 0.3), pz = colZ(x) + R(-0.03, 0.03) + loose * R(-1, 1) * (0.5 + 0.9 * rand());
    let py = s.r * R(0.25, 0.45);
    let yaw = Math.atan(0.065 * Math.cos(x * 0.5 + 0.8) + 0.076 * Math.cos(x * 1.9)) * -1 + R(-0.07, 0.07);
    let roll = Math.PI + R(-0.12, 0.12), pitch = R(-0.05, 0.05);
    if (loose > 0.3) {
      yaw = R(-Math.PI, Math.PI);
      const way = rand();
      if (way < 0.4) { pitch = Math.PI / 2 + R(-0.2, 0.2); py = s.len * R(0.2, 0.5); } // lying on an end face
      else { roll = R(-Math.PI, Math.PI); py = s.r * R(0.3, 0.8); }
    }
    M.compose(v.set(px, py, pz), q.setFromEuler(e.set(roll, yaw, pitch, 'YZX')), one);
    const cen = vertebra(M, s);
    if (s.k === 'T') thor[s.i] = { x: px, y: py, z: pz, r: s.r };
    if (s.k === 'L' && s.i === 5) sites.lumbar = cen;
    if (s.k === 'A' && s.i === 9) sites.caudal = cen;
    x -= s.len * 0.5 + s.gap * gs * 0.5;
  }

  // ---- ribs: fourteen pairs, no two alike
  const slots = [];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) slots.push({ i, s, state: 'stand' });
  const order = slots.map((_, k) => k);
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  const want = { fallen: 6, broken: 4, lean: 4 };
  for (const k of order) {
    const sl = slots[k], twin = slots[k ^ 1];
    const st = want.fallen ? 'fallen' : want.broken ? 'broken' : want.lean ? 'lean' : null;
    if (!st) break;
    // Keep at least one arc standing at every station, and the stout first pair whole.
    if (st !== 'lean' && (sl.i === 0 || twin.state === 'fallen' || twin.state === 'broken')) continue;
    sl.state = st; want[st]--;
  }
  const layFlat = (pts, radii, cx, cy, cz, yaw, flip, tiltA, tiltB, o) => {
    let mo = 0, mu = 0;
    for (const p of pts) { mo += p[0]; mu += p[1]; }
    mo /= pts.length; mu /= pts.length;
    M.compose(v.set(cx, cy, cz), q.setFromEuler(e.set(tiltA, yaw, tiltB, 'YXZ')), one);
    const path = pts.map((p, k) => [p[0] - mo, 0, flip * (p[1] - mu), radii[k][0], radii[k][1]]);
    return bone(xf(path, M), dirOf(Y, M), o);
  };
  for (const sl of slots) {
    const { i, s, state } = sl, T = thor[i];
    const L = RIB_LEN[i] * R(0.93, 1.06);
    const phi0 = R(0.05, 0.3), turn = R(1.45, 1.95), pw = R(1.15, 1.6);
    const N = 22;
    const pts = ribCurve(L, phi0, turn, pw, N);
    const wa = 0.046 * (0.85 + 0.25 * (L / 2.1)) * (i === 0 ? 1.5 : 1) * R(0.92, 1.1), wb = 0.031 * (0.85 + 0.25 * (L / 2.1)) * R(0.92, 1.1);
    const radii = pts.map((_, k) => {
      const t = k / N, knob = 1 + 0.3 * Math.exp(-((t / 0.05) ** 2)), tip = k === N ? 0.55 : 1;
      return [wa * lerp(1, 0.62, t) * knob * tip, wb * lerp(1, 0.6, t) * knob * tip];
    });
    const ribOpts = { segs: 8, lump: 0.07, lumpF: 5, cap: 0 };
    const rib = { index: i, side: s, state, tip: new V3(), base: new V3(T.x, T.y, T.z + s * T.r) };
    if (state === 'fallen') {
      const cz = T.z + s * (T.r + R(0.5, 1.05)), cx = T.x + R(-0.35, 0.35);
      const rec = layFlat(pts, radii, cx, R(0.0, 0.035), cz, -s * Math.PI / 2 + R(-0.6, 0.6), rand() < 0.5 ? 1 : -1, R(-0.05, 0.05), R(-0.06, 0.06), ribOpts);
      rib.tip.copy(rec.c[N]); rib.base.copy(rec.c[0]);
      if (!sites.fallen) sites.fallen = rec;
    } else {
      const sig = lerp(0.12, 0.72, i / 13) + R(-0.1, 0.1); // sweep back toward the tail
      const psi = state === 'lean' ? R(0.5, 0.85) : R(-0.05, 0.3); // how far it has sagged outward
      const O = new V3(0, 0, s), U = new V3(-Math.sin(sig), Math.cos(sig), 0);
      q.setFromAxisAngle(X, s * psi); O.applyQuaternion(q); U.applyQuaternion(q);
      q.setFromAxisAngle(Y, R(-0.09, 0.09)); O.applyQuaternion(q); U.applyQuaternion(q);
      const hx = T.x, hy = T.y + R(-0.04, 0.05), hz = T.z + s * T.r * 0.95;
      const cut = state === 'broken' ? Math.round(N * R(0.3, 0.55)) : N;
      const path = [];
      for (let k = 0; k <= cut; k++) path.push([hx + O.x * pts[k][0] + U.x * pts[k][1], hy + O.y * pts[k][0] + U.y * pts[k][1], hz + O.z * pts[k][0] + U.z * pts[k][1], radii[k][0], radii[k][1]]);
      const rec = bone(path, new V3().crossVectors(O, U), state === 'broken' ? { ...ribOpts, capEnd: 1, jag: 0.035 } : ribOpts);
      rib.tip.copy(rec.c[cut]); rib.base.copy(rec.c[0]); rib.rec = rec;
      if (state === 'broken') {
        // The snapped length lies where it dropped.
        const far = pts.slice(cut + 1), fr = radii.slice(cut + 1);
        if (far.length > 3) layFlat(far, fr, hx + R(-0.5, 0.2), R(0.0, 0.03), hz + s * R(0.75, 1.5), R(-Math.PI, Math.PI), 1, R(-0.05, 0.05), R(-0.08, 0.08), { ...ribOpts, cap: 1, jag: 0.03 });
      }
    }
    ribs.push(rib);
  }

  // ---- skull, upside down like the rest: the long palate faces up, braincase at the back
  M.compose(v.set(X_OCC + 0.04, 0, colZ(X_OCC) + 0.02), q.setFromEuler(e.set(0.05, -0.09, 0, 'YZX')), one);
  const SK = M.clone();
  bone(xf([[0, 0.2, 0, 0.16, 0.1], [0.1, 0.2, 0, 0.36, 0.24], [0.3, 0.21, 0, 0.5, 0.32], [0.55, 0.21, 0, 0.54, 0.33], [0.8, 0.19, 0, 0.5, 0.28], [1.0, 0.17, 0, 0.42, 0.2], [1.1, 0.16, 0, 0.3, 0.12]], SK), dirOf(Z, SK), { segs: 14, lump: 0.1, lumpF: 4, cap: 0 });
  for (const s of [-1, 1]) {
    blob(SK, -0.03, 0.2, s * 0.11, 0.1, 0.085, 0.085); // occipital condyles
    // The broad cheek arches that make the back of a baleen skull so wide.
    bone(xf([[0.55, 0.2, s * 0.42, 0.24, 0.11], [0.75, 0.17, s * 0.75, 0.2, 0.09], [0.98, 0.13, s * 0.98, 0.14, 0.07], [1.12, 0.11, s * 1.02, 0.06, 0.045]], SK), dirOf(X, SK), { segs: 8, lump: 0.12, cap: 0 });
    bone(xf([[1.25, 0.14, s * 0.3, 0.26, 0.05], [1.32, 0.11, s * 0.62, 0.24, 0.04], [1.38, 0.09, s * 0.9, 0.17, 0.035], [1.4, 0.08, s * 0.98, 0.08, 0.025]], SK), dirOf(X, SK), { segs: 8, lump: 0.1, cap: 0 });
  }
  const rost = [];
  for (const f of [0, 0.1, 0.25, 0.45, 0.65, 0.82, 0.94, 1]) rost.push([1.05 + 2.57 * f, lerp(0.17, 0.07, f) + 0.02 * Math.sin(Math.PI * f), 0, (f === 1 ? 0.04 : 0.07) + 0.52 * Math.pow(1 - f, 0.85), lerp(0.12, 0.04, f)]);
  bone(xf(rost, SK), dirOf(Z, SK), { segs: 12, lump: 0.06, lumpF: 2, cap: 0 });
  sites.skull = bone(xf([[0.9, 0.36, 0, 0.06, 0.07], [1.6, 0.27, 0, 0.05, 0.06], [2.4, 0.19, 0, 0.035, 0.045], [3.1, 0.12, 0, 0.02, 0.03]], SK), dirOf(Z, SK), { segs: 8, lump: 0.1, cap: 0 });
  // Lower jaws: two long bowed bones that have dropped away to either side.
  const jaw = (m, s) => {
    const path = [];
    for (let k = 0; k <= 16; k++) {
      const f = k / 16, end = k === 0 ? 0.7 : 1;
      path.push([f * 3.45, 0.05 * Math.sin(Math.PI * f), s * 0.36 * Math.pow(Math.sin(Math.PI * Math.pow(f, 0.85)), 0.9),
        0.07 * (1 - 0.45 * f) * (1 + 0.5 * Math.exp(-((f / 0.06) ** 2))) * end,
        0.105 * (1 - 0.5 * f) * (1 + 0.35 * Math.exp(-(((f - 0.14) / 0.05) ** 2))) * end]);
    }
    return bone(xf(path, m), dirOf(Z, m), { segs: 10, lump: 0.06, lumpF: 2.5, cap: 0 });
  };
  M.compose(v.set(0.72, 0.06, 1.27), q.setFromEuler(e.set(0.1, 0.2, -0.012, 'YZX')), one).premultiply(SK);
  sites.jaw = jaw(M, 1);
  M.compose(v.set(0.3, 0.07, -1.5), q.setFromEuler(e.set(-0.2, 0.12, -0.03, 'YZX')), one).premultiply(SK);
  jaw(M, -1);

  // ---- one flipper, lying flat beside the chest and coming apart
  // Raised by the height of the sediment mounded against bone, or these flat bones would lie under it.
  M.compose(v.set(2.45, 0.09, 1.95), q.setFromEuler(e.set(0, -2.0, 0, 'YZX')), one);
  const FL = M.clone();
  bone(xf([[-0.05, 0.03, 0, 0.09, 0.04], [-0.25, 0.022, 0, 0.25, 0.02], [-0.5, 0.012, 0, 0.4, 0.014], [-0.62, 0.006, 0, 0.42, 0.012], [-0.66, 0, 0, 0.3, 0.008]], FL), dirOf(Z, FL), { segs: 10, lump: 0.08, cap: 0 });
  bone(xf([[0.02, 0.045, 0, 0.1, 0.085], [0.12, 0.045, 0, 0.075, 0.062], [0.28, 0.04, 0, 0.07, 0.058], [0.4, 0.04, 0, 0.095, 0.065]], FL), dirOf(Z, FL), { segs: 9, lump: 0.08, cap: 0 });
  bone(xf([[0.45, 0.03, -0.06, 0.055, 0.03], [0.7, 0.025, -0.09, 0.06, 0.027], [1.02, 0.02, -0.12, 0.072, 0.026]], FL), dirOf(Z, FL), { segs: 8, lump: 0.08, cap: 0 });
  bone(xf([[0.45, 0.03, 0.07, 0.05, 0.03], [0.7, 0.025, 0.12, 0.046, 0.026], [0.98, 0.02, 0.17, 0.06, 0.024]], FL), dirOf(Z, FL), { segs: 8, lump: 0.08, cap: 0 });
  for (let k = 0; k < 5; k++) blob(FL, 1.1 + R(-0.02, 0.05), 0.014, lerp(-0.15, 0.2, k / 4) + R(-0.02, 0.02), R(0.032, 0.045), 0.02, R(0.03, 0.042), 6);
  [4, 7, 6, 3].forEach((count, d) => {
    const ang = lerp(-0.22, 0.3, d / 3);
    let px = 1.2, pz = lerp(-0.14, 0.2, d / 3), len = 0.11;
    for (let k = 0; k < count; k++) {
      const a = ang + R(-0.12, 0.12), r = lerp(0.022, 0.012, k / 6);
      const cx = px + Math.cos(a) * len * 0.5 + R(-0.015, 0.015), cz = pz + Math.sin(a) * len * 0.5 + R(-0.015, 0.015), hx = Math.cos(a) * len * 0.42, hz = Math.sin(a) * len * 0.42;
      bone(xf([[cx - hx, 0.01, cz - hz, r * 1.25, r], [cx, 0.01, cz, r * 0.85, r * 0.8], [cx + hx, 0.01, cz + hz, r * 1.2, r]], FL), dirOf(Z, FL), { segs: 6, lump: 0.06, cap: 0 });
      px += Math.cos(ang) * (len + 0.012); pz += Math.sin(ang) * (len + 0.012); len *= 0.87;
    }
  });

  return { skin: sk, ribs, sites };
}

// ------------------------------------------------------------------ materials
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

// At arm's length the lamp is strong enough to bleach anything pale to plain white. These surfaces
// give some of it back, so pores and colour survive a close look; beyond a few metres nothing changes.
const KEEP = /* glsl */ `
float lampKeep(vec3 wp){
  vec3 L;
  float hot = dot(lampAt(wp, L), vec3(0.3333));
  return 1.0 / (1.0 + 0.7 * max(hot - 0.8, 0.0));
}
`;

const BONE_FRAG_PARS = /* glsl */ `
varying vec3 vInfo; // per-bone seed, 1 on spongy end faces, height above the sediment (m)
${BUMP}
${KEEP}
// Distance to the nearest point of a jittered lattice: pores.
float pitDist(vec3 p){
  vec3 i = floor(p - 0.5), f = p - i;
  float d = 1.0;
  for (int x = 0; x <= 1; x++) for (int y = 0; y <= 1; y++) for (int z = 0; z <= 1; z++){
    vec3 g = vec3(float(x), float(y), float(z));
    d = min(d, length(f - g - 0.2 - 0.6 * hash33(i + g)));
  }
  return d;
}
`;
const BONE_FRAG = /* glsl */ `
float dist = length(vRel);
float seed = vInfo.x, spongy = vInfo.y, hgt = vInfo.z;
vec3 p = vObj;
float big = fbm3(p * 2.3 + seed);
float mid = vnoise3(p * 12.0 + seed * 1.7);
// Fine structure fades out before it would shimmer.
float fine = 1.0 - smoothstep(2.5, 7.0, dist);
float coarse = 1.0 - smoothstep(7.0, 16.0, dist);
float pore = 0.0, hole = 0.0;
if (coarse > 0.0) {
  float d2 = pitDist(p * mix(34.0, 60.0, spongy) + seed * 2.3);
  // Larger openings come in clusters, not everywhere.
  hole = (1.0 - smoothstep(mix(0.1, 0.26, spongy), mix(0.2, 0.4, spongy), d2)) * coarse * max(spongy, smoothstep(0.5, 0.64, vnoise3(p * 7.0 + seed * 4.1)));
  if (fine > 0.0) {
    float d1 = pitDist(p * mix(170.0, 110.0, spongy) + seed);
    pore = (1.0 - smoothstep(0.14, 0.3, d1)) * fine;
  }
}
// Weathering runs along the length of a bone.
float grain = vnoise(vec2(vUv.x * 7.0 + seed, vUv.y * 40.0));
float crack = (1.0 - smoothstep(0.0, 0.03, abs(vnoise(vec2(vUv.x * 2.2 + seed * 3.0, vUv.y * 11.0)) - 0.5))) * coarse * (1.0 - spongy);
float h = (mid - 0.5) * 0.004 + (grain - 0.5) * 0.0012 * fine - pore * 0.0011 - hole * 0.0035 - crack * 0.002;
vec3 bone = mix(vec3(0.50, 0.46, 0.36), vec3(0.80, 0.77, 0.68), smoothstep(0.3, 0.72, big));
bone *= 0.88 + 0.24 * mid;
bone = mix(bone, vec3(0.52, 0.44, 0.31), spongy * 0.55);
// Pits stay dark however hard the lamp hits, so the surface still reads when it is overexposed.
bone *= (1.0 - 0.85 * pore) * (1.0 - 0.93 * hole) * (1.0 - 0.6 * crack);
// Stained dark where it meets the sediment.
float st = 1.0 - smoothstep(-0.01, 0.06 + 0.2 * big, hgt + (mid - 0.5) * 0.05);
bone = mix(bone, mix(vec3(0.09, 0.08, 0.07), vec3(0.22, 0.18, 0.13), mid), st * 0.88);
// A thin drape of sediment settles on faces that look upward.
float patchy = smoothstep(0.35, 0.65, vnoise3(p * 31.0 + seed));
float drape = smoothstep(0.5, 0.95, N.y + (big - 0.5) * 0.6) * (0.3 + 0.45 * patchy);
drape = max(drape, (1.0 - smoothstep(0.0, 0.2, hgt)) * smoothstep(0.0, 0.5, N.y) * 0.6);
vec3 sed = mix(vec3(0.40, 0.37, 0.31), vec3(0.52, 0.49, 0.42), mid);
albedo = mix(bone, sed * (0.85 + 0.2 * grain), drape);
N = bumpN(N, vRel, h * (1.0 - 0.75 * drape), 1.0);
float keep = lampKeep(wp);
albedo *= keep;
spec = 0.09 * (1.0 - drape) * (1.0 - st) * keep;
gloss = 16.0;
`;

const SKIRT_FRAG = /* glsl */ `
vec2 q = vObj.xz;
float dist = length(vRel);
float n1 = fbm(q * 0.9 + 11.0);
float n2 = fbm(q * 5.0 + 3.0);
float n3 = vnoise(q * 31.0);
float fine = 1.0 - smoothstep(4.0, 12.0, dist);
alpha = smoothstep(0.06, 0.7, vSk.x * (0.7 + 0.6 * n1));
// Churned and lumpy: the current ripples do not survive round the bones.
float h = n2 * 0.03 + n3 * 0.005 * fine;
N = bumpN(N, vRel, h, 1.0);
vec3 ooze = mix(vec3(0.42, 0.39, 0.33), vec3(0.56, 0.53, 0.46), n1);
float dark = clamp(vSk.y * (0.75 + 0.5 * n2), 0.0, 1.0);
albedo = ooze * (0.82 + 0.3 * n3) * (1.0 - 0.5 * dark);
albedo = mix(albedo, vec3(0.13, 0.12, 0.11), smoothstep(0.55, 1.0, dark) * 0.5);
spec = 0.02; gloss = 14.0;
`;

const WORM_VERT_PARS = /* glsl */ `
attribute vec3 aBase;   // root on the bone, relative to the patch centre
attribute vec3 aDir;    // which way the bone faces there
attribute vec4 aRnd;    // phase, size, order of re-emergence, how wide the palps spread
uniform vec3 uCamObj;
uniform float uRetract;
uniform vec3 uFlow;
varying vec3 vW;        // part (0 tube, 1..4 palps), fraction along it, how much thinner than drawn
float wormHide(){ return smoothstep(aRnd.z * 0.6, aRnd.z * 0.6 + 0.4, uRetract); }
vec3 wormPoint(float part, float t){
  float hide = wormHide();
  float size = 0.75 + 0.6 * aRnd.y;
  float Lt = 0.009 * size * (1.0 - 0.75 * hide);
  float Lp = 0.018 * size * (1.0 - hide);
  vec3 d = aDir;
  vec3 e1 = normalize(cross(d, abs(d.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 e2 = cross(d, e1);
  float isPalp = step(0.5, part);
  float ang = (part - 1.0) * 1.5708 + aRnd.x * 6.2832;
  vec3 rad = e1 * cos(ang) + e2 * sin(ang);
  float hgt = mix(Lt * t, Lt + Lp * t, isPalp);
  vec3 P = aBase + d * hgt;
  float splay = (0.25 + 0.5 * aRnd.w) * (1.0 - hide);
  P += rad * isPalp * (0.0012 * size + Lp * (0.12 * t + splay * t * t));
  // The bottom current leans every plume the same way; slow gusts travel across the patch.
  float h01 = hgt / 0.03;
  float along = dot(aBase, uFlow);
  float wave = sin(uTime * (0.55 + 0.25 * aRnd.w) + aRnd.x * 6.2832 - along * 14.0);
  float gust = 0.5 + 0.5 * sin(uTime * 0.21 - along * 5.0 + 1.3);
  vec3 across = uFlow - d * dot(uFlow, d);
  vec3 swirl = cross(d, uFlow) * sin(uTime * 0.8 + aRnd.x * 17.0 + part * 1.9);
  P += (across * (0.006 + 0.005 * gust + 0.003 * wave) + swirl * 0.002) * (h01 * h01 * (1.0 - hide));
  return P;
}
`;
const WORM_VERT = /* glsl */ `
float part_ = position.z, t_ = position.y;
vec3 W0 = wormPoint(part_, t_);
vec3 W1 = wormPoint(part_, t_ + 0.08);
vec3 toCam = uCamObj - W0;
vec3 sideV = normalize(cross(W1 - W0 + aDir * 1e-5, toCam));
float size_ = 0.75 + 0.6 * aRnd.y;
float isPalp_ = step(0.5, part_);
float wTrue = mix(0.0017, 0.0030 * (0.45 + 0.55 * sin(3.1416 * min(t_ * 1.15, 1.0))), isPalp_) * size_ * (1.0 - 0.6 * wormHide() * isPalp_);
// Never thinner than most of a pixel: from a distance the patch dims to a red haze instead of flickering.
float wUse = max(wTrue, uPxAngle * length(toCam) * 0.7);
vW = vec3(part_, t_, clamp(wTrue / wUse, 0.0, 1.0));
transformed = W0 + sideV * position.x * wUse;
objectNormal = normalize(normalize(toCam) + sideV * position.x * 0.9);
`;
const WORM_FRAG = /* glsl */ `
float t = vW.y;
float across = abs(vUv.x * 2.0 - 1.0);
float pin = t * 13.0 - across * 1.2;
float resolved = 1.0 - smoothstep(0.3, 1.1, fwidth(pin));
if (vW.x < 0.5) {
  // The tube the worm draws back into.
  albedo = mix(vec3(0.74, 0.56, 0.5), vec3(0.92, 0.78, 0.72), t);
  transCol = vec3(1.0, 0.7, 0.62);
  alpha = 1.0 - smoothstep(0.75, 1.0, across);
  trans = 0.6;
} else {
  // A palp: a red shaft fringed with fine pinnules.
  float shaft = 1.0 - smoothstep(0.22, 0.42, across);
  float comb = mix(0.55, smoothstep(0.25, 0.6, 0.5 + 0.5 * sin(pin * 6.2832)), resolved);
  float fringe = (1.0 - smoothstep(0.75, 1.0, across)) * comb;
  albedo = mix(vec3(0.50, 0.03, 0.02), vec3(0.80, 0.06, 0.035), shaft);
  transCol = vec3(0.85, 0.08, 0.05);
  alpha = max(shaft, fringe) * (1.0 - smoothstep(0.93, 1.0, t));
  trans = 0.7;
}
alpha *= mix(0.4, 1.0, vW.z);
float keep = lampKeep(wp);
albedo *= keep; transCol *= keep;
spec = 0.25 * keep; gloss = 40.0;
`;

const CUKE_VERT_PARS = /* glsl */ `
attribute vec3 aInfo;     // part (0 body, 1 sail, 2 feeding tentacle), tentacle number, fraction along the part
uniform float uGait;      // advances with distance crept
uniform float uFeed;      // 0..1 how busily it is feeding
uniform float uFeedT;
uniform vec3 uSail;       // sway of the sail tip, body frame
uniform float uSailH;
varying vec3 vInfo;
`;
const CUKE_VERT = /* glsl */ `
vInfo = aInfo;
if (aInfo.x < 0.5) {
  // A slow wave of contraction runs along the body as it creeps.
  float w_ = sin(position.z * 9.0 + uGait);
  transformed.y *= 1.0 + 0.06 * w_ * smoothstep(0.0, 0.05, position.y);
  transformed.x *= 1.0 - 0.03 * w_;
} else if (aInfo.x < 1.5) {
  float f_ = aInfo.z;
  transformed.y = 0.08 + (position.y - 0.08) * uSailH;
  transformed += uSail * (f_ * f_);
} else {
  // Feeding tentacles press sediment toward the mouth one after another.
  float dab_ = smoothstep(0.1, 1.0, sin(uFeedT * 1.4 + aInfo.y * 2.4)) * uFeed * aInfo.z;
  transformed = mix(transformed, vec3(0.0, 0.02, 0.38), dab_ * 0.5);
  transformed.y += 0.025 * dab_ * (1.0 - dab_);
}
`;
const CUKE_FRAG = /* glsl */ `
float part = vInfo.x;
float isBody = 1.0 - step(0.5, part), isSail = step(0.5, part) * (1.0 - step(1.5, part)), isTent = step(1.5, part);
float nv = max(dot(N, V), 0.0);
float mott = fbm3(vObj * 9.0 + uSeed);
float spots = smoothstep(0.6, 0.8, vnoise3(vObj * 60.0 + uSeed * 3.0));
vec3 pale = vec3(0.70, 0.56, 0.84), deep = vec3(0.42, 0.27, 0.56);
albedo = mix(deep, pale, 0.3 + 0.7 * mott);
albedo *= 1.0 - 0.12 * spots;
// The gut, packed with sediment, shows as a darker core through the body wall.
albedo = mix(albedo, vec3(0.27, 0.21, 0.24), pow(nv, 2.5) * 0.4 * isBody);
// Sediment clings to the sole and to the tentacle tips.
float low = (1.0 - smoothstep(0.0, 0.035, vObj.y)) * isBody + smoothstep(0.5, 1.0, vInfo.z) * isTent;
albedo = mix(albedo, vec3(0.46, 0.43, 0.37), low * 0.6);
albedo = mix(albedo, vec3(0.86, 0.78, 0.84), isTent * 0.4);
albedo += pale * 0.2 * pow(1.0 - nv, 3.0);
transCol = vec3(0.82, 0.62, 1.0);
trans = mix(0.5, 0.95, isSail * smoothstep(0.1, 0.6, vInfo.z));
float keep = lampKeep(wp);
albedo *= keep; transCol *= keep;
spec = 0.5 * keep; gloss = 70.0;
`;

// ------------------------------------------------------------------ the site
export class WhaleFall {
  constructor(scene) {
    const ground = makeGround();
    const cx = WHALE_FALL.x, cz = WHALE_FALL.z;
    this.center = new V3(cx, ground(cx, cz), cz);
    this.axis = AXIS.clone();
    this.length = LENGTH;
    this.group = new THREE.Group();
    this.group.name = 'whalefall';

    // The plain slopes here, so the skeleton is laid on the mean slope under it and then
    // settled vertically onto the seabed exactly as the terrain draws it.
    let sy = 0, saa = 0, sbb = 0, say = 0, sby = 0, cnt = 0;
    for (let a = -8; a <= 8; a++) for (let b = -3; b <= 3; b++) {
      const y = ground(cx + AXIS.x * a + LAT.x * b, cz + AXIS.z * a + LAT.z * b);
      sy += y; saa += a * a; sbb += b * b; say += a * y; sby += b * y; cnt++;
    }
    const y0 = sy / cnt, g1 = say / saa, g2 = sby / sbb;
    const gradX = g1 * AXIS.x + g2 * LAT.x, gradZ = g1 * AXIS.z + g2 * LAT.z;
    const ex = new V3(AXIS.x, g1, AXIS.z).normalize();
    const ey = new V3(-gradX, 1, -gradZ).normalize();
    const ez = new V3().crossVectors(ex, ey);
    const origin = (this.origin = new V3(cx, y0, cz));
    const toLocal = (bx, by, bz, out) => {
      out.set(ex.x * bx + ey.x * by + ez.x * bz, ex.y * bx + ey.y * by + ez.y * bz, ex.z * bx + ey.z * by + ez.z * bz);
      out.y += ground(cx + out.x, cz + out.z) - (y0 + gradX * out.x + gradZ * out.z);
      return out;
    };
    const dirLocal = (v) => v.set(ex.x * v.x + ey.x * v.y + ez.x * v.z, ex.y * v.x + ey.y * v.y + ez.y * v.z, ex.z * v.x + ey.z * v.y + ez.z * v.z);

    const { skin, ribs, sites } = buildSkeleton();
    const P = skin.pos, Nn = skin.nrm, I = skin.info, t = new V3();
    for (let i = 0; i < P.length; i += 3) {
      I[i + 2] = P[i + 1]; // height above the seabed, for the stain line
      toLocal(P[i], P[i + 1], P[i + 2], t); P[i] = t.x; P[i + 1] = t.y; P[i + 2] = t.z;
      dirLocal(t.set(Nn[i], Nn[i + 1], Nn[i + 2])); Nn[i] = t.x; Nn[i + 1] = t.y; Nn[i + 2] = t.z;
    }
    const bones = new THREE.Mesh(skin.geometry(), oceanMaterial({
      name: 'whalefall-bone', fragPars: BONE_FRAG_PARS, fragSurface: BONE_FRAG,
      vertexPars: 'attribute vec3 aInfo; varying vec3 vInfo;', vertexDeform: 'vInfo = aInfo;',
    }));
    const skirt = new THREE.Mesh(buildSkirt(skin.feet, toLocal, dirLocal), oceanMaterial({
      name: 'whalefall-sediment', transparent: true, fragPars: 'varying vec3 vSk;' + BUMP, fragSurface: SKIRT_FRAG,
      vertexPars: 'attribute vec3 aSk; varying vec3 vSk;', vertexDeform: 'vSk = aSk;',
    }));
    skirt.material.polygonOffset = true; skirt.material.polygonOffsetFactor = -1; skirt.material.polygonOffsetUnits = -1;
    skirt.renderOrder = -1; // under every other see-through thing
    for (const m of [bones, skirt]) {
      m.position.copy(origin); m.matrixAutoUpdate = false; m.updateMatrix();
      this.group.add(m);
    }
    this.bones = bones; this.skirt = skirt;

    this.ribs = ribs.map((r) => ({
      index: r.index, side: r.side, state: r.state,
      tip: toLocal(r.tip.x, r.tip.y, r.tip.z, new V3()).add(origin),
      base: toLocal(r.base.x, r.base.y, r.base.z, new V3()).add(origin),
    }));

    // Worm patches: where on which bone, how far they spread along and round it, how many.
    const toTail = new V3(-0.8, 0.55, 0).normalize(), up = new V3(0, 1, 0);
    const standing = ribs.filter((r) => r.state === 'stand' && r.rec);
    const pickRib = (i, s) => standing.reduce((best, r) => (!best || Math.abs(r.index - i) + (r.side === s ? 0 : 0.5) < Math.abs(best.index - i) + (best.side === s ? 0 : 0.5) ? r : best), null);
    const ribA = pickRib(11, 1), ribB = pickRib(5, -1);
    const plan = [
      sites.caudal && { rec: sites.caudal, f: 0.5, sf: 0.3, dir: up, sth: 0.75, n: 170 },
      sites.lumbar && { rec: sites.lumbar, f: 0.5, sf: 0.28, dir: up, sth: 0.8, n: 240 },
      ribA && { rec: ribA.rec, f: 0.52, sf: 0.07, dir: toTail, sth: 1.3, n: 260 },
      ribB && ribB !== ribA && { rec: ribB.rec, f: 0.62, sf: 0.06, dir: toTail, sth: 1.3, n: 230 },
      sites.jaw && { rec: sites.jaw, f: 0.4, sf: 0.05, dir: up, sth: 0.7, n: 280 },
      sites.skull && { rec: sites.skull, f: 0.3, sf: 0.07, dir: up, sth: 0.8, n: 250 },
    ].filter(Boolean);
    this.patches = plan.map((s, k) => makePatch(s, 7100 + k * 13, toLocal, dirLocal, origin));

    scene.add(this.group);
  }

  /** Cheap: the whole site is hidden once it is too far to matter. */
  update(camera) {
    const vis = camera.position.distanceToSquared(this.center) < 96 * 96;
    if (this.group.visible !== vis) this.group.visible = vis;
  }

  /** World positions of the tips of the ribs still standing, in order from the tail toward the skull. */
  ribTips() {
    const along = (p) => (p.x - this.center.x) * this.axis.x + (p.z - this.center.z) * this.axis.z;
    return this.ribs.filter((r) => r.state === 'stand' || r.state === 'lean').map((r) => r.tip.clone()).sort((a, b) => along(a) - along(b));
  }

  spawnAnimals(manager) {
    this.worms = this.patches.map((p, k) => manager.add(new Osedax(`osedax-${k}`, p)));
    return this.worms;
  }
}

// A skirt of disturbed sediment hugging the seabed round the bones: slightly mounded against
// them, darker, and without the current ripples of the open plain.
function buildSkirt(feet, toLocal, dirLocal) {
  const STEP = 0.22, PAD = 2.0, BK = 1;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < feet.length; i += 3) { x0 = Math.min(x0, feet[i]); x1 = Math.max(x1, feet[i]); z0 = Math.min(z0, feet[i + 1]); z1 = Math.max(z1, feet[i + 1]); }
  x0 -= PAD; x1 += PAD; z0 -= PAD; z1 += PAD;
  const nx = Math.ceil((x1 - x0) / STEP), nz = Math.ceil((z1 - z0) / STEP), W = nx + 1;
  const buckets = new Map();
  for (let i = 0; i < feet.length; i += 3) {
    const k = Math.floor((feet[i] - x0) / BK) * 1024 + Math.floor((feet[i + 1] - z0) / BK);
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = []));
    b.push(i);
  }
  const D = new Float32Array(W * (nz + 1)), H = new Float32Array(W * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const bx = x0 + i * STEP, bz = z0 + j * STEP;
    const ci = Math.floor((bx - x0) / BK), cj = Math.floor((bz - z0) / BK);
    let d = 3;
    for (let a = ci - 2; a <= ci + 2; a++) for (let b = cj - 2; b <= cj + 2; b++) {
      const list = buckets.get(a * 1024 + b);
      if (!list) continue;
      for (const f of list) d = Math.min(d, Math.hypot(feet[f] - bx, feet[f + 1] - bz) - feet[f + 2]);
    }
    d = Math.max(d, 0);
    D[j * W + i] = d;
    const lumps = vnoise2(bx * 2.1, bz * 2.1, 17) - 0.5;
    H[j * W + i] = 0.012 + 0.05 * Math.exp(-((d / 0.2) ** 2)) + (0.03 + 0.03 * lumps) * Math.exp(-((d / 0.75) ** 2));
  }
  const pos = [], nrm = [], uv = [], sk = [], idx = [], p = new V3();
  const alphaOf = (d) => 1 - smoothstep(0.45, 1.9, d);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * W + i, bx = x0 + i * STEP, bz = z0 + j * STEP;
    toLocal(bx, H[k], bz, p); pos.push(p.x, p.y, p.z);
    const hx = (H[j * W + Math.min(i + 1, nx)] - H[j * W + Math.max(i - 1, 0)]) / (2 * STEP);
    const hz = (H[Math.min(j + 1, nz) * W + i] - H[Math.max(j - 1, 0) * W + i]) / (2 * STEP);
    dirLocal(p.set(-hx, 1, -hz).normalize()); nrm.push(p.x, p.y, p.z);
    uv.push(bx, bz);
    sk.push(alphaOf(D[k]), Math.exp(-D[k] / 0.5), D[k]);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    if (alphaOf(Math.min(D[a], D[b], D[c], D[d])) <= 0) continue;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSk', new THREE.Float32BufferAttribute(sk, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ------------------------------------------------------------------ bone-eating worms
let WORM = null;
function wormBase() {
  if (WORM) return WORM;
  // (side, fraction along, part): one ribbon for the tube and one for each of the four palps.
  const pos = [], uv = [], idx = [];
  const strip = (part, rows) => {
    const base = pos.length / 3;
    for (let i = 0; i <= rows; i++) for (const sd of [-1, 1]) { pos.push(sd, i / rows, part); uv.push(sd * 0.5 + 0.5, i / rows); }
    for (let i = 0; i < rows; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  };
  strip(0, 2);
  for (let k = 1; k <= 4; k++) strip(k, 5);
  WORM = {
    position: new THREE.Float32BufferAttribute(pos, 3), uv: new THREE.Float32BufferAttribute(uv, 2),
    normal: new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3), index: new THREE.Uint16BufferAttribute(idx, 1),
  };
  return WORM;
}

function makePatch(site, seed, toLocal, dirLocal, origin) {
  const rand = mulberry32(seed);
  const gauss = () => (rand() + rand() + rand() + rand() - 2) * 0.87;
  const th0 = angleToward(site.rec, site.f, site.dir);
  const P = new V3(), N = new V3(), L = new V3();
  const base = [], dir = [], rnd = [];
  const centre = new V3();
  for (let tries = 0; base.length < site.n * 3 && tries < site.n * 6; tries++) {
    const f = site.f + gauss() * site.sf, th = th0 + gauss() * site.sth;
    if (f < 0.02 || f > 0.98) continue;
    surfaceAt(site.rec, f, th, P, N);
    if (P.y < 0.05) continue; // nothing lives under the sediment line
    P.addScaledVector(N, -0.002);
    toLocal(P.x, P.y, P.z, L); dirLocal(N);
    base.push(L.x, L.y, L.z); dir.push(N.x, N.y, N.z);
    rnd.push(rand(), rand(), rand(), rand());
    centre.add(L);
  }
  const n = base.length / 3;
  centre.multiplyScalar(1 / Math.max(n, 1));
  let r2 = 0;
  const face = new V3();
  for (let i = 0; i < n; i++) {
    base[i * 3] -= centre.x; base[i * 3 + 1] -= centre.y; base[i * 3 + 2] -= centre.z;
    r2 = Math.max(r2, base[i * 3] ** 2 + base[i * 3 + 1] ** 2 + base[i * 3 + 2] ** 2);
    face.x += dir[i * 3]; face.y += dir[i * 3 + 1]; face.z += dir[i * 3 + 2];
  }
  return {
    pos: centre.add(origin), face: face.normalize(), radius: Math.sqrt(r2) + 0.04, count: n,
    base: new Float32Array(base), dir: new Float32Array(dir), rnd: new Float32Array(rnd),
  };
}

// A patch for an Osedax made on its own, away from the skeleton: a small disc on the seabed.
function loosePatch(seed) {
  const rand = mulberry32(seed), n = 120;
  const base = new Float32Array(n * 3), dir = new Float32Array(n * 3), rnd = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.1;
    base[i * 3] = Math.cos(a) * r; base[i * 3 + 2] = Math.sin(a) * r; dir[i * 3 + 1] = 1;
    for (let k = 0; k < 4; k++) rnd[i * 4 + k] = rand();
  }
  const x = WHALE_FALL.x, z = WHALE_FALL.z;
  return { pos: new V3(x, groundY(x, z) + 0.02, z), face: new V3(0, 1, 0), radius: 0.14, count: n, base, dir, rnd };
}

/** One patch of Osedax on a bone. The whole patch is a single selectable animal. */
export class Osedax extends Animal {
  constructor(id, patch = loosePatch(11)) {
    super(id, SPECIES.osedax);
    this.pos.copy(patch.pos);
    this.face = patch.face.clone();
    this.radius = Math.max(patch.radius, 0.1);
    this.count = patch.count;
    this.retract = 0; // 0 plumes out .. 1 drawn into the bone
    this.hide = 0; // seconds left to stay withdrawn
    this.state = 'feeding';
    this.activeRange = 40; this.drawRange = 26; this.pickRange = 14;
    const W = wormBase();
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', W.position); g.setAttribute('uv', W.uv); g.setAttribute('normal', W.normal);
    g.setIndex(W.index);
    g.setAttribute('aBase', new THREE.InstancedBufferAttribute(patch.base, 3));
    g.setAttribute('aDir', new THREE.InstancedBufferAttribute(patch.dir, 3));
    g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(patch.rnd, 4));
    g.instanceCount = patch.count;
    g.boundingSphere = new THREE.Sphere(new V3(), patch.radius + 0.06);
    this.uw = { uCamObj: { value: new V3(0, 0, 2) }, uRetract: { value: 0 }, uFlow: { value: FLOW } };
    this.object = new THREE.Mesh(g, oceanMaterial({
      name: 'osedax', side: THREE.DoubleSide, dither: true, uniforms: this.uw,
      vertexPars: WORM_VERT_PARS, vertexDeform: WORM_VERT, fragPars: 'varying vec3 vW;' + KEEP, fragSurface: WORM_FRAG,
    }));
    this.object.position.copy(this.pos);
    this.object.matrixAutoUpdate = false; this.object.updateMatrix();
  }

  focusPoint(out) { return out.copy(this.pos).addScaledVector(this.face, 0.015); }
  heading() { return Math.atan2(this.face.x, this.face.z); }
  doing() { return this.retract > 0.6 ? 'withdrawn into the bone' : this.retract > 0.03 ? 'easing back out' : 'plumes out in the current'; }

  update(dt, world) {
    // Water shoved past by a fast visitor very close: every plume pulls in at once, then they
    // ease back out a few at a time.
    const vp = world.visitor;
    if (vp && !vp.quiet && vp.speed > 0.7) {
      const reach = 1.1 + this.radius;
      if (vp.pos.distanceToSquared(this.pos) < reach * reach) this.hide = 1.6;
    }
    if (this.hide > 0) { this.hide -= dt; this.retract = Math.min(1, this.retract + dt * 9); } else this.retract = Math.max(0, this.retract - dt / 4.5);
    this.state = this.retract > 0.6 ? 'withdrawn' : 'feeding';
  }

  render(world, camera) {
    this.uw.uCamObj.value.copy(camera.position).sub(this.pos);
    this.uw.uRetract.value = this.retract;
    // Far off, fewer and wider plumes carry the same red haze.
    const d = this.uw.uCamObj.value.length();
    const want = this.watched ? this.count : Math.max(24, Math.round(this.count * (1 - 0.6 * smoothstep(5, 20, d))));
    const g = this.object.geometry;
    if (g.instanceCount !== want) g.instanceCount = want;
  }

  save() { return [this.retract, Math.max(this.hide, 0)]; }
  load(a) {
    if (!Array.isArray(a) || a.length < 2 || !a.every(Number.isFinite)) return;
    this.retract = clamp(a[0], 0, 1); this.hide = clamp(a[1], 0, 5);
  }
}

// ------------------------------------------------------------------ abyssal sea cucumber
// Psychropotes longicauda: a flattened body with a tall sail-like appendage at the back.
// Built one body length long, facing +z, sole on y = 0.
let CUKE = null;
function cucumberGeometry() {
  if (CUKE) return CUKE;
  const sk = new Skin();
  const prof = [[0, 0.02, 0.02], [0.04, 0.09, 0.07], [0.12, 0.14, 0.11], [0.3, 0.165, 0.135], [0.55, 0.16, 0.13], [0.78, 0.13, 0.115], [0.92, 0.085, 0.08], [1, 0.02, 0.02]];
  const at = (t) => {
    let i = 0;
    while (i < prof.length - 2 && t > prof[i + 1][0]) i++;
    const a = prof[i], b = prof[i + 1], s = smoothstep(a[0], b[0], t);
    return [lerp(a[1], b[1], s), lerp(a[2], b[2], s)];
  };
  const body = [];
  for (let i = 0; i <= 26; i++) { const t = i / 26, [a, b] = at(t); body.push([0, b * 0.2, 0.5 - t, a, b]); }
  // Flat sole underneath, with a thin brim where it meets the sides.
  const flat = (th) => { const s = Math.sin(th); return [1 + 0.16 * Math.exp(-(((s + 0.05) / 0.22) ** 2)), s < 0 ? 0.22 : 1]; };
  sk.sweep(body, new V3(-1, 0, 0), { segs: 18, id: 0, lump: 0.04, lumpF: 5, shape: flat, foot: false });
  const sail = [];
  for (let i = 0; i <= 10; i++) {
    // Broad at the base and blunt at the top: a sail, not a whip.
    const f = i / 10, g = Math.pow(f, 1.25), end = i === 10 ? 0.5 : 1;
    sail.push([0, 0.08 + 0.8 * (f - 0.08 * f * f), -0.33 - 0.22 * Math.pow(f, 1.6), lerp(0.13, 0.03, g) * end, lerp(0.08, 0.02, g) * end]);
  }
  sk.sweep(sail, new V3(0, 0, 1), { segs: 12, id: 1, lump: 0.03, foot: false, capEnd: 0 });
  // A horseshoe of short feeding tentacles round the mouth, under the front of the body.
  const NT = 12;
  for (let k = 0; k < NT; k++) {
    const ang = lerp(-2.0, 2.0, k / (NT - 1)), dx = Math.sin(ang), dz = Math.cos(ang);
    const at2 = (r, y, w) => [dx * r, y, 0.38 + dz * r, w, w * 0.8];
    sk.sweep([at2(0.06, 0.03, 0.012), at2(0.1, 0.02, 0.011), at2(0.135, 0.006, 0.02), at2(0.15, 0.001, 0.024)], new V3(dz, 0, -dx), { segs: 6, id: 2, kind: k, lump: 0, foot: false, capEnd: 0 });
  }
  CUKE = sk.geometry();
  CUKE.boundingSphere = new THREE.Sphere(new V3(0, 0.45, -0.1), 1.15);
  return CUKE;
}

/** Sea cucumber of the abyssal plain, creeping and feeding on the sediment surface. */
export class SeaCucumber extends Animal {
  constructor(id, seed, pos, opts = {}) {
    super(id, SPECIES.seacucumber);
    const rand = (this.rand = mulberry32(seed));
    this.scale = opts.size ?? lerp(0.2, 0.3, rand());
    this.radius = Math.max(this.scale * 0.6, 0.12);
    this.pos.set(pos[0], groundY(pos[0], pos[2]), pos[2]);
    this.home = this.pos.clone();
    this.homeR = opts.range ?? 5;
    this.yaw = opts.yaw ?? rand() * Math.PI * 2;
    // Compressed time: real abyssal sea cucumbers move far too slowly to watch.
    this.cruise = lerp(0.004, 0.007, rand());
    this.speed = 0;
    this.mode = rand() < 0.75 ? 'creep' : 'pause';
    this.modeT = this.mode === 'creep' ? 20 + rand() * 80 : 6 + rand() * 20;
    this.gait = rand() * 10; this.feed = this.mode === 'creep' ? 1 : 0.1; this.feedT = rand() * 10; this.wander = rand() * 100;
    this.up = groundNormal(this.pos.x, this.pos.z, new V3());
    this.activeRange = 70; this.drawRange = 45; this.pickRange = 30;
    this.uc = {
      uGait: { value: 0 }, uFeed: { value: 0 }, uFeedT: { value: 0 }, uSail: { value: new V3() },
      uSailH: { value: lerp(0.85, 1.2, rand()) }, uSeed: { value: rand() * 50 },
    };
    this.object = new THREE.Mesh(cucumberGeometry(), oceanMaterial({
      name: 'seacucumber', uniforms: this.uc, vertexPars: CUKE_VERT_PARS, vertexDeform: CUKE_VERT,
      fragPars: 'varying vec3 vInfo; uniform float uSeed;' + KEEP, fragSurface: CUKE_FRAG,
    }));
    this.object.scale.setScalar(this.scale);
    this._orient();
    this.object.position.copy(this.pos); this.object.quaternion.copy(this.quat);
  }

  _orient() {
    v1.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    v1.addScaledVector(this.up, -v1.dot(this.up)).normalize();
    lookQuat(this.quat, v1, this.up);
  }

  heading() { return this.yaw; }
  focusPoint(out) { return out.copy(this.pos).addScaledVector(this.up, 0.3 * this.scale); }
  doing() { return this.mode === 'creep' ? 'creeping, feeding on the surface of the sediment' : 'pausing'; }

  update(dt, world) {
    this.modeT -= dt;
    if (this.modeT <= 0) {
      this.mode = this.mode === 'creep' ? 'pause' : 'creep';
      this.modeT = this.mode === 'creep' ? 40 + this.rand() * 90 : 8 + this.rand() * 22;
    }
    const creeping = this.mode === 'creep';
    this.speed = damp(this.speed, creeping ? this.cruise : 0, 0.7, dt);
    this.feed = damp(this.feed, creeping ? 1 : 0.1, 0.5, dt);
    // Wander; turn back toward home, and away from the bones.
    this.wander += dt * 0.03;
    const s = this.uc.uSeed.value;
    let turn = (Math.sin(this.wander * 2.3 + s) + 0.6 * Math.sin(this.wander * 5.1 + s * 1.7)) * 0.012;
    let wantYaw = null;
    const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z;
    if (hx * hx + hz * hz > this.homeR * this.homeR) wantYaw = Math.atan2(hx, hz);
    const rx = this.pos.x - WHALE_FALL.x, rz = this.pos.z - WHALE_FALL.z;
    const al = clamp(rx * AXIS.x + rz * AXIS.z, -HALF - 1, HALF + 1);
    const ox = rx - AXIS.x * al, oz = rz - AXIS.z * al;
    if (ox * ox + oz * oz < 3.2 * 3.2) wantYaw = Math.atan2(ox, oz);
    if (wantYaw !== null) {
      let d = wantYaw - this.yaw;
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      turn = clamp(d, -1, 1) * 0.04;
    }
    const moving = this.speed / this.cruise;
    this.yaw += turn * dt * moving;
    const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    this.pos.x += sx * this.speed * dt; this.pos.z += sz * this.speed * dt;
    this.pos.y = groundY(this.pos.x, this.pos.z);
    this.vel.set(sx * this.speed, 0, sz * this.speed);
    this.up.lerp(groundNormal(this.pos.x, this.pos.z, v2), 1 - Math.exp(-dt * 1.5)).normalize();
    this.gait += this.speed * dt * 140;
    this.feedT += dt * this.feed;
    this._orient();
  }

  render(world) {
    const o = this.object, u = this.uc;
    o.position.copy(this.pos); o.quaternion.copy(this.quat);
    u.uGait.value = this.gait; u.uFeed.value = this.feed; u.uFeedT.value = this.feedT;
    // The tall sail leans with the bottom current and rocks slowly in it.
    const t = world.clock.time, s = u.uSeed.value;
    const lean = 0.05 + 0.03 * Math.sin(t * 0.37 + s) + 0.012 * Math.sin(t * 0.9 + s * 2.1);
    v1.copy(FLOW).multiplyScalar(lean);
    v1.x += -FLOW.z * 0.015 * Math.sin(t * 0.6 + s * 1.3); v1.z += FLOW.x * 0.015 * Math.sin(t * 0.6 + s * 1.3);
    u.uSail.value.copy(v1).applyQuaternion(q1.copy(this.quat).invert());
  }

  save() { return [this.pos.x, this.pos.y, this.pos.z, this.yaw, this.mode === 'creep' ? 1 : 0, this.modeT, this.speed, this.gait % 1000, this.feedT % 1000, this.wander % 1000]; }
  load(a) {
    if (!Array.isArray(a) || a.length < 10 || !a.every(Number.isFinite)) return;
    this.pos.set(a[0], groundY(a[0], a[2]), a[2]);
    this.yaw = a[3]; this.mode = a[4] ? 'creep' : 'pause'; this.modeT = a[5]; this.speed = clamp(a[6], 0, this.cruise);
    this.gait = a[7]; this.feedT = a[8]; this.wander = a[9];
    groundNormal(this.pos.x, this.pos.z, this.up);
    this._orient();
  }
}
