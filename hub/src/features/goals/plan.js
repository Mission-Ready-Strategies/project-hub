import {isWork} from '@/features/work/progress'

const order = ['In progress', 'Queued', 'Blocked', 'Done'] // of the goals on the page
export const today = () => new Date().toLocaleDateString('sv-SE') // as year-month-day
const done = item => item.status === 'Done'

// The tracker's goals and milestones the way people read them: counts, what is next, what is late, what could be closed, and
// the planned builds each milestone goes out in. The order inside a group is the order in Planning/project.json.
export function goalsOf(items, builds = [], day = today()) {
  const late = item => !!item.due && item.due < day && !done(item)
  const milestonesIn = id => items.filter(i => i.kind === 'Milestone' && (id ? i.parent === id : !items.some(g => g.id === i.parent))).map(m => {
    const work = items.filter(i => i.parent === m.id && isWork(i))
    return {...m, name: m.title, late: late(m), work, closable: !done(m) && work.length > 0 && work.every(done),
      builds: builds.filter(b => b.items?.some(i => i.milestone?.id === m.id))}
  })
  const goals = items.filter(i => i.kind === 'Goal').map(goal => {
    const milestones = milestonesIn(goal.id), next = milestones.find(m => !done(m))
    return {...goal, name: goal.title, late: late(goal), milestones, next, done: milestones.filter(done).length, closable: !done(goal) && milestones.length > 0 && !next}
  })
  return {groups: order.map(status => [status, goals.filter(g => g.status === status)]).filter(([, list]) => list.length), loose: milestonesIn('')}
}
