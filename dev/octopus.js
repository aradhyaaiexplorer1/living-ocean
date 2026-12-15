import { makeStage } from './stage.js';
import { Octopus, Crab } from '../src/animals/octopus.js';

const st = makeStage();
const at = [-26, 0, 8];
const o = new Octopus('octopus:dev', 11, at, { denYaw: 0.5, restFor: 20 });
st.animals.add(o);
// Crabs within a few metres, each at its own crevice.
const crabs = [[1.5, 1.2], [-1.4, 2.1], [2.6, -0.6], [0.3, 3.1]].map(([dx, dz], i) => {
  const c = new Crab('crab:dev' + i, 31 + i * 7, [at[0] + dx, 0, at[2] + dz]);
  st.animals.add(c);
  return c;
});
st.state.pos = [o.pos.x + 0.75, o.pos.y + 0.5, o.pos.z + 1.3];
st.state.yaw = Math.atan2(-0.75, -1.3) + Math.PI;
st.state.pitch = -0.3;
window.__octo = o;
window.__crabs = crabs;
