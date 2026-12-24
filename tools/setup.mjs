// Makes this hub yours: its name, its owner, its port, and the sample work cleared.
//   npm run setup                                    asks
//   npm run setup -- --name "My game" --clear        does not ask
//   npm run setup -- --into ../my-game               adds the hub to a project you already have
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import path from 'node:path'
import {createInterface} from 'node:readline/promises'
import {parseArgs} from 'node:util'
import {npm, root} from '../hub/server/config.mjs'
import {readJson, writeJson} from '../hub/server/files.mjs'
import {filled} from '../hub/server/planned-builds/shape.mjs'

const {values} = parseArgs({options: {
  name: {type: 'string'}, tagline: {type: 'string'}, icon: {type: 'string'}, owner: {type: 'string'}, port: {type: 'string'},
  clear: {type: 'boolean'}, keep: {type: 'boolean'}, into: {type: 'string'}, 'mark-sample': {type: 'boolean'}, help: {type: 'boolean'},
}})
if (values.help) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).slice(0, 4).map(l => l.slice(3)).join('\n')
    + '\n\n--name  --tagline (what kind of project)  --icon (a square picture in the project)  --owner  --port  --clear (remove the sample)  --keep (leave it)')
  process.exit(0)
}
const stop = why => { console.error(why); process.exit(1) }

// The sample work, as it was shipped (tools/sample.json). Setup removes a piece only
// while it is still exactly that, so nothing you made or changed is ever deleted.
const sampleFile = path.join(root, 'tools/sample.json')
const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 16)
const fileHash = file => {
  if (!fs.existsSync(file)) return null
  const bytes = fs.readFileSync(file)
  if (!/\.(md|html|css|js|json|py)$/.test(file)) return hash(bytes)
  const words = bytes.toString('utf8').replace(/\r\n/g, '\n')
  // Where a brief stands in the queue is not a change to it.
  return hash(file.includes('briefs') ? words.replace(/^---\n[\s\S]*?\n---\n/, '') : words)
}
const itemHash = i => hash(JSON.stringify([i.title, i.kind, i.notes || '']))
const buildHash = b => hash(JSON.stringify(b))
const noteHash = n => hash(JSON.stringify([n.number, n.at, n.text]))
// Files that only make sense together stay or go together.
const pieces = {
  Toolbox: {subjects: ['toolbox'], files: ['assets/toolbox/asset.json', 'assets/toolbox/build.py', 'assets/toolbox/preview.png', 'assets/toolbox/toolbox-closed.glb', 'assets/toolbox/toolbox-open.glb']},
  'Store art': {subjects: ['store-icon', 'store-thumb-1', 'store-ad-1'], files: ['asset.json', 'icon.jpg', 'thumbnail-1.jpg', 'ad-1.jpg'].map(f => 'assets/store/' + f)},
  Sounds: {files: ['sounds.json', 'workshop/door-bell.wav', 'workshop/drawer-1.wav', 'workshop/drawer-2.wav', 'workshop/lamp-hum.wav', 'screens/tap.wav', 'screens/paid.wav'].map(f => 'sounds/' + f)},
  'UI playground': {subjects: ['ui-playground'], files: ['Design/ui/index.html', 'Design/ui/kit.css', 'Design/ui/kit.js', 'Design/ui/settings.json', 'Design/ui/workbench.jpg']},
  'Job board mockup': {subjects: ['mockup/job-board.html'], files: ['Planning/mockups/job-board.html']},
  'Design document': {files: ['Planning/Documents/game-design.md']},
  'Page of research': {files: ['Planning/research/research-page.md']},
  'Desk lamp brief': {files: ['Planning/briefs/001-desk-lamp.md']},
  'Job board brief': {files: ['Planning/briefs/002-job-board-empty.md']},
}
const at = (...p) => path.join(root, ...p)
// For whoever looks after the template: run this after changing the sample.
function markSample() {
  const project = readJson(at('Planning/project.json'), {}), reviews = readJson(at('Planning/reviews.json'), {}), builds = readJson(at('Planning/builds.json'), [])
  writeJson(sampleFile, {
    files: Object.fromEntries(Object.values(pieces).flatMap(p => p.files).map(f => [f, fileHash(at(f))])),
    items: Object.fromEntries((project.items || []).map(i => [i.id, itemHash(i)])), overview: hash(project.overview || ''),
    builds: Object.fromEntries(builds.map(b => [b.id, buildHash(b)])),
    tagline: readJson(at('hub.config.json'), {}).tagline, notes: Object.values(reviews).flatMap(r => r.notes).map(noteHash),
  })
}
const sample = readJson(sampleFile, {files: {}, items: {}, builds: {}, notes: []})
const hasSample = () => Object.keys(sample.files).some(f => fs.existsSync(at(f)))
function clearSample() {
  // Everything is read before anything is deleted, so a file that can't be read leaves the sample as it was.
  let builds
  try {
    const written = readJson(at('Planning/builds.json'), [])
    builds = filled(written).filter((_, n) => sample.builds[written[n].id] !== buildHash(written[n]))
  } catch (e) { stop(e.message + '\nNothing of the sample was deleted.') }
  const kept = [], reviews = readJson(at('Planning/reviews.json'), {}), project = readJson(at('Planning/project.json'), {})
  for (const [name, {files, subjects = []}] of Object.entries(pieces)) {
    const there = files.filter(f => fs.existsSync(at(f)))
    if (!there.length) continue
    if (there.some(f => fileHash(at(f)) !== sample.files[f])) { kept.push(name); continue }
    for (const f of there) fs.rmSync(at(f))
    for (const folder of ['assets/toolbox', 'assets/store', 'sounds/workshop', 'sounds/screens', 'sounds']) if (fs.existsSync(at(folder)) && !fs.readdirSync(at(folder)).length) fs.rmdirSync(at(folder))
    for (const subject of subjects) {
      const record = reviews[subject]
      if (!record) continue
      const mine = record.notes.filter(n => !sample.notes.includes(noteHash(n)))
      for (const n of record.notes) if (!mine.includes(n) && /^Planning\/feedback\/shots\/[\w-]+\.(jpg|png)$/.test(n.shot || '')) fs.rmSync(at(n.shot), {force: true})
      if (mine.length) reviews[subject] = {...record, notes: mine}
      else delete reviews[subject]
    }
  }
  let items = project.items || []
  const shipped = i => sample.items[i.id] === itemHash(i)
  if (builds.some(b => sample.builds[b.id])) kept.push('Builds')
  // A sample milestone or goal that holds something of yours stays with it, and so does what a build of yours is made of.
  const wanted = new Set([...items.filter(i => !shipped(i)).map(i => i.id), ...builds.flatMap(b => [...b.items, ...b.out]).flatMap(i => [...i.tracker, i.milestone])])
  for (let grew = true; grew;) {
    grew = false
    for (const i of items) if (wanted.has(i.id) && i.parent && !wanted.has(i.parent)) { wanted.add(i.parent); grew = true }
  }
  items = items.filter(i => wanted.has(i.id))
  if (items.some(i => sample.items[i.id])) kept.push('Tracker items')
  writeJson(at('Planning/project.json'), {...project, overview: hash(project.overview || '') === sample.overview ? '' : project.overview, items})
  writeJson(at('Planning/reviews.json'), reviews)
  writeJson(at('Planning/builds.json'), builds)
  fs.rmSync(at('Planning/feedback/notes.md'), {force: true}) // the hub writes it again from reviews.json
  return kept
}
function port(value) {
  const n = Number(value)
  return Number.isInteger(n) && n > 1023 && n < 65536 ? n : stop('Choose a port from 1024 to 65535.')
}
function configure(folder, answers) {
  const file = path.join(folder, 'hub.config.json'), config = readJson(file, {})
  if (answers.name) config.name = answers.name
  if (answers.tagline !== undefined) config.tagline = answers.tagline
  else if (answers.clear && config.tagline === sample.tagline) config.tagline = ''
  if (answers.icon !== undefined) config.icon = answers.icon
  if (answers.owner) config.reviewer = answers.owner
  if (answers.port) config.port = port(answers.port)
  writeJson(file, config)
  const launch = path.join(folder, '.claude/launch.json')
  if (folder === root && fs.existsSync(launch)) {
    const all = readJson(launch, {}), hub = all.configurations?.find(c => c.name === 'hub')
    if (hub) { hub.port = config.port; writeJson(launch, all) }
  }
  return config
}

// Adding the hub to a project that is already there. Nothing that exists is overwritten.
function addTo(folder) {
  if (!fs.statSync(folder, {throwIfNoEntry: false})?.isDirectory()) stop('There is no folder at ' + folder)
  const inside = path.relative(root, folder)
  if (!inside || !inside.startsWith('..') && !path.isAbsolute(inside)) stop('Choose a folder outside this one.')
  const plan = [], walk = (from, to = from) => {
    if (fs.statSync(path.join(root, from)).isDirectory()) {
      for (const name of fs.readdirSync(path.join(root, from))) if (!['dist', 'node_modules', '.DS_Store', 'setup.mjs', 'sample.json', 'compare.mjs'].includes(name)) walk(path.join(from, name), path.join(to, name))
    } else plan.push([from, to])
  }
  // The hub's packages live in hub/, so they never mix with the project's own.
  walk('hub'); walk('tools')
  walk('package-lock.json', 'hub/package-lock.json')
  walk('hub.config.json'); walk('Planning/rules.md'); walk('Planning/Documents/how-review-works.md'); walk('Design/ui/README.md')
  // The hub writes these itself, so a project that has its own cannot share them.
  const written = ['Planning/project.json', 'Planning/builds.json', 'Planning/reviews.json', 'Planning/feedback/notes.md'].map(f => [f, f])
  const taken = [...plan, ...written].filter(([, to]) => fs.existsSync(path.join(folder, to)))
  if (taken.length || fs.existsSync(path.join(folder, 'hub/package.json')))
    stop('Nothing was copied, because these are already there:\n' + taken.slice(0, 12).map(([, to]) => '  ' + to).join('\n') + (taken.length > 12 ? '\n  and ' + (taken.length - 12) + ' more' : ''))
  for (const [from, to] of plan) {
    fs.mkdirSync(path.dirname(path.join(folder, to)), {recursive: true})
    fs.copyFileSync(path.join(root, from), path.join(folder, to))
  }
  const pack = readJson(path.join(root, 'package.json'), {})
  writeJson(path.join(folder, 'hub/package.json'), {...pack, scripts: {start: 'node start.mjs', doctor: 'node ../tools/doctor.mjs', build: 'node scripts/build.mjs', check: 'node scripts/check-controls.mjs && node scripts/check-times.mjs && tsc -p . && node scripts/build.mjs'}})
  writeJson(path.join(folder, 'Planning/project.json'), {overview: '', items: []})
  const later = []
  const add = (name, instead, say) => {
    const there = fs.existsSync(path.join(folder, name)), to = path.join(folder, there ? instead : name)
    fs.mkdirSync(path.dirname(to), {recursive: true})
    fs.writeFileSync(to, fs.readFileSync(path.join(root, name), 'utf8').replaceAll('`npm start`', '`npm --prefix hub start`'))
    if (there) later.push(say)
  }
  add('AGENTS.md', 'Planning/hub-guide.md', 'Add this line to your AGENTS.md: "Read Planning/hub-guide.md before you start."')
  if (!fs.existsSync(path.join(folder, 'CLAUDE.md'))) fs.writeFileSync(path.join(folder, 'CLAUDE.md'), '@AGENTS.md\n')
  else later.push('Add this line to your CLAUDE.md: @' + (fs.existsSync(path.join(folder, 'Planning/hub-guide.md')) ? 'Planning/hub-guide.md' : 'AGENTS.md'))
  add('.claude/settings.json', 'Planning/hub-claude-settings.json', 'Copy the permissions from Planning/hub-claude-settings.json into your .claude/settings.json, then delete that file.')
  const ignore = path.join(folder, '.gitignore'), had = fs.existsSync(ignore) ? fs.readFileSync(ignore, 'utf8') : ''
  const missing = ['.hub/', 'hub/dist/', 'node_modules/'].filter(l => !had.split(/\r?\n/).includes(l))
  if (missing.length) fs.writeFileSync(ignore, had + (had && !had.endsWith('\n') ? '\n' : '') + missing.join('\n') + '\n')
  return later
}

async function ask() {
  const now = readJson(path.join(root, 'hub.config.json'), {}), lines = createInterface({input: process.stdin, output: process.stdout})
  const question = async (words, old) => (await lines.question(words + (old ? ' (' + old + ')' : '') + ': ')).trim() || old
  const answers = {name: await question('Project name', now.name), tagline: await question('What kind of project it is, such as Roblox game', now.tagline === sample.tagline ? '' : now.tagline), icon: await question('Its icon, a square picture in this folder. Leave empty for the stand-in', now.icon), owner: await question('Who reviews the work', now.reviewer), port: await question('Port', String(now.port || 4330))}
  const clear = hasSample() && !/^n/i.test(await question('Clear the sample work? Anything you made or changed stays', 'yes'))
  lines.close()
  return {...answers, clear}
}

if (values['mark-sample']) markSample()
else if (values.into) {
  const folder = path.resolve(values.into)
  const later = addTo(folder)
  const config = configure(folder, {name: values.name || path.basename(folder), tagline: values.tagline || '', icon: values.icon, owner: values.owner, port: values.port})
  console.log(`The hub is in ${folder}.\n\nStart it:\n  cd "${folder}"\n  npm --prefix hub install\n  npm --prefix hub start\n\nThen open http://localhost:${config.port}`)
  if (later.length) console.log('\nThese files were already yours, so they were left alone:\n' + later.map(l => '  ' + l).join('\n'))
} else {
  const told = ['name', 'tagline', 'icon', 'owner', 'port', 'clear', 'keep'].some(k => values[k] !== undefined)
  if (!told && !process.stdin.isTTY) stop('Say what to change, for example: npm run setup -- --name "My game" --clear')
  const answers = told ? values : await ask()
  const config = configure(root, answers)
  const kept = answers.clear ? clearSample() : []
  console.log(`\n${config.name} is ready${answers.clear ? ', and the sample is gone' : ''}.${kept.length ? '\nYou changed these, so they are still here: ' + kept.join(', ') + '.' : ''}\nStart it with ${npm} start, then open http://localhost:${config.port}`)
}
