// The agent queue. The hub starts queued briefs while the queue is on, up to the
// limit, and never two in the same lane. Each run is its own process
// (tools/run-agent.mjs), so restarting the hub never stops an agent.
import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {config, local, root} from './config.mjs'
import {alive, HubError, inside, need, readJson, rel, text, writeJson, booted} from './files.mjs'
import {briefFile, briefRevision, briefs, makeBrief, makers, readBrief, setBrief} from './briefs.mjs'
import {act, reviews} from './reviews.mjs'
import {codexSessions, usage} from './usage.mjs'

const runs = path.join(local, 'runs'), others = path.join(local, 'agents'), stateFile = path.join(local, 'queue.json')
const runFile = id => path.join(runs, id + '.json')
const reports = path.join(root, 'Planning/reports')

const queue = () => ({on: false, limit: null, ...readJson(stateFile, {})})
const limit = () => queue().limit || config().agents.limit

function tail(file, bytes = 48 * 1024, lines = 60) {
  const s = fs.statSync(file, {throwIfNoEntry: false})
  if (!s?.isFile()) return null
  const start = Math.max(0, s.size - bytes), buffer = Buffer.alloc(s.size - start), fd = fs.openSync(file, 'r')
  try { fs.readSync(fd, buffer, 0, buffer.length, start) } finally { fs.closeSync(fd) }
  const all = buffer.toString('utf8').split('\n')
  if (start) all.shift()
  while (all.length && !all.at(-1).trim()) all.pop()
  return {lines: all.slice(-lines).map(l => l.length > 500 ? l.slice(0, 500) + '…' : l), updated: s.mtimeMs}
}

// A run counts as running only while its process lives and started after this computer did.
const live = run => run?.status === 'running' && alive(run.pid) && run.started > booted

// How long past runs like this one took: the middle one, and the range most fell in.
function history() {
  const file = path.join(runs, 'history.jsonl')
  if (!fs.existsSync(file)) return []
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)] } catch { return [] } })
}
function usual(past, brief) {
  const same = past.filter(r => r.status === 'done' && r.agent === brief.agent)
  const close = same.filter(r => brief.lane && r.lane === brief.lane)
  const list = (close.length >= 4 ? close : same).map(r => r.seconds).sort((a, b) => a - b)
  if (list.length < 4) return null
  const at = p => list[Math.min(list.length - 1, Math.floor(p * list.length))]
  return {low: at(.15), middle: at(.5), high: at(.85), from: list.length}
}

function link(file) {
  if (!file || !fs.existsSync(file)) return null
  return {file: rel(file), url: '/api/agents/file?path=' + encodeURIComponent(rel(file))}
}
const runner = agent => config().agents[agent]

function fromBrief(brief, past) {
  const run = readJson(runFile(brief.id), null), running = live(run)
  const log = path.join(runs, brief.id + '.log'), end = run ? tail(log) : null
  return {
    id: brief.id, source: 'brief', name: brief.title, who: makers[brief.agent], agent: brief.agent, model: run?.model || brief.model || runner(brief.agent).model,
    effort: brief.effort || runner(brief.agent).effort, lane: brief.lane, asset: brief.asset, status: brief.status, priority: brief.priority, body: brief.body, revision: briefRevision(brief),
    started: run?.started || null, ended: running ? null : run?.ended || null, latest: run?.latest || null, tokens: run?.tokens || null, why: brief.status === 'queued' ? null : run?.why || null, refused: brief.status === 'queued' ? null : run?.refused || null,
    usual: ['queued', 'running'].includes(brief.status) ? usual(past, brief) : null,
    brief: link(briefFile(brief.id)), report: link(path.join(reports, brief.id + '.md')), tail: end?.lines || null, updated: end?.updated || null,
  }
}

// Agents the hub did not start: Claude subagents logged by the hook in
// .claude/settings.json, and anything added with `tools/hub.mjs agent add`.
function claudeLatest(file) {
  const end = tail(file, 200 * 1024, 400)
  for (const line of end?.lines.toReversed() || []) {
    try {
      const said = [].concat(JSON.parse(line).message?.content || []).find(c => c.type === 'text' && c.text?.trim())
      if (said) return {text: said.text.trim(), updated: end.updated}
    } catch {}
  }
  return end && {text: null, updated: end.updated}
}
function otherAgents() {
  if (!fs.existsSync(others)) return []
  const out = []
  for (const name of fs.readdirSync(others).filter(n => n.endsWith('.json'))) {
    const file = path.join(others, name)
    let a
    try { a = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { continue }
    const quiet = Date.now() - fs.statSync(file).mtimeMs
    if (a.status !== 'running' && quiet > 7 * 864e5) { fs.rmSync(file, {force: true}); continue }
    let latest = a.latest || null
    if (a.status === 'running' && a.source === 'session') {
      const now = a.transcript ? claudeLatest(a.transcript) : null
      latest = now?.text || latest
      // Its session closed without saying so.
      if (now ? Date.now() - now.updated > 30 * 60e3 : quiet > 3 * 3600e3) a.status = 'stopped'
    }
    out.push({...a, transcript: undefined, who: makers[a.agent] || a.who || 'Claude', latest: latest?.slice(0, 1200) || null, tail: null})
  }
  return out
}

export function agents() {
  const past = history()
  const known = new Set(past.map(r => r.thread))
  const list = briefs()
  for (const b of list) known.add(readJson(runFile(b.id), null)?.thread)
  return {
    now: Date.now(), queue: {on: queue().on, limit: limit()}, usage: usage(past),
    makers: Object.fromEntries(Object.keys(makers).map(id => [id, {label: makers[id], model: runner(id).model, effort: runner(id).effort}])),
    agents: [...list.map(b => fromBrief(b, past)), ...otherAgents(), ...codexSessions(root, known)],
  }
}

function start(brief) {
  setBrief(brief.id, {status: 'running', priority: 0})
  writeJson(runFile(brief.id), {id: brief.id, agent: brief.agent, lane: brief.lane, status: 'running', pid: process.pid, started: Date.now()})
  const child = spawn(process.execPath, [path.join(root, 'tools/run-agent.mjs'), brief.id], {cwd: root, detached: true, stdio: 'ignore', windowsHide: true})
  child.on('error', e => finish(brief.id, 'failed', 'The run could not start: ' + e.message))
  if (child.pid) writeJson(runFile(brief.id), {id: brief.id, agent: brief.agent, lane: brief.lane, status: 'running', pid: child.pid, started: Date.now()})
  child.unref()
  if (brief.asset) try { act(brief.asset, {action: 'start', brief: brief.id}) } catch (e) { if (!(e instanceof HubError)) throw e }
}
function finish(id, status, why) {
  const run = readJson(runFile(id), {id})
  writeJson(runFile(id), {...run, status, why, ended: Date.now()})
  setBrief(id, {status})
}

export function tick() {
  const list = briefs(), running = []
  for (const brief of list.filter(b => b.status === 'running')) {
    const run = readJson(runFile(brief.id), null)
    if (live(run)) running.push(brief)
    // The runner writes the result itself; this catches a computer that was shut down mid-run.
    else if (!run) setBrief(brief.id, {status: 'held'})
    else if (run.status === 'running') finish(brief.id, 'failed', 'The run ended without a report. The computer may have restarted.')
    else setBrief(brief.id, {status: run.status})
  }
  if (!queue().on) return
  const busy = new Set(running.map(b => b.lane).filter(Boolean))
  let room = limit() - running.length
  for (const brief of list.filter(b => b.status === 'queued').sort((a, b) => b.priority - a.priority)) {
    if (room <= 0) break
    if (brief.lane && busy.has(brief.lane)) continue
    start(brief)
    if (brief.lane) busy.add(brief.lane)
    room--
  }
}

export function agentAct(body) {
  const brief = body.id ? readBrief(body.id) : null
  const known = () => need(brief, 'That brief is not here any more', 404)
  const idle = () => { known(); need(brief.status !== 'running', 'This brief is running', 409) }
  switch (body.action) {
    case 'on': case 'off': writeJson(stateFile, {...queue(), on: body.action === 'on'}); break
    case 'limit': need(Number.isInteger(body.value) && body.value >= 1 && body.value <= 40, 'Choose a limit from 1 to 40'); writeJson(stateFile, {...queue(), limit: body.value}); break
    case 'save': { const made = makeBrief(body.brief || {}); tick(); return {...agents(), made: made.id} }
    case 'queue': idle(); setBrief(brief.id, {status: 'queued'}); break
    case 'hold': idle(); setBrief(brief.id, {status: 'held'}); break
    case 'first': idle(); setBrief(brief.id, {status: 'queued', priority: Math.max(0, ...briefs().map(b => b.priority)) + 1}); break
    case 'stop': {
      known()
      const run = readJson(runFile(brief.id), null)
      need(brief.status === 'running' && live(run), 'This brief is not running', 409)
      // The runner sees this file, ends the agent and records the stop.
      fs.writeFileSync(path.join(runs, brief.id + '.stop'), '')
      break
    }
    case 'delete': idle(); fs.rmSync(briefFile(brief.id)); for (const ext of ['.json', '.log']) fs.rmSync(path.join(runs, brief.id + ext), {force: true}); break
    case 'record': return record(body.agent || {})
    case 'forget': need(/^[\w-]+$/.test(body.other || ''), 'Unknown agent'); fs.rmSync(path.join(others, body.other + '.json'), {force: true}); break
    default: throw new HubError(400, 'Unknown queue action')
  }
  tick()
  return agents()
}

// Add or update an agent the hub did not start.
export function record(a) {
  const id = text(a.id, 60).replace(/[^\w-]/g, '-') || 'agent-' + Date.now().toString(36)
  const file = path.join(others, id + '.json'), old = readJson(file, null)
  need(old || text(a.name), 'Give the agent a name')
  const status = a.status || old?.status || 'running'
  need(statuses.has(status), 'Status is one of ' + [...statuses].join(', '))
  const next = {source: 'manual', agent: 'claude', started: Date.now(), ...old, id, status,
    ...(text(a.name) && {name: text(a.name)}), ...(makers[a.agent] && {agent: a.agent}), ...(text(a.model) && {model: text(a.model, 60)}),
    ...(text(a.effort) && {effort: text(a.effort, 20)}), ...(text(a.latest, 1200) && {latest: text(a.latest, 1200)})}
  if (status === 'running') delete next.ended
  else next.ended = old?.ended || Date.now()
  writeJson(file, next)
  return next
}
const statuses = new Set(['running', 'done', 'failed', 'stopped', 'queued'])

// Only briefs, reports, logs and other project text open from the Agents page.
export function agentFile(file) {
  const target = inside(file)
  return target && /\.(md|txt|json|log)$/i.test(target) ? target : null
}
export const agentLog = id => briefFile(id) && fs.existsSync(path.join(runs, id + '.log')) ? path.join(runs, id + '.log') : null

// The prompt for a brief about an asset: its open notes, with the pictures.
export function draft(id) {
  const record = reviews()[id]
  need(record, 'Nothing here is called ' + id, 404)
  const open = record.notes.filter(n => n.state === 'Open')
  return {
    title: open.length ? 'Fix the notes on ' + record.name : 'Work on ' + record.name, asset: id,
    body: [
      ...(open.length ? ['Fix every open note below. Look at the picture named with each note first: it shows the marks.', '',
        ...open.flatMap(n => [`${n.number}. ${n.text}`, ...(n.pin?.part ? [`   Part: ${n.pin.part}.`] : []), ...(n.file && n.file !== 'File' ? [`   File: ${n.file}.`] : []), ...(n.shot ? [`   Picture: \`${n.shot}\``] : [])]),
        '', 'When a note is fixed and you have looked at the result yourself, mark it:', '', '```', `node tools/hub.mjs note fix ${id} <number> --why "What changed"`, '```'] : ['Say what should be built or changed here.']),
    ].join('\n'),
  }
}
