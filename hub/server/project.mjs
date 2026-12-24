// The tracker (Planning/project.json) and the documents (Planning/Documents/*.md).
import fs from 'node:fs'
import path from 'node:path'
import {createHash, randomUUID} from 'node:crypto'
import {config, root} from './config.mjs'
import {HubError, need, readJson, rel, text, under, write, writeJson} from './files.mjs'
import {fillTask} from './task-fields.mjs'
import {isPicturePath} from '../src/features/documents/pictures.js'

const folder = path.join(root, 'Planning/Documents'), store = path.join(root, 'Planning/project.json')
export const kinds = ['Goal', 'Milestone', 'Task', 'Issue', 'Playtest']
export const statuses = ['Queued', 'In progress', 'Blocked', 'Done']
const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 16)
const date = v => !v || /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v)
const conflict = () => { throw new HubError(409, 'Somebody else changed this meanwhile.') }

function documents() {
  if (!fs.existsSync(folder)) return []
  return fs.readdirSync(folder).filter(n => /^[\w-]+\.md$/.test(n) && fs.lstatSync(path.join(folder, n)).isFile()).sort().map(n => {
    const file = path.join(folder, n), markdown = fs.readFileSync(file, 'utf8'), id = n.slice(0, -3)
    return {id, title: markdown.match(/^# (.+)$/m)?.[1] || id, file: rel(file), markdown, revision: hash(markdown), modifiedAt: fs.statSync(file).mtimeMs}
  })
}
const tracker = () => { const data = readJson(store, {}); return {overview: data.overview || '', items: Array.isArray(data.items) ? data.items : []} }

export const trackerItems = () => tracker().items

// What a person writes in an item. Its revision is made of that alone: agents change other items all day, and the status of a
// goal follows the work in it, so neither may stand in the way of a save.
const written = ['title', 'kind', 'status', 'parent', 'area', 'due', 'owner', 'notes', 'waitsFor', 'step', 'link']
const itemRevision = item => hash(JSON.stringify(written.map(key => key === 'status' && config().statusFromWork && ['Goal', 'Milestone'].includes(item.kind) ? '' : item[key] ?? '')))

// `text=no` leaves the documents' text out. Only the pages of the documents show it, and it is nearly all of this answer.
export function project(query) {
  const data = tracker(), list = documents()
  return {...data, items: data.items.map(item => ({...item, revision: itemRevision(item)})), documents: query?.get('text') === 'no' ? list.map(({markdown, ...d}) => d) : list, start: config().startDocument, revisions: {items: hash(JSON.stringify(data))}}
}
export const documentImage = file => isPicturePath(file) ? under(folder, file) : null

function saveDocument({revision, record}) {
  const doc = record.id && documents().find(d => d.id === record.id)
  need(!record.id || doc, 'That document is not here any more', 404)
  if (doc && doc.revision !== revision) conflict()
  let markdown = typeof record.markdown === 'string' ? record.markdown.trim() : ''
  need(markdown, 'Enter some text')
  let name = doc?.id
  if (!name) {
    const title = text(record.title, 72)
    need(title, 'Give the document a title')
    name = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'document'
    // Asking the disk also catches Roadmap.md when the new one is roadmap.md.
    need(!fs.existsSync(path.join(folder, name + '.md')), 'A document already has that name')
    if (!/^# /m.test(markdown)) markdown = '# ' + title + '\n\n' + markdown
  }
  write(path.join(folder, name + '.md'), markdown + '\n')
}

// Milestones follow the work in them, then goals follow their milestones.
function settle(items) {
  for (const kind of ['Milestone', 'Goal']) for (const item of items.filter(i => i.kind === kind)) {
    const got = items.filter(i => i.parent === item.id).map(i => i.status), left = got.filter(s => s !== 'Done')
    const status = !got.length ? 'Queued' : !left.length ? 'Done' : left.every(s => s === 'Blocked') ? 'Blocked'
      : !left.includes('In progress') && left.length === got.length ? 'Queued' : 'In progress'
    if (item.status !== status) Object.assign(item, {status, updatedAt: new Date().toISOString()})
  }
}

function saveItem({revision, record, remove, action, before, made}) {
  const data = tracker(), list = data.items
  // The page gives a new item its id. When the answer to a save got lost and it is sent again, it is the same item.
  const own = /^[a-z0-9]{8}$/.test(made || '') ? made : '', id = record.id || own
  const at = id ? list.findIndex(r => r.id === id) : -1, old = list[at]
  need(!record.id || old, 'That item is not here any more', 404)
  // The command line sends no revision. A move names its neighbor, so it stays right whatever else changed. A page that was
  // open before each item had a revision still sends the one of the whole tracker.
  if (record.id && action !== 'move' && revision !== undefined && revision !== itemRevision(old) && revision !== hash(JSON.stringify(data))) conflict()
  if (remove) {
    need(old && !list.some(r => r.parent === old.id), 'Move or delete the items inside it first')
    list.splice(at, 1)
  } else if (action === 'move') {
    // The order of the file is the order on the pages. `before` is the item it goes in front of; an empty one means the end.
    need(old, 'Say which item to move')
    list.splice(at, 1)
    const to = before ? list.findIndex(r => r.id === before) : list.length
    need(to >= 0, 'The item to put it in front of is not here any more', 404)
    list.splice(to, 0, old)
  } else {
    const merged = {status: 'Queued', kind: 'Task', ...old, ...record}
    const item = {...old, id: old?.id || own || randomUUID().slice(0, 8), updatedAt: new Date().toISOString()}
    for (const key of ['title', 'kind', 'status', 'parent', 'area', 'due', 'owner', 'notes']) item[key] = text(merged[key], key === 'notes' ? 12000 : 180)
    need(item.title, 'Enter a title')
    need(date(item.due), 'Enter the due date as year-month-day')
    need(kinds.includes(item.kind), 'Type is one of ' + kinds.join(', '))
    need(statuses.includes(item.status), 'Status is one of ' + statuses.join(', '))
    need(!old || old.kind === item.kind, 'An item keeps its type')
    fillTask(item, record, old)
    const parent = list.find(r => r.id === item.parent)
    need(!item.parent || item.kind !== 'Goal' && parent?.kind === (item.kind === 'Milestone' ? 'Goal' : 'Milestone'), item.kind === 'Milestone' ? 'A milestone belongs to a goal' : 'This belongs to a milestone')
    if (old) list[at] = item
    else list.push(item)
  }
  if (config().statusFromWork) settle(list)
  writeJson(store, {...readJson(store, {}), ...data})
}

export function saveProject(body) {
  need(body.record && typeof body.record === 'object', 'Nothing to save')
  if (body.collection === 'documents') saveDocument(body)
  else if (body.collection === 'items') saveItem(body)
  else throw new HubError(400, 'Unknown collection')
  return project()
}
