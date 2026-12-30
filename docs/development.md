# Developing the museum

[Project home](../README.md) · [Browser checks](#browser-checks) · [Adding an artifact](#adding-an-artifact) · [Deployment](../DEPLOYMENT.md)

## Local setup

Run `npm run dev` and open the printed URL. The server starts on port 8080 and
tries the next port through 8090 if necessary. Use `PORT=3000 npm run dev` to
request a specific port. `npm start` also works. The browser loads ES modules
over HTTP, so opening `index.html` directly from disk will fail.

Run `npm ci` and `npm test` for the automated checks. The guestbook integration
test needs `MASE_TEST_DATABASE_URL` pointing to a disposable PostgreSQL database.
The [deployment guide](../DEPLOYMENT.md) covers the optional API, schema and moderation.
Run `npm run build` to regenerate `dist/` from the public file list. The screenshots
in this documentation stay outside the build.

## Rendering the station

The browser loads Three.js r188 from `vendor/three/` through the import map in
`index.html`. The museum builds the geometry and paints most textures at load time.
It draws marble, wood, punched cards, CRT screens and placards on canvases. The
entrance and guide use [photographs from the same scene](../assets/README.md).

**Typography.** The interface, maps, tickets and station signs share the locally
bundled Chakra Petch family through `--museum`. The renderer waits for four font
weights before painting the canvases. Historical artifacts keep their period
lettering and code uses a fixed-width face.

**Space.** The GPU paints Mars once on an equirectangular texture, including
craters, ice caps, a canyon and settlement lights. The sky follows the camera
with Mars, Phobos, Deimos, a nebula and stars.

### Lighting

Thin lamps and floor inlays in `strips.js` cover fractions of a pixel so they stay
visible between steps. On flat screens the bloom pass in `finish.js` extracts
highlights before downsampling to keep halos stable as a lamp crosses pixel boundaries.

- **Environment.** The reflection environment in `environment.js` surrounds polished
  metals with strip lights and the glow of Mars.
- **Light bake.** At load time, `bake.js` draws the station plan with soft occlusion
  at the bases of walls and plinths, strip lighting on the floor and cove lighting
  on the ceilings. Floors and ceilings read this through a second set of UVs
  in world x/z. Walls darken toward the deck and pick up nearby strips. This adds
  no draw calls and works in VR.
- **Floor reflections.** On flat screens, `reflect.js` draws a mirrored view of
  the light strips at half resolution. The building contributes depth to hide
  strips behind walls. The decks sample a soft vertical blur of this image.
- **Curator light.** A single spotlight in `curator.js` fades up on the exhibit
  you approach and casts its shadow.
- **Proximity glow.** Light pools and plinth rings brighten as you approach.
  Vertex attributes carry the exhibit position through static batching.
- **Camera finish.** Bloom and tone mapping precede FXAA on lower-density
  displays. The final pass adds a colour grade, slight lens fringing, a vignette
  and grain. Motes drift through the gallery.

### Performance and inspection

The renderer merges static meshes into a batch per material per hall, splitting
multi-material meshes first. See `src/world/merge.js`. Hall culling uses the
doorways and the visitor's location. Nearby exhibits animate within 30 metres.
Dynamic resolution can lower pixel density to 60% in slow frames. The reader
and camera use the full display setting. Post-processing uses single-sample targets.

Collision uses round bases and oriented boxes for the station's eleven wall
angles. The reader checks both faces of a subject against neighbouring pieces,
walls and furniture. It then fits the subject into the space beside or above the
notes. Set `detail: [[minX, minY, minZ], [maxX, maxY, maxZ]]` to frame part of
a model or `placard: { left: true }` to move the label to the other side. In VR,
the curator text appears beside the visitor's line of sight.

### Sound

`src/music.js` synthesises a score for each space with Web Audio. Scores crossfade
as you walk and step aside when an artifact plays a sound. Your browser remembers the
master mute and music settings. Each score draws on its gallery.

- a clockwork music box for the card age
- phosphor arpeggios with trailing echoes for the terminals
- two voices trading a phrase for the languages
- a heartbeat and sonar pings for debugging
- a canon on Pachelbel's ground that branches into thirds and merges back, for version control
- a metronome and a rising line of passing tests for testing
- marimba on the Fibonacci steps of each bar for estimation
- a humming choir for the books
- server hum and blinking LEDs for operations
- lo-fi electric piano for the office
- bells repeating with a changing last note for the AI hall
- slow strings for the Core

### Useful URL parameters

| Parameter | Effect |
| --- | --- |
| `?bloom=0` | Disable post-processing |
| `?refl=0` | Disable floor reflections |
| `?dyn=0` | Hold full resolution |
| `?env=room` | Use the studio environment map |
| `?at=x,z,yaw&pitch=p` | Start at a chosen position. Add `&deck=upper` for Hall XI |

## Source map

```
index.html            page shell, import map, intro overlay, HUD, curator panel
style.css
server.js             local file server with an optional guestbook route
scripts/site.js       public asset selection and HTML configuration
scripts/build.js      local and Vercel build entry
scripts/deploy.js     publish Pages, optionally with the Fly API
api/guestbook.js      moderated guestbook for local, Fly and Vercel
db/guestbook.sql      PostgreSQL schema
src/shift.js          night shift stamps and progress
src/ticket.js         printable ticket shared by the display case and the reader
src/exhibits/machine-ages.js   three working models from 2521 to 2816
src/main.js           renderer, scene, game states, main loop, hall culling
src/photo.js          scenic viewpoints, camera controls and PNG capture
src/world/landmarks.js  Mars Armillary and the Core light sculpture
src/world/ceilings.js lower-deck roofs, lighting and ceiling details
src/world/strips.js   anti-aliased lamps, glowing rings and deck inlays
src/world/hull.js     gallery shells, solar sails and the orbital dial above Hall XI
src/world/decks.js    bridge midpoint, Mars lounge, chapter dates and colours
src/world/lifts.js    through lift, glass shaft and the two landings
src/world/introductions.js  illustrated entrance panels for Halls I–X
src/world/observatory.js  upper gallery, canopy and Glass Walk
src/exhibits/inheritance.js  the ten additions to the original AI collection
src/ui.js             HUD, minimap, curator panel
src/guide.js          searchable directory, travel and viewing positions
src/tours.js          five curated routes through the collection
src/exhibits/loom.js  animated fibres and interactive reading at the Attention Loom
src/inspection.js     sightline checks, framing and pan limits
src/world/galleries.js  room finishes, furnishings and walking loops
src/audio.js          synthesised sound effects, room tone, mute and music switches
src/music.js          the generative score for each space
src/player/           first-person rig, keyboard/mouse/touch input, WebXR controllers
src/world/            station plan and architecture (museum.js), plan geometry and oriented boxes
                      (geom.js), Mars and the sky (space.js), materials, procedural textures,
                      prop helpers, static batching, reflection environment, station
                      bake, floor reflections, curator light, camera finish and dust
src/exhibits/         one module per hall, ring.js (the Long Handover), and index.js with the hall
                      list and curator intros
vendor/three/         three.js and the addons used (VR button, room environment, rounded boxes,
                      geometry utilities, bloom, FXAA and shader passes)
```

## Browser checks

After moving an exhibit, open the local museum with `npm run dev` and run the following in the browser console to
check roofs from above, hull clearance, walking routes, lift and seat access, tour stops, photo stops and artifact sightlines.

```js
(await import('/tests/gallery-access.js')).checkAccess()
```

To check for flicker after changing lamps or bloom, run this browser test. It measures a
moving light in a small offscreen render target without moving the visitor.

```js
(await import('/tests/lighting.js')).checkLighting()
```

## Adding an artifact

Each hall module receives a `hall` and calls `hall.add()` with a three.js object and its curator
text. In Halls I–X, local `x` runs from −8 to 8 and `z` from −9 (the back wall) to +4 (the doorway).
Wall pieces hang at `x = ±7.84` or `z = −8.84`. Place floor pieces inside the loop or in the bays
along its outer edges, facing the aisle. Each introductory sign mounts at eye level halfway along
the left wall of the passage. Hall XI, the Ring, Atrium and Core have their own floor plans.

A typical exhibit definition looks like this.

```js
hall.add({
  id: 'my-artifact',
  object: group,                 // any THREE.Object3D, modelled around the origin
  pos: [x, z], rot: 0,           // placement in the hall
  title: 'The Thing', date: 'c. 1999 CE', provenance: 'Where it was found',
  short: 'One-line placard text.',
  long: ['Paragraphs for the curator panel…'],
  // optional: wall: true, placard: {...}, collide: [w, d] | { radius } | false, sound: 'click', accent: '#hex',
  //           beam: true, field: false, update(t, dt) {...}, widget(el, ctx, ex) {...},
  //           merge: true, keep: [mesh]
});
```

Adding a `widget` reveals an activity inside the reader. Set `action` to a short prompt such
as “Write a byte”. The widget can return a function to clean up when the visitor leaves the
artifact. Switching to the notes keeps the activity mounted. See `src/exhibits/activities.js`.

The holographic placard, light field, contact shadow, catalogue number, collider and inspection
target are added automatically. A glow material inside the model can join the proximity lighting by
setting `material.userData.aura` to its idle brightness. See `proximityGlow()` in `props.js`.
Exhibits with `update` or `widget` are left out of static batching because they may
move or hide their meshes. If an exhibit animates only instanced meshes or textures, set
`merge: true` to batch it anyway.
