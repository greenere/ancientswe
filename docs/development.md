# Developing the museum

[Project home](../README.md) · [Browser checks](#browser-checks) · [Adding an artifact](#adding-an-artifact) · [Deployment](../DEPLOYMENT.md)

## Local setup

Run `npm run dev` and open the printed URL. The server starts on port 8080 and
tries the next port through 8090 if necessary. Use `PORT=3000 npm run dev` to
request a specific port. `npm start` also works. The browser loads ES modules
over HTTP, so opening `index.html` directly from disk will fail.

Run `npm ci` and `npm test` for the automated checks. The guestbook integration
test needs `MASE_TEST_DATABASE_URL` pointing to a disposable PostgreSQL database.
Use Node 24 or later to include the Fly SQLite persistence and moderation test.
The [deployment guide](../DEPLOYMENT.md) covers the optional API, schema and moderation.
Run `npm run build` to regenerate `dist/` from the public file list. The screenshots
in this documentation stay outside the build.

## Rendering the station

The browser loads Three.js r188 from `vendor/three/` through the import map in
`index.html`. The museum builds the geometry and paints most textures at load time.
It draws marble, wood, punched cards, CRT screens and placards on canvases. The
entrance and guide use [photographs from the same scene](../assets/README.md).

**Typography.** The interface, maps, tickets and station signs share Chakra Petch
for Latin text and numbers. In Chinese, `--museum` adds Glow Sans SC Normal Regular
for body text and `--museum-title` uses Normal Medium for headings. The Chinese fonts
load on demand. Localized canvases repaint when the fonts arrive. Historical
artifacts keep their period lettering and code uses a fixed-width face.

The repository includes both Chinese web fonts. To add characters after editing
the Chinese copy, install `pyftsubset` with `pip install "fonttools[woff]"`.
Extract `GlowSansSC-Normal-Regular.otf` and `GlowSansSC-Normal-Medium.otf` from the
[Normal v0.93 archive](https://github.com/welai/glow-sans/releases/tag/v0.93)
into one folder. From the project root, run
`node scripts/subset-chinese.js /path/to/extracted-fonts`.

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
- **Floor reflections.** On the desktop lower deck, `reflect.js` draws a mirrored view of
  the light strips at half resolution. The building contributes depth to hide
  strips behind walls. The decks sample a soft vertical blur of this image.
  A stationary camera reuses it for up to 100 ms. A change of position,
  orientation, zoom or render size refreshes it immediately.
- **Curator light.** A single spotlight in `curator.js` fades up on the exhibit
  you approach. It refreshes its shadow when it changes targets and less
  often for stationary displays.
- **Proximity glow.** Light pools and plinth rings brighten as you approach.
  Vertex attributes carry the exhibit position through static batching.
- **Camera finish.** Bloom and tone mapping precede FXAA on lower-density
  displays. The final pass adds a colour grade, slight lens fringing, a vignette
  and grain. Motes drift through the gallery.

### Performance and inspection

The renderer merges static meshes into a batch per material per hall, splitting
multi-material meshes first. See `src/world/merge.js`. Hall culling uses the
doorways and the visitor's location. The upper deck sees the opaque roofs
of the ten enclosed halls, so it skips their interior groups. Nearby exhibits
animate within 30 metres. Opening the guide pauses the 3D view.
The north galleries keep their shells in the exterior batch. Their contents
are culled separately. The 2,048 browser windows in N1 share a texture
and a single instanced draw. Their dimming follows the museum motion clock.
When the browser has idle time, the walk preloads canvas textures from
the next one or two rooms and uses parallel compilation when available.
Low quality skips this, and mobile caps the size of each upload.
Dynamic resolution can lower pixel density to 60% in slow frames. Three
consecutive fast intervals allow another step up to the device limit. The reader
and camera use the full display setting. Post-processing uses single-sample targets.

Collision uses round bases and oriented boxes for the station's eleven wall
angles. The reader checks both faces of a subject against neighbouring pieces,
walls and furniture. It then fits the subject into the space beside or above the
notes. Set `detail: [[minX, minY, minZ], [maxX, maxY, maxZ]]` to frame part of
a model or `placard: { left: true }` to move the label to the other side. In VR,
the curator text appears beside the visitor's line of sight.

The inspection camera pivots around the centre of these bounds. The default
arc covers 60° on either side of the initial view. Set `orbit: 'full'` for a
freestanding piece with clearance on every side, `orbit: 'page'` for a shallow
reading angle or `orbit: 'fixed'` for a front-facing display. Signs and wall
pieces already use the fixed view. All modes support zoom and pan. The reader
frames the contents of a `caseOnPlinth` and hides its cover while examining it.
Set `keepCase: true` when the case itself is part of the story.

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
| `?quality=mobile` | Preview the smaller textures and framebuffer budget used on touch devices |
| `?quality=low` | Reduce the budgets further and skip HDR, post-processing and shadows |
| `?bloom=0` | Disable post-processing |
| `?refl=0` | Disable floor reflections |
| `?dyn=0` | Hold full resolution |
| `?env=room` | Use the studio environment map |
| `?at=x,z,yaw&pitch=p` | Start at a chosen position. Add `&deck=upper` for Hall XI |

## Source map

```
index.html            page shell, import map, intro overlay, HUD, curator panel
style.css
server.js             local file server with optional Fly API routes
scripts/site.js       public asset selection and HTML configuration
scripts/build.js      local and Vercel build entry
scripts/deploy.js     publish Pages, optionally with the Fly API
api/guestbook.js      moderated guestbook for local, Fly and Vercel
src/attendance.js     local deduplication, counts and opt-out
api/attendance.js     write-only daily counts for Fly
db/sqlite.js          SQLite guestbook and daily summaries on Fly
scripts/stats.js      private report over Fly SSH or local SQLite
scripts/moderate.js   guestbook review commands over Fly SSH
db/postgres.js        PostgreSQL guestbook adapter
db/guestbook.sql      PostgreSQL schema
src/i18n/             language preference, interface labels, activities and Chinese readings
src/shift.js          night shift stamps and progress
src/ticket.js         printable ticket shared by the display case and the reader
src/exhibits/machine-ages.js   three working models from 2521 to 2816
src/start.js          startup recovery and lighter graphics retry
src/main.js           renderer, scene, game states, main loop, hall culling
src/arrival.js        entrance and pause cameras, cached station and orbit controls
src/photo.js          scenic viewpoints, camera controls and PNG capture
src/world/landmarks.js  Mars Armillary and the Core light sculpture
src/world/ceilings.js lower-deck roofs, lighting and ceiling details
src/world/north.js    upper-deck corridors, rooms and ceiling installations
src/exhibits/north-collection.js   models and placements for the north expansion
src/exhibits/wing-activities.js    interactive reconstructions in the reader
src/i18n/wing.js      paired catalogue records, activity labels and sources
src/world/strips.js   anti-aliased lamps, glowing rings and deck inlays
src/world/hull.js     gallery shells, solar sails and the orbital dial above Hall XI
src/world/decks.js    bridge midpoint, Mars lounge, chapter dates and colours
src/world/lifts.js    through lift, glass shaft and the two landings
src/world/introductions.js  illustrated entrance panels for Halls I–X
src/world/observatory.js  upper gallery, canopy and Glass Walk
src/exhibits/inheritance.js  the ten additions to the original AI collection
src/ui.js             HUD, minimap, curator panel
src/guide.js          searchable directory, travel and viewing positions
src/tours.js          six tours and cross-references for independent visitors
src/exhibits/maintainer.js    contribution calendar and interactive correspondence
src/exhibits/loom.js  animated fibres and interactive reading at the Attention Loom
src/inspection.js     sightline checks, camera orbit, framing and pan limits
src/player/inspection-controls.js  reader gestures, keyboard and viewfinder framing
src/world/galleries.js  room finishes, furnishings and walking loops
src/world/period-rooms.js  terminal lab, standup temple and late office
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

`npm run test:browser` runs the Chrome suite in its own temporary profile.
Use `CHROME_PATH` for a custom executable. It checks both desktop and touch
layouts, including all readers, Chinese title breaks and passport persistence.
CI gives each layout a separate time budget for software rendering. Run
`npm run test:browser -- desktop` or `npm run test:browser -- touch` to reproduce one step.
`npm run test:fonts` reads the shipped WOFF2 coverage with Python and
`fonttools[woff]`. Set `PYTHON` to choose the interpreter.

After moving an exhibit, open the local museum with `npm run dev` and run the following in the browser console to
check roofs from above, hull clearance, walking routes, lift and seat access, tour stops, photo stops, artifact sightlines and camera orbits.

```js
(await import('/tests/gallery-access.js')).checkAccess()
```

To exercise the mobile inspection textures, open a fresh local visit with
`?quality=mobile`, enter the museum and run this check from the gallery floor.
It opens every exhibit, switches languages during the visit and checks WebGL
after each frame. It restores your location and language.

```js
await (await import('/tests/inspection.js')).checkReaders()
```

To check for flicker after changing lamps or bloom, run this browser test. It measures a
moving light in a small offscreen render target without moving the visitor.

```js
(await import('/tests/lighting.js')).checkLighting()
```

The exterior camera uses a stereographic projection for the sky. Check the rendered
limb of Mars at six combinations of zoom, angle and framing offset with the following command.

```js
(await import('/tests/sky.js')).checkMars()
```

At the entrance, check that Mars rotates under a stationary camera and
**Reduce motion** freezes it. Repeat on the pause screen to check that the
planet stays still and the visitor keeps their original position.

```js
await (await import('/tests/sky.js')).checkStationPreview()
```

To test walking, enable touch emulation before loading the museum. Hold
**W** on the pad, swipe with a second finger, then let go of both. Repeat
after rotating the screen and after closing a reader. The graphics setting
alone does not enable touch input.

To check mobile memory, reload with `?quality=mobile`. Open several displays, switch
language, then return to the hall. Only the currently inspected object should have
enlarged maps. Resizing a desktop browser window alone keeps desktop textures.

## Adding an artifact

Keep English and Chinese readings together in `src/i18n/records/<hall>.js`.
The two texts can have different paragraph breaks. Spread `english[id]` from
`src/i18n/collection.js` into the physical exhibit. The first Chinese paragraph
also appears on its label. North wing works use `entry` in `src/i18n/wing.js`.
Use stable message IDs in `src/i18n/words.js` and pass changing values via
`msg` and `present` in `src/i18n/activities.js`.
Use `localizedTexture` for museum signs and `canvasTexture` for period material.
Mark visitor text and program output with `translate="no"` if they appear outside
a code or terminal block. Switch language with the activity running to check that
its contents and progress survive.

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
