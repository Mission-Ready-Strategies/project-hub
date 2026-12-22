// Says what this computer has and what is missing. Changes nothing.
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {config, npm, root} from '../hub/server/config.mjs'
import {freeMemory} from '../hub/server/line.mjs'
import {findBlender} from './blender.mjs'

let wrong = 0
const say = (state, what, detail) => { if (state === 'Missing') wrong++; console.log(state.padEnd(9) + what + (detail ? ': ' + detail : '')) }
const windows = process.platform === 'win32'
const run = (command, args) => spawnSync(windows && /\s/.test(command) ? `"${command}"` : command, args, {encoding: 'utf8', shell: windows, timeout: 20000, windowsHide: true})

const [major, minor] = process.versions.node.split('.').map(Number)
say(major > 22 || major === 22 && minor >= 15 ? 'Ready' : 'Missing', 'Node 22.15 or newer', process.version)

const packages = [path.join(root, 'node_modules/esbuild'), path.join(root, 'hub/node_modules/esbuild')].some(p => fs.existsSync(p))
say(packages ? 'Ready' : 'Missing', 'Packages', packages ? 'installed' : 'run ' + npm + ' install')

try { JSON.parse(fs.readFileSync(path.join(root, 'hub.config.json'), 'utf8')); say('Ready', 'hub.config.json') } catch (e) { say('Missing', 'hub.config.json', e.message) }

const {port, agents, name: ours} = config()
const open = await new Promise(done => {
  const socket = net.connect(port, '127.0.0.1').on('connect', () => { socket.destroy(); done(true) }).on('error', () => done(false))
})
if (!open) say('Ready', 'Port ' + port, 'free')
else {
  const page = await fetch(`http://localhost:${port}/api/config`).then(r => r.ok ? r.json() : null).catch(() => null)
  // Another project's hub on the same port would keep this one from starting.
  const same = page?.name === ours
  say(same ? 'Ready' : 'Missing', 'Port ' + port, same ? ours + ' is running there' : (page?.name ? 'the hub of ' + page.name : 'another program') + ' uses it. Change port in hub.config.json')
}

// Neither agent is needed to look at work, so a missing one is not a fault.
for (const [who, name, ask, get] of [
  ['chatgpt', 'ChatGPT', ['login', 'status'], 'Install Codex from https://developers.openai.com/codex/cli, then run codex login'],
  ['claude', 'Claude', ['auth', 'status'], 'Install Claude Code from https://code.claude.com/docs, then run claude'],
]) {
  const {command} = agents[who], version = run(command, ['--version'])
  if (version.error || version.status) { say('Optional', name, get); continue }
  const signedIn = run(command, ask)
  say(signedIn.status ? 'Optional' : 'Ready', name, version.stdout.trim().split('\n')[0] + (signedIn.status ? ', not signed in. Run ' + command + (who === 'chatgpt' ? ' login' : ' auth login') : ', signed in'))
}

const blender = findBlender()
const version = blender && run(blender, ['--version'])
say(version && !version.status ? 'Ready' : 'Optional', 'Blender', version && !version.status ? version.stdout.trim().split('\n')[0].replace('Blender ', '') : 'install it from https://www.blender.org, or set blender.path in hub.config.json')
const free = freeMemory()
say('Ready', 'Memory', (free === null ? 'cannot be read here, so builds only wait for each other' : free + '% free right now'))

console.log(wrong ? '\nFix what is missing, then run this again.' : '\nEverything the hub needs is here. Start it with ' + npm + ' start.')
process.exit(wrong ? 1 : 0)
