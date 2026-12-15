// Drifting particles (plankton, marine snow, silt) and brief bioluminescent flashes.
// Particles live in a box that wraps around the visitor, so the same few thousand points
// are reused everywhere from the kelp canopy to the trench floor.

import * as THREE from 'three';
import { U, GLSL_ALL } from '../core/shading.js';
import { mulberry32, smoothstep, damp } from '../core/rng.js';

const VERT = /* glsl */ `
${GLSL_ALL}
attribute vec4 aSeed;
uniform vec3 uBox;
uniform vec3 uShift;     // (camera position + drift) modulo box, computed in double precision
uniform float uDensity;
uniform float uSize;
uniform float uPx;       // projection scale in pixels
uniform float uWobble;
varying vec3 vRel;
varying float vAlpha;
varying float vSeed;
void main(){
  vec3 rel = (fract(aSeed.xyz - uShift / uBox) - 0.5) * uBox;
  vec3 wp = uCamPos + rel;
  // The swell carries every particle; each also tumbles a little on its own.
  rel += swellAt(wp, uTime) * 1.0;
  float ph = aSeed.w * 61.0;
  rel += vec3(sin(uTime * 0.31 + ph), sin(uTime * 0.23 + ph * 1.7), cos(uTime * 0.27 + ph * 2.3)) * uWobble;
  vRel = rel;
  vec4 mv = vec4(mat3(viewMatrix) * rel, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.05);
  float size = uSize * (0.35 + 1.3 * aSeed.w * aSeed.w);
  float px = size * uPx / dist;
  float shown = step(fract(aSeed.w * 7.31), uDensity);
  // Keep points at least about 1.3 px wide and dim them instead, so distant flakes do not flicker.
  float clampPx = max(px, 1.3);
  vAlpha = shown * min(1.0, (px * px) / (clampPx * clampPx)) * smoothstep(0.12, 0.5, dist) * (1.0 - smoothstep(0.42, 0.5, length(rel / uBox)));
  vSeed = aSeed.w;
  gl_PointSize = min(clampPx, 40.0);
  if (vAlpha < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const FRAG = /* glsl */ `
${GLSL_ALL}
uniform float uOpacity;
uniform vec3 uTint;
varying vec3 vRel;
varying float vAlpha;
varying float vSeed;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float r2 = dot(q, q) * 4.0;
  float disc = exp(-r2 * 3.2) * (1.0 - smoothstep(0.7, 1.0, r2));
  vec3 wp = uCamPos + vRel;
  float dz = uCamPos.y - wp.y;
  vec3 E = uAmb * exp(-uKd * clamp(dz, -40.0, 200.0));
  vec3 V = normalize(-vRel);
  // Flakes forward-scatter: brightest when the light is behind them.
  float fwdScatter = 0.55 + 2.2 * pow(max(dot(-V, uSunDir), 0.0), 3.0) * uDirect;
  vec3 L;
  vec3 lamp = lampAt(wp, L);
  vec3 col = uTint * (E * fwdScatter * 1.5 + lamp * 2.4 + selfGlowAt(vRel) * 2.0);
  col = applyMedium(col, vRel);
  gl_FragColor = vec4(col, disc * vAlpha * uOpacity);
}`;

function makeLayer(count, box, seed) {
  const rand = mulberry32(seed);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) seeds[i] = rand();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...U, uBox: { value: new THREE.Vector3(box, box, box) }, uShift: { value: new THREE.Vector3() }, uDensity: { value: 1 },
      uSize: { value: 0.004 }, uPx: { value: 800 }, uWobble: { value: 0.03 }, uOpacity: { value: 0.8 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
    },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return { points, mat, box, count, drift: new THREE.Vector3() };
}

const FLASH_VERT = /* glsl */ `
${GLSL_ALL}
attribute vec4 aFlash;   // xyz relative to anchor, w = start time
attribute vec4 aLook;    // duration, size, hue, strength
uniform vec3 uAnchorRel; // anchor minus camera
uniform float uPx;
varying float vI;
varying float vHue;
varying vec3 vRel;
void main(){
  vec3 rel = aFlash.xyz + uAnchorRel;
  vRel = rel;
  float age = (uTime - aFlash.w) / max(aLook.x, 0.01);
  // Quick rise, slow decay: the usual shape of a mechanically triggered flash.
  float env = (age < 0.0 || age > 1.0) ? 0.0 : smoothstep(0.0, 0.12, age) * pow(1.0 - age, 1.6);
  vI = env * aLook.w;
  vHue = aLook.z;
  vec4 mv = vec4(mat3(viewMatrix) * rel, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.1);
  gl_PointSize = clamp(aLook.y * uPx / dist, 2.0, 90.0);
  if (env <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const FLASH_FRAG = /* glsl */ `
${GLSL_ALL}
varying float vI;
varying float vHue;
varying vec3 vRel;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float r = length(q) * 2.0;
  float core = exp(-r * r * 26.0) * 2.2 + exp(-r * r * 4.5) * 0.35;
  core *= 1.0 - smoothstep(0.8, 1.0, r);
  vec3 blue = mix(vec3(0.1, 0.5, 1.0), vec3(0.1, 0.95, 0.75), vHue);
  vec3 col = blue * core * vI * exp(-uC * length(vRel));
  gl_FragColor = vec4(col, 1.0);
}`;

const MAX_FLASH = 96;

export class Particles {
  constructor(scene) {
    this.near = makeLayer(3200, 14, 101);
    this.far = makeLayer(4200, 56, 202);
    // A middle distance, where a lamp beam is widest: this is what shows as falling snow.
    this.mid = makeLayer(5200, 30, 303);
    scene.add(this.near.points, this.mid.points, this.far.points);
    this.mid.mat.uniforms.uSize.value = 0.0075;
    this.near.mat.uniforms.uSize.value = 0.0028;
    this.far.mat.uniforms.uSize.value = 0.011;
    this.sink = 0.012;
    this.densityScale = 1;
    this._dens = { near: 0.6, mid: 0.3, far: 0.6, size: 1, wobble: 0.03, tint: new THREE.Vector3(1, 1, 1) };

    // Flashes.
    const geo = new THREE.BufferGeometry();
    this.flashData = new Float32Array(MAX_FLASH * 4);
    this.flashLook = new Float32Array(MAX_FLASH * 4);
    for (let i = 0; i < MAX_FLASH; i++) this.flashData[i * 4 + 3] = -1e6;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_FLASH * 3), 3));
    this.aFlash = new THREE.BufferAttribute(this.flashData, 4);
    this.aLook = new THREE.BufferAttribute(this.flashLook, 4);
    this.aFlash.setUsage(THREE.DynamicDrawUsage);
    this.aLook.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aFlash', this.aFlash);
    geo.setAttribute('aLook', this.aLook);
    this.flashMat = new THREE.ShaderMaterial({
      uniforms: { ...U, uAnchorRel: { value: new THREE.Vector3() }, uPx: { value: 800 } },
      vertexShader: FLASH_VERT, fragmentShader: FLASH_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.flashes = new THREE.Points(geo, this.flashMat);
    this.flashes.frustumCulled = false;
    this.flashes.renderOrder = 6;
    scene.add(this.flashes);
    this.flashAnchor = new THREE.Vector3();
    this._fi = 0;
    this._rand = mulberry32(909);
    this._ambientTimer = 2;
    this._prevCam = new THREE.Vector3();
    this._stir = 0;
  }

  /** Emit one flash at a world position. */
  flash(x, y, z, simTime, { duration = 0.9, size = 0.05, hue = 0.2, strength = 6 } = {}) {
    const i = this._fi;
    this._fi = (this._fi + 1) % MAX_FLASH;
    const a = this.flashAnchor;
    this.flashData[i * 4] = x - a.x; this.flashData[i * 4 + 1] = y - a.y; this.flashData[i * 4 + 2] = z - a.z; this.flashData[i * 4 + 3] = simTime;
    this.flashLook[i * 4] = duration; this.flashLook[i * 4 + 1] = size; this.flashLook[i * 4 + 2] = hue; this.flashLook[i * 4 + 3] = strength;
    this.aFlash.needsUpdate = true; this.aLook.needsUpdate = true;
  }

  update(camera, env, simTime, simDt, realDt, viewportH) {
    const p = camera.position;
    const depth = env.depth;
    const w = env.water;
    // What is suspended in the water changes with depth and with distance from the bottom.
    const sunlit = 1 - smoothstep(120, 260, depth);
    const snow = smoothstep(900, 4200, depth);
    const silt = w.silt;
    const target = {
      near: 0.34 + 0.36 * sunlit * w.coastal + 0.18 * snow + 0.5 * silt,
      mid: 0.22 + 0.5 * smoothstep(150, 900, depth) + 0.28 * snow + 0.3 * silt,
      far: 0.3 + 0.3 * sunlit + 0.5 * snow + 0.4 * silt,
      size: 1 + 0.9 * snow - 0.2 * silt,
      wobble: 0.02 + 0.03 * sunlit,
    };
    const d = this._dens;
    d.near = damp(d.near, target.near, 1.5, realDt);
    d.mid = damp(d.mid, target.mid, 1.5, realDt);
    d.far = damp(d.far, target.far, 1.5, realDt);
    d.size = damp(d.size, target.size, 1.5, realDt);
    d.wobble = damp(d.wobble, target.wobble, 1.5, realDt);
    // Marine snow sinks; faster flakes in the far layer read as depth.
    const px = viewportH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    for (const [L, dens, sinkMul] of [[this.near, d.near, 0.6], [this.mid, d.mid, 1.0], [this.far, d.far, 1.6]]) {
      L.drift.y -= this.sink * (0.4 + 1.2 * snow + 0.3 * silt) * sinkMul * simDt;
      const u = L.mat.uniforms;
      const b = L.box;
      const mod = (v) => ((v % b) + b) % b;
      u.uShift.value.set(mod(p.x - L.drift.x), mod(p.y - L.drift.y), mod(p.z - L.drift.z));
      u.uDensity.value = Math.min(1, dens * this.densityScale);
      u.uPx.value = px;
      u.uWobble.value = d.wobble;
      u.uOpacity.value = 0.55 + 0.35 * snow + 0.2 * silt;
      u.uTint.value.set(1, 1 - 0.06 * silt, 1 - 0.14 * silt);
    }
    this.near.mat.uniforms.uSize.value = 0.0028 * d.size;
    this.mid.mat.uniforms.uSize.value = 0.0075 * d.size;
    this.far.mat.uniforms.uSize.value = 0.011 * d.size;

    // Keep the flash anchor near the visitor for precision; re-base rarely.
    if (this.flashAnchor.distanceToSquared(p) > 400 * 400) {
      const dx = this.flashAnchor.x - Math.round(p.x), dy = this.flashAnchor.y - Math.round(p.y), dz = this.flashAnchor.z - Math.round(p.z);
      for (let i = 0; i < MAX_FLASH; i++) { this.flashData[i * 4] += dx; this.flashData[i * 4 + 1] += dy; this.flashData[i * 4 + 2] += dz; }
      this.flashAnchor.set(Math.round(p.x), Math.round(p.y), Math.round(p.z));
      this.aFlash.needsUpdate = true;
    }
    this.flashMat.uniforms.uAnchorRel.value.subVectors(this.flashAnchor, p);
    this.flashMat.uniforms.uPx.value = px;

    // Below the reach of daylight: rare spontaneous flashes, and flashes stirred up by movement.
    const dark = smoothstep(650, 1050, depth) * (1 - smoothstep(4200, 5200, depth) * 0.7);
    if (dark > 0.01 && simDt > 0) {
      const r = this._rand;
      this._ambientTimer -= simDt * dark;
      if (this._ambientTimer <= 0) {
        // Long, uneven gaps so darkness has room between events.
        this._ambientTimer = 2.5 + r() * r() * 16;
        const n = r() < 0.25 ? 2 + Math.floor(r() * 3) : 1;
        const dist = 6 + r() * 34, th = r() * 6.283, el = (r() - 0.5) * 1.6;
        const cx = p.x + Math.cos(th) * Math.cos(el) * dist, cy = p.y + Math.sin(el) * dist, cz = p.z + Math.sin(th) * Math.cos(el) * dist;
        for (let k = 0; k < n; k++) {
          this.flash(cx + (r() - 0.5) * 1.2, cy + (r() - 0.5) * 1.2, cz + (r() - 0.5) * 1.2, simTime + k * (0.15 + r() * 0.4),
            { duration: 0.5 + r() * 1.6, size: 0.03 + r() * 0.05, hue: r() * 0.5, strength: 3 + r() * 6 });
        }
      }
      const speed = this._prevCam.distanceTo(p) / Math.max(realDt, 1e-3);
      this._stir += Math.min(speed, 30) * simDt * dark * 0.05;
      while (this._stir > 1) {
        this._stir -= 1 + r() * 2;
        const dist = 0.8 + r() * 4, th = r() * 6.283, el = (r() - 0.5) * 2.4;
        this.flash(p.x + Math.cos(th) * Math.cos(el) * dist, p.y + Math.sin(el) * dist, p.z + Math.sin(th) * Math.cos(el) * dist, simTime,
          { duration: 0.35 + r() * 0.7, size: 0.012 + r() * 0.02, hue: r() * 0.6, strength: 2.5 + r() * 4 });
      }
    }
    this._prevCam.copy(p);
  }
}
