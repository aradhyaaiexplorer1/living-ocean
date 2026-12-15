// What is known about each animal, with the sources checked for it. `notes` are shown only
// when the visitor asks for names. `illustrative` marks parts that are reconstruction rather
// than record. Full citations are in docs/science-facts.md and CREDITS.md.

export const SPECIES = {
  moonjelly: {
    id: 'moonjelly', name: 'Moon jelly', latin: 'Aurelia labiata', radius: 0.19,
    inhabit: true, anatomy: true,
    notes: 'The moon jelly of the north-east Pacific. It closes its bell with a ring of muscle and lets the springy jelly reopen it; prey swept past the margin sticks to mucus and is passed to the four oral arms.',
    range: 'Coastal surface waters',
    illustrative: 'Pulse rate is set to 0.3 to 0.5 per second, within the measured range for free-swimming Aurelia.',
    sources: ['Gershwin 2001', 'Gemmell et al. 2013', 'Costello & Colin 1994'],
  },
  blacksmith: {
    id: 'blacksmith', name: 'Blacksmith', latin: 'Chromis punctipinnis', radius: 0.12,
    inhabit: true,
    notes: 'A schooling damselfish of kelp beds and rocky reefs that picks plankton from mid-water. Adults are blue-grey with black speckling.',
    range: '2 to 46 m', sources: ['FishBase', 'SIMoN'],
  },
  garibaldi: {
    id: 'garibaldi', name: 'Garibaldi', latin: 'Hypsypops rubicundus', radius: 0.15,
    inhabit: true,
    notes: 'A bright orange damselfish. Both sexes hold territories on the reef, and males guard nests.',
    range: 'Surface to about 30 m', sources: ['FishBase', 'SIMoN'],
  },
  sardine: {
    id: 'sardine', name: 'Pacific sardine', latin: 'Sardinops sagax', radius: 0.09,
    inhabit: true,
    notes: 'Forms large, dense schools near the surface along the coast.',
    range: 'Surface to about 100 m', sources: ['NOAA Fisheries', 'Aquarium of the Pacific'],
  },
  octopus: {
    id: 'octopus', name: 'Two-spot octopus', latin: 'Octopus bimaculatus', radius: 0.2, zoomMin: 0.35,
    inhabit: true, anatomy: true,
    notes: 'The two-spot octopus of kelp forests, with a blue false eyespot below each real eye. Its skin holds thousands of pigment sacs, each pulled open by its own ring of muscles under direct nerve control.',
    range: 'Rocky reef to about 50 m',
    illustrative: 'Hunting is shown as the web-over pounce described for octopuses in general. The crab is a generic reef crab; no prey species is named in the sources.',
    sources: ['CDFW', 'Messenger 2001', 'Cloney & Florey 1968', 'Villanueva et al. 2017'],
  },
  crab: {
    id: 'crab', name: 'Reef crab', latin: 'Brachyura (generic)', radius: 0.06,
    notes: 'Crabs are among the documented prey of two-spot octopuses.',
    range: 'Rocky reef', illustrative: 'A generic crab; not modelled on a named species.', sources: ['CDFW'],
  },
  barreleye: {
    id: 'barreleye', name: 'Barreleye', latin: 'Macropinna microstoma', radius: 0.09, zoomMin: 0.16,
    inhabit: true, anatomy: true,
    notes: 'Its head is a clear, fluid-filled shield. Inside, two tubular eyes capped with green lenses swivel from straight up to straight ahead. The two spots above the mouth are nostrils, not eyes.',
    range: 'About 600 to 800 m',
    illustrative: 'Internal organs other than the eyes, shield and nostrils are placed as in a typical bony fish.',
    sources: ['Robison & Reisenbichler 2008', 'MBARI 2009'],
  },
  copepod: {
    id: 'copepod', name: 'Copepod', latin: 'Copepoda (generic)', radius: 0.012,
    notes: 'Small drifting crustaceans. The barreleye is thought to eat small drifting animals and jellies.',
    range: 'Throughout the water column', illustrative: 'A generic copepod, drawn larger than life so it can be followed.', sources: ['MBARI 2009'],
  },
  lanternfish: {
    id: 'lanternfish', name: 'Lanternfish', latin: 'Myctophidae', radius: 0.05,
    inhabit: true,
    notes: 'Most lanternfish spend the day between 200 and 1,000 m and rise into the upper 200 m at night. Rows of light organs line the belly.',
    range: '0 to 1,000 m, by time of day', sources: ['Catul et al. 2011'],
  },
  siphonophore: {
    id: 'siphonophore', name: 'Giant siphonophore', latin: 'Apolemia (apolemiid)', radius: 1.2,
    notes: 'A colony, not one animal: swimming bells at the front tow a long stem carrying repeated groups of feeding polyps, each trailing a stinging tentacle. Apolemiids can exceed 30 m.',
    range: 'About 600 to 1,800 m',
    illustrative: 'Shown without bioluminescence: no light colour is confirmed for Apolemia.',
    sources: ['Mapstone 2014', 'MBARI', 'Schmidt Ocean Institute 2020'],
  },
  atolla: {
    id: 'atolla', name: 'Crown jelly', latin: 'Atolla wyvillei', radius: 0.08,
    inhabit: true,
    notes: 'A deep red crown jelly with one tentacle far longer than the rest. When attacked it sends a wave of blue light pinwheeling round its bell, an alarm that may draw a larger predator to the attacker.',
    range: 'Mostly 1,000 to 4,000 m', sources: ['WHOI', 'MBARI'],
  },
  grenadier: {
    id: 'grenadier', name: 'Abyssal grenadier', latin: 'Coryphaenoides armatus', radius: 0.32,
    inhabit: true,
    notes: 'A slow, far-ranging scavenger with a large head and a long tapering tail, quickly drawn to food on the seabed.',
    range: '282 to 5,180 m, mostly below 2,500 m', sources: ['King & Priede 2008', 'FishBase'],
  },
  seacucumber: {
    id: 'seacucumber', name: 'Abyssal sea cucumber', latin: 'Psychropotes longicauda', radius: 0.14,
    notes: 'Sea cucumbers dominate the large animals of the abyssal plain. This one carries a tall sail-like tail.',
    range: '1,100 to 5,173 m', sources: ['SeaLifeBase', 'Ruhl 2007'],
  },
  osedax: {
    id: 'osedax', name: 'Bone-eating worms', latin: 'Osedax', radius: 0.12,
    notes: 'Found in 2002 on a whale skeleton 2,891 m down. Red plumes wave in the water while roots dissolve into the bone. Known to 4,204 m.',
    range: 'About 10 m to 4,204 m', sources: ['Rouse et al. 2004', 'Fujiwara et al. 2019'],
  },
  amphipod: {
    id: 'amphipod', name: 'Hadal amphipod', latin: 'Hirondellea gigas', radius: 0.03,
    inhabit: true,
    notes: 'The only animal caught in baited traps at 10,897 m in the Challenger Deep. Two to five centimetres long.',
    range: 'Deepest trenches',
    illustrative: 'The source confirms this species at 10,897 m. Showing the same animal at the trench rim, near 6,000 m, is an assumption.',
    sources: ['Kobayashi et al. 2012'],
  },
  snailfish: {
    id: 'snailfish', name: 'Hadal snailfish', latin: 'Pseudoliparis swirei', radius: 0.13,
    inhabit: true,
    notes: 'Pale, scaleless and translucent, and the top predator of its trench. Fish are not expected below about 8,200 m.',
    range: '6,198 to 8,076 m', sources: ['Gerringer et al. 2017', 'Yancey et al. 2014'],
  },
};
