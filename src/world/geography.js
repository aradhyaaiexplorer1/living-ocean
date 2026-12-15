// The fictional, connected geography of the dive.
//
// Units are metres. +y is up, the sea surface sits at y = 0, depth = -y.
// Travelling +x heads offshore: a kelp shelf, a stepped reef slope, a canyon wall,
// an abyssal plain and finally a trench. Horizontal distances are compressed (a real
// margin would be hundreds of kilometres wide); depths are not.

import { fbm2, ridged2, vnoise2, smoothstep, clamp, lerp } from '../core/rng.js';

export const ZONES = [
  { id: 'sunlight', name: 'Sunlight', top: 0, bottom: 200 },
  { id: 'twilight', name: 'Twilight', top: 200, bottom: 1000 },
  { id: 'midnight', name: 'Midnight', top: 1000, bottom: 4000 },
  { id: 'abyss', name: 'Abyss', top: 4000, bottom: 6000 },
  { id: 'hadal', name: 'Hadal', top: 6000, bottom: 11000 },
];

export function zoneAt(depth) {
  for (const z of ZONES) if (depth < z.bottom) return z;
  return ZONES[ZONES.length - 1];
}

// Named places. `pos` is where a visitor arrives; `look` is a yaw/pitch hint (radians).
export const SITES = [
  { id: 'forest', name: 'Tidewrack Forest', zone: 'sunlight', note: 'kelp forest', pos: [-38, -10.5, 14], yaw: -2.2, pitch: 0.8 },
  { id: 'stair', name: 'The Stair', zone: 'sunlight', note: 'reef slope', pos: [300, -70.4, -20], yaw: -0.7, pitch: -0.08 },
  { id: 'reach', name: 'Lantern Reach', zone: 'twilight', note: 'open water', pos: [1105, -655, 34], yaw: -1.2, pitch: 0.25 },
  { id: 'quiet', name: 'The Quiet', zone: 'midnight', note: 'open water', pos: [1960, -1262, -8], yaw: -1.57, pitch: 0.0 },
  { id: 'ossuary', name: 'Ossuary Plain', zone: 'abyss', note: 'whale fall', pos: [3381, -4148.4, 62], yaw: -1.465, pitch: -0.14 },
  { id: 'lip', name: 'Hollow Lip', zone: 'hadal', note: 'trench edge', pos: [5370.5, -5988.6, 10], yaw: -1.57, pitch: -0.3 },
  { id: 'deep', name: "Sounding's End", zone: 'hadal', note: 'deepest point', pos: [6396, -10918.2, 6], yaw: -1.2, pitch: -0.12 },
];

export const WHALE_FALL = { x: 3400, z: 60 };
export const TRENCH_AXIS_X = 6400;
export const BOUNDS = { minX: -330, maxX: 8100, minZ: -1400, maxZ: 1400 };

// Seafloor depth profile along x (depth in metres, positive down).
const PROFILE = [
  [-460, 3], [-330, 11], [-200, 18], [-60, 21], [90, 24], [170, 30], [330, 96], [520, 212],
  [900, 1120], [1500, 2720], [2100, 3700], [2500, 4080], [3150, 4144], [3400, 4150], [3650, 4158], [4600, 4640],
  [5100, 5500], [5400, 6200], [5700, 7850], [6100, 10080], [6400, 10920], [6700, 10020],
  [7100, 8050], [7600, 6950], [8400, 6700],
];

// Monotone-friendly Catmull-Rom through the profile points.
function profileDepth(x) {
  const P = PROFILE;
  if (x <= P[0][0]) return P[0][1];
  const n = P.length;
  if (x >= P[n - 1][0]) return P[n - 1][1];
  let i = 0;
  while (i < n - 2 && x > P[i + 1][0]) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
  const t = (x - p1[0]) / (p2[0] - p1[0]);
  // Finite-difference tangents scaled to the segment, clamped to avoid overshoot.
  let m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0])) * (p2[0] - p1[0]);
  let m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0])) * (p2[0] - p1[0]);
  const d = p2[1] - p1[1];
  if (Math.sign(m1) !== Math.sign(d)) m1 = 0;
  if (Math.sign(m2) !== Math.sign(d)) m2 = 0;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
}

// How much of each landscape character applies at x.
function character(x) {
  const shelf = 1 - smoothstep(120, 260, x);
  const stair = smoothstep(120, 260, x) * (1 - smoothstep(480, 640, x));
  const wall = smoothstep(480, 640, x) * (1 - smoothstep(2300, 2600, x));
  const plain = smoothstep(2300, 2600, x) * (1 - smoothstep(5250, 5420, x));
  const trench = smoothstep(5250, 5420, x);
  return { shelf, stair, wall, plain, trench };
}

// The seabed is drawn as flat triangles between samples taken every GROUND_CELL metres.
// floorY returns that drawn surface, so the camera, the animals and the picture always agree
// about where the ground is, even on fractured trench walls the grid cannot fully resolve.
export const GROUND_CELL = 3;
const GC_SIZE = 8192;
const gcKeyI = new Int32Array(GC_SIZE).fill(0x7fffffff), gcKeyJ = new Int32Array(GC_SIZE), gcVal = new Float64Array(GC_SIZE);
function gridHeight(i, j) {
  const h = ((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0) & (GC_SIZE - 1);
  if (gcKeyI[h] === i && gcKeyJ[h] === j) return gcVal[h];
  const v = floorRaw(i * GROUND_CELL, j * GROUND_CELL);
  gcKeyI[h] = i; gcKeyJ[h] = j; gcVal[h] = v;
  return v;
}

/** Seafloor height (y, negative) at a horizontal position, as drawn. */
export function floorY(x, z) {
  const i = Math.floor(x / GROUND_CELL), j = Math.floor(z / GROUND_CELL);
  const fx = x / GROUND_CELL - i, fz = z / GROUND_CELL - j;
  const hb = gridHeight(i + 1, j), hc = gridHeight(i, j + 1);
  if (fx + fz <= 1) { const ha = gridHeight(i, j); return ha + (hb - ha) * fx + (hc - ha) * fz; }
  const hd = gridHeight(i + 1, j + 1);
  return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
}

/** The underlying relief, before it is sampled onto the ground grid. */
export function floorRaw(x, z) {
  let depth = profileDepth(x);
  const c = character(x);

  // The trench shoals away from its deepest point along its axis.
  if (c.trench > 0) {
    const axis = Math.exp(-((x - TRENCH_AXIS_X) * (x - TRENCH_AXIS_X)) / (2 * 520 * 520));
    depth -= c.trench * axis * 1250 * smoothstep(0, 1500, Math.abs(z));
  }

  let relief = 0;
  if (c.shelf > 0.001) {
    // Rock reef: ridges and boulders, cut by smooth sand channels.
    const sand = smoothstep(0.5, 0.66, fbm2(x * 0.011 + 40, z * 0.011, 3, 5));
    const rock = ridged2(x * 0.045, z * 0.045, 3, 11) * 5.2 + ridged2(x * 0.16, z * 0.16, 2, 23) * 1.5;
    relief += c.shelf * (lerp(rock, 0.25, sand) + (fbm2(x * 0.006, z * 0.006, 2, 3) - 0.5) * 7);
  }
  if (c.stair > 0.001) {
    // Ledges stepping down the slope.
    const base = ridged2(x * 0.02, z * 0.02, 3, 41) * 16 + ridged2(x * 0.09, z * 0.09, 2, 43) * 2.4;
    relief += c.stair * base;
  }
  if (c.wall > 0.001) {
    const big = (ridged2(x * 0.0045, z * 0.0045, 3, 61) - 0.4) * 180;
    const mid = ridged2(x * 0.02, z * 0.02, 3, 67) * 26;
    relief += c.wall * (big + mid + ridged2(x * 0.09, z * 0.09, 2, 71) * 3);
  }
  if (c.plain > 0.001) {
    // The plain is close to level where the whale came to rest.
    const calm = 1 - 0.85 * (1 - smoothstep(50, 190, Math.hypot(x - WHALE_FALL.x, z - WHALE_FALL.z)));
    relief += c.plain * ((fbm2(x * 0.004, z * 0.004, 3, 81) - 0.5) * 22 * calm + (fbm2(x * 0.03, z * 0.03, 2, 83) - 0.5) * 1.2);
  }
  if (c.trench > 0.001) {
    // Fractured walls with terraces; a ponded, nearly flat floor along the axis.
    const dx = Math.abs(x - TRENCH_AXIS_X);
    const floorFlat = 1 - smoothstep(26, 150, dx);
    const big = (ridged2(x * 0.004, z * 0.0026, 3, 91) - 0.45) * 260;
    const mid = ridged2(x * 0.016, z * 0.011, 3, 97) * 46;
    const small = ridged2(x * 0.07, z * 0.05, 2, 101) * 5;
    relief += c.trench * lerp(big + mid + small, (fbm2(x * 0.02, z * 0.02, 2, 103) - 0.5) * 0.8, floorFlat);
  }
  depth -= relief;

  // Terracing on steep ground makes ledges where sediment can rest.
  const steep = c.wall * 0.55 + c.trench * 0.6 * smoothstep(40, 200, Math.abs(x - TRENCH_AXIS_X)) + c.stair * 0.35;
  if (steep > 0.01) {
    const step = 34 + 20 * vnoise2(x * 0.002, z * 0.002, 7);
    const q = depth / step;
    const f = q - Math.floor(q);
    const terr = (Math.floor(q) + smoothstep(0.18, 0.82, f)) * step;
    depth = lerp(depth, terr, steep);
  }
  return -Math.max(1.5, depth);
}

/**
 * Local optical water type. Returns beam attenuation `c`, diffuse attenuation `kd`
 * (both per metre, RGB), and the ambient light colour at this depth.
 */
const A_KEYS = [
  // depth, coastal RGB, oceanic RGB (linear, already "eye-adapted")
  [0, [0.26, 0.7, 0.62], [0.1, 0.5, 0.82]],
  [12, [0.085, 0.5, 0.48], [0.05, 0.42, 0.74]],
  [30, [0.028, 0.31, 0.36], [0.02, 0.3, 0.6]],
  [70, [0.01, 0.19, 0.29], [0.006, 0.17, 0.44]],
  [130, [0.003, 0.1, 0.22], [0.002, 0.095, 0.31]],
  [200, [0.001, 0.05, 0.16], [0.0008, 0.05, 0.2]],
  [350, [0, 0.02, 0.085], [0, 0.02, 0.1]],
  [550, [0, 0.0075, 0.042], [0, 0.0075, 0.046]],
  [750, [0, 0.0024, 0.017], [0, 0.0024, 0.018]],
  [900, [0, 0.0007, 0.0055], [0, 0.0007, 0.0055]],
  [1000, [0, 0.0001, 0.0012], [0, 0.0001, 0.0012]],
  [1080, [0, 0, 0], [0, 0, 0]],
];

export function waterAt(x, y, z, out) {
  const depth = Math.max(0, -y);
  const coastal = 1 - smoothstep(150, 420, x); // green, turbid water over the shelf
  const floor = floorY(x, z);
  const offBottom = y - floor;
  // Suspended silt close to the seabed in the abyss and trench.
  const silt = smoothstep(4200, 6200, depth) * (1 - smoothstep(4, 60, offBottom)) * 0.75;
  const deepClear = smoothstep(150, 900, depth);

  // Ambient curve.
  let i = 0;
  while (i < A_KEYS.length - 2 && depth > A_KEYS[i + 1][0]) i++;
  const k0 = A_KEYS[i], k1 = A_KEYS[i + 1];
  const t = clamp((depth - k0[0]) / (k1[0] - k0[0]), 0, 1);
  for (let j = 0; j < 3; j++) {
    const a0 = lerp(k0[2][j], k0[1][j], coastal);
    const a1 = lerp(k1[2][j], k1[1][j], coastal);
    // Interpolate in log space so the falloff stays smooth across decades.
    const la = Math.log(a0 + 1e-6), lb = Math.log(a1 + 1e-6);
    out.amb[j] = Math.max(0, Math.exp(la + (lb - la) * t) - 1e-6);
  }

  // Beam attenuation: coastal green water is the murkiest; open ocean is clear and blue.
  const cCoast = [0.17, 0.07, 0.084], cOcean = [0.2, 0.058, 0.04], cDeep = [0.16, 0.052, 0.045], cSilt = [0.26, 0.2, 0.19];
  const kCoast = [0.11, 0.04, 0.05], kOcean = [0.13, 0.034, 0.02], kDeep = [0.1, 0.036, 0.024];
  for (let j = 0; j < 3; j++) {
    let c = lerp(lerp(cOcean[j], cCoast[j], coastal), cDeep[j], deepClear);
    c = lerp(c, cSilt[j], silt);
    out.c[j] = c;
    out.kd[j] = Math.min(c * 0.72, lerp(lerp(kOcean[j], kCoast[j], coastal), kDeep[j], deepClear));
  }
  out.coastal = coastal;
  out.silt = silt;
  out.offBottom = offBottom;
  out.floor = floor;
  return out;
}

export function makeWater() {
  return { amb: [0, 0, 0], c: [0, 0, 0], kd: [0, 0, 0], coastal: 0, silt: 0, offBottom: 0, floor: 0 };
}

/** Rock cover on the shelf (0 sand .. 1 reef); zero offshore where slope decides instead. */
export function rockCover(x, z) {
  if (x > 300) return 0;
  const sand = smoothstep(0.5, 0.66, fbm2(x * 0.011 + 40, z * 0.011, 3, 5));
  return (1 - sand) * (1 - smoothstep(140, 300, x));
}

/** Kelp only grows on shelf rock between about 8 and 30 m. */
export function kelpSuitability(x, z) {
  const d = -floorY(x, z);
  const sand = smoothstep(0.5, 0.66, fbm2(x * 0.011 + 40, z * 0.011, 3, 5));
  const band = smoothstep(7, 11, d) * (1 - smoothstep(26, 31, d));
  const patch = smoothstep(0.34, 0.56, fbm2(x * 0.016 + 9, z * 0.016 - 4, 3, 211));
  return band * (1 - sand) * patch * (1 - smoothstep(110, 175, x));
}
