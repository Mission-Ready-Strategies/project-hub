// The Agent eyes page: the pictures agents of this project look at. A worker reads them; this hands it the questions.
import fs from 'node:fs'
import path from 'node:path'
import {Worker} from 'node:worker_threads'
import {mockups} from '../catalog.mjs'
import {root} from '../config.mjs'
import {HubError, need} from '../files.mjs'
import {mine} from '../own.mjs'
import {pictureFile} from './pictures.mjs'

let worker = null, n = 0, rest = null
const open = new Map()
function end(why) {
  worker?.terminate()
  worker = null
  for (const {no} of open.values()) no(new HubError(500, why))
  open.clear()
}
function ask(what, ask) {
  if (!worker) {
    worker = new Worker(new URL('./worker.mjs', import.meta.url))
    worker.unref()
    worker.on('message', ({n, value, error}) => { const call = open.get(n); open.delete(n); if (error) call?.no(new HubError(500, error)); else call?.yes(value) })
    worker.on('error', e => { console.error(e); end('The pictures could not be read: ' + e.message) })
  }
  // Nobody looks for five minutes: what it remembers makes room.
  clearTimeout(rest)
  rest = setTimeout(() => end('The page was closed'), 3e5).unref()
  return new Promise((yes, no) => { open.set(++n, {yes, no}); worker.postMessage({n, what, ask}) })
}

// What the project calls its agents, so a picture has the name everybody knows.
function names() {
  const all = mine.agents(), by = key => Object.fromEntries(all.filter(a => a[key]).map(a => [a[key], a.name]))
  return {runs: by('run'), threads: by('thread'), ids: by('id')}
}
export const eyes = query => ask('eyes', {session: query.get('session'), agent: query.get('agent'), names: names()})

// Copies a picture into the mockups, where it can be drawn on.
export async function eyesAct({action, id}) {
  need(action === 'mark up', 'Unknown action')
  const event = await ask('find', {id}), from = event && pictureFile(event.image)
  need(from, 'That picture is not there any more', 404)
  need(!from.endsWith('.gif'), 'Only a still picture can be marked up')
  const agent = event.agent.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'agent'
  const file = `agent-eyes/${agent}-${event.image.slice(0, 6)}${path.extname(from)}`, to = path.join(root, 'Planning/mockups', file)
  fs.mkdirSync(path.dirname(to), {recursive: true})
  fs.copyFileSync(from, to)
  mockups.forget()
  return {url: '/mockups/' + file}
}
