import {useEffect} from 'react'
import {CircleCheck, CircleDot, Milestone, Pencil, Plus} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Progress} from '@/components/ui/progress'
import {useReview} from '@/app/review'
import {TopBar} from '@/app/top-bar'
import {Due} from '@/components/due'
import {Facts} from '@/components/facts'
import {Fold} from '@/components/fold'
import {Nothing, PageBody, PageHeader} from '@/components/page'
import {PageState} from '@/components/page-state'
import {Grip, MoveItems, useDrag} from '@/components/reorder'
import {RowAction, RowMenu} from '@/components/row-menu'
import {Stands} from '@/features/work/task-row'
import {plural} from '@/lib/format'
import {cn} from '@/lib/utils'
import {Close, Milestones} from './milestones'
import {useGoals} from './use-goals'
import * as mine from '@/own'

// Under a goal a project may show its own proof that it is near: a number, a chart, a sentence.
const {GoalProof = () => null} = mine
const isDone = m => m.status === 'Done'

function Goal({goal, group, page, drag, move}) {
  const menu = goal.id + '-menu', set = status => page.set(goal, status, status + ': ' + goal.name), {open, finished} = goal
  const inGoal = pick => ({goals}) => goals.find(g => g.id === goal.id).milestones.filter(pick)
  return <li id={goal.id} className={cn('relative scroll-mt-4 rounded-md border p-4 sm:p-5', drag.held === goal.id && 'bg-muted')}>
    {drag.line(goal)}
    <div className="grid gap-x-10 gap-y-3 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="min-w-0">
        <div className="flex items-start gap-1">
          {group.length > 1 && <Grip {...drag.grip(goal)}/>}
          <h2 className="mr-auto min-w-0 py-1 text-lg leading-snug font-semibold wrap-anywhere">{goal.name}</h2>
          <RowMenu id={menu} name={goal.name}>
            <RowAction icon={Pencil} onSelect={() => page.edit('items', page.record(goal))}>Edit</RowAction>
            <RowAction icon={Milestone} onSelect={() => page.edit('items', {kind: 'Milestone', status: 'Queued', parent: goal.id})}>Add milestone</RowAction>
            {!page.follows && goal.status !== 'In progress' && <RowAction icon={CircleDot} onSelect={() => set('In progress')}>Start</RowAction>}
            {!page.follows && !isDone(goal) && <RowAction icon={CircleCheck} onSelect={() => set('Done')}>Mark done</RowAction>}
            {group.length > 1 && <MoveItems always items={group} item={goal} move={move} from={menu}/>}
          </RowMenu>
        </div>
        <div className={cn('space-y-3', group.length > 1 && 'sm:pl-6')}>
          <Facts className="text-sm empty:hidden" items={[goal.status !== 'In progress' && <Stands task={{status: goal.status}}/>, goal.owner && <span className="text-muted-foreground">{goal.owner}</span>, goal.due && <Due date={goal.due} late={goal.late} before="Due"/>]}/>
          <GoalProof goal={goal}/>
          {goal.total > 0 && <div className="space-y-1.5 text-sm"><Progress aria-hidden value={goal.done / goal.total * 100} className="bg-border [&>[data-slot=progress-indicator]]:bg-positive"/><p className="text-muted-foreground tabular-nums">{goal.done} of {goal.total} tasks done</p></div>}
        </div>
      </div>
      <div className="min-w-0">
        {!goal.milestones.length && <Nothing>No milestones yet.</Nothing>}
        {goal.closable && !page.follows && <Close item={goal} page={page} words="Every milestone is done. Is the goal done?"/>}
        {open.length > 0 && <div className="@max-3xl:border-t"><Milestones label={'What is left for ' + goal.name} list={open} listOf={inGoal(m => !isDone(m))} page={page}/></div>}
        {finished.length > 0 && <Fold as="h3" folds={page.folds} id={goal.id + '-done'} title={<span className="text-sm font-normal text-muted-foreground">{plural(finished.length, 'milestone')} done</span>} className={open.length ? 'border-t pt-1' : undefined}><Milestones label={'Done for ' + goal.name} list={finished} listOf={inGoal(isDone)} page={page}/></Fold>}
      </div>
    </div>
  </li>
}

function Group({status, list, page}) {
  const move = page.move(({groups}) => groups.find(([name]) => name === status)[1]), drag = useDrag(list, move)
  return <ul ref={drag.list} aria-label={'Goals: ' + status} className="space-y-4">{list.map(goal => <Goal key={goal.id} goal={goal} group={list} {...{page, drag, move}}/>)}</ul>
}

export function Goals({route}) {
  const page = useGoals('hub.goals.folds'), {data, error, plan, folds, said} = page, {name} = useReview(), ready = !!data
  const linked = plan?.goals.find(g => g.id === route.slug), active = plan?.groups.filter(([status]) => status !== 'Done'), done = plan?.groups.find(([status]) => status === 'Done')?.[1]
  useEffect(() => { if (route.slug) document.title = (linked?.name || route.title) + ' | ' + name }, [linked?.name, name])
  useEffect(() => {
    if (!linked) return
    if (isDone(linked)) folds.show('done-goals')
    // By then what was folded is open and has its height.
    setTimeout(() => document.getElementById(linked.id)?.scrollIntoView({block: 'start'}), 50)
  }, [ready])
  return <>
    <TopBar crumbs={[[route.section], [route.title]]}/>
    <PageState data={data} error={error} label="the goals">{data && <PageBody>
      <PageHeader title={route.title}><Button id="add-goal" variant="outline" className="max-sm:h-11" onClick={() => page.edit('items', {kind: 'Goal', status: 'Queued'})}><Plus/>Add goal</Button></PageHeader>
      <p role="status" className="sr-only">{said}</p>
      {!plan.goals.length && <Nothing>No goals yet. A goal is a big thing you want, with the milestones that get you there.</Nothing>}
      <div className="space-y-4">{active.map(([status, list]) => <Group key={status} {...{status, list, page}}/>)}</div>
      {plan.loose.length > 0 && <Fold as="h2" folds={folds} id="loose-milestones" start title="Other milestones" facts={[plan.loose.length]} className="mt-8"><Milestones label="Other milestones" list={plan.loose} listOf={({loose}) => loose} page={page}/></Fold>}
      {done && <Fold as="h2" folds={folds} id="done-goals" title="Done" facts={[done.length]} className="mt-8"><div className="mt-3"><Group status="Done" list={done} page={page}/></div></Fold>}
    </PageBody>}</PageState>
  </>
}
