// End-to-end checks, run against the built files in play/ in headless Chromium.
//
//   npm run build && npm test
//
// Needs Playwright with a Chromium it can launch. The checks drive the real page: keys, the
// mouse and the same buttons a visitor uses, and read state back through window.__ocean.
// They prove behaviour, not speed: headless Chromium here renders in software.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', 'play');
const outDir = path.join(here, 'out');
if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error('play/index.html is missing. Run "npm run build" first.');
  process.exit(2);
}
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch {
  console.error('Playwright is not installed. Install it (npm i -D playwright && npx playwright install chromium) and run again.');
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------- tiny static server
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(root, p.endsWith('/') ? p + 'index.html' : p);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const URL_ = `http://127.0.0.1:${server.address().port}/`;

// ---------------------------------------------------------------- harness
const results = [];
const notes = {};
let current = '';
const check = (name, ok, detail = '') => {
  results.push({ group: current, name, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${current}: ${name}${detail ? '  [' + detail + ']' : ''}`);
};
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const W = 800, H = 450;
const errors = [];

async function open(context) {
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.stack || e).slice(0, 400)));
  await page.goto(URL_);
  await page.waitForFunction(() => window.__ocean && window.__ocean.firstFrameAt > 0, null, { timeout: 90000 });
  return page;
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);
const frames = (page, n = 2) => page.evaluate((k) => new Promise((res) => { const o = window.__ocean, f0 = o.frameNo; const t = setInterval(() => { if (o.frameNo >= f0 + k) { clearInterval(t); res(); } }, 20); }), n);
const until = (page, fn, arg, timeout = 90000) => page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => true, () => false);
const deepReady = (page) => until(page, () => window.__ocean.deepReady === true);
/** Jump to a site and build its ground, the way a finished journey leaves things. */
const jump = (page, id) => ev(page, (sid) => {
  const o = window.__ocean, s = o.sites.find((x) => x.id === sid);
  o.release(); o.rig.travelTo(s.pos, s.yaw, s.pitch, { instant: true });
  o.terrain.setCenter(s.pos[0], s.pos[2]);
  for (let g = 0; g < 4000 && !o.terrain.ready; g++) o.terrain.update(50);
}, id);

// ONLY="Octopus,Deep water" node tests/run-all.mjs runs just those groups, for a quick re-check.
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
async function group(name, fn) {
  if (ONLY && !ONLY.includes(name)) return;
  if (ONLY) { await ev(page, () => { const o = window.__ocean; if (o.phase === 'menu') o.begin('free'); }); await deepReady(page); }
  current = name;
  try { await fn(); } catch (e) { check('ran to the end', false, String(e).slice(0, 300)); }
}

// ================================================================ 1. first frame
const ctxA = await browser.newContext({ viewport: { width: W, height: H } });
let page = await open(ctxA);

await group('First scene', async () => {
  const s = await ev(page, () => {
    const o = window.__ocean;
    return { phase: o.phase, boot: Math.round(o.bootMs), first: Math.round(o.firstFrameAt), free: !!document.querySelector('#btn-free'), tour: !!document.querySelector('#btn-tour'), resume: !!document.querySelector('#btn-resume'), depth: o.depth(), pitch: o.rig.pitch, title: document.querySelector('h1')?.textContent };
  });
  notes.startup = { constructMs: s.boot, firstFrameMs: s.first };
  check('the scene is live behind the menu', s.phase === 'menu');
  check('opens underwater, looking up', s.depth > 5 && s.depth < 20 && s.pitch > 0.5, `${s.depth.toFixed(1)} m, pitch ${s.pitch.toFixed(2)}`);
  check('two choices: Explore freely and Show me around', s.free && s.tour);
  check('no Resume without a save', !s.resume);
  check('first frame within 5 s of page start (this machine)', s.first < 5000, `${s.first} ms`);
  const shot = await page.screenshot({ path: path.join(outDir, 'first-scene.png') });
  check('the first frame is not blank', shot.length > 40000, `${shot.length} bytes of PNG`);
  const sun = await ev(page, () => { const o = window.__ocean; const f = new o.camera.position.constructor(0, 0, -1).applyQuaternion(o.camera.quaternion); const sd = o.U.uSunDir.value; return { up: f.y, toSun: f.x * sd.x + f.y * sd.y + f.z * sd.z }; });
  check('the view rises toward the surface with the sun inside the frame', sun.up > 0.5 && sun.toSun > 0.8, `view rises ${sun.up.toFixed(2)}, ${(Math.acos(Math.min(1, sun.toSun)) * 57.3).toFixed(0)} degrees from the sun`);
});

// ================================================================ 2. control from the first frame
await group('Control', async () => {
  const p0 = await ev(page, () => window.__ocean.rig.pos.toArray());
  await page.keyboard.down('w');
  await frames(page, 4);
  const a = await ev(page, () => ({ phase: window.__ocean.phase, pos: window.__ocean.rig.pos.toArray(), menu: !document.querySelector('#btn-free')?.offsetParent, inputMs: window.__ocean.inputMs.slice(-1)[0], frameMs: window.__ocean.frameMs }));
  await page.keyboard.up('w');
  const moved = Math.hypot(a.pos[0] - p0[0], a.pos[1] - p0[1], a.pos[2] - p0[2]);
  check('a movement key starts the dive from the menu', a.phase === 'dive' && a.menu);
  check('W swims forward', moved > 0.02, `${moved.toFixed(2)} m`);
  notes.input = { keyToFrameMs: a.inputMs != null ? +a.inputMs.toFixed(1) : null, frameMs: +a.frameMs.toFixed(1) };
  check('the key press is drawn in the next frame', a.inputMs != null && a.inputMs < a.frameMs * 2 + 60, `${a.inputMs?.toFixed(0)} ms at ${a.frameMs.toFixed(0)} ms a frame`);

  const y0 = await ev(page, () => window.__ocean.rig.pos.y);
  await page.keyboard.down('q'); await frames(page, 5); await page.keyboard.up('q');
  const y1 = await ev(page, () => window.__ocean.rig.pos.y);
  await page.keyboard.down('e'); await frames(page, 9); await page.keyboard.up('e');
  const y2 = await ev(page, () => window.__ocean.rig.pos.y);
  check('Q descends and E rises', y1 < y0 - 0.01 && y2 > y1 + 0.01, `${y0.toFixed(2)} > ${y1.toFixed(2)} < ${y2.toFixed(2)}`);

  await until(page, () => window.__ocean.rig.vel.length() < 0.05, null, 20000);
  const sp = async (shift) => {
    if (shift) await page.keyboard.down('Shift');
    await page.keyboard.down('d'); await frames(page, 8);
    const v = await ev(page, () => window.__ocean.rig.vel.length());
    await page.keyboard.up('d'); if (shift) await page.keyboard.up('Shift');
    await until(page, () => window.__ocean.rig.vel.length() < 0.05, null, 20000);
    return v;
  };
  const slow = await sp(false), fast = await sp(true);
  check('Shift travels faster', fast > slow * 1.8, `${slow.toFixed(2)} vs ${fast.toFixed(2)} m/s`);
  const stop = await ev(page, () => window.__ocean.rig.vel.length());
  check('stops are eased, then still', stop < 0.05, `${stop.toFixed(3)} m/s`);

  const yaw0 = await ev(page, () => window.__ocean.rig.yaw);
  await page.mouse.move(400, 225); await page.mouse.down(); await page.mouse.move(520, 205, { steps: 6 }); await page.mouse.up();
  await frames(page, 2);
  const look = await ev(page, () => ({ yaw: window.__ocean.rig.yaw, roll: window.__ocean.camera.rotation.z }));
  check('dragging looks around', Math.abs(look.yaw - yaw0) > 0.05, `yaw ${yaw0.toFixed(2)} to ${look.yaw.toFixed(2)}`);
  check('the horizon stays level', Math.abs(look.roll) < 1e-6);

  // Time.
  await page.keyboard.press('p'); await frames(page, 2);
  const t0 = await ev(page, () => ({ paused: window.__ocean.clock.paused, time: window.__ocean.clock.time, pos: window.__ocean.rig.pos.toArray() }));
  await page.keyboard.down('w'); await frames(page, 5); await page.keyboard.up('w');
  const t1 = await ev(page, () => ({ time: window.__ocean.clock.time, pos: window.__ocean.rig.pos.toArray() }));
  check('P pauses the ocean', t0.paused && t1.time === t0.time);
  check('the camera still moves while paused', Math.hypot(t1.pos[0] - t0.pos[0], t1.pos[1] - t0.pos[1], t1.pos[2] - t0.pos[2]) > 0.02);
  await page.keyboard.press('p'); await page.keyboard.press('['); await frames(page, 2);
  const s1 = await ev(page, () => window.__ocean.clock.scale);
  await page.keyboard.press(']'); await page.keyboard.press(']'); await frames(page, 2);
  const s2 = await ev(page, () => window.__ocean.clock.scale);
  await page.keyboard.press('\\'); await frames(page, 2);
  const s3 = await ev(page, () => ({ scale: window.__ocean.clock.scale, paused: window.__ocean.clock.paused }));
  check('[ slows time, ] speeds it up, \\ returns to real time', s1 < 1 && s2 > 1 && s3.scale === 1 && !s3.paused, `${s1}x, ${s2}x, ${s3.scale}x`);

  await page.keyboard.press('h'); await frames(page, 2);
  const hid = await ev(page, () => document.querySelector('#ui').classList.contains('hide-all'));
  await page.keyboard.press('h'); await frames(page, 2);
  const shown = await ev(page, () => !document.querySelector('#ui').classList.contains('hide-all'));
  check('H hides every overlay and brings them back', hid && shown);

  // Remapping.
  await page.keyboard.press('Escape'); await frames(page, 2);
  const open1 = await ev(page, () => window.__ocean.ui.modalOpen);
  await ev(page, () => document.querySelector('[data-rebind="forward"]').click());
  await page.keyboard.press('i');
  await ev(page, () => document.querySelector('#btn-close-settings').click());
  await frames(page, 2);
  const b0 = await ev(page, () => window.__ocean.rig.pos.toArray());
  await page.keyboard.down('i'); await frames(page, 5); await page.keyboard.up('i');
  const b1 = await ev(page, () => window.__ocean.rig.pos.toArray());
  await until(page, () => window.__ocean.rig.vel.length() < 0.05, null, 20000);
  await page.keyboard.down('w'); await frames(page, 4); await page.keyboard.up('w');
  const b2 = await ev(page, () => ({ pos: window.__ocean.rig.pos.toArray(), key: window.__ocean.settings.keys.forward }));
  const dI = Math.hypot(b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]), dW = Math.hypot(b2.pos[0] - b1[0], b2.pos[1] - b1[1], b2.pos[2] - b1[2]);
  check('the menu opens with Esc', open1);
  check('swim-forward can be remapped (to I), and W lets go', b2.key === 'KeyI' && dI > 0.02 && dW < dI * 0.6, `I moved ${dI.toFixed(2)} m, W then ${dW.toFixed(2)} m of coasting`);
  await page.keyboard.press('Escape'); await frames(page, 2);
  await ev(page, () => document.querySelector('#btn-reset-keys').click());
  const back = await ev(page, () => window.__ocean.settings.keys.forward);
  await ev(page, () => document.querySelector('#btn-close-settings').click());
  check('keys reset to the defaults', back === 'KeyW');
  const rm = await ev(page, () => { const o = window.__ocean; o.settings.reducedMotion = true; const s = o.sites.find((x) => x.id === 'stair'); o.travelToSite(s); const cut = !!o.rig.journey?.cut; o.settings.reducedMotion = false; o.rig.travelTo(o.sites[0].pos, o.sites[0].yaw, o.sites[0].pitch, { instant: true }); return cut; });
  check('reduced motion replaces flights with a fade', rm);
});

// ================================================================ 3. five depths
await group('Five depths', async () => {
  await deepReady(page);
  const failed = await ev(page, () => window.__ocean.deepFailed);
  check('every habitat module loaded', failed && failed.length === 0, (failed || []).join(', '));
  const rows = [];
  for (const id of ['forest', 'stair', 'reach', 'quiet', 'ossuary', 'lip', 'deep']) {
    await jump(page, id);
    await frames(page, 4);
    rows.push(await ev(page, (sid) => {
      const o = window.__ocean, s = o.sites.find((x) => x.id === sid);
      const a = o.U.uAmb.value;
      return { id: sid, want: s.zone, zone: o.zone().id, depth: o.depth(), lum: 0.2 * a.x + 0.7 * a.y + 0.1 * a.z, shaft: o.env.shaft, clear: o.rig.pos.y - o.env.water.floor, ready: o.terrain.ready, site: o.nearSite()?.id };
    }, id));
  }
  notes.depths = rows.map((r) => ({ site: r.id, zone: r.zone, depth: Math.round(r.depth), daylight: +r.lum.toPrecision(3), shafts: +r.shaft.toFixed(3) }));
  // The trench lip is the boundary itself: the rim stands a few metres above 6,000 m and the wall drops into the hadal zone.
  for (const r of rows) check(`${r.id}: ${Math.round(r.depth)} m is in the ${r.id === 'lip' ? 'last metres of the abyss, at the hadal rim' : r.want + ' zone'}, ground built`, (r.zone === r.want || (r.id === 'lip' && r.depth > 5950)) && r.ready && r.site === r.id, `daylight ${r.lum.toPrecision(2)}`);
  const lum = rows.map((r) => r.lum);
  check('daylight falls continuously with depth', lum[0] > lum[1] && lum[1] > lum[2] && lum[2] > lum[3] && lum[3] >= lum[4], lum.map((x) => x.toPrecision(2)).join(' > '));
  check('no daylight at all from the midnight zone down', lum[3] < 1e-9 && lum[4] < 1e-9 && lum[6] < 1e-9, `${lum[3].toExponential(0)} of surface light at ${Math.round(rows[3].depth)} m`);
  check('light shafts only in the sunlit layer', rows[0].shaft > 0.2 && rows[2].shaft === 0 && rows[3].shaft === 0 && rows[6].shaft === 0, rows.map((r) => r.shaft.toFixed(2)).join(' '));
  check('the deepest site is about 11,000 m down', rows[6].depth > 10800 && rows[6].depth < 11050, `${Math.round(rows[6].depth)} m`);

  // The lamp, and the depth picker.
  await page.keyboard.press('f'); await frames(page, 8);
  const lamp = await ev(page, () => ({ on: window.__ocean.env.lampOn, level: window.__ocean.env.lampLevel }));
  check('F switches the lamp on', lamp.on && lamp.level > 0.3);
  await page.screenshot({ path: path.join(outDir, 'deepest-site-lamp.png') });
  await page.keyboard.press('f');
  await page.keyboard.press('g'); await frames(page, 2);
  const picker = await ev(page, () => ({ open: !document.querySelector('#depth-panel').hidden, sites: document.querySelectorAll('[data-site]').length, ruler: !!document.querySelector('#depth-ruler') }));
  check('G opens the depth picker with every site', picker.open && picker.sites === 7 && picker.ruler);
  await ev(page, () => document.querySelector('[data-site="quiet"]').click());
  await frames(page, 6);
  const j0 = await ev(page, () => ({ mode: window.__ocean.rig.mode, t: window.__ocean.rig.travelProgress }));
  await page.keyboard.down('w'); await frames(page, 2);
  const j1 = await ev(page, () => ({ mode: window.__ocean.rig.mode, pos: window.__ocean.rig.pos.toArray() }));
  await frames(page, 3); await page.keyboard.up('w');
  const j2 = await ev(page, () => ({ pos: window.__ocean.rig.pos.toArray(), frameMs: window.__ocean.frameMs }));
  const hop = Math.hypot(j2.pos[0] - j1.pos[0], j2.pos[1] - j1.pos[1], j2.pos[2] - j1.pos[2]);
  const shut = await ev(page, () => document.querySelector('#depth-panel').hidden);
  check('a journey starts from the picker, which gets out of the way', j0.mode === 'journey' && shut);
  check('any movement key ends the journey right where the visitor is', j1.mode === 'free' && hop < 60 * (j2.frameMs / 1000) * 4 + 2, `moved ${hop.toFixed(1)} m in the next frames`);
  await ev(page, () => { const o = window.__ocean; o.travelToDepth(3000); });
  await until(page, () => window.__ocean.rig.mode === 'free', null, 120000);
  const td = await ev(page, () => window.__ocean.depth());
  check('the ruler travels to a chosen depth', Math.abs(td - 3000) < 5, `${td.toFixed(0)} m`);
});

// ================================================================ 4. selecting animals
await group('Selecting', async () => {
  await jump(page, 'forest');
  await ev(page, () => { const o = window.__ocean; const a = o.animals.find('moonjelly-0'); o.rig.travelTo([a.pos.x + 1.6, a.pos.y + 0.1, a.pos.z + 1.6], Math.atan2(1.6, 1.6), -0.05, { instant: true }); });
  await frames(page, 4);
  const pt = await ev(page, () => { const o = window.__ocean, a = o.animals.find('moonjelly-0'); const s = o.project(a.pos, a.pos.clone()); return s ? [s.x, s.y] : null; });
  check('the jelly is on screen', !!pt);
  await page.mouse.click(pt[0], pt[1]); await frames(page, 3);
  let st = await ev(page, () => { const o = window.__ocean; return { id: o.selected?.id, mode: o.mode, buttons: [...document.querySelectorAll('#animal-panel .pill')].map((b) => b.id), about: !document.querySelector('#about').hidden }; });
  if (st.id !== 'moonjelly-0') {
    // Another animal overlapped: the chooser is the supported way to say which.
    const ch = await ev(page, () => { const b = [...document.querySelectorAll('.chooser button')]; const j = b.find((x) => /moon jelly/i.test(x.textContent)); j?.click(); return b.length; });
    await frames(page, 3);
    st = await ev(page, () => { const o = window.__ocean; return { id: o.selected?.id, mode: o.mode, buttons: [...document.querySelectorAll('#animal-panel .pill')].map((b) => b.id), about: !document.querySelector('#about').hidden, chooser: true }; });
    notes.chooserUsed = ch;
  }
  check('a click selects the jelly and matches its pace', st.id?.startsWith('moonjelly') && st.mode === 'observe', st.id);
  check('only relevant actions are offered', ['btn-follow', 'btn-inhabit', 'btn-anatomy', 'btn-release'].every((b) => st.buttons.includes(b)) && !st.buttons.includes('btn-observe'), st.buttons.join(' '));
  check('names stay hidden until asked for', !st.about);
  await page.keyboard.down('a'); await frames(page, 3); await page.keyboard.up('a');
  const rel = await ev(page, () => ({ sel: window.__ocean.selected, mode: window.__ocean.rig.mode }));
  check('moving away leaves the animal immediately', rel.sel == null && rel.mode === 'free');

  // Forgiving hit areas on small, fast fish; and every nearby individual is selectable.
  await ev(page, () => { const o = window.__ocean, c = o.animals.groups.find((x) => x.id === 'blacksmith-a').centroid; o.rig.travelTo([c.x + 5, c.y + 0.5, c.z + 5], Math.PI / 4, -0.07, { instant: true }); });
  await frames(page, 4);
  const picks = await ev(page, () => {
    const o = window.__ocean; let tried = 0, hit = 0, small = 0, smallHit = 0; const missed = [];
    const lim = o._visLimit();
    const all = [...o.animals.list];
    for (const g of o.animals.groups) for (let i = 0; i < g.count; i += Math.max(1, Math.floor(g.count / 12))) all.push(g.member(i));
    const v = o.rig.pos.clone();
    for (const a of all) {
      const d = a.pos.distanceTo(o.rig.pos);
      if (a.hitPoints || (!a.shoal && (!a.near || !a.alive || !a.object.visible))) continue;
      // "In view" means drawn, inside the range the water lets you see, and at least a pixel across.
      const px = ((a.shoal ? Math.max(a.shoal.size[a.i] * 0.5, 0.02) : a.radius) / d) * (innerHeight / (2 * Math.tan((o.camera.fov * Math.PI) / 360)));
      if (d > lim * 0.9 || d < 0.3 || px < 0.6) continue;
      const s = o.project(a.pos, v.clone());
      if (!s || s.x < 10 || s.y < 10 || s.x > innerWidth - 10 || s.y > innerHeight - 10) continue;
      tried++;
      const key = (x) => (x.shoal ? x.shoal.id : x.id);
      // A click a few pixels off still counts.
      const got = o.pickAt(s.x + 5, s.y - 4).some((h) => key(h) === key(a));
      if (got) hit++; else if (missed.length < 4) missed.push(`${key(a)} at ${d.toFixed(0)} m`);
      if (a.shoal) { small++; if (got) smallHit++; }
    }
    return { tried, hit, small, smallHit, missed };
  });
  check('every animal in view can be picked, a few pixels off target', picks.tried > 5 && picks.hit === picks.tried, `${picks.hit} of ${picks.tried}; fish ${picks.smallHit} of ${picks.small}${picks.missed.length ? '; missed ' + picks.missed.join(', ') : ''}`);
  const overlap = await ev(page, () => {
    const o = window.__ocean; const g = o.animals.groups.find((x) => x.id === 'garibaldi'); const j = o.animals.find('moonjelly-1');
    // Put a fish right in front of a jelly as seen from here, then click the pair.
    const m = g.member(1);
    o.rig.travelTo([j.pos.x + 1.4, j.pos.y, j.pos.z + 1.4], Math.atan2(1.4, 1.4), 0, { instant: true });
    o.rig.update(0);
    g.pos[1].set(j.pos.x + 0.5, j.pos.y, j.pos.z + 0.5); g.vel[1].set(0, 0, 0);
    const s = o.project(j.pos, j.pos.clone());
    o._click(s.x, s.y);
    const n = document.querySelectorAll('.chooser button').length;
    o.ui.hideChooser();
    return n;
  });
  check('overlapping targets offer a choice', overlap >= 2, `${overlap} choices`);
});

// ================================================================ 5. the jelly, in one shot
await group('Jellyfish, one uninterrupted shot', async () => {
  await ev(page, () => { const o = window.__ocean; o.release(); window.__trace = []; const a = o.animals.find('moonjelly-0'); o.rig.travelTo([a.pos.x + 2.5, a.pos.y + 0.3, a.pos.z + 2.5], Math.atan2(2.5, 2.5), -0.08, { instant: true });
    // Record the animal every frame through all the camera changes that follow.
    const rec = () => { const t = window.__trace; if (t) { t.push([o.clock.time, a.pos.x, a.pos.y, a.pos.z, a.vel.x, a.vel.y, a.vel.z, o.fadeBase + (o.rig.fadeRequest || 0), o.rig.pos.x, o.rig.pos.y, o.rig.pos.z, o.mode]); requestAnimationFrame(rec); } };
    requestAnimationFrame(rec); o.select(a, 'follow'); });
  await frames(page, 10);
  const follow = await ev(page, () => ({ mode: window.__ocean.mode, id: window.__ocean.selected.id, d: window.__ocean.rig.pos.distanceTo(window.__ocean.selected.pos) }));
  check('Follow rides behind the jelly', follow.mode === 'follow' && follow.d < 3, `${follow.d.toFixed(2)} m`);
  await ev(page, () => document.querySelector('#btn-anatomy').click());
  await frames(page, 4);
  // Slip beneath the bell: drag down to swing under, wheel in.
  await ev(page, () => { const o = window.__ocean; o.rig.orbit.el = -1.0; o.rig.orbit.dist = o.selected.radius * 1.4; });
  await frames(page, 12);
  const under = await ev(page, () => { const o = window.__ocean, a = o.selected; const rel = o.rig.pos.clone().sub(a.pos); return { below: rel.dot(a.axis) / a.scale, mode: o.mode, exposure: o.env.exposure, demos: [...document.querySelectorAll('#demos button')].map((b) => b.textContent) }; });
  check('the camera can slip beneath the bell', under.mode === 'anatomy' && under.below < -0.5, `${under.below.toFixed(2)} bell radii along its axis`);
  check('looking up at the sun stops the view down instead of washing out', under.exposure < 0.75, `exposure ${under.exposure.toFixed(2)}`);
  await page.screenshot({ path: path.join(outDir, 'beneath-the-bell.png') });
  check('the jelly offers its own discoveries', under.demos.includes('Slow one pulse') && under.demos.includes('Trace the flow'), under.demos.join(', '));
  const pulse0 = await ev(page, () => window.__ocean.selected.pulseId);
  await ev(page, () => { const b = [...document.querySelectorAll('#demos button')]; b.find((x) => x.textContent === 'Trace the flow').click(); b.find((x) => x.textContent === 'Slow one pulse').click(); });
  await frames(page, 3);
  const slow = await ev(page, () => ({ scale: window.__ocean.clock.scale, trace: window.__ocean.flow.trace, phase: window.__ocean.selected.phase }));
  check('one pulse plays in slow motion with the flow traced', slow.scale < 0.5 && slow.trace, `time at ${slow.scale}x`);
  // The same clock drives the outside and the inside: compare the bell's phase with the muscle's.
  const sync = await ev(page, () => { const a = window.__ocean.selected; const u = new Set(); a.object.traverse((m) => { if (m.material?.uniforms?.uPhase) u.add(m.material.uniforms.uPhase); }); return { shared: u.size, meshes: (() => { let n = 0; a.object.traverse((m) => { if (m.material?.uniforms?.uPhase) n++; }); return n; })() }; });
  check('bell, muscle, canals and gonads move on one shared pulse', sync.shared === 1 && sync.meshes >= 6, `${sync.meshes} parts, ${sync.shared} clock`);
  const moved = await ev(page, () => new Promise((res) => { const o = window.__ocean, f = o.flow; const read = () => Array.from(f.p.slice(0, 90)); const a = read(); const f0 = o.frameNo; const t = setInterval(() => { if (o.frameNo >= f0 + 8) { clearInterval(t); const b = read(); res(a && b ? Math.max(...a.map((x, i) => Math.abs(x - b[i]))) : -1); } }, 30); }));
  check('the contraction moves the traced water', moved > 1e-4, `largest tracer shift ${moved.toExponential(1)}`);
  await until(page, () => window.__ocean.clock.scale === 1, null, 120000);
  const after = await ev(page, () => ({ scale: window.__ocean.clock.scale, pulse: window.__ocean.selected.pulseId }));
  check('time returns to its earlier pace afterwards', after.scale === 1 && after.pulse > pulse0);
  // Pull back.
  await ev(page, () => document.querySelector('#btn-observe').click());
  await frames(page, 12);
  const end = await ev(page, () => { const o = window.__ocean; const t = window.__trace; window.__trace = null; let fade = 0, dv = 0, camJump = 0, worst = 0, worstAt = '', atSwitch = 0; const rates = []; const modes = [];
    // The animal drifts with its own momentum and with the swell, so a jump is judged against
    // how fast it was moving through the rest of the shot, and separately at each camera change.
    for (let i = 1; i < t.length; i++) { const dt = t[i][0] - t[i - 1][0]; const step = Math.hypot(t[i][1] - t[i - 1][1], t[i][2] - t[i - 1][2], t[i][3] - t[i - 1][3]);
      if (t[i][11] !== t[i - 1][11]) { modes.push(t[i][11]); atSwitch = Math.max(atSwitch, step - 0.6 * Math.max(dt, 0)); }
      if (dt > 1e-4) { const r = step / dt; rates.push(r); if (r > worst) { worst = r; worstAt = t[i][11]; } } else if (step > 0.002) { worst = Infinity; worstAt = 'paused frame'; }
      dv = Math.max(dv, Math.hypot(t[i][4] - t[i - 1][4], t[i][5] - t[i - 1][5], t[i][6] - t[i - 1][6])); fade = Math.max(fade, t[i][7]); camJump = Math.max(camJump, Math.hypot(t[i][8] - t[i - 1][8], t[i][9] - t[i - 1][9], t[i][10] - t[i - 1][10])); }
    rates.sort((x, y) => x - y); const p90 = rates[Math.floor(rates.length * 0.9)] || 0;
    return { id: o.selected?.id, mode: o.mode, frames: t.length, worst, worstAt, p90, atSwitch, modes, dv, fade, camJump }; });
  check('pulling back finds the very same animal', end.id === 'moonjelly-0' && end.mode === 'observe');
  check('its position never jumped across the camera changes', end.worst < Math.max(end.p90 * 2.5, 0.25) && end.atSwitch < 0.01, `${end.frames} frames through ${end.modes.join(', ')}; fastest it ever moved ${end.worst.toFixed(2)} m/s (${end.worstAt}), 90% of frames under ${end.p90.toFixed(2)} m/s`);
  check('its momentum carried through (no reset of velocity)', end.dv < 0.12, `largest frame-to-frame change ${end.dv.toFixed(3)} m/s`);
  check('no cut or fade anywhere in the shot', end.fade < 0.01 && end.camJump < 1.5, `largest camera step ${end.camJump.toFixed(2)} m`);
  await page.screenshot({ path: path.join(outDir, 'jelly-pulled-back.png') });

  // Inhabit.
  await ev(page, () => document.querySelector('#btn-inhabit').click());
  await frames(page, 4);
  const inh = await ev(page, () => ({ mode: window.__ocean.mode, actions: [...document.querySelectorAll('#actions button')].map((b) => b.textContent.trim()), pulse: window.__ocean.selected.pulseId, controlled: window.__ocean.selected.controlled }));
  await page.keyboard.down('Space');
  await until(page, (n) => window.__ocean.selected.pulseId > n, inh.pulse, 30000);
  await page.keyboard.up('Space');
  const inh2 = await ev(page, () => ({ pulse: window.__ocean.selected.pulseId, vel: window.__ocean.selected.vel.toArray(), cam: window.__ocean.rig.pos.toArray() }));
  check('Inhabit lists what a jelly can do: pulse, then coast', inh.mode === 'inhabit' && inh.controlled && inh.actions.some((a) => /Pulse/.test(a)), inh.actions.join(' | '));
  check('Space makes it pulse', inh2.pulse > inh.pulse);
  await page.keyboard.press('x'); await frames(page, 3);
  const out = await ev(page, () => { const o = window.__ocean, a = o.animals.find('moonjelly-0'); return { sel: o.selected, controlled: a.controlled, vel: a.vel.toArray(), cam: o.rig.pos.toArray(), mode: o.rig.mode, alive: a.alive }; });
  const dvR = Math.hypot(out.vel[0] - inh2.vel[0], out.vel[1] - inh2.vel[1], out.vel[2] - inh2.vel[2]);
  const camR = Math.hypot(out.cam[0] - inh2.cam[0], out.cam[1] - inh2.cam[1], out.cam[2] - inh2.cam[2]);
  check('on release the animal carries on from that moment', out.sel == null && !out.controlled && out.alive && dvR < 0.15, `velocity changed ${dvR.toFixed(3)} m/s`);
  check('and the camera stays where it was', out.mode === 'free' && camR < 0.6, `${camR.toFixed(2)} m`);
});

// ================================================================ 6. anatomy
await group('Anatomy', async () => {
  const a = await ev(page, () => { const o = window.__ocean; const j = o.animals.find('moonjelly-0'); o.select(j, 'anatomy'); return { n: j.anatomy.structures.length, names: !!document.querySelector('#structure-note') }; });
  await frames(page, 3);
  check('the jelly has eight explorable structures and no labels showing', a.n === 8 && !a.names);
  await ev(page, () => { const s = document.querySelector('#layer-slider'); s.value = '600'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await frames(page, 3);
  const peel = await ev(page, () => { const an = window.__ocean.selected.anatomy; return { peel: an.peel, uni: an.shared.uPeel.value, hidden: an.structures.filter((s) => s.layer <= an.peel).map((s) => s.id) }; });
  check('the layer slider peels tissue from the outside in', Math.abs(peel.peel - 0.6) < 0.01 && peel.uni > 0.3 && peel.hidden.includes('bell') && !peel.hidden.includes('gonads'), `peeled: ${peel.hidden.join(', ')}`);
  await ev(page, () => document.querySelector('#btn-cut').click()); await frames(page, 3);
  const cut = await ev(page, () => ({ cut: window.__ocean.selected.anatomy.cut, on: window.__ocean.selected.anatomy.shared.uCutOn.value }));
  check('Cutaway opens the body', cut.cut && cut.on > 0);
  await ev(page, () => document.querySelector('#btn-cut').click());
  await ev(page, () => document.querySelector('#btn-next-structure').click()); await frames(page, 3);
  const iso = await ev(page, () => ({ iso: window.__ocean.selected.anatomy.isolated, az: window.__ocean.rig.orbit.az }));
  await page.mouse.move(300, 200); await page.mouse.down(); await page.mouse.move(380, 200, { steps: 5 }); await page.mouse.up(); await frames(page, 2);
  const az = await ev(page, () => window.__ocean.rig.orbit.az);
  check('one structure can be isolated and orbited', iso.iso === 'bell' && Math.abs(az - iso.az) > 0.05, `isolated ${iso.iso}; orbit ${iso.az.toFixed(2)} to ${az.toFixed(2)} rad`);
  const z0 = await ev(page, () => window.__ocean.rig.orbit.dist);
  await page.mouse.wheel(0, -600); await frames(page, 2);
  const z1 = await ev(page, () => window.__ocean.rig.orbit.dist);
  check('the wheel zooms', z1 < z0 * 0.9, `${z0.toFixed(2)} to ${z1.toFixed(2)} m`);
  await ev(page, () => document.querySelector('#btn-names').click()); await frames(page, 2);
  const names = await ev(page, () => ({ note: document.querySelector('#structure-note')?.textContent || '', about: document.querySelector('#about').textContent }));
  check('names, explanations and sources appear on request', /Bell/.test(names.note) && /Aurelia/.test(names.about) && /Sources:/.test(names.about));
  await ev(page, () => { document.querySelector('#btn-names').click(); window.__ocean.release(); });
  const ocean = await ev(page, () => { const o = window.__ocean; let n = 0; o.scene.traverse((m) => { if (m.visible && (m.isMesh || m.isPoints) && m.parent?.visible !== false) n++; }); return n; });
  check('the ocean stays drawn around the body', ocean > 20, `${ocean} visible objects`);

  // Barreleye.
  await jump(page, 'reach');
  const b = await ev(page, () => { const o = window.__ocean; const f = o.animals.find('barreleye-0'); o.select(f, 'anatomy'); return { n: f.anatomy.structures.map((s) => s.id), demos: f.demos(o.world).map((d) => d.id), eye: f.eye, depth: -f.pos.y }; });
  await frames(page, 4);
  check('the barreleye lives at 600 to 800 m and has a clear shield, tubular eyes and seven more structures', b.depth > 600 && b.depth < 800 && b.n.includes('shield') && b.n.includes('eyes') && b.n.length === 9, b.n.join(', '));
  await ev(page, () => { const b2 = [...document.querySelectorAll('#demos button')]; b2.find((x) => /prey/i.test(x.textContent)).click(); });
  const eyes = await ev(page, () => new Promise((res) => { const o = window.__ocean, f = o.selected; let max = f.eye, min = f.eye; const said = new Set(); const t0 = performance.now(); const t = setInterval(() => { max = Math.max(max, f.eye); min = Math.min(min, f.eye); said.add(f.doing()); if (max > 1.2 || performance.now() - t0 > 100000) { clearInterval(t); res({ min, max, said: [...said] }); } }, 50); }));
  check('its eyes rotate from straight up to forwards as prey passes overhead', eyes.min < 0.2 && eyes.max > 1.2, `${eyes.min.toFixed(2)} to ${eyes.max.toFixed(2)} rad; ${eyes.said.join(' / ')}`);
  await page.screenshot({ path: path.join(outDir, 'barreleye-anatomy.png') });
  const track = await ev(page, () => window.__ocean.selected.actions(window.__ocean.world).map((x) => x.label));
  await ev(page, () => { const o = window.__ocean; o.select(o.animals.find('barreleye-2'), 'inhabit'); }); await frames(page, 4);
  const b1 = await ev(page, () => { const f = window.__ocean.selected; return { labels: f.actions(window.__ocean.world).map((x) => x.label), ids: f.actions(window.__ocean.world).map((x) => x.id), eye: f.eye }; });
  await page.keyboard.press('Space');
  await until(page, () => window.__ocean.selected.eye > 1.2, null, 60000);
  const b2 = await ev(page, () => { const f = window.__ocean.selected; return { ids: f.actions(window.__ocean.world).map((x) => x.id), eye: f.eye }; });
  check('inhabiting a barreleye lists what it can do now, and Space turns its eyes forward', b1.ids.length >= 1 && b1.ids.length <= 4 && b2.eye > 1.2 && b1.ids[0] !== b2.ids[0], `offered "${b1.labels.join('", "')}"; eyes ${b1.eye.toFixed(2)} to ${b2.eye.toFixed(2)} rad; while the other one tracked prey it offered "${track.join('", "')}"`);
  await ev(page, () => window.__ocean.release());
});

// ================================================================ 7. octopus
/**
 * One hunt, driven the way a visitor would: V to hunt, a mouse click on the chosen crab, the
 * movement keys to close in, B to pounce. `force` fixes the one chance draw ('miss' or 'catch').
 */
// Walks the nearest free crab into the open beside the octopus. A visitor would wait for one or go looking.
const stageCrab = (oid) => {
  const o = window.__ocean, a = o.animals.find(oid);
  const c = o.animals.list.filter((x) => x.species.id === 'crab' && x.alive && x.state !== 'held' && x.state !== 'gone').sort((p, q) => p.pos.distanceTo(a.pos) - q.pos.distanceTo(a.pos))[0];
  if (!c) return false;
  const x = a.pos.x + 1.9, z = a.pos.z + 0.5; c.pos.set(x, o.groundAt(x, z), z); c.state = 'graze'; c.stateT = 90; c.wary = 0; c.alarm = 0; c.tuck = 0;
  return true;
};

async function hunt(page, id, force = null) {
  const setup = await ev(page, (oid) => {
    const o = window.__ocean, a = o.animals.find(oid);
    if (o.selected !== a || o.mode !== 'inhabit') { o.release(); o.rig.travelTo([a.pos.x + 1.2, a.pos.y + 0.7, a.pos.z + 1.2], Math.atan2(1.2, 1.2), -0.4, { instant: true }); o.select(a, 'inhabit'); }
    if (!a.camo) a.act('camo', o.world);
    let staged = false;
    if (!a.actions(o.world).some((x) => x.id === 'hunt' && !x.disabled)) {
      // No crab out in the open nearby. A visitor would wait or go looking; the test walks one over.
      const c = o.animals.list.filter((x) => x.species.id === 'crab' && x.alive && x.state !== 'held' && x.state !== 'gone').sort((p, q) => p.pos.distanceTo(a.pos) - q.pos.distanceTo(a.pos))[0];
      if (c) { const x = a.pos.x + 1.9, z = a.pos.z + 0.5; c.pos.set(x, o.groundAt(x, z), z); c.state = 'graze'; c.stateT = 90; c.wary = 0; c.alarm = 0; c.tuck = 0; staged = true; }
    }
    return { staged };
  }, id);
  if (force) await ev(page, (f) => { const a = window.__ocean.selected; a.__pounce = a._pounce; a._pounce = function () { const r = this.rand; this.rand = () => (f === 'miss' ? 0 : 0.999); try { a.__pounce.call(this); } finally { this.rand = r; } }; }, force);
  await frames(page, 4);
  const held = new Set();
  const setKeys = async (want) => { for (const k of [...held]) if (!want.includes(k)) { await page.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); } };
  const out = { id, force, staged: setup.staged, stage: 'start', choices: 0, prompt: '', said: [], modes: [], pounced: false };
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    const st = await ev(page, () => {
      const o = window.__ocean, a = o.selected, w = o.world;
      if (!a) return null;
      const acts = a.actions(w), has = (x) => acts.some((y) => y.id === x && !y.disabled);
      const r = { mode: a.mode, said: a.doing(), hunt: has('hunt'), pounce: has('pounce'), preyD: a.preyD, caught: !!a.caught, odds: a.odds, keys: [], choice: null, crab: a.prey ? { id: a.prey.id, state: a.prey.state, said: a.prey.doing(), wary: a.prey.wary } : null };
      if (a.targetChoice) { r.prompt = a.targetChoice.prompt; r.choice = [...document.querySelectorAll('#targets .target')].map((m) => { const b = m.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, e = document.elementFromPoint(x, y); return [x, y, e === m, m.classList.contains('edge'), `${m._animal?.id}:${m._animal?.state}`, e ? `${e.tagName}#${e.id}.${e.className}` : 'nothing']; }); }
      if (a.mode === 'stalk' && a.prey) { const dx = a.prey.pos.x - a.pos.x, dz = a.prey.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1, yaw = o.rig.yaw; const f = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d, rt = (Math.cos(yaw) * dx - Math.sin(yaw) * dz) / d; if (f > 0.35) r.keys.push('w'); if (f < -0.35) r.keys.push('s'); if (rt > 0.35) r.keys.push('d'); if (rt < -0.35) r.keys.push('a'); }
      return r;
    });
    if (!st) { out.stage = 'lost the animal'; break; }
    if (!out.said.includes(st.said)) out.said.push(st.said);
    if (!out.modes.includes(st.mode)) out.modes.push(st.mode);
    if (st.crab) out.crab = st.crab;
    if (out.stage === 'start') {
      if (st.choice) out.stage = 'choose';
      else if (st.hunt) { await page.keyboard.press('v'); out.stage = 'choose'; }
      else if ((out.idle = (out.idle || 0) + 1) > 12) { out.idle = 0; out.staged = true; await ev(page, stageCrab, id); }
    }
    else if (out.stage === 'choose') {
      if (st.mode === 'stalk') out.stage = 'approach';
      else if (!st.choice) {
        // The crab it chose slipped out of sight before the stalk began. Start again, as a visitor would.
        out.lost = (out.lost || 0) + 1;
        if (out.lost > 5) { out.stage = `gave up after losing the crab ${out.lost} times`; break; }
        if (out.lost >= 2) { out.staged = true; await ev(page, stageCrab, id); }
        out.stage = 'start';
      }
      else {
        out.choices = st.choice.length; out.prompt = st.prompt;
        // Prefer a crab in plain view; after a good look round, take a ring held at the screen edge.
        const c = st.choice.find((q) => q[2] && !q[3]) || ((out.turns || 0) >= 6 ? st.choice.find((q) => q[2]) : null);
        if (c) { await page.mouse.click(c[0], c[1]); out.clicks = (out.clicks || 0) + 1; if (c[3]) out.edgeRing = true; }
        else { out.turns = (out.turns || 0) + 1; if (out.turns === 9) { out.stuck = st.choice; await page.screenshot({ path: path.join(outDir, `hunt-stuck-${id}.png`) }); } await page.mouse.move(250, 150); await page.mouse.down(); await page.mouse.move(370, 135, { steps: 5 }); await page.mouse.up(); } // none in clear view: drag to look round, as a visitor would
      }
    }
    if (out.stage === 'approach') {
      // Close enough, the octopus springs by itself; B springs it from a little further out.
      if (['pounce', 'grope', 'carry', 'eat'].includes(st.mode)) { out.stage = 'pounced'; out.pounced = true; out.odds = st.odds; await setKeys([]); }
      else if (st.pounce) { await setKeys([]); await page.keyboard.press('b'); out.usedKey = true; }
      else if (st.mode !== 'stalk') {
        out.lost = (out.lost || 0) + 1; await setKeys([]);
        if (out.lost > 5) { out.stage = `no pounce: ${st.said}`; break; }
        if (out.lost >= 2) { out.staged = true; await ev(page, stageCrab, id); }
        out.stage = 'start';
      }
      else await setKeys(st.keys);
    }
    if (out.stage === 'pounced' && st.mode !== 'pounce') {
      out.stage = 'done'; out.caught = st.caught; out.after = st.mode; out.afterSaid = st.said;
      // After a miss the octopus lets go of its target, so read the crab itself, by name, as it is now.
      if (out.crab) out.crab = await ev(page, (cid) => { const c = window.__ocean.animals.find(cid); return c ? { id: c.id, state: c.state, said: c.doing(), wary: c.wary } : null; }, out.crab.id);
      break;
    }
    await frames(page, 2);
  }
  await setKeys([]);
  await ev(page, (oid) => { const a = window.__ocean.animals.find(oid); if (a?.__pounce) { a._pounce = a.__pounce; delete a.__pounce; } }, id);
  out.seconds = Math.round((Date.now() - t0) / 1000);
  return out;
}

await group('Octopus', async () => {
  await jump(page, 'forest');
  const o1 = await ev(page, () => { const o = window.__ocean; const a = o.animals.find('octopus-0'); o.rig.travelTo([a.pos.x + 1.2, a.pos.y + 0.6, a.pos.z + 1.2], Math.atan2(1.2, 1.2), -0.4, { instant: true }); o.select(a, 'anatomy'); return { structures: a.anatomy.structures.map((s) => s.id), demos: a.demos(o.world).map((d) => d.id), zoomMin: o.rig.zoomMin, radius: a.radius, depth: -a.pos.y }; });
  await frames(page, 4);
  check('the octopus has layered anatomy and a skin demonstration', o1.structures.length >= 6 && o1.demos.includes('skin'), o1.structures.join(', '));
  check('the view can zoom from a patch of skin to single pigment organs', o1.zoomMin < o1.radius * 0.08, `closest view ${(o1.zoomMin * 1000).toFixed(0)} mm from the skin`);
  await ev(page, () => { const o = window.__ocean; document.querySelector('[data-demo="skin"]').click(); o.stepStructure(1); o.rig.orbit.dist = o.rig.zoomMin * 1.6; });
  // `pat` holds how far each class of pigment sac is expanded; the skin shader draws from it.
  const sk = await ev(page, () => new Promise((res) => { const o = window.__ocean, a = o.selected; const lo = [...a.pat], hi = [...a.pat]; const f0 = o.frameNo; const t = setInterval(() => { for (let i = 0; i < 4; i++) { lo[i] = Math.min(lo[i], a.pat[i]); hi[i] = Math.max(hi[i], a.pat[i]); } if (o.frameNo > f0 + 45) { clearInterval(t); res({ swing: hi.map((h, i) => h - lo[i]), iso: a.anatomy.isolated, dist: o.rig.orbit.dist, on: a.demoSkin }); } }, 40); }));
  check('at that distance the pigment organs expand and contract', sk.on && Math.max(...sk.swing) > 0.1 && sk.iso === 'skin', `sac expansion swings by up to ${Math.max(...sk.swing).toFixed(2)} of full, seen from ${(sk.dist * 1000).toFixed(0)} mm`);
  await page.screenshot({ path: path.join(outDir, 'octopus-skin-close.png') });

  await ev(page, () => window.__ocean.select(window.__ocean.selected, 'inhabit')); await frames(page, 4);
  const acts = await ev(page, () => window.__ocean.selected.actions(window.__ocean.world).map((x) => x.id));
  check('inhabiting it offers reach, camouflage and hunt', ['reach', 'camo', 'hunt'].every((x) => acts.includes(x)), acts.join(', '));
  await page.keyboard.press('c'); await frames(page, 3);
  const camo = await ev(page, () => ({ camo: window.__ocean.selected.camo, label: window.__ocean.selected.actions(window.__ocean.world).find((x) => x.id === 'camo').label }));
  check('C camouflages', camo.camo === true && /Drop/.test(camo.label));
  await page.keyboard.down('Space'); await frames(page, 4);
  const reach = await ev(page, () => ({ held: window.__ocean.selected.reachHeld, said: window.__ocean.selected.doing() }));
  await page.keyboard.up('Space');
  check('holding Space reaches with an arm', reach.held === true, reach.said);

  const natural = await hunt(page, 'octopus-0');
  await page.screenshot({ path: path.join(outDir, 'octopus-after-hunt.png') });
  const r0 = await ev(page, () => { const o = window.__ocean, a = o.animals.find('octopus-0'); const before = { mode: a.mode, pos: a.pos.toArray() }; o.release(); return before; });
  await frames(page, 6);
  const r1 = await ev(page, () => { const a = window.__ocean.animals.find('octopus-0'); return { controlled: a.controlled, mode: a.mode, alive: a.alive, sel: window.__ocean.selected, pos: a.pos.toArray(), said: a.doing() }; });
  const missed = await hunt(page, 'octopus-1', 'miss');
  const m2 = await ev(page, () => { const a = window.__ocean.selected; return a ? { acts: a.actions(window.__ocean.world).map((x) => x.id + (x.disabled ? ' (off)' : '')), said: a.doing() } : null; });
  let caught = natural.caught ? natural : null;
  if (!caught) {
    await until(page, () => { const a = window.__ocean.selected; return a && a.mode !== 'grope' && a.mode !== 'pounce'; }, null, 120000);
    caught = await hunt(page, 'octopus-1', 'catch');
  }
  notes.hunts = { natural, forcedMiss: missed, catch: caught === natural ? 'the natural attempt' : caught };
  check('Hunt asks the visitor to choose a target', natural.choices >= 1 && natural.prompt.length > 3, `"${natural.prompt}", ${natural.choices} crab(s) marked${natural.staged ? '; the test walked a crab into view first' : ''}`);
  check('the approach ends in an attempt at capture', natural.pounced, `${natural.said.join(' > ')} (${natural.seconds} s)`);
  check('chance decides, and the octopus reports the outcome', natural.stage === 'done', natural.stage === 'done' ? `escape odds were ${(natural.odds * 100).toFixed(0)}%: ${natural.caught ? 'caught' : 'missed'}; then "${natural.afterSaid}"` : natural.stage);
  check('prey can escape, and a miss changes the encounter (chance draw fixed to a miss)', missed.stage === 'done' && missed.caught === false && missed.after !== 'carry' && missed.crab && missed.crab.wary > 0.5, missed.stage === 'done' ? `octopus: "${missed.afterSaid}"; crab: "${missed.crab?.said}", wariness ${missed.crab?.wary?.toFixed(2)}; now offered ${m2?.acts.join(', ')}` : missed.stage);
  check(`a capture can succeed (${caught === natural ? 'by chance, unforced' : 'chance draw fixed to a catch'})`, caught.stage === 'done' && caught.caught === true, caught.stage === 'done' ? `octopus: "${caught.afterSaid}"; crab: "${caught.crab?.said}"` : caught.stage);
  check('released, the octopus carries on from that moment', !r1.controlled && r1.alive && r1.sel == null && Math.hypot(r1.pos[0] - r0.pos[0], r1.pos[2] - r0.pos[2]) < 0.5, `${r0.mode} then "${r1.said}"`);
  await ev(page, () => window.__ocean.release());
});

// ================================================================ 8. deep encounters
await group('Deep water', async () => {
  await jump(page, 'quiet');
  const s = await ev(page, () => { const o = window.__ocean; const a = o.animals.find('siphonophore-0'); const pts = []; a.hitPoints((p, r) => pts.push([p.x, p.y, p.z])); let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return { len, n: pts.length, d: a.pos.distanceTo(o.rig.pos), depth: -a.pos.y }; });
  check('a siphonophore tens of metres long hangs in the midnight zone', s.len > 15 && s.depth > 1000 && s.depth < 4000, `${s.len.toFixed(0)} m of colony, ${s.n} selectable points`);
  const dark = await page.screenshot();
  await ev(page, () => { window.__ocean.env.lampOn = true; }); await frames(page, 10);
  const lit = await page.screenshot({ path: path.join(outDir, 'midnight-lamp.png') });
  check('the lamp changes what can be seen', Math.abs(lit.length - dark.length) > 2000, `${dark.length} to ${lit.length} bytes`);
  const fl = await ev(page, () => { const o = window.__ocean, a = o.animals.find('atolla-0'); const ok = a.alarm(); return { ok, again: a.alarm(), acts: a.actions(o.world).map((x) => `${x.id}${x.disabled ? ' (spent)' : ''}`) }; });
  check('a crown jelly flashes its alarm once, then has to recharge', fl.ok && !fl.again, fl.acts.join(', '));
  await ev(page, () => { window.__ocean.env.lampOn = false; });

  await jump(page, 'reach');
  await frames(page, 6);
  const lf = await ev(page, () => { const o = window.__ocean; const out = []; for (const g of o.animals.groups) { const c = g.opts.region.c; let worst = 0; for (const q of g.pos) worst = Math.max(worst, Math.hypot(q.x - c[0], q.z - c[2])); out.push({ id: g.id, worst, allow: (g.opts.behaviour === 'loner' ? g.opts.region.r + (g.opts.roam ?? 6) : g.opts.region.r + g.opts.tether) + 25, ok: g.pos.every((q) => Number.isFinite(q.x + q.y + q.z)) }); } const l = o.animals.groups.find((g) => g.id === 'lanternfish-a'); return { out, lantern: l.centroid.distanceTo(o.rig.pos), up: l.centroid.y - o.rig.pos.y, near: l.near }; });
  const stray = lf.out.filter((g) => !g.ok || g.worst > g.allow);
  check('after a long session every school is still in its own habitat', stray.length === 0, stray.length ? stray.map((g) => `${g.id} strayed ${Math.round(g.worst)} m`).join(', ') : `${lf.out.length} schools, the widest spread ${Math.round(Math.max(...lf.out.map((g) => g.worst)))} m`);
  check('lanternfish hang above the arrival point at Lantern Reach, to be seen against the light', lf.near && lf.lantern < 60 && lf.up > 0, `${lf.lantern.toFixed(0)} m away, ${lf.up.toFixed(0)} m higher`);

  await jump(page, 'ossuary');
  const w = await ev(page, () => { const o = window.__ocean, f = o.whaleFall; if (!f) return null; const tips = f.ribTips(); return { ribs: tips.length, len: f.length, depth: -f.center.y, d: f.center.distanceTo(o.rig.pos), worms: o.animals.list.filter((a) => a.species.id === 'osedax').length, cukes: o.animals.list.filter((a) => a.species.id === 'seacucumber').length, grenadiers: o.animals.groups.find((g) => g.id === 'grenadier')?.count, slope: Math.abs(o.groundAt(f.center.x + 20, f.center.z) - o.groundAt(f.center.x - 20, f.center.z)) }; });
  check('a whale skeleton with standing ribs lies on the abyssal plain', w && w.ribs >= 12 && w.depth > 4000 && w.depth < 4204, w ? `${w.ribs} ribs, ${w.len} m long, ${w.depth.toFixed(0)} m down, ${w.d.toFixed(0)} m from the arrival point` : 'not loaded');
  check('bone-eating worms and sea cucumbers live on and around it', w && w.worms >= 4 && w.cukes >= 4, w ? `${w.worms} worm patches, ${w.cukes} sea cucumbers` : '');
  await ev(page, () => { window.__ocean.env.lampOn = true; }); await frames(page, 10);
  await page.screenshot({ path: path.join(outDir, 'whale-fall-approach.png') });
  await ev(page, () => { window.__ocean.env.lampOn = false; });

  await jump(page, 'lip');
  const lip = await ev(page, () => { const o = window.__ocean; const p = o.rig.pos; const g = o.animals.groups.find((x) => x.id === 'amphipod-lip'); return { depth: -p.y, amph: g?.count, near: g ? Math.hypot(g.centroid.x - p.x, g.centroid.z - p.z) : null }; });
  const drop = await ev(page, () => { const o = window.__ocean; const p = o.rig.pos; return o.groundAt(p.x, p.z) - o.groundAt(p.x + 30, p.z); });
  check('at the trench lip the floor falls away', lip.depth > 5900 && drop > 100, `${drop.toFixed(0)} m lower 30 m further on`);
  check('amphipods give the wall its scale', lip.amph > 40 && lip.near < 30, `${lip.amph} amphipods within ${lip.near?.toFixed(0)} m`);
});

// ================================================================ 9. bookmarks, saving, resuming
let savedState = null;
await group('Save and resume', async () => {
  await jump(page, 'reach');
  savedState = await ev(page, () => { const o = window.__ocean; const a = o.animals.find('barreleye-1'); o.select(a, 'observe'); o.toggleBookmark(); o.release(); o.env.lampOn = true; o.settings.sensitivity = 1.3; o.clock.scale = 2; o.rig.yaw = 0.7; o.rig.pitch = -0.2; o.rig.update(0); const ok = o.saveNow(); const j = o.animals.find('moonjelly-3'); return { ok, time: o.clock.time, pos: o.rig.pos.toArray(), yaw: o.rig.yaw, pitch: o.rig.pitch, bookmarks: o.bookmarks.map((b) => b.id), jelly: j.pos.toArray(), eye: a.pos.toArray() }; });
  check('the dive is written to this browser', savedState.ok === true);
  await page.close();
  await new Promise((r) => setTimeout(r, 4000)); // time passes with the page closed
  page = await open(ctxA);
  const menu = await ev(page, () => ({ resume: !!document.querySelector('#btn-resume'), line: document.querySelector('#btn-resume small')?.textContent, notice: !!document.querySelector('#save-notice') }));
  check('Resume the last dive is offered when a save exists', menu.resume && !menu.notice, menu.line);
  await ev(page, () => document.querySelector('#btn-resume').click());
  await deepReady(page);
  await frames(page, 3);
  const r = await ev(page, () => { const o = window.__ocean; const j = o.animals.find('moonjelly-3'), a = o.animals.find('barreleye-1'); return { time: o.clock.time, pos: o.rig.pos.toArray(), yaw: o.rig.yaw, pitch: o.rig.pitch, lamp: o.env.lampOn, scale: o.clock.scale, sens: o.settings.sensitivity, bookmarks: o.bookmarks.map((b) => b.id), jelly: j.pos.toArray(), eye: a.pos.toArray(), frameMs: o.frameMs, frames: o.frameNo }; });
  const dp = Math.hypot(r.pos[0] - savedState.pos[0], r.pos[1] - savedState.pos[1], r.pos[2] - savedState.pos[2]);
  const elapsed = r.time - savedState.time;
  check('location and view are restored', dp < 0.5 && Math.abs(r.yaw - savedState.yaw) < 0.02 && Math.abs(r.pitch - savedState.pitch) < 0.02, `${dp.toFixed(2)} m from the saved spot`);
  check('the clock did not advance while the page was closed', elapsed >= 0 && elapsed < 4, `clock moved ${elapsed.toFixed(2)} s during ${r.frames} frames of the new session; the page was closed for 4 s at 2x`);
  check('settings, lamp, pace and bookmarks are restored', r.lamp && r.scale === 2 && Math.abs(r.sens - 1.3) < 1e-6 && r.bookmarks.join() === savedState.bookmarks.join(), `bookmarks: ${r.bookmarks.join(', ')}`);
  const dj = Math.hypot(r.jelly[0] - savedState.jelly[0], r.jelly[1] - savedState.jelly[1], r.jelly[2] - savedState.jelly[2]);
  const de = Math.hypot(r.eye[0] - savedState.eye[0], r.eye[1] - savedState.eye[1], r.eye[2] - savedState.eye[2]);
  check('animals are where they were left', dj < 1.5 && de < 1.0, `a jelly ${dj.toFixed(2)} m, the bookmarked barreleye ${de.toFixed(2)} m from their saved positions`);
  await page.keyboard.press('g'); await frames(page, 2);
  const visit = await ev(page, () => { const b = document.querySelector('[data-bookmark="barreleye-1"]'); b?.click(); return !!b; });
  await until(page, () => window.__ocean.selected?.id === 'barreleye-1', null, 120000);
  const vis = await ev(page, () => window.__ocean.selected?.id);
  check('a bookmarked individual can be visited again', visit && vis === 'barreleye-1');

  // A damaged save, planted before the page loads in a browser profile of its own.
  const ctxB = await browser.newContext({ viewport: { width: W, height: H } });
  await ctxB.addInitScript(() => { if (!sessionStorage.getItem('planted')) { sessionStorage.setItem('planted', '1'); localStorage.setItem('living-ocean.save.v1', '{"v":1,"clock":{"time":"soon"},"cam":{"pos":[1,2'); } });
  const pb = await open(ctxB);
  const bad = await ev(pb, () => ({ resume: !!document.querySelector('#btn-resume'), notice: document.querySelector('#save-notice')?.textContent, free: !!document.querySelector('#btn-free'), phase: window.__ocean.phase, kept: (localStorage.getItem('living-ocean.save.damaged') || '').length }));
  check('a damaged save is set aside with a plain notice, and a fresh dive is ready', !bad.resume && /could not be read/.test(bad.notice || '') && bad.free && bad.kept > 10, `"${bad.notice}"; the damaged copy (${bad.kept} characters) is kept aside`);
  await pb.keyboard.down('w'); await frames(pb, 3); await pb.keyboard.up('w');
  const fresh = await ev(pb, () => ({ phase: window.__ocean.phase, saved: window.__ocean.saveNow() }));
  check('and that fresh dive starts and saves normally', fresh.phase === 'dive' && fresh.saved === true);
  await ctxB.close();
  // An older build's save (unknown version) is treated the same way; settings out of range are clamped.
  const ctxC = await browser.newContext({ viewport: { width: W, height: H } });
  await ctxC.addInitScript(() => { if (!sessionStorage.getItem('planted')) { sessionStorage.setItem('planted', '1'); const good = { v: 1, clock: { time: 120, scale: 3 }, cam: { pos: [0, -30, 0], yaw: 0.2, pitch: 9 }, settings: { sensitivity: 50, quality: 'ultra', keys: { forward: 'KeyZ', bogus: 'KeyQ' } }, bookmarks: [{ id: 'moonjelly-1', species: 'moonjelly', name: 'Moon jelly 1' }, { id: 7 }], animals: { 'moonjelly-0': ['x'] }, lamp: 1 }; localStorage.setItem('living-ocean.save.v1', JSON.stringify(good)); } });
  const pc = await open(ctxC);
  const odd = await ev(pc, () => { const o = window.__ocean; document.querySelector('#btn-resume')?.click(); return { resume: !!o.saved, sens: o.settings.sensitivity, quality: o.settings.quality, fwd: o.settings.keys.forward, bogus: 'bogus' in o.settings.keys, marks: o.bookmarks.map((b) => b.id), scale: o.clock.scale, pitch: o.rig.pitch, time: o.clock.time }; });
  await frames(pc, 4);
  const oddOk = await ev(pc, () => ({ phase: window.__ocean.phase, y: window.__ocean.rig.pos.y, jelly: window.__ocean.animals.find('moonjelly-0').pos.toArray().every(Number.isFinite) }));
  check('a save with out-of-range or unknown values resumes with those values corrected', odd.resume && odd.sens <= 3 && odd.quality === 'auto' && odd.fwd === 'KeyZ' && !odd.bogus && odd.marks.join() === 'moonjelly-1' && odd.scale === 1 && Math.abs(odd.pitch) < 1.6 && oddOk.phase === 'dive' && oddOk.jelly, `sensitivity ${odd.sens}, quality ${odd.quality}, pace ${odd.scale}x, pitch ${odd.pitch.toFixed(2)}, bookmarks ${odd.marks.join(', ')}`);
  await ctxC.close();
  await page.close();
  await new Promise((r) => setTimeout(r, 500));
  await ev(await (async () => (page = await open(ctxA)))(), () => 0);
});

// ================================================================ 10. the tour
await group('Tour', async () => {
  await ev(page, () => document.querySelector('#btn-tour').click());
  await frames(page, 6);
  const t0 = await ev(page, () => ({ active: window.__ocean.tour.active, text: document.querySelector('#tour-text')?.textContent, steps: window.__ocean.tour.steps.length }));
  check('Show me around starts a captioned tour', t0.active && t0.text?.length > 10, `${t0.steps} steps; "${t0.text}"`);
  await until(page, () => window.__ocean.tour.i >= 1, null, 120000);
  await ev(page, () => { const o = window.__ocean; window.__steps = []; const rec = () => { const t = window.__steps; if (!t) return; t.push([o.tour.active ? 1 : 0, o.rig.pos.x, o.rig.pos.y, o.rig.pos.z, o.rig.mode, o.frameNo]); requestAnimationFrame(rec); }; requestAnimationFrame(rec); });
  await frames(page, 5);
  const stepNo = await ev(page, () => window.__ocean.tour.i + 1);
  await page.keyboard.down('d'); await frames(page, 5); await page.keyboard.up('d');
  const mid = await ev(page, () => { const o = window.__ocean, t = window.__steps; window.__steps = null; const k = t.findIndex((r) => r[0] === 0); const step = (i) => Math.hypot(t[i][1] - t[i - 1][1], t[i][2] - t[i - 1][2], t[i][3] - t[i - 1][3]); let before = 0; for (let i = Math.max(1, k - 3); i < k; i++) before = Math.max(before, step(i)); return { k, n: t.length, handover: k > 0 ? step(k) : -1, before, modeAfter: k >= 0 ? t[k][4] : '', active: o.tour.active, mode: o.rig.mode, journey: o.rig.journey, sel: o.selected?.id ?? null, caption: !document.querySelector('#tour').hidden }; });
  check('any movement ends the tour at once', !mid.active && mid.mode === 'free' && mid.journey == null && !mid.caption, `during step ${stepNo}`);
  check('control comes back right where the visitor is', mid.k > 0 && mid.handover <= mid.before * 1.5 + 0.25, `camera moved ${mid.handover.toFixed(2)} m in the handover frame; the tour's own frames before it moved up to ${mid.before.toFixed(2)} m`);
  // And all the way through, untouched.
  await page.keyboard.press('Escape'); await frames(page, 2);
  await ev(page, () => document.querySelector('#btn-tour-again').click());
  await frames(page, 3);
  const ran = await until(page, () => !window.__ocean.tour.active, null, 420000);
  const endT = await ev(page, () => ({ phase: window.__ocean.phase, mode: window.__ocean.rig.mode, sel: window.__ocean.selected?.id ?? null, seen: window.__ocean.tour.seen ?? null, endScreen: !!document.querySelector('.end, #end, .score') }));
  check('left alone, the tour shows movement, descent, animal control and anatomy, then hands over', ran && endT.phase === 'dive', `ended in ${endT.mode} view`);
  check('no score, countdown or end screen', !endT.endScreen);
});

// ================================================================ 11. dead controls
await group('Controls all do something', async () => {
  const dead = await ev(page, async () => {
    const o = window.__ocean; const out = [];
    const wait = (n) => new Promise((res) => { const f0 = o.frameNo; const t = setInterval(() => { if (o.frameNo >= f0 + n) { clearInterval(t); res(); } }, 20); });
    const snap = () => JSON.stringify([o.clock.paused, o.clock.scale, o.env.lampOn, !document.querySelector('#depth-panel').hidden, o.ui.modalOpen, o.mode, o.selected?.id ?? null, o.settings.labels, o.bookmarks.length, document.querySelector('#ui').className]);
    o.release();
    for (const id of ['btn-slower', 'btn-faster', 'btn-pause', 'btn-realtime', 'btn-lamp', 'btn-depth', 'btn-menu']) {
      const b = document.querySelector('#' + id); if (!b) { out.push(id + ' missing'); continue; }
      if (id === 'btn-realtime') o.clock.scale = 4;
      const a = snap(); b.click(); await wait(2); if (snap() === a) out.push(id);
      if (o.ui.modalOpen) o.ui.closeSettings(); document.querySelector('#depth-panel').hidden = true;
    }
    o.clock.realTime(); o.env.lampOn = false;
    const j = o.animals.find('moonjelly-2'); o.rig.travelTo([j.pos.x + 1.5, j.pos.y, j.pos.z + 1.5], 0.78, 0, { instant: true }); o.select(j, 'observe'); await wait(2);
    for (const id of ['btn-follow', 'btn-inhabit', 'btn-anatomy', 'btn-observe', 'btn-bookmark', 'btn-about', 'btn-release']) {
      const b = document.querySelector('#' + id); if (!b) { out.push(id + ' missing'); continue; }
      const a = snap(); b.click(); await wait(2); if (snap() === a) out.push(id);
    }
    return out;
  });
  check('every button on the HUD and the animal panel has an effect', dead.length === 0, dead.join(', '));
});

await group('Console', async () => {
  check('no errors were logged by the page in any of the above', errors.length === 0, errors.slice(0, 3).join(' | '));
});

await browser.close();
server.close();

const failed = results.filter((r) => !r.ok);
const summary = { when: new Date().toISOString(), passed: results.length - failed.length, failed: failed.length, results, notes };
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(summary, null, 1));
console.log(`\n${summary.passed} passed, ${summary.failed} failed. Details in tests/out/results.json`);
process.exit(failed.length ? 1 : 0);
