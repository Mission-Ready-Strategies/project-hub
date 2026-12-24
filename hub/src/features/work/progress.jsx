import {Progress as Bar} from '@/components/ui/progress'
import {StatusMark} from '@/components/status-mark'

export const isWork = item => !['Goal', 'Milestone'].includes(item.kind)

// How much of the work inside is done. A goal counts the tasks in its milestones.
export function Progress({item, items}) {
  const inside = items.filter(x => x.parent === item.id)
  const children = item.kind === 'Goal' ? inside.flatMap(m => items.filter(x => x.parent === m.id)) : inside
  const done = children.filter(x => x.status === 'Done').length
  if (!children.length) return <StatusMark value={item.status} className="text-xs"/>
  return <span className="inline-flex items-center gap-2 align-middle text-xs whitespace-nowrap text-muted-foreground">
    <Bar value={done / children.length * 100} aria-label={done + ' of ' + children.length + ' done'} className="h-1.5 w-16 bg-border [&>[data-slot=progress-indicator]]:bg-positive"/>
    <span className="tabular-nums">{done} of {children.length}</span>
  </span>
}
