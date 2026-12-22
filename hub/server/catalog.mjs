// What can be reviewed: every assets/**/asset.json, every page and picture in
// Planning/mockups, and the UI playground. Read fresh, so new work shows up by itself.
import fs from 'node:fs'
import path from 'node:path'
import {config, root} from './config.mjs'
import {rel, stamp, text, under} from './files.mjs'
import {kitFiles, kitReady} from './playground.mjs'

const assetsFolder = path.join(root, 'assets')
const mockupFolder = path.join(root, 'Planning/mockups')
const kinds = {'.glb': 'model', '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.webp': 'image', '.gif': 'image', '.mp4': 'video', '.webm': 'video', '.mp3': 'audio', '.ogg': 'audio', '.wav': 'audio'}
const kindOf = file => kinds[path.extname(file).toLowerCase()]

function find(folder, name, depth = 4) {
  if (!fs.existsSync(folder)) return []
  return fs.readdirSync(folder, {withFileTypes: true}).flatMap(entry => {
    const target = path.join(folder, entry.name)
    if (entry.name.startsWith('.') || entry.name === 'node_modules') return []
    if (entry.isDirectory()) return depth ? find(target, name, depth - 1) : []
    return entry.name === name ? [target] : []
  })
}

// A model still being written has a length in its header that the file has not
// reached yet. Leave it out until it is whole.
function whole(file) {
  const s = fs.statSync(file)
  if (!s.size || path.extname(file).toLowerCase() !== '.glb') return s.size > 0
  if (s.size < 20) return false
  const head = Buffer.alloc(12), fd = fs.openSync(file, 'r')
  try { fs.readSync(fd, head, 0, 12, 0) } finally { fs.closeSync(fd) }
  return head.toString('ascii', 0, 4) === 'glTF' && head.readUInt32LE(8) === s.size
}

function readAsset(file, raw, problems) {
  const folder = path.dirname(file), where = rel(file)
  const id = text(raw?.id, 80)
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return problems.push(where + ': id needs lowercase letters, digits and dashes')
  const list = Array.isArray(raw.files) ? raw.files : raw.file ? [{file: raw.file}] : []
  const files = []
  for (const [i, entry] of list.entries()) {
    const target = under(folder, entry?.file)
    if (!target) { problems.push(where + ': ' + (entry?.file || 'a file') + ' is not there'); continue }
    if (!kindOf(target)) { problems.push(where + ': ' + entry.file + ' is not a type the hub can show'); continue }
    if (!whole(target)) continue
    files.push({label: text(entry.label, 40) || (list.length > 1 ? 'File ' + (i + 1) : 'File'), kind: kindOf(target), path: rel(target), local: target, version: stamp(target)})
  }
  if (!files.length) return
  const picture = value => { const target = under(folder, value); return target && kindOf(target) === 'image' ? target : null }
  const category = text(raw.category, 60) || 'Other'
  const budget = Number(raw.budget) || Number(config().budgets[category]) || null
  return {
    id, name: text(raw.name, 120) || id, category, description: text(raw.description, 800), folder: rel(folder), files, budget,
    preview: picture(raw.preview), references: (Array.isArray(raw.references) ? raw.references : []).map(picture).filter(Boolean),
    modifiedAt: Math.max(...files.map(f => fs.statSync(f.local).mtimeMs)),
  }
}

export function assets() {
  const out = new Map(), problems = []
  for (const file of find(assetsFolder, 'asset.json')) {
    let raw
    try { raw = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { problems.push(rel(file) + ' is not valid JSON'); continue }
    for (const entry of [].concat(raw)) {
      const asset = readAsset(file, entry, problems)
      if (!asset) continue
      if (out.has(asset.id)) problems.push(rel(file) + ': the id ' + asset.id + ' is already used in ' + out.get(asset.id).folder)
      else out.set(asset.id, asset)
    }
  }
  return {list: [...out.values()].sort((a, b) => a.name.localeCompare(b.name)), problems}
}

// Support folders hold shared art and scripts. They are served but not listed.
const support = new Set(['shared', 'assets', 'img', 'images', 'fonts', 'css', 'js', 'lib', 'vendor'])
export function mockups() {
  const out = []
  const walk = (folder, depth) => {
    if (!fs.existsSync(folder)) return
    for (const entry of fs.readdirSync(folder, {withFileTypes: true})) {
      if (entry.name.startsWith('.')) continue
      const target = path.join(folder, entry.name)
      if (entry.isDirectory()) { if (depth && !support.has(entry.name.toLowerCase())) walk(target, depth - 1) }
      else if (/\.(html|png|jpe?g|webp)$/i.test(entry.name)) {
        const file = path.relative(mockupFolder, target).split(path.sep).join('/')
        out.push({id: 'mockup/' + file, file, kind: /\.html$/i.test(file) ? 'html' : 'image', local: target,
          url: '/mockup-files/' + file.split('/').map(encodeURIComponent).join('/') + '?v=' + stamp(target), modifiedAt: fs.statSync(target).mtimeMs})
      }
    }
  }
  walk(mockupFolder, 2)
  return out.sort((a, b) => a.file.localeCompare(b.file, undefined, {numeric: true}))
}
export const mockupFile = file => under(mockupFolder, file)

// A page and the styles, scripts and pictures beside it that it names.
function pageFiles(m) {
  if (m.kind !== 'html') return [m.local]
  const used = [...fs.readFileSync(m.local, 'utf8').matchAll(/(?:href|src)=["']([^"'#?:]+\.(?:css|m?js|png|jpe?g|webp|svg))/gi)]
    .map(found => found[1].startsWith('/') ? null : under(mockupFolder, path.relative(mockupFolder, path.resolve(path.dirname(m.local), found[1])))).filter(Boolean)
  return [m.local, ...new Set(used)]
}

export const mockupName = file => {
  const parts = file.replace(/\.[^.]+$/, '').split('/')
  const name = (parts.at(-1) === 'index' && parts.length > 1 ? parts.at(-2) : parts.at(-1)).replace(/[-_]+/g, ' ').trim()
  return name.charAt(0).toUpperCase() + name.slice(1)
}

export const PLAYGROUND = 'ui-playground'

// Everything that can carry notes and an approval, by id, with the files whose
// change sends it back to review.
export function subjects() {
  const out = new Map()
  for (const asset of assets().list) out.set(asset.id, {id: asset.id, name: asset.name, type: 'asset', files: asset.files.map(f => f.local), url: '/assets#' + asset.id})
  for (const m of mockups()) out.set(m.id, {id: m.id, name: mockupName(m.file), type: 'mockup', files: pageFiles(m), url: '/mockups/' + m.file})
  if (kitReady()) out.set(PLAYGROUND, {id: PLAYGROUND, name: 'UI playground', type: 'playground', files: kitFiles(), url: '/playground'})
  return out
}

export function publicAsset(asset) {
  const url = (slot, target) => '/files/' + asset.id + '/' + slot + '/' + encodeURIComponent(path.basename(target)) + '?v=' + stamp(target)
  return {
    ...asset,
    files: asset.files.map(({local, ...f}, i) => ({...f, url: url(i, local)})),
    preview: asset.preview ? url('preview', asset.preview) : asset.files.find(f => f.kind === 'image') ? url(asset.files.findIndex(f => f.kind === 'image'), asset.files.find(f => f.kind === 'image').local) : null,
    references: asset.references.map((target, i) => url('reference-' + i, target)),
  }
}

// /files/<asset>/<slot>/<name>
export function assetFile(id, slot) {
  const asset = assets().list.find(a => a.id === id)
  if (!asset) return null
  if (slot === 'preview') return asset.preview
  const reference = slot.match(/^reference-(\d+)$/)
  return reference ? asset.references[reference[1]] || null : asset.files[slot]?.local || null
}
