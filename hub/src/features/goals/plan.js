import {isWork} from '@/features/work/progress'
import {holds, needs, newest} from '@/features/work/tasks'
import {today} from '@/lib/format'

const order = ['In progress', 'Queued', 'Blocked', 'Done'] // of the goals on the page
const urgent = ['Blocked', 'In progress', 'Queued']
const done = item => item.status === 'Done'

// The tracker's goals and milestones the way people read them: what is left, what holds it up, what is late, what could be
// closed, and the planned builds each milestone goes out in. The order inside a group is the order in Planning/project.json.
export function goalsOf(items, builds = [], reviewer = '', day = today()) {
  const late = item => !!item.due && item.due < day && !done(item)
  const milestonesIn = id => items.filter(i => i.kind === 'Milestone' && (id ? i.parent === id : !items.some(g => g.kind === 'Goal' && g.id === i.parent))).map(m => {
    const work = items.filter(i => i.parent === m.id && isWork(i))
    const left = work.filter(i => !done(i)).toSorted((a, b) => needs(b, reviewer) - needs(a, reviewer) || holds(b) - holds(a) || urgent.indexOf(a.status) - urgent.indexOf(b.status) || newest(a, b))
    return {...m, name: m.title, late: late(m), work, left, held: left.filter(holds), closable: !done(m) && work.length > 0 && !left.length,
      builds: builds.filter(b => !['live', 'merged'].includes(b.step) && b.items?.some(i => i.milestone?.id === m.id))}
  })
  const goals = items.filter(i => i.kind === 'Goal').map(goal => {
    const milestones = milestonesIn(goal.id), work = milestones.flatMap(m => m.work), open = milestones.filter(m => !done(m))
    return {...goal, name: goal.title, late: late(goal), milestones, open, finished: milestones.filter(done), total: work.length, done: work.filter(done).length, closable: !done(goal) && milestones.length > 0 && !open.length}
  })
  return {groups: order.map(status => [status, goals.filter(g => g.status === status)]).filter(([, list]) => list.length), goals, loose: milestonesIn('')}
}

// What comes next: a date first, then whatever needs the least work.
export const nextFirst = (a, b) => (a.due || '9').localeCompare(b.due || '9') || (a.left.length || 1e6) - (b.left.length || 1e6)
