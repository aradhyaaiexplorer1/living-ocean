import { makeStage } from './stage.js';
import { Jelly, FlowTracer } from '../src/animals/jelly.js';
import { Shoal } from '../src/animals/fish.js';
import { SPECIES } from '../src/animals/species.js';
const st = makeStage();
const j = new Jelly('moonjelly-0', 11, [-35.6, -8.3, 12.6], { size: 0.17 });
st.animals.add(j);
st.animals.add(new Jelly('moonjelly-1', 12, [-33, -7, 10]));
st.animals.add(new Jelly('moonjelly-2', 13, [-36, -6, 9]));
const flow = new FlowTracer(st.scene);
st.world.flow = flow;
st.extra.push((dt, real) => flow.update(dt, real, st.camera, st.R.rh));
st.animals.addGroup(new Shoal('blacksmith-a', SPECIES.blacksmith, {
  count: 60, shape: 'damsel', look: 'blacksmith', size: [0.14, 0.24],
  region: { c: [-30, -8, 8], r: 14, yMin: -14, yMax: -4 }, speed: { cruise: 0.5, max: 2.4, min: 0.12 }, sep: 0.5, tether: 7, flee: 2.2, behaviour: 'school', nightRest: true,
}, 5));
window.__jelly = j; window.__flow = flow;
