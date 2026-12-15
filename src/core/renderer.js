// Renderer and post pipeline: HDR scene buffer -> light shafts and lamp beam (half res)
// -> bloom -> tone mapping. Includes the quality governor that trades distant effects and
// resolution for frame time before input response suffers.

import * as THREE from 'three';
import { U, GLSL_ALL } from './shading.js';

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const VOL_FRAG = /* glsl */ `
${GLSL_ALL}
uniform sampler2D tDepth;
uniform mat4 uProjInv;
uniform mat4 uCamWorld;
uniform float uShaft;
uniform float uBeam;
uniform float uSteps;
varying vec2 vUv;
float shaftPattern(vec2 p, float t){
  float c = causticPattern(p * 0.33, t * 0.55) / 5.2;
  float gaps = smoothstep(0.25, 0.7, vnoise(p * 0.05 + vec2(t * 0.02, 0.0)));
  return smoothstep(0.08, 0.6, c) * (0.35 + 0.65 * gaps);
}
void main(){
  float z = texture2D(tDepth, vUv).x;
  vec4 vp = uProjInv * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
  vp.xyz /= vp.w;
  vec3 rel = mat3(uCamWorld) * vp.xyz;
  float sceneDist = length(rel);
  vec3 dir = rel / max(sceneDist, 1e-4);
  if (z > 0.999999) sceneDist = 1.0e5;
  float maxD = min(sceneDist, 70.0);
  float ds = maxD / uSteps;
  float jitter = fract(ign(gl_FragCoord.xy) + fract(uTime * 7.13));
  vec3 acc = vec3(0.0);
  float sunPhase = 0.22 + 1.9 * pow(max(dot(dir, uSunDir), 0.0), 3.0);
  for (int i = 0; i < 16; i++){
    if (float(i) >= uSteps || uShaft <= 0.001) break;
    float s = (float(i) + jitter) * ds;
    vec3 wp = uCamPos + dir * s;
    vec3 T = exp(-uC * s);
    if (uShaft > 0.001 && wp.y < -0.05){
      float depth = -wp.y;
      vec2 sp = wp.xz + uSunDir.xz * (depth / max(uSunDir.y, 0.2));
      vec3 sw = swellAt(vec3(sp.x, 0.0, sp.y), uTime);
      float pat = shaftPattern(sp + sw.xz * 0.6, uTime);
      vec3 E = uAmb * exp(-uKd * clamp(uCamPos.y - wp.y, -40.0, 200.0));
      acc += T * E * (pat * sunPhase * uShaft * ds * 0.085);
    }
  }
  // The lamp beam is thin, so it is marched only where this view ray is inside its cone.
  // That keeps the samples where the light is and the beam smooth instead of grainy.
  if (uLampPos.w > 0.001){
    vec3 co = uCamPos - uLampPos.xyz;
    vec3 v = uLampDir.xyz;
    float c2 = uLampDir.w * uLampDir.w;
    float dv = dot(dir, v), cv = dot(co, v);
    float A = dv * dv - c2;
    float B = 2.0 * (dv * cv - dot(dir, co) * c2);
    float C = cv * cv - dot(co, co) * c2;
    float disc = B * B - 4.0 * A * C;
    bool inside0 = cv > 0.0 && C > 0.0;
    float ta = inside0 ? 0.0 : -1.0, tb = maxD;
    if (disc > 0.0 && abs(A) > 1e-6){
      float sq = sqrt(disc);
      float r1 = (-B - sq) / (2.0 * A), r2 = (-B + sq) / (2.0 * A);
      float lo = min(r1, r2), hi = max(r1, r2);
      bool vlo = lo > 0.0 && (cv + lo * dv) > 0.0;
      bool vhi = hi > 0.0 && (cv + hi * dv) > 0.0;
      if (inside0){ if (vlo) tb = lo; else if (vhi) tb = hi; }
      else if (vlo){ ta = lo; if (vhi) tb = hi; }
      else if (vhi){ ta = hi; }
    }
    tb = min(min(tb, maxD), ta + 32.0);
    if (ta >= 0.0 && tb > ta){
      // Samples crowd toward the near end, where the beam is brightest.
      float span = tb - ta;
      vec3 beam = vec3(0.0);
      for (int i = 0; i < 8; i++){
        float u = (float(i) + jitter) / 8.0;
        float s = ta + span * u * u;
        vec3 wp = uCamPos + dir * s;
        vec3 L;
        beam += exp(-uC * s) * lampAt(wp, L) * (2.0 * u);
      }
      acc += beam * (span / 8.0 * uBeam * (1.0 + 6.0 * uSilt));
    }
  }
  gl_FragColor = vec4(acc, 1.0);
}`;

const BLOOM_PRE = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tMap, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture2D(tMap, vUv + uTexel * vec2(0.5, -0.5)).rgb
         + texture2D(tMap, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture2D(tMap, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  float k = max(l - uThreshold, 0.0);
  c *= k / (l + 1e-4);
  gl_FragColor = vec4(min(c, vec3(24.0)), 1.0);
}`;
const BLOOM_DOWN = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tMap, vUv).rgb * 4.0;
  c += texture2D(tMap, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tMap, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tMap, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tMap, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`;
const BLOOM_UP = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tMap, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture2D(tMap, vUv + uTexel * vec2(1.0, 0.0)).rgb
         + texture2D(tMap, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture2D(tMap, vUv + uTexel * vec2(0.0, 1.0)).rgb;
  c = c * 2.0 + texture2D(tMap, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tMap, vUv + uTexel * vec2(1.0, -1.0)).rgb
      + texture2D(tMap, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tMap, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 12.0, 1.0);
}`;

const FINAL_FRAG = /* glsl */ `
uniform sampler2D tScene; uniform sampler2D tVol; uniform sampler2D tBloom;
uniform float uBloom; uniform float uVolOn; uniform vec2 uVolTexel; uniform float uFade; uniform float uGrainT; uniform float uExposure;
varying vec2 vUv;
float ignf(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  vec2 vt = uVolTexel;
  vec3 vol = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) vol += texture2D(tVol, vUv + vec2(float(i), float(j)) * vt).rgb;
  c += vol / 9.0 * uVolOn;
  c += texture2D(tBloom, vUv).rgb * uBloom;
  c *= uExposure;
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot(q, q) * 0.42;
  c = aces(c);
  c = pow(c, vec3(1.0 / 2.2));
  c += (ignf(gl_FragCoord.xy + uGrainT) - 0.5) / 255.0;
  c *= 1.0 - uFade;
  gl_FragColor = vec4(c, 1.0);
}`;

export const QUALITY = {
  low: { scale: 0.7, samples: 0, bloom: false, volSteps: 6, particles: 0.45, detail: 0.6 },
  medium: { scale: 0.85, samples: 2, bloom: true, volSteps: 9, particles: 0.75, detail: 0.85 },
  high: { scale: 1.0, samples: 4, bloom: true, volSteps: 12, particles: 1.0, detail: 1.0 },
};

export class Renderer {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.autoClear = true;
    this.gl.setClearColor(0x000000, 1);
    this.gl.info.autoReset = false;
    this.maxSamples = this.gl.capabilities.maxSamples || 0;

    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.fsQuad.frustumCulled = false;
    this.fsScene.add(this.fsQuad);

    const mk = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.volMat = mk(VOL_FRAG, {
      ...U, tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
      uShaft: { value: 0 }, uBeam: { value: 0.003 }, uSteps: { value: 12 },
    });
    this.preMat = mk(BLOOM_PRE, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.15 } });
    this.downMat = mk(BLOOM_DOWN, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.upMat = mk(BLOOM_UP, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.finalMat = mk(FINAL_FRAG, {
      tScene: { value: null }, tVol: { value: null }, tBloom: { value: null }, uBloom: { value: 0.55 }, uVolOn: { value: 1 },
      uFade: { value: 1 }, uGrainT: { value: 0 }, uExposure: { value: 1.0 }, uVolTexel: { value: new THREE.Vector2() },
    });

    this.width = 1; this.height = 1; this.dpr = 1;
    this.level = 'high';
    this.q = { ...QUALITY.high };
    this.dynScale = 1; // governor-controlled multiplier on top of the quality scale
    this.fade = 1;
    this.exposure = 1;
    this.shaft = 0;
    this._frameTimes = new Float32Array(90);
    this._ftI = 0; this._ftN = 0;
    this._sinceChange = 0;
    this.auto = true;
    this.effects = 1; // governor-controlled 0..1 multiplier for distant effects
    this.rtScene = null;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
  }

  setQuality(level) {
    this.auto = level === 'auto';
    const name = this.auto ? (this.level in QUALITY ? this.level : 'high') : level;
    this.level = name;
    this.q = { ...QUALITY[name] };
    this.dynScale = 1;
    this.effects = 1;
    this._alloc();
  }

  setSize(w, h, dpr) {
    this.width = Math.max(2, w | 0); this.height = Math.max(2, h | 0); this.dpr = Math.min(dpr || 1, 2);
    this.gl.setPixelRatio(1);
    this.gl.setSize(this.width, this.height, false);
    this._alloc();
  }

  _alloc() {
    // Cap internal resolution at roughly 1440p worth of pixels regardless of display density.
    const base = Math.min(this.dpr, 1.5) * this.q.scale * this.dynScale;
    let w = Math.round(this.width * base), h = Math.round(this.height * base);
    const cap = 2560 * 1440;
    if (w * h > cap) { const k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    w = Math.max(2, w); h = Math.max(2, h);
    const samples = Math.min(this.q.samples, this.maxSamples);
    if (this.rtScene && this.rtScene.width === w && this.rtScene.height === h && this.rtScene.samples === samples) return;
    this.rtScene?.depthTexture?.dispose();
    this.rtScene?.dispose();
    this.rtVol?.dispose();
    this.rtB?.forEach((r) => r.dispose());
    const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: true, depthTexture, stencilBuffer: false });
    this.rtScene.texture.minFilter = this.rtScene.texture.magFilter = THREE.LinearFilter;
    const half = (d) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / d)), Math.max(2, Math.round(h / d)), { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false });
    this.rtVol = half(2);
    this.rtB = [half(2), half(4), half(8), half(16), half(32)];
    this.rw = w; this.rh = h;
  }

  _pass(mat, target) {
    this.fsQuad.material = mat;
    this.gl.setRenderTarget(target);
    this.gl.render(this.fsScene, this.fsCam);
  }

  render(scene, camera, realTime) {
    const gl = this.gl;
    gl.info.reset();
    gl.setRenderTarget(this.rtScene);
    gl.clear();
    gl.render(scene, camera);

    const volOn = (this.shaft > 0.002 || U.uLampPos.value.w > 0.002) && this.effects > 0.05;
    if (volOn) {
      const m = this.volMat.uniforms;
      m.tDepth.value = this.rtScene.depthTexture;
      m.uProjInv.value.copy(camera.projectionMatrixInverse);
      m.uCamWorld.value.copy(camera.matrixWorld);
      m.uShaft.value = this.shaft * this.effects;
      m.uSteps.value = Math.max(4, Math.round(this.q.volSteps * (0.5 + 0.5 * this.effects)));
      this._pass(this.volMat, this.rtVol);
    }

    const bloomOn = this.q.bloom && this.effects > 0.3;
    if (bloomOn) {
      const B = this.rtB;
      this.preMat.uniforms.tMap.value = this.rtScene.texture;
      this.preMat.uniforms.uTexel.value.set(1 / this.rw, 1 / this.rh);
      this._pass(this.preMat, B[0]);
      for (let i = 1; i < B.length; i++) {
        this.downMat.uniforms.tMap.value = B[i - 1].texture;
        this.downMat.uniforms.uTexel.value.set(1 / B[i - 1].width, 1 / B[i - 1].height);
        this._pass(this.downMat, B[i]);
      }
      gl.autoClear = false;
      for (let i = B.length - 1; i > 0; i--) {
        this.upMat.uniforms.tMap.value = B[i].texture;
        this.upMat.uniforms.uTexel.value.set(1 / B[i].width, 1 / B[i].height);
        this._pass(this.upMat, B[i - 1]);
      }
      gl.autoClear = true;
    }

    const f = this.finalMat.uniforms;
    f.tScene.value = this.rtScene.texture;
    f.tVol.value = volOn ? this.rtVol.texture : this.black;
    f.uVolOn.value = volOn ? 1 : 0;
    f.uVolTexel.value.set(1 / this.rtVol.width, 1 / this.rtVol.height);
    f.tBloom.value = bloomOn ? this.rtB[0].texture : this.black;
    f.uFade.value = this.fade;
    f.uExposure.value = this.exposure;
    f.uGrainT.value = (realTime * 60) % 64;
    this._pass(this.finalMat, null);
  }

  /** Feed the governor one frame time in ms. Only acts in auto mode. */
  govern(ms, dt) {
    this._frameTimes[this._ftI] = ms;
    this._ftI = (this._ftI + 1) % this._frameTimes.length;
    this._ftN = Math.min(this._ftN + 1, this._frameTimes.length);
    this._sinceChange += dt;
    if (!this.auto || this._ftN < 60 || this._sinceChange < 1.5) return;
    let sum = 0;
    for (let i = 0; i < this._ftN; i++) sum += this._frameTimes[i];
    const avg = sum / this._ftN;
    if (avg > 19) {
      // Too slow: first shed distant effects, then resolution, then a whole quality level.
      if (this.effects > 0.35) this.effects = Math.max(0.3, this.effects - 0.2);
      else if (this.dynScale > 0.72) { this.dynScale = Math.max(0.7, this.dynScale - 0.1); this._alloc(); }
      else if (this.level !== 'low') { this.level = this.level === 'high' ? 'medium' : 'low'; this.q = { ...QUALITY[this.level] }; this.dynScale = 1; this.effects = 0.6; this._alloc(); }
      this._sinceChange = 0; this._ftN = 0;
    } else if (avg < 12.5 && this._sinceChange > 6) {
      if (this.dynScale < 1) { this.dynScale = Math.min(1, this.dynScale + 0.1); this._alloc(); }
      else if (this.effects < 1) this.effects = Math.min(1, this.effects + 0.2);
      else if (this.level !== 'high' && avg < 9) { this.level = this.level === 'low' ? 'medium' : 'high'; this.q = { ...QUALITY[this.level] }; this.effects = 0.6; this._alloc(); }
      this._sinceChange = 0; this._ftN = 0;
    }
  }

  describe() {
    const g = this.gl.getContext();
    const ext = g.getExtension('WEBGL_debug_renderer_info');
    return {
      gpu: ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER),
      canvas: `${this.width}x${this.height}`,
      internal: `${this.rw}x${this.rh}`,
      quality: this.auto ? `auto (${this.level})` : this.level,
      msaa: this.rtScene.samples,
      bloom: this.q.bloom,
      effects: +this.effects.toFixed(2),
      dynScale: +this.dynScale.toFixed(2),
    };
  }
}
