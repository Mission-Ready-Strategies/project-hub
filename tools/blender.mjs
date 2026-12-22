#!/usr/bin/env node
// Runs Blender through the one line, so builds take turns instead of filling the
// computer's memory all at once. Use it exactly like Blender:
//   node tools/blender.mjs --name "Toolbox" -- -b -P assets/toolbox/build.py -- --open
// --name    what the hub calls this build
// --big     a large scene, which waits in its own shorter line
// --cpu     render on the processor instead of the graphics card
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {spawn, spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {config, npm, root} from '../hub/server/config.mjs'
import {alive, readJson} from '../hub/server/files.mjs'
import {buildLog, clearLogs, freeMemory, hold, lineSettings, locked, finished, hubRuns, saveFinished, saveTicket, stopFile, ticketFile, tickets} from '../hub/server/line.mjs'

export function findBlender() {
  const chosen = config().blender.path || process.env.BLENDER
  if (chosen) return fs.existsSync(chosen) ? chosen : null
  const places = process.platform === 'darwin' ? ['/Applications/Blender.app/Contents/MacOS/Blender', path.join(os.homedir(), 'Applications/Blender.app/Contents/MacOS/Blender')] : []
  if (process.platform === 'win32') {
    const base = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Blender Foundation')
    if (fs.existsSync(base)) places.push(...fs.readdirSync(base).sort((a, b) => b.localeCompare(a, undefined, {numeric: true})).map(n => path.join(base, n, 'blender.exe')))
  }
  const found = places.find(p => fs.existsSync(p))
  if (found) return found
  const look = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['blender'], {encoding: 'utf8'})
  return look.status === 0 ? look.stdout.split(/\r?\n/)[0].trim() : null
}

const wait = ms => new Promise(done => setTimeout(done, ms))

// Codex's sandbox on a Mac stops Blender from starting. The hub runs the build
// instead, and this passes on what Blender prints and how it ended.
async function ask(ticket, asked) {
  const {id} = ticket, log = buildLog(id)
  if (!hubRuns()) {
    console.error('Blender cannot start inside the Codex sandbox, and the hub is not running to start it. Start the hub with ' + npm + ' start, then run this again.')
    process.exit(1)
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { fs.writeFileSync(stopFile(id), ''); process.exit(130) })
  saveTicket({...ticket, asked})
  let read = 0, said = false
  while (true) {
    const there = fs.existsSync(ticketFile(id)), done = finished().find(b => b.id === id)
    if (fs.existsSync(log)) {
      const part = fs.readFileSync(log).subarray(read)
      read += part.length
      process.stdout.write(part)
    }
    if (done) process.exit(done.exit === 'stopped' ? 130 : done.exit)
    if (!there || readJson(ticketFile(id), {}).asked && fs.existsSync(stopFile(id))) {
      for (const f of [ticketFile(id), stopFile(id)]) fs.rmSync(f, {force: true})
      console.error('Taken out of the Blender line from the hub.')
      process.exit(130)
    }
    if (!said && !lineSettings().handOff) { said = true; console.error("Blender cannot start inside the Codex sandbox. Waiting for the owner to allow this build on the hub's Blender builds page.") }
    await wait(500)
  }
}

async function main(args) {
  const asked = args[0] === '--take' ? readJson(ticketFile(args[1]), null) : null
  if (args[0] === '--take') {
    if (!Array.isArray(asked?.asked?.args) || !lineSettings().handOff) process.exit(2)
    args = asked.asked.args.map(String)
  }
  let name = '', big = false, cpu = false
  while (args.length) {
    if (args[0] === '--name') { args.shift(); name = args.shift() || '' }
    else if (args[0] === '--big') { args.shift(); big = true }
    else if (args[0] === '--cpu') { args.shift(); cpu = true }
    else break
  }
  if (args[0] === '--') args.shift()
  if (!args.length) {
    console.error('Usage: node tools/blender.mjs [--name "Toolbox"] [--big] [--cpu] -- <what you would give Blender>')
    process.exit(2)
  }
  const program = findBlender()
  if (!program) {
    console.error('Blender was not found. Install it, or set blender.path in hub.config.json.')
    process.exit(127)
  }
  const gpu = fileURLToPath(new URL('./blender_gpu.py', import.meta.url))
  const all = ['--python-exit-code', '1', ...(cpu ? [] : ['--python', gpu]), ...args]

  // A build started by another build already has its turn.
  if (process.env.HUB_BUILD) {
    const child = spawn(program, all, {stdio: 'inherit'})
    child.on('close', code => process.exit(code ?? 1))
    return
  }

  if (!name) {
    const at = args.findIndex(a => a === '-P' || a === '--python'), script = at >= 0 ? args[at + 1] : args.find(a => a.endsWith('.blend'))
    const words = script ? path.basename(script).replace(/\.\w+$/, '') : 'Blender', folder = script ? path.basename(path.dirname(path.resolve(script))) : ''
    name = (/^(build|main|make|scene|render)$/i.test(words) && folder ? folder : words).replace(/[-_]+/g, ' ').trim()
    name = name.charAt(0).toUpperCase() + name.slice(1)
  }
  const id = asked?.id || Date.now().toString(36) + '-' + randomUUID().slice(0, 6)
  const ticket = {id, name: name.slice(0, 80), big, status: 'waiting', pid: process.pid, created: Date.now(), by: process.env.HUB_BRIEF || null}
  if (asked) Object.assign(ticket, {name: asked.name, created: asked.created, by: asked.by, waiter: asked.pid})
  else if (process.env.CODEX_SANDBOX === 'seatbelt') return ask(ticket, {cwd: path.relative(root, process.cwd()), args: [...(big ? ['--big'] : []), ...(cpu ? ['--cpu'] : []), '--', ...args]})
  const left = () => ticket.waiter && !alive(ticket.waiter) // the agent that asked is gone
  saveTicket(ticket)
  let child, stopping = false
  const leave = () => { fs.rmSync(ticketFile(id), {force: true}); fs.rmSync(stopFile(id), {force: true}) }
  const stop = signal => {
    stopping = true
    if (child) child.kill(signal)
    else { leave(); process.exit(130) }
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop('SIGTERM'))

  const back = 'Back to asking'
  let said = ''
  while (true) {
    if (fs.existsSync(stopFile(id)) || left()) { console.error('Taken out of the Blender line from the hub.'); leave(); process.exit(130) }
    const why = locked(() => {
      const list = tickets()
      // The owner turned this off while it was waiting, so it goes back to asking.
      if (asked && !lineSettings().handOff) { saveTicket(asked); return back }
      // Someone may have cleared the folder; stay in line.
      if (!list.some(t => t.id === id)) { saveTicket(ticket); return 'Waiting for a free place' }
      const reason = hold(ticket, list, lineSettings(), freeMemory())
      if (!reason) saveTicket(Object.assign(ticket, {status: 'running', started: Date.now()}))
      return reason
    })
    if (ticket.status === 'running') break
    if (why === back) process.exit(2)
    if (why && why !== said) { said = why; console.error(why + '.') }
    await wait(400 + Math.random() * 400)
  }

  const logFile = buildLog(id)
  fs.mkdirSync(path.dirname(logFile), {recursive: true})
  clearLogs()
  const log = fs.createWriteStream(logFile)
  child = spawn(program, all, {stdio: ['inherit', 'pipe', 'pipe'], env: {...process.env, HUB_BUILD: id}})
  // The rest of the computer stays quick while Blender works.
  if (child.pid) try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL) } catch {}
  saveTicket(Object.assign(ticket, {blender: child.pid}))
  for (const [from, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) from.on('data', part => { to.write(part); log.write(part) })
  const watch = setInterval(() => {
    if (stopping || !fs.existsSync(stopFile(id)) && !left()) return
    console.error('Stopped from the hub.')
    stop('SIGTERM')
    setTimeout(() => child.kill('SIGKILL'), 8000).unref()
  }, 700)
  child.on('error', e => console.error('Blender could not start: ' + e.message))
  child.on('close', code => {
    clearInterval(watch)
    const ended = Date.now()
    saveFinished({id, name: ticket.name, big, by: ticket.by, started: ticket.started, ended, waited: Math.round((ticket.started - ticket.created) / 1000), seconds: Math.round((ended - ticket.started) / 1000), exit: stopping ? 'stopped' : code ?? 1})
    leave()
    log.end(() => process.exit(stopping ? 130 : code ?? 1))
  })
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2))
