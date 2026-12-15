// Shared uniforms, GLSL and the material builder every object in the ocean uses.
//
// All shading works in camera-relative, world-axis coordinates (`vRel`). three.js builds the
// model-view matrix in double precision on the CPU, so positions stay exact 11 km down where
// absolute float32 world coordinates would visibly jitter.

import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uCamPos: { value: new THREE.Vector3() },
  uCamRel: { value: new THREE.Vector3() }, // camera position minus the snapped noise origin
  uOrigin: { value: new THREE.Vector3() }, // noise origin, snapped to 64 m
  uAmb: { value: new THREE.Vector3(0.1, 0.5, 0.5) },
  uKd: { value: new THREE.Vector3(0.2, 0.05, 0.06) },
  uC: { value: new THREE.Vector3(0.5, 0.12, 0.14) },
  uSunDir: { value: new THREE.Vector3(0.3, 0.9, 0.2).normalize() },
  uSunGlow: { value: 1 },
  uDirect: { value: 1 }, // how directional sunlight still is at this depth
  uCaustic: { value: 1 },
  uDay: { value: 1 },
  uSwell: { value: new THREE.Vector4(0.94, 0.34, 0.55, 0.7) }, // dir.x, dir.z, amplitude (m), angular frequency
  uLampPos: { value: new THREE.Vector4(0, 0, 0, 0) }, // xyz, w = on
  uLampDir: { value: new THREE.Vector4(0, 0, -1, 0.97) }, // xyz, w = cos(outer angle)
  uLampCol: { value: new THREE.Vector3(1.0, 0.97, 0.88) },
  uSelfGlow: { value: 0 },
  uSilt: { value: 0 },
  uWarm: { value: new THREE.Vector3() }, // extra red and yellow in direct sun near the surface
  uPxAngle: { value: 0.001 }, // angular size of one pixel (radians), for hairline geometry
};

export const GLSL_UNIFORMS = /* glsl */ `
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamRel;
uniform vec3 uOrigin;
uniform vec3 uAmb;
uniform vec3 uKd;
uniform vec3 uC;
uniform vec3 uSunDir;
uniform float uSunGlow;
uniform float uDirect;
uniform float uCaustic;
uniform float uDay;
uniform vec4 uSwell;
uniform vec4 uLampPos;
uniform vec4 uLampDir;
uniform vec3 uLampCol;
uniform float uSelfGlow;
uniform float uSilt;
uniform vec3 uWarm;
uniform float uPxAngle;
`;

export const GLSL_NOISE = /* glsl */ `
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3 hash33(vec3 p3){ p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
float vnoise3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.0 + 17.0; a *= 0.5; } return s; }
float fbm3(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise3(p); p = p * 2.0 + 11.0; a *= 0.5; } return s; }
// Interleaved gradient noise for dithering.
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

// Swell: the same surge moves kelp, particles, caustics and drifting animals. It decays
// with depth the way wave orbital motion does.
export const GLSL_SWELL = /* glsl */ `
float swellDecay(float depth){ return exp(-max(depth, 0.0) * 0.045); }
vec3 swellAt(vec3 worldPos, float t){
  vec2 d = uSwell.xy;
  float ph = uSwell.w * t - dot(d, worldPos.xz) * 0.05;
  float s = sin(ph) + 0.35 * sin(ph * 2.3 + 1.7 + worldPos.z * 0.021);
  float a = uSwell.z * swellDecay(-worldPos.y);
  return vec3(d.x * s, 0.18 * cos(ph), d.y * s) * a;
}
`;

// The water itself: wavelength-dependent absorption along the view path and light scattered
// into it. Scattered light depends on where you look: up is bright, the sun side glows, and
// almost nothing returns from below, so there is no single fog colour.
export const GLSL_MEDIUM = /* glsl */ `
vec3 oceanInscatter(vec3 dir, float dist){
  float dy = dir.y;
  vec3 k = max(uC - uKd * dy, vec3(0.004));
  float up = 0.5 + 0.5 * dy;
  float phase = 0.025 + 0.9 * up * up * up;
  float sd = max(dot(dir, uSunDir), 0.0);
  float sun = pow(sd, 7.0) * 0.5 + pow(sd, 60.0) * 1.1;
  vec3 src = uAmb * (phase + uSunGlow * sun * vec3(1.0, 0.96, 0.84));
  return src * (uC / k) * (1.0 - exp(-k * dist));
}
vec3 applyMedium(vec3 col, vec3 rel){
  float d = length(rel);
  vec3 dir = rel / max(d, 1e-4);
  return col * exp(-uC * d) + oceanInscatter(dir, d);
}
`;

export const GLSL_LIGHT = /* glsl */ `
// Caustic light pattern, drifting with the swell.
float causticPattern(vec2 p, float t){
  vec2 q = p * 0.95;
  float a = 0.0;
  mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
  vec2 w = vec2(0.0);
  for (int i = 0; i < 3; i++){
    q = m * q * 1.37 + vec2(t * 0.11, -t * 0.07);
    w += vec2(sin(q.y * 1.3 + t * 0.6), cos(q.x * 1.1 - t * 0.5)) * 0.55;
    vec2 s = sin(q + w);
    a += abs(s.x * s.y);
  }
  a = 1.0 - a / 3.0;
  return a * a * a * a * 5.2;
}
float causticAt(vec3 wp){
  float depth = max(-wp.y, 0.0);
  // Project along the refracted sun direction up to the surface so shafts and floor patterns agree.
  vec2 sp = wp.xz + uSunDir.xz * (depth / max(uSunDir.y, 0.2));
  vec3 sw = swellAt(vec3(sp.x, 0.0, sp.y), uTime);
  float sharp = causticPattern(sp + sw.xz * 0.6, uTime);
  float soft = mix(sharp, 1.0, clamp(depth / 55.0, 0.0, 1.0));
  return mix(1.0, soft, uCaustic);
}
vec3 lampAt(vec3 wp, out vec3 L){
  vec3 toL = uLampPos.xyz - wp;
  float d = length(toL);
  L = toL / max(d, 1e-4);
  float cs = dot(-L, uLampDir.xyz);
  float cone = smoothstep(uLampDir.w, mix(uLampDir.w, 1.0, 0.55), cs);
  // A collimated lamp: gentle falloff, so it reaches about twenty metres through clear water
  // without burning out whatever is a metre from the lens.
  float att = 1.0 / (1.0 + 0.008 * d * d);
  return uLampCol * (uLampPos.w * cone * att * 2.8) * exp(-uC * d);
}
vec3 selfGlowAt(vec3 rel){
  float d2 = dot(rel, rel);
  return vec3(0.42, 0.62, 0.9) * (uSelfGlow / (1.0 + d2 * 0.22));
}
// Shade an opaque or translucent surface.
// trans: how much light passes through thin tissue; spec: specular strength.
vec3 oceanShade(vec3 wp, vec3 rel, vec3 N, vec3 V, vec3 albedo, vec3 transCol, float trans, float spec, float gloss){
  float dz = uCamPos.y - wp.y;
  vec3 E = uAmb * exp(-uKd * clamp(dz, -40.0, 400.0));
  vec3 Ld = normalize(mix(vec3(0.0, 1.0, 0.0), uSunDir, uDirect));
  float ndl = dot(N, Ld);
  float wrap = max((ndl + 0.35) / 1.35, 0.0);
  float ca = causticAt(wp);
  float hemi = 0.5 + 0.5 * N.y;
  vec3 Es = E + uWarm * exp(-0.09 * clamp(dz, -40.0, 400.0));
  vec3 light = E * mix(0.16, 0.48, hemi) + Es * ((0.32 + 0.95 * uDirect) * wrap * ca);
  // Light transmitted through thin tissue from behind.
  float back = max(-ndl, 0.0);
  float through = pow(max(dot(-V, Ld), 0.0), 3.0) * 0.9 + back * 0.6;
  vec3 col = albedo * light + transCol * Es * (trans * through * (0.6 + 1.2 * uDirect) * ca);
  vec3 H = normalize(Ld + V);
  col += Es * spec * pow(max(dot(N, H), 0.0), gloss) * (0.3 + 1.7 * uDirect) * ca;
  // Visitor's lamp and the faint glow of the visitor's own instruments.
  vec3 L;
  vec3 lamp = lampAt(wp, L);
  float lnl = max(dot(N, L), 0.0);
  col += albedo * lamp * lnl + transCol * lamp * (trans * (0.25 + 0.6 * max(-dot(N, L), 0.0)));
  col += lamp * spec * pow(max(dot(N, normalize(L + V)), 0.0), gloss) * 0.6;
  col += albedo * selfGlowAt(rel) * (0.35 + 0.65 * max(dot(N, V), 0.0));
  return col;
}
`;

export const GLSL_ALL = GLSL_UNIFORMS + GLSL_NOISE + GLSL_SWELL + GLSL_MEDIUM + GLSL_LIGHT;

// Anatomy controls: peel layers, isolate one structure, and a soft cutaway plane.
export const GLSL_ANATOMY = /* glsl */ `
uniform float uPeel;      // 0..1 slider: structures with a lower layer value fade away
uniform float uLayer;     // this structure's depth in the body (0 = outermost)
uniform float uIso;       // 1 when this structure is isolated or nothing is, else ghost level
uniform vec4 uCutPlane;   // xyz normal (object space), w offset; cut removes the positive side
uniform float uCutOn;
uniform float uDetail;    // 0..1 fade-in of fine detail as the camera approaches
float anatomyAlpha(vec3 objPos){
  float peel = 1.0 - smoothstep(uLayer - 0.035, uLayer + 0.035, uPeel);
  float cut = 1.0;
  if (uCutOn > 0.001) {
    float sd = dot(objPos, uCutPlane.xyz) + uCutPlane.w;
    cut = mix(1.0, 1.0 - smoothstep(-0.004, 0.012, sd), uCutOn);
  }
  return peel * cut * uIso;
}
`;

export function anatomyUniforms(layer = 0) {
  return {
    uPeel: { value: 0 },
    uLayer: { value: layer },
    uIso: { value: 1 },
    uCutPlane: { value: new THREE.Vector4(1, 0, 0, 0) },
    uCutOn: { value: 0 },
    uDetail: { value: 1 },
  };
}

const VERT_HEAD = /* glsl */ `
varying vec3 vRel;
varying vec3 vNrm;
varying vec3 vObj;
varying vec2 vUv;
`;

/**
 * Build a ShaderMaterial wired to the shared ocean lighting and medium.
 *
 * opts.vertexPars / vertexDeform: GLSL. `vertexDeform` may edit `transformed` and `objectNormal`.
 * opts.fragPars / fragSurface: GLSL. `fragSurface` may set albedo, alpha, emissive, N, trans, spec, gloss.
 * opts.unlit: skip lighting (emissive only).
 */
export function oceanMaterial(opts = {}) {
  const {
    uniforms = {}, vertexPars = '', vertexDeform = '', vertexPost = '', fragPars = '', fragSurface = '',
    transparent = false, side = THREE.FrontSide, depthWrite = !transparent, blending = THREE.NormalBlending,
    defines = {}, anatomy = false, dither = false, unlit = false, name = 'ocean', noMedium = false, premult = false,
  } = opts;

  const vertexShader = /* glsl */ `
${GLSL_UNIFORMS}
${GLSL_NOISE}
${GLSL_SWELL}
${VERT_HEAD}
${vertexPars}
void main(){
  vUv = uv;
  vec3 transformed = position;
  vec3 objectNormal = normal;
  ${vertexDeform}
  vObj = transformed;
  vec3 tn = objectNormal;
  vec4 mvPosition = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    mat3 im = mat3(instanceMatrix);
    tn /= vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
    tn = im * tn;
    mvPosition = instanceMatrix * mvPosition;
  #endif
  tn = normalMatrix * tn;
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;
  vRel = mvPosition.xyz * mat3(viewMatrix);
  vNrm = normalize(tn * mat3(viewMatrix));
  ${vertexPost}
}`;

  const fragmentShader = /* glsl */ `
${GLSL_ALL}
${anatomy ? GLSL_ANATOMY : ''}
${VERT_HEAD}
${fragPars}
void main(){
  vec3 N = normalize(vNrm);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vRel);
  vec3 wp = uCamPos + vRel;
  vec3 albedo = vec3(0.5);
  float alpha = 1.0;
  vec3 emissive = vec3(0.0);
  float trans = 0.0;
  float spec = 0.0;
  float gloss = 24.0;
  vec3 transCol = vec3(-1.0);
  float lit = -1.0; // premultiplied materials: how strongly the surface scatters light, apart from how much it hides
  ${fragSurface}
  if (transCol.x < 0.0) transCol = albedo;
  ${anatomy ? 'alpha *= anatomyAlpha(vObj);' : ''}
  ${dither ? 'if (alpha < ign(gl_FragCoord.xy) * 0.98 + 0.01) discard; alpha = 1.0;' : (transparent && !premult) ? 'if (alpha < 0.003) discard;' : ''}
  vec3 col = ${unlit ? 'emissive' : 'oceanShade(wp, vRel, N, V, albedo, transCol, trans, spec, gloss) + emissive'};
  ${premult ? `
  // Thin tissue: light it scatters is added on top of the little it hides.
  if (lit < 0.0) lit = alpha;
  ${anatomy ? 'lit *= anatomyAlpha(vObj);' : ''}
  float dd = length(vRel);
  col = col * exp(-uC * dd) * lit + oceanInscatter(vRel / max(dd, 1e-4), dd) * alpha;
  gl_FragColor = vec4(col, alpha);` : `
  ${noMedium ? '' : 'col = applyMedium(col, vRel);'}
  gl_FragColor = vec4(col, alpha);`}
}`;

  const mat = new THREE.ShaderMaterial({
    name,
    uniforms: { ...U, ...(anatomy ? anatomyUniforms(opts.layer ?? 0) : {}), ...uniforms },
    vertexShader,
    fragmentShader,
    transparent: transparent || premult,
    side,
    depthWrite: premult ? false : depthWrite,
    blending: premult ? THREE.CustomBlending : blending,
    defines,
  });
  if (premult) {
    mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.OneFactor; mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  }
  return mat;
}
