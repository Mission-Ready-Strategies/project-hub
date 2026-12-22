// Keeps the hub running: builds the pages when their source changed, starts
// the server, and starts it again after a server code change or a crash.
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {build, built, stale} from './scripts/build.mjs'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || major === 22 && minor < 15) {
  console.error('Project Hub needs Node 22.15 or newer. This is ' + process.version + '.')
  process.exit(1)
}
if (stale()) try { await build() } catch (e) {
  if (!built()) throw e
  console.error('The pages could not be built again, so the hub shows the ones from before. ' + e.message)
}
let child, stopping = false, quick = 0
function run() {
  const began = Date.now()
  child = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {stdio: 'inherit'})
  child.on('exit', code => {
    if (stopping) process.exit(0)
    if (code === 98) process.exit(1) // the port is taken; the server said so
    quick = Date.now() - began < 4000 && code ? quick + 1 : 0
    if (quick >= 5) {
      console.error('The hub stopped five times in a row. Fix the error above, then start it again.')
      process.exit(1)
    }
    setTimeout(run, 500)
  })
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopping = true; child?.kill() })
run()
