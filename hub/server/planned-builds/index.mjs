// The planned builds: what goes into each one, what is left, and what was left out (Planning/builds.json).
// Only the owner's clicks and tools/hub.mjs change it. How far a tracker item is never goes in: it is looked up each time.
import path from 'node:path'
import {createHash} from 'node:crypto'
import {subjects} from '../catalog.mjs'
import {config, root} from '../config.mjs'
import {HubError, need, readJson, writeJson} from '../files.mjs'
import {trackerItems} from '../project.mjs'
import {change, describe, queue} from './rules.mjs'
import {filled, isPlanned} from './shape.mjs'

const store = path.join(root, 'Planning/builds.json')
const read = () => filled(readJson(store, []))
const revisionOf = list => createHash('sha256').update(JSON.stringify(list)).digest('hex').slice(0, 16)
function settings() {
  const {name, builds: {test, live, messageEnd}} = config(), now = new Date()
  return {names: {test, live}, project: name, end: messageEnd, today: [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-')}
}

export function plannedBuilds() {
  const list = read(), items = new Map(trackerItems().map(i => [i.id, i])), {names, ...rest} = settings()
  return {revision: revisionOf(list), names, messageLimit: config().builds.messageLimit, full: list.filter(isPlanned).length >= queue, list: describe(list, id => items.get(id), {names, ...rest})}
}

// What the owner opens for a step: the id of something in review, a page of the hub or a web address.
function addressOf(sent) {
  need(typeof sent === 'string', 'A link is words')
  const said = sent.trim(), own = said.replace(new RegExp(`^https?://(localhost|127\\.0\\.0\\.1):${config().port}(?=/)`), '')
  if (!own || /^https?:/.test(own) || own.startsWith('/')) return own
  const piece = subjects().get(own)
  need(piece, `There is nothing called ${own} to review. Give the id of an asset or a mockup, a page or an address.`)
  return encodeURI(piece.url)
}
// A build holds pieces that can go out by themselves, so a goal is too big for it.
function fitsTracker({list, name, tracker, milestone}) {
  if (list !== 'items' && list !== 'out') return
  const items = trackerItems(), kindOf = id => items.find(i => i.id === id)?.kind
  need(!name || !items.some(i => i.kind === 'Goal' && i.title.toLowerCase() === String(name).trim().toLowerCase()), 'That is a whole goal. Add one of its milestones, a piece that can go out by itself.')
  need(!milestone || kindOf(milestone) === 'Milestone', kindOf(milestone) === 'Goal' ? 'That is a whole goal. Link one of its milestones.' : 'There is no milestone ' + milestone)
  const wrong = [].concat(tracker || []).find(id => !['Task', 'Issue', 'Playtest'].includes(kindOf(id)))
  need(!wrong, `There is no task, issue or playtest ${wrong} in the tracker`)
}

// Reading, checking and writing happen in one go, so two tabs can't write over each other.
export function plannedBuildsAct(body) {
  const before = read()
  if (body.revision !== revisionOf(before)) throw new HubError(409, 'The builds changed since this page read them, so nothing was saved. Look at the newest list, then do it again.')
  fitsTracker(body)
  const {list, ...said} = change(before, body.link ? {...body, link: addressOf(body.link)} : body, settings())
  writeJson(store, list)
  return {...plannedBuilds(), ...said}
}
