import {CircleDashed, CircleDot, ListPlus, Pencil, Plus} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {SelectionCheckbox} from '@/components/controls'
import {Due} from '@/components/due'
import {Facts} from '@/components/facts'
import {Nothing} from '@/components/page'
import {Grip, MoveButtons, MoveItems, useDrag} from '@/components/reorder'
import {RowAction, RowMenu} from '@/components/row-menu'
import {StatusMark} from '@/components/status-mark'
import {TextLink} from '@/components/text-link'
import {TrackerLines} from '@/features/work/tracker-lines'
import {cn} from '@/lib/utils'

function Milestone({milestone: m, list, page, drag, move}) {
  const menu = m.id + '-menu', finished = m.status === 'Done', started = m.status === 'In progress', {names} = page
  const set = (status, said) => page.set(m, status, said + ': ' + m.name)
  return <li id={m.id} className={cn('relative flex items-start gap-1 py-2', drag.held === m.id && 'bg-muted')}>
    {drag.line(m)}
    {list.length > 1 && <Grip {...drag.grip(m)}/>}
    <label className="flex size-8 shrink-0 cursor-pointer items-center justify-center max-sm:size-11">
      <SelectionCheckbox label={m.name + ', done'} checked={finished} onCheckedChange={on => set(on ? 'Done' : 'In progress', on ? 'Done' : 'Open again')}/>
    </label>
    <div className="min-w-0 flex-1 py-1 max-sm:py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className={cn('mr-auto min-w-0 text-base leading-snug wrap-anywhere', finished ? 'text-muted-foreground' : 'font-medium')}>{m.name}</h3>
        <Facts className="text-sm text-muted-foreground" items={[m.owner, m.due && <Due date={m.due} late={m.late} before="Target"/>, <StatusMark value={m.status}/>]}/>
      </div>
      {m.builds.length > 0 && <p className="mt-1 text-sm text-muted-foreground"><Facts items={m.builds.map(b => <span>{names[b.step] ? `On ${names[b.step]} in ` : 'Goes out with '}<TextLink href={'/planned-builds/' + b.id}>{b.name}</TextLink></span>)}/></p>}
      <TrackerLines items={m.work} of={m.name}/>
      {m.closable && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-muted px-3 py-2 text-sm">
        <p className="mr-auto">Everything in it is done. Is this milestone done?</p>
        <Button size="sm" variant="outline" className="max-sm:h-11" onClick={() => set('Done', 'Done')}>Mark done<span className="sr-only">: {m.name}</span></Button>
      </div>}
    </div>
    {list.length > 1 && <MoveButtons items={list} item={m} move={move} scope={m.id}/>}
    <RowMenu id={menu} name={m.name}>
      <RowAction icon={Pencil} onSelect={() => page.edit('items', page.record(m))}>Edit</RowAction>
      <RowAction icon={ListPlus} onSelect={() => page.edit('items', {kind: 'Task', status: 'Queued', parent: m.id})}>Add a task</RowAction>
      {!finished && <RowAction icon={started ? CircleDashed : CircleDot} onSelect={() => set(started ? 'Queued' : 'In progress', started ? 'Queued' : 'In progress')}>{started ? 'Back to Queued' : 'Start it'}</RowAction>}
      <MoveItems items={list} item={m} move={move} from={menu}/>
    </RowMenu>
  </li>
}

// `goal` is what they lead to. Without one these are the milestones that have no goal.
export function Milestones({goal, list, page}) {
  const move = page.move(({groups, loose}) => goal ? groups.flatMap(([, goals]) => goals).find(g => g.id === goal.id).milestones : loose), drag = useDrag(list, move)
  return <>
    {list.length ? <ol ref={drag.list} aria-label={goal ? 'Milestones of ' + goal.name : 'Milestones without a goal'} className="divide-y">{list.map(m =>
      <Milestone key={m.id} milestone={m} {...{list, page, drag, move}}/>)}</ol> : <Nothing>No milestones yet. Add the first step.</Nothing>}
    {goal && <Button id={goal.id + '-add'} size="sm" variant="outline" className="mt-3 max-sm:h-11" onClick={() => page.edit('items', {kind: 'Milestone', status: 'Queued', parent: goal.id})}><Plus/>Add milestone<span className="sr-only"> to {goal.name}</span></Button>}
  </>
}
