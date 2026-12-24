import {duration, formatTime} from '@/lib/format'
import {once} from './agent-groups'
import {resultOf} from './agent-result'

// Who works, waits, is stuck or has ended. The Agents page and the Overview both count from here.
const QUIET = 15 * 60e3 // no step for this long is worth a word
const last = a => a.seen || a.updated || 0

// The agents sorted by what they mean to who looks: at work, open too long (agents.longest in hub.config.json), not started, stuck, ended.
export function sort(agents, now, lead) {
  const out = {working: [], late: [], waiting: [], stuck: [], ended: []}
  for (const a of once(agents)) {
    if (a.late && a.status === 'running') out.late.push({agent: a, state: 'Open too long', time: duration(now - a.late.open)})
    else if (a.status === 'running') {
      const quiet = last(a) && now - last(a) > QUIET
      out[quiet ? 'stuck' : 'working'].push({agent: a, state: quiet ? 'Gone quiet' : 'Working', time: quiet ? formatTime(last(a), now, 'since') : a.started ? duration(now - a.started) : null})
    } else if (a.status === 'review') {
      // It has ended and nobody ticked it off. A Claude agent counts as ended after half an hour without a step too: only
      // then nobody knows whether it was done.
      const silent = a.run && a.finished === false
      out[silent ? 'stuck' : 'ended'].push({agent: a, below: !silent, state: silent ? 'Gone quiet' : undefined, unseen: silent ? undefined : lead, time: a.ended && formatTime(a.ended, now, silent && 'since'), line: resultOf(a)})
    } else if (a.status === 'failed' && now - a.ended < 864e5) out.stuck.push({agent: a, state: 'Failed', time: formatTime(a.ended, now), line: resultOf(a)})
    else if (['queued', 'held', 'paused'].includes(a.status)) out.waiting.push({agent: a, state: {queued: 'Not started', held: 'Waiting for you', paused: 'Paused'}[a.status]})
    else out.ended.push({agent: a, state: {failed: 'Failed', stopped: 'Stopped'}[a.status], time: a.ended && formatTime(a.ended, now), line: resultOf(a), below: true})
  }
  out.working.sort((a, b) => (b.agent.started || 0) - (a.agent.started || 0))
  out.late.sort((a, b) => a.agent.late.open - b.agent.late.open)
  out.waiting.sort((a, b) => (b.agent.priority || 0) - (a.agent.priority || 0))
  out.stuck.sort((a, b) => (last(b.agent) || b.agent.ended || 0) - (last(a.agent) || a.agent.ended || 0))
  out.ended.sort((a, b) => (b.agent.ended || 0) - (a.agent.ended || 0))
  return out
}
