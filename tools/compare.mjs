// What differs between this hub and a project that uses it.
//   npm run compare -- ../my-game            shows it
//   npm run compare -- ../my-game --update   also brings the files the project never changed up to date
// The project's own parts are left out: the two own folders, its settings, icons and
// notes. A project that does without a file says so in its hub.config.json: "without": ["tools/blender.mjs"].
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {root} from '../hub/server/config.mjs'
import {readJson} from '../hub/server/files.mjs'

const words = process.argv.slice(2), update = words.includes('--update'), where = words.find(w => !w.startsWith('--'))
const stop = why => { console.error(why); process.exit(1) }
const folder = where && path.resolve(where)
if (!folder) stop('Say which project: npm run compare -- ../my-game')
if (!fs.existsSync(path.join(folder, 'hub/server'))) stop('There is no hub in ' + folder)

const git = (args, input) => execFileSync('git', args, {cwd: root, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'ignore']})
const own = /^hub\/(server|src)\/own\/|^hub\/public\/icon|^hub\/(dist|node_modules)\/|^hub\/hub\.config\.json$|\.DS_Store$/
const templateOnly = new Set(['setup.mjs', 'sample.json', 'compare.mjs'].map(n => 'tools/' + n))
const settings = [path.join(folder, 'hub.config.json'), path.join(folder, 'hub/hub.config.json')].find(f => fs.existsSync(f))
const without = new Set(settings ? readJson(settings, {}).without || [] : [])
const files = git(['ls-files', '--cached', '--others', '--exclude-standard', 'hub', 'tools']).split('\n').filter(f => f && fs.existsSync(path.join(root, f)) && !own.test(f) && !templateOnly.has(f) && !without.has(f))

const found = {same: [], behind: [], changed: [], missing: [], extra: []}
for (const file of files) {
  const there = path.join(folder, file)
  if (!fs.existsSync(there)) { found.missing.push(file); continue }
  if (fs.readFileSync(there).equals(fs.readFileSync(path.join(root, file)))) { found.same.push(file); continue }
  // Every version this hub ever had is in its git history. One of those is only old; anything else was changed there.
  let old = false
  try { git(['cat-file', '-e', git(['hash-object', '--stdin'], fs.readFileSync(there)).trim()]); old = true } catch {}
  found[old ? 'behind' : 'changed'].push(file)
}
const known = new Set(files)
for (const at of ['hub/server', 'hub/src', 'hub/scripts']) for (const e of fs.readdirSync(path.join(folder, at), {withFileTypes: true, recursive: true})) {
  const file = path.relative(folder, path.join(e.parentPath, e.name)).split(path.sep).join('/')
  if (e.isFile() && !known.has(file) && !own.test(file)) found.extra.push(file)
}

if (update) for (const file of [...found.behind, ...found.missing]) {
  fs.mkdirSync(path.dirname(path.join(folder, file)), {recursive: true})
  fs.copyFileSync(path.join(root, file), path.join(folder, file))
}
const list = (title, names) => names.length && console.log('\n' + title + '\n' + names.map(n => '  ' + n).join('\n'))
console.log(found.same.length + ' of ' + files.length + ' shared files are the same.')
list(update ? 'Brought up to date:' : 'Behind, never changed there. --update brings them up to date:', found.behind)
list(update ? 'Added:' : 'Not there yet. --update adds them:', found.missing)
list('Changed there. Bring the change here, or move it into an own folder:', found.changed)
list('Only there. Move it into an own folder, or delete it when it was removed here:', found.extra)

const pack = at => { const p = readJson(at, {}); return {...p.dependencies, ...p.devDependencies} }
const ours = pack(path.join(root, 'package.json')), theirs = pack([path.join(folder, 'hub/package.json'), path.join(folder, 'package.json')].find(f => fs.existsSync(f)) || '')
list('Packages with another version there, or not there:', Object.keys(ours).filter(n => ours[n] !== theirs[n]).map(n => n + ' ' + ours[n] + (theirs[n] ? ', there ' + theirs[n] : ', not there')))
