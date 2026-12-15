import { makeStage } from './stage.js';
import { Barreleye } from '../src/animals/barreleye.js';
import { Shoal } from '../src/animals/fish.js';
import { SPECIES } from '../src/animals/species.js';
const st = makeStage({ kelp: false });
st.state.pos = [1110, -652, 32]; st.state.yaw = -0.785; st.state.pitch = 0;
st.env.lampOn = true;
const a = new Barreleye('barreleye-0', 21, [1112, -652, 30], { yaw: 2.2 });
st.animals.add(a);
st.animals.add(new Barreleye('barreleye-1', 22, [1113.2, -651.4, 28.6]));
st.animals.add(new Barreleye('barreleye-2', 23, [1110.6, -653.1, 27.5]));
const copepods = st.animals.addGroup(new Shoal('copepods-reach', SPECIES.copepod, {
  count: 40, shape: 'copepod', look: 'copepod', size: [0.012, 0.02],
  region: { c: [1112, -651, 30], r: 7, yMin: -655, yMax: -648 }, speed: { cruise: 0.03, max: 0.25, min: 0.005 }, sep: 0.2, tether: 6, flee: 0.5, behaviour: 'swarm',
}, 31));
window.__fish = a; window.__copepods = copepods;
