// Runs one brief with ChatGPT (Codex) or Claude and records what happens. The hub
// starts this; it lives on its own, so the hub can restart without stopping a run.
import fs from 'node:fs'
import path from 'node:path'
import {spawn, spawnSync} from 'node:child_process'
import {config, local, root} from '../hub/server/config.mjs'
import {writeJson} from '../hub/server/files.mjs'
import {readBrief, setBrief} from '../hub/server/briefs.mjs'

const id = process.argv[2], brief = readBrief(id || '')
if (!brief) { console.error('Usage: node tools/run-agent.mjs <brief id>'); process.exit(2) }
const runs = path.join(local, 'runs'), file = path.join(runs, id + '.json'), stopFile = path.join(runs, id + '.stop')
const report = path.join(root, 'Planning/reports', id + '.md')
fs.mkdirSync(runs, {recursive: true})
fs.mkdirSync(path.dirname(report), {recursive: true})
fs.rmSync(stopFile, {force: true})
const log = fs.createWriteStream(path.join(runs, id + '.log'))
const say = line => log.write(line.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '') + '\n')

const settings = config().agents[brief.agent]
const model = brief.model || settings.model, effort = brief.effort || settings.effort
const run = {id, agent: brief.agent, lane: brief.lane, model, effort, status: 'running', pid: process.pid, started: Date.now(), latest: null, tokens: null, thread: null}
let saved = 0, last = '', stopped = false, failure = ''
function save(now) {
  if (!now && Date.now() - saved < 1000) return
  saved = Date.now()
  writeJson(file, run)
}

const prompt = [
  'You are working in this project folder on one brief. Other agents may be working here at the same time.',
  '',
  'Before you start, read AGENTS.md, ' + config().rules + ' and the open notes in ' + config().feedback + '/notes.md. Follow every rule that applies.',
  'Touch only the files this brief needs. Leave hub/ and tools/ alone unless the brief is about them.',
  'Look at your own result before you report. End with a short, plain report: what you built or changed, the rules that applied (R1, R2 and so on) and how you met them, and anything that is not right yet.',
  '', `Brief ${id}: ${brief.title}`, '', brief.body,
].join('\n')

const args = brief.agent === 'chatgpt'
  ? ['exec', '--json', '--skip-git-repo-check', '-C', root, '-s', settings.access, ...(model ? ['-m', model] : []), ...(effort ? ['-c', `model_reasoning_effort="${effort}"`] : []), '-']
  : ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', settings.access, ...(model ? ['--model', model] : []), ...(effort ? ['--effort', effort] : []),
    ...(settings.allow?.length ? ['--allowedTools', ...settings.allow] : [])]

const short = (value, n = 300) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const spoke = words => { if (words?.trim()) { last = words.trim(); run.latest = last.slice(0, 1200); say('\n' + last + '\n') } }
const count = (input, output, cached) => { const t = run.tokens || {input: 0, output: 0, cached: 0}; run.tokens = {input: t.input + (input || 0), output: t.output + (output || 0), cached: t.cached + (cached || 0)}; run.tokens.total = run.tokens.input + run.tokens.output }

const readers = {
  chatgpt(e) {
    if (e.type === 'thread.started') run.thread = e.thread_id
    const item = e.item
    if (e.type === 'item.completed' && item?.type === 'agent_message') spoke(item.text)
    if (e.type === 'item.started' && item?.type === 'command_execution') say('Runs: ' + short(item.command))
    if (e.type === 'item.completed' && item?.type === 'command_execution' && item.exit_code) say('  ended with code ' + item.exit_code + ': ' + short(item.aggregated_output?.slice(-300)))
    if (e.type === 'item.completed' && item?.type === 'file_change') for (const c of item.changes || []) say('Writes: ' + path.relative(root, c.path))
    if (e.type === 'turn.completed') count(e.usage?.input_tokens, e.usage?.output_tokens, e.usage?.cached_input_tokens)
    if (e.type === 'turn.failed' || e.type === 'error') { failure = short(e.error?.message || e.message, 600); say('Error: ' + failure) }
  },
  claude(e) {
    if (e.type === 'system' && e.subtype === 'init') { run.thread = e.session_id; run.model = e.model || run.model }
    if (e.type === 'assistant' && !e.parent_tool_use_id) for (const c of e.message?.content || []) {
      if (c.type === 'text') spoke(c.text)
      if (c.type === 'tool_use') say(c.name + ': ' + short(c.input?.command || c.input?.file_path || c.input?.description || c.input?.pattern || JSON.stringify(c.input)))
    }
    if (e.type === 'rate_limit_event') {
      const w = e.rate_limit_info?.unifiedWindows, label = {five_hour: '5-hour', seven_day: 'Weekly'}
      if (w) writeJson(path.join(local, 'claude-limits.json'), {at: Date.now(), windows: Object.entries(w).filter(([k, v]) => label[k] && Number.isFinite(v.utilization))
        .map(([k, v]) => ({label: label[k], used: Math.round(v.utilization <= 1 ? v.utilization * 100 : v.utilization), resets: v.resetsAt ? v.resetsAt * 1000 : null}))})
    }
    if (e.type === 'result') {
      const u = e.usage || {}
      count((u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), u.output_tokens, u.cache_read_input_tokens)
      if (e.is_error) failure = short(e.result || e.subtype, 600)
      for (const d of e.permission_denials || []) {
        const what = short(d.tool_input?.command || d.tool_input?.file_path || d.tool_name, 160)
        say('Not allowed: ' + what)
        run.refused = [...new Set([...run.refused || [], what])].slice(0, 5)
      }
    }
  },
}

function finish(code) {
  clearInterval(watch)
  Object.assign(run, {status: stopped ? 'stopped' : code === 0 && !failure ? 'done' : 'failed', ended: Date.now(), exit: code})
  if (run.status === 'failed') run.why = failure || (code === null ? 'It could not start.' : 'It ended with code ' + code + '.')
  if (last) fs.writeFileSync(report, last + '\n')
  save(true)
  fs.appendFileSync(path.join(runs, 'history.jsonl'), JSON.stringify({id, agent: run.agent, lane: run.lane, model: run.model, effort, status: run.status, ended: run.ended, seconds: Math.round((run.ended - run.started) / 1000), tokens: run.tokens, thread: run.thread}) + '\n')
  if (readBrief(id)) setBrief(id, {status: run.status})
  fs.rmSync(stopFile, {force: true})
  log.end(() => process.exit(0))
}

save(true)
say(`${brief.title}\n${settings.command} ${model || 'default model'}, ${effort || 'default'} effort, ${settings.access}\n`)
const windows = process.platform === 'win32'
// Windows starts the command through a shell, so anything with a space or a sign in it is quoted.
const quoted = arg => /[^\w./:=\\-]/.test(arg) ? '"' + arg.replace(/"/g, '\\"') + '"' : arg
// The prompt goes in on stdin, so its text is never part of a command line.
const child = spawn(windows ? quoted(settings.command) : settings.command, windows ? args.map(quoted) : args, {cwd: root, stdio: ['pipe', 'pipe', 'pipe'], detached: !windows, shell: windows, windowsHide: true, env: {...process.env, HUB_BRIEF: id}})
child.on('error', e => { failure = e.code === 'ENOENT' ? `The command "${settings.command}" was not found. Install it, or set its full path in hub.config.json.` : e.message; say(failure); finish(null) })
child.stdin.on('error', () => {})
child.stdin.end(prompt)
let rest = ''
child.stdout.setEncoding('utf8').on('data', chunk => {
  const lines = (rest + chunk).split('\n')
  rest = lines.pop()
  for (const line of lines) {
    if (!line.trim()) continue
    let event
    try { event = JSON.parse(line) } catch { say(line); continue }
    try { readers[brief.agent](event) } catch (e) { say('Unread event: ' + e.message) }
    save()
  }
})
child.stderr.setEncoding('utf8').on('data', chunk => say(chunk.trimEnd()))
child.on('close', code => { if (!run.ended) finish(code) })

// End the agent and everything it started.
function end(signal) {
  if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'])
  else try { process.kill(-child.pid, signal) } catch {}
}
const watch = setInterval(() => {
  if (stopped || !fs.existsSync(stopFile)) return
  stopped = true
  say('Stopped from the hub.')
  end('SIGTERM')
  setTimeout(() => end('SIGKILL'), 8000).unref()
}, 500)
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { stopped = true; end('SIGTERM') })
