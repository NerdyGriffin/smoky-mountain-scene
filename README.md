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

A host that draws many frames a second should not ask for a whole picture each frame. `layers(epochMs)` gives the same picture as a stack of layers, back to front:

```js
const scene = create({ motionSpeed: 30 })
const { layers } = scene.layers(Date.now()) // about once a second
// every frame, for each layer that moves: place(layer, Date.now()) -> { x, y }
// each: { id, key, svg, width, height, x, y, vx, vy, repeatX, repeatY }
```

- Draw each layer's `svg` as an image, scaled like the whole picture (same units, no smoothing), in order.
- A layer with `vx` or `vy` moves. Each frame, ask `place(layer, Date.now())` for its `{ x, y }` and draw it there, repeated every `width` across (`repeatX`) or `height` down (`repeatY`) so it fills the picture. `place` keeps every layer on whole units, as the rest of the picture is, and gives falling snow its step to the side and back; do not slide layers by `vx` and `vy` yourself, or they drift off the pixel grid. These are the two cloud layers, the two mist layers and, in winter, eight of falling snow.
- Ask again about once a second. A layer's image need only be made again when its `key` changes: most change once a minute, and the sky (twinkle), fireflies and falling leaves once per unit of motion.
- Put back together with `place`, the layers are the picture `scene()` draws at that moment, but for snowflakes in the bottom few rows, which the whole picture leaves out.

## What the SVG uses

Rectangles and paths, `opacity`, groups, `transform="translate(x)"`, and either one `<style>` block of class rules or, with `styles: 'inline'`, plain `fill` and `opacity` attributes. No filters, masks, gradients, text, images, scripts or animation.

## Keeping hosts in step

Every host carries an unchanged copy of `scene.js`, so a host is up to date when its copy is the current one. `VERSION` says which it has.

- Hosts in this repository are filled by `node scenes/smoky-mountain/sync.mjs`; add `--check` to only report whether they match.
- A host elsewhere copies `scene.js` at a release and may rename it (QML needs `.mjs`), but should not edit it. If a host needs something the scene does not offer, add an option here.
- `node scenes/smoky-mountain/test.mjs` checks the scene on Node: every minute builds, options work, and a set of pictures match the ones recorded in `golden.json`. After a change that is meant to alter the picture, record the new ones with `--update`.

## License

MIT, as the rest of this repository.
