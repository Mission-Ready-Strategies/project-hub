// The Sounds page. Every recording in the sounds folder, one group for each folder
// in it. door-1.wav and door-2.wav are two takes of one sound. An optional
// sounds.json beside them gives names and says when each one plays.
import fs from 'node:fs'
import path from 'node:path'
import {config, root} from './config.mjs'
import {readJson, text, types, under} from './files.mjs'
import {mine} from './own.mjs'

const folder = () => path.join(root, config().sounds)
const plain = name => { const words = name.replace(/[-_]+/g, ' ').trim(); return words.charAt(0).toUpperCase() + words.slice(1) }

// The length is in the header of a WAV file. The page finds out for the others when it plays them.
function seconds(file) {
  if (!file.endsWith('.wav')) return 0
  const head = Buffer.alloc(4096), fd = fs.openSync(file, 'r')
  try { fs.readSync(fd, head, 0, 4096, 0) } finally { fs.closeSync(fd) }
  const data = head.indexOf('data'), rate = head.toString('ascii', 0, 4) === 'RIFF' ? head.readUInt32LE(28) : 0
  return data > 0 && rate ? Math.round(head.readUInt32LE(data + 4) / rate * 10) / 10 : 0
}

export function sounds() {
  if (mine.sounds) return {groups: mine.sounds.list(), folder: null}
  const said = readJson(path.join(folder(), 'sounds.json'), {}), groups = new Map()
  const walk = (at, depth) => {
    for (const entry of fs.existsSync(at) ? fs.readdirSync(at, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true})) : []) {
      if (entry.name.startsWith('.')) continue
      const target = path.join(at, entry.name)
      if (entry.isDirectory()) { if (depth) walk(target, depth - 1); continue }
      if (!/\.(mp3|ogg|wav)$/i.test(entry.name)) continue
      const id = path.relative(folder(), target).split(path.sep).join('/'), where = id.includes('/') ? id.split('/')[0] : ''
      const key = id.replace(/\.\w+$/, '').replace(/-\d+$/, ''), about = said.sounds?.[key] || {}
      if (!groups.has(where)) groups.set(where, {id: where || 'sounds', title: text(said.groups?.[where]?.title, 60) || plain(where || 'Sounds'), words: text(said.groups?.[where]?.words, 200), sounds: new Map()})
      const list = groups.get(where).sounds
      if (!list.has(key)) list.set(key, {key, name: text(about.name, 80) || plain(key.split('/').at(-1)), when: text(about.when, 200), loops: !!about.loops, volume: Number(about.volume) || undefined, takes: []})
      list.get(key).takes.push({id, title: entry.name, seconds: seconds(target)})
    }
  }
  walk(folder(), 3)
  // In the order sounds.json gives them, then the rest by name.
  const order = Object.keys(said.groups || {}), place = g => order.indexOf(g.id) < 0 ? order.length : order.indexOf(g.id)
  return {groups: [...groups.values()].sort((a, b) => place(a) - place(b)).map(g => ({...g, sounds: [...g.sounds.values()]})), folder: config().sounds}
}

// One sound of the list: a file, or {data, type} from the project's own source, or null.
export async function sound(id) {
  if (mine.sounds) return mine.sounds.play(id)
  return types[path.extname(id).toLowerCase()]?.startsWith('audio/') ? under(folder(), id) : null
}
