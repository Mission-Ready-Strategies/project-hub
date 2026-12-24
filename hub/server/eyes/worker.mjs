// Reading sessions of many megabytes takes a computer's full attention, so it happens beside the hub and never holds it up.
// The page asks every few seconds and each time is one look, so nothing is read while no page is open.
import path from 'node:path'
import {parentPort} from 'node:worker_threads'
import {hours, look, seen, sessionName} from './watch.mjs'

const shown = 120, patience = 1500, gone = 10e3
let asked = 0, looking = null, trouble = null

const toolName = name => String(name || '').replace(/^mcp__.+?__/, '').replaceAll('_', ' ')
// A file in some scratch folder goes by its name, one of the project by where it is.
const shortLabel = label => /^\/[^\n]*\.\w{2,4}$/.test(label || '') ? path.basename(label) : label
async function eyes({session, agent, names}) {
  asked = Date.now()
  looking ||= look(() => Date.now() - asked < gone, names).catch(e => { console.error(e); trouble = e.message }).finally(() => { looking = null })
  // The first look can take a while. The page shows what there is by then, and the rest the next time it asks.
  await Promise.race([looking, new Promise(done => setTimeout(done, patience))])
  if (trouble) {
    const said = trouble
    trouble = null
    throw new Error('The pictures could not be read: ' + said)
  }
  const all = seen(), inSession = all.filter(e => !session || e.session === session), found = inSession.filter(e => !agent || e.agent === agent)
  const sessions = new Map([...new Set(all.map(e => e.session))].map(id => [id, sessionName(id)]))
  return {hours, reading: !!looking, total: found.length, sessions: [...sessions].map(([id, name]) => ({id, name})), agents: [...new Set(inSession.map(e => e.agent))].sort((a, b) => a.localeCompare(b)),
    list: found.slice(0, shown).map(({tool, label, ...e}) => ({...e, session: sessions.get(e.session), what: [toolName(tool), shortLabel(label)].filter(Boolean).join(': '), url: '/eyes-files/' + e.image}))}
}
const answers = {eyes, find: ({id}) => seen().find(e => e.id === id) || null}
parentPort.on('message', async ({n, what, ask}) => {
  try { parentPort.postMessage({n, value: await answers[what](ask)}) } catch (e) { parentPort.postMessage({n, error: e.message}) }
})
