// Bundles the pages into hub/dist. Run by `npm start` when the source is newer.
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import esbuild from 'esbuild'

const hub = fileURLToPath(new URL('../', import.meta.url))
const dist = path.join(hub, 'dist')

function newest(folder) {
  let latest = 0
  for (const entry of fs.readdirSync(folder, {withFileTypes: true, recursive: true}))
    if (entry.isFile()) latest = Math.max(latest, fs.statSync(path.join(entry.parentPath, entry.name)).mtimeMs)
  return latest
}
export function stale() {
  const built = fs.statSync(path.join(dist, 'app.css'), {throwIfNoEntry: false})
  return !built || built.mtimeMs < newest(path.join(hub, 'src'))
}
export async function build() {
  const began = Date.now()
  fs.mkdirSync(dist, {recursive: true})
  await esbuild.build({
    entryPoints: [path.join(hub, 'src/main.jsx')], outfile: path.join(dist, 'app.js'), bundle: true, format: 'esm',
    jsx: 'automatic', minify: true, tsconfig: path.join(hub, 'tsconfig.json'), logLevel: 'warning',
  })
  const require = createRequire(import.meta.url)
  const manifest = require.resolve('@tailwindcss/cli/package.json')
  const cli = path.join(path.dirname(manifest), Object.values(require(manifest).bin)[0])
  execFileSync(process.execPath, [cli, '-i', path.join(hub, 'src/styles/theme.css'), '-o', path.join(dist, 'app.css'), '--minify'], {stdio: ['ignore', 'ignore', 'pipe'], cwd: hub})
  console.log('Pages built in ' + ((Date.now() - began) / 1000).toFixed(1) + ' seconds.')
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await build()
