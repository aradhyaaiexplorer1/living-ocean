import { makeStage } from './stage.js';
import { WhaleFall, SeaCucumber } from '../src/world/whalefall.js';
import { floorY } from '../src/world/geography.js';
const st = makeStage({ kelp: false });
st.state.pos = [3372, -4142.2, 66]; st.state.yaw = -1.45; st.state.pitch = -0.16;
st.env.lampOn = true;
const fall = new WhaleFall(st.scene);
st.extra.push(() => fall.update(st.camera, st.world));
fall.spawnAnimals(st.animals);
const cukes = [[3376.5, 64.6], [3379.5, 67.4]].map(([x, z], i) => st.animals.add(new SeaCucumber(`seacucumber-${i}`, 21 + i, [x, floorY(x, z), z])));
window.__fall = fall; window.__cuke = cukes[0]; window.__cukes = cukes;
// Put the camera `s` metres along the body from its middle (negative = toward the tail), `side`
// metres to the right of it and `h` above the seabed, looking at a point `ahead` metres further on.
window.__along = (s, h = 1.5, side = 0, ahead = 6, lookH = 0.6, lookSide = 0) => {
  const a = fall.axis, c = fall.center, lx = -a.z, lz = a.x;
  const px = c.x + a.x * s + lx * side, pz = c.z + a.z * s + lz * side;
  const tx = c.x + a.x * (s + ahead) + lx * lookSide, tz = c.z + a.z * (s + ahead) + lz * lookSide;
  const p = [px, floorY(px, pz) + h, pz], d = [tx - px, floorY(tx, tz) + lookH - p[1], tz - pz];
  const len = Math.hypot(d[0], d[1], d[2]);
  Object.assign(st.state, { pos: p, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.asin(d[1] / len) });
  return p;
};
// Like tools/look.js, but places the subject on the axis of the lamp (which sits low and to the
// right of the eye) instead of the centre of the view, so close subjects are actually lit.
window.__lit = (a, dist, az, el, fov) => {
  const f = a.focusPoint ? a.focusPoint(st.camera.position.clone()) : a;
  const ce = Math.cos(el), d = [-Math.sin(az) * ce, -Math.sin(el), -Math.cos(az) * ce];
  const yaw = Math.atan2(-d[0], -d[2]), pitch = Math.asin(d[1]);
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)], up = [Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)];
  const k = dist / 14, x = 0.5 * (1 - k), y = -0.34 * (1 - k);
  const p = [0, 1, 2].map((i) => [f.x, f.y, f.z][i] - right[i] * x - up[i] * y - d[i] * dist);
  Object.assign(st.state, { pos: p, yaw, pitch });
  if (fov) st.state.fov = fov;
};
