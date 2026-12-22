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
export const built = () => fs.existsSync(path.join(dist, 'app.js')) && fs.existsSync(path.join(dist, 'app.css'))
export const stale = () => !built() || !fs.existsSync(mark) || fs.readFileSync(mark, 'utf8').trim() !== source()
export async function build() {
  // Loaded here, so pages that are already built need no packages to run.
  const {default: esbuild} = await import('esbuild')
  const began = Date.now(), from = source()
  fs.mkdirSync(dist, {recursive: true})
  await esbuild.build({
    entryPoints: [path.join(hub, 'src/main.jsx')], outfile: path.join(dist, 'app.js'), bundle: true, format: 'esm',
    jsx: 'automatic', minify: true, tsconfig: path.join(hub, 'tsconfig.json'), logLevel: 'warning',
  })
  const require = createRequire(import.meta.url)
  const manifest = require.resolve('@tailwindcss/cli/package.json')
  const cli = path.join(path.dirname(manifest), Object.values(require(manifest).bin)[0])
  execFileSync(process.execPath, [cli, '-i', path.join(hub, 'src/styles/theme.css'), '-o', path.join(dist, 'app.css'), '--minify'], {stdio: ['ignore', 'ignore', 'pipe'], cwd: hub})
  fs.writeFileSync(mark, from + '\n')
  console.log('Pages built in ' + ((Date.now() - began) / 1000).toFixed(1) + ' seconds.')
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await build()
