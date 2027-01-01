# Museum of Ancient Software Engineering

**[Enter the museum](https://greenere.github.io/mase/)** · [Visitor guide](docs/visitor-guide.md) · [Run locally](#run-locally) · [Development](docs/development.md)

<p align="center">
  <a href="https://youtu.be/lxqVFzGv5Ag?si=1xosSL0IM8SkGkqG">
    <img src="docs/screenshots/trailer.svg" width="100%" alt="The museum’s two decks and illuminated solar sails in orbit above Mars"><br>
    <em>Watch the official trailer on YouTube</em>
  </a>
</p>

It’s 2847. Somewhere above Mars, a green-screen terminal still works.
Type `cat notes` and you’ll find a task that has survived eight centuries.

```text
TODO: fix later
```

MASE is a walkable 3D museum of how people wrote software and what inherited the
craft. Its **14 halls and 167 artifacts** span Ada Lovelace’s *Note G*, the last
human commit and an imagined future of machine engineering. Visit in a desktop
browser or on a touch screen. WebXR support is experimental.

## A first visit

Open the **Museum guide** and choose **What we kept**. Follow seven objects
from a daily standup to a seat overlooking Mars. Along the way, open three
letters that arrived on an unpaid maintainer’s day off. The story blends
documented engineering practices with an imagined future told from 2847.

**Start in the human galleries.** Follow the coloured floor lights from the Atrium.
In Hall II, pull up a shell on the Video Terminal. In Hall IV, explain a bug to a
rubber duck. It has had a long time to think about your problem.

<p>
  <img src="docs/screenshots/terminal.jpg" width="49%" alt="A green-phosphor terminal, keyboard and UNIX mug in Hall II">
  <img src="docs/screenshots/duck.jpg" width="49%" alt="The yellow rubber duck on its plinth in the debugging gallery">
</p>

**Cross the Glass Bridge.** A single laptop sits beneath a spiral of light in the
Core. Read the last patch a human wrote, then take the lift to Hall XI. Upstairs,
the machines have kept records of their own mistakes.

<p>
  <img src="docs/screenshots/core.jpg" width="49%" alt="Golden particles rising above the last human commit in the Core">
  <img src="docs/screenshots/machine-ages.jpg" width="49%" alt="The compiler orchard and courier sails flanking the Attention Loom on the upper deck">
</p>

**Try the Attention Loom.** A laptop slid off a desk onto a rug. We repaired its
*screen*. Change that last word to *drawer* and watch the brightest thread move.

![The Attention Loom with its three coloured threads and the controls for changing the sentence](docs/screenshots/attention-loom.jpg)

**Take the blue line north to What We Inherited.** In *The Lost Internet*, someone has been waiting
twenty years for a reply. Open **Museum guide**, choose **Upper deck** and take
the five-stop tour **Someone was here** to meet the people behind the software
and see the spacecraft that never made it to Mars orbit. Look for a globe of
browser windows in N1, a shared workbench in N2 and five dates in the floor of N3.
In N2, compare the volunteer maintainer’s spare key with the two XZ release boxes.

<p>
  <img src="docs/screenshots/internet.jpg" width="49%" alt="The darkened web gallery under two thousand glowing browser windows">
  <img src="docs/screenshots/orbiter.jpg" width="49%" alt="The Mars Climate Orbiter model suspended beside the south window">
</p>

For a longer visit, open **Museum guide** and choose **Tours**. The **Night shift, 2847**
tour lets you earn three stamps for a ticket you can download.
For a quieter stop, take a seat in the Mars Observation Lounge.

## Getting around

Choose **中文** or **EN** at the entrance, in the guide or beside an artifact.
The guide accepts searches in either language.

| Action | Desktop | Touch |
| --- | --- | --- |
| Walk and look | WASD and mouse | Hold a letter on the left pad and swipe on the right |
| Run | Hold Shift while moving | Drag farther on the left until a second ring appears |
| Examine an artifact or take a seat | E or click | Tap the prompt |
| Orbit and zoom while examining | Drag and scroll | Drag and pinch |
| Open the guide | M | Tap the map |
| Take a photograph | P, then Space | Camera, then shutter |
| Pause | Esc | Pause button |

The [visitor guide](docs/visitor-guide.md) covers VR controls, reduced motion,
[photo mode](docs/visitor-guide.md#taking-a-photo) and the [full collection](docs/visitor-guide.md#the-collection).
Open **Museum guide · Passport** to find saved objects, gallery stamps, completed
tours and photo stops, or download a souvenir ticket. The entrance offers a return
to your last position. You can clear the passport in the guide. Photos and tickets
are generated in your browser. The passport stores visit dates, your last position and IDs locally,
alongside separate records for the night shift and the line you leave in the Core.

The public museum counts daily visits, browsers, hall entries and artifact opens.
Repeat visits are recognised locally. You can turn off **Include my visit in daily counts**
in **Controls** before entering. [How the counts work](DEPLOYMENT.md#attendance)

## Run locally

With Node.js 20 or newer, run this from the repository root.

```sh
npm run dev
```

Open the URL printed in the terminal, usually [localhost:8080](http://localhost:8080/).
The museum bundles Three.js and its fonts. The walkthrough needs no dependency
installation, database or build step.

| Command | Purpose |
| --- | --- |
| `npm ci` followed by `npm test` | Install the optional server dependencies and run the tests |
| `npm run build` | Generate a static site in `dist/` |
| `npm run deploy` | Deploy and verify the Fly.io guestbook and counters, then publish the same commit to [greenere/mase](https://github.com/greenere/mase) |
| `npm run deploy -- --static` | Publish the museum without the shared guestbook or counters |
| `npm run stats` | Read the last seven days of counts and rankings with Fly SSH access |

See [how the station works](docs/development.md), [add an artifact](docs/development.md#adding-an-artifact)
or read the [deployment guide](DEPLOYMENT.md). On the public site, open **A Ticket for Two**
to leave a message. Only the text you submit goes to the curator for review.
Approved messages appear anonymously.

## Credits

Created by [Greenere](https://github.com/greenere). All screenshots were captured
in the museum. MASE and [Three.js](vendor/three/LICENSE) use the MIT license.
[Chakra Petch](assets/Chakra-Petch-OFL.txt) and [Glow Sans SC](assets/glow-sans/LICENSE)
use the SIL Open Font License.
