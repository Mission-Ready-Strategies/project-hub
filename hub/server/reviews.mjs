// Notes and approvals. Planning/reviews.json is the record; it is committed, so
// the whole team and every agent sees the same feedback.
//
// A subject moves: Ready for review -> Queued (a note sent it back) -> In progress
// -> Ready for review again when its file changes -> Approved. With auditFirst on,
// a changed file stops at "Waiting for audit" until the lead passes it.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {config, local, root} from './config.mjs'
import {HubError, need, readJson, rel, stamp, text, write, writeJson} from './files.mjs'
import {readBrief} from './briefs.mjs'
import {subjects} from './catalog.mjs'

export const READY = 'Ready for review', AUDIT = 'Waiting for audit', QUEUED = 'Queued', WORKING = 'In progress', APPROVED = 'Approved'
const store = () => path.join(root, config().reviews)
export const shots = path.join(root, config().feedback, 'shots')
const before = path.join(local, 'before'), aside = path.join(local, 'before-approved')
const notesFile = path.join(root, config().feedback, 'notes.md')
const arrival = () => config().auditFirst ? AUDIT : READY
// A file name for an id. When two ids would share one, the hash keeps them apart.
const slug = id => {
  const name = String(id).replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  return name === id ? name : name + '-' + createHash('sha256').update(String(id)).digest('hex').slice(0, 6)
}

const digests = new Map()
function digest(file) {
  const s = fs.statSync(file), key = s.ino + '-' + s.size + '-' + s.mtimeMs
  const known = digests.get(file)
  if (known?.key === key) return known
  const next = {key, mtime: s.mtimeMs, hash: createHash('sha256').update(fs.readFileSync(file)).digest('hex')}
  digests.set(file, next)
  return next
}
// One fingerprint for all of a subject's files, or null while one is being written.
function fingerprint(files) {
  try {
    const all = files.map(digest)
    if (!all.length || Date.now() - Math.max(...all.map(d => d.mtime)) < 1000) return null
    const sum = () => createHash('sha256').update(all.map(d => d.hash).join('')).digest('hex')
    return all.length > 1 ? sum() : all[0].alone ||= sum() // most have one file, and this is asked of all of them every few seconds
  } catch (e) {
    if (['ENOENT', 'EACCES', 'EBUSY'].includes(e.code)) return null
    throw e
  }
}

// Older records keep the first part of a fingerprint only.
const same = (a, b) => !!a && !!b && (a.startsWith(b) || b.startsWith(a))

function move(record, status, action, extra = {}) {
  const at = new Date().toISOString(), revision = (record.revision || 0) + 1, next = {...record, ...extra}
  return {...next, status, revision, updatedAt: at,
    history: [...(record.history || []), {at, action, status, revision, ...(status === APPROVED && {approvedBy: next.approvedBy, digest: next.digest})}]}
}

// Notes from before they had a number and a state. A note counted as open while
// its subject was in the queue. Everything that was in it stays in it.
function readNotes(all) {
  for (const record of Object.values(all)) {
    if (!record.notes?.length || record.notes.every(n => n.number)) { record.notes ||= []; continue }
    const open = [QUEUED, WORKING, 'Changes requested'].includes(record.status)
    let top = Math.max(0, ...record.notes.map(n => n.number || 0))
    record.notes = record.notes.map(n => n.number ? n : {...n, number: ++top, at: n.at || n.createdAt || record.updatedAt, by: n.by || config().reviewer,
      ...(open ? {state: 'Open'} : {state: 'Fixed', fixed: {by: config().lead, at: record.readyAt || record.updatedAt, why: 'A new version came in after this note'}})})
    record.lastNote = top
  }
  return all
}

// Keep the version that was sent back, so the next one can be compared with it.
function keepBefore(subject) {
  const folder = path.join(before, slug(subject.id))
  fs.rmSync(folder, {recursive: true, force: true})
  if (subject.type !== 'asset' || subject.files.reduce((n, f) => n + fs.statSync(f).size, 0) > 300e6) return
  fs.mkdirSync(folder, {recursive: true})
  subject.files.forEach((file, i) => fs.copyFileSync(file, path.join(folder, i + path.extname(file).toLowerCase())))
}
export function beforeFile(id, index) {
  const folder = path.join(before, slug(id))
  if (!/^\d+$/.test(index) || !fs.existsSync(folder)) return null
  const name = fs.readdirSync(folder).find(n => n.startsWith(index + '.'))
  return name ? path.join(folder, name) : null
}
// An approval puts the version before away. It is kept for a while, because an approval can be taken back.
const ASIDE = 20
function putAside(id) {
  const from = path.join(before, slug(id)), to = path.join(aside, slug(id))
  fs.rmSync(to, {recursive: true, force: true})
  if (!fs.existsSync(from)) return
  fs.mkdirSync(aside, {recursive: true})
  fs.renameSync(from, to)
  fs.utimesSync(to, new Date(), new Date())
  const old = fs.readdirSync(aside).map(name => ({name, at: fs.statSync(path.join(aside, name)).mtimeMs})).sort((a, b) => b.at - a.at).slice(ASIDE)
  for (const {name} of old) fs.rmSync(path.join(aside, name), {recursive: true, force: true})
}
function bringBack(id) {
  const from = path.join(aside, slug(id)), to = path.join(before, slug(id))
  if (!fs.existsSync(from)) return
  fs.rmSync(to, {recursive: true, force: true})
  fs.mkdirSync(before, {recursive: true})
  fs.renameSync(from, to)
}
const beforeList = id => {
  const folder = path.join(before, slug(id))
  if (!fs.existsSync(folder)) return undefined
  return fs.readdirSync(folder).sort((a, b) => parseInt(a) - parseInt(b))
    .map(name => '/before/' + encodeURIComponent(id) + '/' + parseInt(name) + path.extname(name) + '?v=' + Math.round(fs.statSync(path.join(folder, name)).ctimeMs).toString(36))
}

const read = () => readNotes(readJson(store(), {}))
function save(all, names) {
  writeJson(store(), all)
  writeNotes(all, names)
}

// While its brief runs, new files are half-done work. They count once the agent is
// finished; without any, or with a note that came in meanwhile, it goes back in the queue.
function working(record, now) {
  const {brief, startedAt, changed, ...rest} = record, fresh = !same(record.digest, now)
  if (readBrief(brief)?.status === 'running') return fresh ? {...record, digest: now, changed: true} : null
  const open = record.notes.filter(n => n.state === 'Open')
  const back = changed || fresh ? open.some(n => n.at > startedAt) : open.length > 0
  return move({...rest, digest: now, approvedBy: undefined}, back ? QUEUED : arrival(), back ? 'sent back' : 'new file')
}

// Bring every record in line with the files on disk.
export function refresh() {
  const all = read(), list = subjects()
  let changed = false
  for (const [id, subject] of list) {
    const record = all[id], now = fingerprint(subject.files)
    if (!now) continue
    let next
    if (!record) { if (subject.type !== 'mockup' || config().mockupsWait) next = move({notes: [], digest: now}, arrival(), 'added') }
    else if (record.status === WORKING && record.brief) next = working(record, now)
    else if (!same(record.digest, now)) next = move({...record, digest: now, approvedBy: undefined}, arrival(), 'new file')
    if (next) { all[id] = next; changed = true }
  }
  if (changed || !fs.existsSync(notesFile)) save(all, list)
  return {all, list}
}

export function reviews() {
  const {all, list} = refresh(), sentBack = new Set(fs.existsSync(before) ? fs.readdirSync(before) : [])
  const out = {}
  for (const [id, record] of Object.entries(all)) {
    if (!list.has(id) && !record.notes.length) continue
    const {history, ...rest} = record
    out[id] = {...rest, name: list.get(id)?.name || id, type: list.get(id)?.type || 'gone', url: list.get(id)?.url || null, picture: list.get(id)?.picture, before: sentBack.has(slug(id)) ? beforeList(id) : undefined}
  }
  return out
}

const point = (value, n) => Array.isArray(value) && value.length === n && value.every(Number.isFinite)
const tools = new Set(['pin', 'box', 'arrow', 'pen'])
function cleanMarks(marks) {
  if (!Array.isArray(marks)) return undefined
  const out = marks.slice(0, 60).filter(m => tools.has(m?.tool) && Array.isArray(m.points) && m.points.length && m.points.length <= 2000 && m.points.every(p => point(p, 2)))
    .map(m => ({tool: m.tool, points: m.points.map(p => p.map(n => Math.round(n * 1e4) / 1e4)), ...(m.on && {on: text(m.on, 240)})}))
  return out.length ? out : undefined
}

function saveShot(id, number, data) {
  if (!data) return undefined
  const match = typeof data === 'string' && data.match(/^data:image\/(jpeg|png);base64,([a-z0-9+/=]+)$/i)
  need(match, 'The picture of the marks could not be read')
  const bytes = Buffer.from(match[2], 'base64')
  need(match[1].toLowerCase() === 'png' ? bytes.readUInt32BE(0) === 0x89504e47 : bytes.readUInt16BE(0) === 0xffd8, 'The picture of the marks could not be read')
  const file = path.join(shots, slug(id) + '-' + number + (match[1].toLowerCase() === 'png' ? '.png' : '.jpg'))
  fs.mkdirSync(shots, {recursive: true})
  write(file, bytes)
  return rel(file)
}

function newNote(id, record, body) {
  const words = text(body.text, 6000)
  need(words, 'Write what should change')
  const key = text(body.key, 60), number = Math.max(0, ...record.notes.map(n => n.number), record.lastNote || 0) + 1
  const note = {number, text: words, state: 'Open', by: text(body.by, 60) || config().reviewer, at: new Date().toISOString()}
  if (key) note.key = key
  if (text(body.file)) note.file = text(body.file, 60)
  if (point(body.view?.position, 3) && point(body.view?.target, 3)) note.view = {position: body.view.position, target: body.view.target}
  if (point(body.pin?.point, 3)) note.pin = {point: body.pin.point, ...(text(body.pin.part) && {part: text(body.pin.part)})}
  if (body.screen && typeof body.screen === 'object' && JSON.stringify(body.screen).length < 8000) note.screen = body.screen
  note.marks = cleanMarks(body.marks)
  note.shot = saveShot(id, number, body.shot)
  return note
}

// An approval is for what was on the screen. The page says which files it drew: `files` has the version in
// each one's address, `digest` stands for a page with all that belongs to it. `now` is what is on the disk.
function sameAsSeen(subject, record, now, {files, digest: seen}) {
  need(subject.files.every(f => fs.existsSync(f)), 'The file is not there any more', 404)
  need(now, 'It is being written right now. Look at it again in a moment.', 409)
  const changed = files !== undefined && (!Array.isArray(files) || files.length !== subject.files.length || subject.files.some((f, i) => stamp(f) !== files[i]))
    || seen !== undefined && !(typeof seen === 'string' && same(now, seen))
  need(!changed && same(record.digest, now), 'It changed after you looked at it. Look at it again.', 409)
}
const AS_IS = 'Approved as it is'

export function act(id, body) {
  const {all, list} = refresh(), next = change(all, list, id, body)
  save(all, list)
  return next
}

// One change to one record of `all`. Whoever calls it saves.
function change(all, list, id, body) {
  const subject = list.get(id)
  // A mockup nobody has to look at gets its record with the first note.
  const record = all[id] || (subject && {notes: [], digest: fingerprint(subject.files), status: arrival(), revision: 0})
  need(record, 'Nothing here is called ' + id, 404)
  if (body.action === 'approve' && subject) sameAsSeen(subject, record, fingerprint(subject.files), body)
  if (body.revision !== undefined && body.revision !== record.revision) throw new HubError(409, 'Someone changed this first. Nothing was saved. Try again.')
  const note = body.note === undefined ? null : record.notes.find(n => n.number === Number(body.note))
  const noted = next => ({...record, revision: record.revision + 1, updatedAt: new Date().toISOString(), notes: record.notes.map(n => n === note ? next : n)})
  const ofNote = () => need(note, 'That note is not here any more', 404)
  let next
  switch (body.action) {
    case 'note': {
      need(subject, 'The file is not there any more', 404)
      // Sent once more because the answer got lost on the way: it is here already.
      if (text(body.key, 60) && record.notes.some(n => n.key === text(body.key, 60) && n.text === text(body.text, 6000) && JSON.stringify(n.marks) === JSON.stringify(cleanMarks(body.marks)))) { next = record; break }
      const added = newNote(id, record, body)
      const withNote = {...record, notes: [...record.notes, added], lastNote: added.number}
      if (record.status === WORKING || record.status === QUEUED) next = {...withNote, revision: record.revision + 1, updatedAt: added.at}
      else { keepBefore(subject); next = move({...withNote, approvedBy: undefined}, QUEUED, 'sent back') }
      break
    }
    case 'edit': ofNote(); need(text(body.text, 6000), 'Write what should change'); next = noted({...note, text: text(body.text, 6000), editedAt: new Date().toISOString()}); break
    case 'fix':
      ofNote(); need(note.state === 'Open', 'Note ' + note.number + ' is already marked fixed', 409); need(text(body.why, 2000), 'Say what was fixed')
      next = noted({...note, state: 'Fixed', fixed: {by: text(body.by, 60) || config().reviewer, at: new Date().toISOString(), why: text(body.why, 2000)}}); break
    case 'reopen': {
      ofNote(); need(note.state === 'Fixed', 'Note ' + note.number + ' is already open', 409)
      const {fixed, ...rest} = note
      next = noted({...rest, state: 'Open', reopened: (note.reopened || 0) + 1, text: text(body.text, 6000) ? note.text + '\n\nStill wrong: ' + text(body.text, 6000) : note.text, lastFix: fixed})
      if (subject && [READY, AUDIT, APPROVED].includes(record.status)) { keepBefore(subject); next = move({...next, approvedBy: undefined}, QUEUED, 'sent back') }
      break
    }
    case 'delete':
      ofNote()
      if (note.shot && path.dirname(path.resolve(root, note.shot)) === shots) fs.rmSync(path.resolve(root, note.shot), {force: true})
      next = {...noted(note), notes: record.notes.filter(n => n !== note)}
      break
    case 'start': need([QUEUED, WORKING].includes(record.status), 'Only something in the queue can be started', 409); next = move(record, WORKING, 'started', body.brief ? {brief: body.brief, startedAt: new Date().toISOString(), changed: undefined} : {}); break
    case 'ready': need(record.status !== APPROVED, 'It is already approved', 409); next = move(record, READY, 'ready'); break
    case 'approve': {
      need(subject, 'The file is not there any more', 404)
      need([READY, AUDIT].includes(record.status), 'Approve works once a file is ready for review', 409)
      const by = text(body.by, 60) || config().reviewer, at = new Date().toISOString()
      next = move({...record, notes: record.notes.map(n => n.state === 'Open' ? {...n, state: 'Fixed', fixed: {by, at, why: AS_IS}} : n)}, APPROVED, 'approved', {approvedBy: by, approvedAt: at})
      putAside(id)
      break
    }
    // An approval by mistake: everything stands as it did before it.
    case 'undo': {
      need(record.status === APPROVED, 'It is not approved any more', 409)
      const stood = (record.history || []).findLast(h => h.status !== APPROVED)?.status
      const notes = record.notes.map(n => { if (n.fixed?.why !== AS_IS || n.fixed.at !== record.approvedAt) return n; const {fixed, ...rest} = n; return {...rest, state: 'Open'} })
      next = move({...record, notes, approvedBy: undefined, approvedAt: undefined}, stood === AUDIT ? AUDIT : READY, 'taken back')
      bringBack(id)
      break
    }
    default: throw new HubError(400, 'Unknown review action')
  }
  return all[id] = next
}

// Approve several at once, or take that back (`undo` on an item). Anything that changed meanwhile is left alone and named.
export function approveMany(items, by) {
  need(Array.isArray(items) && items.length && items.length <= 2000, 'Choose what to approve')
  const {all, list} = refresh(), left = []
  for (const {id, revision, files, digest, undo} of items) {
    try { change(all, list, id, undo ? {action: 'undo', revision} : {action: 'approve', revision, files, digest, by}) } catch (e) { if (!(e instanceof HubError)) throw e; left.push({id, reason: e.message}) }
  }
  if (left.length < items.length) save(all, list)
  return {approved: items.length - left.length, left}
}

// Planning/feedback/notes.md: the same notes as plain text for agents.
const day = at => at?.slice(0, 10) || ''
function describe(note) {
  const facts = []
  if (note.file && note.file !== 'File') facts.push('on ' + note.file)
  if (note.pin?.part) facts.push('part ' + note.pin.part)
  if (note.pin) facts.push('at ' + note.pin.point.map(n => n.toFixed(3)).join(', '))
  if (note.view) facts.push('seen from ' + note.view.position.map(n => n.toFixed(2)).join(', ') + ' toward ' + note.view.target.map(n => n.toFixed(2)).join(', '))
  // The screen in words, then what it was showing, for whoever has to open it the same way.
  if (note.screen) {
    const {label, device, ...rest} = note.screen
    facts.push([label, device].filter(Boolean).join(' on ') || 'the screen', ...(Object.keys(rest).length ? ['shown as ' + JSON.stringify(rest)] : []))
  }
  for (const m of note.marks || []) if (m.on) facts.push('marked ' + m.on)
  return `- Note ${note.number}, ${day(note.at)}, ${note.by}: "${note.text.replace(/\s+/g, ' ')}"`
    + (facts.length ? `\n  - Where: ${facts.join('; ')}` : '')
    + (note.shot ? `\n  - Picture with the marks: \`${note.shot}\`` : '')
    + (note.reopened ? `\n  - Sent back again ${note.reopened === 1 ? 'once' : note.reopened + ' times'}. The last fix that did not hold: ${note.lastFix?.why || 'not recorded'}` : '')
    + (note.fixed ? `\n  - Fixed ${day(note.fixed.at)} by ${note.fixed.by}: ${note.fixed.why.replace(/\s+/g, ' ')}` : '')
}
function writeNotes(all, list) {
  const out = ['# Every note from review', '', 'Written by the hub from `' + config().reviews + '`. Do not edit it by hand. The rules drawn from these notes are in `' + config().rules + '`.']
  const group = (title, state) => {
    const lines = Object.entries(all).filter(([, r]) => r.notes.some(n => n.state === state))
      .sort(([, a], [, b]) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .flatMap(([id, r]) => ['', `### ${list?.get(id)?.name || id} (\`${id}\`, ${r.status})`, '', ...r.notes.filter(n => n.state === state).map(describe)])
    out.push('', '## ' + title, ...(lines.length ? lines : ['', 'None.']))
  }
  group('Open', 'Open')
  group('Fixed', 'Fixed')
  const body = out.join('\n') + '\n'
  if (!fs.existsSync(notesFile) || fs.readFileSync(notesFile, 'utf8') !== body) write(notesFile, body)
}
