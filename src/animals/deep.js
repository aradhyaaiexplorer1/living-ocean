// Two animals of the midnight zone, where nothing is lit except by the visitor's lamp:
// a giant siphonophore (an apolemiid colony tens of metres long) and the crown jelly Atolla.
// Both are dark by default. The only light either makes is Atolla's alarm.

import * as THREE from 'three';
import { Animal } from './base.js';
import { SPECIES } from './species.js';
import { oceanMaterial } from '../core/shading.js';
import { mulberry32, clamp, lerp, damp, smoothstep } from '../core/rng.js';

const UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const TAU = Math.PI * 2;

function shareGeometry(base) {
  // Per-animal geometry that reuses the shared vertex buffers and adds its own instance data.
  const g = new THREE.BufferGeometry();
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  g.setIndex(base.index);
  g.boundingSphere = base.boundingSphere;
  return g;
}

// ====================================================================== siphonophore
const N_NODE = 150;      // stem nodes simulated on the CPU
const SUB = 3;           // ribbon points drawn per stem segment
const NECTO = 0.52;      // metres of stem that carry the swimming bells
const N_BELL = 16;
const POLYPS = 9;        // feeding polyps in one group; each has one tentacle
const T_SEG = 12;
const COIL_R = 0.065;    // radius of the coil a contracted stretch of stem winds into (m)
const SHORTEN = 0.4;     // how far a fully contracted segment shortens
const CRUISE = 0.11;     // m/s. Illustrative: no swimming speed is on the fact sheet.

let SG = null;
function siphGeometry() {
  if (SG) return SG;
  const rand = mulberry32(7719);
  const far = new THREE.Sphere(new THREE.Vector3(), 1e4);

  // One swimming bell: a lathe profile that runs up the outer wall, over the rim and back
  // down the wall of the swimming cavity. Attached at the origin, opening toward +y.
  const prof = [
    [0, 0], [0.2, 0.015], [0.36, 0.1], [0.46, 0.25], [0.5, 0.45], [0.47, 0.66], [0.4, 0.86], [0.34, 0.97], [0.3, 1],
    [0.27, 0.975], [0.33, 0.82], [0.38, 0.6], [0.37, 0.4], [0.28, 0.24], [0.14, 0.16], [0, 0.14],
  ];
  const bell = (() => {
    const RS = 14, pos = [], nor = [], uv = [], inn = [], idx = [];
    for (let i = 0; i < prof.length; i++) {
      const a = prof[Math.max(i - 1, 0)], b = prof[Math.min(i + 1, prof.length - 1)];
      let nr = b[1] - a[1], ny = -(b[0] - a[0]);
      const nl = Math.hypot(nr, ny) || 1; nr /= nl; ny /= nl;
      for (let j = 0; j <= RS; j++) {
        const th = (j / RS) * TAU, cs = Math.cos(th), sn = Math.sin(th);
        pos.push(prof[i][0] * cs, prof[i][1], prof[i][0] * sn);
        nor.push(nr * cs, ny, nr * sn);
        uv.push(j / RS, i / (prof.length - 1));
        inn.push(i > 8 ? 1 : 0);
      }
    }
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < RS; j++) {
      const a = i * (RS + 1) + j, b = a + 1, c = a + RS + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aIn', new THREE.Float32BufferAttribute(inn, 1));
    g.setIndex(idx);
    g.boundingSphere = far;
    return g;
  })();

  // One group of feeding polyps round the stem (stem along z, head toward +z), and the
  // tentacle that leaves the base of each.
  const pos = [], nor = [], uv = [], base = [], rnd = [], idx = [];
  const tpos = [], tuv = [], trnd = [], tidx = [];
  const shape = [[0, 0.26], [0.14, 0.42], [0.36, 1], [0.62, 0.9], [0.86, 0.46], [1, 0.58]];
  const RS = 8;
  for (let p = 0; p < POLYPS; p++) {
    const ang = ((p + rand() * 0.8) / POLYPS) * TAU;
    const lean = -0.4 + rand() * 0.9;
    const len = lerp(0.045, 0.09, rand()), rmax = len * lerp(0.15, 0.21, rand());
    const bx = Math.cos(ang) * 0.011, by = Math.sin(ang) * 0.011, bz = (rand() - 0.5) * 0.07;
    const ax = Math.cos(ang) * Math.cos(lean), ay = Math.sin(ang) * Math.cos(lean), az = -Math.sin(lean);
    // Two directions across the polyp.
    let ex = -Math.sin(ang), ey = Math.cos(ang), ez = 0;
    const fx = ay * ez - az * ey, fy = az * ex - ax * ez, fz = ax * ey - ay * ex;
    const r = rand();
    const v0 = pos.length / 3;
    for (let i = 0; i < shape.length; i++) {
      const sa = shape[Math.max(i - 1, 0)], sb = shape[Math.min(i + 1, shape.length - 1)];
      const dv = (sb[0] - sa[0]) * len, dr = (sb[1] - sa[1]) * rmax;
      for (let j = 0; j <= RS; j++) {
        const th = (j / RS) * TAU, cs = Math.cos(th), sn = Math.sin(th);
        const rx = ex * cs + fx * sn, ry = ey * cs + fy * sn, rz = ez * cs + fz * sn;
        const rr = shape[i][1] * rmax, al = shape[i][0] * len;
        pos.push(bx + ax * al + rx * rr, by + ay * al + ry * rr, bz + az * al + rz * rr);
        let nx = rx * dv - ax * dr, ny = ry * dv - ay * dr, nz = rz * dv - az * dr;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nor.push(nx / nl, ny / nl, nz / nl);
        uv.push(j / RS, shape[i][0]);
        base.push(bx, by, bz);
        rnd.push(r);
      }
    }
    for (let i = 0; i < shape.length - 1; i++) for (let j = 0; j < RS; j++) {
      const a = v0 + i * (RS + 1) + j, b = a + 1, c = a + RS + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const t0 = tpos.length / 3, r1 = rand(), r2 = rand();
    for (let i = 0; i <= T_SEG; i++) for (let sd = 0; sd < 2; sd++) {
      tpos.push(bx, by, bz);
      tuv.push(sd, i / T_SEG);
      trnd.push(r1, r2);
    }
    for (let i = 0; i < T_SEG; i++) {
      const a = t0 + i * 2;
      tidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const polyps = new THREE.BufferGeometry();
  polyps.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  polyps.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  polyps.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  polyps.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 3));
  polyps.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 1));
  polyps.setIndex(idx);
  polyps.boundingSphere = far;
  const tentacles = new THREE.BufferGeometry();
  tentacles.setAttribute('position', new THREE.Float32BufferAttribute(tpos, 3));
  tentacles.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(tpos.length), 3));
  tentacles.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2));
  tentacles.setAttribute('aRand', new THREE.Float32BufferAttribute(trnd, 2));
  tentacles.setIndex(tidx);
  tentacles.boundingSphere = far;
  return (SG = { bell, polyps, tentacles, far });
}

const SIPH_PARS = /* glsl */ `
uniform vec3 uCamObj;   // camera relative to the colony's anchor, world axes
`;

function siphMaterials(us) {
  const common = { premult: true, side: THREE.DoubleSide, uniforms: us };
  const M = {};
  M.stem = oceanMaterial({
    ...common, name: 'siph-stem',
    vertexPars: SIPH_PARS + /* glsl */ `
      attribute vec4 aTan;   // xyz: direction along the stem; w: radius (m)
      varying vec3 vSide;
      varying float vThin;`,
    vertexDeform: /* glsl */ `
      vec3 toCam = uCamObj - position;
      vec3 sideV = normalize(cross(aTan.xyz, toCam));
      // Never thinner than about a pixel and a half: a distant stem dims instead of breaking up.
      float wUse = max(aTan.w, uPxAngle * length(toCam) * 0.75);
      vThin = aTan.w / wUse;
      transformed = position + sideV * (uv.x * 2.0 - 1.0) * wUse;
      objectNormal = normalize(toCam);
      vSide = sideV;
    `,
    fragPars: 'varying vec3 vSide; varying float vThin;',
    fragSurface: /* glsl */ `
      // Clamped: multisampling can sample a little past the ribbon's edge.
      float x = clamp(vUv.x * 2.0 - 1.0, -1.0, 1.0);
      // The ribbon faces the camera; shade it as the round cord it stands for.
      N = normalize(normalize(vNrm) * sqrt(1.0 - x * x) + normalize(vSide) * x);
      float x2 = x * x;
      albedo = vec3(0.82, 0.85, 0.92);
      transCol = vec3(0.94, 0.97, 1.0);
      alpha = (0.5 + 0.35 * x2) * (1.0 - x2 * x2 * x2) * mix(0.4, 1.0, clamp(vThin, 0.0, 1.0));
      trans = 0.8; spec = 0.2; gloss = 40.0;
      lit = alpha * (0.24 + 0.1 * x2);
    `,
  });
  M.bells = oceanMaterial({
    ...common, name: 'siph-bells',
    vertexPars: SIPH_PARS + /* glsl */ `
      attribute float aIn;    // 1 on the wall of the swimming cavity
      attribute vec2 aBell;   // place in the firing order, random
      uniform float uBeat;
      uniform float uStroke;
      varying float vIn;
      varying float vC;
      float pulseB(float ph){ return smoothstep(0.0, 0.25, ph) * (1.0 - smoothstep(0.3, 0.8, ph)); }`,
    vertexDeform: /* glsl */ `
      // The cavity wall squeezes; the outer jelly barely moves.
      vC = pulseB(fract(uBeat - aBell.x)) * uStroke;
      transformed.xz *= 1.0 - vC * mix(0.08, 0.34, aIn) * smoothstep(0.05, 0.6, position.y);
      vIn = aIn;
    `,
    fragPars: 'varying float vIn; varying float vC;',
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      float fres = pow(1.0 - nv, 2.2);
      // Muscle runs round the cavity wall.
      float f = vObj.y * 210.0;
      float fib = mix(0.5, 0.5 + 0.5 * sin(f), 1.0 - smoothstep(0.7, 2.6, fwidth(f)));
      albedo = vec3(0.8, 0.86, 0.96);
      transCol = vec3(0.9, 0.95, 1.0);
      alpha = mix(0.03 + 0.45 * fres, 0.09 + 0.22 * fres + 0.07 * fib, vIn);
      trans = 1.0; spec = 0.35; gloss = 80.0;
      lit = mix(0.015 + 0.2 * fres, 0.025 + 0.08 * fres + 0.03 * fib * (0.4 + vC), vIn);
    `,
  });
  const GROUP_PARS = SIPH_PARS + /* glsl */ `
      attribute vec4 aFlow;   // per group: water moving past (m/s, world axes), contraction
      attribute vec2 aInst;   // per group: seed, size`;
  M.polyps = oceanMaterial({
    ...common, name: 'siph-polyps',
    vertexPars: GROUP_PARS + /* glsl */ `
      attribute vec3 aBase;
      attribute float aRand;
      varying float vAlong;`,
    vertexDeform: /* glsl */ `
      mat3 gm = mat3(instanceMatrix);
      vec3 flowL = (aFlow.xyz * gm) / length(gm[0]);
      vec3 rel = position - aBase;
      float v = uv.y;
      // A contracted stretch of stem draws its polyps in.
      rel *= 1.0 - 0.42 * aFlow.w;
      float ph = uTime * 0.45 + aRand * 37.0 + aInst.x;
      vec3 across = normalize(vec3(-aBase.y, aBase.x, 0.0));
      rel += (across * sin(ph) + vec3(0.0, 0.0, 1.0) * cos(ph * 0.7)) * (0.007 * v * v);
      rel += flowL * (0.22 * v * v);
      transformed = aBase + rel;
      vAlong = v;
    `,
    fragPars: 'varying float vAlong;',
    fragSurface: /* glsl */ `
      float nv = abs(dot(N, V));
      float fres = pow(1.0 - nv, 1.6);
      albedo = vec3(0.84, 0.87, 0.94);
      transCol = vec3(0.95, 0.97, 1.0);
      float lip = smoothstep(0.84, 1.0, vAlong);
      // Clear sacs: the walls catch the light edge-on, the middle lets the dark through.
      alpha = 0.14 + 0.55 * fres + 0.12 * lip;
      trans = 0.9; spec = 0.2; gloss = 40.0;
      lit = 0.03 + 0.34 * fres + 0.05 * lip;
    `,
  });
  M.tentacles = oceanMaterial({
    ...common, name: 'siph-tentacles',
    vertexPars: GROUP_PARS + /* glsl */ `
      attribute vec2 aRand;
      uniform float uTentL;
      varying float vThin;
      // Illustrative pose: the fact sheet gives one tentacle per feeding polyp, not how it hangs.
      vec3 tentPoint(float u){
        mat3 gm = mat3(instanceMatrix);
        vec3 rootW = instanceMatrix[3].xyz + gm * position;
        vec3 outw = normalize(gm * vec3(position.xy, 0.0) + vec3(0.0, 1e-4, 0.0));
        float L = uTentL * (0.5 + 0.7 * aRand.x) * aInst.y * (1.0 - 0.72 * aFlow.w);
        float ph = aRand.y * 40.0 + aInst.x;
        vec3 p = rootW + outw * (L * (0.2 + 0.4 * aRand.y) * (1.0 - (1.0 - u) * (1.0 - u)));
        p.y -= L * 0.8 * u * sqrt(u);
        p += aFlow.xyz * (3.5 * L * u * u);
        vec3 w1 = normalize(cross(outw, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
        p += w1 * (sin(6.2832 * (u * 1.3 - uTime * 0.11) + ph) * 0.045 * L * u);
        p += outw * (sin(6.2832 * (u * 0.9 - uTime * 0.08) + ph * 1.7) * 0.035 * L * u);
        return p;
      }`,
    vertexDeform: /* glsl */ `
      vec3 T0 = tentPoint(uv.y);
      vec3 T1 = tentPoint(uv.y + 0.05);
      vec3 toCam = uCamObj - T0;
      vec3 sideV = normalize(cross(T1 - T0, toCam));
      float wTrue = 0.0011 * (1.0 - 0.5 * uv.y);
      float wUse = max(wTrue, uPxAngle * length(toCam) * 0.75);
      vThin = clamp(wTrue / wUse, 0.0, 1.0);
      vec3 Pw = T0 + sideV * (uv.x * 2.0 - 1.0) * wUse;
      // Back into the group's own frame, which the instance matrix then undoes.
      mat3 gm3 = mat3(instanceMatrix);
      transformed = ((Pw - instanceMatrix[3].xyz) * gm3) / dot(gm3[0], gm3[0]);
      objectNormal = normalize(toCam) * gm3;
    `,
    fragPars: 'varying float vThin;',
    fragSurface: /* glsl */ `
      albedo = vec3(0.82, 0.86, 0.95);
      transCol = vec3(1.0);
      // Clamped: multisampling can sample a little past the strip's edge.
      float across = 1.0 - pow(min(abs(vUv.x * 2.0 - 1.0), 1.0), 3.0);
      alpha = 0.6 * mix(0.3, 1.0, sqrt(clamp(vThin, 0.0, 1.0))) * across * (1.0 - 0.5 * smoothstep(0.5, 1.0, vUv.y));
      trans = 0.7;
      lit = alpha * 0.4;
    `,
  });
  return M;
}

const E = new Float64Array(6); // scratch: a point on the stem and the direction along it

export class Siphonophore extends Animal {
  /**
   * pos: where the front of the colony starts. opts: length (m), heading (compass, radians),
   * pose ('swim' | 'spiral'), range (m it wanders from home).
   */
  constructor(id, seed, pos, opts = {}) {
    super(id, SPECIES.siphonophore);
    const rand = (this.rand = mulberry32(seed));
    const N = (this.n = N_NODE);
    this.length = opts.length ?? 28;
    this.seg = this.length / (N - 1);
    this.range = opts.range ?? 35;
    this.P = new Float64Array(N * 3);   // nodes, world space, front first
    this.c = new Float32Array(N);       // contraction of each node, 0..1
    this.flow = new Float32Array(N * 3); // water moving past each node, lagged so tentacles trail softly
    this.R = new Float32Array(N * 3);   // nodes as drawn: relative to the front, coil included
    this.F = new Float32Array(N * 6);   // a normal and binormal for each node
    this.dir = new THREE.Vector3();
    this.home = new THREE.Vector3(pos[0], pos[1], pos[2]);
    this.yaw = rand() * TAU; this.pitch = 0; this.kappa = 0;
    this.ph1 = rand() * 30; this.ph2 = rand() * 30; this.ph3 = rand() * 30;
    this.odo = 0; this.t = rand() * 100; this.beat = rand();
    this.turn = 1; this.spiralR = 2.6; this.climb = 0.1;
    this.mode = 'swim'; this.modeT = 60 + rand() * 120;
    this.speed = CRUISE;
    this.stir = 0;
    this.n0 = new THREE.Vector3(0.3, 1, 0.2).normalize();
    this.coilPh = rand() * TAU;
    this.activeRange = this.length + 45; this.drawRange = this.length + 30; this.pickRange = 32;
    this._farT = 0; this._frame = 0;
    this._cam = new THREE.Vector3(); this._camDir = new THREE.Vector3(0, 0, -1); this._hasCam = false;
    this._focusT = -1; this._pickT = 0; this._pickFrame = -1e9;
    this._hitStride = Math.max(1, Math.round(0.95 / this.seg));
    this._layOut(pos, opts.pose === 'spiral', opts.heading);

    // -- drawing
    const G = siphGeometry();
    const us = (this.us = {
      uCamObj: { value: new THREE.Vector3() }, uBeat: { value: 0 }, uStroke: { value: 1 }, uTentL: { value: 0.75 },
    });
    const M = (this.materials = siphMaterials(us));
    const group = (this.object = new THREE.Group());
    const add = (mesh, order) => { mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh); return mesh; };

    const rows = (N - 1) * SUB + 1;
    const sg = new THREE.BufferGeometry();
    const suv = new Float32Array(rows * 4), sidx = [];
    for (let i = 0; i < rows; i++) { suv[i * 4] = 0; suv[i * 4 + 1] = i / (rows - 1); suv[i * 4 + 2] = 1; suv[i * 4 + 3] = i / (rows - 1); }
    for (let i = 0; i < rows - 1; i++) { const a = i * 2; sidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.stemPos = new THREE.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.stemTan = new THREE.BufferAttribute(new Float32Array(rows * 8), 4).setUsage(THREE.DynamicDrawUsage);
    sg.setAttribute('position', this.stemPos);
    sg.setAttribute('aTan', this.stemTan);
    sg.setAttribute('uv', new THREE.BufferAttribute(suv, 2));
    sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(rows * 6), 3));
    sg.setIndex(sidx);
    sg.boundingSphere = G.far;
    this.stemRows = rows;

    const bg = shareGeometry(G.bell);
    const ab = new Float32Array(N_BELL * 2);
    this.bellSize = new Float32Array(N_BELL);
    for (let k = 0; k < N_BELL; k++) {
      const m = k >> 1;
      // Bells fire in a wave from the front; the two rows are half a step apart.
      ab[k * 2] = m * 0.085 + (k & 1) * 0.04; ab[k * 2 + 1] = rand();
      this.bellSize[k] = 0.056 * lerp(0.6, 1, smoothstep(-0.5, 3, m)) * lerp(0.92, 1.08, rand());
    }
    bg.setAttribute('aBell', new THREE.InstancedBufferAttribute(ab, 2));
    this.bells = new THREE.InstancedMesh(bg, M.bells, N_BELL);
    this.bells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // One group of polyps every stride nodes, behind the bells.
    const stride = Math.max(1, Math.round(0.19 / this.seg));
    const first = Math.ceil((NECTO + 0.12) / this.seg);
    const nG = (this.nGroup = Math.max(1, Math.floor((N - 2 - first) / stride) + 1));
    this.groupAt = new Float32Array(nG);   // place along the stem, in nodes
    this.groupSpin = new Float32Array(nG);
    this.groupSize = new Float32Array(nG);
    const inst = new Float32Array(nG * 2);
    for (let g = 0; g < nG; g++) {
      this.groupAt[g] = Math.min(first + g * stride + rand() * 0.6, N - 1.001);
      this.groupSpin[g] = rand() * TAU;
      // Groups thin out over the last stretch of the tail.
      const tail = smoothstep(0, 0.06, 1 - this.groupAt[g] / (N - 1));
      this.groupSize[g] = lerp(0.85, 1.25, rand()) * lerp(0.45, 1, tail);
      inst[g * 2] = rand() * 60; inst[g * 2 + 1] = this.groupSize[g];
    }
    this.aFlow = new THREE.InstancedBufferAttribute(new Float32Array(nG * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const aInst = new THREE.InstancedBufferAttribute(inst, 2);
    const pg = shareGeometry(G.polyps), tg = shareGeometry(G.tentacles);
    for (const g of [pg, tg]) { g.setAttribute('aFlow', this.aFlow); g.setAttribute('aInst', aInst); }
    this.polyps = new THREE.InstancedMesh(pg, M.polyps, nG);
    this.polyps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tentacles = new THREE.InstancedMesh(tg, M.tentacles, nG);
    this.tentacles.instanceMatrix = this.polyps.instanceMatrix; // the tentacles leave the same polyps

    this.stem = add(new THREE.Mesh(sg, M.stem), 0);
    add(this.tentacles, 1);
    add(this.polyps, 2);
    add(this.bells, 3);
  }

  // Lay the colony out along the path its front would have swum to arrive here.
  _layOut(pos, spiral, heading) {
    const N = this.n, P = this.P;
    this._laying = true;
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < N; k++) {
      if (spiral && k === Math.floor(N * 0.3)) this.mode = 'spiral';
      const o = (N - 1 - k) * 3;
      P[o] = x; P[o + 1] = y; P[o + 2] = z;
      if (k < N - 1) { this._steer(this.seg); x += this.dir.x * this.seg; y += this.dir.y * this.seg; z += this.dir.z * this.seg; }
    }
    this._laying = false;
    if (spiral) { this.mode = 'hang'; this.modeT = 60 + this.rand() * 90; this.speed = 0.005; }
    // Turn the whole path so the front ends up facing the requested way.
    const rot = heading === undefined ? 0 : heading - this.yaw;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const hx = P[0], hy = P[1], hz = P[2];
    for (let i = 0; i < N; i++) {
      const o = i * 3, dx = P[o] - hx, dz = P[o + 2] - hz;
      P[o] = pos[0] + dx * cs + dz * sn; P[o + 1] = pos[1] + P[o + 1] - hy; P[o + 2] = pos[2] - dx * sn + dz * cs;
    }
    this.yaw += rot;
    this._setDir();
    this.pos.set(pos[0], pos[1], pos[2]);
  }

  _setDir() {
    const cp = Math.cos(this.pitch);
    this.dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
  }

  // Turn the front over a distance ds: gentle curves when travelling, a steady turn when coiling.
  _steer(ds) {
    this.odo += ds;
    const s = this.odo;
    let k, pw;
    if (this.mode === 'swim') {
      k = 0.07 * (0.6 * Math.sin(s / 7 + this.ph1) + 0.4 * Math.sin(s / 3.1 + this.ph2));
      pw = 0.2 * Math.sin(s / 11 + this.ph3);
      if (!this._laying) {
        const hx = this.home.x - this.P[0], hz = this.home.z - this.P[2], hd = Math.hypot(hx, hz);
        if (hd > this.range) {
          let d = Math.atan2(hx, hz) - this.yaw;
          d -= Math.round(d / TAU) * TAU;
          k += clamp(d, -1, 1) * 0.1 * smoothstep(this.range, this.range * 1.4, hd);
        }
        const dy = this.home.y - this.P[1];
        pw += clamp(dy / 8, -1, 1) * 0.25 * smoothstep(4, 10, Math.abs(dy));
      }
    } else { k = this.turn / this.spiralR; pw = this.climb; }
    this.kappa += (k - this.kappa) * (1 - Math.exp(-ds / 1.5));
    this.yaw += this.kappa * ds;
    this.pitch += (pw - this.pitch) * (1 - Math.exp(-ds / 2.5));
    this._setDir();
  }

  _behave(h) {
    const rand = this.rand;
    this.modeT -= h;
    if (this.modeT <= 0) {
      if (this.mode === 'swim') {
        this.mode = 'spiral';
        this.turn = rand() < 0.5 ? -1 : 1; this.spiralR = lerp(2, 3.2, rand()); this.climb = (rand() - 0.5) * 0.3;
        this.modeT = (this.length * lerp(0.55, 0.9, rand())) / (CRUISE * 0.85);
      } else if (this.mode === 'spiral') { this.mode = 'hang'; this.modeT = 50 + rand() * 100; }
      else { this.mode = 'swim'; this.modeT = 90 + rand() * 160; }
    }
    const want = this.mode === 'swim' ? CRUISE : this.mode === 'spiral' ? CRUISE * 0.85 : 0.005;
    this.speed = damp(this.speed, want, 0.3, h);
    this.beat += h * lerp(0.12, 0.55, clamp(this.speed / CRUISE, 0, 1));
  }

  _advance(h) {
    this._behave(h);
    // The bells fire in turn, so the tow is never quite steady.
    const ds = this.speed * (1 + 0.14 * Math.sin(this.beat * TAU)) * h;
    this._steer(ds);
    const P = this.P;
    P[0] += this.dir.x * ds; P[1] += this.dir.y * ds; P[2] += this.dir.z * ds;
    this.pos.set(P[0], P[1], P[2]);
    this.vel.copy(this.dir).multiplyScalar(this.speed);
    this.t += h;
  }

  // Each node follows the one ahead of it at the length its stretch of stem currently has.
  _follow(i) {
    const P = this.P, o = i * 3, p = o - 3;
    const dx = P[o] - P[p], dy = P[o + 1] - P[p + 1], dz = P[o + 2] - P[p + 2];
    const k = (this.seg * (1 - SHORTEN * this.c[i])) / (Math.hypot(dx, dy, dz) || 1e-6);
    P[o] = P[p] + dx * k; P[o + 1] = P[p + 1] + dy * k; P[o + 2] = P[p + 2] + dz * k;
  }

  _step(h, world) {
    this._advance(h);
    const N = this.n, P = this.P, c = this.c, flow = this.flow, t = this.t;
    const vp = world.visitor;
    const react = vp && !vp.quiet;
    const fast = react ? clamp((vp.speed - 0.8) / 2.2, 0, 1) : 0;
    const vx = vp ? vp.pos.x : 0, vy = vp ? vp.pos.y : 0, vz = vp ? vp.pos.z : 0;
    const up = 1 - Math.exp(-h * 7), relax = Math.exp(-h * 0.3), lag = 1 - Math.exp(-h * 1.5), ih = 1 / h;
    const stiff = 1 - Math.exp(-h * 0.08);
    const A = 0.012;
    let stir = 0;
    for (let i = 0; i < N; i++) {
      const o = i * 3;
      const x0 = P[o], y0 = P[o + 1], z0 = P[o + 2];
      // Slow movement of the water itself keeps a hanging colony from ever being rigid.
      P[o] += A * Math.sin(0.37 * y0 + 0.21 * t + 1.3) * Math.cos(0.29 * z0 - 0.13 * t) * h;
      P[o + 1] += A * 0.6 * Math.sin(0.31 * x0 - 0.17 * t) * Math.cos(0.4 * z0 + 0.11 * t + 2.1) * h;
      P[o + 2] += A * Math.sin(0.34 * x0 + 0.19 * t + 4) * Math.cos(0.3 * y0 - 0.15 * t) * h;
      if (i === 0) continue; // the front drifts with the water like the rest; nothing else acts on it here
      // A little stiffness: sharp kinks ease out, broad curves are left alone.
      if (i < N - 1) {
        P[o] += (0.5 * (P[o - 3] + P[o + 3]) - P[o]) * stiff;
        P[o + 1] += (0.5 * (P[o - 2] + P[o + 4]) - P[o + 1]) * stiff;
        P[o + 2] += (0.5 * (P[o - 1] + P[o + 5]) - P[o + 2]) * stiff;
      }
      // Illustrative: a stretch of stem contracts and coils when water is pushed past it or
      // it is touched, then slowly relaxes. Not on the fact sheet, so it is kept slight.
      let stim = 0;
      if (react) {
        const dx = x0 - vx, dy = y0 - vy, dz = z0 - vz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 5.76) {
          const d = Math.sqrt(d2), f = 1 - d / 2.4;
          stim = f * f * fast;
          if (d < 0.45) {
            stim = Math.max(stim, 0.45 + 0.5 * (1 - d / 0.45));
            const push = ((0.45 - d) * Math.min(1, h * 6)) / Math.max(d, 0.02);
            P[o] += dx * push; P[o + 1] += dy * push; P[o + 2] += dz * push;
          }
        }
      }
      c[i] = stim > c[i] ? c[i] + (stim - c[i]) * up : c[i] * relax;
      if (c[i] > stir) stir = c[i];
      this._follow(i);
      const wx = clamp(-(P[o] - x0) * ih, -0.2, 0.2), wy = clamp(-(P[o + 1] - y0) * ih, -0.2, 0.2), wz = clamp(-(P[o + 2] - z0) * ih, -0.2, 0.2);
      flow[o] += (wx - flow[o]) * lag; flow[o + 1] += (wy - flow[o + 1]) * lag; flow[o + 2] += (wz - flow[o + 2]) * lag;
    }
    this.stir = stir;
  }

  // Out of sight only the path matters: move the front, drag the chain, in half-second steps.
  _coarse(dt) {
    this._farT += dt;
    if (this._farT < 0.5) return;
    const h = this._farT;
    this._farT = 0;
    this._advance(h);
    const relax = Math.exp(-h * 0.3);
    for (let i = 1; i < this.n; i++) { this.c[i] *= relax; this._follow(i); }
    this.stir *= relax;
  }

  _nearest2(p) {
    const P = this.P;
    let best = Infinity;
    for (let i = 0; i < this.n; i += 6) {
      const o = i * 3, dx = P[o] - p.x, dy = P[o + 1] - p.y, dz = P[o + 2] - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < best) best = d2;
    }
    return best;
  }

  update(dt, world) {
    this._mgr = world.animals;
    if (world.visitor && this._nearest2(world.visitor.pos) > 1600) { this._coarse(dt); return; }
    const steps = dt > 0.3 ? Math.min(4, Math.ceil(dt / 0.3)) : 1;
    for (let k = 0; k < steps; k++) this._step(dt / steps, world);
  }

  updateFar(dt) { this._coarse(dt); }

  doing() {
    if (this.stir > 0.15) return 'drawing in a stretch of its stem';
    if (this.mode === 'hang') return 'hanging nearly still in a loose spiral';
    if (this.mode === 'spiral') return 'winding itself into a spiral';
    return 'swimming slowly, towed by its bells';
  }

  /** World position at t in 0..1 along the colony, front to tail. */
  pointAt(t, out) {
    const f = clamp(t, 0, 1) * (this.n - 1);
    const i = Math.min(Math.floor(f), this.n - 2), u = f - i, P = this.P, o = i * 3;
    return out.set(lerp(P[o], P[o + 3], u), lerp(P[o + 1], P[o + 4], u), lerp(P[o + 2], P[o + 5], u));
  }

  // The part of the colony the visitor is looking at: the last place the pointer found it,
  // else the node closest to the line of sight.
  _lookT() {
    if (this._frame - this._pickFrame < 90) return this._pickT;
    if (!this._hasCam) return 0;
    const P = this.P, c = this._cam, d = this._camDir;
    let best = Infinity, bi = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 3, wx = P[o] - c.x, wy = P[o + 1] - c.y, wz = P[o + 2] - c.z;
      const along = wx * d.x + wy * d.y + wz * d.z;
      const score = along < 0.3 ? Math.hypot(wx, wy, wz) + 6 : Math.hypot(wx - d.x * along, wy - d.y * along, wz - d.z * along) + 0.03 * along;
      if (score < best) { best = score; bi = i; }
    }
    return bi / (this.n - 1);
  }

  focusPoint(out) {
    if (!this.watched) { this._focusT = -1; return this.pointAt(this._lookT(), out); }
    // Once selected, stay with that part of the colony as it moves.
    if (this._focusT < 0) this._focusT = this._lookT();
    return this.pointAt(this._focusT, out);
  }

  /** Frame a chosen part of the colony (t in 0..1) while it is selected. */
  setFocus(t) { this._focusT = clamp(t, 0, 1); }

  // The way the stem runs at the part being watched, so Follow looks along it toward the front.
  heading() {
    const P = this.P;
    const i = clamp(Math.round((this._focusT < 0 ? 0 : this._focusT) * (this.n - 1)), 1, this.n - 1) * 3;
    const dx = P[i - 3] - P[i], dz = P[i - 1] - P[i + 2];
    if (dx * dx + dz * dz > 1e-8) this._yaw = Math.atan2(dx, dz);
    return this._yaw;
  }

  hitPoints(cb) {
    // The picker keeps its hits in a list; watching it grow tells which part was pointed at.
    const hits = this._mgr && Array.isArray(this._mgr.hits) ? this._mgr.hits : null;
    const P = this.P, last = this.n - 1;
    let best = Infinity, bt = -1;
    for (let i = 0; i <= last; i += this._hitStride) {
      const n0 = hits ? hits.length : 0;
      cb(v1.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), 0.45);
      if (hits && hits.length > n0) {
        const off = hits[hits.length - 1].off;
        if (off < best) { best = off; bt = i / last; }
      }
    }
    if (bt >= 0) { this._pickT = bt; this._pickFrame = this._frame; }
  }

  // Catmull-Rom through the drawn nodes at f (in nodes): position and direction toward the tail, into E.
  _stemAt(f) {
    const R = this.R, last = this.n - 1;
    const i = Math.min(Math.floor(f), last - 1), t = f - i, t2 = t * t, t3 = t2 * t;
    const a = Math.max(i - 1, 0) * 3, b = i * 3, c = b + 3, d = Math.min(i + 2, last) * 3;
    for (let k = 0; k < 3; k++) {
      const p0 = R[a + k], p1 = R[b + k], p2 = R[c + k], p3 = R[d + k];
      E[k] = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
      E[3 + k] = 0.5 * (p2 - p0 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (3 * p1 - p0 - 3 * p2 + p3) * t2);
    }
    const l = 1 / (Math.hypot(E[3], E[4], E[5]) || 1);
    E[3] *= l; E[4] *= l; E[5] *= l;
  }

  render(world, camera) {
    this._mgr = world.animals;
    this._frame++;
    const cp = camera.position;
    this._cam.copy(cp); camera.getWorldDirection(this._camDir); this._hasCam = true;
    if (!this.watched) this._focusT = -1;
    const N = this.n, P = this.P, R = this.R, F = this.F, c = this.c;
    const ox = P[0], oy = P[1], oz = P[2];
    this.object.position.set(ox, oy, oz);
    this.us.uCamObj.value.set(cp.x - ox, cp.y - oy, cp.z - oz);
    this.us.uBeat.value = this.beat % 1024;
    this.us.uStroke.value = clamp(this.speed / CRUISE, 0.3, 1);

    // A frame carried down the stem without twisting, and the nodes as drawn.
    let nx = this.n0.x, ny = this.n0.y, nz = this.n0.z;
    for (let i = 0; i < N; i++) {
      const a = Math.max(i - 1, 0) * 3, b = Math.min(i + 1, N - 1) * 3, o = i * 3;
      let tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2];
      const tl = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= tl; ty *= tl; tz *= tl;
      const d = nx * tx + ny * ty + nz * tz;
      nx -= d * tx; ny -= d * ty; nz -= d * tz;
      let nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-4) { nx = ty; ny = -tx; nz = 0; nl = Math.hypot(nx, ny) || 1; }
      nx /= nl; ny /= nl; nz /= nl;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      const f = i * 6;
      F[f] = nx; F[f + 1] = ny; F[f + 2] = nz; F[f + 3] = bx; F[f + 4] = by; F[f + 5] = bz;
      if (i === 0) this.n0.set(nx, ny, nz);
      R[o] = P[o] - ox; R[o + 1] = P[o + 1] - oy; R[o + 2] = P[o + 2] - oz;
      if (c[i] > 0.002) {
        const ph = i * 1.35 + this.coilPh, cs = Math.cos(ph) * c[i] * COIL_R, sn = Math.sin(ph) * c[i] * COIL_R;
        R[o] += nx * cs + bx * sn; R[o + 1] += ny * cs + by * sn; R[o + 2] += nz * cs + bz * sn;
      }
    }

    // -- stem
    const sp = this.stemPos.array, st = this.stemTan.array, rows = this.stemRows;
    for (let r = 0; r < rows; r++) {
      const f = r / SUB, i = Math.min(Math.floor(f), N - 2), u = f - i;
      this._stemAt(f);
      const s = f / (N - 1);
      const rad = lerp(0.006, 0.011, smoothstep(0, 0.05, 1 - s)) * (1 + 0.6 * lerp(c[i], c[i + 1], u));
      const p = r * 6, q = r * 8;
      sp[p] = sp[p + 3] = E[0]; sp[p + 1] = sp[p + 4] = E[1]; sp[p + 2] = sp[p + 5] = E[2];
      st[q] = st[q + 4] = E[3]; st[q + 1] = st[q + 5] = E[4]; st[q + 2] = st[q + 6] = E[5]; st[q + 3] = st[q + 7] = rad;
    }
    this.stemPos.needsUpdate = true; this.stemTan.needsUpdate = true;

    // -- swimming bells: two rows down the front of the stem, openings facing out and back
    const bm = this.bells.instanceMatrix.array;
    for (let k = 0; k < N_BELL; k++) {
      const m = k >> 1, side = k & 1 ? 1 : -1, size = this.bellSize[k];
      const s = 0.03 + ((m + 0.5 * (k & 1)) * (NECTO - 0.07)) / (N_BELL / 2);
      const f = Math.min(s / this.seg, N - 1.001);
      this._stemAt(f);
      const fi = Math.round(f) * 6;
      const tx = -E[3], ty = -E[4], tz = -E[5]; // toward the front
      const ca = 0.95 * side, cb = 0.3;
      let wx = F[fi] * ca + F[fi + 3] * cb, wy = F[fi + 1] * ca + F[fi + 4] * cb, wz = F[fi + 2] * ca + F[fi + 5] * cb;
      const wd = wx * tx + wy * ty + wz * tz;
      wx -= wd * tx; wy -= wd * ty; wz -= wd * tz;
      const wl = 1 / (Math.hypot(wx, wy, wz) || 1); wx *= wl; wy *= wl; wz *= wl;
      const yx = wx * 0.8 - tx * 0.6, yy = wy * 0.8 - ty * 0.6, yz = wz * 0.8 - tz * 0.6;
      let xx = ty * yz - tz * yy, xy = tz * yx - tx * yz, xz = tx * yy - ty * yx;
      const xl = 1 / (Math.hypot(xx, xy, xz) || 1); xx *= xl; xy *= xl; xz *= xl;
      const zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx;
      const o = k * 16, off = 0.004 + size * 0.06;
      bm[o] = xx * size; bm[o + 1] = xy * size; bm[o + 2] = xz * size; bm[o + 3] = 0;
      bm[o + 4] = yx * size; bm[o + 5] = yy * size; bm[o + 6] = yz * size; bm[o + 7] = 0;
      bm[o + 8] = zx * size; bm[o + 9] = zy * size; bm[o + 10] = zz * size; bm[o + 11] = 0;
      bm[o + 12] = E[0] + wx * off; bm[o + 13] = E[1] + wy * off; bm[o + 14] = E[2] + wz * off; bm[o + 15] = 1;
    }
    this.bells.instanceMatrix.needsUpdate = true;

    // -- groups of polyps and their tentacles
    const gm = this.polyps.instanceMatrix.array, fl = this.aFlow.array, flow = this.flow;
    for (let g = 0; g < this.nGroup; g++) {
      const f = this.groupAt[g], i = Math.floor(f), fi = i * 6, size = this.groupSize[g];
      this._stemAt(f);
      const zx = -E[3], zy = -E[4], zz = -E[5];
      const cs = Math.cos(this.groupSpin[g]), sn = Math.sin(this.groupSpin[g]);
      let xx = F[fi] * cs + F[fi + 3] * sn, xy = F[fi + 1] * cs + F[fi + 4] * sn, xz = F[fi + 2] * cs + F[fi + 5] * sn;
      const xd = xx * zx + xy * zy + xz * zz;
      xx -= xd * zx; xy -= xd * zy; xz -= xd * zz;
      const xl = 1 / (Math.hypot(xx, xy, xz) || 1); xx *= xl; xy *= xl; xz *= xl;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      const o = g * 16;
      gm[o] = xx * size; gm[o + 1] = xy * size; gm[o + 2] = xz * size; gm[o + 3] = 0;
      gm[o + 4] = yx * size; gm[o + 5] = yy * size; gm[o + 6] = yz * size; gm[o + 7] = 0;
      gm[o + 8] = zx * size; gm[o + 9] = zy * size; gm[o + 10] = zz * size; gm[o + 11] = 0;
      gm[o + 12] = E[0]; gm[o + 13] = E[1]; gm[o + 14] = E[2]; gm[o + 15] = 1;
      const n3 = i * 3, a = g * 4;
      fl[a] = flow[n3]; fl[a + 1] = flow[n3 + 1]; fl[a + 2] = flow[n3 + 2]; fl[a + 3] = c[i];
    }
    this.polyps.instanceMatrix.needsUpdate = true;
    this.aFlow.needsUpdate = true;
  }

  save() {
    const P = this.P, N = this.n;
    const out = [1, N, P[0], P[1], P[2], this.yaw, this.pitch, this.kappa, this.speed,
      this.mode === 'swim' ? 0 : this.mode === 'spiral' ? 1 : 2, this.modeT, this.odo, this.beat % 1024, this.t,
      this.turn, this.spiralR, this.climb];
    // The rest of the colony relative to its front, to the millimetre.
    for (let i = 3; i < N * 3; i++) out.push(Math.round((P[i] - P[i % 3]) * 1000) / 1000);
    return out;
  }

  load(a) {
    const N = this.n, H = 17;
    if (!Array.isArray(a) || a.length !== H + (N - 1) * 3 || !a.every(Number.isFinite) || a[0] !== 1 || a[1] !== N) return;
    const P = this.P;
    P[0] = a[2]; P[1] = a[3]; P[2] = a[4];
    for (let i = 3; i < N * 3; i++) P[i] = P[i % 3] + a[H + i - 3];
    this.yaw = a[5]; this.pitch = clamp(a[6], -1.2, 1.2); this.kappa = clamp(a[7], -1, 1); this.speed = clamp(a[8], 0, 0.3);
    this.mode = a[9] === 1 ? 'spiral' : a[9] === 2 ? 'hang' : 'swim'; this.modeT = a[10];
    this.odo = a[11]; this.beat = a[12]; this.t = a[13];
    this.turn = a[14] < 0 ? -1 : 1; this.spiralR = clamp(a[15], 1.5, 6); this.climb = clamp(a[16], -0.3, 0.3);
    this.c.fill(0); this.flow.fill(0); this.stir = 0;
    // Saved offsets are rounded; put every node back at its proper spacing.
    for (let i = 1; i < N; i++) this._follow(i);
    this._setDir();
    this.pos.set(P[0], P[1], P[2]);
    this.vel.copy(this.dir).multiplyScalar(this.speed);
  }
}

// ====================================================================== Atolla
// Body units: the tips of the marginal lappets are at radius 1. The fact sheet gives the
// colour, the size, the one long tentacle and the alarm; the groove, the lappets and the
// count of about twenty tentacles follow the brief for this animal.
const A_NT = 20;         // tentacles, one of them the long trailing one
const TRAIL_N = 10;      // nodes of the chain the long tentacle is drawn through
const TRAIL_LEN = 8;     // its length, in bell radii
const ROOT_R = 0.66, ROOT_Y = 0.23;
const ALARM_SECONDS = 2.3;

const pulseA = (ph) => smoothstep(0, 0.2, ph) * (1 - smoothstep(0.28, 0.85, ph));

const ATOLLA_VERT = /* glsl */ `
uniform float uPhase;   // 0..1 through one pulse; 1 = at rest
uniform vec3 uVelObj;   // water moving past the body, in its own frame (bell radii per second)
uniform vec3 uCamObj;   // camera in the body's frame
uniform float uSeed;
varying float vC;
const float NT = ${A_NT}.0;
float pulseA(float ph){ return smoothstep(0.0, 0.2, ph) * (1.0 - smoothstep(0.28, 0.85, ph)); }
float yTop(float r){
  float q = r / 0.5;
  float disc = 0.17 * pow(max(1.0 - q * q, 0.0), 0.7);
  float base = mix(0.30, 0.19, smoothstep(0.52, 0.80, r));
  base = mix(base, 0.07, smoothstep(0.80, 1.0, r));
  float d = (r - 0.545) / 0.032;
  return base + disc - 0.13 * exp(-d * d);
}
// Illustrative stroke: the crown and lappets fold down about the coronal groove while the
// central disc stays stiff. Anything rooted on the crown swings with it; the far ends lag.
vec3 crownWarp(vec3 p){
  float rho = length(p.xz);
  vec2 d = p.xz / max(rho, 1e-5);
  float c = pulseA(uPhase - 0.16 * max(rho - 0.54, 0.0));
  float a = 0.72 * c * smoothstep(0.50, 0.62, rho);
  vec2 q = vec2(rho - 0.54, p.y - 0.17);
  float cs = cos(a), sn = sin(a);
  q = vec2(q.x * cs + q.y * sn, q.y * cs - q.x * sn);
  float th = atan(p.z, p.x + 1e-6);
  q.y += 0.012 * sin(th * 3.0 + uTime * 0.8 + uSeed) * smoothstep(0.8, 1.0, rho) * (1.0 - c);
  q.y += 0.03 * c * (1.0 - smoothstep(0.3, 0.54, rho));
  return vec3(d.x * (0.54 + q.x), 0.17 + q.y, d.y * (0.54 + q.x));
}
`;

const BELL_VERT = ATOLLA_VERT + /* glsl */ `
// s runs from the top of the disc out to the margin (0.62) and back under the bell to its centre.
vec3 bellPoint(float s, float th){
  bool top = s <= 0.62;
  float a = top ? s / 0.62 : 1.0 - (s - 0.62) / 0.38;
  float r = a;
  // A scalloped margin: twice as many lappets as tentacles.
  float edge = 1.0 - 0.17 * (1.0 - pow(abs(sin(th * NT)), 0.5));
  if (a > 0.8) r = 0.8 + (a - 0.8) * (edge - 0.8) / 0.2;
  float y = yTop(r);
  if (top) {
    // The crown is a ring of thick pads with furrows between them.
    float pad = pow(abs(cos(th * NT * 0.5)), 0.35);
    y += 0.045 * (pad - 0.6) * smoothstep(0.57, 0.63, a) * (1.0 - smoothstep(0.74, 0.84, a));
  } else {
    y = mix(0.115, y - 0.012, smoothstep(0.66, 0.9, a)) - 0.1 * (1.0 - smoothstep(0.0, 0.32, a));
  }
  return crownWarp(vec3(r * cos(th), y, r * sin(th)));
}
`;

let AG = null;
function atollaGeometry() {
  if (AG) return AG;
  const top = [0, 0.1, 0.2, 0.3, 0.38, 0.44, 0.475, 0.492, 0.5, 0.512, 0.527, 0.545, 0.563, 0.58, 0.6, 0.63, 0.67, 0.72, 0.77, 0.8, 0.84, 0.88, 0.92, 0.96, 1];
  const under = [0.999, 0.95, 0.88, 0.8, 0.7, 0.6, 0.5, 0.4, 0.32, 0.24, 0.16, 0.08, 0];
  const bell = (every, segs) => {
    const ss = [];
    top.forEach((a, i) => { if (i % every === 0 || i === top.length - 1) ss.push(a * 0.62); });
    under.forEach((a, i) => { if (i % every === 0 || i === under.length - 1) ss.push(0.62 + (1 - a) * 0.38); });
    const pos = [], uv = [], idx = [];
    for (const s of ss) for (let j = 0; j <= segs; j++) { pos.push(s, (j / segs) * TAU, 0); uv.push(s, j / segs); }
    const w = segs + 1;
    for (let i = 0; i < ss.length - 1; i++) for (let j = 0; j < segs; j++) {
      const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), TRAIL_LEN + 3);
    return g;
  };
  // Tentacles as strips: (angle round the crown, distance along, side).
  const pos = [], uv = [], rnd = [], idx = [];
  const rand = mulberry32(2207);
  for (let k = 0; k < A_NT; k++) {
    const long = k === 0, segs = long ? 40 : 6, r = rand(), v0 = pos.length / 3;
    for (let i = 0; i <= segs; i++) for (const sd of [-1, 1]) {
      pos.push((k / A_NT) * TAU, i / segs, sd);
      uv.push(sd * 0.5 + 0.5, i / segs);
      rnd.push(r, long ? 1 : 0);
    }
    for (let i = 0; i < segs; i++) { const a = v0 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const tent = new THREE.BufferGeometry();
  tent.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tent.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tent.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 2));
  tent.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  tent.setIndex(idx);
  tent.boundingSphere = new THREE.Sphere(new THREE.Vector3(), TRAIL_LEN + 3);
  return (AG = { bell: bell(1, 160), bellLow: bell(2, 80), tentacles: tent });
}

function atollaMaterials(ua) {
  const M = {};
  M.bell = oceanMaterial({
    name: 'atolla-bell', uniforms: ua, vertexPars: BELL_VERT,
    vertexDeform: /* glsl */ `
      float s_ = clamp(position.x, 0.004, 0.996), th_ = position.y;
      // Step back instead of forward where the next sample would cross the margin or the pole.
      float e_ = ((s_ > 0.612 && s_ <= 0.62) || s_ > 0.99) ? -0.004 : 0.004;
      vec3 P0 = bellPoint(s_, th_);
      vec3 Ps = (bellPoint(s_ + e_, th_) - P0) * sign(e_);
      vec3 Pt = bellPoint(s_, th_ + 0.012) - P0;
      transformed = P0;
      objectNormal = normalize(cross(Pt, Ps));
      vC = pulseA(uPhase);
    `,
    fragPars: /* glsl */ `
      uniform float uSeed;
      uniform float uAlarm;   // seconds into the alarm, negative while dark
      varying float vC;`,
    fragSurface: /* glsl */ `
      float s = vUv.x, th = vUv.y * 6.2831853;
      bool top = s <= 0.62;
      float a = top ? s / 0.62 : 1.0 - (s - 0.62) / 0.38;
      float nv = max(dot(N, V), 0.0);
      // Deep red pigment, darkest where the stomach lies under the disc.
      float mott = vnoise(vec2(th * 9.0, a * 14.0) + uSeed);
      vec3 red = vec3(0.34, 0.006, 0.01), dark = vec3(0.1, 0.002, 0.005);
      albedo = mix(red, dark, 0.4 * mott);
      albedo = mix(albedo, dark, 0.75 * (1.0 - smoothstep(0.1, 0.38, a)));
      albedo *= 1.0 - 0.45 * exp(-pow((a - 0.545) / 0.03, 2.0));
      float thin = smoothstep(0.78, 1.0, a);
      transCol = vec3(0.6, 0.012, 0.012);
      trans = 0.12 + 0.6 * thin;
      spec = 0.12; gloss = 55.0;
      if (uAlarm >= 0.0) {
        // The alarm: two arms of blue light sweep round the crown and margin, each a sharp
        // front with a fading wake.
        float env = smoothstep(0.0, 0.12, uAlarm) * (1.0 - smoothstep(1.5, 2.3, uAlarm));
        float f = fract((7.0 * uAlarm - 2.4 * a - th) / 3.14159265);
        float ring = smoothstep(0.5, 0.6, a) * (top ? 1.0 : 0.45);
        float grain = 0.5 + 0.5 * vnoise(vec2(th * 40.0, a * 30.0) + uSeed);
        emissive = vec3(0.07, 0.42, 1.0) * (3.6 * env * exp(-f * 9.0) * ring * grain);
      }
    `,
  });
  M.tentacles = oceanMaterial({
    name: 'atolla-tentacles', uniforms: ua, premult: true, side: THREE.DoubleSide,
    vertexPars: ATOLLA_VERT + /* glsl */ `
      attribute vec2 aRand;   // random; 1 for the long trailing tentacle
      uniform vec3 uTrail[${TRAIL_N}];
      varying vec3 vSide;
      varying float vThin;
      vec3 trailAt(float u){
        float f = clamp(u, 0.0, 1.0) * ${TRAIL_N - 1}.0;
        int i = int(min(floor(f), ${TRAIL_N - 2}.0));
        float t = f - float(i);
        vec3 p0 = uTrail[max(i - 1, 0)], p1 = uTrail[i], p2 = uTrail[i + 1], p3 = uTrail[min(i + 2, ${TRAIL_N - 1})];
        return 0.5 * (2.0 * p1 + (p2 - p0) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t * t + (3.0 * p1 - p0 - 3.0 * p2 + p3) * t * t * t);
      }
      vec3 tentPoint(float th, float u, vec2 rnd){
        vec3 radial = vec3(cos(th), 0.0, sin(th));
        vec3 root = vec3(radial.x * ${ROOT_R}, ${ROOT_Y}, radial.z * ${ROOT_R});
        if (rnd.y > 0.5) return crownWarp(root) + trailAt(u) - uTrail[0];
        // Stiff: a straight rod held out and a little up, swung by the crown it stands on.
        float L = 1.25 + 0.75 * rnd.x;
        float el = 0.42 + 0.25 * (rnd.x - 0.5);
        vec3 p = root + (radial * cos(el) + vec3(0.0, sin(el), 0.0)) * (L * u);
        p.y -= 0.1 * L * u * u;
        p = crownWarp(p);
        return p + uVelObj * (0.22 * L * u * u);
      }`,
    vertexDeform: /* glsl */ `
      float du_ = position.y > 0.95 ? -0.04 : 0.04;
      vec3 T0 = tentPoint(position.x, position.y, aRand);
      vec3 Td = (tentPoint(position.x, position.y + du_, aRand) - T0) * sign(du_);
      vec3 toCam = uCamObj - T0;
      vec3 sideV = normalize(cross(Td, toCam));
      float wTrue = mix(mix(0.03, 0.007, position.y), mix(0.042, 0.012, position.y), aRand.y);
      float wUse = max(wTrue, uPxAngle * length(toCam) * 0.75);
      vThin = clamp(wTrue / wUse, 0.0, 1.0);
      transformed = T0 + sideV * position.z * wUse;
      objectNormal = normalize(toCam);
      vC = pulseA(uPhase);
    `,
    vertexPost: 'vSide = normalize((normalMatrix * sideV) * mat3(viewMatrix));',
    fragPars: 'varying vec3 vSide; varying float vThin; varying float vC;',
    fragSurface: /* glsl */ `
      float x = clamp(vUv.x * 2.0 - 1.0, -1.0, 1.0);
      N = normalize(normalize(vNrm) * sqrt(1.0 - x * x) + normalize(vSide) * x);
      albedo = vec3(0.3, 0.006, 0.01);
      transCol = vec3(0.6, 0.012, 0.012);
      alpha = 0.95 * (1.0 - x * x * x * x) * mix(0.45, 1.0, clamp(vThin, 0.0, 1.0));
      trans = 0.3; spec = 0.08; gloss = 40.0;
      lit = alpha;
    `,
  });
  return M;
}

export class Atolla extends Animal {
  /** opts: size (bell radius, m), range (m it wanders from home), recharge (s before the alarm is ready again). */
  constructor(id, seed, pos, opts = {}) {
    super(id, SPECIES.atolla);
    const rand = (this.rand = mulberry32(seed));
    this.scale = opts.size ?? lerp(0.04, 0.07, rand());
    this.radius = this.scale * 1.3;
    this.pos.set(pos[0], pos[1], pos[2]);
    this.home = new THREE.Vector3(pos[0], pos[1], pos[2]);
    this.homeR = opts.range ?? 5;
    this.axis = new THREE.Vector3(rand() - 0.5, 1.3, rand() - 0.5).normalize();
    this.wantAxis = this.axis.clone();
    this.quat.setFromUnitVectors(UP, this.axis);
    this.phase = 1; this.pulseDur = 1.2; this.pulseStrength = 1; this.gap = rand() * 2;
    this.mode = 'swim'; this.modeT = 8 + rand() * 30;
    this.disturbed = 0;
    this.wander = rand() * 100;
    this.kick = 0.045 * (this.scale / 0.06);
    // Illustrative: the sheet says the alarm exists, not how long it lasts or takes to recharge.
    this.recharge = opts.recharge ?? 40;
    this.charge = 1;      // 1 = ready
    this.alarmT = -1;     // seconds into the display; -1 while dark
    this._sparks = 0;
    this.activeRange = 60; this.drawRange = 45; this.pickRange = 25;
    this.velObj = new THREE.Vector3();
    this.trail = new Float64Array(TRAIL_N * 3);
    this.trailSeg = (TRAIL_LEN * this.scale) / (TRAIL_N - 1);
    this._layTrail();

    const G = atollaGeometry();
    this.ua = {
      uPhase: { value: 1 }, uVelObj: { value: this.velObj }, uCamObj: { value: new THREE.Vector3(0, 0, 5) },
      uSeed: { value: rand() * 50 }, uAlarm: { value: -1 },
      uTrail: { value: Array.from({ length: TRAIL_N }, () => new THREE.Vector3()) },
    };
    const M = (this.materials = atollaMaterials(this.ua));
    const group = (this.object = new THREE.Group());
    this.bell = new THREE.Mesh(G.bell, M.bell);
    this.tentacles = new THREE.Mesh(G.tentacles, M.tentacles);
    this.tentacles.renderOrder = 1;
    group.add(this.bell, this.tentacles);
    group.scale.setScalar(this.scale);
  }

  // Where the long tentacle leaves the crown, in the world.
  _root(out) {
    return out.set(ROOT_R, ROOT_Y, 0).multiplyScalar(this.scale).applyQuaternion(this.quat).add(this.pos);
  }

  _layTrail() {
    const T = this.trail;
    this._root(v1);
    v2.set(0.35, -1, 0).applyQuaternion(this.quat).normalize();
    for (let i = 0; i < TRAIL_N; i++) {
      T[i * 3] = v1.x + v2.x * this.trailSeg * i; T[i * 3 + 1] = v1.y + v2.y * this.trailSeg * i; T[i * 3 + 2] = v1.z + v2.z * this.trailSeg * i;
    }
  }

  focusPoint(out) { return out.copy(this.pos).addScaledVector(this.axis, 0.2 * this.scale); }

  heading() {
    if (Math.hypot(this.axis.x, this.axis.z) > 0.35) this._yaw = Math.atan2(this.axis.x, this.axis.z);
    return this._yaw;
  }

  doing() {
    if (this.alarmT >= 0) return 'sounding its alarm';
    if (this.controlled) return this.phase < 1 ? 'pulsing' : 'coasting';
    if (this.disturbed > 0) return 'pulsing away from a disturbance';
    if (this.charge < 1) return 'dark, its alarm spent';
    return this.mode === 'rest' ? 'drifting' : 'swimming';
  }

  startPulse(strength = 1) {
    this.phase = 0;
    this.pulseStrength = strength;
    this.pulseDur = lerp(1.35, 1.05, clamp(strength - 0.6, 0, 1));
  }

  /** Start the alarm if it is charged. Returns whether it fired. */
  alarm() {
    if (this.charge < 1 || this.alarmT >= 0) return false;
    this.alarmT = 0; this.charge = 0; this._sparks = 0;
    return true;
  }

  update(dt, world) { this._sim(dt, world, true); }
  // Out of sight: keep the rhythm, the drift and the alarm's clock; skip the trailing tentacle.
  updateFar(dt, world) { this._sim(dt, world, false); }

  _sim(dt, world, fine) {
    if (!this.controlled) {
      this.modeT -= dt;
      if (this.modeT <= 0) {
        this.mode = this.mode === 'swim' ? 'rest' : 'swim';
        this.modeT = this.mode === 'swim' ? 20 + this.rand() * 40 : 10 + this.rand() * 25;
      }
      // Disturbed by water pushed past it, or by being struck.
      const vp = world.visitor;
      if (vp && !vp.quiet) {
        const dd = v1.subVectors(this.pos, vp.pos);
        const d = dd.length();
        if ((vp.speed > 1 && d < 1.5) || (vp.speed > 0.15 && d < this.scale + 0.12)) {
          const push = (1 - d / 1.5) * Math.min(vp.speed, 6) * 0.04;
          dd.multiplyScalar(1 / Math.max(d, 0.05));
          this.vel.addScaledVector(dd, push * dt * 6);
          this.wantAxis.addScaledVector(dd, 0.7).normalize();
          this.disturbed = 5;
          this.alarm();
        }
      }
      if (this.disturbed > 0) this.disturbed -= dt;
      this.wander += dt * 0.05;
      const seed = this.ua.uSeed.value;
      v2.set(Math.sin(this.wander * 2.3 + seed) * 0.5, 0.8, Math.cos(this.wander * 1.7 + seed * 1.3) * 0.5);
      const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, hd = Math.hypot(hx, hz);
      if (hd > this.homeR) { v2.x += (hx / hd) * 0.9; v2.z += (hz / hd) * 0.9; }
      const dy = this.home.y - this.pos.y;
      if (Math.abs(dy) > 2.5) v2.y = Math.sign(dy) * 1.2;
      else if (this.pos.y > this.home.y) v2.y = -0.3;
      if (this.disturbed <= 0) this.wantAxis.lerp(v2.normalize(), 1 - Math.exp(-dt * 0.5)).normalize();
      this.gap -= dt;
      if (this.phase >= 1 && this.gap <= 0) {
        this.startPulse(this.disturbed > 0 ? 1.2 : this.mode === 'rest' ? 0.7 : 0.9 + this.rand() * 0.2);
        this.gap = this.pulseDur + (this.disturbed > 0 ? 0.1 : this.mode === 'rest' ? 2.5 + this.rand() * 5 : 0.3 + this.rand() * 0.8);
      }
    }
    // -- turn the bell
    const ang = this.axis.angleTo(this.wantAxis);
    if (ang > 1e-3) {
      const rate = (this.controlled ? 1.1 : 0.3) * (0.4 + 0.6 * pulseA(this.phase));
      q1.setFromUnitVectors(this.axis, this.wantAxis);
      this.axis.applyQuaternion(q2.identity().slerp(q1, Math.min(1, (rate * dt) / ang))).normalize();
    }
    // -- pulse and thrust
    if (this.phase < 1) {
      const p0 = this.phase;
      this.phase = Math.min(1, this.phase + dt / this.pulseDur);
      const dc = pulseA(this.phase - 0.04) - pulseA(p0 - 0.04);
      if (dc > 0) this.vel.addScaledVector(this.axis, dc * this.kick * this.pulseStrength * (this.controlled ? 1.5 : 1));
    }
    this.vel.multiplyScalar(Math.exp(-dt * 0.9));
    this.pos.addScaledVector(this.vel, dt);
    this.quat.setFromUnitVectors(UP, this.axis);
    v1.copy(this.vel).multiplyScalar(-1 / this.scale).applyQuaternion(q1.copy(this.quat).invert());
    if (v1.lengthSq() > 1.44) v1.setLength(1.2);
    this.velObj.lerp(v1, 1 - Math.exp(-dt * 1.6));

    // -- the alarm, then the dark while it recharges
    if (this.alarmT >= 0) {
      const t0 = this.alarmT;
      this.alarmT += dt;
      // A few points of light thrown off the wave as it goes round.
      while (this._sparks < 4 && t0 <= this._sparks * 0.42 && this.alarmT > this._sparks * 0.42 - 1e-9) {
        const a = 7 * this._sparks * 0.42 + this._sparks * 2.1;
        v1.set(Math.cos(a) * 0.8, 0.2, Math.sin(a) * 0.8).multiplyScalar(this.scale).applyQuaternion(this.quat).add(this.pos);
        if (world.flash) world.flash(v1.x, v1.y, v1.z, { duration: 0.5 + 0.12 * this._sparks, size: this.scale * (this._sparks ? 0.55 : 1.6), hue: 0.04, strength: this._sparks ? 3.2 : 1.6 });
        this._sparks++;
      }
      if (this.alarmT > ALARM_SECONDS) this.alarmT = -1;
    } else if (this.charge < 1) this.charge = Math.min(1, this.charge + dt / this.recharge);

    // -- the long tentacle follows the path the bell has taken
    if (fine) {
      const T = this.trail, seg = this.trailSeg;
      this._root(v1);
      T[0] = v1.x; T[1] = v1.y; T[2] = v1.z;
      for (let i = 1; i < TRAIL_N; i++) {
        const o = i * 3, p = o - 3;
        const dx = T[o] - T[p], dy = T[o + 1] - T[p + 1], dz = T[o + 2] - T[p + 2];
        const k = seg / (Math.hypot(dx, dy, dz) || 1e-6);
        T[o] = T[p] + dx * k; T[o + 1] = T[p + 1] + dy * k; T[o + 2] = T[p + 2] + dz * k;
      }
      this._trailStale = false;
    } else this._trailStale = true;
  }

  render(world, camera) {
    if (this._trailStale) { this._layTrail(); this._trailStale = false; }
    const o = this.object;
    o.position.copy(this.pos);
    o.quaternion.copy(this.quat);
    this.ua.uPhase.value = this.phase;
    this.ua.uAlarm.value = this.alarmT;
    const inv = q1.copy(this.quat).invert(), k = 1 / this.scale;
    v1.copy(camera.position).sub(this.pos).applyQuaternion(inv).multiplyScalar(k);
    this.ua.uCamObj.value.copy(v1);
    const T = this.trail, U3 = this.ua.uTrail.value;
    for (let i = 0; i < TRAIL_N; i++) {
      U3[i].set(T[i * 3] - this.pos.x, T[i * 3 + 1] - this.pos.y, T[i * 3 + 2] - this.pos.z).applyQuaternion(inv).multiplyScalar(k);
    }
    const lod = v1.length() * this.scale > 5 && !this.watched ? AG.bellLow : AG.bell;
    if (this.bell.geometry !== lod) this.bell.geometry = lod;
  }

  // -- inhabiting
  actions() {
    return [
      { id: 'pulse', label: 'Pulse', key: 'action1', hold: true },
      { id: 'alarm', label: 'Sound the alarm', key: 'action2', disabled: this.charge < 1 || this.alarmT >= 0 },
    ];
  }
  controlHint() { return 'Tilt the bell with the movement keys. Stop pulsing to coast.'; }
  act(id) {
    if (id === 'pulse' && this.phase > 0.82) this.startPulse(1.1);
    if (id === 'alarm') this.alarm();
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
  onInhabit() { this.gap = Infinity; this.disturbed = 0; }
  onRelease() { this.gap = 0.6 + this.rand(); this.wantAxis.copy(this.axis); }

  save() {
    return [this.pos.x, this.pos.y, this.pos.z, this.vel.x, this.vel.y, this.vel.z, this.axis.x, this.axis.y, this.axis.z,
      this.phase, Math.min(this.gap, 9), this.mode === 'rest' ? 1 : 0, this.modeT, this.charge, this.alarmT];
  }
  load(a) {
    if (!Array.isArray(a) || a.length < 15 || !a.every(Number.isFinite)) return;
    this.pos.set(a[0], a[1], a[2]); this.vel.set(a[3], a[4], a[5]);
    this.axis.set(a[6], a[7], a[8]).normalize(); this.wantAxis.copy(this.axis);
    this.phase = clamp(a[9], 0, 1); this.gap = a[10]; this.mode = a[11] ? 'rest' : 'swim'; this.modeT = a[12];
    this.charge = clamp(a[13], 0, 1);
    this.alarmT = a[14] >= 0 && a[14] < ALARM_SECONDS ? a[14] : -1;
    this._sparks = 4; // a display restored part-way through does not throw its sparks again
    this.quat.setFromUnitVectors(UP, this.axis);
    this._layTrail();
  }
}
