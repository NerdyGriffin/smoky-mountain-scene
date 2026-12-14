# smoky-mountain scene

The picture behind [smoky-mountain-backdrop](../../plugins/smoky-mountain-backdrop): a pixel-art Smoky Mountains view whose sky follows the clock, with moon phases, seasons, and small things that move each minute. This folder is its source, kept apart from any one host so that several can show the same scene.

`scene.js` is one file. It imports nothing and needs no web page and no Node, only a JavaScript engine. It returns the picture as an SVG string, 534×150 units (32:9).

## Use it in a host

```js
import { frame } from './scene.js'

const now = Date.now()
const { svg, description, key, nextAt } = frame(now)
// show `svg`; ask again at `nextAt` (the start of the next minute)
```

A host's whole job is:

- Call `frame(Date.now())` once a minute, on the minute, and show the `svg`.
- Scale the picture up without smoothing, centered, cropping the sides to fill. A 16:10 screen shows the middle 240 units; a 32:9 screen shows it all.
- Offer the options below if it wants to.

For a scene with its own settings, make one and use its `frame`:

```js
import { create } from './scene.js'

const mine = create({ hemisphere: 'south', styles: 'inline', seed: 42 })
const { svg } = mine.frame(Date.now())
```

| Option | Values | What it does |
| --- | --- | --- |
| `seed` | a number | Fixes where clouds, stars, fireflies and the like fall. Left out, each `create` draws a new one. |
| `hemisphere` | `'north'` (default), `'south'` | South turns the seasons half a year about and lights the moon from the other side. |
| `stepSeconds` | a number, 60 by default | Seconds between one picture and the next. Under 60, keys carry the seconds too (`HHMMSS-PP-SS`), and `frame().nextAt` and the scene's own `nextAt()` follow the step. |
| `motionSpeed` | a number, 1 by default, or `'step'` | How fast the clouds, mist, snow, leaves and petals go against the clock. 1 is a cloud one unit a minute, moved by fractions of a unit when pictures come more often; `'step'` moves one unit every picture. The sun, moon, stars and colors always follow the clock. |
| `styles` | `'css'` (default), `'inline'` | `'css'` colors shapes through one `<style>` block and class names. `'inline'` writes each color onto its shape, for SVG renderers that read no style sheet. Both draw the same pixels. |

Also exported: `VERSION`, `WIDTH`, `HEIGHT`, `keyAt`, `nextAt`, `draw`, `describe`, `moonPhase`, `seasonAt`, `scene`, `PHASE_STEPS`, `SEASON_STEPS`. [scene.d.ts](scene.d.ts) describes each.

## Animating it

A host that draws many frames a second should not ask for a whole picture each frame. `layers(epochMs)` gives the same picture as a stack of layers, back to front, and `place(layer, epochMs)` says how each is drawn at any moment:

```js
import { create, place } from './scene.js'

const scene = create({ motionSpeed: 30 })
let set = scene.layers(Date.now())          // again at set.nextAt, the next minute
// every frame, for every layer:
const { x, y, opacity } = place(layer, Date.now())
```

- Make an image from each layer's `svg` at its own size, `width` by `height` units, and scale it up like the whole picture with no smoothing. Draw the layers in order.
- Every frame, draw each layer at the `x`, `y` that `place` gives (in units) with that `opacity`, repeated every `width` across where `repeatX` and every `height` down where `repeatY`. Do not move layers yourself.
- Everything that moves or flickers does it in `place`, on one beat (a step of motion, two seconds at `motionSpeed: 30`): clouds and mist slide, snow falls and sways, leaves and petals fall, sets of stars dim, sets of fireflies light, the smoke's four pictures show in turn, the lamp wavers, and now and then a shooting star shows. All of it stays on whole units.
- Ask for the layers again at `nextAt`, the start of each minute, when the light, sun, moon and stars move. An image need only be made again when its layer's `key` has changed. Asking more often is harmless but not needed.
- There can be about sixty layers: a dozen sets of stars, eight of snow, eight of fireflies, and a one-unit layer for each falling leaf or petal. At their own size they are small.
- Put back together with `place`, the layers are the picture `scene()` draws at that moment, but for snowflakes in the bottom few rows, which the whole picture leaves out.

## What the SVG uses

Rectangles and paths, `opacity`, groups, `transform="translate(x)"`, and either one `<style>` block of class rules or, with `styles: 'inline'`, plain `fill` and `opacity` attributes. No filters, masks, gradients, text, images, scripts or animation.

## Keeping hosts in step

Every host carries an unchanged copy of `scene.js`, so a host is up to date when its copy is the current one. `VERSION` says which it has.

- Hosts in this repository are filled by `node scenes/smoky-mountain/sync.mjs`; add `--check` to only report whether they match.
- A host elsewhere copies `scene.js` at a release and may rename it (QML needs `.mjs`), but should not edit it. If a host needs something the scene does not offer, add an option here.
- `node scenes/smoky-mountain/test.mjs` checks the scene on Node: every minute builds, options work, and a set of pictures match the ones recorded in `golden.json`. After a change that is meant to alter the picture, record the new ones with `--update`.

## The README's GIFs

`gif/render.mjs` makes the two GIFs in the mod's README from the scene, with a fixed seed so they only change when the scene does. It needs Node and Chrome or Edge:

```
node scenes/smoky-mountain/gif/render.mjs
```

A workflow, `.github/workflows/render-gifs.yml`, runs it when the scene or the script changes on `main` and commits the GIFs if they differ, so there is no need to run it by hand. The text labels are drawn in the system's own font, so a GIF made on Windows differs a little from the committed ones.

## License

MIT, as the rest of this repository.
