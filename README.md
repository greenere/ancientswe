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
| Sound on / off | N | | |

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

95 artifacts in thirteen spaces.

| Hall | Title | Covers |
|---|---|---|
| — | The Atrium of Origins | *Homo Programmans* statue, Ada Lovelace's Note G, a Difference Engine fragment, the Rosetta Stone of Hello World |
| — | The Ring: the Long Handover | the A-0 compiler tape, an ELIZA-style transcript, *The Last One*, code completion, the Arctic vault reel, ghost text, the chat window, the benchmark exam, an agent's night-shift log, the Intent |
| I | The Age of Cards & Iron | punched cards, keypunch, core memory, patch panels, tape drives, the mainframe console |
| II | The Glowing Glass | teletype, a video terminal with a working shell, vi and Emacs, the Unix pipeline, floppies, man pages |
| III | The Tongues | a wall of fifteen languages, the semicolon, tabs versus spaces, null, regular expressions |
| IV | The Hunt | the first logged bug, the rubber duck (you can explain your bug to it), stack traces, Y2K, the Heisenbug |
| V | The Branching Ages | commit graphs, merge conflicts, `report_FINAL_v2`, `git push --force`, `git blame` |
| VI | The Trials | code review and LGTM, the test pyramid, flaky tests, the build-status lava lamps, coverage gauges |
| VII | Ceremonies of the Sprint | kanban, the stand-up circle, waterfall, the Agile Manifesto, planning poker, Gantt and burndown charts |
| VIII | The Oracles | the bookshelf, the question-and-answer oracle, Ctrl+C / Ctrl+V, the unread manual, dial-up, the search box |
| IX | The Machine Halls | server racks, the pager, DNS, "no deploys on Friday", YAML, containers, dashboards |
| X | Habitat of the Engineer | the cubicle, the whiteboard interview (try FizzBuzz), coffee, the hoodie, the sticker laptop, job titles |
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
- **Lighting** is cheap enough for standalone headsets: an environment map, a hemisphere light and
  one directional light. Light strips are self-lit materials pushed past 1.0, which a bloom pass picks
  up on flat screens. The light pools, outlines and lit rings around each exhibit stay dim until you
  approach: each glow mesh carries its exhibit's position as a vertex attribute, and the shader fades
  it by distance to your eye. Because of that, the effect survives static batching.
- **Space.** Mars is baked once on the GPU into an equirectangular texture: plains, dark provinces,
  craters, a canyon, ice caps and the lights of the settlements. It is drawn with Phobos, Deimos, a
  nebula and stars on a sky that follows the camera.
- **Performance.** Static meshes are merged into one batch per material per hall when the museum
  is built (`src/world/merge.js`). Multi-material meshes are split first, so the whole building draws
  in a few dozen batches. A hall is drawn only while its doorway is near and on screen, and exhibits
  animate only when you are within 30 m. A hall costs about 120 draw calls; the busiest view, the
  Atrium looking into the Ring, about 600.
- **Collision and inspection** use oriented boxes, because the station's walls run at eleven angles
  (`src/world/geom.js`). Inspection casts a ray against each exhibit's box, and walls block it. In VR,
  the curator text appears on a panel in the world.
- **URL parameters** for testing: `?bloom=0` turns the bloom pass off, and `?at=x,z,yaw&pitch=p`
  starts you at a given spot.

```
index.html            page shell, import map, intro overlay, HUD, curator panel
style.css
server.js             static file server (no dependencies)
src/main.js           renderer, scene, game states, main loop, hall culling
src/ui.js             HUD, minimap, curator panel
src/audio.js          synthesised sound effects and room tone
src/player/           first-person rig, keyboard/mouse/touch input, WebXR controllers
src/world/            station plan and architecture (museum.js), plan geometry and oriented boxes
                      (geom.js), Mars and the sky (space.js), materials, procedural textures,
                      prop helpers, static batching
src/exhibits/         one module per hall, ring.js (the Long Handover), and index.js with the hall
                      list and curator intros
vendor/three/         three.js and the addons used (VR button, room environment, rounded boxes,
                      geometry utilities, bloom post-processing)
```

### Adding an artifact

Each hall module receives a `hall` and calls `hall.add()` with a three.js object and its curator
text. In the ten halls, local `x` runs from −8 to 8 and `z` from −9 (the back wall, under the hall's
title) to +4 (the front wall, where the tunnel to the Ring arrives). Wall pieces hang at `x = ±7.84` or `z = −8.84`; keep floor
pieces clear of the doorway and of the hall's intro totem at (−5.7, 2.3). The Ring, Atrium and Core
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
