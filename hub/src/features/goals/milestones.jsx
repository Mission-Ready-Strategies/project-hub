import {CircleDashed, CircleDot, ListPlus, Pencil, SquareArrowOutUpRight} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {SelectionCheckbox} from '@/components/controls'
import {Due} from '@/components/due'
import {Facts} from '@/components/facts'
import {Grip, MoveItems, useDrag} from '@/components/reorder'
import {RowAction, RowMenu} from '@/components/row-menu'
import {StatusMark, statusOf} from '@/components/status-mark'
import {NeedsYou, Waits} from '@/features/work/task-row'
import {needs, waitsFor} from '@/features/work/tasks'
import {cn} from '@/lib/utils'

// How far a milestone is, the same words on every page.
export const Left = ({milestone: m}) => m.status !== 'Done' && <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{m.left.length ? m.left.length + ' left' : m.work.length ? 'Nothing left' : 'Empty'}</span>
// What holds it up, if anything does. One blocked task does not block the others, so it says how many.
const blocked = value => [[value, ...statusOf('Blocked').slice(1)]]
const Blocked = ({count}) => <StatusMark value={count + ' blocked'} list={blocked(count + ' blocked')} className="text-foreground"/>
export const Held = ({milestone: m, reviewer}) => m.held.length > 0 && (needs(m.held[0], reviewer) ? <NeedsYou/> : waitsFor(m.held[0]) ? <Waits task={m.held[0]}/> : <Blocked count={m.held.filter(t => t.status === 'Blocked').length}/>)

export const Tick = ({milestone: m, page}) => !page.follows && <label className="flex size-8 shrink-0 cursor-pointer items-center justify-center max-sm:-ml-3.5 max-sm:size-11 sm:first:-ml-2">
  <SelectionCheckbox label={m.name + ', done'} checked={m.status === 'Done'} onCheckedChange={on => page.set(m, on ? 'Done' : 'In progress', (on ? 'Done' : 'Reopened') + ': ' + m.name)}/>
</label>

export function MilestoneMenu({milestone: m, page, children}) {
  const started = m.status === 'In progress'
  return <RowMenu id={m.id + '-menu'} name={m.name}>
    <RowAction icon={Pencil} onSelect={() => page.edit('items', page.record(m))}>Edit</RowAction>
    <RowAction icon={ListPlus} onSelect={() => page.edit('items', {kind: 'Task', status: 'Queued', parent: m.id})}>Add task</RowAction>
    <RowAction icon={SquareArrowOutUpRight} onSelect={() => location.assign('/tracker/' + m.id)}>Open in the tracker</RowAction>
    {!page.follows && m.status !== 'Done' && <RowAction icon={started ? CircleDashed : CircleDot} onSelect={() => page.set(m, started ? 'Queued' : 'In progress', (started ? 'Not started: ' : 'In progress: ') + m.name)}>{started ? 'Not started yet' : 'Start'}</RowAction>}
    {children}
  </RowMenu>
}

export const Close = ({item, words, page}) => <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-muted px-3 py-2 text-sm">
  <p className="mr-auto">{words}</p><Button size="sm" variant="outline" className="max-sm:h-11" onClick={() => page.set(item, 'Done', 'Done: ' + item.name)}>Mark done<span className="sr-only">: {item.name}</span></Button>
</div>

// The milestones of a goal in short. Each opens on the Milestones page. `listOf` finds this list again after one moved.
export function Milestones({label, list, listOf, page}) {
  const move = page.move(listOf), drag = useDrag(list, move)
  return <ol ref={drag.list} aria-label={label} className="divide-y">{list.map(m => <li key={m.id} id={m.id} className={cn('relative flex items-center gap-1', drag.held === m.id && 'bg-muted')}>
    {drag.line(m)}
    {list.length > 1 && <Grip {...drag.grip(m)}/>}
    <Tick milestone={m} page={page}/>
    <a href={'/milestones/' + m.id} className="hub-row flex min-h-11 min-w-0 flex-1 items-center gap-x-4 py-2.5">
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-0.5"><span className={cn('mr-auto min-w-0 text-base leading-snug wrap-anywhere', m.status === 'Done' ? 'text-muted-foreground' : 'font-medium')}>{m.name}</span>
        <Facts className="text-sm empty:hidden" items={[m.due && <Due date={m.due} late={m.late} before="Due"/>, m.held.length > 0 && <Held milestone={m} reviewer={page.reviewer}/>]}/></span>
      <Left milestone={m}/></a>
    <MilestoneMenu milestone={m} page={page}>{list.length > 1 && <MoveItems always items={list} item={m} move={move} from={m.id + '-menu'}/>}</MilestoneMenu>
  </li>)}</ol>
}
