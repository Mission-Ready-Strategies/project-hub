import {age, ago} from '@/lib/format'

// What the Goals, Milestones and Tracker pages say about a task, in one place, so they never disagree.
const day = 864e5
// Work that is done stands where it was finished: a note written later does not move it.
const at = task => task.status === 'Done' && task.doneAt || task.updatedAt
export const newest = (a, b) => at(b).localeCompare(at(a))
// Who a task waits for. Nothing means that nobody wrote it down.
export const waitsFor = task => task.status !== 'Done' && task.waitsFor || ''
export const holds = task => task.status === 'Blocked' || !!waitsFor(task)
// Without a word on who it waits for, blocked work of the owner is theirs.
export const needs = (task, reviewer) => waitsFor(task) ? waitsFor(task) === reviewer : task.status === 'Blocked' && !!reviewer && task.owner === reviewer

// The note is where the work stands. A file name in brackets is for the agents.
export const noteOf = task => (task.notes || '').replace(/\s*\([^()]*\/[^()]*\.\w+\)/g, '').replace(/\s+/g, ' ').trim()

// The word people read for a status.
export const stands = task => task.status === 'Queued' ? 'Not started' : task.status

export function changed(task, now = Date.now()) {
  const then = Date.parse(at(task))
  if (!then) return ''
  return task.status === 'In progress' && now - then > day ? 'No change for ' + age(now - then) : ago(then, now)
}

// Every word has to be somewhere in the task, in any order. Words in the title count most, then what is still open.
export function find(tasks, query, wordsOf) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean), titled = t => words.every(w => t.title.toLowerCase().includes(w))
  return tasks.filter(t => { const text = wordsOf(t).join(' ').toLowerCase(); return words.every(w => text.includes(w)) })
    .toSorted((a, b) => titled(b) - titled(a) || (a.status === 'Done') - (b.status === 'Done') || newest(a, b))
}
