import {sort} from '@/features/agents/agent-sort'

// What the agents do, sorted as the Agents page sorts them: how many work, and by name the ones that got stuck.
export function workOf(agents, now, lead) {
  const {working, late, stuck} = sort(agents, now, lead)
  return {working: working.length + late.length, late: late.length, stuck: stuck.map(({agent, state, time}) => ({id: agent.id, name: agent.name, state, time}))}
}

// The line the lead keeps about the project: "Hub: Second round: the last checks run. Search: being tested".
// Each sentence that starts with a name and a colon becomes a line of its own.
export function newsOf(text, project) {
  const words = (text || '').trim().replace(project + ': ', '')
  return words.split(/(?<=[.!?])\s+(?=[A-Z][^.:]{1,40}: )/).filter(Boolean).map(part => {
    const [, title, rest] = part.match(/^([^.:\n]{2,40}): ([\s\S]+)$/) || [, '', part]
    return {title, words: rest.charAt(0).toUpperCase() + rest.slice(1)}
  })
}
