// How much of each plan is used. ChatGPT: the limits Codex writes into its own
// session files. Claude: the limits each run reports. Only percentages, reset
// times and token counts are read; no sign-in file is ever opened.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {local} from './config.mjs'
import {readJson} from './files.mjs'

const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex')
const sessions = path.join(codexHome, 'sessions')

export function recent(days = 7) {
  if (!fs.existsSync(sessions)) return []
  const out = [], list = folder => { try { return fs.readdirSync(folder).sort().reverse() } catch { return [] } }
  const oldest = Date.now() - days * 864e5
  let folders = 0
  for (const y of list(sessions)) for (const m of list(path.join(sessions, y))) for (const d of list(path.join(sessions, y, m))) {
    if (++folders > days + 1) return out.sort((a, b) => b.mtime - a.mtime)
    for (const name of list(path.join(sessions, y, m, d))) {
      if (!name.startsWith('rollout-') || !name.endsWith('.jsonl')) continue
      const file = path.join(sessions, y, m, d, name), s = fs.statSync(file, {throwIfNoEntry: false})
      if (s?.isFile() && s.mtimeMs > oldest) out.push({file, size: s.size, mtime: s.mtimeMs})
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime)
}
function piece(file, start, length) {
  const buffer = Buffer.alloc(length), fd = fs.openSync(file, 'r')
  try { return buffer.toString('utf8', 0, fs.readSync(fd, buffer, 0, length, start)) } finally { fs.closeSync(fd) }
}
const json = line => { try { return JSON.parse(line) } catch { return null } }

const cache = new Map()
// The facts worth having from one session file. The start never changes; the end is read again as it grows.
function scan({file, size, mtime}) {
  const known = cache.get(file)
  if (known?.size === size) return known
  const out = {size, mtime, cwd: known?.cwd, thread: known?.thread, started: known?.started, model: known?.model, effort: known?.effort, ask: known?.ask, limits: null, latest: null, finished: false, tokens: 0}
  if (!out.cwd) {
    for (const line of piece(file, 0, Math.min(size, 600 * 1024)).split('\n')) {
      const d = json(line), p = d?.payload
      if (d?.type === 'session_meta') Object.assign(out, {cwd: p.cwd, thread: p.id || p.session_id, started: Date.parse(p.timestamp || d.timestamp), child: !!p.source?.subagent})
      if (d?.type === 'turn_context' && !out.model) Object.assign(out, {model: p.model, effort: p.effort})
      if (d?.type === 'response_item' && p?.type === 'message' && p.role === 'user' && !out.ask) {
        const said = p.content?.map(c => c.text || '').join(' ').trim()
        if (said && !said.startsWith('<') && !said.startsWith('# AGENTS.md')) out.ask = said.replace(/\s+/g, ' ').slice(0, 110)
      }
      if (out.cwd && out.ask && out.model) break
    }
  }
  const lines = piece(file, Math.max(0, size - 400 * 1024), Math.min(size, 400 * 1024)).split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    if (out.limits && out.latest) break
    if (!/token_count|agent_message|task_complete|task_started|"assistant"/.test(lines[i])) continue
    const d = json(lines[i]), p = d?.payload
    if (!p) continue
    if (p.type === 'task_complete' && !out.turn) { out.finished = true; out.turn = true }
    if (p.type === 'task_started' && !out.turn) out.turn = true
    if (p.type === 'token_count' && !out.limits && p.rate_limits?.primary) { out.limits = {...p.rate_limits, at: Date.parse(d.timestamp)}; out.tokens ||= p.info?.total_token_usage?.total_tokens || 0 }
    if (d.type === 'response_item' && p.role === 'assistant' && !out.latest) out.latest = p.content?.map(c => c.text || '').join(' ').trim().slice(0, 1200) || null
  }
  cache.set(file, out)
  return out
}

let codex = {at: 0, limits: null}
function codexLimits() {
  if (Date.now() - codex.at < 20000) return codex.limits
  let best = null
  for (const file of recent().slice(0, 12)) {
    try { const found = scan(file).limits; if (found && (!best || found.at > best.at)) best = found } catch {}
  }
  const name = minutes => minutes === 10080 ? 'Weekly' : minutes % 1440 === 0 ? minutes / 1440 + '-day' : minutes % 60 === 0 ? minutes / 60 + '-hour' : minutes + '-minute'
  codex = {at: Date.now(), limits: best && {at: best.at, windows: [best.primary, best.secondary].filter(w => w && Number.isFinite(w.used_percent) && w.window_minutes)
    .map(w => ({label: name(w.window_minutes), used: Math.round(w.used_percent), resets: w.resets_at ? w.resets_at * 1000 : null}))}}
  return codex.limits
}

export function usage(past) {
  const day = new Date().setHours(0, 0, 0, 0), week = Date.now() - 7 * 864e5
  const total = (agent, since) => past.filter(r => r.agent === agent && r.ended >= since).reduce((n, r) => n + (r.tokens?.total || 0), 0)
  return ['chatgpt', 'claude'].map(agent => ({
    agent, limits: agent === 'chatgpt' ? codexLimits() : readJson(path.join(local, 'claude-limits.json'), null),
    tokens: {today: total(agent, day), week: total(agent, week)},
  }))
}

// ChatGPT sessions someone started by hand in this folder, from the last two days.
export function codexSessions(root, known) {
  const out = []
  for (const file of recent(2)) {
    let s
    try { s = scan(file) } catch { continue }
    if (!s.cwd || known.has(s.thread) || s.child || s.cwd !== root && !s.cwd.startsWith(root + path.sep)) continue
    const quiet = Date.now() - s.mtime
    out.push({id: 'codex-' + s.thread, source: 'session', agent: 'chatgpt', who: 'ChatGPT', name: s.ask || 'ChatGPT session', model: s.model || '', effort: s.effort || '',
      status: s.finished || quiet > 20 * 60e3 ? 'done' : 'running', started: s.started, ended: s.finished || quiet > 20 * 60e3 ? s.mtime : null, latest: s.latest, tail: null, tokens: s.tokens ? {total: s.tokens} : null})
  }
  return out
}
