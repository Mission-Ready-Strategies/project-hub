// The pictures agents looked at, each kept once under .hub/eyes. When they take too much room the oldest go.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {local} from '../config.mjs'
import {under, write} from '../files.mjs'

const folder = path.join(local, 'eyes'), room = 200 * 2 ** 20
const endings = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif'}
const shape = /^[0-9a-f]{20}\.(png|jpg|webp|gif)$/

// Name to its size and when it was last looked at, which is also the date of the file.
let known = null
function kept() {
  if (known) return known
  known = new Map()
  fs.mkdirSync(folder, {recursive: true})
  for (const name of fs.readdirSync(folder)) if (shape.test(name)) {
    const {size, mtimeMs} = fs.statSync(path.join(folder, name))
    known.set(name, {size, at: mtimeMs})
  }
  return known
}
function makeRoom() {
  let used = [...kept().values()].reduce((sum, p) => sum + p.size, 0)
  if (used <= room) return
  for (const [name, {size}] of [...kept()].sort(([, a], [, b]) => a.at - b.at)) {
    if (used <= room) return
    fs.rmSync(path.join(folder, name), {force: true})
    kept().delete(name)
    used -= size
  }
}

// Once the room is used, what is older than everything kept needs no reading.
export const oldest = () => { const all = [...kept().values()]; return all.reduce((sum, p) => sum + p.size, 0) > room * .95 ? Math.min(...all.map(p => p.at)) : 0 }
export const isKept = name => kept().has(name)
// Answers the name it is kept under, or null for something that is not a picture the hub shows.
export function keep(data, type, at) {
  if (!endings[type]) return null
  const bytes = Buffer.from(data, 'base64'), name = createHash('sha1').update(bytes).digest('hex').slice(0, 20) + '.' + endings[type]
  const file = path.join(folder, name), had = kept().get(name)
  if (!had && at < oldest()) return null // it would be the first to go again
  if (had && had.at >= at) return name
  if (!had) write(file, bytes)
  fs.utimesSync(file, at / 1000, at / 1000)
  kept().set(name, {size: bytes.length, at})
  makeRoom()
  return name
}
// Only what this file names itself, and only from its own folder.
export const pictureFile = name => shape.test(name) ? under(folder, name) : null
