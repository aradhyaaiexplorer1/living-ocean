// Moon jelly (Aurelia labiata). One clock drives everything: the pulse phase that bends the
// bell also bends the canals, gonads, oral arms and tentacles, pushes the animal through
// the water and sheds the vortex rings the flow tracer follows.

import * as THREE from 'three';
import { Animal } from './base.js';
import { Anatomy } from './anatomy.js';
import { SPECIES } from './species.js';
import { oceanMaterial, U, GLSL_UNIFORMS } from '../core/shading.js';
import { mulberry32, clamp, lerp, damp, smoothstep } from '../core/rng.js';
import { floorY } from '../world/geography.js';
import { swellVel } from '../world/swell.js';

const PHI_MAX = 1.27, BELL_H = 0.46;
const SIN_MAX = Math.sin(PHI_MAX), COS_MAX = Math.cos(PHI_MAX);
const UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const q1 = new THREE.Quaternion();

export const pulseC = (ph) => smoothstep(0, 0.26, ph) * (1 - smoothstep(0.26, 0.8, ph));

// Relaxed bell profile on the CPU (body units: bell radius = 1).
const sOfRho = (rho) => Math.asin(Math.min(rho * SIN_MAX, 1)) / PHI_MAX;
const yEx = (rho) => (BELL_H * (Math.cos(sOfRho(rho) * PHI_MAX) - COS_MAX)) / (1 - COS_MAX);
const thick = (rho) => lerp(0.17, 0.012, smoothstep(0, 1, sOfRho(rho)));
const ySub = (rho) => yEx(rho) - thick(rho);

const JELLY_VERT = /* glsl */ `
uniform float uPhase;   // 0..1 through one pulse; 1 = at rest
uniform vec3 uVelObj;   // water moving past the body, in its own frame (body radii per second)
uniform vec3 uCamObj;   // camera in the body's frame
uniform float uSeed;
uniform float uMetres;  // metres per body unit
varying float vC;
const float PHI_MAX = 1.27;
const float BELL_H = 0.46;
float pulseC(float ph){ return smoothstep(0.0, 0.26, ph) * (1.0 - smoothstep(0.26, 0.80, ph)); }
// Bend any point in or on the bell the way the bell itself bends. The margin lags the crown.
vec3 bellWarp(vec3 p){
  float rho = length(p.xz);
  float s = min(rho, 1.3);
  float c = pulseC(uPhase - 0.11 * s * s);
  float th = atan(p.z, p.x + 1e-6);
  p.xz *= 1.0 - c * 0.30 * pow(min(s, 1.0), 1.5);
  p.y += c * (0.05 - 0.27 * s * s);
  p.y += 0.022 * sin(th * 3.0 + uTime * 0.9 + uSeed) * s * s * s * (1.0 - 0.6 * c);
  return p;
}
// A point on the bell: s runs crown to margin, d runs from the outer skin (0) to the inner (1).
vec3 bellPoint(float s, float th, float d){
  float ph = s * PHI_MAX;
  float r = sin(ph) / sin(PHI_MAX);
  float y = BELL_H * (cos(ph) - cos(PHI_MAX)) / (1.0 - cos(PHI_MAX));
  float T = mix(0.17, 0.012, smoothstep(0.0, 1.0, s));
  float notch = pow(abs(cos(th * 4.0)), 24.0);
  r *= 1.0 - 0.05 * notch * smoothstep(0.84, 1.0, s);
  y -= T * d;
  return bellWarp(vec3(r * cos(th), y, r * sin(th)));
}
`;

const FRAG_PARS = /* glsl */ `
varying float vC;
uniform float uSeed;
`;

const DOME_DEFORM = /* glsl */ `
  float s_ = max(position.x, 0.004), th_ = position.y;
  vec3 P0 = bellPoint(s_, th_, uD);
  vec3 Ps = bellPoint(s_ + 0.012, th_, uD) - P0;
  vec3 Pt = bellPoint(s_, th_ + 0.03, uD) - P0;
  transformed = P0;
  objectNormal = normalize(cross(Pt, Ps));
  vC = pulseC(uPhase - 0.11 * s_ * s_);
`;

const BODY_DEFORM = /* glsl */ `
  transformed = bellWarp(position);
  vC = pulseC(uPhase);
`;

// ------------------------------------------------------------------ shared geometry
let GEO = null;
function domeGeometry(rings, segs) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    // More rows toward the thin, mobile margin.
    const s = Math.pow(i / rings, 0.8);
    for (let j = 0; j <= segs; j++) {
      const t = j / segs;
      pos.push(s, t * Math.PI * 2, 0);
      uv.push(s, t);
    }
  }
  const w = segs + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.4, 0), 2.4);
  return g;
}

function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    vo += g.attributes.position.count; io += gi.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.4, 0), 2.4);
  return out;
}
export { mergeGeos };

function buildGeometry() {
  if (GEO) return GEO;
  const G = {};
  G.dome = domeGeometry(30, 80);
  G.domeLow = domeGeometry(12, 32);

  // Four horseshoe gonads, one in each quadrant between the oral arms, open toward the mouth.
  const gon = [];
  for (let k = 0; k < 4; k++) {
    const th = Math.PI / 4 + (k * Math.PI) / 2;
    const cx = Math.cos(th) * 0.225, cz = Math.sin(th) * 0.225;
    const pts = [];
    const gap = 0.62; // radians left open on the side facing the centre
    for (let i = 0; i <= 40; i++) {
      const a = th + Math.PI + gap / 2 + (i / 40) * (Math.PI * 2 - gap);
      const rr = 0.118 * (1 + 0.05 * Math.sin(i * 1.9));
      const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      const rho = Math.hypot(x, z);
      pts.push(new THREE.Vector3(x, ySub(rho) - 0.02 + 0.006 * Math.sin(i * 2.7), z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 72, 0.021, 7, false);
    // Ruffle the tube so it reads as a folded ribbon of tissue, not a pipe.
    const p = tube.attributes.position, n = tube.attributes.normal, u = tube.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const f = 1 + 0.4 * Math.sin(u.getX(i) * 150 + k) * Math.sin(u.getY(i) * Math.PI * 2 + 1);
      const taper = Math.sin(Math.PI * clamp(u.getX(i), 0, 1)) ** 0.35;
      const sc = 0.021 * (f * taper - 1);
      p.setXYZ(i, p.getX(i) + n.getX(i) * sc, p.getY(i) + n.getY(i) * sc * 0.6, p.getZ(i) + n.getZ(i) * sc);
    }
    gon.push(tube);
  }
  G.gonads = mergeGeos(gon);

  // Stomach: a central chamber with four pouches (each ringed by a gonad), and the short
  // manubrium that carries the mouth and the oral arms.
  const st = [];
  const centre = new THREE.SphereGeometry(1, 20, 12);
  centre.scale(0.105, 0.035, 0.105); centre.translate(0, ySub(0) - 0.03, 0);
  st.push(centre);
  for (let k = 0; k < 4; k++) {
    const th = Math.PI / 4 + (k * Math.PI) / 2;
    const pouch = new THREE.SphereGeometry(1, 18, 10);
    pouch.scale(0.1, 0.03, 0.1);
    pouch.translate(Math.cos(th) * 0.225, ySub(0.225) - 0.03, Math.sin(th) * 0.225);
    st.push(pouch);
  }
  const man = new THREE.CylinderGeometry(0.062, 0.04, 0.2, 4, 6, true);
  man.rotateY(Math.PI / 4);
  man.translate(0, ySub(0) - 0.13, 0);
  st.push(man);
  G.stomach = mergeGeos(st.map((g) => (g.index ? g : g.toNonIndexed())));

  // Eight rhopalia in the notches of the margin.
  const rh = [];
  for (let k = 0; k < 8; k++) {
    const th = (k * Math.PI) / 4;
    const body = new THREE.SphereGeometry(0.02, 10, 8);
    body.scale(1, 0.8, 1.5);
    body.rotateY(-th + Math.PI / 2);
    body.translate(Math.cos(th) * 0.925, 0.012, Math.sin(th) * 0.925);
    rh.push(body);
  }
  G.rhopalia = mergeGeos(rh);

  // Oral arms: (u along the arm, v across it, arm index).
  {
    const pos = [], uv = [], idx = [];
    const NU = 34, NV = 8;
    for (let k = 0; k < 4; k++) {
      const base = pos.length / 3;
      for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
        pos.push(i / NU, (j / NV) * 2 - 1, k);
        uv.push(i / NU, j / NV);
      }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
        const a = base + i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.6, 0), 2.6);
    G.arms = g;
  }

  // Marginal tentacles: (angle, u along it, side) with a random length each.
  const tent = (count, segs) => {
    const pos = [], uv = [], rnd = [], idx = [];
    const rand = mulberry32(4411);
    for (let k = 0; k < count; k++) {
      const th = ((k + rand() * 0.7) / count) * Math.PI * 2;
      const r = rand();
      const base = pos.length / 3;
      for (let i = 0; i <= segs; i++) for (const sd of [-1, 1]) {
        pos.push(th, i / segs, sd);
        uv.push(sd * 0.5 + 0.5, i / segs);
        rnd.push(r);
      }
      for (let i = 0; i < segs; i++) {
        const a = base + i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 1));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.4, 0), 2.4);
    return g;
  };
  G.tentacles = tent(210, 7);
  GEO = G;
  return G;
}

// ------------------------------------------------------------------ materials
function buildMaterials(uj, anatomy) {
  const common = { anatomy: true, premult: true, side: THREE.DoubleSide, vertexPars: JELLY_VERT, fragPars: FRAG_PARS };
  const M = {};
  M.bell = oceanMaterial({
    ...common, name: 'jelly-bell', vertexPars: JELLY_VERT + 'uniform float uD;', vertexDeform: DOME_DEFORM,
    uniforms: { ...uj, uD: { value: 0 }, ...anatomy.uniformsFor('bell') },
    fragSurface: /* glsl */ `
      float s = vUv.x, th = vUv.y * 6.2831853;
      float nv = abs(dot(N, V));
      float fres = pow(1.0 - nv, 2.2);
      float stri = vnoise(vec2(th * 22.0, s * 5.0));
      float warts = smoothstep(0.62, 0.9, vnoise(vec2(th * 60.0, s * 46.0) + uSeed)) * uDetail;
      albedo = vec3(0.78, 0.85, 0.98);
      transCol = vec3(0.86, 0.94, 1.0);
      alpha = 0.03 + 0.5 * fres + 0.03 * stri * s + 0.05 * warts + 0.22 * smoothstep(0.94, 1.0, s);
      trans = 1.0; spec = 0.5; gloss = 90.0;
      lit = 0.15 + 0.85 * fres + 0.2 * smoothstep(0.9, 1.0, s) + 0.1 * warts;
    `,
  });
  M.muscle = oceanMaterial({
    ...common, name: 'jelly-muscle', vertexPars: JELLY_VERT + 'uniform float uD;', vertexDeform: DOME_DEFORM,
    uniforms: { ...uj, uD: { value: 1 }, ...anatomy.uniformsFor('muscle') },
    fragSurface: /* glsl */ `
      float s = vUv.x, th = vUv.y * 6.2831853;
      float nv = abs(dot(N, V));
      float fres = pow(1.0 - nv, 2.0);
      float band = smoothstep(0.40, 0.48, s) * (1.0 - smoothstep(0.94, 0.975, s));
      // Fibres run round the bell; they thicken and brighten as they shorten.
      float f = s * 430.0 + vnoise(vec2(th * 30.0, s * 24.0)) * 5.0;
      float fib = mix(0.5, 0.5 + 0.5 * sin(f), 1.0 - smoothstep(0.7, 2.6, fwidth(f)));
      albedo = mix(vec3(0.8, 0.86, 0.96), vec3(0.98, 0.80, 0.84), band);
      float work = 0.55 + 1.1 * vC;
      alpha = 0.02 + 0.26 * fres + band * (0.05 + 0.2 * fib) * work * mix(0.35, 1.0, uDetail);
      trans = 0.9; spec = 0.25; gloss = 50.0;
      lit = alpha + 0.1 + band * 0.25 * vC;
    `,
  });
  M.canals = oceanMaterial({
    ...common, name: 'jelly-canals', vertexPars: JELLY_VERT + 'uniform float uD;', vertexDeform: DOME_DEFORM,
    uniforms: { ...uj, uD: { value: 0.82 }, ...anatomy.uniformsFor('canals') },
    fragSurface: /* glsl */ `
      float s = vUv.x, th = vUv.y * 6.2831853;
      float r = sin(s * 1.27) / 0.955;
      float sector = 0.39269908;
      float k = floor(th / sector + 0.5);
      float a = th - k * sector;
      // Canals on the four main axes and midway between them fork toward the rim; the
      // eight in between run straight.
      float branching = 1.0 - mod(k, 2.0);
      float o1 = 0.105 * smoothstep(0.5, 0.74, s), o2 = 0.045 * smoothstep(0.7, 0.93, s);
      float dB = min(abs(a), min(min(abs(a - o1 - o2), abs(a - o1 + o2)), min(abs(a + o1 - o2), abs(a + o1 + o2))));
      float dl = mix(abs(a), dB, branching) * r;
      float aa = min(fwidth(dl) * 1.2, 0.01) + 1e-5;
      float line = (1.0 - smoothstep(0.0065, 0.0065 + aa, dl)) * smoothstep(0.33, 0.37, s) * (1.0 - smoothstep(0.955, 0.965, s));
      float ring = 1.0 - smoothstep(0.007, 0.007 + min(fwidth(s) * 1.2, 0.01), abs(s - 0.955));
      float m = max(line, ring);
      albedo = vec3(0.86, 0.80, 0.97);
      alpha = m * 0.5 * mix(0.3, 1.0, uDetail);
      trans = 0.8;
      lit = alpha * 1.6;
    `,
  });
  M.gonads = oceanMaterial({
    ...common, name: 'jelly-gonads', vertexDeform: BODY_DEFORM,
    uniforms: { ...uj, ...anatomy.uniformsFor('gonads') },
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      float fr = vnoise3(vObj * 90.0);
      albedo = mix(vec3(0.84, 0.56, 0.74), vec3(0.97, 0.80, 0.90), fr);
      transCol = vec3(1.0, 0.72, 0.86);
      alpha = 0.5 + 0.3 * (1.0 - nv);
      trans = 0.9; spec = 0.2; gloss = 30.0;
      lit = alpha + 0.2;
    `,
  });
  M.stomach = oceanMaterial({
    ...common, name: 'jelly-stomach', vertexDeform: BODY_DEFORM,
    uniforms: { ...uj, ...anatomy.uniformsFor('stomach') },
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      albedo = vec3(0.88, 0.86, 0.95);
      transCol = vec3(0.95, 0.9, 1.0);
      alpha = 0.07 + 0.3 * pow(1.0 - nv, 1.6);
      trans = 1.0; spec = 0.3; gloss = 60.0;
      lit = alpha + 0.08;
    `,
  });
  M.rhopalia = oceanMaterial({
    ...common, name: 'jelly-rhopalia', vertexDeform: BODY_DEFORM,
    uniforms: { ...uj, ...anatomy.uniformsFor('rhopalia') },
    fragSurface: /* glsl */ `
      float rho = length(vObj.xz);
      // A dense crystal mass sits at the outer tip.
      float tip = smoothstep(0.928, 0.946, rho);
      albedo = mix(vec3(0.93, 0.88, 0.78), vec3(0.22, 0.16, 0.14), tip);
      alpha = mix(0.6, 0.95, tip);
      trans = 0.4; spec = 0.4; gloss = 40.0;
      lit = alpha;
    `,
  });
  M.arms = oceanMaterial({
    ...common, name: 'jelly-arms',
    uniforms: { ...uj, ...anatomy.uniformsFor('arms') },
    vertexPars: JELLY_VERT + /* glsl */ `
      vec3 armPoint(float u, float v, float k){
        float th = k * 1.5707963;
        vec3 radial = vec3(cos(th), 0.0, sin(th));
        vec3 tang = vec3(-sin(th), 0.0, cos(th));
        float c = pulseC(uPhase - 0.18 - 0.35 * u);
        float outw = 0.05 + 0.30 * sin(min(u * 2.2, 1.5708)) + 0.10 * u;
        outw *= 1.0 - 0.38 * c;
        float y = 0.07 + 0.05 * pulseC(uPhase) - 1.06 * (0.25 * u + 0.75 * u * u);
        vec3 p = radial * outw + vec3(0.0, y, 0.0);
        p += uVelObj * (0.55 * u * u);
        float roll = sin(uTime * 0.6 + k * 1.9 + u * 3.2 + uSeed) * 0.045 * u + sin(6.2832 * (u * 1.2 - uPhase)) * 0.05 * u * c;
        p += tang * roll;
        float wdt = 0.11 * (0.35 + 0.65 * sin(3.14159 * pow(u, 0.6))) * (1.0 - 0.5 * u);
        float fold = abs(v);
        float frill = sin(u * 46.0 + v * 2.0 + k) * 0.5 + sin(u * 71.0 - uTime * 1.3 + k * 2.0) * 0.5;
        p += tang * (v * wdt * 0.8);
        p += radial * (fold * wdt * 0.75 + frill * 0.022 * fold * fold);
        p.y += frill * 0.018 * fold * fold;
        return p;
      }`,
    vertexDeform: /* glsl */ `
      vec3 A0 = armPoint(position.x, position.y, position.z);
      vec3 Au = armPoint(position.x + 0.02, position.y, position.z) - A0;
      vec3 Av = armPoint(position.x, position.y + 0.06, position.z) - A0;
      transformed = A0;
      objectNormal = normalize(cross(Au, Av));
      vC = pulseC(uPhase);
    `,
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      float edge = smoothstep(0.5, 1.0, abs(vUv.y * 2.0 - 1.0));
      albedo = mix(vec3(0.83, 0.82, 0.96), vec3(0.96, 0.90, 1.0), edge);
      transCol = vec3(0.92, 0.9, 1.0);
      alpha = (0.1 + 0.3 * pow(1.0 - nv, 1.5) + 0.25 * edge) * (1.0 - smoothstep(0.9, 1.0, vUv.x));
      trans = 1.0; spec = 0.2; gloss = 40.0;
      lit = alpha + 0.1 * (1.0 - smoothstep(0.9, 1.0, vUv.x));
    `,
  });
  M.tentacles = oceanMaterial({
    ...common, name: 'jelly-tentacles',
    uniforms: { ...uj, ...anatomy.uniformsFor('tentacles') },
    vertexPars: JELLY_VERT + /* glsl */ `
      attribute float aRand;
      varying float vThin;
      vec3 tentPoint(float th, float u, float rnd){
        vec3 root = bellPoint(0.985, th, 0.6);
        vec3 radial = vec3(cos(th), 0.0, sin(th));
        vec3 tang = vec3(-sin(th), 0.0, cos(th));
        float L = 0.22 + 0.34 * rnd;
        float cNow = pulseC(uPhase - 0.11), cLag = pulseC(uPhase - 0.11 - 0.30 * u);
        vec3 p = root + vec3(0.0, -L * u, 0.0) + radial * (0.1 * u * (1.0 - u));
        p += radial * (0.30 * (cNow - cLag));          // the tip follows the rim late
        p += uVelObj * (u * u * L);
        p += tang * sin(6.2832 * (u * 1.4 - uTime * 0.31) + rnd * 40.0) * 0.022 * u;
        p += radial * sin(6.2832 * (u * 1.1 - uTime * 0.23) + rnd * 17.0) * 0.018 * u;
        return p;
      }`,
    vertexDeform: /* glsl */ `
      vec3 T0 = tentPoint(position.x, position.y, aRand);
      vec3 T1 = tentPoint(position.x, position.y + 0.06, aRand);
      vec3 toCam = uCamObj - T0;
      vec3 sideV = normalize(cross(normalize(T1 - T0), toCam));
      float wTrue = 0.0045 * (1.0 - 0.6 * position.y);
      // Never thinner than about a pixel and a half: thin threads dim instead of breaking up.
      float wUse = max(wTrue, uPxAngle * length(toCam) * 0.75);
      vThin = clamp(wTrue / wUse, 0.0, 1.0);
      transformed = T0 + sideV * position.z * wUse;
      objectNormal = normalize(toCam);
      vC = pulseC(uPhase);
    `,
    fragPars: FRAG_PARS + 'varying float vThin;',
    fragSurface: /* glsl */ `
      albedo = vec3(0.80, 0.78, 0.92);
      transCol = vec3(1.0);
      float fade = mix(0.5, 1.0, vThin);
      float across = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 3.0);
      alpha = 0.7 * fade * across * (1.0 - 0.45 * smoothstep(0.55, 1.0, vUv.y));
      trans = 0.7;
      lit = alpha * 0.55;
    `,
  });
  return M;
}

const STRUCTURES = [
  ['bell', { name: 'Bell', layer: 0.14, focus: [0, 0.3, 0], view: 2.6, note: 'The outer skin of the bell, over a thick layer of springy jelly (mesoglea). The jelly stores the energy of each contraction and reopens the bell without muscle.' }],
  ['tentacles', { name: 'Marginal tentacles', layer: 0.26, focus: [0, -0.22, 0], view: 2.5, el: -0.12, note: 'A fringe of fine tentacles. Water swept past the margin on each pulse carries prey onto them and onto the mucus of the bell.' }],
  ['arms', { name: 'Oral arms', layer: 0.38, focus: [0, -0.42, 0], view: 2.1, el: 0.05, note: 'Four frilled arms round the mouth. They gather food passed down from the bell and carry it up to the stomach.' }],
  ['muscle', { name: 'Swimming muscle', layer: 0.52, focus: [0, 0.04, 0], view: 2.3, el: -0.32, note: 'A sheet of muscle fibres one cell thick, running round the underside of the bell. Shortening it closes the bell; nothing but the elastic jelly opens it again.' }],
  ['canals', { name: 'Canal system', layer: 0.66, focus: [0, 0.16, 0], view: 2.3, el: 0.85, note: 'Canals carry digested food from the stomach out to a ring canal at the margin. In Aurelia, eight run straight and eight fork repeatedly.', illustrative: 'Fork positions are schematic.' }],
  ['gonads', { name: 'Gonads', layer: 0.8, focus: [0, 0.2, 0], view: 1.25, el: 0.95, note: 'Four horseshoes of reproductive tissue, the pattern that makes a moon jelly recognisable from above.' }],
  ['stomach', { name: 'Stomach and mouth', layer: 0.92, focus: [0, 0.1, 0], view: 1.15, el: 0.55, note: 'A central stomach with four pouches opens through a short tube (the manubrium) to the mouth.' }],
  ['rhopalia', { name: 'Rhopalia', layer: 1.12, focus: [0.925, 0.012, 0], view: 0.5, el: 0.3, note: 'Eight small sense organs in notches of the margin. Each holds a dense crystal mass that tells the animal which way is down, and pacemaker nerve cells that set the rhythm of the pulse.' }],
];

// ------------------------------------------------------------------ the animal
export class Jelly extends Animal {
  constructor(id, seed, pos, opts = {}) {
    super(id, SPECIES.moonjelly);
    const rand = mulberry32(seed);
    this.rand = rand;
    this.scale = opts.size ?? lerp(0.1, 0.19, rand());
    this.radius = this.scale * 1.05;
    this.pos.set(pos[0], pos[1], pos[2]);
    this.home = new THREE.Vector3(pos[0], pos[1], pos[2]);
    this.homeR = opts.range ?? 9;
    this.band = opts.band ?? [-13, -3.2]; // preferred depth band (y)
    this.axis = new THREE.Vector3(rand() - 0.5, 1.6, rand() - 0.5).normalize();
    this.wantAxis = this.axis.clone();
    this.phase = 1; this.pulseDur = 1.55; this.gap = rand() * 2; this.pulseId = 0;
    this.mode = 'swim'; this.modeT = 10 + rand() * 40;
    this.disturbed = 0;
    this.wander = rand() * 100;
    this.kick = 0.05 * (this.scale / 0.15);
    this.activeRange = 70; this.drawRange = 60; this.pickRange = 40;
    this.velObj = new THREE.Vector3();

    const G = buildGeometry();
    this.anatomy = new Anatomy();
    for (const [sid, info] of STRUCTURES) this.anatomy.add(sid, info);
    this.anatomy.setCutNormal(0, 0, 1, 0);
    this.uj = {
      uPhase: { value: 1 }, uVelObj: { value: this.velObj }, uCamObj: { value: new THREE.Vector3(0, 0, 5) },
      uSeed: { value: rand() * 50 }, uMetres: { value: this.scale },
    };
    const M = (this.materials = buildMaterials(this.uj, this.anatomy));
    const group = (this.object = new THREE.Group());
    const d = 0.002; // tiny offsets so the layers draw back to front from either side
    const mk = (geo, mat, order, fine) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.y = order * d;
      m.userData.fine = fine;
      group.add(m);
      return m;
    };
    this.parts = {
      bell: mk(G.dome, M.bell, 4, false),
      canals: mk(G.dome, M.canals, 3, true),
      stomach: mk(G.stomach, M.stomach, 2, true),
      gonads: mk(G.gonads, M.gonads, 1, false),
      muscle: mk(G.dome, M.muscle, 0, true),
      rhopalia: mk(G.rhopalia, M.rhopalia, -1, true),
      tentacles: mk(G.tentacles, M.tentacles, -2, false),
      arms: mk(G.arms, M.arms, -3, false),
    };
    group.scale.setScalar(this.scale);
    this.fine = 0;
  }

  focusPoint(out) { return out.copy(this.pos).addScaledVector(this.axis, 0.12 * this.scale); }

  /** Where a structure sits right now, in body units: the bell carries its organs with it. */
  structureFocus(st, out) {
    out.set(st.focus[0], st.focus[1], st.focus[2]);
    const s = Math.min(Math.hypot(out.x, out.z), 1.3);
    const c = pulseC(this.phase - 0.11 * s * s);
    const k = 1 - c * 0.3 * Math.pow(Math.min(s, 1), 1.5);
    out.x *= k; out.z *= k; out.y += c * (0.05 - 0.27 * s * s);
    return out;
  }

  heading() {
    const h = Math.hypot(this.axis.x, this.axis.z);
    if (h > 0.35) this._yaw = Math.atan2(this.axis.x, this.axis.z);
    return this._yaw;
  }

  doing() {
    if (this.controlled) return this.phase < 1 ? 'pulsing' : 'coasting';
    if (this.disturbed > 0) return 'rocked by passing water';
    return this.mode === 'rest' ? 'resting between pulses' : 'swimming and feeding';
  }

  startPulse(strength = 1) {
    this.phase = 0; this.pulseId++;
    this.pulseStrength = strength;
    this.pulseDur = lerp(1.7, 1.4, clamp(strength - 0.6, 0, 1));
  }

  update(dt, world) {
    const t = world.clock.time;
    // -- decide what to do
    if (!this.controlled) {
      this.modeT -= dt;
      if (this.modeT <= 0) {
        this.mode = this.mode === 'swim' ? 'rest' : 'swim';
        this.modeT = this.mode === 'swim' ? 25 + this.rand() * 50 : 8 + this.rand() * 16;
      }
      // Respond to water pushed by a fast visitor close by.
      const vp = world.visitor;
      if (vp && !vp.quiet && vp.speed > 1.0) {
        const dd = v1.subVectors(this.pos, vp.pos);
        const d = dd.length();
        if (d < 1.8) {
          const push = (1 - d / 1.8) * Math.min(vp.speed, 6) * 0.05;
          this.vel.addScaledVector(dd.multiplyScalar(1 / Math.max(d, 0.05)), push * dt * 6);
          this.disturbed = 4;
          this.wantAxis.addScaledVector(dd, 0.6).normalize();
        }
      }
      if (this.disturbed > 0) this.disturbed -= dt;
      // Stay in the sunlit band, near home, clear of the seabed.
      this.wander += dt * 0.05;
      const wx = Math.sin(this.wander * 2.3 + this.uj.uSeed.value), wz = Math.cos(this.wander * 1.7 + this.uj.uSeed.value * 1.3);
      v2.set(wx * 0.35, 1, wz * 0.35);
      const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z;
      const hd = Math.hypot(hx, hz);
      if (hd > this.homeR) v2.x += (hx / hd) * 0.9, v2.z += (hz / hd) * 0.9;
      const floor = floorY(this.pos.x, this.pos.z);
      const top = this.band[1], bot = Math.max(this.band[0], floor + 1.6);
      if (this.pos.y > top) v2.y = -0.25; else if (this.pos.y > top - 1.5) v2.y = 0.15;
      if (this.pos.y < bot) v2.y = 1.6;
      if (this.disturbed <= 0) this.wantAxis.lerp(v2.normalize(), 1 - Math.exp(-dt * 0.5)).normalize();
      this.gap -= dt;
      if (this.phase >= 1 && this.gap <= 0) {
        this.startPulse(this.disturbed > 0 ? 1.15 : this.mode === 'rest' ? 0.7 : 0.9 + this.rand() * 0.2);
        const deep = this.pos.y < bot + 1;
        this.gap = this.pulseDur + (this.disturbed > 0 ? 0.15 : this.mode === 'rest' && !deep ? 2.2 + this.rand() * 4 : 0.35 + this.rand() * 0.7);
      }
    }
    // -- turn the bell
    const ang = this.axis.angleTo(this.wantAxis);
    if (ang > 1e-3) {
      const rate = (this.controlled ? 0.9 : 0.22) * (0.4 + 0.6 * pulseC(this.phase));
      q1.setFromUnitVectors(this.axis, this.wantAxis);
      const f = Math.min(1, (rate * dt) / ang);
      this.axis.applyQuaternion(new THREE.Quaternion().slerp(q1, f)).normalize();
    }
    // -- pulse and thrust
    if (this.phase < 1) {
      const p0 = this.phase;
      this.phase = Math.min(1, this.phase + dt / this.pulseDur);
      const dc = pulseC(this.phase - 0.05) - pulseC(p0 - 0.05);
      const k = this.kick * (this.pulseStrength ?? 1) * (this.controlled ? 1.5 : 1);
      if (dc > 0) this.vel.addScaledVector(this.axis, dc * k);
      // The refilling bell forms a vortex ring under itself that pushes once more for free:
      // about 30% extra distance per cycle (Gemmell et al. 2013).
      const r0 = smoothstep(0.52, 0.66, p0) * (1 - smoothstep(0.78, 0.92, p0));
      this.vel.addScaledVector(this.axis, (r0 * k * 0.3 * dt) / (0.27 * this.pulseDur));
    }
    this.vel.multiplyScalar(Math.exp(-dt * 0.8));
    this.vel.y -= 0.0035 * dt; // a little denser than seawater
    swellVel(this.pos.x, this.pos.y, this.pos.z, t, v3);
    this.pos.addScaledVector(this.vel, dt).addScaledVector(v3, dt);
    const fl = floorY(this.pos.x, this.pos.z) + 0.5;
    if (this.pos.y < fl) { this.pos.y = fl; this.vel.y = Math.max(0, this.vel.y); }
    if (this.pos.y > -0.6) { this.pos.y = -0.6; this.vel.y = Math.min(0, this.vel.y); }
    this.quat.setFromUnitVectors(UP, this.axis);
    // Water moving past the body, in body radii per second, smoothed so the arms trail softly.
    v1.copy(this.vel).multiplyScalar(-1 / this.scale).applyQuaternion(q1.copy(this.quat).invert());
    v1.y -= 0.05;
    if (v1.lengthSq() > 1.44) v1.setLength(1.2);
    this.velObj.lerp(v1, 1 - Math.exp(-dt * 1.6));
    this.anatomy.update(dt);
  }

  updateFar(dt, world) {
    // Out of sight: keep the rhythm and the drift, skip the fine motion.
    this.update(dt, world);
  }

  render(world, camera) {
    const o = this.object;
    o.position.copy(this.pos);
    o.quaternion.copy(this.quat);
    this.uj.uPhase.value = this.phase;
    v1.copy(camera.position).sub(this.pos).applyQuaternion(q1.copy(this.quat).invert()).multiplyScalar(1 / this.scale);
    this.uj.uCamObj.value.copy(v1);
    // Fine structure fades in on approach; nothing pops.
    const dist = v1.length() * this.scale;
    const want = this.watched ? 1 : 1 - smoothstep(3.5, 7, dist);
    this.fine = damp(this.fine, want, 5, world.realDt ?? 0.016);
    this.anatomy.detail = this.fine;
    if (world.realDt && world.clock.paused) this.anatomy.update(world.realDt);
    const showFine = this.fine > 0.01;
    for (const k in this.parts) {
      const m = this.parts[k];
      if (m.userData.fine && m.visible !== showFine) m.visible = showFine;
    }
    const lod = dist > 14 && !this.watched ? GEO.domeLow : GEO.dome;
    if (this.parts.bell.geometry !== lod) this.parts.bell.geometry = lod;
    if (this.watched && world.flow) world.flow.follow(this);
  }

  // -- inhabiting
  actions() {
    return [{ id: 'pulse', label: 'Pulse', key: 'action1', hold: true }];
  }
  controlHint() { return 'Tilt the bell with the movement keys. Stop pulsing to coast.'; }
  act(id) {
    if (id === 'pulse' && this.phase > 0.82) this.startPulse(1.1);
  }
  control(input, dt, world, camYaw) {
    const m = input.move(v1);
    if (m.lengthSq() > 0) {
      const cy = Math.cos(camYaw), sy = Math.sin(camYaw);
      v2.set(-sy * m.z + cy * m.x, m.y, -cy * m.z - sy * m.x);
      this.wantAxis.copy(v2.normalize()).lerp(this.axis, 0.25).normalize();
    } else this.wantAxis.copy(this.axis);
    if (input.held('action1') && this.phase >= 1) this.startPulse(1.1);
  }
  demos(world) {
    return [
      { id: 'slowpulse', label: 'Slow one pulse' },
      { id: 'flow', label: 'Trace the flow', on: !!world.flow?.trace },
    ];
  }
  demo(id, world) {
    if (id === 'flow' && world.flow) world.flow.trace = !world.flow.trace;
    if (id === 'slowpulse') {
      // One contraction at a tenth of the speed; the app returns time to its previous pace afterwards.
      if (world.flow) world.flow.trace = true;
      this.startPulse(1.05);
      if (!this.controlled) this.gap = this.pulseDur + 0.4;
      world.slowFor?.(this.pulseDur + 0.6, 0.15);
    }
  }
  onInhabit() { this.gap = Infinity; this.disturbed = 0; }
  onRelease() { this.gap = 0.6 + this.rand(); this.wantAxis.copy(this.axis); }

  save() {
    return [this.pos.x, this.pos.y, this.pos.z, this.vel.x, this.vel.y, this.vel.z, this.axis.x, this.axis.y, this.axis.z, this.phase, Math.min(this.gap, 9), this.mode === 'rest' ? 1 : 0, this.modeT];
  }
  load(a) {
    if (!Array.isArray(a) || a.length < 13 || !a.every(Number.isFinite)) return;
    this.pos.set(a[0], a[1], a[2]); this.vel.set(a[3], a[4], a[5]);
    this.axis.set(a[6], a[7], a[8]).normalize(); this.wantAxis.copy(this.axis);
    this.phase = clamp(a[9], 0, 1); this.gap = a[10]; this.mode = a[11] ? 'rest' : 'swim'; this.modeT = a[12];
    this.quat.setFromUnitVectors(UP, this.axis);
  }
}

// ------------------------------------------------------------------ flow tracer
// Motes of water near the bell, carried by a simple model of the two vortex rings a moon
// jelly makes on every pulse: a starting ring shed into the wake as the bell closes, and a
// stopping ring of opposite spin that forms under the bell as it reopens (Dabiri et al. 2005;
// Gemmell et al. 2013). The motion is a kinematic reconstruction, not a fluid simulation.
const N_FLOW = 720;
export class FlowTracer {
  constructor(scene) {
    this.target = null;
    this.anchor = new THREE.Vector3();
    this.p = new Float32Array(N_FLOW * 3);
    this.v = new Float32Array(N_FLOW * 3);
    this.age = new Float32Array(N_FLOW);
    this.life = new Float32Array(N_FLOW);
    this.rings = [];
    this.level = 0; // overall visibility
    this.trace = false; // streaks on: the visitor asked to trace the flow
    this.traceLevel = 0;
    this.lastPulse = -1; this.lastPhase = 1; this.idle = 0;
    this.rand = mulberry32(991);
    const uniforms = { ...U, uPx: { value: 800 }, uLevel: { value: 0 }, uTrace: { value: 0 }, uSizeM: { value: 0.0022 } };
    this.uniforms = uniforms;
    const pg = new THREE.BufferGeometry();
    this.pAttr = new THREE.BufferAttribute(new Float32Array(N_FLOW * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.fAttr = new THREE.BufferAttribute(new Float32Array(N_FLOW), 1).setUsage(THREE.DynamicDrawUsage);
    pg.setAttribute('position', this.pAttr); pg.setAttribute('aFade', this.fAttr);
    pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);
    const head = /* glsl */ `${GLSL_UNIFORMS}
      attribute float aFade; uniform float uPx, uLevel, uTrace, uSizeM; varying float vA;`;
    this.points = new THREE.Points(pg, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: head + /* glsl */ `
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = max(-mv.z, 0.02);
          float px = uSizeM * (1.0 + uTrace) * uPx / dist;
          float cp = clamp(px, 1.5, 12.0);
          vA = aFade * uLevel * min(1.0, 0.3 + px * px / (cp * cp)) * smoothstep(0.03, 0.12, dist);
          gl_PointSize = cp;
        }`,
      fragmentShader: /* glsl */ `${GLSL_UNIFORMS}
        uniform float uTrace; varying float vA;
        void main(){
          vec2 q = gl_PointCoord - 0.5;
          float disc = exp(-dot(q, q) * 14.0);
          vec3 col = mix(uAmb * 2.2 + 0.015, vec3(0.62, 0.9, 1.0) * (uAmb.g * 2.4 + 0.1), uTrace);
          gl_FragColor = vec4(col, vA * disc * (0.5 + 0.4 * uTrace));
        }`,
    }));
    const lg = new THREE.BufferGeometry();
    this.lAttr = new THREE.BufferAttribute(new Float32Array(N_FLOW * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.lfAttr = new THREE.BufferAttribute(new Float32Array(N_FLOW * 2), 1).setUsage(THREE.DynamicDrawUsage);
    lg.setAttribute('position', this.lAttr); lg.setAttribute('aFade', this.lfAttr);
    lg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);
    this.lines = new THREE.LineSegments(lg, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: head + /* glsl */ `
        void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vA = aFade * uLevel * uTrace; }`,
      fragmentShader: /* glsl */ `${GLSL_UNIFORMS}
        varying float vA;
        void main(){ gl_FragColor = vec4(vec3(0.6, 0.88, 1.0) * (uAmb.g * 2.2 + 0.1), vA * 0.55); }`,
    }));
    this.object = new THREE.Group();
    this.object.add(this.points, this.lines);
    this.object.visible = false;
    this.object.renderOrder = 6;
    scene.add(this.object);
  }

  follow(jelly) {
    this.idle = 0;
    if (this.target === jelly) return;
    this.target = jelly;
    this.anchor.copy(jelly.pos);
    this.object.position.copy(this.anchor);
    this.rings.length = 0;
    this.lastPulse = jelly.pulseId; this.lastPhase = jelly.phase;
    for (let i = 0; i < N_FLOW; i++) this._spawn(i, jelly, true);
  }

  _spawn(i, j, anywhere) {
    const r = this.rand, R = j.scale;
    // Seed motes round and under the bell, in the animal's frame.
    const a = r() * Math.PI * 2, rho = Math.sqrt(r()) * 1.7;
    const y = lerp(-1.6, 0.75, r());
    v1.set(Math.cos(a) * rho, y, Math.sin(a) * rho).multiplyScalar(R).applyQuaternion(j.quat).add(j.pos).sub(this.anchor);
    this.p[i * 3] = v1.x; this.p[i * 3 + 1] = v1.y; this.p[i * 3 + 2] = v1.z;
    this.v[i * 3] = this.v[i * 3 + 1] = this.v[i * 3 + 2] = 0;
    this.life[i] = 5 + r() * 9;
    this.age[i] = anywhere ? r() * this.life[i] : 0;
  }

  /** dt: simulated seconds; realDt: wall seconds (for fades). */
  update(dt, realDt, camera, viewportH) {
    const j = this.target;
    this.idle += realDt;
    const on = j && j.alive && this.idle < 0.5;
    this.level = damp(this.level, on ? 1 : 0, on ? 2.5 : 3.5, realDt);
    this.traceLevel = damp(this.traceLevel, this.trace && on ? 1 : 0, 3, realDt);
    if (!j || this.level < 0.004) { this.object.visible = false; if (!on) this.target = null; return; }
    this.object.visible = true;
    const u = this.uniforms;
    u.uLevel.value = this.level; u.uTrace.value = this.traceLevel;
    u.uPx.value = viewportH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    const R = j.scale;
    // -- vortex rings
    if (j.pulseId !== this.lastPulse) {
      this.lastPulse = j.pulseId;
      // Starting ring: left behind in the wake, in world space.
      this.rings.push({ kind: 0, c: j.pos.clone().sub(this.anchor), n: j.axis.clone(), r: 0.82 * R, g: 0, gMax: 0.46 * R * R * (j.pulseStrength ?? 1), age: 0, vel: j.vel.clone() });
    }
    if (this.lastPhase < 0.3 && j.phase >= 0.3 && j.phase < 1) {
      // Stopping ring: forms inside the reopening bell and stays with it.
      this.rings.push({ kind: 1, y: -0.02, r: 0.78 * R, g: 0, gMax: -0.3 * R * R * (j.pulseStrength ?? 1), age: 0 });
    }
    this.lastPhase = j.phase;
    for (let k = this.rings.length - 1; k >= 0; k--) {
      const rg = this.rings[k];
      rg.age += dt;
      if (rg.kind === 0) {
        rg.g = rg.gMax * smoothstep(0, 0.35, rg.age) * Math.exp(-rg.age / 2.4);
        // The ring travels down the wake under its own induction, slowing as it spreads.
        rg.c.addScaledVector(rg.n, -0.62 * R * Math.exp(-rg.age / 1.6) * dt).addScaledVector(rg.vel, dt * Math.exp(-rg.age));
        rg.r += 0.05 * R * dt;
        if (rg.age > 8) this.rings.splice(k, 1);
      } else {
        rg.g = rg.gMax * smoothstep(0, 0.45, rg.age) * Math.exp(-rg.age / 1.5);
        rg.y = lerp(-0.02, 0.1, smoothstep(0, 1.1, rg.age));
        rg.r = lerp(0.78, 0.5, smoothstep(0, 1.3, rg.age)) * R;
        if (rg.age > 5) this.rings.splice(k, 1);
      }
    }
    // -- motes
    const P = this.p, V = this.v;
    const jx = j.pos.x - this.anchor.x, jy = j.pos.y - this.anchor.y, jz = j.pos.z - this.anchor.z;
    const ax = j.axis.x, ay = j.axis.y, az = j.axis.z;
    const c = pulseC(j.phase);
    const eps2 = (0.2 * R) ** 2;
    const pa = this.pAttr.array, fa = this.fAttr.array, la = this.lAttr.array, lf = this.lfAttr.array;
    const streak = 0.5;
    for (let i = 0; i < N_FLOW; i++) {
      const o = i * 3;
      let x = P[o], y = P[o + 1], z = P[o + 2];
      this.age[i] += dt;
      let dx = x - jx, dy = y - jy, dz = z - jz;
      if (this.age[i] > this.life[i] || dx * dx + dy * dy + dz * dz > (3.4 * R) ** 2) {
        this._spawn(i, j, false);
        x = P[o]; y = P[o + 1]; z = P[o + 2];
        dx = x - jx; dy = y - jy; dz = z - jz;
      }
      let ux = 0, uy = 0, uz = 0;
      if (dt > 0) {
        for (let k = 0; k < this.rings.length; k++) {
          const rg = this.rings[k];
          let cx, cy, cz, nx, ny, nz;
          if (rg.kind === 0) { cx = rg.c.x; cy = rg.c.y; cz = rg.c.z; nx = rg.n.x; ny = rg.n.y; nz = rg.n.z; }
          else { nx = ax; ny = ay; nz = az; cx = jx + ax * rg.y * R; cy = jy + ay * rg.y * R; cz = jz + az * rg.y * R; }
          const rx = x - cx, ry = y - cy, rz = z - cz;
          const yy = rx * nx + ry * ny + rz * nz;
          let ex = rx - nx * yy, ey = ry - ny * yy, ez = rz - nz * yy;
          const rr = Math.hypot(ex, ey, ez);
          if (rr > 1e-5) { ex /= rr; ey /= rr; ez /= rr; }
          const a = rr - rg.r, b = rr + rg.r;
          const d1 = a * a + yy * yy + eps2, d2 = b * b + yy * yy + eps2;
          const g = rg.g / (2 * Math.PI);
          const ur = g * (-yy / d1 + yy / d2), ua = g * (a / d1 - b / d2);
          ux += ex * ur + nx * ua; uy += ey * ur + ny * ua; uz += ez * ur + nz * ua;
        }
        // Blend toward the water's velocity: motes have a little inertia.
        const kk = 1 - Math.exp(-dt * 9);
        V[o] += (ux - V[o]) * kk; V[o + 1] += (uy - V[o + 1]) * kk; V[o + 2] += (uz - V[o + 2]) * kk;
        x += V[o] * dt; y += V[o + 1] * dt; z += V[o + 2] * dt;
        // Keep motes out of the tissue: slide them under or over the bell.
        dx = x - jx; dy = y - jy; dz = z - jz;
        const h = (dx * ax + dy * ay + dz * az) / R;
        let px = dx - ax * h * R, py = dy - ay * h * R, pz = dz - az * h * R;
        const rho = Math.hypot(px, py, pz) / R;
        const rim = 1 - 0.3 * c;
        if (rho < rim) {
          const rr0 = Math.min(rho / (1 - 0.3 * c * Math.pow(rho, 1.5)), 1);
          const shift = c * (0.05 - 0.27 * rr0 * rr0);
          const top = yEx(rr0) + shift + 0.03, bot = ySub(rr0) + shift - 0.03;
          if (h < top && h > bot) {
            const nh = h > (top + bot) / 2 ? top : bot;
            x += ax * (nh - h) * R; y += ay * (nh - h) * R; z += az * (nh - h) * R;
          }
        }
        P[o] = x; P[o + 1] = y; P[o + 2] = z;
      }
      const fade = smoothstep(0, 0.8, this.age[i]) * (1 - smoothstep(this.life[i] - 1.2, this.life[i], this.age[i]));
      pa[o] = x; pa[o + 1] = y; pa[o + 2] = z;
      fa[i] = fade;
      const l = i * 6;
      la[l] = x; la[l + 1] = y; la[l + 2] = z;
      la[l + 3] = x - V[o] * streak; la[l + 4] = y - V[o + 1] * streak; la[l + 5] = z - V[o + 2] * streak;
      const sp = Math.hypot(V[o], V[o + 1], V[o + 2]) / R;
      lf[i * 2] = fade * Math.min(1, sp * 6); lf[i * 2 + 1] = 0;
    }
    this.pAttr.needsUpdate = true; this.fAttr.needsUpdate = true;
    this.lines.visible = this.traceLevel > 0.01;
    if (this.lines.visible) { this.lAttr.needsUpdate = true; this.lfAttr.needsUpdate = true; }
  }
}
