// Development stage: the world without the app shell, for looking at one thing at a time.
import * as THREE from 'three';
import '../src/style.css';
import { Renderer } from '../src/core/renderer.js';
import { Environment } from '../src/world/environment.js';
import { Terrain } from '../src/world/terrain.js';
import { Surface } from '../src/world/surface.js';
import { Kelp } from '../src/world/kelp.js';
import { Particles } from '../src/world/particles.js';
import { Backdrop } from '../src/world/backdrop.js';
import { SimClock } from '../src/core/clock.js';
import { AnimalManager } from '../src/animals/base.js';
import { U } from '../src/core/shading.js';

export function makeStage({ kelp = true } = {}) {
  const canvas = document.getElementById('view');
  const R = new Renderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 1600);
  camera.rotation.order = 'YXZ';
  const env = new Environment();
  const backdrop = new Backdrop(scene);
  const terrain = new Terrain(scene);
  const surface = new Surface(scene, env);
  const kelpF = kelp ? new Kelp(scene) : null;
  const particles = new Particles(scene);
  const clock = new SimClock();
  const animals = new AnimalManager(scene);
  const world = {
    clock, env, particles, kelp: kelpF, animals, threats: [], realDt: 0.016,
    visitor: { pos: camera.position, speed: 0, quiet: true },
    flash: (x, y, z, o) => particles.flash(x, y, z, clock.time, o),
  };
  const state = { pos: [-38, -10.5, 14], yaw: -1.05, pitch: 0.62, fov: 62 };
  const extra = [];
  function resize() { R.setSize(innerWidth, innerHeight, devicePixelRatio); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  R.setQuality('high'); R.fade = 0;
  function frame(dt) {
    world.realDt = dt;
    world.threats.length = 0;
    clock.tick(dt);
    if (camera.fov !== state.fov) { camera.fov = state.fov; camera.updateProjectionMatrix(); }
    camera.position.set(...state.pos); camera.rotation.set(state.pitch, state.yaw, 0); camera.updateMatrixWorld(true);
    env.update(clock.hours, clock.time, camera, dt);
    U.uPxAngle.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / R.rh;
    R.shaft = env.shaft;
    terrain.setCenter(camera.position.x, camera.position.z); terrain.update(50);
    backdrop.update(camera); surface.update(camera);
    if (kelpF) kelpF.update(camera);
    animals.update(clock.dt, world, camera);
    for (const f of extra) f(clock.dt, dt);
    particles.update(camera, env, clock.time, clock.dt, dt, R.rh);
    R.render(scene, camera, clock.time);
  }
  const stage = { R, scene, camera, env, clock, animals, world, state, frame, extra, particles, terrain };
  window.__dev = stage;
  let last = performance.now();
  function loop(now) { const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!window.__manual) frame(dt); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  return stage;
}
