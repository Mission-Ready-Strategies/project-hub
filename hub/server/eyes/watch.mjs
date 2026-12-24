// Finds every picture a tool handed to a Claude Code agent: a file it read, a screenshot, a page in a browser. Claude writes each
// session and each agent it starts to a file that keeps growing, and those are read on from where the last look ended.
import fs from 'node:fs'
import path from 'node:path'
import {here, list} from '../claude-runs.mjs'
import {root} from '../config.mjs'
import {readEnd} from '../files.mjs'
import {isKept, keep} from './pictures.mjs'

export const hours = 3 // how far back it looks
const mostEvents = 1500, mostTools = 500
const furthest = 64 * 2 ** 20, part = 2 ** 20 // some sessions are over a gigabyte, so only their end is read, a part at a time

const real = folder => { try { return fs.realpathSync.native(folder) } catch { return null } }
const sessionFile = session => path.join(here, session + '.jsonl')
function firstPart(file) {
  const bytes = Buffer.alloc(256 * 1024), fd = fs.openSync(file, 'r')
  try { return bytes.toString('utf8', 0, fs.readSync(fd, bytes, 0, bytes.length, 0)) } finally { fs.closeSync(fd) }
}
// Claude names its folder after the project's, with a dash for every other sign, so "my-app" and "my.app" share one. What the
// session wrote down about where it was opened tells them apart.
const opened = new Map()
function openedHere(session) {
  if (!opened.has(session)) {
    let folder
    try { folder = firstPart(sessionFile(session)).match(/"cwd":("(?:[^"\\]|\\.)*")/)?.[1] } catch { return false }
    if (!folder) return false // it wrote nothing yet
    opened.set(session, real(JSON.parse(folder)) === real(root))
  }
  return opened.get(session)
}

// The name its owner gave the session, which Claude writes down again and again.
export function sessionName(session) {
  try {
    const line = readEnd(sessionFile(session), 128 * 1024).lines.findLast(l => l.includes('"type":"custom-title"'))
    if (line) return JSON.parse(line).customTitle
  } catch { /* It is gone, or half written. */ }
  return 'Session ' + session.slice(0, 8)
}
function agentName(file) {
  try { return JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, '.meta.json'), 'utf8')).description || 'An agent with no name' } catch { return 'An agent with no name' }
}

// Newest first, so what an agent looks at now shows before what it saw hours ago.
async function written(since) {
  const files = list(here).flatMap(name => name.endsWith('.jsonl') ? [{file: path.join(here, name), session: name.slice(0, -6)}]
    : list(path.join(here, name, 'subagents')).filter(f => /^agent-\w+\.jsonl$/.test(f)).map(f => ({file: path.join(here, name, 'subagents', f), session: name, run: true})))
  const found = []
  for (const f of files) {
    const s = await fs.promises.stat(f.file).catch(() => null)
    if (s?.mtimeMs >= since) found.push({...f, size: s.size, at: s.mtimeMs})
  }
  return found.sort((a, b) => b.at - a.at)
}

const events = new Map(), sources = new Map()
function labelOf(input = {}) {
  const said = ['file_path', 'path', 'url', 'action', 'command'].map(key => input[key]).find(value => typeof value === 'string') || ''
  return (said.startsWith(root + path.sep) ? said.slice(root.length + 1) : said).slice(0, 300)
}
function take(source, line, since) {
  if (!line.includes('"type":"assistant"') && !line.includes('"type":"image"')) return
  let entry
  try { entry = JSON.parse(line) } catch { return }
  const content = entry.message?.content, at = Date.parse(entry.timestamp)
  if (!Array.isArray(content)) return
  for (const block of content) {
    const words = entry.type === 'assistant' && (block.text || block.thinking)?.trim()
    if (words) source.words = words.slice(-900)
    if (block.type === 'tool_use') {
      source.tools.set(block.id, {tool: block.name, label: labelOf(block.input)})
      if (source.tools.size > mostTools) source.tools.delete(source.tools.keys().next().value)
    }
    if (block.type !== 'tool_result' || !Array.isArray(block.content) || !(at >= since)) continue
    for (const [n, picture] of block.content.entries()) {
      if (picture.type !== 'image' || picture.source?.type !== 'base64') continue
      const image = keep(picture.source.data, picture.source.media_type, at)
      if (image) events.set(`${entry.uuid}-${n}`, {id: `${entry.uuid}-${n}`, at, image, session: source.session, agent: source.agent, words: source.words, ...source.tools.get(block.tool_use_id)})
    }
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
      for (const line of lines) take(source, line, since)
    }
  } finally { await file.close() }
}

// One look at everything that was written since the last one. It stops as soon as `wanted` says no, and goes on from there later.
export async function look(wanted) {
  const since = Date.now() - hours * 36e5
  for (const {file, session, run, size} of await written(since)) {
    if (!wanted()) return
    if (!openedHere(session)) continue
    if (!sources.has(file)) {
      const from = Math.max(0, size - furthest)
      sources.set(file, {file, session, agent: run ? agentName(file) : 'The session itself', from, cut: from > 0, rest: [], tools: new Map(), words: ''})
    }
    if (size > sources.get(file).from) await readOn(sources.get(file), size, since, wanted)
  }
}
// Newest first, without the ones whose picture had to make room.
export function seen() {
  const all = [...events.values()].filter(e => isKept(e.image)).sort((a, b) => b.at - a.at).slice(0, mostEvents)
  if (all.length < events.size) { events.clear(); for (const e of all) events.set(e.id, e) }
  return all
}
