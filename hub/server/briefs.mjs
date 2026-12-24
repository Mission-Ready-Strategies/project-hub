// Briefs: Planning/briefs/<number>-<name>.md. The lines between the two --- marks
// say who does the work and where it stands; everything after is the brief itself.
// A file without those lines is a brief somebody handed over by hand: it opens as
// text and never enters the queue.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {root} from './config.mjs'
import {need, text, write} from './files.mjs'

export const briefFolder = path.join(root, 'Planning/briefs')
export const statuses = ['held', 'queued', 'running', 'done', 'failed', 'stopped']
export const makers = {chatgpt: 'ChatGPT', claude: 'Claude'}
export const efforts = ['low', 'medium', 'high', 'xhigh', 'max']
const keys = ['title', 'agent', 'model', 'effort', 'lane', 'asset', 'status', 'priority', 'made']
const idShape = /^[a-z0-9][a-z0-9-]*$/
const modelShape = /^[\w./:[\]-]*$/

export function parseBrief(id, raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  const head = {}, extra = []
  for (const line of match ? match[1].split(/\r?\n/) : []) {
    const at = line.indexOf(':')
    const key = at > 0 ? line.slice(0, at).trim().toLowerCase() : ''
    if (keys.includes(key)) head[key] = line.slice(at + 1).trim().replace(/^(["'])(.*)\1$/, '$2')
    else if (line.trim()) extra.push(line)
  }
  const body = (match ? match[2] : raw).trim()
  return {
    queued: !!match,
    // Lines the hub does not know stay in the file.
    id, body, extra, title: head.title || body.match(/^#\s+(.+)$/m)?.[1] || id.replace(/^\d+-/, '').replace(/-/g, ' '),
    agent: makers[head.agent] ? head.agent : 'claude', model: modelShape.test(head.model || '') ? head.model || '' : '', effort: efforts.includes(head.effort) ? head.effort : '',
    lane: head.lane || '', asset: head.asset || '', made: head.made || '',
    // A brief without a clear status never starts by itself.
    status: statuses.includes(head.status) ? head.status : 'held', priority: Number(head.priority) || 0,
  }
}
export const briefFile = id => idShape.test(id) ? path.join(briefFolder, id + '.md') : null

export function readBrief(id) {
  const file = briefFile(id)
  return file && fs.existsSync(file) ? parseBrief(id, fs.readFileSync(file, 'utf8')) : null
}
export function briefs() {
  fs.mkdirSync(briefFolder, {recursive: true})
  return names().sort((a, b) => a.localeCompare(b, undefined, {numeric: true})).map(readBrief).filter(b => b.queued)
}
const names = () => fs.readdirSync(briefFolder).filter(n => n.endsWith('.md') && idShape.test(n.slice(0, -3))).map(n => n.slice(0, -3))
export function saveBrief(brief) {
  const line = value => String(value).replace(/\s+/g, ' ').trim()
  write(briefFile(brief.id), '---\n' + [...keys.filter(k => brief[k]).map(k => k + ': ' + line(brief[k])), ...brief.extra || []].join('\n') + '\n---\n\n' + brief.body.trim() + '\n')
  return brief
}
// Everything a person writes in a brief, without where it stands in the queue.
export const briefRevision = b => createHash('sha256').update(JSON.stringify([b.title, b.body, b.agent, b.model, b.effort, b.lane, b.asset])).digest('hex').slice(0, 16)
export const setBrief = (id, change) => saveBrief({...readBrief(id), ...change})

export function makeBrief(data) {
  const title = text(data.title, 120), body = text(data.body, 60000)
  need(title, 'Give the brief a title')
  need(body, 'Write what the agent should do')
  need(makers[data.agent], 'Choose ChatGPT or Claude')
  need(!data.effort || efforts.includes(data.effort), 'Choose an effort from the list')
  // The page gives a new brief a mark. When the answer to a save got lost and it is sent again, it is the same brief.
  const made = /^[a-z0-9]{8}$/.test(data.made || '') ? data.made : '', twin = !data.id && made && briefs().find(b => b.made === made)
  // It started meanwhile, so what was asked for is done.
  if (twin && !['held', 'queued'].includes(twin.status)) return twin
  const old = data.id ? readBrief(data.id) : twin || null
  need(!data.id || old, 'That brief is not here any more', 404)
  need(!old || old.status !== 'running', 'This brief is running. Stop it before changing it.', 409)
  need(!old || twin || data.revision === undefined || data.revision === briefRevision(old), 'The file of this brief changed while you had it open. Copy what you wrote, close this and open the brief again.', 409)
  const top = Math.max(0, ...names().map(id => parseInt(id) || 0))
  const slug = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-$/, '') || 'brief'
  const name = value => text(value, 120).replace(/[^\w./:[\]-]+/g, '-')
  return saveBrief({
    extra: old?.extra, id: old?.id || String(top + 1).padStart(3, '0') + '-' + slug, title, body, agent: data.agent, model: name(data.model), effort: data.effort || '',
    lane: name(data.lane), asset: name(data.asset), status: data.hold ? 'held' : 'queued', priority: old?.priority || 0, made: old?.made || made,
  })
}
