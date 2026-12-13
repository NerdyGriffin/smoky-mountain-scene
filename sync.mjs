// Copies the scene into each host in this repository, unchanged.
//   node scenes/smoky-mountain/sync.mjs          copy
//   node scenes/smoky-mountain/sync.mjs --check  only say whether the copies match
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const FILES = ['scene.js', 'scene.d.ts']
const HOSTS = ['../../plugins/smoky-mountain-backdrop/hooks']
const check = process.argv.includes('--check')

let stale = 0
for (const host of HOSTS) {
  for (const file of FILES) {
    const from = path.join(here, file)
    const to = path.join(here, host, file)
    const same = fs.existsSync(to) && fs.readFileSync(from).equals(fs.readFileSync(to))
    if (same) {
      console.log(`same     ${path.relative(path.join(here, '../..'), to)}`)
    } else if (check) {
      stale++
      console.log(`DIFFERS  ${path.relative(path.join(here, '../..'), to)}`)
    } else {
      fs.copyFileSync(from, to)
      console.log(`copied   ${path.relative(path.join(here, '../..'), to)}`)
    }
  }
}
process.exit(stale ? 1 : 0)
