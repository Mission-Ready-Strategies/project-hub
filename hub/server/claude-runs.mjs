// Agents a Claude Code session starts by itself. Claude keeps a facts file and a
// work file for each one, in a folder named after where the session was opened, so
// nobody has to write anything down and what is shown as running really is.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {root} from './config.mjs'
import {readEnd} from './files.mjs'

const QUIET = 30 * 60e3 // a run that wrote nothing for this long has stopped
const shape = /^a[0-9a-f]{12,40}$/
const home = at => path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects', at.replace(/[^A-Za-z0-9]/g, '-'))
// Sessions opened in the folder above work on other projects too. Theirs count
// only when this project wrote down one of their runs.
export const here = home(root)
const above = home(path.dirname(root))

export const list = folder => { try { return fs.readdirSync(folder) } catch { return [] } }
const found = new Map()
function folderOf(run) {
  if (!shape.test(run || '')) return null
  if (!found.has(run)) for (const at of [here, above]) for (const session of list(at)) {
    const folder = path.join(at, session, 'subagents')
    if (fs.existsSync(path.join(folder, 'agent-' + run + '.meta.json'))) found.set(run, folder)
  }
  return found.get(run) || null
}

// "claude-opus-4-5" reads "Opus 4.5".
const model = id => String(id || '').replace(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/, (all, name, big, small) => name[0].toUpperCase() + name.slice(1) + ' ' + big + (small ? '.' + small : ''))

// Words for a list row: no Markdown marks and no link targets.
const plain = words => words.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').trim()

// The newest thing it said in its own words.
function said(file) {
  for (const line of readEnd(file, 200 * 1024).lines.reverse()) {
    if (!line.includes('"assistant"')) continue
    try {
      const words = [].concat(JSON.parse(line).message?.content || []).find(c => c.type === 'text' && c.text?.trim())
      if (words) return plain(words.text).slice(0, 1200)
    } catch {}
  }
  return null
}

const cache = new Map()
function read(folder, run) {
  const facts = path.join(folder, 'agent-' + run + '.meta.json'), work = path.join(folder, 'agent-' + run + '.jsonl')
  const f = fs.statSync(facts, {throwIfNoEntry: false}), w = fs.statSync(work, {throwIfNoEntry: false})
  if (!f || !w) return null
  const key = f.mtimeMs + '-' + w.mtimeMs
  let known = cache.get(run)
  if (known?.key !== key) {
    let meta
    try { meta = JSON.parse(fs.readFileSync(facts, 'utf8')) } catch { return known || null }
    known = {key, run, name: String(meta.description || 'An agent with no name'), model: model(meta.model), effort: meta.effort || '', finished: !!meta.finished,
      deep: meta.spawnDepth > 1, started: w.birthtimeMs || w.ctimeMs, seen: w.mtimeMs, latest: null, work}
    cache.set(run, known)
  }
  return {...known, live: !known.finished && Date.now() - known.seen < QUIET}
}
// One run by its id, or null.
export function claudeRun(run) {
  const folder = folderOf(run)
  return folder && read(folder, run)
}
export const claudeSaid = run => {
  const known = cache.get(run.run)
  if (known && known.said === undefined) known.said = said(run.work)
  return known?.said || null
}

// Every run of this project from the last day that is not in `known`.
export function claudeRuns(known) {
  const folders = new Set(list(here).map(session => path.join(here, session, 'subagents')))
  for (const run of known) { const folder = folderOf(run); if (folder) folders.add(folder) }
  const out = []
  for (const folder of folders) for (const name of list(folder)) {
    const run = name.match(/^agent-(\w+)\.meta\.json$/)?.[1]
    if (!run || known.has(run) || !shape.test(run)) continue
    const r = read(folder, run)
    if (!r || r.deep || !r.live && Date.now() - r.seen > 864e5) continue
    out.push({id: 'run-' + run, run, source: 'session', agent: 'claude', who: 'Claude', name: r.name, model: r.model, effort: r.effort,
      status: r.live ? 'running' : r.finished ? 'done' : 'stopped', started: r.started, ended: r.live ? null : r.seen, seen: r.seen, latest: claudeSaid(r), tail: null})
  }
  return out
}
