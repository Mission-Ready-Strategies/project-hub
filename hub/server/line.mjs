// The Blender line. Every build puts a ticket in one folder and waits its turn, so
// a computer never runs out of memory because ten agents rendered at once.
// tools/blender.mjs keeps the line; the hub shows it, pauses it and reorders it.
// It works the same when the hub is closed.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {config, lineFolder, local} from './config.mjs'
import {alive, readJson, write, booted} from './files.mjs'

const file = name => path.join(lineFolder(), name)

export function lineSettings() {
  const {limit, bigLimit, minFreeMemory} = config().blender
  return {paused: false, handOff: false, first: [], limit, bigLimit, minFreeMemory, ...readJson(file('settings.json'), {})}
}
export function changeLine(change) {
  write(file('settings.json'), JSON.stringify({...readJson(file('settings.json'), {}), ...change}, null, 2) + '\n')
}

export const ticketFile = id => file(id + '.ticket')
export const saveTicket = ticket => write(ticketFile(ticket.id), JSON.stringify(ticket))
export function tickets() {
  fs.mkdirSync(lineFolder(), {recursive: true})
  const out = []
  for (const name of fs.readdirSync(lineFolder()).filter(n => n.endsWith('.ticket'))) {
    let ticket
    try { ticket = JSON.parse(fs.readFileSync(file(name), 'utf8')) } catch { continue }
    // A ticket lives as long as its launcher, or the Blender it started.
    if (ticket.created > booted && (alive(ticket.pid) || alive(ticket.blender))) out.push(ticket)
    else fs.rmSync(file(name), {force: true})
  }
  return out.sort((a, b) => a.created - b.created)
}

// Percent of memory that is free, or null when the system will not say.
export function freeMemory() {
  try {
    if (process.platform === 'darwin') return Number(execFileSync('/usr/sbin/sysctl', ['-n', 'kern.memorystatus_level'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}))
    if (process.platform === 'linux') {
      const info = fs.readFileSync('/proc/meminfo', 'utf8'), kb = name => Number(info.match(new RegExp('^' + name + ':\\s+(\\d+)', 'm'))[1])
      return Math.round(kb('MemAvailable') / kb('MemTotal') * 100)
    }
    return Math.round(os.freemem() / os.totalmem() * 100)
  } catch { return null }
}

export function order(list, settings) {
  const place = id => { const i = settings.first.indexOf(id); return i < 0 ? Infinity : i }
  return list.filter(t => t.status === 'waiting' && !t.asked).sort((a, b) => place(a.id) - place(b.id) || a.created - b.created)
}

// Why a waiting build cannot start yet, or null when it is its turn.
export function hold(ticket, list, settings, free) {
  if (settings.paused) return 'The line is paused'
  const running = list.filter(t => t.status === 'running'), same = running.filter(t => !!t.big === !!ticket.big)
  if (same.length >= (ticket.big ? settings.bigLimit : settings.limit)) return 'Waiting for a free place'
  if (order(list, settings).filter(t => !!t.big === !!ticket.big)[0]?.id !== ticket.id) return 'Waiting for the build in front'
  // One build may always run, so a computer that is always short of memory still gets there.
  if (running.length && free !== null && free < settings.minFreeMemory) return 'Waiting for free memory'
  return null
}

// One launcher decides at a time. A lock left by a crash is taken over after ten seconds.
export function locked(work) {
  const lock = file('lock')
  fs.mkdirSync(lineFolder(), {recursive: true})
  try { fs.mkdirSync(lock) } catch (e) {
    if (e.code !== 'EEXIST') throw e
    const age = Date.now() - (fs.statSync(lock, {throwIfNoEntry: false})?.mtimeMs || 0)
    if (age > 10000) fs.rmSync(lock, {recursive: true, force: true})
    return undefined
  }
  try { return work() } finally { fs.rmSync(lock, {recursive: true, force: true}) }
}

const doneFile = () => file('finished.jsonl')
export function finished(limit = 200) {
  if (!fs.existsSync(doneFile())) return []
  return fs.readFileSync(doneFile(), 'utf8').split('\n').filter(Boolean).slice(-limit).flatMap(l => { try { return [JSON.parse(l)] } catch { return [] } })
}
export function saveFinished(build) {
  const list = [...finished(300), build]
  if (list.length > 300) write(doneFile(), list.slice(-200).map(b => JSON.stringify(b)).join('\n') + '\n')
  else fs.appendFileSync(doneFile(), JSON.stringify(build) + '\n')
}

const logs = () => path.join(lineFolder(), 'logs')
export const buildLog = id => /^[\w-]+$/.test(id || '') ? path.join(logs(), id + '.log') : null
export function clearLogs(keep = 40) {
  if (!fs.existsSync(logs())) return
  const list = fs.readdirSync(logs()).filter(n => /^[a-z0-9]+-[0-9a-f]{6}\.log$/.test(n)).map(n => path.join(logs(), n)).map(f => ({f, at: fs.statSync(f).mtimeMs})).sort((a, b) => b.at - a.at)
  for (const {f} of list.slice(keep)) fs.rmSync(f, {force: true})
}
// A sandbox can stop Blender from starting at all. Then the launcher only asks, and
// the hub starts the build outside the sandbox once the owner has allowed that.
export const hubFile = path.join(local, 'hub.json')
export const hubRuns = () => alive(readJson(hubFile, {}).pid)
export const stopFile = id => file(id + '.stop')
