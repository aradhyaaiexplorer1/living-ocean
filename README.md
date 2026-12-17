# A living ocean, on your own time

**Live: <https://living-ocean.vercel.app>**

A real-time 3D ocean to explore at your own pace, from a kelp forest at the surface to a trench floor
about 11,000 m down. There is no score, no timer and nothing you have to do. Animals feed, rest and
react to you whether or not you are watching, and you can follow any of them, take control of some,
and look inside three.

Everything is generated in code. There are no downloaded models, textures or sounds.

## Run it

The built experience is in [`play/`](play/). It is a static site: any web server can serve it, and it
needs no build step and no network once loaded.

```bash
npx serve play
```

Then open the address it prints. With Python instead of Node, and nothing to install:

```bash
python3 -m http.server --directory play 4173
```

and open `http://localhost:4173`. (Opening `play/index.html` straight from the file system will not
work: browsers block module scripts on `file://` pages.)

Nothing has to be stored on your own computer to try it: it is hosted at
<https://living-ocean.vercel.app>, published from this repository on every push (below).

To work on the source:

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`npm run build` rewrites `play/`. Node 20 or later.

It needs a browser with WebGL 2: current Chrome, Edge, Firefox or Safari on a computer with working
graphics drivers. It was designed for a keyboard and a mouse or trackpad; there are no touch controls.

### Hosting it from GitHub

**Vercel.** [`vercel.json`](vercel.json) holds the settings: on every push Vercel installs the
dependencies, runs `npm run build` and serves the `play/` folder at the root of the site. Import the
repository at vercel.com and accept the defaults; there is nothing else to configure.

**GitHub Pages.** `play/` is also committed, so Pages can serve it with no build:
repository **Settings → Pages → Build and deployment → Deploy from a branch**, choose the branch and
the `/ (root)` folder, save. The ocean is then at `https://<user>.github.io/<repository>/play/`.

## Controls

Every key can be changed in the menu (Esc).

| | |
|---|---|
| W A S D | swim |
| drag with the mouse or trackpad | look around |
| Q / E | descend / rise |
| Shift | travel faster |
| F | lamp (narrow; it reaches about 20 m) |
| G | depth picker: seven places, any depth on the ruler, your bookmarked animals |
| H | hide every overlay |
| P | pause the ocean (you can still move and look) |
| [ and ] | slow time down / speed it up (0.1× to 16×) |
| \ | return to real time |
| click an animal | stay with it |
| X | release the animal |
| Space, C, V, B | the actions of an animal you are inhabiting (they are listed on screen) |
| scroll or pinch | zoom while staying with an animal |
| Esc | menu: comfort, sound, quality, keys, the tour, the performance checks |

Any movement key ends a journey, the tour or a stay with an animal at once, where you are.
*Reduced motion* in the menu replaces long flights with a fade. It follows your system setting by default.

## What is in it

**Seven places, one connected seabed.** You can swim between all of them; the depth picker is only a
faster way.

| Place | Depth | What to look for |
|---|---|---|
| Tidewrack Forest | 11 m | kelp, moon jellies, blacksmith, garibaldi, a sardine school, two octopuses and their crabs |
| The Stair | 70 m | the reef slope falling away as the light goes blue |
| Lantern Reach | 655 m | lanternfish as silhouettes overhead, barreleyes, copepods |
| The Quiet | 1,262 m | darkness, a 28 m siphonophore to follow with the lamp, crown jellies |
| Ossuary Plain | 4,148 m | rippled sediment, a whale skeleton, bone-eating worms, sea cucumbers, grenadiers |
| Hollow Lip | 5,989 m | the rim of the trench, amphipods, the floor falling away |
| Sounding's End | 10,918 m | the trench floor |

**With any animal:** Observe, Follow, Inhabit (where the animal can be steered), Explore anatomy
(moon jelly, barreleye, octopus) and Release. Only the ones that apply are shown.

**Three animals to look inside:**

- **Moon jelly.** Slide through the layers, open a cutaway, isolate any of eight structures, slow one
  pulse and trace the water it moves. Swing underneath the bell and pull back out without the shot
  ever cutting.
- **Barreleye.** A clear shield over tubular eyes that turn from straight up to straight ahead as prey
  passes over. "Send prey overhead" shows it; inhabiting one lets you do it.
- **Two-spot octopus.** Zoom from the whole animal to single pigment sacs opening and closing. Inhabit
  it to reach, camouflage and hunt: choose a crab, creep up, pounce. The crab can get away.

**Time and saving.** The dive is saved in this browser every few seconds and when you leave: the clock,
where you are, your settings, the lamp, your bookmarks and where the animals were. Nothing advances
while the page is closed. "Clear the saved dive" in the menu removes it. A save that cannot be read is
set aside and a fresh dive starts.

## Checking that it works

```bash
npm run build
```

```bash
npm test
```

`npm test` drives the built page in headless Chromium through the real keys, mouse and buttons and
checks 111 behaviours: both ways in from the first frame, every control, all five depths, each
featured encounter, the tour and its exit, saving and recovering. It needs Playwright
(`npm i -D playwright && npx playwright install chromium`).

Speed has to be measured on a real machine. The menu has a 90-second check and a 30-minute check
that report the GPU, the settings, median and 95th-percentile frame times, frames over 50 ms,
key-to-frame latency and memory. See [TEST_RESULTS.md](TEST_RESULTS.md) for what was and was not
measured before delivery.

## How it is built

- **Engine:** [three.js](https://threejs.org) r187 on WebGL 2, bundled with Vite. It was chosen because
  it runs on integrated laptop graphics in every current browser with nothing to install, and its
  whole runtime is one 200 kB (gzipped) file.
- **Water:** one lighting model for everything, computed relative to the camera: light that falls off
  per colour with depth, haze that depends on which way you look, sun shafts only in the sunlit layer,
  and exposure that adapts like an eye. Kelp, particles, light ripples and animals near the surface
  move on the same swell.
- **One clock** drives every animal, inside and out, so slow motion slows a jelly's muscle and the
  water it pushes together. The camera runs on real time, so it stays usable while the ocean is paused.
- **Streaming:** the seabed is built in tiles around you (and around a journey's destination before
  you arrive); the deep habitats load after the first frame; shaders for animals you have not met are
  compiled one a frame in the background. Distant schools are drawn in one batch and simulated on a
  slow tick. Quality steps down by itself (resolution first, then distant effects) before input does.
- **Source layout:** `src/core` (renderer, shading, clock, input, saving), `src/world` (geography,
  terrain, water surface, kelp, particles, population, whale fall), `src/animals` (one file per kind,
  plus `anatomy.js` for the layer, cutaway and isolate machinery), `src/camera`, `src/ui`, `src/audio`,
  `src/tour.js`, `src/bench.js`. `dev/` has a stage page for each animal on its own.

## Credits and sources

See [CREDITS.md](CREDITS.md): the research each animal and habitat was checked against, what is an
illustrative reconstruction, and the software used. The full fact-check, claim by claim, is in
[docs/science-facts.md](docs/science-facts.md).
