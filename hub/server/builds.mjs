// The Blender builds page: who is building, who waits and why, and what finished.
import fs from 'node:fs'
import path from 'node:path'
import {execFile, spawn} from 'node:child_process'
import {root} from './config.mjs'
import {HubError, need} from './files.mjs'
import {mine} from './own.mjs'
import {buildLog, changeLine, finished, freeMemory, hold, lineSettings, order, stopFile, tickets} from './line.mjs'

let sizes = new Map(), sizesAt = 0
function memory(running) {
  if (process.platform !== 'win32' && running.length && Date.now() - sizesAt > 3000) {
    sizesAt = Date.now()
    execFile('ps', ['-o', 'pid=,rss=', '-p', running.map(t => t.blender).filter(Boolean).join(',')], (error, out) => {
      if (!error) sizes = new Map(out.trim().split('\n').map(l => l.trim().split(/\s+/).map(Number)))
    })
  }
}
// The newest line Blender printed that says something: the frame or sample it is on.
function latest(id) {
  const file = buildLog(id), s = file && fs.statSync(file, {throwIfNoEntry: false})
  if (!s?.size) return null
  const start = Math.max(0, s.size - 4096), buffer = Buffer.alloc(s.size - start), fd = fs.openSync(file, 'r')
  try { fs.readSync(fd, buffer, 0, buffer.length, start) } finally { fs.closeSync(fd) }
  return buffer.toString('utf8').split('\n').map(l => l.trim()).filter(Boolean).at(-1)?.slice(0, 200) || null
}
const middle = list => { const s = list.toSorted((a, b) => a - b); return s.length >= 3 ? s[Math.floor(s.length / 2)] : null }

export function builds() {
  if (mine.line) return mine.line.state()
  const list = tickets(), settings = lineSettings(), free = freeMemory(), past = finished()
  const running = list.filter(t => t.status === 'running')
  memory(running)
  const usual = t => middle(past.filter(b => b.name === t.name && b.exit === 0).map(b => b.seconds))
  const show = t => ({id: t.id, name: t.name, big: !!t.big, by: t.by || null, created: t.created, started: t.started || null, usual: usual(t)})
  return {
    now: Date.now(), free, settings: {paused: settings.paused, limit: settings.limit, bigLimit: settings.bigLimit, minFreeMemory: settings.minFreeMemory, handOff: settings.handOff},
    running: running.map(t => ({...show(t), latest: latest(t.id), memory: sizes.has(t.blender) ? sizes.get(t.blender) * 1024 : null, stopping: fs.existsSync(stopFile(t.id))})),
    asked: settings.handOff ? 0 : list.filter(t => t.asked).length,
    waiting: [
      ...list.filter(t => t.asked).map(t => ({...show(t), why: settings.handOff ? 'Starting now' : 'Waiting for your OK'})),
      ...order(list, settings).map(t => ({...show(t), why: hold(t, list, settings, free) || 'Starting now'})),
    ],
    finished: past.slice(-60).reverse(),
  }
}

// Start the builds that a sandboxed agent asked for. They join the line like any other.
const taken = new Set()
export function takeAsked() {
  if (mine.line || !lineSettings().handOff) return
  for (const t of tickets().filter(t => t.asked && !taken.has(t.id))) {
    taken.add(t.id)
    const cwd = path.resolve(root, String(t.asked.cwd || '')), out = path.relative(root, cwd)
    if (out.startsWith('..') || path.isAbsolute(out) || !fs.existsSync(cwd)) { fs.writeFileSync(stopFile(t.id), ''); continue }
    spawn(process.execPath, [path.join(root, 'tools/blender.mjs'), '--take', t.id], {cwd, detached: true, stdio: 'ignore', windowsHide: true})
      // Turned off before its turn came, it asks again.
      .on('exit', () => { if (!lineSettings().handOff) taken.delete(t.id) }).unref()
  }
}

export function buildAct(input = {}) {
  if (mine.line) return mine.line.act(input)
  const {action, id, value} = input
  const settings = lineSettings(), ticket = tickets().find(t => t.id === id)
  const whole = (n, most) => need(Number.isInteger(n) && n >= 1 && n <= most, 'Choose a whole number from 1 to ' + most)
  switch (action) {
    case 'pause': changeLine({paused: true}); break
    case 'resume': changeLine({paused: false}); break
    case 'limit': whole(value, 16); changeLine({limit: value}); break
    case 'bigLimit': whole(value, 8); changeLine({bigLimit: value}); break
    case 'handOff': need(typeof value === 'boolean', 'Choose on or off'); changeLine({handOff: value}); takeAsked(); break
    case 'first': need(ticket?.status === 'waiting', 'That build is not waiting any more', 409); changeLine({first: [id, ...settings.first.filter(x => x !== id)].slice(0, 50)}); break
    case 'stop': need(ticket, 'That build is not in the line any more', 409); fs.writeFileSync(stopFile(id), ''); break
    default: throw new HubError(400, 'Unknown action for the Blender line')
  }
  return builds()
}
