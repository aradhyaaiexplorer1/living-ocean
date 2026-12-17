# Test results

Tested 16 December 2026 on the build committed in `play/`.

## The short version

| Target | Result |
|---|---|
| Behaviour: both ways in, every control, all five depths, each featured encounter, tour exit, save recovery | **Verified.** 111 of 111 automated checks pass. |
| Usable first scene within 5 s of local launch | **Met here.** First frame 0.4 s after the page starts, on a machine with no graphics card. |
| 60 fps at 1080p on the reference machine | **Not tested.** No machine with a graphics card was available. See below. |
| Visible input response within 100 ms | **Not tested on real hardware.** Here a key press is drawn in the very next frame; how long that frame takes depends on the graphics card. |
| Fast descent, dense school, repeated anatomy transitions | **Run, in software only.** No errors, no growth in graphics objects. The frame times say nothing about a real GPU. |
| 30-minute session, memory growth | **Run, in software only.** Figures below. |

The honest summary: everything about *what the ocean does* was checked by driving the real page.
Nothing about *how fast it runs on a real computer* could be checked, because the build machine has
no GPU. The speed checks are built into the menu so they can be run where it matters.

## Where this was tested

A cloud container: 4 threads of an Intel Xeon at 2.3 GHz, 15 GB of memory, Linux, **no graphics
card**. Chromium ran headless and drew with SwiftShader, which does on the processor what a graphics
card normally does. That is 10 to 100 times slower than a laptop's GPU, so frame times measured here
describe the container and nothing else.

## The reference machine, and how to measure on it

Named reference: **Apple MacBook Air (M1, 2020, 8 GB), Chrome, 1920×1080 window, quality "Auto".**
Secondary: a laptop with Intel Iris Xe graphics, same settings.

To measure on either:

1. Open the ocean, choose *Explore freely*, press a few movement keys.
2. Press Esc, then **Run the 90-second check**. It flies a fixed route: a still view in the kelp, a
   fast descent, the dense sardine school, and six anatomy round trips.
3. For the long run, **Run the 30-minute check** and leave the tab in front.

Each prints the GPU, the settings, median and 95th-percentile frame times per segment, frames over
50 ms, key-to-frame latency, and memory at the start and end. 60 fps means a median at or under
16.7 ms. The same checks can be run headless with `node tests/bench.mjs standard 1920 1080` and
`node tests/bench.mjs soak 640 360`.

## Behaviour: 111 checks, all passing

`npm test` opens the built page in Chromium at 800×450 and uses it the way a visitor would: real key
presses, mouse moves, clicks and button presses. It reads the page's own state to confirm what
happened.

| Area | Checks | What was confirmed |
|---|---|---|
| First scene | 7 | Opens underwater at 10.5 m looking up, with the sun in frame, live behind two choices. No Resume without a save. |
| Control | 16 | W A S D, Q/E, Shift (2.3 m/s against 8.4), level horizon, eased stops, pause with the camera still usable, slower, faster, real time, hide overlays, key remapping and reset, reduced motion. |
| Five depths | 17 | Seven sites from 11 m to 10,918 m. Daylight falls continuously (0.43, 0.16, 0.0057, then nothing from the midnight zone down). Light shafts only in the sunlit layer. Lamp, depth picker, ruler travel, and a journey that ends on any movement key. |
| Selecting | 7 | Click to stay with an animal. Only relevant actions shown. Every animal in view can be picked a few pixels off target (20 of 20, and 15 of 15 fish). Overlapping targets give a choice. |
| Jellyfish, one shot | 16 | Follow, slip under the bell, slow one pulse with the flow traced, pull back to the same animal. Across 203 frames its position never jumped, its speed never reset, and the camera never cut or faded. Inhabit, pulse, release. |
| Anatomy | 10 | Layer slider, cutaway, isolate and orbit a structure, zoom, names only on request, ocean still drawn around the body. Barreleye eyes turn from straight up to forwards (0 to 1.2 rad) as prey passes. |
| Octopus | 12 | Zoom to 12 mm from the skin, where single pigment sacs open and close. Reach, camouflage, hunt. Choosing a crab, the approach, the pounce. One attempt missed and the crab bolted and stayed wary; one caught. Release carries on from that moment. |
| Deep water | 9 | A 27 m siphonophore, the lamp, a crown jelly's one-shot alarm, the whale fall (18 ribs, 14.6 m, 4,150 m down), bone worms, sea cucumbers, the trench lip dropping 152 m in 30 m, 90 amphipods for scale. |
| Save and resume | 10 | Position restored to 0.00 m, the clock did not advance while closed, settings, lamp, pace, bookmarks and animal positions restored. A damaged save is set aside with a notice. Out-of-range values are corrected. |
| Tour | 5 | Starts, captions, ends on any movement right where the visitor is (camera moved 0.09 m in the handover frame), runs to the end unattended, no end screen. |
| Controls all do something | 1 | Every button in the HUD and the animal panel changes something. No dead controls. |
| Console | 1 | No errors logged by the page during any of the above. |

Screenshots from the run are written to `tests/out/` (not committed).

## Speed and memory, as far as they could be measured here

### 90-second check at 1920×1080, software rendering

```
GPU: SwiftShader (software), no graphics card   CPU threads: 4
Canvas: 1920x1080   Rendered at: 1920x1080   Quality: auto (high), MSAA 4
Start-up: scene built in 130 ms; first frame 594 ms after page start

Segment                                             frames  median   p95    worst  >50 ms
Kelp forest, still                                    101   583.4   616.7    683    101
Fast descent, forest to 10,912 m                      131   383.3   566.6    650    131
Dense school (1,300 sardines), following one fish     121   616.6   666.8    750    121
Anatomy transitions, six round trips                  336   916.7  1016.6   1100    336
(frame times in milliseconds; 16.7 ms is 60 frames a second)
Key press to drawn frame: median 331.7 ms, worst 580.9 ms
JS heap: 33.3 MB to 35.0 MB     Page errors: none
GPU objects: geometries 28 to 55, textures 8 to 9, shader programs 23 to 51
```

How to read this. Every frame is over 50 ms because the processor is drawing two million pixels by
itself; these numbers are not evidence for or against 60 fps on a GPU. What the run does show:

- All four stress cases complete with no errors: the descent through every habitat, the 1,300-fish
  school, and six trips in and out of anatomy.
- Frame time is steady within each segment: the 95th percentile is 6 to 11 percent above the median
  in three of them. The descent varies more (48 percent) because the scene changes as it falls. The
  worst single frame anywhere was 1.1 s against a 0.92 s median, so nothing in the app adds a long
  stall on top of the drawing cost.
- Anatomy is the most expensive view, about 1.6 times the cost of the kelp forest. If anything misses
  60 fps on the reference machine, expect it to be this.
- Geometry and shader counts rise during this run because it visits every habitat for the first time
  and each one is loaded on approach. The 30-minute run below shows whether they keep rising.

### 30-minute session at 640×360, software rendering

A scripted loop of ordinary use, eight laps of all seven sites: travel, linger, select the nearest
animal, inhabit it or open its anatomy, release. 34 simulated minutes, 36.6 minutes of wall time,
41,289 frames.

```
Canvas: 640x360   Quality: auto (high), MSAA 4   GPU: SwiftShader (software)
Segment                    frames  median   p95    worst  >50 ms
30-minute session           41289    49.9  133.3    283   13128
Key press to drawn frame: median 33.1 ms, worst 135 ms
Page errors: none
```

Memory, sampled every 30 seconds:

| Minute | JS heap (MB) | Geometries | Textures | Shader programs |
|---|---|---|---|---|
| 0 | 43.6 | 28 | 8 | 26 |
| 3 | 20.7 | 79 | 9 | 53 |
| 6 | 21.0 | 83 | 9 | 53 |
| 12 | 21.2 | 83 | 9 | 53 |
| 18 | 21.2 | 83 | 9 | 53 |
| 24 | 21.4 | 83 | 9 | 53 |
| 30 | 21.9 | 83 | 9 | 53 |
| 34 | 21.3 | 83 | 9 | 53 |

**No growing memory use.** Everything is loaded by the end of the first lap (about four minutes).
From minute 6 to minute 34 the graphics-object counts do not change at all and the heap stays
between 20.7 and 21.9 MB. The higher figure at minute 0 is start-up allocation that is then released.

At this small size, software rendering is fast enough to say a little about responsiveness: the
median frame took 50 ms and a key press reached the screen in a median of 33 ms. The slowest frame in
41,289 was 283 ms. A third of frames were over 50 ms, which again reflects drawing on the processor.

## Faults the testing found, all fixed

These were real defects in the build, found by the checks above and corrected before delivery:

1. **A journey interrupted by a jump threw an error every frame.** The camera stayed in "journey"
   mode with no journey to follow. Daylight froze and keys toggled repeatedly.
2. **Distant schools drifted kilometres from their habitat.** A shared scratch value was overwritten
   in the far-away update. After a long session the schools are now within 43 m of home.
3. **Bottom-living swarms got invalid positions.** The amphipods at the trench had no depth band.
4. **The depth picker stayed open** over the view after a destination was chosen, swallowing drags.
5. **Animals were drawn further away than they could be clicked.** Crabs were visible at 35 m but
   selectable only to 14 m. Anything drawn at a visible size is now selectable.
6. **A crab out of view could not be chosen as prey** unless the visitor already knew to look round.
   It now gets a dashed ring at the screen edge on its side.
7. **Lanternfish overhead were thinner than a pixel** and vanished against the light. Far fish now
   keep about a pixel and a half of width, and the school hangs closer above the arrival point.
8. **In a small window the animal panel covered the middle of the view,** hiding the animal and
   blocking look-drags and the crab rings. It now sits low, uses the full width, and lets drags
   through.
9. **A save with out-of-range values was accepted as written.** Values are now clamped on load.

## The hosted site

Checked 17 December 2026 at <https://living-ocean.vercel.app>, after the first deployment:

- The page and all six asset files served there are byte-identical to the build in `play/`, the
  one the 111 checks ran against.
- Opened in Chromium (software rendering): the first scene drew, *Explore freely* started a dive,
  every habitat module loaded from the host, and there were no page errors or failed requests.
- Hashed asset files are served with a one-year immutable cache header; the page itself is
  revalidated on every visit, so a new deployment shows up at once.

This confirms the site is up and serves the tested files. It is still not a speed measurement.

## Not tested

- **Frame rate, stalls and input latency on any real GPU.** This is the main gap.
- **Shader compile stalls on real graphics drivers.** Shaders for animals not yet seen are compiled
  one a frame in advance, but whether that prevents hitches on a given driver is unverified.
- **Sound.** The container has no audio output. Levels are ramped rather than switched, by design,
  but nobody has listened to it.
- **Motion quality by eye.** Fine tentacles against bright water, haze, and near-versus-far parallax
  were judged from still frames at about 5 frames a second, not from smooth motion.
- **Firefox and Safari.** Only Chromium was run.
- **Touch screens.** There are no touch controls.

## Known rough edges

- The Stair (70 m) is visually plain compared with the other sites.
- The moon jelly's bell is a little too hemispherical; kelp blades read as leaves up close.
- The barreleye's body is stylised; its head and eyes are the detailed part.
- Octopus: a thin dark seam under the head, web shards between widely spread arms, a held crab can
  poke through the web, arms pass through den rocks, and jetting ignores rocks.
- Marine snow is sparse at 720p.
- Lanternfish overhead are faint specks, true to their size (6 to 11 cm at about 10 m).
