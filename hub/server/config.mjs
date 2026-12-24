// hub.config.json, read fresh when it changes so edits need no restart.
// Only the port waits for the next start. A project that keeps everything of
// the hub in hub/ can put the file there instead.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {timesIn} from '../src/lib/format.js'

export const root = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url))).replace(/[\\/]$/, '')
// In a project that had its own package.json, the hub's commands live in hub/.
export const npm = fs.existsSync(path.join(root, 'hub/package.json')) ? 'npm --prefix hub' : 'npm'
export const local = path.join(root, '.hub') // this computer only, never committed

const defaults = {
  name: 'Project Hub', tagline: '', port: 4330, reviewer: 'Owner', lead: 'Claude', auditFirst: false, allowedHosts: [],
  icon: '', // a picture from the project folder; empty shows the stand-in in hub/public
  colors: {light: '#ffffff', dark: '#14181f'}, // the phone's own bars, above and below the page
  reviews: 'Planning/reviews.json', feedback: 'Planning/feedback', rules: 'Planning/rules.md', lists: '', sounds: 'sounds', startDocument: '',
  waitsFor: [], // whom a task can wait for besides the reviewer and the lead, such as ["The store"]
  timeZone: '', // such as America/Detroit: the pages and the server tell the time there; empty is the zone of the device
  unit: 'meter', mockupsWait: true,
  statusFromWork: false, // true: a goal and a milestone stand where the work inside them stands, so nobody sets that by hand
  agents: {
    limit: 3, longest: 90, // minutes an agent may stay open before it stands under "to look at"; 0 never says so
    chatgpt: {command: 'codex', model: '', effort: 'high', access: 'workspace-write'},
    claude: {command: 'claude', model: 'opus', effort: 'high', access: 'acceptEdits', allow: ['Bash(node tools/hub.mjs *)', 'Bash(node tools/blender.mjs *)']},
  },
  blender: {path: '', limit: 2, bigLimit: 1, minFreeMemory: 30, lineFolder: ''},
  budgets: {},
  // The two steps a planned build goes out on, and how long one message of its post may be. `messageEnd` is a last
  // line under every post, such as where to report a bug.
  builds: {test: 'Test', live: 'Live', messageLimit: 2000, messageEnd: ''},
}

const plain = value => value && typeof value === 'object' && !Array.isArray(value)
function merge(base, over) {
  const out = {...base}
  for (const [key, value] of Object.entries(over || {})) out[key] = plain(value) && plain(base[key]) ? merge(base[key], value) : value
  return out
}

const file = [path.join(root, 'hub.config.json'), path.join(root, 'hub/hub.config.json')].find(f => fs.existsSync(f)) || path.join(root, 'hub.config.json')
let seen, current = defaults
export function config() {
  const stamp = fs.statSync(file, {throwIfNoEntry: false})?.mtimeMs
  if (stamp === seen) return current
  seen = stamp
  try {
    current = merge(defaults, stamp ? JSON.parse(fs.readFileSync(file, 'utf8')) : {})
    timesIn(current.timeZone)
    // It says who works here and when, so it never goes into git.
    if (!fs.existsSync(path.join(local, '.gitignore'))) { fs.mkdirSync(local, {recursive: true}); fs.writeFileSync(path.join(local, '.gitignore'), '*\n') }
  } catch (e) {
    console.error('hub.config.json could not be read, so the last good settings stay in use:', e.message)
  }
  return current
}

export function lineFolder() {
  const chosen = config().blender.lineFolder
  if (!chosen) return path.join(local, 'blender')
  return path.resolve(root, chosen.replace(/^~(?=[\\/])/, process.env.HOME || process.env.USERPROFILE || '~'))
}
