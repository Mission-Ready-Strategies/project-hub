// What only a task has: who it waits for, the step to do there and where, and when it was done.
import {config} from './config.mjs'
import {need} from './files.mjs'
import {longest} from '../src/features/work/waits.js'

// Whom a task can wait for. Everybody else is added in hub.config.json.
export const waiters = () => { const {reviewer, lead, waitsFor} = config(); return [...new Set([reviewer, lead, ...waitsFor])] }

const waiting = ['waitsFor', 'step', 'link'], has = (item, key) => Object.hasOwn(item, key)
const line = value => value.replace(/\s+/g, ' ').trim()
const leadsSomewhere = link => !/[\s\\]/.test(link) && (/^\/(?!\/)/.test(link) || /^https?:\/\/[^/?#]/i.test(link) && URL.canParse(link))

// Somebody who left the settings may stay in a task that already waits for them.
function check(item, old) {
  if (['Goal', 'Milestone'].includes(item.kind)) return need(!waiting.some(key => has(item, key)), 'Only a task can wait for somebody')
  if (!has(item, 'waitsFor')) return need(!has(item, 'step') && !has(item, 'link'), 'It has a step or a link, so say who it waits for')
  const {reviewer} = config(), known = waiters()
  need(known.includes(item.waitsFor) || item.waitsFor === old?.waitsFor, 'A task waits for ' + known.slice(0, -1).join(', ') + ' or ' + known.at(-1))
  need(item.status !== 'Done', `It is done, so it does not wait for ${item.waitsFor} any more`)
  need(item.waitsFor !== reviewer || has(item, 'step'), `Say what exactly ${reviewer} has to do`)
  if (has(item, 'step')) need([...item.step].length <= longest, `The step is too long: ${[...item.step].length} characters, and ${longest} fit`)
  need(!has(item, 'link') || leadsSomewhere(item.link), 'A link is a page of the Hub, such as /assets, or a web address')
}

// A page sends the whole item back. What is the same as before was not given: it merely stood there, and goes when the task
// moves on. Who it waits for, the step and the link are one answer, so when one of them is new all three were given.
// An empty text takes a field off.
export function fillTask(item, record, old) {
  if (!['Goal', 'Milestone'].includes(item.kind)) {
    if (item.status !== 'Done') delete item.doneAt
    // One that was done before the Hub kept this keeps the time it showed until now.
    else item.doneAt ??= old?.status === 'Done' && old.updatedAt || item.updatedAt
  }
  const same = key => (record[key] ?? '') === (old?.[key] ?? ''), given = {}
  if (!waiting.every(same)) for (const key of waiting) if (has(record, key) && record[key] != null) {
    need(typeof record[key] === 'string', 'What was sent for ' + key + ' is not words')
    given[key] = line(record[key])
  }
  const moved = item.status === 'Done' || item.status === 'In progress' && old?.status !== 'In progress'
  // Over, or somebody else's turn: the step was the last one's.
  if (moved || has(given, 'waitsFor') && given.waitsFor !== (item.waitsFor ?? '')) for (const key of waiting) delete item[key]
  for (const [key, value] of Object.entries(given)) if (value) item[key] = value; else delete item[key]
  check(item, old)
}
