// Bundles the pages into hub/dist. Run by `npm start` when the source changed.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const hub = fileURLToPath(new URL('../', import.meta.url))
const dist = path.join(hub, 'dist')

// The source these pages were made from. By content, so a fresh checkout of pages
// that are kept in git does not count as old.
const mark = path.join(dist, 'source.txt')
function source() {
  const hash = createHash('sha256'), src = path.join(hub, 'src')
  for (const name of fs.readdirSync(src, {recursive: true}).map(n => n.split(path.sep).join('/')).sort()) {
    const file = path.join(src, name)
    if (!path.basename(name).startsWith('.') && fs.statSync(file).isFile()) hash.update(name + '\0').update(fs.readFileSync(file))
  }
  return hash.digest('hex')
}
const list = path.join(dist, 'parts.json'), folder = path.join(dist, 'parts')
export const built = () => {
  try {
    const {all} = JSON.parse(fs.readFileSync(list, 'utf8'))
    return ['app.js', 'app.css'].every(name => fs.existsSync(path.join(dist, name))) && Object.keys(all).length > 0 && Object.entries(all).every(([name, size]) => fs.statSync(path.join(folder, name)).size === size)
  } catch { return false }
}
// The hub gives these files out while they are made: each one is there whole, or as it was.
function put(file, contents) {
  const now = Buffer.from(contents)
  if (fs.existsSync(file) && fs.readFileSync(file).equals(now)) return
  fs.writeFileSync(file + '.new', now)
  fs.renameSync(file + '.new', file)
}
export const stale = () => !built() || !fs.existsSync(mark) || fs.readFileSync(mark, 'utf8').trim() !== source()

// Where the pages are cut into parts: what these files import from these places comes when it is needed.
// They are written as usual; here `import {Goals} from ...` becomes a piece that loads the real one (src/lib/later.jsx).
const cuts = {'src/app/app.jsx': /^@\/features\//, 'src/own/index.jsx': /^\.\//, 'src/app/project.jsx': /^@\/components\/record-editor$/,
  'src/features/assets/asset-review.jsx': /^\.\/model-stage$/}
// This one brings three.js.
const heavy = /\/model-stage\.jsx$/
const cut = {
  name: 'cut',
  setup(build) {
    build.onResolve({filter: /^(@|\.)\//}, async args => {
      const from = path.relative(hub, args.importer).split(path.sep).join('/')
      if (args.kind !== 'import-statement' || args.namespace !== 'file' || !cuts[from]?.test(args.path)) return
      const code = fs.readFileSync(args.importer, 'utf8'), words = args.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const names = code.match(new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${words}['"]`))?.[1].split(',').map(n => n.trim().split(/\s+as\s+/)[0]).filter(Boolean)
      // Only parts of a page can come later. Anything else is imported the plain way.
      if (!names?.length || !names.every(n => /^[A-Z]\w*[a-z]\w*$/.test(n))) return
      const {path: real, errors} = await build.resolve(args.path, {kind: 'dynamic-import', resolveDir: args.resolveDir})
      return errors.length ? {errors} : {path: real, namespace: 'later', pluginData: names}
    })
    build.onLoad({filter: /./, namespace: 'later'}, args => ({
      resolveDir: hub, loader: 'js',
      contents: `import {later} from '@/lib/later'\nconst get = () => import(${JSON.stringify(args.path)})\n`
        + args.pluginData.map(n => `export const ${n} = later('${n}', get, ${JSON.stringify(screens().get(n) || null)}, ${heavy.test(args.path)})`).join('\n'),
    }))
  },
}
// Which part is which page: from the lists of screens in app.jsx and own/index.jsx.
function screens() {
  const read = name => { try { return fs.readFileSync(path.join(hub, name), 'utf8') } catch { return '' } }, out = new Map()
  const add = (id, name) => out.set(name, [...out.get(name) || [], id])
  for (const [, quoted, bare, name] of (read('src/app/app.jsx').match(/const screens = \{([\s\S]*?)\n\}/)?.[1] || '').matchAll(/(?:'([^']*)'|([\w]+)): ([A-Z]\w*)/g)) add(quoted ?? bare, name)
  for (const [, id, name] of read('src/own/index.jsx').matchAll(/\{id: '([^']*)'[^}]*screen: (\w+)/g)) add(id, name)
  return out
}

export async function build() {
  // Loaded here, so pages that are already built need no packages to run.
  const {default: esbuild} = await import('esbuild')
  const began = Date.now(), from = source()
  fs.mkdirSync(dist, {recursive: true})
  const made = await esbuild.build({
    entryPoints: {app: path.join(hub, 'src/main.jsx')}, outdir: dist, bundle: true, format: 'esm', splitting: true, chunkNames: 'parts/[name]-[hash]',
    jsx: 'automatic', minify: true, tsconfig: path.join(hub, 'tsconfig.json'), logLevel: 'warning', plugins: [cut], metafile: true, write: false, absWorkingDir: hub,
  })
  // For every page the files it starts with, so the browser asks for all of them at once.
  const outputs = made.metafile.outputs, needs = (file, all = new Set()) => {
    for (const {path: next, kind} of outputs[file].imports) if (kind === 'import-statement' && !all.has(next)) needs(next, all.add(next))
    return all
  }
  const names = files => [...files].map(file => path.basename(file)).sort(), app = 'dist/app.js', first = needs(app), where = {}
  for (const [name, ids] of screens()) {
    const file = Object.keys(outputs).find(file => file !== app && outputs[file].entryPoint && outputs[file].exports.includes(name))
    if (file) for (const id of ids) where[id] = names([file, ...needs(file)].filter(f => !first.has(f)))
  }
  const parts = names(Object.keys(outputs).filter(file => file !== app)), sizes = {}
  // The parts come first: the code that names them must never be there before them.
  fs.mkdirSync(folder, {recursive: true})
  for (const file of made.outputFiles.sort((a, b) => a.path.endsWith('app.js') - b.path.endsWith('app.js'))) {
    put(file.path, file.contents)
    if (!file.path.endsWith('app.js')) sizes[path.basename(file.path)] = file.contents.length
  }
  const require = createRequire(import.meta.url)
  const manifest = require.resolve('@tailwindcss/cli/package.json')
  const cli = path.join(path.dirname(manifest), Object.values(require(manifest).bin)[0])
  const css = path.join(dist, 'app.css.made')
  execFileSync(process.execPath, [cli, '-i', path.join(hub, 'src/styles/theme.css'), '-o', css, '--minify'], {stdio: ['ignore', 'ignore', 'pipe'], cwd: hub})
  put(path.join(dist, 'app.css'), fs.readFileSync(css))
  fs.rmSync(css)
  // With their sizes, so the hub can tell a part that is still being written.
  put(list, JSON.stringify({first: names(first), pages: where, all: Object.fromEntries(parts.map(name => [name, sizes[name]]))}, null, 1) + '\n')
  for (const name of fs.readdirSync(folder)) if (!parts.includes(name)) fs.rmSync(path.join(folder, name))
  fs.writeFileSync(mark, from + '\n')
  console.log('Pages built in ' + ((Date.now() - began) / 1000).toFixed(1) + ' seconds.')
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await build()
