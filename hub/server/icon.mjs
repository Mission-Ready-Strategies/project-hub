// The project's own picture on the tab, in the menu and on the home screen, in the sizes those ask for. The picture
// itself may be large, so the Hub makes the smaller ones from it (macOS has sips for that) and keeps them in .hub/icons,
// each under the version of the picture it was made from. Until one is there, or without sips, it is the picture itself.
import fs from 'node:fs'
import path from 'node:path'
import {execFile} from 'node:child_process'
import {config, local, root} from './config.mjs'
import {stamp, types} from './files.mjs'

export const sizes = [180, 192, 512]
const folder = path.join(local, 'icons'), asked = new Set()

// Or null: then the stand-ins in hub/public are used.
export function icon() {
  const file = config().icon && path.resolve(root, config().icon), inside = file && !path.relative(root, file).startsWith('..')
  return inside && /\.(png|jpe?g|webp|svg)$/i.test(file) && fs.existsSync(file) ? file : null
}
export const iconType = file => types[path.extname(file).toLowerCase()]

export function sized(size) {
  const file = icon()
  if (!file || /\.svg$/i.test(file)) return file
  const name = `${size}-${stamp(file)}.png`, made = path.join(folder, name)
  if (fs.existsSync(made)) return made
  if (!asked.has(name)) { asked.add(name); make(file, size, made) }
  return file
}
function make(file, size, made) {
  const half = made + '.new.png' // nobody ever sees half a picture
  try { fs.mkdirSync(folder, {recursive: true}) } catch { return }
  execFile('/usr/bin/sips', ['-s', 'format', 'png', '-Z', String(size), file, '--out', half], {timeout: 20000}, error => {
    try {
      // A picture that is smaller already stays what it is: drawn larger it would only be heavier.
      if (error || fs.statSync(half).size > fs.statSync(file).size) return fs.rmSync(half, {force: true})
      for (const old of fs.readdirSync(folder)) if (old.startsWith(size + '-') && old !== path.basename(half)) fs.rmSync(path.join(folder, old), {force: true})
      fs.renameSync(half, made)
    } catch {}
  })
}
