// Runs the in-app performance check headlessly against the built files in play/ and saves
// the report. The same check is in the app's menu, which is where it should be run on a real
// machine: headless Chromium here draws in software, so these numbers describe this
// container, not a laptop with a GPU.
//
//   node tests/bench.mjs standard 1920 1080      (about 90 seconds of scripted use)
//   node tests/bench.mjs soak 640 360            (thirty minutes; checks for growing memory)

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const [kind = 'standard', w = '1920', h = '1080', quality = 'auto'] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', 'play');
const outDir = path.join(here, 'out');
fs.mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(root, p.endsWith('/') ? p + 'index.html' : p);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.stack || e).slice(0, 400)));
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
const metrics = async () => { const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return { nodes: m.Nodes, listeners: m.JSEventListeners, heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1) }; };

const wall0 = Date.now();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.__ocean && window.__ocean.firstFrameAt > 0, null, { timeout: 120000 });
await page.evaluate((q) => { const o = window.__ocean; o.settings.quality = q; o.applySettings(); o.begin('free'); }, quality);
await page.waitForFunction(() => window.__ocean.deepReady === true, null, { timeout: 120000 });
// A few real key presses, so the report includes key-to-frame latency.
for (const k of ['w', 'd', 'q', 'e', 'a', 's', 'w', 'd']) { await page.keyboard.down(k); await page.waitForTimeout(350); await page.keyboard.up(k); await page.waitForTimeout(250); }
const m0 = await metrics();
await page.evaluate((k) => window.__ocean.bench.run(k), kind);
const limit = kind === 'soak' ? 100 * 60000 : 45 * 60000;
const t0 = Date.now();
let last = 0;
while (!(await page.evaluate(() => !!window.__benchResult))) {
  if (Date.now() - t0 > limit) { await page.evaluate(() => window.__ocean.bench.finish(true)); break; }
  await page.waitForTimeout(5000);
  if (Date.now() - last > 300000) { last = Date.now(); console.log(`${Math.round((Date.now() - t0) / 60000)} min: ${JSON.stringify(await page.evaluate(() => ({ t: Math.round(window.__ocean.bench.t), step: window.__ocean.bench.step, of: window.__ocean.bench.script.length, frameMs: Math.round(window.__ocean.frameMs) })))}`); }
}
const result = await page.evaluate(() => window.__benchResult);
const report = await page.evaluate(() => window.__ocean.bench.report);
const m1 = await metrics();
result.container = { cpu: os.cpus()[0]?.model, threads: os.cpus().length, ramGB: +(os.totalmem() / 2 ** 30).toFixed(1), os: `${os.type()} ${os.release()}`, wallMinutes: +((Date.now() - wall0) / 60000).toFixed(1) };
result.dom = { before: m0, after: m1 };
result.errors = errors;
const extra = [
  '',
  `Wall-clock time for this run: ${result.container.wallMinutes} minutes (${result.container.cpu}, ${result.container.threads} threads, ${result.container.ramGB} GB, no GPU)`,
  `DOM nodes ${m0.nodes} to ${m1.nodes}, event listeners ${m0.listeners} to ${m1.listeners}, JS heap (browser's own figure) ${m0.heapMB} MB to ${m1.heapMB} MB`,
  `Page errors during the run: ${errors.length ? errors.slice(0, 3).join(' | ') : 'none'}`,
];
const name = `bench-${kind}-${w}x${h}`;
fs.writeFileSync(path.join(outDir, name + '.json'), JSON.stringify(result, null, 1));
fs.writeFileSync(path.join(outDir, name + '.txt'), report + '\n' + extra.join('\n') + '\n');
console.log(report + '\n' + extra.join('\n'));
await browser.close();
server.close();
