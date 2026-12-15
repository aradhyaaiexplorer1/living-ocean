// Who lives where. One connected, fictional coast: a kelp forest on the shelf, a reef slope,
// then open water over a continental wall, an abyssal plain and a trench. Depth ranges follow
// the sources listed for each species in animals/species.js.

import { SPECIES } from '../animals/species.js';
import { Shoal } from '../animals/fish.js';
import { Jelly } from '../animals/jelly.js';
import { floorY, WHALE_FALL } from './geography.js';
import { mulberry32, lerp } from '../core/rng.js';

/** Sunlit animals, built before the first frame. */
export function populateShallows(app) {
  const A = app.animals;
  // Moon jellies drifting along the edge of the kelp. The first sits where the opening view looks.
  const jellies = [
    [-37.2, -9.1, 15.7, 0.17], [-31.5, -6.2, 21.5], [-27, -8.5, 12], [-41, -5.5, 24], [-22, -6.5, 26],
    [-12, -7.5, 18], [-48, -9, 8], [-30, -4.6, 34], [6, -6, 30], [28, -8, -6], [70, -7, 22], [118, -9, -30], [190, -11, 14], [260, -8, -40],
  ];
  jellies.forEach((j, i) => A.add(new Jelly(`moonjelly-${i}`, 101 + i * 7, j, { size: j[3] })));

  A.addGroup(new Shoal('blacksmith-a', SPECIES.blacksmith, {
    count: 70, shape: 'damsel', look: 'blacksmith', size: [0.14, 0.25],
    region: { c: [-26, -9, 10], r: 16, yMin: -14, yMax: -4 }, speed: { cruise: 0.5, max: 2.4, min: 0.12 }, sep: 0.5, tether: 7, flee: 2.2, behaviour: 'school', nightRest: true,
  }, 5));
  A.addGroup(new Shoal('blacksmith-b', SPECIES.blacksmith, {
    count: 55, shape: 'damsel', look: 'blacksmith', size: [0.14, 0.25],
    region: { c: [40, -11, -30], r: 18, yMin: -17, yMax: -5 }, speed: { cruise: 0.5, max: 2.4, min: 0.12 }, sep: 0.5, tether: 7, flee: 2.2, behaviour: 'school', nightRest: true,
  }, 6));
  A.addGroup(new Shoal('garibaldi', SPECIES.garibaldi, {
    count: 7, shape: 'damsel', look: 'garibaldi', size: [0.2, 0.3],
    region: { c: [-28, -15, 12], r: 34 }, floor: [0.5, 2.6], roam: 5, speed: { cruise: 0.24, max: 1.8, min: 0.03 }, flee: 1.6, behaviour: 'loner', nightRest: true,
  }, 9));
  // One large school ranging from the forest edge out over the reef slope.
  A.addGroup(new Shoal('sardine', SPECIES.sardine, {
    count: 1300, shape: 'slender', look: 'sardine', size: [0.15, 0.22],
    region: { c: [215, -28, -6], r: 80, yMin: -58, yMax: -8 }, speed: { cruise: 0.95, max: 3.4, min: 0.4 }, sep: 0.27, tether: 9, flee: 4, behaviour: 'school', pickRange: 30,
  }, 14));
}

const TMP = (p) => new URL(p, import.meta.url).href; // TEMP until all modules exist

/** Everything below the sunlit layer. Loaded after the first scene is on screen. */
export async function populateDeep(app) {
  const A = app.animals;
  const added = [];
  const add = (a) => { A.add(a); added.push(a); return a; };
  const addGroup = (g) => { A.addGroup(g); added.push(g); return g; };
  const failed = [];
  const load = async (name, fn) => { try { await fn(); } catch (e) { failed.push(name); console.error(`[ocean] could not load ${name}`, e); } };

  await load('octopus', async () => {
    const { Octopus, Crab } = await import(/* @vite-ignore */ TMP('../animals/octopus.js'));
    const dens = [[-26, 8], [14, -22]];
    dens.forEach((d, i) => add(new Octopus(`octopus-${i}`, 301 + i, [d[0], floorY(d[0], d[1]), d[1]])));
    const rand = mulberry32(77);
    for (let i = 0; i < 8; i++) {
      const d = dens[i % 2];
      const x = d[0] + (rand() - 0.5) * 9, z = d[1] + (rand() - 0.5) * 9;
      add(new Crab(`crab-${i}`, 401 + i, [x, floorY(x, z), z]));
    }
  });

  // Twilight: lanternfish that climb at dusk and sink at dawn, and barreleyes hanging beneath them.
  const dvm = (dayTop, dayBot) => (h) => {
    // 0 by day, 1 by night, with about an hour and a half of travel either side.
    const night = h < 4.5 || h > 19.5 ? 1 : h < 6 ? (6 - h) / 1.5 : h > 18 ? (h - 18) / 1.5 : 0;
    return { yMin: lerp(-dayBot, -150, night), yMax: lerp(-dayTop, -30, night) };
  };
  addGroup(new Shoal('lanternfish-a', SPECIES.lanternfish, {
    count: 240, shape: 'lantern', look: 'lanternfish', size: [0.05, 0.09],
    region: { c: [1108, -620, 40], r: 34, yMin: -640, yMax: -590 }, dvm: dvm(590, 640), speed: { cruise: 0.32, max: 1.6, min: 0.08 }, sep: 0.3, tether: 9, flee: 2.5, behaviour: 'school', pickRange: 26,
  }, 21));
  addGroup(new Shoal('lanternfish-b', SPECIES.lanternfish, {
    count: 180, shape: 'lantern', look: 'lanternfish', size: [0.05, 0.09],
    region: { c: [1420, -830, -180], r: 50, yMin: -880, yMax: -780 }, dvm: dvm(780, 880), speed: { cruise: 0.32, max: 1.6, min: 0.08 }, sep: 0.3, tether: 10, flee: 2.5, behaviour: 'school', pickRange: 26,
  }, 22));
  addGroup(new Shoal('copepods-reach', SPECIES.copepod, {
    count: 46, shape: 'copepod', look: 'copepod', size: [0.012, 0.02],
    region: { c: [1112, -651, 30], r: 7, yMin: -655, yMax: -648 }, speed: { cruise: 0.03, max: 0.25, min: 0.005 }, sep: 0.2, tether: 6, flee: 0.5, behaviour: 'swarm', pickRange: 8,
  }, 31));
  await load('barreleye', async () => {
    const { Barreleye } = await import(/* @vite-ignore */ TMP('../animals/barreleye.js'));
    [[1111.5, -652.4, 30.5], [1114, -653.5, 27], [1108, -651, 33.5]].forEach((p, i) => add(new Barreleye(`barreleye-${i}`, 501 + i, p)));
  });

  // Midnight: long stretches of nothing, then something.
  await load('midnight animals', async () => {
    const { Siphonophore, Atolla } = await import(/* @vite-ignore */ TMP('../animals/deep.js'));
    add(new Siphonophore('siphonophore-0', 601, [1972, -1260.5, -16], { length: 28 }));
    add(new Siphonophore('siphonophore-1', 602, [2330, -1540, 210], { length: 22 }));
    [[1964, -1263.4, -11.5], [1950, -1258, 6], [2010, -1300, -40], [2120, -1420, 60], [2400, -1900, -120], [1880, -1180, 90]]
      .forEach((p, i) => add(new Atolla(`atolla-${i}`, 701 + i, p)));
  });

  // Abyss: the whale fall and the slow life of the plain.
  await load('whale fall', async () => {
    const { WhaleFall, SeaCucumber } = await import(/* @vite-ignore */ TMP('./whalefall.js'));
    app.whaleFall = new WhaleFall(app.scene);
    const before = A.list.length;
    app.whaleFall.spawnAnimals(A);
    for (let i = before; i < A.list.length; i++) added.push(A.list[i]);
    const rand = mulberry32(88);
    for (let i = 0; i < 7; i++) {
      const x = WHALE_FALL.x - 34 + rand() * 60, z = WHALE_FALL.z - 26 + rand() * 52;
      add(new SeaCucumber(`seacucumber-${i}`, 801 + i, [x, floorY(x, z), z]));
    }
  });
  addGroup(new Shoal('grenadier', SPECIES.grenadier, {
    count: 5, shape: 'rattail', look: 'grenadier', size: [0.5, 0.8],
    region: { c: [WHALE_FALL.x, -4150, WHALE_FALL.z], r: 42 }, floor: [0.45, 2.4], roam: 15, speed: { cruise: 0.16, max: 1.1, min: 0.03 }, flee: 1.2, behaviour: 'loner', swimAmp: 0.7, pickRange: 30,
  }, 41));

  // Hadal: snailfish on the upper wall, amphipods all the way down.
  addGroup(new Shoal('snailfish', SPECIES.snailfish, {
    count: 5, shape: 'snail', look: 'snailfish', size: [0.15, 0.24],
    region: { c: [5440, -6390, 10], r: 46 }, floor: [0.25, 1.5], roam: 9, speed: { cruise: 0.12, max: 0.9, min: 0.02 }, flee: 1.0, behaviour: 'loner', swimAmp: 0.8, pickRange: 24,
  }, 51));
  addGroup(new Shoal('amphipod-lip', SPECIES.amphipod, {
    count: 90, shape: 'amphipod', look: 'amphipod', size: [0.02, 0.05],
    region: { c: [5358, -6004, 10], r: 12 }, floor: [0.04, 0.9], speed: { cruise: 0.1, max: 0.5, min: 0.01 }, sep: 0.12, tether: 9, flee: 0.8, behaviour: 'swarm', pickRange: 10,
  }, 61));
  addGroup(new Shoal('amphipod-deep', SPECIES.amphipod, {
    count: 170, shape: 'amphipod', look: 'amphipod', size: [0.02, 0.05],
    region: { c: [6398, -10918, 6], r: 16 }, floor: [0.04, 1.1], speed: { cruise: 0.1, max: 0.5, min: 0.01 }, sep: 0.12, tether: 12, flee: 0.8, behaviour: 'swarm', pickRange: 10,
  }, 62));
  return { added, failed };
}
