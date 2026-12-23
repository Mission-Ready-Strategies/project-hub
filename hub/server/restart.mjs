import fs from 'node:fs'
import path from 'node:path'

// Any change to the server's own code closes it, and whoever started it (hub/start.mjs)
// opens it again. Files are polled by name, so an editor's save-by-rename still counts.
export function watchServer(servers, folder) {
  const look = () => {
    const names = fs.readdirSync(path.join(folder, 'server'), {recursive: true}).filter(n => n.endsWith('.mjs')).map(n => 'server/' + n)
    return [...names, 'server.mjs', 'src/features/documents/pictures.js'].map(name => {
      const s = fs.statSync(path.join(folder, name), {throwIfNoEntry: false})
      return name + (s ? s.size + '-' + s.mtimeMs : '')
    }).join()
  }
  let last = look(), changed = 0
  const timer = setInterval(() => {
    const now = look()
    if (now !== last) { last = now; changed = Date.now() }
    // A merge or a run of saves counts once, when it has been quiet for two seconds.
    if (!changed || Date.now() - changed < 2000) return
    clearInterval(timer)
    console.log(new Date().toISOString() + ' The hub server code changed. Restarting.')
    // Answers under way, a save on either address among them, get time to finish.
    let open = servers.length
    for (const server of servers) server.close(() => { if (!--open) process.exit(0) })
    setTimeout(() => process.exit(0), 10000)
  }, 500)
  timer.unref()
}
