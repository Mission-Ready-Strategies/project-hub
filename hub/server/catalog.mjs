// What can be reviewed: every assets/**/asset.json, the lists scripts write in the
// folder "lists" names, every page and picture in Planning/mockups, the UI
// playground, and what the project adds itself. New work shows up by itself.
import fs from 'node:fs'
import path from 'node:path'
import {config, root} from './config.mjs'
import {inside, rel, stamp, text, under} from './files.mjs'
import {mine} from './own.mjs'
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

// Several pages ask within the same second; hundreds of files need one look. `last` is the
// newest look there was, without taking another. `forget` is for a file the hub just wrote.
const brief = work => {
  let value, at = 0
  const answer = () => Date.now() - at < 900 ? value : (value = work(), at = Date.now(), value)
  return Object.assign(answer, {last: () => value, forget: () => { at = 0 }})
}

// folder: where the paths in the entry start.
function readAsset(file, raw, problems, folder = path.dirname(file)) {
  const where = rel(file)
  const id = text(raw?.id, 80)
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return problems.push(where + ': id needs lowercase letters, digits and dashes')
  const one = raw.file || raw.glb || raw.image
  const list = Array.isArray(raw.files) ? raw.files : one ? [{file: one}] : []
  const files = []
  for (const [i, entry] of list.entries()) {
    const target = under(folder, entry?.file)
    if (!target) { problems.push(where + ': ' + (entry?.file || 'a file') + ' is not there'); continue }
    if (!kindOf(target)) { problems.push(where + ': ' + entry.file + ' is not a type the hub can show'); continue }
    if (!whole(target)) continue
    files.push({label: text(entry.label, 40) || (list.length > 1 ? 'File ' + (i + 1) : 'File'), kind: kindOf(target), path: rel(target), local: target, version: stamp(target)})
  }
  if (!files.length) return
  const picture = value => { const target = under(folder, value); return target && kindOf(target) === 'image' ? {local: target, version: stamp(target)} : null }
  const category = text(raw.category, 60) || 'Other'
  const budget = Number(raw.budget) || Number(config().budgets[category]) || null
  return {
    id, name: text(raw.name, 120) || id, category, description: text(raw.description, 800), folder: rel(path.dirname(files[0].local)), files, budget,
    // A sheet of renders beside a model stands in for a picture nobody made yet.
    preview: picture(raw.preview) || (files[0].kind === 'model' ? picture(path.relative(folder, path.join(path.dirname(files[0].local), 'sheet.png'))) : null), references: (Array.isArray(raw.references) ? raw.references : []).map(picture).filter(Boolean),
    modifiedAt: Math.max(...files.map(f => fs.statSync(f.local).mtimeMs)),
  }
}

export const assets = brief(() => {
  const out = new Map(), problems = []
  const take = (file, folder, said) => {
    let raw
    try { raw = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { problems.push(rel(file) + ' is not valid JSON'); return }
    for (const entry of [].concat(raw)) {
      const asset = readAsset(file, entry, said, folder)
      if (!asset) continue
      if (out.has(asset.id)) problems.push(rel(file) + ': the id ' + asset.id + ' is already used in ' + out.get(asset.id).folder)
      else out.set(asset.id, asset)
    }
  }
  for (const file of find(assetsFolder, 'asset.json')) take(file, undefined, problems)
  // Paths in a list start at the project folder. A script writes it, often before
  // every file is made or on another computer, so a missing file is no problem.
  const lists = config().lists && path.join(root, config().lists)
  if (lists && fs.existsSync(lists)) for (const name of fs.readdirSync(lists).filter(n => n.endsWith('.json')).sort()) take(path.join(lists, name), root, [])
  return {list: [...out.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true})), problems}
})

// Support folders hold shared art and scripts. They are served but not listed.
const support = new Set(['shared', 'assets', 'img', 'images', 'fonts', 'css', 'js', 'lib', 'vendor'])
export const mockups = brief(() => {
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
})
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
  for (const s of mine.subjects()) out.set(s.id, s)
  return out
}

export function publicAsset(asset) {
  const url = (slot, target, version) => '/files/' + asset.id + '/' + slot + '/' + encodeURIComponent(path.basename(target)) + '?v=' + version
  const files = asset.files.map(({local, ...f}, i) => ({...f, url: url(i, local, f.version)}))
  return {
    ...asset, files,
    preview: asset.preview ? url('preview', asset.preview.local, asset.preview.version) : files.find(f => f.kind === 'image')?.url || null,
    references: asset.references.map((r, i) => url('reference-' + i, r.local, r.version)),
  }
}

// /files/<asset>/<slot>/<name>. A page of pictures asks for a hundred of these at
// once, so the last look answers, and only a file it doesn't have needs a new one.
export function assetFile(id, slot) {
  const known = fileOf(assets.last()?.list, id, slot)
  return known && inside(known) || fileOf(assets().list, id, slot)
}
function fileOf(list, id, slot) {
  const asset = list?.find(a => a.id === id)
  if (!asset) return null
  if (slot === 'preview') return asset.preview?.local || null
  const reference = slot.match(/^reference-(\d+)$/)
  return (reference ? asset.references[reference[1]] : asset.files[slot])?.local || null
}
