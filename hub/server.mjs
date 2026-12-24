// The hub's web server. It listens on this computer only. Pages from other
// origins cannot reach it: every request must name a host the hub knows, and
// every change must come from the hub's own page (or tools/hub.mjs).
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {agentAct, agentFile, agentLog, agents, draft, tick} from './server/agents.mjs'
import {buildAct, builds, takeAsked} from './server/builds.mjs'
import {assetFile, assets, mockupFile, mockupName, mockups, publicAsset} from './server/catalog.mjs'
import {config, root} from './server/config.mjs'
import {eyes, eyesAct} from './server/eyes/index.mjs'
import {pictureFile} from './server/eyes/pictures.mjs'
import {HubError, stamp, types, writeJson} from './server/files.mjs'
import {buildLog, hubFile} from './server/line.mjs'
import {mine} from './server/own.mjs'
import {plannedBuilds, plannedBuildsAct} from './server/planned-builds/index.mjs'
import {kitFile, playground} from './server/playground.mjs'
import {documentImage, project, saveProject} from './server/project.mjs'
import {watchServer} from './server/restart.mjs'
import {act, approveMany, beforeFile, refresh, reviews, shots} from './server/reviews.mjs'
import {rules, saveRule} from './server/rules.mjs'
import {sound, sounds} from './server/sounds.mjs'

const hub = path.dirname(fileURLToPath(import.meta.url))
const port = Number(process.env.PORT || config().port)
const at = file => path.join(hub, file)
const fingerprint = file => Math.round(fs.statSync(file, {throwIfNoEntry: false})?.mtimeMs || 0).toString(36)
const built = () => fingerprint(at('dist/app.js')) + fingerprint(at('dist/app.css'))
const pages = new Set(['', 'agents', 'builds', 'planned-builds', 'tracker', 'milestones', 'goals', 'assets', 'store-art', 'sounds', 'notes', 'feedback', 'playground', 'mockups', 'eyes', 'documents', 'rules', ...mine.pages])

const about = () => { const {name, tagline, reviewer, lead, auditFirst, unit, feedback, rules} = config(); return {name, tagline, reviewer, lead, auditFirst, unit, files: {notes: feedback + '/notes.md', rules}, built: built()} }
const review = () => { const records = reviews(), {list, problems} = assets(); return {...about(), assets: list.map(publicAsset), mockups: mockups().map(({local, ...m}) => ({...m, name: mockupName(m.file)})), reviews: records, problems} }

const manifest = () => ({name: config().name, short_name: config().name, start_url: '/', scope: '/', display: 'standalone', background_color: config().colors.dark, theme_color: config().colors.dark,
  icons: [180, 192, 512].map(n => ({src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png'}))})
const get = {
  '/site.webmanifest': manifest,
  '/api/config': about,
  '/api/review': review,
  '/api/project': project,
  '/api/rules': rules,
  '/api/agents': agents,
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
  const [first, ...rest] = p.slice(1).split('/')
  const tail = rest.join('/')
  if (first === 'files') return assetFile(rest[0], rest[1] || '')
  if (first === 'before' && rest.length > 1) return beforeFile(rest.slice(0, -1).join('/'), rest.at(-1).replace(/\..*$/, ''))
  if (first === 'mockup-files') return mockupFile(tail)
  if (first === 'eyes-files') return pictureFile(tail)
  if (first === 'ui' && rest[0] === 'live') return kitFile(rest.slice(1).join('/'))
  if (first === 'shots') return /^[\w-]+\.(jpg|png)$/.test(tail) ? path.join(shots, tail) : null
  if (first === 'dist' && /^app\.(js|css)$/.test(tail)) return at('dist/' + tail)
  if (!rest.length && /^[\w-]+\.(svg|png|woff2|txt)$/.test(first)) return at('public/' + first)
  if (p === '/api/document-image') return documentImage(query.get('path'))
  return null
}

// file: a path, or {data, type} for bytes that are not a file here.
function send(req, res, file, headers = {}) {
  const s = file?.data ? {size: file.data.length} : file && fs.statSync(file, {throwIfNoEntry: false})
  if (!s || s.isFile && !s.isFile()) throw new HubError(404, 'Not found')
  headers = {'content-type': file.type || types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes', ...headers}
  // Browsers ask for part of a video or a sound when someone skips through it.
  const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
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
  fs.createReadStream(file, {start, end}).on('error', () => res.destroy()).pipe(res)
}

// The browser keeps what has its version in the address: a new version gets a new address.
function keeps(p, file, version) {
  if (!version || typeof file !== 'string' || !fs.existsSync(file)) return false
  if (p.startsWith('/dist/')) return version === fingerprint(file)
  return /^(image|model|video|audio)\//.test(types[path.extname(file).toLowerCase()]) && version === stamp(file)
}

const clean = value => String(value).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c])
function page(res) {
  const html = fs.readFileSync(at('index.html'), 'utf8').replaceAll('{{name}}', clean(config().name)).replace('{{light}}', clean(config().colors.light)).replace('{{dark}}', clean(config().colors.dark))
    .replace('/dist/app.js', '/dist/app.js?v=' + fingerprint(at('dist/app.js'))).replace('/dist/app.css', '/dist/app.css?v=' + fingerprint(at('dist/app.css')))
  res.writeHead(200, {'content-type': types['.html'], 'cache-control': 'no-store'})
  res.end(html)
}

async function answer(req, res) {
  // Open pages ask every few seconds. What they already have is not sent again, and
  // the rest is packed: it may go to a phone.
  const reply = (value, code = 200) => {
    let out = Buffer.from(JSON.stringify(value))
    const tag = '"' + createHash('sha1').update(out).digest('base64url') + '"', headers = {'content-type': 'application/json', 'cache-control': 'no-cache', etag: tag, vary: 'accept-encoding'}
    if (code === 200 && req.method === 'GET' && req.headers['if-none-match'] === tag) { res.writeHead(304, headers); return res.end() }
    if (out.length > 4000 && /\bgzip\b/.test(req.headers['accept-encoding'])) { out = gzipSync(out, {level: 3}); headers['content-encoding'] = 'gzip' }
    res.writeHead(code, {...headers, 'content-length': out.length})
    res.end(req.method === 'HEAD' ? undefined : out)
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
      if (post[p]) return reply(await post[p](await body(req)))
      if (p.startsWith('/api/review/')) { act(p.slice('/api/review/'.length), await body(req)); return reply(review()) }
      throw new HubError(404, 'Not found')
    }
    if (!['GET', 'HEAD'].includes(req.method)) throw new HubError(405, 'Not allowed')
    if (get[p]) return reply(await get[p](url.searchParams))
    if (p.startsWith('/api/sounds/')) return send(req, res, await sound(p.slice('/api/sounds/'.length)))
    // Briefs, reports and logs open as plain text.
    if (p === '/api/agents/file') return send(req, res, agentFile(url.searchParams.get('path')), {'content-type': types['.txt']})
    if (p === '/api/agents/log') return send(req, res, agentLog(url.searchParams.get('id')), {'content-type': types['.txt']})
    if (p === '/api/builds/log') return send(req, res, buildLog(url.searchParams.get('id')), {'content-type': types['.txt']})
    if (pages.has(p.slice(1).split('/')[0]) && !p.startsWith('/api/')) return page(res)
    const file = local(p, url.searchParams)
    send(req, res, file, keeps(p, file, url.searchParams.get('v')) ? {'cache-control': 'private, max-age=31536000, immutable'} : {})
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
