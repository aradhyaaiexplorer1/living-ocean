// Performance check that runs inside the experience, on whatever machine it is opened on:
// a still view, a fast descent through every zone, a dense school, and repeated anatomy
// transitions. It reports the hardware, the settings, median and 95th-percentile frame
// times and every frame over 50 ms. The long version watches memory for half an hour.

import { SITES } from './world/geography.js';

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

export class Benchmark {
  constructor(app) {
    this.app = app;
    this.running = false;
    this.fixedQuality = false;
    this.report = null;
    this.result = null;
    this.t = 0; this.step = 0; this.stepT = 0;
    this.script = [];
    this.segments = [];
    this.memory = [];
    this.memT = 0;
  }

  _seg(name) {
    const s = { name, frames: [] };
    this.segments.push(s);
    this.app.stats = s.frames;
  }

  _site(id) { return SITES.find((s) => s.id === id); }

  _jelly() {
    return this.app.animals.list.find((a) => a.species.id === 'moonjelly');
  }

  _standard() {
    const app = this.app, rig = app.rig;
    const forest = this._site('forest'), deep = this._site('deep');
    const S = [];
    const go = (site) => () => { app.release(); rig.travelTo(site.pos, site.yaw, site.pitch, { instant: true }); };
    S.push({ d: 2.5, begin: go(forest) });
    S.push({ name: 'Kelp forest, still', d: 10, begin: () => {} });
    S.push({ name: 'Fast descent, forest to 10,912 m', d: 13, begin: () => rig.travelTo(deep.pos, deep.yaw, deep.pitch) });
    S.push({ d: 2.5, begin: () => {
      const g = app.animals.groups.find((x) => x.id === 'sardine');
      const c = g.centroid;
      app.release();
      rig.travelTo([c.x - 3, c.y + 0.5, c.z + 3], null, null, { instant: true });
    } });
    S.push({ name: 'Dense school (1,300 sardines), following one fish', d: 12, begin: () => {
      const g = app.animals.groups.find((x) => x.id === 'sardine');
      app.select(g.member(g.nearest(rig.pos)), 'follow');
    } });
    S.push({ d: 2.5, begin: () => { app.release(); const j = this._jelly(); rig.travelTo([j.pos.x - 1.2, j.pos.y + 0.2, j.pos.z + 1.2], null, null, { instant: true }); } });
    for (let i = 0; i < 6; i++) {
      S.push({ name: i === 0 ? 'Anatomy transitions, six round trips' : null, cont: i > 0, d: 2.4, begin: () => app.select(this._jelly(), 'observe') });
      S.push({ cont: true, d: 3.2, begin: () => app.select(this._jelly(), 'anatomy'), tick: (t) => { const a = this._jelly(); a.anatomy.peel = 0.7 * Math.sin((t / 3.2) * Math.PI) ** 2; } });
    }
    S.push({ d: 0.5, begin: () => { const a = this._jelly(); a.anatomy.peel = 0; app.release(); } });
    return S;
  }

  _soak() {
    const app = this.app, rig = app.rig;
    const S = [];
    // Thirty minutes of ordinary use on a loop: travel, linger, select, inhabit, anatomy, release.
    const lap = [];
    for (const site of SITES) {
      lap.push({ d: 14, begin: () => { app.release(); rig.travelTo(site.pos, site.yaw, site.pitch); } });
      lap.push({ d: 10, begin: () => {
        let best = null, bd = 40 * 40;
        for (const a of app.animals.list) { const d = a.pos.distanceToSquared(rig.pos); if (d < bd) { bd = d; best = a; } }
        if (best) app.select(best, 'observe');
      } });
      lap.push({ d: 8, begin: () => { const a = app.selected; if (a?.anatomy) app.select(a, 'anatomy'); else if (a?.species.inhabit) app.select(a, 'inhabit'); } });
      lap.push({ d: 4, begin: () => app.release() });
    }
    const lapLen = lap.reduce((s, x) => s + x.d, 0);
    const laps = Math.ceil(1800 / lapLen);
    for (let i = 0; i < laps; i++) for (const s of lap) S.push({ ...s, name: i === 0 && s === lap[0] ? '30-minute session' : null, cont: !(i === 0 && s === lap[0]) });
    return S;
  }

  run(kind = 'standard') {
    if (this.running) return;
    const app = this.app;
    this.kind = kind;
    this.running = true;
    this.fixedQuality = true; // measure the chosen settings, not the governor reacting
    this.before = { pose: app.rig.pose(), scale: app.clock.scale, paused: app.clock.paused, hidden: app.hidden };
    app.clock.realTime();
    this.script = kind === 'soak' ? this._soak() : this._standard();
    this.segments = []; this.memory = [];
    this.t = 0; this.step = -1; this.stepT = 0; this.memT = 0;
    app.ui.toast(kind === 'soak' ? 'Thirty-minute check running. Leave this tab in front. Esc stops it.' : 'Performance check running, about 90 seconds. Esc stops it.', 8);
    this._sampleMemory();
    this._advance();
  }

  _advance() {
    this.step++;
    this.stepT = 0;
    const s = this.script[this.step];
    if (!s) { this.finish(false); return; }
    if (s.name) this._seg(s.name);
    else if (!s.cont) this.app.stats = null;
    s.begin();
  }

  _sampleMemory() {
    const m = performance.memory;
    const info = this.app.R.gl.info;
    this.memory.push({ t: this.t, heap: m ? m.usedJSHeapSize : null, geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs ? info.programs.length : null });
  }

  update(dt) {
    if (!this.running) return;
    const app = this.app;
    if (app.input.hit('settings')) { this.finish(true); return; }
    this.t += dt; this.stepT += dt; this.memT += dt;
    if (this.memT >= (this.kind === 'soak' ? 30 : 10)) { this.memT = 0; this._sampleMemory(); }
    const s = this.script[this.step];
    if (s?.tick) s.tick(this.stepT);
    if (!s || this.stepT >= s.d) this._advance();
  }

  finish(stopped) {
    if (!this.running) return;
    const app = this.app;
    this._sampleMemory();
    this.running = false;
    this.fixedQuality = false;
    app.stats = null;
    app.release();
    const b = this.before;
    app.rig.travelTo(b.pose.pos, b.pose.yaw, b.pose.pitch, { instant: true });
    app.clock.scale = b.scale; app.clock.paused = b.paused;
    this.result = this._summarise(stopped);
    this.report = this._format(this.result);
    window.__benchResult = this.result;
    app.ui.openSettings();
  }

  _summarise(stopped) {
    const app = this.app, d = app.R.describe();
    const segs = this.segments.filter((s) => s.frames.length > 1).map((s) => {
      const f = Float64Array.from(s.frames).sort();
      return {
        name: s.name, frames: f.length, seconds: +(s.frames.reduce((a, x) => a + x, 0) / 1000).toFixed(1),
        median: +pct(f, 0.5).toFixed(2), p95: +pct(f, 0.95).toFixed(2), worst: +f[f.length - 1].toFixed(1),
        stalls: s.frames.filter((x) => x > 50).length,
      };
    });
    const mem = this.memory;
    const heaps = mem.filter((m) => m.heap != null);
    let growth = null;
    if (heaps.length >= 4) {
      // Compare the middle of the run with the end, so start-up allocation is not counted as a leak.
      const a = heaps[Math.floor(heaps.length / 3)], z = heaps[heaps.length - 1];
      growth = { fromMB: +(a.heap / 1048576).toFixed(1), toMB: +(z.heap / 1048576).toFixed(1), minutes: +((z.t - a.t) / 60).toFixed(1) };
    }
    return {
      kind: this.kind, stopped, when: new Date().toISOString(),
      hardware: { gpu: d.gpu, cores: navigator.hardwareConcurrency || null, memoryGB: navigator.deviceMemory || null, screen: `${screen.width}x${screen.height}`, dpr: devicePixelRatio, userAgent: navigator.userAgent },
      settings: { quality: app.settings.quality, level: d.quality, canvas: d.canvas, internal: d.internal, msaa: d.msaa, bloom: d.bloom, effects: d.effects, reducedMotion: app.settings.reducedMotion },
      startup: { constructMs: Math.round(app.bootMs), firstFrameMs: app.firstFrameAt ? Math.round(app.firstFrameAt) : null },
      segments: segs, memory: mem, heapGrowth: growth,
      input: (() => {
        const v = Float64Array.from(app.inputMs).sort();
        return v.length ? { presses: v.length, median: +pct(v, 0.5).toFixed(1), worst: +v[v.length - 1].toFixed(1) } : null;
      })(),
    };
  }

  _format(r) {
    const L = [];
    L.push(`A living ocean: ${r.kind === 'soak' ? '30-minute' : '90-second'} check${r.stopped ? ' (stopped early)' : ''}, ${r.when}`);
    L.push(`GPU: ${r.hardware.gpu}`);
    L.push(`CPU threads: ${r.hardware.cores ?? 'unknown'}   Memory: ${r.hardware.memoryGB ? r.hardware.memoryGB + ' GB (browser-reported)' : 'unknown'}   Screen: ${r.hardware.screen} @ ${r.hardware.dpr}x`);
    L.push(`Canvas: ${r.settings.canvas}   Rendered at: ${r.settings.internal}   Quality: ${r.settings.quality} (${r.settings.level}), MSAA ${r.settings.msaa}`);
    L.push(`Start-up: scene built in ${r.startup.constructMs} ms; first frame ${r.startup.firstFrameMs ?? '?'} ms after page start`);
    L.push('');
    L.push('Segment                                             frames  median   p95    worst  >50 ms');
    for (const s of r.segments) L.push(`${s.name.padEnd(50)} ${String(s.frames).padStart(6)}  ${s.median.toFixed(1).padStart(5)}  ${s.p95.toFixed(1).padStart(5)}  ${s.worst.toFixed(0).padStart(5)}  ${String(s.stalls).padStart(5)}`);
    L.push('(frame times in milliseconds; 16.7 ms is 60 frames a second)');
    if (r.input) L.push(`Key press to drawn frame: median ${r.input.median} ms, worst ${r.input.worst} ms over your last ${r.input.presses} presses (add one screen refresh for the display)`);
    else L.push('Key press to drawn frame: press some keys before running this to get a figure');
    if (r.heapGrowth) L.push(`JS heap: ${r.heapGrowth.fromMB} MB to ${r.heapGrowth.toMB} MB over ${r.heapGrowth.minutes} minutes`);
    else L.push('JS heap: this browser does not report it');
    const m0 = r.memory[0], m1 = r.memory[r.memory.length - 1];
    if (m0 && m1) L.push(`GPU objects: geometries ${m0.geometries} to ${m1.geometries}, textures ${m0.textures} to ${m1.textures}, shader programs ${m0.programs} to ${m1.programs}`);
    return L.join('\n');
  }
}
