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
export function under(folder, file) {
  if (typeof file !== 'string' || !file || file.includes('\0')) return null
  const target = path.resolve(folder, file)
  const within = (base, value) => value.startsWith(base + path.sep)
  if (!within(folder, target)) return null
  if (path.relative(folder, target).split(path.sep).some(part => part.startsWith('.') || part === 'node_modules')) return null
  let real
  try { real = fs.realpathSync(target) } catch { return null }
  return within(fs.realpathSync(folder), real) && fs.statSync(real).isFile() ? real : null
}
export const inside = file => under(root, file)

export function stamp(file) {
  const s = fs.statSync(file)
  return [s.ino, s.size, s.mtimeMs].map(n => Math.round(n).toString(36)).join('-')
}
export const rel = file => path.relative(root, file).split(path.sep).join('/')

export const alive = pid => {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' }
}

// A pid from before the computer started belongs to another program now. An
// agent's sandbox can refuse this question; then every pid counts as current.
export const booted = (() => { try { return Date.now() - os.uptime() * 1000 } catch { return 0 } })()
