// Finds every picture a tool handed to an agent of this project: a file it read, a screenshot, a page in a browser. Claude and
// Codex write each session to a file that keeps growing, and those are read on from where the last look ended.
import fs from 'node:fs'
import path from 'node:path'
import {above, here, list} from '../claude-runs.mjs'
import {root} from '../config.mjs'
import {readEnd} from '../files.mjs'
import {recent} from '../usage.mjs'
import {isKept, keep, oldest} from './pictures.mjs'

export const hours = 3 // how far back it looks
const mostEvents = 1500, mostTools = 500
const furthest = 64 * 2 ** 20, part = 2 ** 20 // some sessions are over a gigabyte, so only their end is read, a part at a time

const real = folder => { try { return fs.realpathSync.native(folder) } catch { return null } }
const within = (folder, at) => at === folder || at.startsWith(folder + path.sep)
function piece(file, start, length) {
  const bytes = Buffer.alloc(length), fd = fs.openSync(file, 'r')
  try { return bytes.toString('utf8', 0, fs.readSync(fd, bytes, 0, length, start)) } finally { fs.closeSync(fd) }
}
// Agents work in copies of the project too, which git keeps a list of.
let copies = {at: 0, folders: []}
function places() {
  if (Date.now() - copies.at < 60e3) return copies.folders
  const book = path.join(root, '.git/worktrees')
  const folders = list(book).map(name => { try { return path.dirname(fs.readFileSync(path.join(book, name, 'gitdir'), 'utf8').trim()) } catch { return '' } })
  copies = {at: Date.now(), folders: [root, ...folders.filter(Boolean).flatMap(f => [f, real(f) || f])]}
  return copies.folders
}
const ours = folder => places().some(place => within(place, folder))
// A folder beside this project is another project, and its pictures stay out.
const parent = path.dirname(root)
const elsewhere = at => typeof at === 'string' && at !== parent && within(parent, at) && !ours(at)

// Claude names its folder after the project's, with a dash for every other sign, so "my-app" and "my.app" share one. What the
// session wrote down about where it was opened tells them apart. One opened in the folder above counts once it worked in here.
const known = new Set()
const folders = text => [...text.matchAll(/"cwd":("(?:[^"\\]|\\.)*")/g)].map(m => { try { return JSON.parse(m[1]) } catch { return '' } })
function isOurs({file, session, home, size}) {
  if (known.has(session)) return true
  try {
    const first = folders(piece(file, 0, 256 * 1024))
    const yes = home === here ? !!first[0] && real(first[0]) === real(root) : first.some(ours) || folders(piece(file, Math.max(0, size - 2 ** 22), 2 ** 22)).some(ours)
    if (yes) known.add(session)
    return yes
  } catch { return false }
}

// The name its owner gave the session, which Claude writes down again and again.
export function sessionName(session) {
  if (session === 'codex') return 'Astra'
  for (const home of [here, above]) try {
    const line = readEnd(path.join(home, session + '.jsonl'), 128 * 1024).lines.findLast(l => l.includes('"type":"custom-title"'))
    if (line) return JSON.parse(line).customTitle
  } catch { /* It is gone, or half written. */ }
  return 'Session ' + session.slice(0, 8)
}
function describedAs(file) {
  try { return JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, '.meta.json'), 'utf8')).description || 'An agent with no name' } catch { return 'An agent with no name' }
}

// Newest first, so what an agent looks at now shows before what it saw hours ago.
async function written(since) {
  const files = [here, above].flatMap(home => list(home).flatMap(name => name.endsWith('.jsonl') ? [{file: path.join(home, name), session: name.slice(0, -6), home}]
    : list(path.join(home, name, 'subagents')).filter(f => /^agent-\w+\.jsonl$/.test(f)).map(f => ({file: path.join(home, name, 'subagents', f), session: name, home, run: f.slice(6, -6)}))))
  const found = []
  for (const f of files) {
    const s = await fs.promises.stat(f.file).catch(() => null)
    if (s?.mtimeMs >= since) found.push({...f, size: s.size, at: s.mtimeMs})
  }
  for (const {file, size, mtime} of recent(2)) if (mtime >= since) found.push({file, size, at: mtime, session: 'codex', codex: true})
  return found.sort((a, b) => b.at - a.at)
}

const events = new Map(), sources = new Map()
function labelOf(input = {}) {
  const said = ['file_path', 'path', 'url', 'action', 'command'].map(key => input[key]).find(value => typeof value === 'string') || ''
  return (said.startsWith(root + path.sep) ? said.slice(root.length + 1) : said).slice(0, 300)
}
function remember(source, id, tool, ...labels) {
  source.tools.set(id, {tool, labels})
  if (source.tools.size > mostTools) source.tools.delete(source.tools.keys().next().value)
}
// `n` is which picture of the call it is, so with as many names as pictures each has its own.
function saw(source, id, at, data, type, call, n, count) {
  const from = source.tools.get(call), label = from && (from.labels.length === count ? from.labels[n] : from.labels.length === 1 ? from.labels[0] : '')
  if (elsewhere(label)) return
  const image = keep(data, type, at)
  if (image) events.set(id, {id, at, image, session: source.session, agent: source.agent, who: source.who, words: source.words, tool: from?.tool, label})
}
function takeClaude(source, line, since) {
  if (!line.includes('"type":"assistant"') && !line.includes('"type":"image"')) return
  let entry
  try { entry = JSON.parse(line) } catch { return }
  const content = entry.message?.content, at = Date.parse(entry.timestamp)
  if (!Array.isArray(content) || elsewhere(entry.cwd)) return
  for (const block of content) {
    const words = entry.type === 'assistant' && (block.text || block.thinking)?.trim()
    if (words) source.words = words.slice(-900)
    if (block.type === 'tool_use') remember(source, block.id, block.name, labelOf(block.input))
    if (block.type !== 'tool_result' || !Array.isArray(block.content) || !(at >= since)) continue
    for (const [n, picture] of block.content.entries()) if (picture.type === 'image' && picture.source?.type === 'base64')
      saw(source, `${entry.uuid}-${n}`, at, picture.source.data, picture.source.media_type, block.tool_use_id, 0, 1)
  }
}
// Codex writes its tools as small programs, so the name of a picture is looked for in there.
function takeCodex(source, line, since) {
  if (!line.includes('"response_item"')) return
  let entry
  try { entry = JSON.parse(line) } catch { return }
  const p = entry.payload, at = Date.parse(entry.timestamp)
  if (p?.type === 'message' && p.role === 'assistant') source.words = (p.content || []).map(c => c.text || '').join(' ').trim().slice(-900) || source.words
  if (/_call$/.test(p?.type || '') && p.call_id) remember(source, p.call_id, '', ...String(p.input || p.arguments || '').match(/[\w./~-]+\.(?:png|jpe?g|webp|gif)\b/gi) || [])
  if (!/_output$/.test(p?.type || '') || !Array.isArray(p.output) || !(at >= since)) return
  const pictures = p.output.filter(o => o.type === 'input_image')
  for (const [n, picture] of pictures.entries()) {
    const start = String(picture.image_url).slice(0, 40).match(/^data:(image\/\w+);base64,/)
    if (start) saw(source, `${p.call_id}-${n}`, at, picture.image_url.slice(start[0].length), start[1], p.call_id, n, pictures.length)
  }
}
async function readOn(source, size, since, wanted) {
  const file = await fs.promises.open(source.file)
  try {
    while (source.from < size && wanted()) {
      const {bytesRead, buffer} = await file.read(Buffer.allocUnsafe(Math.min(part, size - source.from)), 0, null, source.from)
      if (!bytesRead) return
      source.from += bytesRead
      const data = buffer.subarray(0, bytesRead), end = data.lastIndexOf(10)
      if (end < 0) { source.rest.push(data); continue }
      const lines = Buffer.concat([...source.rest, data.subarray(0, end)]).toString('utf8').split('\n')
      source.rest = [data.subarray(end + 1)]
      if (source.cut) lines.shift() // it began in the middle of a line
      source.cut = false
      for (const line of lines) source.take(source, line, since)
    }
  } finally { await file.close() }
}

// Codex says in its first line where it works. `names` are what the project calls its agents, by run, by thread and by folder.
const others = new Set()
function sourceOf(f, names) {
  if (sources.has(f.file)) return sources.get(f.file)
  if (others.has(f.file)) return null
  let agent, who = 'Claude'
  if (f.codex) {
    const head = piece(f.file, 0, 16 * 1024), cwd = folders(head)[0], thread = head.match(/"id":"([\w-]{36})"/)?.[1]
    if (!cwd) return null // it wrote nothing yet
    if (!ours(cwd)) { others.add(f.file); return null }
    agent = names.threads?.[thread] || names.ids?.[path.basename(cwd)] || path.basename(cwd)
    who = 'Astra'
  } else {
    if (!isOurs(f)) return null
    agent = f.run ? names.runs?.[f.run] || describedAs(f.file) : sessionName(f.session)
  }
  const from = Math.max(0, f.size - furthest)
  const source = {file: f.file, session: f.session, agent, who, from, cut: from > 0, rest: [], tools: new Map(), words: '', take: f.codex ? takeCodex : takeClaude}
  sources.set(f.file, source)
  return source
}
// One look at everything that was written since the last one. It stops as soon as `wanted` says no, and goes on from there later.
export async function look(wanted, names = {}) {
  const since = Date.now() - hours * 36e5
  for (const f of await written(since)) {
    if (!wanted() || f.at < oldest()) return
    const source = sourceOf(f, names)
    if (source && f.size > source.from) await readOn(source, f.size, since, wanted)
  }
}
// Newest first, without the ones whose picture had to make room.
export function seen() {
  const all = [...events.values()].filter(e => isKept(e.image)).sort((a, b) => b.at - a.at).slice(0, mostEvents)
  if (all.length < events.size) { events.clear(); for (const e of all) events.set(e.id, e) }
  return all
}
