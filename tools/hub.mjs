#!/usr/bin/env node
// The hub from the command line, for agents and scripts. The hub has to be
// running (npm start). Run it without anything after it to see what it can do.
import {config, npm} from '../hub/server/config.mjs'
import {buildCommands, buildHelp} from './build-commands.mjs'

const help = `node tools/hub.mjs <what> [action] ...

  status                                    what is ready, open and running
  note list [asset]                         open notes, with where each one is
  note add <asset> "text"                   add a note
  note fix <asset> <number> --why "text"    say a note is fixed and how
  asset list                                every asset and mockup with its status
  asset start <asset>                       mark it In progress
  asset ready <asset>                       pass the audit: ready for the owner
  brief list
  brief add "title" --agent chatgpt|claude --file brief.md
            [--asset id] [--lane name] [--model name] [--effort high] [--hold]
  brief queue|hold|stop <brief>
  queue on|off
  agent add "name" [--id id] [--agent chatgpt|claude] [--model name] [--latest "text"] [--note "text"]
            [--pid number | --run id]       a process or Claude run the hub can watch
  agent update <id> [--status done|failed|stopped|paused] [--latest "text"] [--note "text"]
  agent open                                who is open for more than ${config().agents.longest} minutes; ends with 1 when somebody is
  doc find "words"                          look here before you research: every document with these words
  rule list
  rule add "title" --body "text" [--group name] [--from "where it came from"]
  item list [goal|milestone|task|issue|playtest]
  item add "title" [--kind task] [--parent id] [--due 2026-01-31] [--owner name] [--area name] [--notes "text"]
           [--waits-for name --step "what to do there" --link /assets]   whose turn it is, and for what
  item update <id> [--status queued|progress|blocked|done] [--title ...]
  item move <id> --before <id>|end          its place: goals and milestones stand in this order on the Goals page
${buildHelp}

  --by name     who is doing this (default: ${config().lead}, or the brief's id inside a brief)
  --json        print the raw answer
`
const words = [], options = {}
for (let args = process.argv.slice(2); args.length;) {
  const a = args.shift()
  if (!a.startsWith('--')) words.push(a)
  else if (['hold', 'json', 'help', 'apart'].includes(a.slice(2))) options[a.slice(2)] = true
  else {
    const value = args.shift()
    if (value === undefined) fail(a + ' needs a value after it')
    options[a.slice(2)] = value
  }
}
function fail(message) { console.error(message); process.exit(1) }

const base = 'http://localhost:' + (process.env.PORT || config().port)
async function ask(path, body) {
  let res
  try { res = await fetch(base + path, body && {method: 'POST', headers: {'content-type': 'application/json', origin: base}, body: JSON.stringify(body)}) }
  catch { fail('The hub is not running at ' + base + '. Start it with: ' + npm + ' start') }
  const out = await res.json()
  if (!res.ok) fail(out.error || 'The hub said ' + res.status)
  return out
}
async function call(path, body) {
  const out = await ask(path, body)
  if (options.json) { console.log(JSON.stringify(out, null, 2)); process.exit(0) }
  return out
}
const say = line => console.log(line)
const table = rows => {
  if (!rows.length) return say('Nothing here.')
  const wide = rows[0].map((_, i) => Math.min(60, Math.max(...rows.map(r => String(r[i] ?? '').length))))
  for (const row of rows) say(row.map((c, i) => i === row.length - 1 ? c : String(c ?? '').padEnd(wide[i])).join('  ').trimEnd())
}
const by = options.by || (process.env.HUB_BRIEF ? 'Brief ' + process.env.HUB_BRIEF.match(/^\d+/)?.[0] : config().lead)
const [what, action, ...rest] = words
const target = path => '/api/review/' + path.split('/').map(encodeURIComponent).join('/')
const must = (value, message) => value || fail(message)

function printNotes(reviews, only) {
  let count = 0
  for (const [id, r] of Object.entries(reviews)) for (const n of r.notes) {
    if (n.state !== 'Open' || only && id !== only) continue
    count++
    say(`${id} note ${n.number} (${r.status}): ${n.text}`)
    if (n.pin?.part) say('  part: ' + n.pin.part)
    if (n.screen) say('  screen: ' + JSON.stringify(n.screen))
    for (const m of n.marks || []) if (m.on) say('  marked: ' + m.on)
    if (n.shot) say('  picture: ' + n.shot)
  }
  if (!count) say('No open notes.')
}

const commands = {
  async status() {
    const [{reviews}, {agents, queue}, builds] = [await call('/api/review'), await call('/api/agents'), await call('/api/builds')]
    const list = Object.entries(reviews), count = s => list.filter(([, r]) => r.status === s).length
    say(`Ready for review: ${count('Ready for review')}   Queued: ${count('Queued')}   In progress: ${count('In progress')}   Approved: ${count('Approved')}`)
    say(`Open notes: ${list.reduce((n, [, r]) => n + r.notes.filter(x => x.state === 'Open').length, 0)}`)
    say(`Agent queue ${queue.on ? 'on' : 'paused'}, up to ${queue.limit}. Running: ${agents.filter(a => a.status === 'running').map(a => '\n  ' + a.name).join('') || 'none'}`)
    say(`Blender: ${builds.running.length} running, ${builds.waiting.length} waiting${builds.settings.paused ? ', paused' : ''}`)
  },
  note: {
    async list() { printNotes((await call('/api/review')).reviews, rest[0]) },
    async add() { const [id, text] = rest; must(text, 'Usage: note add <asset> "text"'); await call(target(id), {action: 'note', text, by}); say('Added.') },
    async fix() { const [id, note] = rest; must(note && options.why, 'Usage: note fix <asset> <number> --why "What changed"'); await call(target(id), {action: 'fix', note: Number(note), why: options.why, by}); say('Note ' + note + ' is marked fixed.') },
  },
  asset: {
    async list() { const {reviews} = await call('/api/review'); table(Object.entries(reviews).map(([id, r]) => [id, r.status, r.notes.filter(n => n.state === 'Open').length + ' open', r.name])) },
    async start() { await call(target(must(rest[0], 'Which one?')), {action: 'start'}); say('In progress.') },
    async ready() { await call(target(must(rest[0], 'Which one?')), {action: 'ready', by}); say('Ready for review.') },
  },
  brief: {
    async list() { table((await call('/api/agents')).agents.filter(a => a.source === 'brief').map(a => [a.id, a.status, a.who, a.name])) },
    async add() {
      const fs = await import('node:fs')
      must(rest[0] && options.file, 'Usage: brief add "title" --agent chatgpt|claude --file brief.md')
      const out = await call('/api/agents', {action: 'save', brief: {title: rest[0], agent: options.agent || 'claude', model: options.model, effort: options.effort, lane: options.lane, asset: options.asset, hold: options.hold, body: fs.readFileSync(options.file, 'utf8')}})
      say('Saved as ' + out.made + (options.hold ? ', on hold.' : out.queue.on ? ', in the queue.' : '. The queue is paused, so it waits.'))
    },
    async queue() { await call('/api/agents', {action: 'queue', id: must(rest[0], 'Which brief?')}); say('In the queue.') },
    async hold() { await call('/api/agents', {action: 'hold', id: must(rest[0], 'Which brief?')}); say('On hold.') },
    async stop() { await call('/api/agents', {action: 'stop', id: must(rest[0], 'Which brief?')}); say('Stopping.') },
  },
  queue: {
    async on() { await call('/api/agents', {action: 'on'}); say('The queue is on.') },
    async off() { await call('/api/agents', {action: 'off'}); say('The queue is paused. Running agents carry on.') },
  },
  agent: {
    async open() {
      const {agents, now} = await call('/api/agents'), late = agents.filter(a => a.late)
      if (!late.length) return say('Nobody is open for too long.')
      table(late.map(a => [a.id, a.name, 'open for ' + Math.round((now - a.late.open) / 6e4) + ' minutes']))
      process.exit(1)
    },
    async add() { const {id, agent, model, latest, note, pid, run} = options; const out = await call('/api/agents', {action: 'record', agent: {id, name: must(rest[0], 'Name the agent'), agent, model, latest, note, pid, run}}); say('Added as ' + out.id) },
    async update() { const {status, latest, model, note, pid, run} = options; await call('/api/agents', {action: 'record', agent: {id: must(rest[0], 'Which agent?'), status, latest, model, note, pid, run}}); say('Updated.') },
  },
  doc: {
    async find() {
      const query = must(rest.join(' '), 'Find what?'), has = d => query.toLowerCase().split(/\s+/).every(w => (d.title + ' ' + (d.markdown || '')).toLowerCase().includes(w))
      const {hits} = await call('/api/documents/find?q=' + encodeURIComponent(query)), {documents} = await call('/api/project'), found = documents.filter(d => hits.some(h => h.id === d.id) || has(d))
      found.length ? table(found.map(d => [d.file, d.title, d.answer || ''])) : say('Nobody wrote about that yet.')
    },
  },
  rule: {
    async list() { for (const r of (await call('/api/rules')).rules) say(`R${r.number}. ${r.title} (${r.group})`) },
    async add() { must(rest[0] && options.body, 'Usage: rule add "title" --body "text"'); const {rules} = await call('/api/rules', {rule: {title: rest[0], body: options.body, group: options.group, from: options.from}}); say('Saved as R' + Math.max(...rules.map(r => r.number))) },
  },
  item: {
    async list() { const kind = rest[0]?.toLowerCase(); table((await call('/api/project')).items.filter(i => !kind || i.kind.toLowerCase() === kind).map(i => [i.id, i.kind, i.status, i.title])) },
    async add() { const {items} = await call('/api/project', {collection: 'items', record: item({title: must(rest[0], 'Give it a title')})}); say('Saved as ' + items.at(-1).id) },
    async update() { await call('/api/project', {collection: 'items', record: item({id: must(rest[0], 'Which item?')})}); say('Saved.') },
    async move() { const {before} = options; must(rest[0] && before, 'Usage: item move <id> --before <id>|end'); await call('/api/project', {collection: 'items', action: 'move', record: {id: rest[0]}, before: before === 'end' ? '' : before}); say('Saved.') },
  },
  build: buildCommands({ask, call, say, must, options, rest}),
}
function item(base) {
  const record = {...base}
  for (const key of ['title', 'parent', 'due', 'owner', 'area', 'notes']) if (options[key] !== undefined) record[key] = options[key]
  for (const [key, option] of [['waitsFor', 'waits-for'], ['step', 'step'], ['link', 'link']]) if (options[option] !== undefined) record[key] = options[option]
  if (options.kind) record.kind = options.kind.charAt(0).toUpperCase() + options.kind.slice(1).toLowerCase()
  if (options.status) record.status = {queued: 'Queued', progress: 'In progress', 'in progress': 'In progress', blocked: 'Blocked', done: 'Done'}[options.status.toLowerCase()] || options.status
  return record
}
const command = typeof commands[what] === 'function' ? commands[what] : commands[what]?.[action || 'list']
if (!command || options.help) { console.log(help); process.exit(what && !options.help ? 1 : 0) }
await command()
