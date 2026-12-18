# smoky-mountain scene

[![Test](https://github.com/NerdyGriffin/smoky-mountain-scene/actions/workflows/test.yml/badge.svg)](https://github.com/NerdyGriffin/smoky-mountain-scene/actions/workflows/test.yml)

A pixel-art Smoky Mountains view whose sky follows the clock, with moon phases, seasons, and small things that move each minute. This repository is its source, kept apart from any one host so that several can show the same scene:

- [smoky-mountain-backdrop](https://github.com/NerdyGriffin/claude-plugins/tree/main/plugins/smoky-mountain-backdrop), a backdrop for the Claude app.
- [smoky-mountain-wallpaper](https://github.com/NerdyGriffin/smoky-mountain-wallpaper), a desktop wallpaper for KDE Plasma 6 and, on Windows, for Lively Wallpaper and Wallpaper Engine.

`scene.mjs` is one file. It imports nothing and needs no web page and no Node, only a JavaScript engine. It returns the picture as an SVG string, 640×180 units (32:9).

![Eight days: each season, and the turn from one to the next, with the sun and moon crossing the sky](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/seasons-cycle.gif)

| Sunrise (6:00) | Noon (12:00) |
| --- | --- |
| ![Sunrise](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/sunrise.png) | ![Noon](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/noon.png) |

| Sunset (17:50) | Midnight (0:00) |
| --- | --- |
| ![Sunset](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/sunset.png) | ![Midnight](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/midnight.png) |

The seasons follow the calendar:

![Spring, summer, autumn and winter](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/seasons.png)

The moon is drawn in its real phase:

![The eight moon phases](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/moon-phases.png)

Each minute's picture differs a little from the last:

![Fifty minutes in each season, one frame a minute](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/minute-by-minute.gif)

The whole scene is 32:9, and narrower screens show its middle:

![The whole scene at 32:9](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/wide.png)

## Use it in a host

```js
import { frame } from './scene.mjs'

const now = Date.now()
const { svg, description, key, nextAt } = frame(now)
// show `svg`; ask again at `nextAt` (the start of the next minute)
```

A host's whole job is:

- Call `frame(Date.now())` once a minute, on the minute, and show the `svg`.
- Scale the picture up without smoothing, centered, cropping the sides to fill. A 16:9 screen shows the middle 320 units, a 16:10 screen the middle 288, and a 32:9 screen all of it. 180 rows go evenly into 720, 1080, 1440 and 2160, so on those screens every unit is a whole number of pixels (4, 6, 8 and 12). On other heights, such as 1200 or 1600, filling the screen needs a fraction, and units differ by a pixel.
- Offer the options below if it wants to.

For a scene with its own settings, make one and use its `frame`:

```js
import { create } from './scene.mjs'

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
import { create, place } from './scene.mjs'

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

## Using it in a host

A host carries this repository as a git submodule and imports `scene.mjs` from it, unchanged. (The file is `.mjs` because QML loads a module only from that name; `scene.d.mts` holds its types.) If a host needs something the scene does not offer, add an option here instead of editing a copy.

```
git submodule add -b main https://github.com/NerdyGriffin/smoky-mountain-scene path/to/scene
```

and, so that updates arrive as pull requests, `.github/dependabot.yml` in the host:

```yaml
version: 2
updates:
  - package-ecosystem: gitsubmodule
    directory: /
    schedule:
      interval: daily
```

Dependabot follows the branch, not version tags: every commit on `main` here is offered to every host. So `main` only receives finished changes, and a change that breaks hosts is dealt with in each host's pull request, which can stay open until that host is ready. `VERSION` and the tags say which scene a host has.

## Checking a change

`node test.mjs` checks the scene on Node: every minute builds, options work, and a set of pictures match the ones recorded in `golden.json`. After a change that is meant to alter the picture, record the new ones with `--update`. A workflow runs it on every push and pull request.

## The pictures

`node tools/render-pictures.mjs` makes every picture above from the scene, into `pictures/`, with a fixed seed so they only change when the scene does. It needs Node and Chrome or Edge. A workflow runs it when the scene changes on `main` and puts the result on the [`pictures`](https://github.com/NerdyGriffin/smoky-mountain-scene/tree/pictures) branch, away from `main`, so that hosts do not download them with the submodule. Any README can show them from there:

```
https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/noon.png
```

## License

MIT.
