// Claude Code runs this when a session in this folder starts or finishes a
// subagent (.claude/settings.json), so the Agents page shows them by itself.
// It must never get in Claude's way: any problem ends quietly.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const folder = path.join(fileURLToPath(new URL('../', import.meta.url)), '.hub/agents')
const safe = id => String(id || '').replace(/[^\w-]/g, '')
const file = id => path.join(folder, id + '.json')
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } }
function save(agent) {
  fs.mkdirSync(folder, {recursive: true})
  const temp = file(agent.id) + '.' + process.pid + '.new'
  fs.writeFileSync(temp, JSON.stringify(agent, null, 2))
  fs.renameSync(temp, file(agent.id))
}
const all = () => fs.existsSync(folder) ? fs.readdirSync(folder).filter(n => n.endsWith('.json')).map(n => read(path.join(folder, n))).filter(Boolean) : []
const words = value => typeof value === 'string' ? value : Array.isArray(value) ? value.filter(c => c?.type === 'text').map(c => c.text).join('\n') : ''

try {
  const event = JSON.parse(fs.readFileSync(0, 'utf8'))
  const input = event.tool_input || {}, call = safe(event.tool_use_id)
  if (event.hook_event_name === 'PreToolUse' && call) {
    save({id: call, source: 'session', agent: 'claude', name: String(input.description || input.subagent_type || 'Claude agent').slice(0, 120), model: input.model || '',
      kind: input.subagent_type || '', brief: String(input.prompt || '').slice(0, 20000), session: event.session_id, status: 'running', started: Date.now()})
  }
  if (event.hook_event_name === 'PostToolUse' && call) {
    const agent = read(file(call)), result = event.tool_response || {}
    if (agent) {
      Object.assign(agent, {worker: result.agentId || agent.worker, model: result.resolvedModel || agent.model})
      if (agent.worker && event.transcript_path) agent.transcript = path.join(event.transcript_path.replace(/\.jsonl$/, ''), 'subagents', 'agent-' + safe(agent.worker) + '.jsonl')
      if (result.totalTokens) agent.tokens = {total: result.totalTokens}
      // Agents in the background answer at once and finish later, in SubagentStop.
      if (result.status !== 'async_launched' && agent.status === 'running') Object.assign(agent, {status: 'done', ended: Date.now(), latest: words(result.content).slice(0, 4000) || agent.latest})
      save(agent)
    }
  }
  if (event.hook_event_name === 'SubagentStop') {
    const agent = all().find(a => a.worker === event.agent_id)
    if (agent) save({...agent, status: 'done', ended: Date.now(), latest: words(event.last_assistant_message).slice(0, 4000) || agent.latest, transcript: event.agent_transcript_path || agent.transcript})
  }
  if (event.hook_event_name === 'SessionEnd') for (const agent of all()) if (agent.session === event.session_id && agent.status === 'running') save({...agent, status: 'stopped', ended: Date.now()})
} catch {}
