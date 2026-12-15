// The sea surface seen from below: Snell's window, sky and sun glitter inside it, and the
// dark mirror of total internal reflection outside it, all broken up by waves.

import * as THREE from 'three';
import { oceanMaterial } from '../core/shading.js';

const FRAG_PARS = /* glsl */ `
uniform vec3 uSunAir;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSunCol;
vec2 waveGrad(vec2 p, float t){
  vec2 g = vec2(0.0);
  // Pixel footprint on the surface: waves smaller than a pixel are faded out, not aliased.
  float px = length(fwidth(p));
  #define WAVE(dx, dy, kk, amp, spd) { vec2 d = vec2(dx, dy); float ph = dot(d, p) * kk + t * spd; g += d * (amp * kk * cos(ph)) * (1.0 - smoothstep(0.5, 1.6, kk * px)); }
  WAVE(uSwell.x, uSwell.y, 0.05, 0.55, -uSwell.w)
  WAVE(0.6, 0.8, 0.21, 0.22, 1.1)
  WAVE(-0.7, 0.71, 0.47, 0.11, 1.7)
  WAVE(0.96, -0.28, 0.93, 0.07, 2.3)
  WAVE(-0.2, -0.98, 1.9, 0.035, 3.1)
  WAVE(0.5, 0.86, 3.7, 0.018, 4.3)
  // Small ripples from noise.
  float e = 0.11;
  vec2 q = p * 1.7 + vec2(t * 0.35, -t * 0.22);
  float n0 = vnoise(q), nx = vnoise(q + vec2(e, 0.0)), ny = vnoise(q + vec2(0.0, e));
  g += vec2(nx - n0, ny - n0) / e * 0.12 * (1.0 - smoothstep(0.12, 0.5, px));
  q = p * 5.3 + vec2(-t * 0.6, t * 0.45);
  n0 = vnoise(q); nx = vnoise(q + vec2(e, 0.0)); ny = vnoise(q + vec2(0.0, e));
  g += vec2(nx - n0, ny - n0) / e * 0.055 * (1.0 - smoothstep(0.04, 0.16, px));
  return g;
}
`;

const FRAG = /* glsl */ `
vec2 p = wp.xz;
float dist = length(vRel);
// Far waves blur together; fade their slope so the horizon does not sparkle.
vec2 g = waveGrad(p, uTime);
vec3 Ns = normalize(vec3(-g.x, 1.0, -g.y));
vec3 I = normalize(vRel);
vec3 T = refract(I, -Ns, 1.333);
vec3 R = reflect(I, -Ns);
float cosI = clamp(dot(-I, -Ns), 0.0, 1.0);
float tir = step(dot(T, T), 1e-4);
// Schlick, water to air.
float f0 = 0.0204;
float cosT = max(T.y, 0.0);
float fres = mix(f0 + (1.0 - f0) * pow(1.0 - cosT, 5.0), 1.0, tir);
vec3 sky = mix(uSkyHorizon, uSkyZenith, pow(clamp(T.y, 0.0, 1.0), 0.55));
float sd = max(dot(T, uSunAir), 0.0);
sky += uSunCol * (pow(sd, 1400.0) * 90.0 + pow(sd, 90.0) * 2.6 + pow(sd, 9.0) * 0.5);
// Outside the window the surface mirrors the darker water below.
vec3 mirror = oceanInscatter(normalize(vec3(R.x, -abs(R.y) - 0.05, R.z)), 400.0) * 1.6 + uAmb * 0.02;
emissive = mix(sky, mirror, fres);
`;

export class Surface {
  constructor(scene, env) {
    this.env = env;
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
    geo.rotateX(Math.PI / 2); // faces down
    this.material = oceanMaterial({
      name: 'surface', unlit: true, side: THREE.DoubleSide, fragPars: FRAG_PARS, fragSurface: FRAG,
      uniforms: { uSunAir: { value: env.sunAir }, uSkyZenith: { value: env.skyZenith }, uSkyHorizon: { value: env.skyHorizon }, uSunCol: { value: env.sunCol } },
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.scale.set(2400, 1, 2400);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5;
    scene.add(this.mesh);
  }

  update(camera) {
    // Follows the visitor; hidden once the surface is far out of sight.
    this.mesh.visible = camera.position.y > -420;
    this.mesh.position.set(camera.position.x, 0, camera.position.z);
  }
}
