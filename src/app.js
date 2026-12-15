// The dive itself: one loop that reads input, advances the shared simulation clock, moves
// the camera in real time (so it stays usable while time is paused), streams the nearby
// world and draws it. Nothing here scores, counts down or ends.

import * as THREE from 'three';
import { Renderer } from './core/renderer.js';
import { SimClock } from './core/clock.js';
import { Input } from './core/input.js';
import { loadSave, writeSave, clearSave, defaultSettings } from './core/store.js';
import { U } from './core/shading.js';
import { damp, clamp } from './core/rng.js';
import { Environment } from './world/environment.js';
import { Terrain } from './world/terrain.js';
import { Surface } from './world/surface.js';
import { Kelp } from './world/kelp.js';
import { Particles } from './world/particles.js';
import { Backdrop } from './world/backdrop.js';
import { SITES, zoneAt, floorY, BOUNDS } from './world/geography.js';
import { populateShallows, populateDeep } from './world/population.js';
import { CameraRig } from './camera/rig.js';
import { AnimalManager } from './animals/base.js';
import { FlowTracer } from './animals/jelly.js';
import { UI } from './ui/ui.js';
import { Sound } from './audio/sound.js';
import { Tour } from './tour.js';
import { Benchmark } from './bench.js';

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
// Where a fresh dive begins: under the canopy, looking up toward the sun.
const OPENING = { pos: [-38, -10.5, 14], yaw: -2.2, pitch: 0.8 };

export class App {
  constructor(canvas, uiRoot) {
    const t0 = performance.now();
    const { save, problem } = loadSave();
    this.saved = save;
    this.saveProblem = problem;
    this.settings = save ? save.settings : defaultSettings();
    this.bookmarks = save ? save.bookmarks : [];

    this.canvas = canvas;
    const R = (this.R = new Renderer(canvas));
    this.sites = SITES;
    this.U = U; // the shared water uniforms, for the checks in tests/
    this.inputMs = [];
    R.setQuality(this.settings.quality);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.07, 1600);
    this.camera.rotation.order = 'YXZ';
    this.clock = new SimClock();
    this.env = new Environment();
    this.backdrop = new Backdrop(this.scene);
    this.terrain = new Terrain(this.scene);
    this.surface = new Surface(this.scene, this.env);
    this.kelp = new Kelp(this.scene);
    this.particles = new Particles(this.scene);
    this.input = new Input(canvas, this.settings);
    this.rig = new CameraRig(this.camera, this.input, this.settings);
    this.rig.kelp = this.kelp;
    this.rig.onRelease = (a) => this._released(a);
    this.animals = new AnimalManager(this.scene);
    this.flow = new FlowTracer(this.scene);
    this.whaleFall = null;
    this.world = {
      clock: this.clock, env: this.env, particles: this.particles, kelp: this.kelp, animals: this.animals,
      threats: [], realDt: 0.016, flow: this.flow,
      visitor: { pos: this.rig.pos, speed: 0, quiet: false },
      flash: (x, y, z, o) => this.particles.flash(x, y, z, this.clock.time, o),
      slowFor: (seconds, scale) => this.slowFor(seconds, scale),
    };
    populateShallows(this);

    this.selected = null;
    this.phase = 'menu'; // menu | dive
    this.hidden = false; // overlays hidden by the visitor
    this.slow = null;
    this.frameNo = 0;
    this.last = 0;
    this.saveTimer = 0;
    this.hover = null;
    this.warm = []; // objects whose shaders still need compiling
    this.deepReady = false;
    this.fadeBase = 1;
    this.firstFrameAt = 0;
    this.bootMs = 0;
    this.frameMs = 16.7;
    this.stats = null; // set by the benchmark to record frame times

    this.rig.pos.set(...OPENING.pos); this.rig.yaw = OPENING.yaw; this.rig.pitch = OPENING.pitch;
    this._setupOpening();

    this.sound = new Sound(this);
    this.tour = new Tour(this);
    this.bench = new Benchmark(this);
    this.ui = new UI(this, uiRoot);

    this._resize = this._resize.bind(this);
    addEventListener('resize', this._resize);
    this._resize();
    const persist = () => { if (this.phase === 'dive') this.saveNow(); };
    addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); else this.last = 0; });

    // Build the ground under the visitor and compile what the first view needs before showing it.
    this.terrain.setCenter(this.rig.pos.x, this.rig.pos.z);
    for (let i = 0; i < 40 && !this.terrain.ready; i++) this.terrain.update(40);
    this.rig.update(0);
    this.env.update(this.clock.hours, this.clock.time, this.camera, 0);
    this.animals.update(0, this.world, this.camera);
    try { R.gl.compile(this.scene, this.camera); } catch { /* compiled on first draw instead */ }
    this.bootMs = performance.now() - t0;

    this._frame = this._frame.bind(this);
    requestAnimationFrame(this._frame);

    // Deeper habitats arrive while the visitor is still under the kelp.
    populateDeep(this).then(({ added, failed }) => {
      if (this.pendingAnimalState) this.animals.loadState(this.pendingAnimalState);
      for (const a of added) if (a.object) this.warm.push(a.object);
      if (this.whaleFall?.object) this.warm.push(this.whaleFall.object);
      this.deepReady = true;
      this.deepFailed = failed;
      if (failed.length) this.ui.toast(`Some animals could not be loaded (${failed.join(', ')}).`);
    });
  }

  _resize() {
    const w = innerWidth, h = innerHeight;
    this.R.setSize(w, h, devicePixelRatio);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- opening
  /** A fish crosses the sun and a bell catches the light. Both are ordinary residents. */
  _setupOpening() {
    this.opening = null;
    if (this.saved) return;
    const g = this.animals.groups.find((s) => s.id === 'garibaldi');
    if (!g) return;
    this.opening = { shoal: g, t: 0, done: false };
  }

  _runOpening(dt) {
    const o = this.opening;
    if (!o || o.done) return;
    const g = o.shoal;
    if (o.t === 0) {
      // Start the fish to one side of the sun as seen from here, heading across it.
      const s = U.uSunDir.value;
      v1.copy(this.rig.pos).addScaledVector(s, 5.2);
      this.camera.matrixWorld.extractBasis(v2, new THREE.Vector3(), new THREE.Vector3());
      g.pos[0].copy(v1).addScaledVector(v2, -2.6);
      g.vel[0].copy(v2).multiplyScalar(0.62);
      g.vel[0].y -= 0.04;
      g.ctrl = 0;
    }
    o.t += dt;
    if (o.t > 9 || this.selected === g.member(0)) {
      if (g.ctrl === 0 && !g.member(0).controlled) g.ctrl = -1;
      o.done = true;
    }
  }

  // ---------------------------------------------------------------- starting and resuming
  begin(how) {
    if (this.phase === 'dive' && how !== 'tour') return;
    this.phase = 'dive';
    this.sound.start();
    if (how === 'resume' && this.saved) {
      const s = this.saved;
      this.clock.time = s.clock.time;
      if ([0.1, 0.25, 0.5, 1, 2, 4, 8, 16].includes(s.clock.scale)) this.clock.scale = s.clock.scale;
      this.env.lampOn = !!s.lamp;
      this.animals.loadState(s.animals);
      this.pendingAnimalState = this.deepReady ? null : s.animals;
      this.fadeBase = 1;
      this.rig.travelTo(s.cam.pos, s.cam.yaw, s.cam.pitch, { instant: true });
      this.terrain.setCenter(this.rig.pos.x, this.rig.pos.z);
      if (this.opening) { if (this.opening.shoal.ctrl === 0) this.opening.shoal.ctrl = -1; this.opening.done = true; }
    }
    if (how === 'tour') this.tour.start();
    this.ui.onBegin(how);
  }

  // ---------------------------------------------------------------- time
  /** Run time at `scale` for `seconds` of simulated time, then return to the pace before. */
  slowFor(seconds, scale) {
    if (this.slow) return;
    this.slow = { until: this.clock.time + seconds, prev: this.clock.scale, scale };
    this.clock.scale = scale;
    this.clock.paused = false;
  }

  _tickSlow() {
    const s = this.slow;
    if (!s) return;
    // If the visitor changed the pace themselves, leave it where they put it.
    if (this.clock.scale !== s.scale) { this.slow = null; return; }
    if (this.clock.time >= s.until) { this.clock.scale = s.prev; this.slow = null; }
  }

  // ---------------------------------------------------------------- animals
  /** Stay with an animal. kind: observe | follow | inhabit | anatomy */
  select(animal, kind = 'observe') {
    if (!animal || !animal.alive) return;
    const prev = this.selected;
    if (prev && prev !== animal) this._letGo(prev);
    if (prev === animal && animal.controlled && kind !== 'inhabit') { animal.controlled = false; animal.onRelease(this.world); }
    this.selected = animal;
    if (!animal.watched) animal.watched = true;
    if (kind === 'inhabit' && !animal.species.inhabit) kind = 'observe';
    if (kind === 'anatomy' && !animal.anatomy) kind = 'observe';
    this.rig.attach(animal, kind);
    if (kind === 'inhabit' && !animal.controlled) { animal.controlled = true; animal.onInhabit(this.world); }
    if (kind !== 'anatomy' && animal.anatomy) { animal.anatomy.reset(); this.flow.trace = false; }
    this.env.examine = kind === 'anatomy' ? 1 : 0.35;
    this.structureIndex = -1;
    this.ui.onSelection();
    this.sound.blip(kind === 'inhabit' ? 1 : 0);
  }

  _letGo(a) {
    if (a.controlled) { a.controlled = false; a.onRelease(this.world); }
    if (a.watched) a.watched = false;
    if (a.anatomy) a.anatomy.reset();
  }

  /** Leave the animal. The camera stays exactly where it is. */
  release() {
    if (this.rig.target) this.rig.release();
    else if (this.selected) this._released(this.selected);
  }

  _released(a) {
    this._letGo(a);
    if (this.selected === a) this.selected = null;
    this.env.examine = 0;
    this.flow.trace = false;
    this.structureIndex = -1;
    this.ui.onSelection();
  }

  get mode() { return this.rig.mode; }

  /** Step through an animal's structures, isolating each in turn. dir 0 clears. */
  stepStructure(dir) {
    const a = this.selected;
    if (!a?.anatomy) return;
    const S = a.anatomy.structures;
    const n = S.length;
    if (dir === 0) this.structureIndex = -1;
    else {
      let i = (this.structureIndex ?? -1) + dir;
      if (i >= n) i = -1; else if (i < -1) i = n - 1;
      this.structureIndex = i;
    }
    const st = this.structureIndex >= 0 ? S[this.structureIndex] : null;
    a.anatomy.isolated = st ? st.id : null;
    if (st) {
      this.rig.setFocusLocal(v1.set(st.focus[0], st.focus[1], st.focus[2]));
      this.rig.orbit.dist = clamp((st.view ?? 1.2) * a.radius, this.rig.zoomMin, this.rig.zoomMax);
      // The visitor asked for this structure: stand where it can be seen. A structure that
      // sits off the body's axis is viewed from its own side, with the body behind it.
      if (st.el != null) this.rig.orbit.el = st.el;
      v2.copy(v1).applyQuaternion(a.quat);
      if (Math.hypot(v2.x, v2.z) > 0.3) this.rig.orbit.az = Math.atan2(v2.x, v2.z);
    } else {
      this.rig.setFocusLocal(v1.set(0, 0, 0));
    }
    this.ui.onSelection();
  }

  /** Open or close the cutaway, slicing away the half of the body facing the camera. */
  toggleCut() {
    const a = this.selected;
    if (!a?.anatomy) return;
    const an = a.anatomy;
    if (!an.cut) {
      v1.copy(this.rig.pos).sub(a.focusPoint(v2)).applyQuaternion(a.quat.clone().invert());
      v1.y *= 0.25; // mostly a vertical slice, so the layering shows
      if (v1.lengthSq() < 1e-6) v1.set(0, 0, 1);
      v1.normalize();
      an.setCutNormal(v1.x, v1.y, v1.z, 0);
    }
    an.cut = !an.cut;
    this.ui.onSelection();
  }

  toggleBookmark(a = this.selected) {
    if (!a) return;
    const i = this.bookmarks.findIndex((b) => b.id === a.id);
    if (i >= 0) this.bookmarks.splice(i, 1);
    else {
      const n = this.bookmarks.filter((b) => b.species === a.species.id).length + 1;
      this.bookmarks.push({ id: a.id, species: a.species.id, name: `${a.species.name} ${n}` });
    }
    this.ui.onSelection();
    this.ui.refreshDepth();
  }

  isBookmarked(a) { return !!a && this.bookmarks.some((b) => b.id === a.id); }

  /** Travel to a bookmarked individual and stay with it. */
  visitBookmark(id) {
    const a = this.animals.find(id);
    if (!a) { this.ui.toast('That animal is not loaded yet.'); return; }
    this.release();
    const p = a.pos;
    const d = Math.max(a.radius * 6, 2.5);
    this.pendingVisit = a;
    this.rig.travelTo([p.x - d * 0.7, Math.min(p.y + d * 0.3, -1), p.z + d * 0.7], null, null);
  }

  // ---------------------------------------------------------------- travel
  travelToSite(site) {
    this.release();
    this.pendingVisit = null;
    this.rig.travelTo(site.pos, site.yaw, site.pitch);
  }

  /** Travel to a depth, at the nearest place where the water is that deep. */
  travelToDepth(depth) {
    depth = clamp(depth, 2, 10915);
    const z = clamp(this.rig.pos.z, -200, 200);
    let best = null, bd = Infinity;
    for (let x = BOUNDS.minX + 40; x <= 7000; x += 20) {
      if (-floorY(x, z) < depth + 6) continue;
      const d = Math.abs(x - this.rig.pos.x);
      if (d < bd) { bd = d; best = x; }
    }
    if (best == null) best = 6400;
    this.release();
    this.pendingVisit = null;
    this.rig.travelTo([best, -depth, z], null, null);
  }

  // ---------------------------------------------------------------- saving
  snapshot() {
    return {
      clock: { time: this.clock.time, scale: this.slow ? this.slow.prev : this.clock.scale },
      cam: this.rig.pose(),
      settings: this.settings,
      bookmarks: this.bookmarks,
      animals: this.animals.saveState(),
      lamp: this.env.lampOn,
    };
  }

  saveNow() {
    if (this.bench.running) return false;
    return writeSave(this.snapshot());
  }

  forgetSave() {
    clearSave();
    this.saved = null;
  }

  applySettings() {
    this.R.setQuality(this.settings.quality);
    this.sound.setVolume(this.settings.volume);
    this._resize();
  }

  // ---------------------------------------------------------------- picking
  _visLimit() {
    if (U.uAmb.value.y < 0.004) return this.env.lampOn ? 30 : 6;
    return Math.min(70, 3.3 / Math.max(U.uC.value.y, 0.02));
  }

  /** Animals under a screen point: one entry per individual or school, best match first. */
  pickAt(x, y) {
    const limit = this._visLimit();
    const hits = this.animals.pick(this.camera, x, y, innerWidth, innerHeight);
    const out = [];
    const seen = new Set();
    for (const h of hits) {
      if (h.dist > limit) continue;
      const a = h.ref;
      if (a.controlled) continue;
      const key = a.shoal ? a.shoal.id : a.id;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(a);
      if (out.length >= 5) break;
    }
    return out;
  }

  _click(x, y) {
    const sel = this.selected;
    const tc = sel?.targetChoice;
    if (tc && tc.candidates?.length) {
      // Choosing prey: take the candidate nearest the click.
      let best = null, bd = 60;
      for (const c of tc.candidates) {
        const s = this.project(c.pos, v1);
        if (!s) continue;
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < bd) { bd = d; best = c; }
      }
      if (best) { sel.chooseTarget(best, this.world); this.ui.onSelection(); }
      return;
    }
    const hits = this.pickAt(x, y);
    if (!hits.length) { this.ui.hideChooser(); return; }
    if (hits.length === 1) { this.ui.hideChooser(); if (hits[0] !== sel) this.select(hits[0]); return; }
    this.ui.showChooser(hits, x, y);
  }

  /** World point to screen pixels, or null when behind the camera. */
  project(p, out) {
    out.copy(p).applyMatrix4(this.camera.matrixWorldInverse);
    if (out.z > -0.03) return null;
    const f = innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
    const x = innerWidth / 2 + (out.x / -out.z) * f, y = innerHeight / 2 - (out.y / -out.z) * f;
    out.x = x; out.y = y;
    return out;
  }

  // ---------------------------------------------------------------- keys
  _keys() {
    const inp = this.input, ui = this.ui;
    if (inp.hit('settings')) {
      if (ui.closeTop()) { /* closed a panel */ } else if (this.tour.active) this.tour.stop();
      else if (this.phase === 'dive') ui.openSettings();
    }
    if (this.phase !== 'dive' || ui.modalOpen) return;
    if (inp.hit('hide')) { this.hidden = !this.hidden; ui.setHidden(this.hidden); }
    if (inp.hit('lamp')) { this.env.lampOn = !this.env.lampOn; this.sound.blip(2); }
    if (inp.hit('depth')) ui.toggleDepth();
    if (inp.hit('pause')) this.clock.paused = !this.clock.paused;
    if (inp.hit('slower')) this.clock.slower();
    if (inp.hit('faster')) this.clock.faster();
    if (inp.hit('realtime')) this.clock.realTime();
    if (inp.hit('release') && this.selected) this.release();
    const a = this.selected;
    if (a?.controlled) {
      for (const act of a.actions(this.world)) if (!act.disabled && inp.hit(act.key)) { a.act(act.id, this.world); this.sound.blip(0); }
    }
  }

  // ---------------------------------------------------------------- frame
  _frame(now) {
    requestAnimationFrame(this._frame);
    const first = this.last === 0;
    let realDt = first ? 1 / 60 : (now - this.last) / 1000;
    const rawMs = realDt * 1000;
    this.last = now;
    if (document.hidden) return;
    realDt = clamp(realDt, 0.001, 0.1);
    this.frameNo++;
    const inp = this.input, rig = this.rig, clock = this.clock, world = this.world;

    // The scene is live under the menu: start swimming and the menu simply gets out of the way.
    if (this.phase === 'menu' && !this.ui.modalOpen && (inp.moving || inp.dragging)) this.begin('free');
    if (this.tour.active && (inp.moving || this.input.hit('release'))) this.tour.stop();
    this._keys();

    clock.tick(realDt);
    this._tickSlow();
    world.realDt = realDt;
    world.threats.length = 0;

    // Animals move first (an inhabited one is steered with the same keys), then the camera,
    // in real time, so a view that rides with an animal never trails it by a frame.
    const sel = this.selected;
    if (sel?.controlled) sel.control(inp, clock.dt, world, rig.yaw);
    this.tour.update(realDt);
    this.animals.update(clock.dt, world, this.camera);
    this.flow.update(clock.dt, realDt, this.camera, this.R.rh);
    // A structure being examined is tracked as the body moves, so it stays in the centre.
    if (rig.mode === 'anatomy' && this.structureIndex >= 0 && this.selected?.anatomy) {
      const a = this.selected, st = a.anatomy.structures[this.structureIndex];
      if (st) rig.setFocusLocal(a.structureFocus ? a.structureFocus(st, v1) : v1.set(st.focus[0], st.focus[1], st.focus[2]));
    }
    rig.update(realDt);
    if (this.pendingVisit && rig.mode === 'free') { const a = this.pendingVisit; this.pendingVisit = null; if (a.alive) this.select(a); }
    world.visitor.speed = rig.speed;
    world.visitor.quiet = rig.mode !== 'free';

    for (const c of inp.clicks) if (this.phase === 'dive') this._click(c.x, c.y);

    this._runOpening(clock.dt);
    this.env.update(clock.hours, clock.time, this.camera, realDt);
    this.R.exposure = this.env.exposure;
    U.uPxAngle.value = (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)) / Math.max(this.R.rh, 1);
    const R = this.R;
    R.shaft = this.env.shaft;

    // Stream the ground: on a long journey, build the destination before arriving.
    const j = rig.journey;
    const tc = j && j.t > 0.35 ? j.to : rig.pos;
    this.terrain.setCenter(tc.x, tc.z);
    this.terrain.update(this.terrain.ready ? 2 : 5);
    this.backdrop.update(this.camera);
    this.surface.update(this.camera);
    this.kelp.update(this.camera, R.effects);
    if (this.whaleFall) this.whaleFall.update(this.camera, world);
    this.particles.densityScale = 0.45 + 0.55 * R.effects;
    this.particles.update(this.camera, this.env, clock.time, clock.dt, realDt, R.rh);
    this.sound.update(realDt);

    // Compile shaders for animals not yet seen, one object a frame, never during a journey.
    if (this.warm.length && !j && this.frameNo % 2 === 0) {
      const o = this.warm.pop();
      try { R.gl.compile(o, this.camera, this.scene); } catch { /* compiled when first drawn */ }
    }

    // Hover feedback: only the pointer changes.
    if (this.frameNo % 3 === 0 && this.phase === 'dive' && inp.pointer.inside && !inp.dragging) {
      const h = this.pickAt(inp.pointer.x, inp.pointer.y);
      const cur = h.length ? 'pointer' : 'default';
      if (this.canvas.style.cursor !== cur) this.canvas.style.cursor = cur;
    }

    // Fade from black on arrival, and for reduced-motion journeys.
    this.fadeBase = damp(this.fadeBase, this.terrain.ready ? 0 : 1, 3.5, realDt);
    R.fade = Math.max(this.fadeBase < 0.004 ? 0 : this.fadeBase, rig.fadeRequest || 0);

    this.ui.update(realDt);
    R.render(this.scene, this.camera, clock.real);
    if (!this.firstFrameAt) this.firstFrameAt = performance.now();
    // Key press to the end of the first frame drawn with it (the display adds its own refresh).
    if (inp.probeAt > 0) {
      const ms = performance.now() - inp.probeAt;
      inp.probeAt = 0;
      if (ms < 2000) { this.inputMs.push(ms); if (this.inputMs.length > 60) this.inputMs.shift(); }
    }
    this.frameMs = damp(this.frameMs, rawMs, 4, realDt);
    if (this.stats) this.stats.push(rawMs);
    if (!first && !this.bench.fixedQuality) R.govern(rawMs, realDt);
    this.bench.update(realDt);

    if (this.phase === 'dive') {
      this.saveTimer += realDt;
      if (this.saveTimer > 5) { this.saveTimer = 0; this.saveNow(); }
    }
    inp.endFrame();
  }

  // ---------------------------------------------------------------- facts for the HUD
  depth() { return Math.max(0, -this.rig.pos.y); }
  /** Height of the drawn seabed at a point. */
  groundAt(x, z) { return floorY(x, z); }
  zone() { return zoneAt(this.depth()); }
  nearSite() {
    const p = this.rig.pos;
    let best = null, bd = 140;
    for (const s of SITES) {
      const d = Math.hypot(s.pos[0] - p.x, (s.pos[1] - p.y) * 1.5, s.pos[2] - p.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
}
