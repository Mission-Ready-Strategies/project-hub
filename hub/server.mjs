// The hub's web server. It listens on this computer only. Pages from other
// origins cannot reach it: every request must name a host the hub knows, and
// every change must come from the hub's own page (or tools/hub.mjs).
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {pipeline} from 'node:stream'
import {promisify} from 'node:util'
import zlib from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {agentAct, agentFile, agentLog, agents, draft, tick} from './server/agents.mjs'
import {buildAct, builds, takeAsked} from './server/builds.mjs'
import {assetFile, assets, mockupFile, mockupName, mockups, publicAsset} from './server/catalog.mjs'
import {config} from './server/config.mjs'
import {eyes, eyesAct} from './server/eyes/index.mjs'
import {pictureFile} from './server/eyes/pictures.mjs'
import {difference, HubError, readJson, stamp, types, writeJson} from './server/files.mjs'
import {icon, iconType, sized, sizes} from './server/icon.mjs'
import {buildLog, hubFile} from './server/line.mjs'
import {mine} from './server/own.mjs'
import {plannedBuilds, plannedBuildsAct} from './server/planned-builds/index.mjs'
import {kitFile, playground} from './server/playground.mjs'
import {documentImage, documentText, findDocuments} from './server/documents.mjs'
import {project, saveProject} from './server/project.mjs'
import {watchServer} from './server/restart.mjs'
import {act, approveMany, beforeFile, refresh, reviews, shots} from './server/reviews.mjs'
import {rules, saveRule} from './server/rules.mjs'
import {short, wholePages} from './server/short.mjs'
import {sound, sounds} from './server/sounds.mjs'
import {waiters} from './server/task-fields.mjs'

const hub = path.dirname(fileURLToPath(import.meta.url))
const port = Number(process.env.PORT || config().port)
const at = file => path.join(hub, file)
const fingerprint = file => Math.round(fs.statSync(file, {throwIfNoEntry: false})?.mtimeMs || 0).toString(36)
const built = () => fingerprint(at('dist/app.js')) + fingerprint(at('dist/app.css'))
const pages = new Set(['', 'agents', 'builds', 'planned-builds', 'tracker', 'milestones', 'goals', 'assets', 'store-art', 'sounds', 'notes', 'feedback', 'playground', 'mockups', 'eyes', 'documents', 'rules', ...mine.pages])

const about = () => { const {name, tagline, reviewer, lead, auditFirst, statusFromWork, unit, feedback, rules} = config(); return {name, tagline, reviewer, lead, waiters: waiters(), auditFirst, statusFromWork, unit, files: {notes: feedback + '/notes.md', rules}, built: built()} }
const review = () => { const records = reviews(), {list, problems} = assets(); return {...about(), assets: list.map(publicAsset), mockups: mockups().map(({local, ...m}) => ({...m, name: mockupName(m.file)})), reviews: records, problems} }

const manifest = () => ({name: config().name, short_name: config().name, start_url: '/', scope: '/', display: 'standalone', background_color: config().colors.dark, theme_color: config().colors.dark,
  icons: sizes.map(n => ({src: `/icon-${n}.png`, sizes: /\.svg$/i.test(icon() || '') ? 'any' : `${n}x${n}`, type: icon() ? iconType(sized(n)) : 'image/png'}))})
const get = {
  '/site.webmanifest': manifest,
  '/api/config': about,
  // `short=yes` is what a page needs that shows no pictures: names, where everything stands, and how many notes are open.
  '/api/review': query => query.get('short') === 'yes' ? short(review()) : review(),
  '/api/project': project,
  '/api/document': query => documentText(query.get('id')),
  '/api/documents/find': query => findDocuments(query.get('q')),
  '/api/rules': rules,
  // `tail=no` leaves out the end of every run's log: only the page of the agents shows it, and it is most of this answer.
  '/api/agents': query => { const all = agents(); return query.get('tail') === 'no' ? {...all, agents: all.agents.map(({tail, ...a}) => a)} : all },
  '/api/agents/draft': query => draft(query.get('id')),
  '/api/builds': builds,
  '/api/planned-builds': plannedBuilds,
  '/api/eyes': eyes,
  '/api/playground': playground,
  '/api/sounds': sounds,
  ...mine.get,
}
const post = {
  '/api/project': saveProject,
  '/api/rules': saveRule,
  '/api/agents': agentAct,
  '/api/builds': buildAct,
  '/api/planned-builds': plannedBuildsAct,
  '/api/eyes': eyesAct,
  '/api/approve': body => ({...approveMany(body.items, body.by), ...review()}),
  ...mine.post,
}

async function body(req) {
  const parts = []
  let size = 0
  for await (const part of req) {
    size += part.length
    if (size > 12e6) throw new HubError(413, 'That is too large to save')
    parts.push(part)
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}

// Where a file URL points on disk, or null.
function local(p, query) {
  const own = mine.file(p)
  if (own) return own
  if (p === '/icon') return icon() || at('public/icon.svg')
  const size = sizes.find(n => p === `/icon-${n}.png`)
  if (size && icon()) return sized(size)
  const [first, ...rest] = p.slice(1).split('/')
  const tail = rest.join('/')
  if (first === 'files') return assetFile(rest[0], rest[1] || '')
  if (first === 'before' && rest.length > 1) return beforeFile(rest.slice(0, -1).join('/'), rest.at(-1).replace(/\..*$/, ''))
  if (first === 'mockup-files') return mockupFile(tail)
  if (first === 'eyes-files') return pictureFile(tail)
  if (first === 'ui' && rest[0] === 'live') return kitFile(rest.slice(1).join('/'))
  if (first === 'shots') return /^[\w-]+\.(jpg|png)$/.test(tail) ? path.join(shots, tail) : null
  if (first === 'dist' && /^(app\.(js|css)|parts\/[\w.-]+\.js)$/.test(tail)) return at('dist/' + tail)
  if (!rest.length && /^[\w-]+\.(svg|png|woff2|txt)$/.test(first)) return at('public/' + first)
  if (p === '/api/document-image') return documentImage(query.get('file'))
  return null
}

// What was sent lately, by a name that changes with it, newest last. Packing and comparing need it again.
function keep(limit) {
  const all = new Map()
  let size = 0
  const drop = name => { size -= all.get(name)?.size || 0; all.delete(name) }
  return {
    get(name) { const got = all.get(name); if (got) { all.delete(name); all.set(name, got) } return got?.value },
    set(name, value, bytes) {
      drop(name)
      all.set(name, {value, size: bytes}); size += bytes
      while (size > limit && all.size > 1) drop(all.keys().next().value)
    },
  }
}
const tagOf = data => '"' + createHash('sha1').update(data).digest('base64url') + '"'
const pack = {br: promisify(zlib.brotliCompress), gzip: promisify(zlib.gzip)}, packed = keep(24e6), said = keep(40e6)
// The smallest form the browser reads. It happens beside the server's own work, once for each version.
async function smaller(req, tag, data, best = 5) {
  const asked = String(req.headers['accept-encoding'] || ''), how = ['br', 'gzip'].find(name => new RegExp('\\b' + name + '\\b(?!\\s*;\\s*q=0(?:\\.0*)?\\s*(?:,|$))').test(asked))
  if (!how || data.length < 1400) return {data}
  const name = how + best + tag
  let out = packed.get(name)
  if (!out) {
    out = await pack[how](data, how === 'br' ? {params: {[zlib.constants.BROTLI_PARAM_QUALITY]: best, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length}} : {level: Math.min(best, 9)})
    packed.set(name, out, out.length)
  }
  return {data: out, headers: {'content-encoding': how}}
}
const same = (req, tag) => String(req.headers['if-none-match'] || '').split(',').some(t => t.trim().replace(/^W\//, '') === tag)

// The pages' own code. Its address names its content, so a browser that has it never asks again.
const codes = new Map()
function code(file) {
  const now = stamp(file), known = codes.get(file)
  if (known?.now === now) return known
  const data = fs.readFileSync(file), next = {now, data, tag: tagOf(data)}
  codes.set(file, next)
  return next
}
const versionOf = file => { try { return code(file).tag.slice(1, 12) } catch { return '0' } }
async function sendCode(req, res, file, version) {
  if (!fs.statSync(file, {throwIfNoEntry: false})) throw new HubError(404, 'Not found')
  // A part keeps its name for good, so half a one must never be kept.
  const {data, tag} = code(file), part = path.dirname(file) === at('dist/parts'), lasting = part ? split().all?.[path.basename(file)] === data.length : version === tag.slice(1, 12)
  const headers = {'content-type': types[path.extname(file)], 'cache-control': lasting ? 'public, max-age=31536000, immutable' : part ? 'no-store' : 'no-cache', etag: tag, vary: 'accept-encoding'}
  if (same(req, tag)) { res.writeHead(304, headers); return res.end() }
  const out = await smaller(req, tag, data, 9)
  res.writeHead(200, {...headers, ...out.headers, 'content-length': out.data.length})
  res.end(req.method === 'HEAD' ? undefined : out.data)
}

// file: a path, or {data, type} for bytes that are not a file here.
function send(req, res, file, headers = {}) {
  const s = file?.data ? {size: file.data.length} : file && fs.statSync(file, {throwIfNoEntry: false})
  if (!s || s.isFile && !s.isFile()) throw new HubError(404, 'Not found')
  headers = {'content-type': file.type || types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes', ...headers}
  // An address with the file's own version never means anything else, and letters stay as they are. The rest is asked for again and mostly answered with "you have it".
  if (!file.data && new URL(req.url, 'http://localhost').searchParams.get('v') === stamp(file)) headers['cache-control'] = 'private, max-age=31536000, immutable'
  else if (path.extname(String(file)) === '.woff2') headers['cache-control'] = 'public, max-age=604800'
  const tag = headers.etag = file.data ? tagOf(file.data) : '"' + stamp(file) + '"'
  if (same(req, tag)) { delete headers['content-type']; res.writeHead(304, headers); return res.end() }
  // Browsers ask for part of a video or a sound when someone skips through it.
  const range = (!req.headers['if-range'] || req.headers['if-range'] === tag) && req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
  let start = 0, end = s.size - 1, code = 200
  if (range && (range[1] || range[2]) && s.size) {
    start = range[1] ? Number(range[1]) : Math.max(0, s.size - Number(range[2]))
    end = range[1] && range[2] ? Math.min(Number(range[2]), end) : end
    if (start > end) { res.writeHead(416, {'content-range': 'bytes */' + s.size}); return res.end() }
    code = 206
    headers['content-range'] = `bytes ${start}-${end}/${s.size}`
  }
  headers['content-length'] = s.size ? end - start + 1 : 0
  res.writeHead(code, headers)
  if (req.method === 'HEAD' || !s.size) return res.end()
  if (file.data) return res.end(file.data.subarray(start, end + 1))
  // Someone who goes away in the middle must not leave the file open here.
  pipeline(fs.createReadStream(file, {start, end}), res, () => {})
}

const clean = value => String(value).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c])
// The parts of the pages that load on their own, from scripts/build.mjs. Without the list the pages still work, one step slower.
let parts = {}, partsAt
function split() {
  try {
    const file = at('dist/parts.json'), now = stamp(file)
    if (now !== partsAt) { parts = readJson(file, {}); partsAt = now; if (!Array.isArray(parts?.first) || !parts.pages) parts = {} }
  } catch { parts = {}; partsAt = null }
  return parts
}
function partsOf(id) {
  const {first = [], pages = {}} = split()
  return [...new Set([...first, ...pages[id] || []])].filter(name => /^[\w.-]+\.js$/.test(name))
}
// Everything the page needs is asked for at once: its own part and its data do not wait for the code before them.
async function page(req, res, name, query) {
  const id = {feedback: get['/api/feedback'] ? 'feedback' : 'notes', design: 'documents', tracking: 'tracker'}[name] ?? name, files = partsOf(id)
  const data = ['/api/review' + (wholePages.has(id) ? '' : '?short=yes'), '/api/project' + (id === 'documents' ? '' : '?text=no')]
  // The page of the agents' eyes asks with more behind its address, so its answer cannot be guessed here.
  if (id && id !== 'eyes' && get['/api/' + id] && !query) data.push('/api/' + id)
  if (!id) data.push('/api/agents?tail=no', '/api/builds')
  const html = fs.readFileSync(at('index.html'), 'utf8').replaceAll('{{name}}', clean(config().name)).replace('{{zone}}', clean(config().timeZone)).replace('{{light}}', clean(config().colors.light)).replace('{{dark}}', clean(config().colors.dark))
    .replace('/dist/app.js', '/dist/app.js?v=' + versionOf(at('dist/app.js'))).replace('/dist/app.css', '/dist/app.css?v=' + versionOf(at('dist/app.css')))
    .replace('{{parts}}', files.map(file => `<link rel="modulepreload" href="/dist/parts/${file}">`).join('')).replace('{{data}}', JSON.stringify(data))
  const body = Buffer.from(html), tag = tagOf(body), headers = {'content-type': types['.html'], 'cache-control': 'no-cache', etag: tag, vary: 'accept-encoding'}
  if (same(req, tag)) { res.writeHead(304, headers); return res.end() }
  const out = await smaller(req, tag, body)
  res.writeHead(200, {...headers, ...out.headers, 'content-length': out.data.length})
  res.end(req.method === 'HEAD' ? undefined : out.data)
}

async function answer(req, res) {
  // Open pages ask every few seconds. What they already have is not sent again, and
  // the rest is packed: it may go to a phone.
  const reply = async (value, code = 200) => {
    let data = Buffer.from(JSON.stringify(value)), about = {}
    const tag = tagOf(data), headers = {'content-type': 'application/json', 'cache-control': mine.unkept.some(at => req.url.startsWith(at)) ? 'no-store' : 'no-cache', etag: tag, vary: 'accept-encoding'}
    if (code === 200 && req.method === 'GET') {
      if (same(req, tag)) { res.writeHead(304, headers); return res.end() }
      // A page that asks again says which answer it has. When that one is still here, only what changed goes out.
      const has = req.headers['x-hub-has'], had = has && has !== tag && said.get(req.url + has)
      if (data.length > 4000) said.set(req.url + tag, data, data.length)
      if (had || has === tag) {
        const patch = Buffer.from(JSON.stringify(had ? difference(JSON.parse(had), JSON.parse(data)) : null))
        if (patch.length < data.length / 2) { data = patch; about = {'x-hub-changes': tag, 'cache-control': 'no-store'}; delete headers.etag }
      }
    }
    const out = await smaller(req, about['x-hub-changes'] ? tagOf(data) : tag, data)
    res.writeHead(code, {...headers, ...about, ...out.headers, 'content-length': out.data.length})
    res.end(req.method === 'HEAD' ? undefined : out.data)
  }
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('referrer-policy', 'same-origin')
  res.setHeader('x-frame-options', 'SAMEORIGIN')
  res.setHeader('cross-origin-resource-policy', 'same-origin')
  try {
    const host = req.headers.host || ''
    const own = ['localhost:' + port, '127.0.0.1:' + port].includes(host)
    if (!own && !config().allowedHosts.includes(host)) throw new HubError(403, 'This address is not on the hub\'s list. Add it to allowedHosts in hub.config.json.')
    const url = new URL(req.url, 'http://localhost'), p = decodeURIComponent(url.pathname)
    if (req.method === 'POST') {
      const origin = req.headers.origin
      if (origin !== 'https://' + host && !(own && origin === 'http://' + host)) throw new HubError(403, 'Changes come from the hub\'s own pages only')
      if (!req.headers['content-type']?.startsWith('application/json')) throw new HubError(415, 'Send JSON')
      if (post[p]) return await reply(await post[p](await body(req)))
      if (p.startsWith('/api/review/')) { act(p.slice('/api/review/'.length), await body(req)); return await reply(review()) }
      throw new HubError(404, 'Not found')
    }
    if (!['GET', 'HEAD'].includes(req.method)) throw new HubError(405, 'Not allowed')
    if (get[p]) return await reply(await get[p](url.searchParams))
    if (p.startsWith('/api/sounds/')) return send(req, res, await sound(p.slice('/api/sounds/'.length)))
    // Briefs, reports and logs open as plain text.
    if (p === '/api/agents/file') return send(req, res, agentFile(url.searchParams.get('path')), {'content-type': types['.txt']})
    if (p === '/api/agents/log') return send(req, res, agentLog(url.searchParams.get('id')), {'content-type': types['.txt']})
    if (p === '/api/builds/log') return send(req, res, buildLog(url.searchParams.get('id')), {'content-type': types['.txt']})
    if (pages.has(p.slice(1).split('/')[0]) && !p.startsWith('/api/')) return await page(req, res, p.slice(1).split('/')[0], url.search)
    if (p.startsWith('/dist/')) { const file = local(p, url.searchParams); if (!file) throw new HubError(404, 'Not found'); return await sendCode(req, res, file, url.searchParams.get('v')) }
    send(req, res, local(p, url.searchParams))
  } catch (e) {
    if (res.headersSent) return res.destroy()
    if (e instanceof HubError) return reply({error: e.message}, e.status)
    if (e instanceof URIError || e instanceof SyntaxError) return reply({error: 'That request could not be read'}, 400)
    console.error(e)
    reply({error: 'Something went wrong in the hub. The terminal it runs in says what.'}, 500)
  }
}
const server = http.createServer(answer)
server.on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e
  console.error(`Port ${port} is already in use. Close what is using it, or change "port" in hub.config.json.`)
  process.exit(98)
})
server.listen(port, '127.0.0.1', () => {
  console.log(`${config().name}: http://localhost:${port}`)
  // Windows tries ::1 for localhost first, and loses a fifth of a second on every connection nobody answers there.
  const second = http.createServer(answer).on('error', e => console.warn('Only answering on 127.0.0.1:', e.code))
  second.listen(port, '::1')
  watchServer([server, second], hub)
  mine.start()
  writeJson(hubFile, {pid: process.pid, port})
  // The queue moves and new files are noticed even while no page is open.
  const beat = () => { try { tick(); refresh() } catch (e) { console.error(e.message) } }
  beat()
  setInterval(beat, 4000).unref()
  setInterval(() => { try { takeAsked() } catch (e) { console.error(e.message) } }, 1500).unref()
})
