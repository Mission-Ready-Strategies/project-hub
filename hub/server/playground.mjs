// UI playground: the live kit in Design/ui. settings.json names the devices,
// screens, state controls, events and backgrounds, so the page fits any game.
import fs from 'node:fs'
import path from 'node:path'
import {root} from './config.mjs'
import {stamp, under} from './files.mjs'

const folder = path.join(root, 'Design/ui')
const settingsFile = path.join(folder, 'settings.json')
export const kitReady = () => fs.existsSync(settingsFile) && fs.existsSync(path.join(folder, 'index.html'))
export const kitFile = file => under(folder, file)

export function kitFiles() {
  return fs.readdirSync(folder, {withFileTypes: true, recursive: true})
    .filter(e => e.isFile() && /\.(html|css|js|json)$/i.test(e.name)).map(e => path.join(e.parentPath, e.name)).sort()
}

export function playground() {
  if (!kitReady()) return {settings: null}
  const settings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'))
  const backgrounds = (settings.backgrounds || []).map(b => {
    const picture = b.image && kitFile(b.image)
    return {...b, url: picture ? '/ui/live/' + b.image + '?v=' + stamp(picture) : null}
  })
  return {settings: {controls: [], events: [], ...settings, backgrounds}, url: '/ui/live/index.html?v=' + stamp(path.join(folder, 'index.html'))}
}
