// Renders the README's pictures from the scene, the two GIFs and the stills:
//
//   node scenes/smoky-mountain/gif/render.mjs [folder to write them to]
//
// It lays scenes out on a page as SVG, has a headless Chrome or Edge take a picture of
// the page, and writes that out as a PNG, or cuts it into frames and writes a GIF. It needs Node
// and one of those browsers and nothing else; set BROWSER to the browser's path if it
// is not found.

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import zlib from 'node:zlib'

import { create, WIDTH, HEIGHT } from '../scene.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(process.argv[2] || path.join(here, '../../../plugins/smoky-mountain-backdrop/docs'))

// One seed, so the clouds and stars are where they were the last time and a GIF only
// changes when the scene does.
const view = create({ seed: 20261213 })

// A frame is the middle of the picture at 16:10, twice the scene's size.
const FW = 480
const FH = 300
// frames across and down one sheet
const COLS = 5
const ROWS = 5

const two = n => String(n).padStart(2, '0')
const clock = minutes => `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`
const SEASONS = ['Winter', 'Spring', 'Summer', 'Autumn']

// Eight days an hour at a time, from 6:00: a day of each season, and between them a day
// that turns from one season to the next across its daylight. The moon moves on an
// eighth of its month each day.
function eightDays() {
  const frames = []
  for (let day = 0; day < 8; day++) {
    const from = 1 + (day >> 1)
    const turning = day % 2 === 1
    for (let hour = 0; hour < 24; hour++) {
      const elapsed = hour * 60
      const minutes = (360 + elapsed) % 1440
      const season = (from + (turning ? Math.min(1, elapsed / 720) : 0)) % 4
      const name = turning && elapsed < 720 ? `${SEASONS[from % 4]} → ${SEASONS[(from + 1) % 4]}` : SEASONS[Math.round(season) % 4]
      frames.push({ minutes, phase: ((day + 1) / 8) % 1, season, label: `${clock(minutes)} · ${name}` })
    }
  }
  return frames
}

// Fifty minutes of each season, a minute at a time: [season, first minute, moon phase].
function byTheMinute() {
  const frames = []
  for (const [season, start, phase] of [[1, 330, 0.3], [2, 1290, 0.5], [3, 870, 0.5], [0, 1050, 0.62]]) {
    for (let i = 0; i < 50; i++) {
      const minutes = (start + i) % 1440
      frames.push({ minutes, phase, season, label: `${clock(minutes)} · ${SEASONS[season]}` })
    }
  }
  return frames
}

// `delay` is how long each frame shows, in hundredths of a second.
const GIFS = [
  { file: 'seasons-cycle.gif', delay: 20, frames: eightDays() },
  { file: 'minute-by-minute.gif', delay: 10, frames: byTheMinute() },
]

// The stills. Each is a page of tiles: [x, y, width, height, minutes, moon phase, season,
// and for a close view the part of the scene to show, in its units]. A tile shows the
// middle of the scene at the tile's shape unless told otherwise.
const SUMMER = 2
const hour = (file, minutes, phase) => ({ file, width: 960, height: 600, tiles: [[0, 0, 960, 600, minutes, phase, SUMMER]] })
// the moon at midnight is top center; the sky around it, eight phases side by side
const MOON_VIEW = [WIDTH / 2 - 24, 3, 48, 30]
const STILLS = [
  hour('sunrise.png', 360, 0.5),
  hour('noon.png', 720, 0.5),
  hour('sunset.png', 1070, 0.5),
  hour('midnight.png', 0, 0.5),
  {
    file: 'moon-phases.png',
    width: 1536,
    height: 120,
    tiles: [0, 1, 2, 3, 4, 5, 6, 7].map(k => [k * 192, 0, 192, 120, 0, k / 8, SUMMER, MOON_VIEW]),
  },
  {
    file: 'seasons.png',
    width: 1440,
    height: 900,
    // spring, summer, autumn, winter, at noon
    tiles: [1, 2, 3, 0].map((season, k) => [(k % 2) * 720, (k >> 1) * 450, 720, 450, 720, 0.5, season]),
  },
  // the whole 32:9 scene, on a summer morning
  { file: 'wide.png', width: WIDTH * 3, height: HEIGHT * 3, tiles: [[0, 0, WIDTH * 3, HEIGHT * 3, 570, 0.5, SUMMER, [0, 0, WIDTH, HEIGHT]]] },
]

// ---- the browser ----

function browser() {
  const places = [
    process.env.BROWSER,
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ]
  for (const place of places) {
    if (!place) {
      continue
    }
    try {
      if (path.isAbsolute(place) ? fs.existsSync(place) : execFileSync(place, ['--version'], { stdio: 'pipe' })) {
        return place
      }
    } catch {
      // not this one
    }
  }
  throw new Error('No Chrome or Edge found: set BROWSER to its path')
}

// ---- the labels ----

// The letters a label needs, five wide and seven high, drawn as squares by this script:
// a font of the system's would differ from one machine to the next, and its soft edges
// add more colors than a GIF frame can hold.
const GLYPHS = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  E: '##### #.... #.... ####. #.... #.... #####',
  G: '.###. #...# #.... #.### #...# #...# .###.',
  I: '##### ..#.. ..#.. ..#.. ..#.. ..#.. #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  N: '#...# ##..# #.#.# #..## #...# #...# #...#',
  P: '####. #...# #...# ####. #.... #.... #....',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
  0: '.###. #...# #..## #.#.# ##..# #...# .###.',
  1: '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
  2: '.###. #...# ....# ...#. ..#.. .#... #####',
  3: '####. ....# ....# .###. ....# ....# ####.',
  4: '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
  5: '##### #.... ####. ....# ....# #...# .###.',
  6: '.###. #.... #.... ####. #...# #...# .###.',
  7: '##### ....# ...#. ..#.. .#... .#... .#...',
  8: '.###. #...# #...# .###. #...# #...# .###.',
  9: '.###. #...# #...# .#### ....# ....# .###.',
  ':': '. # # . # # .',
  '·': '. . . # . . .',
  '→': '..... ..#.. ...#. ##### ...#. ..#.. .....',
  ' ': '.. .. .. .. .. .. ..',
}
// each square of a letter is this many pixels
const DOT = 2

// A label in a dark box, its top left corner at `x`, `y`.
function label(text, x, y) {
  let squares = ''
  let at = 0
  for (const char of text.toUpperCase()) {
    const rows = (GLYPHS[char] || GLYPHS[' ']).split(' ')
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '#') {
          squares += `M${x + 8 + (at + c) * DOT} ${y + 5 + r * DOT}h${DOT}v${DOT}h${-DOT}z`
        }
      }
    })
    at += rows[0].length + 1
  }
  return (
    `<rect x="${x}" y="${y}" width="${(at - 1) * DOT + 16}" height="${7 * DOT + 10}" fill="#000" opacity="0.5"/>` +
    `<path fill="#fff" d="${squares}"/>`
  )
}

// ---- sheets of frames, and the pictures of them ----

// The scene for a moment, nested in a page at a place and size. Its style rules are
// given a class of its own (`name`) so one scene's colors do not reach the next. `part`
// is the part of the scene to show, in its units; left out, the middle at this shape.
function nest(name, x, y, width, height, minutes, phase, season, part) {
  let svg = view
    .scene(minutes, phase, season)
    .replace(/\.([a-z0-9]+)\{/g, `.${name} .$1{`)
    .replace('<svg ', `<svg class="${name}" x="${x}" y="${y}" width="${width}" height="${height}" `)
  if (part) {
    svg = svg.replace(/viewBox="[^"]*"/, `viewBox="${part.join(' ')}"`)
  }
  return svg
}

const page = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${body}</svg>`

// One sheet of a GIF's frames, each with its label.
function sheet(frames, first) {
  let body = ''
  frames.forEach((frame, i) => {
    const x = (i % COLS) * FW
    const y = Math.floor(i / COLS) * FH
    body += nest(`f${first + i}`, x, y, FW, FH, frame.minutes, frame.phase, frame.season)
    body += label(frame.label, x + 8, y + 8)
  })
  return page(FW * COLS, FH * ROWS, body)
}

// A PNG's pixels: 8 bits a channel, with or without alpha, not interlaced, which is
// what the browsers write.
function readPng(file) {
  const bytes = fs.readFileSync(file)
  let at = 8
  let width, height, kind
  const data = []
  while (at < bytes.length) {
    const length = bytes.readUInt32BE(at)
    const type = bytes.toString('latin1', at + 4, at + 8)
    const body = bytes.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      kind = body[9]
      if (body[8] !== 8 || (kind !== 2 && kind !== 6) || body[12]) {
        throw new Error(`${file}: a kind of PNG this cannot read`)
      }
    }
    if (type === 'IDAT') {
      data.push(body)
    }
    at += 12 + length
  }
  const channels = kind === 6 ? 4 : 3
  const raw = zlib.inflateSync(Buffer.concat(data))
  const stride = width * channels
  const pixels = new Uint8Array(height * stride)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const row = y * stride
    const from = y * (stride + 1) + 1
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[row + x - channels] : 0
      const up = y ? pixels[row + x - stride] : 0
      const corner = x >= channels && y ? pixels[row + x - stride - channels] : 0
      let value = raw[from + x]
      if (filter === 1) {
        value += left
      } else if (filter === 2) {
        value += up
      } else if (filter === 3) {
        value += (left + up) >> 1
      } else if (filter === 4) {
        const guess = left + up - corner
        const dl = Math.abs(guess - left)
        const du = Math.abs(guess - up)
        const dc = Math.abs(guess - corner)
        value += dl <= du && dl <= dc ? left : du <= dc ? up : corner
      }
      pixels[row + x] = value
    }
  }
  return { width, height, channels, pixels }
}

// The browser's picture of a page, as pixels. A window shorter than the browser allows
// is made taller, and only the page's part of the picture is kept.
let pages = 0
function picture(svg, width, height, chrome, work) {
  const tall = Math.max(height, 600)
  const from = path.join(work, `page-${pages}.svg`)
  const to = path.join(work, `page-${pages++}.png`)
  fs.writeFileSync(from, svg)
  execFileSync(
    chrome,
    ['--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${width},${tall}`, `--screenshot=${to}`, pathToFileURL(from).href],
    { stdio: 'pipe' }
  )
  const image = readPng(to)
  if (image.width !== width || image.height !== tall) {
    throw new Error(`the browser's picture is ${image.width}x${image.height}, not ${width}x${tall}`)
  }
  return image
}

// The frames as pixels, each a color per pixel as 0xRRGGBB.
function shoot(frames, chrome, work) {
  const perSheet = COLS * ROWS
  const shots = []
  for (let first = 0; first < frames.length; first += perSheet) {
    const some = frames.slice(first, first + perSheet)
    const image = picture(sheet(some, first), FW * COLS, FH * ROWS, chrome, work)
    some.forEach((frame, i) => {
      const fx = (i % COLS) * FW
      const fy = Math.floor(i / COLS) * FH
      const shot = new Int32Array(FW * FH)
      for (let y = 0; y < FH; y++) {
        for (let x = 0; x < FW; x++) {
          const o = ((fy + y) * image.width + fx + x) * image.channels
          shot[y * FW + x] = (image.pixels[o] << 16) | (image.pixels[o + 1] << 8) | image.pixels[o + 2]
        }
      }
      shots.push(shot)
    })
  }
  return shots
}

// ---- a PNG ----

const CRC = []
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  CRC.push(c >>> 0)
}
function crc(bytes) {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

// The top `height` rows of a picture as a PNG without alpha, written by this script so
// the file is the same whichever browser took the picture.
function png(image, height) {
  const stride = image.width * 3
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < image.width; x++) {
      const from = (y * image.width + x) * image.channels
      const to = y * (stride + 1) + 1 + x * 3
      raw[to] = image.pixels[from]
      raw[to + 1] = image.pixels[from + 1]
      raw[to + 2] = image.pixels[from + 2]
    }
  }
  const chunk = (type, body) => {
    const named = Buffer.concat([Buffer.from(type, 'latin1'), body])
    const out = Buffer.alloc(named.length + 8)
    out.writeUInt32BE(body.length, 0)
    named.copy(out, 4)
    out.writeUInt32BE(crc(named), named.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(image.width, 0)
  head.writeUInt32BE(height, 4)
  head[8] = 8
  head[9] = 2
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---- the GIF ----

// GIF's LZW packing of a frame's color numbers.
function lzw(indexes, minBits) {
  const out = []
  let hold = 0
  let held = 0
  let block = []
  const flush = () => {
    if (block.length) {
      out.push(block.length, ...block)
      block = []
    }
  }
  const put = (code, size) => {
    hold |= code << held
    held += size
    while (held >= 8) {
      block.push(hold & 255)
      if (block.length === 255) {
        flush()
      }
      hold >>>= 8
      held -= 8
    }
  }
  const clear = 1 << minBits
  const end = clear + 1
  let size = minBits + 1
  let next = end + 1
  let known = new Map()
  put(clear, size)
  let prefix = indexes[0]
  for (let n = 1; n < indexes.length; n++) {
    const c = indexes[n]
    const key = (prefix << 8) | c
    const hit = known.get(key)
    if (hit !== undefined) {
      prefix = hit
      continue
    }
    put(prefix, size)
    if (next === 4096) {
      put(clear, size)
      known = new Map()
      size = minBits + 1
      next = end + 1
    } else {
      known.set(key, next++)
      if (next > 1 << size && size < 12) {
        size++
      }
    }
    prefix = c
  }
  put(prefix, size)
  put(end, size)
  if (held) {
    block.push(hold & 255)
  }
  flush()
  out.push(0)
  return out
}

// A looping GIF of the frames. Each frame has a palette of its own and holds only the
// pixels that differ from what is showing; a frame with more than 255 new colors has
// its colors rounded until they fit, and is counted as `rounded`.
function gif(shots, delay) {
  const size = [FW & 255, FW >> 8, FH & 255, FH >> 8]
  const parts = [
    Buffer.from('GIF89a'),
    Buffer.from([...size, 0, 0, 0]),
    Buffer.from([0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0]),
  ]
  const showing = new Int32Array(FW * FH).fill(-1)
  let rounded = 0
  for (const shot of shots) {
    let colors, indexes, pixels
    for (let drop = 0; ; drop++) {
      const keep = (0xff << drop) & 0xff
      const mask = (keep << 16) | (keep << 8) | keep
      const first = new Map()
      pixels = drop
        ? shot.map(c => {
            const bucket = c & mask
            let stand = first.get(bucket)
            if (stand === undefined) {
              first.set(bucket, (stand = c))
            }
            return stand
          })
        : shot
      colors = new Map()
      indexes = new Uint8Array(FW * FH)
      for (let p = 0; p < pixels.length; p++) {
        if (pixels[p] === showing[p]) {
          continue
        }
        let i = colors.get(pixels[p])
        if (i === undefined) {
          colors.set(pixels[p], (i = colors.size + 1))
        }
        if (i < 256) {
          indexes[p] = i
        }
      }
      if (colors.size <= 255) {
        if (drop) {
          rounded++
        }
        break
      }
    }
    for (let p = 0; p < pixels.length; p++) {
      if (indexes[p]) {
        showing[p] = pixels[p]
      }
    }
    let bits = 1
    while (1 << bits < colors.size + 1) {
      bits++
    }
    const palette = Buffer.alloc(3 << bits)
    for (const [c, i] of colors) {
      palette[i * 3] = c >> 16
      palette[i * 3 + 1] = (c >> 8) & 255
      palette[i * 3 + 2] = c & 255
    }
    parts.push(
      // color 0 is "leave what is showing"
      Buffer.from([0x21, 0xf9, 4, 0x05, delay & 255, delay >> 8, 0, 0]),
      Buffer.from([0x2c, 0, 0, 0, 0, ...size, 0x80 | (bits - 1)]),
      palette,
      Buffer.from([Math.max(2, bits), ...lzw(indexes, Math.max(2, bits))])
    )
  }
  parts.push(Buffer.from([0x3b]))
  return { bytes: Buffer.concat(parts), rounded }
}

// ---- make them ----

const chrome = browser()
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'smoky-gif-'))
fs.mkdirSync(outDir, { recursive: true })
for (const { file, delay, frames } of GIFS) {
  const made = gif(shoot(frames, chrome, work), delay)
  fs.writeFileSync(path.join(outDir, file), made.bytes)
  console.log(`${file}: ${frames.length} frames at ${delay / 100} s, ${made.bytes.length} bytes, ${made.rounded} with rounded colors`)
}
for (const { file, width, height, tiles } of STILLS) {
  const body = tiles.map((tile, i) => nest(`t${i}`, ...tile)).join('')
  const bytes = png(picture(page(width, height, body), width, height, chrome, work), height)
  fs.writeFileSync(path.join(outDir, file), bytes)
  console.log(`${file}: ${width} x ${height}, ${bytes.length} bytes`)
}
fs.rmSync(work, { recursive: true, force: true })
