// Checks the scene on Node.
//   node scenes/smoky-mountain/test.mjs           run
//   node scenes/smoky-mountain/test.mjs --update  record today's pictures as the expected ones
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import * as core from './scene.js'

const golden = path.join(path.dirname(fileURLToPath(import.meta.url)), 'golden.json')
const failures = []
const ok = (what, pass) => {
  if (!pass) {
    failures.push(what)
  }
}

// every minute of the day in each season and two blends builds a clean picture
const made = core.create({ seed: 12345 })
let longest = 0
for (let m = 0; m < 1440; m++) {
  for (const season of [0, 1, 2, 3, 0.5, 3.5]) {
    const svg = made.scene(m, 0.5, season)
    longest = Math.max(longest, svg.length)
    ok(`builds at ${m} in ${season}`, svg.startsWith('<svg') && svg.endsWith('</svg>') && !/NaN|undefined/.test(svg))
  }
}
ok(`stays under 55,000 characters (longest ${longest})`, longest < 55000)

// one seed, one picture; another seed, another
ok('same seed, same picture', core.create({ seed: 7 }).scene(600, 0.5, 2) === core.create({ seed: 7 }).scene(600, 0.5, 2))
ok('new seed, new picture', core.create({ seed: 7 }).scene(600, 0.5, 2) !== core.create({ seed: 8 }).scene(600, 0.5, 2))

// inline colors: no style sheet and no class left
const inline = core.create({ seed: 12345, styles: 'inline' }).scene(1300, 0.3, 0)
ok('inline has no style sheet or class', !/<style|class=/.test(inline))

// the south: seasons half a year on, and a key that says so
const noon = new Date(2026, 0, 15, 12, 0).getTime()
ok('January is winter in the north', core.seasonAt(noon) === 0)
ok('January is summer in the south', core.seasonAt(noon, 'south') === 2)
ok('keys', core.keyAt(noon).startsWith('1200-') && core.create({ hemisphere: 'south' }).keyAt(noon).endsWith('-28'))

// a frame holds together
const frame = made.frame(noon)
ok('frame', frame.minutes === 720 && frame.nextAt === noon + 60000 && made.draw(frame.key).svg === frame.svg && made.draw('nonsense') === null)
ok('known moons', Math.abs(core.moonPhase(Date.UTC(2024, 3, 8, 18, 21)) - 1) < 0.01 && Math.abs(core.moonPhase(Date.UTC(2025, 2, 14, 6, 55)) - 0.5) < 0.01)

// the pictures themselves, against the ones recorded
// finer steps and faster motion
const late = new Date(2026, 6, 10, 22, 15, 7, 400).getTime()
const quick = core.create({ seed: 12345, stepSeconds: 15 })
ok('a 15 second scene keys the seconds', /^221500-\d\d-\d\d$/.test(quick.keyAt(late)) && quick.nextAt(late) - late === 7600)
ok('its key draws its frame', quick.draw(quick.keyAt(late)).svg === quick.frame(late).svg)
ok('it moves between minutes', quick.frame(late).svg !== quick.frame(late + 15000).svg)
ok('a plain scene is unchanged by the options', core.create({ seed: 12345, stepSeconds: 60, motionSpeed: 1 }).frame(late).svg === made.frame(late).svg)
ok('one step per redraw', core.create({ stepSeconds: 15, motionSpeed: 'step' }).motionSpeed === 4)
const fast = core.create({ seed: 12345, stepSeconds: 1, motionSpeed: 30 })
for (let i = 0; i < 3600; i += 11) {
  for (const month of [0, 3, 6, 9]) {
    const f = fast.frame(new Date(2026, month, 10, 21, 0, 0).getTime() + i * 1000)
    if (/NaN|undefined|Infinity/.test(f.svg) || f.svg.length > 55000) {
      ok(`fast frame ${month} ${i}`, false)
    }
  }
}
// layers
const ids = set => set.layers.map(l => l.id.replace(/-\d+(-\d+)?$/, '')).filter((id, i, all) => all.indexOf(id) === i).join()
for (const month of [0, 3, 6, 9]) {
  const set = fast.layers(new Date(2026, month, 10, 22, 15, 20).getTime())
  ok(`layers ${month}`, set.layers.every(l => l.svg.startsWith('<svg') && !/NaN|undefined/.test(l.svg + JSON.stringify(l))))
  ok(`layer order ${month}`, ids(set).startsWith('sky,stars,shooting-star,sun-moon,clouds-far,ridge,clouds-near,mist-far,mist-near,land-back,smoke,cabin,lamp,land-front'))
  ok(`snow layers ${month}`, (month === 0) === set.layers.some(l => l.id === 'snow-1-0'))
  ok(`leaf layers ${month}`, (month === 9) === set.layers.some(l => l.id === 'leaf-0') && (month === 3) === set.layers.some(l => l.id === 'petal-0'))
  ok(`asks again on the minute ${month}`, set.nextAt % 60000 === 0 && set.nextAt > set.at)
  // every layer changes only on the beat, and all on the same one
  const beat = 2000
  const start = Math.ceil(set.at / beat) * beat
  for (const l of set.layers) {
    const a = JSON.stringify(core.place(l, start + 10))
    const b = JSON.stringify(core.place(l, start + beat - 10))
    if (a !== b) {
      ok(`${l.id} holds between beats ${month}`, false)
    }
    const at = core.place(l, start + 700)
    ok(`${l.id} on whole units ${month}`, Number.isInteger(at.x) && Number.isInteger(at.y) && at.opacity >= 0 && at.opacity <= 1)
  }
}
const one = fast.layers(late)
const two = fast.layers(late + 1000)
const near = l => l.layers.find(x => x.id === 'clouds-near')
ok('a layer is where its speed says a second on', Math.abs(near(one).x + near(one).vx - near(two).x) < 0.01)
const placed = core.place(near(one), late + 1000)
ok('place agrees with the next call', placed.x === Math.floor(near(two).x) && placed.y === 0)
const winter = fast.layers(new Date(2026, 0, 10, 9, 5, 30).getTime())
const flake = winter.layers.find(l => l.id === 'snow-1-1')
const swings = new Set()
for (let i = 0; i < 16; i++) {
  swings.add(core.place(flake, winter.at + i * 500).x)
}
ok('snow sways a unit either way', swings.has(-1) && swings.has(0) && swings.has(1))
const night = fast.layers(new Date(2026, 6, 10, 23, 30, 0).getTime())
const seen = id => {
  const l = night.layers.find(x => x.id === id)
  const all = new Set()
  for (let i = 0; i < 400; i++) {
    all.add(core.place(l, night.at + i * 2000).opacity)
  }
  return all
}
ok('stars twinkle', seen('stars-0').size === 2 && seen('stars-0').has(1))
ok('fireflies light and go out', seen('fireflies-0').has(0) && seen('fireflies-0').has(1))
ok('the lamp wavers', seen('lamp').size > 5)
ok('one smoke picture shows at a time', [0, 1, 2, 3].map(k => core.place(night.layers.find(x => x.id === 'smoke-' + k), night.at + 5000).opacity).join('').replace(/0/g, '') === '1')
ok('inline layers', core.create({ seed: 1, styles: 'inline' }).layers(late).layers.every(l => !/<style|class=/.test(l.svg)))

const cases = []
for (const m of [0, 316, 360, 404, 720, 1080, 1300]) {
  for (const season of [0, 1, 2, 3, 3.5]) {
    cases.push([m, 0.3, season])
  }
}
const hashes = {}
for (const [m, phase, season] of cases) {
  hashes[`${m} ${phase} ${season}`] = crypto.createHash('sha1').update(made.scene(m, phase, season)).digest('hex')
}
if (process.argv.includes('--update')) {
  fs.writeFileSync(golden, JSON.stringify({ version: core.VERSION, hashes }, null, 2) + '\n')
  console.log(`recorded ${cases.length} pictures for ${core.VERSION}`)
} else {
  const want = JSON.parse(fs.readFileSync(golden, 'utf8'))
  for (const key of Object.keys(hashes)) {
    ok(`picture ${key} is as recorded`, want.hashes[key] === hashes[key])
  }
}

if (failures.length) {
  console.log(`FAILED ${failures.length}:\n  ` + failures.slice(0, 20).join('\n  '))
  process.exit(1)
}
console.log(`passed: scene ${core.VERSION}, longest picture ${longest} characters`)
