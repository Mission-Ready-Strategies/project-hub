import fs from 'node:fs'
import path from 'node:path'

// Any change to the server's own code closes it, and hub/start.mjs opens it
// again. Files are polled by name, so an editor's save-by-rename still counts.
export function watchServer(server, folder) {
  const look = () => {
    const out = new Map()
    for (const name of ['server.mjs', ...fs.readdirSync(path.join(folder, 'server')).filter(n => n.endsWith('.mjs')).map(n => 'server/' + n)]) {
      const s = fs.statSync(path.join(folder, name), {throwIfNoEntry: false})
      if (s) out.set(name, s.size + '-' + s.mtimeMs)
    }
    return JSON.stringify([...out])
  }
  let last = look(), changed = 0
  const timer = setInterval(() => {
    const now = look()
    if (now !== last) { last = now; changed = Date.now() }
    if (!changed || Date.now() - changed < 1500) return
    clearInterval(timer)
    console.log('The hub server code changed. Restarting.')
    server.close()
    server.closeAllConnections()
    setTimeout(() => process.exit(0), 200)
  }, 500)
  timer.unref()
}
