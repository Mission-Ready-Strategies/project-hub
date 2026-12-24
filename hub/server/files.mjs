import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {root} from './config.mjs'

export class HubError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export const need = (ok, message, status = 400) => { if (!ok) throw new HubError(status, message) }
export const text = (value, max = 180) => typeof value === 'string' ? value.trim().slice(0, max) : ''

export const types = {
  '.md': 'text/markdown;charset=utf-8', '.json': 'application/json', '.html': 'text/html;charset=utf-8',
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain;charset=utf-8',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png',
  '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
}

// The end of a file that keeps growing, in whole lines.
export function readEnd(file, bytes) {
  const s = fs.statSync(file), start = Math.max(0, s.size - bytes), buffer = Buffer.alloc(s.size - start), fd = fs.openSync(file, 'r')
  try { fs.readSync(fd, buffer, 0, buffer.length, start) } finally { fs.closeSync(fd) }
  const lines = buffer.toString('utf8').replace(/\x1b\[[0-?]*[ -/]*[@-~]|\r/g, '').split('\n')
  if (start) lines.shift()
  while (lines.length && !lines.at(-1).trim()) lines.pop()
  return {lines, updated: s.mtimeMs}
}

// Writes go to a temporary file first, so a reader never sees half a file.
export function write(file, body) {
  fs.mkdirSync(path.dirname(file), {recursive: true})
  const temp = file + '.' + randomUUID() + '.new'
  fs.writeFileSync(temp, body, {flag: 'wx'})
  fs.renameSync(temp, file)
}
export const writeJson = (file, value) => write(file, JSON.stringify(value, null, 2) + '\n')
export function readJson(file, fallback) {
  let raw
  try { raw = fs.readFileSync(file, 'utf8') } catch (e) { if (e.code === 'ENOENT') return fallback; throw e }
  try { return JSON.parse(raw) } catch (e) { throw new HubError(500, path.relative(root, file) + ' is not valid JSON: ' + e.message) }
}

// A file inside a folder, with links resolved, or null. Hidden folders and
// installed packages are never served.
export const under = (folder, file) => found(folder, file)?.file || null
// The same with what the disk says about it, so nobody has to ask the disk again.
export function found(folder, file) {
  if (typeof file !== 'string' || !file || file.includes('\0')) return null
  const target = path.resolve(folder, file)
  const within = (base, value) => value.startsWith(base + path.sep)
  if (!within(folder, target)) return null
  if (path.relative(folder, target).split(path.sep).some(part => part.startsWith('.') || part === 'node_modules')) return null
  try {
    let stat = fs.lstatSync(target, {throwIfNoEntry: false}), real
    if (!stat) return null
    if (stat.isSymbolicLink()) { real = fs.realpathSync(target); stat = fs.statSync(real) }
    else real = path.join(realFolder(path.dirname(target)), path.basename(target))
    return within(realFolder(folder), real) && stat.isFile() ? {file: real, stat} : null
  } catch { return null }
}
// Resolving a link asks the disk about every folder on the way. Thousands of files in
// few folders are checked together, so a folder's answer counts for one second.
const folders = new Map()
let foldersAt = 0
function realFolder(folder) {
  if (Date.now() - foldersAt > 1000) { folders.clear(); foldersAt = Date.now() }
  let real = folders.get(folder)
  if (real) return real
  // The folder above has been asked about already, so this is one question and not one for every folder on the way.
  const above = path.dirname(folder)
  real = above === folder ? folder : fs.lstatSync(folder).isSymbolicLink() ? fs.realpathSync(folder) : path.join(realFolder(above), path.basename(folder))
  folders.set(folder, real)
  return real
}
export const inside = file => under(root, file)

export function stamp(file, s = fs.statSync(file)) {
  return [s.ino, s.size, s.mtimeMs].map(n => Math.round(n).toString(36)).join('-')
}
// Names in the order people expect, "2" before "10". One collator for a whole list: making one for every comparison takes longer than reading the files.
const collator = new Intl.Collator(undefined, {numeric: true})
export const byName = (a, b) => collator.compare(a, b)
export const rel = file => path.relative(root, file).split(path.sep).join('/')

export const alive = pid => {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' }
}

// A pid from before the computer started belongs to another program now. An
// agent's sandbox can refuse this question; then every pid counts as current.
export const booted = (() => { try { return Date.now() - os.uptime() * 1000 } catch { return 0 } })()

// What changed between two answers, so a page that asks every few seconds gets the changes only.
// A patch: `set` new values, `drop` names that are gone, `in` patches further down, by name or place;
// `from` says where each entry of a list stood before, -1 when it is new. null: nothing changed.
const plain = v => v !== null && typeof v === 'object'
const keyOf = v => plain(v) && !Array.isArray(v) && (typeof v.id === 'string' || typeof v.id === 'number') ? v.id : undefined
export function difference(old, now) {
  if (!plain(old) || !plain(now) || Array.isArray(old) !== Array.isArray(now)) return old === now ? null : {is: now}
  const set = {}, deep = {}, out = {}
  const look = (name, had, was, is) => {
    if (!had) { set[name] = is; return }
    const patch = difference(was, is)
    if (patch) { if ('is' in patch) set[name] = patch.is; else deep[name] = patch }
  }
  if (Array.isArray(now)) {
    const places = new Map()
    old.forEach((v, i) => { const key = keyOf(v); if (key !== undefined && !places.has(key)) places.set(key, i) })
    const from = now.map((v, i) => { const key = keyOf(v); return key === undefined ? i < old.length && keyOf(old[i]) === undefined ? i : -1 : places.get(key) ?? -1 })
    from.forEach((at, i) => look(i, at >= 0, old[at], now[i]))
    if (old.length !== now.length || from.some((at, i) => at !== i)) out.from = from
  } else {
    for (const name of Object.keys(now)) look(name, Object.hasOwn(old, name), old[name], now[name])
    const gone = Object.keys(old).filter(name => !Object.hasOwn(now, name))
    if (gone.length) out.drop = gone
  }
  if (Object.keys(set).length) out.set = set
  if (Object.keys(deep).length) out.in = deep
  return Object.keys(out).length ? out : null
}
