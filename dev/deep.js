import * as THREE from 'three';
import { makeStage } from './stage.js';
import { Siphonophore, Atolla } from '../src/animals/deep.js';

const st = makeStage({ kelp: false });
// The Quiet: open water in the midnight zone, looking east.
st.state.pos = [1960, -1262, -8]; st.state.yaw = -1.57; st.state.pitch = 0;

// Place the colony so a stretch of mid-stem crosses about 6 m ahead of the camera.
const cross = new THREE.Vector3(1966, -1262.2, -8), at = new THREE.Vector3();
const probe = new Siphonophore('probe', 31, [0, 0, 0], { heading: 0.15 });
probe.pointAt(0.42, at);
const siph = new Siphonophore('siphonophore-0', 31, [cross.x - at.x, cross.y - at.y, cross.z - at.z], { heading: 0.15 });
st.animals.add(siph);

const atollas = [
  new Atolla('atolla-0', 5, [1962.4, -1262.5, -7.2], { size: 0.07 }),
  new Atolla('atolla-1', 6, [1963.6, -1261.3, -9.6], { size: 0.05 }),
  new Atolla('atolla-2', 7, [1961.8, -1263.1, -10.4], { size: 0.06 }),
];
for (const a of atollas) st.animals.add(a);

// Put the camera so the lamp (mounted low and to the right of the eye) lands on a point
// seen from `dist` away, at the given bearing and elevation.
window.__lampOn = (p, dist, az = 0, el = 0, fov) => {
  const ce = Math.cos(el), s = st.state;
  s.pos = [p.x + Math.sin(az) * ce * dist, p.y + Math.sin(el) * dist, p.z + Math.cos(az) * ce * dist];
  const d = [p.x - s.pos[0], p.y - s.pos[1], p.z - s.pos[2]];
  // The beam leaves 0.5 m right and 0.34 m below the eye and crosses the view axis 14 m out.
  const k = Math.max(0, 1 - dist / 14);
  s.yaw = Math.atan2(-d[0], -d[2]) + Math.atan2(0.5 * k, dist);
  s.pitch = Math.asin(d[1] / dist) + Math.atan2(0.34 * k, dist);
  if (fov) s.fov = fov;
};
window.__siph = siph; window.__atolla = atollas[0]; window.__atollas = atollas;
