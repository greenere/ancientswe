# Entrance artwork

`mark.svg` restores the original cyan braces. The museum uses the Latin 400, 500, 600
and 700 weights and 400 italic of Chakra Petch from @fontsource/chakra-petch 6.0.1,
bundled under the [SIL Open Font License](Chakra-Petch-OFL.txt).

The Chinese edition uses [Glow Sans SC v0.93](https://github.com/welai/glow-sans/releases/tag/v0.93)
by Project Welai. The [OFL](glow-sans/LICENSE) covers both WOFF2 subsets in
`glow-sans/`. Normal Regular sets the body text and Normal Medium sets headings
and station signs. See [development](../docs/development.md#rendering-the-station)
to regenerate the subsets after editing the translations.

The entrance and pause screen use `arrival.jpg`, a 2400 × 1800 frame from the museum’s
own exterior camera over Mars. The camera is 103 m from the centre at azimuth 4.16,
elevation 0.37 radians, zoom 0.906 and a vertical framing offset of 4.5%. The HTML overlay supplies the title and controls.

The guide previews in `views/` show the museum’s own 3D scenes. Twelve viewpoints
come from `src/photo.js`. The terminal and commit graph are additional close-ups for
the Tours tab. The Atrium wall display shares the larger orbit preview with the guide.
Photos are rendered live.

## Previous artwork

The retired terminal poster `orbit.jpg` was generated with imagegen using this prompt.

Create an exquisite full bleed cinematic museum exhibition poster artwork, ultra wide 16:9 landscape image. NO title, NO layout elements, no UI. A single authentic 1980s chunky bone-ivory beige CRT computer terminal with matching detached full keyboard and a long curled black chunky cable floating weightlessly above the red planet Mars. Important asymmetric composition: keep the entire LEFT 50 percent almost black negative space, empty deep midnight navy black with sparse tiny delicate stars for typography I will place later. Place the gorgeous large hero CRT in the RIGHT half centered at 73 percent across, 42 percent down, its size about 33% of total frame width. Three-quarter view showing its front facing the viewer and a little towards the left, an exciting slight counterclockwise cant in zero gravity, you see the right side and some top. Obsessively detailed photoreal industrial design with rows of ventilation slits on deep housing, cream plastic bevels, little square power switch, age patina, tiny orange power LED, unbranded. Convex black glass screen with ONLY one small luminous amber monospace line near center reading "> hello, world_" in lowercase with a glowing block cursor. A beautiful separate angled vintage cream mechanical keyboard floats a little below it in perspective facing us, individual keycaps visible, connecting coiled cord swooping to right. Both objects clearly visible fully within frame. A few small 80-column paper punch cards with perforations drift around it at different angles in zero g. Direct sunlight from upper left gives glowing ivory highlights, deep rich soft cool shadows, strong copper rim light from Mars underneath. Deep ink blue black space full of fine pinprick stars with wispy atmospheric dust behind computer. Bottom right a dramatic slanting curved luminous amber horizon and rust-colored textured surface of Mars seen from low orbit, rim rising to the right edge behind the keyboard. Lower left remains very dark. Editorial fine art analog space photography meets realistic immaculate 70mm science fiction film still, subtle film grain, outstanding chiaroscuro, vintage NASA mood. No people, no floor, no extra text, no border, no graphics or watermarks.
