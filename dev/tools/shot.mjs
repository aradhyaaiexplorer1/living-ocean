// usage: node dshot.mjs <page> <prefix> '<json array of steps>' [w] [h]
// step: { state:{...}, frames, dt, eval:"js run in page before frames" }
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [page, prefix, stepsJson = '[{}]', w = '960', h = '540'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const logs = [];
p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/ReadPixels/.test(m.text())) logs.push(m.type() + ': ' + m.text().slice(0, 3000)); });
p.on('pageerror', (e) => logs.push('pageerror: ' + String(e).slice(0, 1500)));
await p.goto('http://localhost:5173/' + page);
await p.waitForFunction(() => window.__dev, null, { timeout: 20000 }).catch((e) => logs.push('no __dev: ' + e.message));
const steps = JSON.parse(stepsJson);
for (let i = 0; i < steps.length; i++) {
  const r = await p.evaluate(async (st) => {
    window.__manual = true;
    if (st.state) Object.assign(window.__dev.state, st.state);
    let out = null;
    if (st.eval) out = await (0, eval)(st.eval);
    const t0 = performance.now();
    for (let k = 0; k < (st.frames ?? 30); k++) window.__dev.frame(st.dt ?? 0.05);
    return { out, ms: (performance.now() - t0) / (st.frames ?? 30) };
  }, steps[i]).catch((e) => ({ err: String(e).slice(0, 600) }));
  if (r.err || r.out != null) console.log(`step ${i}:`, JSON.stringify(r).slice(0, 1200));
  else console.log(`step ${i}: ${r.ms.toFixed(1)} ms/frame`);
  await p.waitForTimeout(150);
  if (!steps[i].noshot) await p.screenshot({ path: `${prefix}_${i}.png` });
}
console.log(logs.slice(0, 6).join('\n') || 'no console errors');
await b.close();
