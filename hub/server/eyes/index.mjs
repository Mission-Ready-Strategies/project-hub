// The Agent eyes page. The page asks every few seconds and each time is one look, so nothing is watched while no page is open.
import fs from 'node:fs'
import path from 'node:path'
import {mockups} from '../catalog.mjs'
import {root} from '../config.mjs'
import {HubError, need} from '../files.mjs'
import {pictureFile} from './pictures.mjs'
import {hours, look, seen, sessionName} from './watch.mjs'

const shown = 120, patience = 1500, gone = 10e3
let asked = 0, looking = null, trouble = null

const toolName = name => String(name || '').replace(/^mcp__.+?__/, '').replaceAll('_', ' ')
export async function eyes(query) {
  asked = Date.now()
  looking ||= look(() => Date.now() - asked < gone).catch(e => { console.error(e); trouble = e.message }).finally(() => { looking = null })
  // The first look can take a while. The page shows what there is by then, and the rest the next time it asks.
  await Promise.race([looking, new Promise(done => setTimeout(done, patience))])
  if (trouble) {
    const said = trouble
    trouble = null
    throw new HubError(500, 'The pictures could not be read: ' + said)
  }
  const all = seen(), session = query.get('session'), agent = query.get('agent')
  const inSession = all.filter(e => !session || e.session === session), found = inSession.filter(e => !agent || e.agent === agent)
  const names = new Map([...new Set(all.map(e => e.session))].map(id => [id, sessionName(id)]))
  return {hours, reading: !!looking, total: found.length, sessions: [...names].map(([id, name]) => ({id, name})), agents: [...new Set(inSession.map(e => e.agent))].sort((a, b) => a.localeCompare(b)),
    list: found.slice(0, shown).map(({tool, label, ...e}) => ({...e, session: names.get(e.session), what: [toolName(tool), label].filter(Boolean).join(': '), url: '/eyes-files/' + e.image}))}
}

// Copies a picture into the mockups, where it can be drawn on.
export function eyesAct({action, id}) {
  need(action === 'mark up', 'Unknown action')
  const event = seen().find(e => e.id === id), from = event && pictureFile(event.image)
  need(from, 'That picture is not there any more', 404)
  need(!from.endsWith('.gif'), 'Only a still picture can be marked up')
  const agent = event.agent.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'agent'
  const file = `agent-eyes/${agent}-${event.image.slice(0, 6)}${path.extname(from)}`, to = path.join(root, 'Planning/mockups', file)
  fs.mkdirSync(path.dirname(to), {recursive: true})
  fs.copyFileSync(from, to)
  mockups.forget()
  return {url: '/mockups/' + file}
}
