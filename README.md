# MASE: Museum of Ancient Software Engineering

It is the year 2847. Nobody writes code by hand any more, and nobody has for eight centuries.
You put on a headset and step aboard an archive station in orbit around Mars, built to explain how
people used to do it: the punched
cards, the green-glowing terminals, the merge conflicts, the stand-up meetings, the pager going off
at 3 a.m. Every object is an artifact. Every placard is written by a curator who finds all of it a
little strange and quite moving.

The museum is a 3D first-person walkthrough that runs in the browser, on desktop, touch devices and
WebXR headsets. There is no build step and nothing to download. All geometry and textures are made
in code when the page loads.

## Run it

```sh
npm start            # zero-dependency static server on http://localhost:8080
# or
python3 -m http.server 8080
```

Open http://localhost:8080 and press **Enter the Archive**. The page needs a web server because it
uses ES modules; it will not work from `file://`. To use a different port, set `PORT=3000 npm start`.

For VR, open the page in a WebXR browser (Meta Quest Browser, or desktop Chrome with a PC headset)
and press **Enter VR**. The button appears only if the device supports immersive VR. On a phone or
tablet, the page switches to touch controls.

## Controls

| | Desktop | Touch | VR |
|---|---|---|---|
| Move | WASD or ↑ ↓ | left joystick | left thumbstick (in the direction you look) |
| Look | mouse (click to capture) · ← → | drag on the right side of the screen | turn your head · right stick snap-turns 30° |
| Run | Shift | | |
| Inspect an artifact or placard | E, Enter or click | tap **Examine** | point and pull the trigger |
| Close the curator panel | E or Esc | × | pull the trigger at empty space or walk away |
| Minimap: large → off → small | M | | |
| Mute / unmute everything | N or the speaker button | speaker button (top left) | |
| Music on / off | B or the note button | note button (top left) | |

## The station

The archive is laid out like a processor. **The Ring** is an eleven-sided corridor, and ten halls
plug into its outer facets like cores, numbered I to X clockwise. Every join in the station is a
docking passage with the same octagonal profile and a heavy collar where it meets each wall. Each
hall docks to the Ring through a short tunnel with windows onto space. A trace of light in the
hall's colour branches off the Ring's light track and runs through the tunnel into the hall. You
arrive in **the Atrium**, through a wide docking gate on the south facet; its windows look down on
Mars and across at Phobos. The Ring's floor carries twenty dated timeline plates and a line of
travelling light. From the inner facet beside Hall X, a glass docking tube crosses the void to
**the Core**, a glass module floating at the centre of the ring, with a gold trace leading in.

Along the Ring's inner glass stands **the Long Handover**: ten artifacts from 1952 to c. 2031, one
opposite each hall and dated to its era. Together they trace how the work passed from engineers to
machines, from the first compiler to the plain-language "intent" that people still write in 2847.

## The collection

115 artifacts in thirteen spaces. Each hall is arranged around a centre piece, with a line from its era lit high on the right-hand wall.

| Hall | Title | Covers |
|---|---|---|
| — | The Atrium of Origins | *Homo Programmans* statue, Ada Lovelace's Note G, a Difference Engine fragment, the Rosetta Stone of Hello World |
| — | The Ring: the Long Handover | the A-0 compiler tape, an ELIZA-style transcript, *The Last One*, code completion, the Arctic vault reel, ghost text, the chat window, the benchmark exam, an agent's night-shift log, the Intent |
| I | The Age of Cards & Iron | the mainframe console, Hollerith's 1890 census tabulator, punched cards, keypunch, core memory, patch panels, tape drives |
| II | The Glowing Glass | teletype, a video terminal with a working shell, vi and Emacs, the Unix pipeline, floppies, man pages |
| III | The Tongues | a turning family tree of 28 languages, a wall of fifteen, the semicolon, tabs versus spaces, null, regular expressions, GOTO considered harmful, `hello, world` |
| IV | The Hunt | the first logged bug, the rubber duck (you can explain your bug to it), stack traces, Y2K, the Heisenbug, the off-by-one fence, a core dump |
| V | The Branching Ages | commit graphs, merge conflicts, `report_FINAL_v2`, `git push --force`, `git blame`, a detached HEAD, the stash |
| VI | The Trials | the Suite (one light per test, one red), code review and LGTM, the test pyramid, flaky tests, the build-status lava lamps, coverage gauges, red-green-refactor, the long build |
| VII | Ceremonies of the Sprint | kanban, the stand-up circle, waterfall, the Agile Manifesto, planning poker, Gantt and burndown charts, the backlog, the conference call |
| VIII | The Oracles | the bookshelf, the question-and-answer oracle, Ctrl+C / Ctrl+V, the unread manual, dial-up, the search box, the bus factor, conference lanyards |
| IX | The Machine Halls | server racks, the pager, DNS, "no deploys on Friday", YAML, containers, dashboards, the nines, a patch panel of spaghetti |
| X | Habitat of the Engineer | the cubicle, the whiteboard interview (try FizzBuzz), coffee, the hoodie, the sticker laptop, job titles, the ping-pong table, hackathon remains, the grid of faces |
| — | The Last Line | the last hand-written commit, a dedication, and a laptop where you can leave a line of your own |

Interactive pieces include the punched-card puncher (Hall I), the terminal and the "how do I exit
vi" pedestal (II), the rubber duck (IV), the FizzBuzz whiteboard (X) and the Last Line laptop. Lines
you leave are kept in your browser's `localStorage` and nowhere else.

## How it is built

- **three.js r188**, vendored in `vendor/three/` and loaded through an import map. No bundler and no
  npm dependencies.
- **Procedural art.** Every texture, from marble and wood to punched cards, CRT screens and placards,
  is drawn on a `<canvas>` at load time. Sounds are synthesised with WebAudio. The repository
  contains no image or audio files.
- **Music** (`music.js`). Every space has a quiet generative score, synthesised live and
  crossfaded as you walk between spaces. Each one follows what its hall shows:
  - a clockwork music box for the card age;
  - phosphor arpeggios with trailing echoes for the terminals;
  - two voices trading a phrase for the languages;
  - a heartbeat and sonar pings for debugging;
  - a canon on Pachelbel's ground that branches into thirds and merges back, for version control;
  - a metronome and a rising line of passing tests for testing;
  - marimba on the Fibonacci steps of each bar for estimation;
  - a humming choir for the books;
  - server hum and blinking LEDs for operations;
  - lo-fi electric piano for the office;
  - slow strings for the Core.

  Levels are evened out to about -30 LUFS, and the music steps aside when an exhibit plays its own
  sound. Muting suspends the audio engine entirely, and both settings are remembered.
- **Lighting.** Light strips are self-lit materials pushed past 1.0, which a bloom pass picks up on
  flat screens. Everything else is lit by a few cheap sources:
  - **The station's own reflection environment** (`environment.js`): a dark interior lined with
    strip lights and the glow of Mars, so metal and polished decks reflect light like the station's,
    not a photo studio.
  - **A station bake** (`bake.js`), drawn once at load from the floor plan. It holds soft occlusion
    where the deck meets walls and plinths, the spill of every strip across the floor, and the cove
    light washed over the ceilings. Floors and ceilings read it through a second UV set in world x/z.
    Walls darken toward the deck and take their own strips' light by height. It costs no draw calls
    and also works in VR.
  - **Floor reflections** (`reflect.js`): a mirrored render of just the light strips, with the
    building as depth-only so walls still hide what they should. It runs at half resolution, and
    the satin decks sample it with a soft, vertically stretched blur, so strips show as a sheen
    rather than a mirror image. It is used on flat screens only.
  - **The curator's light** (`curator.js`): one soft spotlight with a real shadow, which fades up
    on the exhibit you approach and moves on when you do.
  - **Proximity glow.** The light pools, outlines and lit rings around each exhibit stay dim until
    you approach. Each glow mesh carries its exhibit's position as a vertex attribute, and the shader
    fades it by distance to your eye, so the effect survives static batching.
- **Camera finish** (`finish.js`): after bloom and tone mapping come FXAA (below Retina density), a
  colour grade, slight lens fringing, a vignette and film grain. Dust drifts in the air around you.
- **Space.** Mars is baked once on the GPU into an equirectangular texture: plains, dark provinces,
  craters, a canyon, ice caps and the lights of the settlements. It is drawn with Phobos, Deimos, a
  nebula and stars on a sky that follows the camera.
- **Performance.** Static meshes are merged into one batch per material per hall when the museum
  is built (`src/world/merge.js`). Multi-material meshes are split first, so the whole building draws
  in a few dozen batches. A hall is drawn only while its doorway is near and on screen, and exhibits
  animate only when you are within 30 m. A hall costs about 120 draw calls; the busiest view, the
  Atrium looking into the Ring, about 700 including the reflection pass. The post-processing targets
  are not multisampled, because resolving one for every pass cost more than the whole scene.
  **Dynamic resolution** lowers the pixel density when frames run slow, down to 60% at most, and
  never climbs back to a level that has already proved too slow.
- **Collision and inspection** use oriented boxes, because the station's walls run at eleven angles
  (`src/world/geom.js`). Inspection casts a ray against each exhibit's box, and walls block it. In VR,
  the curator text appears on a panel in the world.
- **URL parameters** for testing:
  - `?bloom=0` turns all post-processing off.
  - `?refl=0` turns floor reflections off.
  - `?dyn=0` holds the full resolution.
  - `?env=room` brings back the old studio environment map.
  - `?at=x,z,yaw&pitch=p` starts you at a given spot.

```
index.html            page shell, import map, intro overlay, HUD, curator panel
style.css
server.js             static file server (no dependencies)
src/main.js           renderer, scene, game states, main loop, hall culling
src/ui.js             HUD, minimap, curator panel
src/audio.js          synthesised sound effects, room tone, mute and music switches
src/music.js          the generative score for each space
src/player/           first-person rig, keyboard/mouse/touch input, WebXR controllers
src/world/            station plan and architecture (museum.js), plan geometry and oriented boxes
                      (geom.js), Mars and the sky (space.js), materials, procedural textures,
                      prop helpers, static batching; the look: reflection environment, station
                      bake, floor reflections, curator light, camera finish and dust
src/exhibits/         one module per hall, ring.js (the Long Handover), and index.js with the hall
                      list and curator intros
vendor/three/         three.js and the addons used (VR button, room environment, rounded boxes,
                      geometry utilities, bloom, FXAA and shader passes)
```

### Adding an artifact

Each hall module receives a `hall` and calls `hall.add()` with a three.js object and its curator
text. In the ten halls, local `x` runs from −8 to 8 and `z` from −9 (the back wall, under the hall's
title) to +4 (the front wall, where the tunnel to the Ring arrives). Wall pieces hang at `x = ±7.84` or `z = −8.84`; keep floor
pieces clear of the doorway and of the hall's intro totem, which stands just inside it at (−2.5, 2.0).
The usual plan: a centre piece at (0, −3.2), pairs at (±4.6, −4.6) and (±4.4, 0.4), corner pieces at
(±6.2, −7.2) turned ±0.95 toward the middle, and one at about (5.9, 2.4) turned −2.35 to face the room. The Ring, Atrium and Core
are custom halls with their own frames.

```js
hall.add({
  id: 'my-artifact',
  object: group,                 // any THREE.Object3D, modelled around the origin
  pos: [x, z], rot: 0,           // placement in the hall
  title: 'The Thing', date: 'c. 1999 CE', provenance: 'Where it was found',
  short: 'One-line placard text.',
  long: ['Paragraphs for the curator panel…'],
  // optional: wall: true, placard: {...}, collide: [w, d] | false, sound: 'click', accent: '#hex',
  //           beam: true, field: false, update(t, dt) {...}, widget(el, ctx) {...},
  //           merge: true, keep: [mesh]
});
```

The holographic placard, light field, contact shadow, catalogue number, collider and inspection
target are added automatically. A glow material inside the model can join the proximity lighting by
setting `material.userData.aura` to its idle brightness; `proximityGlow()` in `props.js` does this. Exhibits with `update` or `widget` are left out of static batching, because they may
move or hide their meshes. If an exhibit animates only instanced meshes or textures, set
`merge: true` to batch it anyway.

## Licence

MIT. three.js is © its authors under the MIT licence (`vendor/three/LICENSE`).
