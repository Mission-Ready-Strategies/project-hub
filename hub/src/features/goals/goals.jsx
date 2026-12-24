import {useEffect} from 'react'
import {CircleCheck, CircleDot, Pencil, Plus} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Collapsible} from '@/components/ui/collapsible'
import {Progress} from '@/components/ui/progress'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {TopBar} from '@/app/top-bar'
import {Due} from '@/components/due'
import {Facts} from '@/components/facts'
import {Fold, FoldBody, FoldTitle, useFold} from '@/components/fold'
import {Nothing, PageBody, PageHeader} from '@/components/page'
import {PageState} from '@/components/page-state'
import {Grip, MoveButtons, MoveItems, useDrag} from '@/components/reorder'
import {RowAction, RowMenu} from '@/components/row-menu'
import {StatusMark} from '@/components/status-mark'
import {useChanges} from '@/hooks/use-changes'
import {useFolds} from '@/hooks/use-folds'
import {useLive} from '@/hooks/use-live'
import {cn} from '@/lib/utils'
import {Milestones} from './milestones'
import {goalsOf} from './plan'

// The page is a view of the tracker: it saves there, and what it opens is the tracker's own editor.
function useGoals() {
  const project = useProject(), {data: builds} = useLive('/api/planned-builds', 10000), folds = useFolds('hub.goals.folds')
  const {change, move, said} = useChanges(project, ['done-goals', 'add-goal'], data => data.revisions.items), target = item => ({collection: 'items', record: {id: item.id}})
  return {folds, said, data: project.data, error: project.error, edit: project.edit, names: builds?.names || {},
    plan: project.data && goalsOf(project.data.items, builds?.list),
    record: item => project.data.items.find(i => i.id === item.id),
    set: (item, status, done) => change({collection: 'items', record: {id: item.id, status}}, done, item.id + '-menu'),
    // `listOf` finds the rows that stand together with the one that moved.
    move: listOf => move(target, next => listOf(goalsOf(next.items)))}
}

const progress = goal => goal.milestones.length ? `${goal.done} of ${goal.milestones.length} ${goal.milestones.length === 1 ? 'milestone' : 'milestones'}` : 'No milestones yet'

function Goal({goal, group, first, page, drag, move}) {
  const menu = goal.id + '-menu', fold = useFold(page.folds, goal.id, first), finished = goal.status === 'Done', set = status => page.set(goal, status, status + ': ' + goal.name)
  return <Collapsible asChild {...fold}><li id={goal.id} className={cn('relative rounded-md border p-4 max-sm:px-3', drag.held === goal.id && 'bg-muted')}>
    {drag.line(goal)}
    <div className="flex items-start gap-1">
      {group.length > 1 && <Grip {...drag.grip(goal)}/>}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
        <FoldTitle as="h2" look="card" id={goal.id + '-fold'} title={goal.name} className="mr-auto"/>
        <Facts className="min-h-8 items-center px-1.5 text-sm" items={[goal.owner && <span className="text-muted-foreground">{goal.owner}</span>, goal.due && <Due date={goal.due} late={goal.late} before="Target"/>, <StatusMark value={goal.status}/>]}/>
      </div>
      {group.length > 1 && <MoveButtons items={group} item={goal} move={move} scope={goal.id}/>}
      <RowMenu id={menu} name={goal.name}>
        <RowAction icon={Pencil} onSelect={() => page.edit('items', page.record(goal))}>Edit</RowAction>
        {goal.status !== 'In progress' && <RowAction icon={CircleDot} onSelect={() => set('In progress')}>{goal.status === 'Queued' ? 'Start it' : 'Carry on with it'}</RowAction>}
        {!finished && <RowAction icon={CircleCheck} onSelect={() => set('Done')}>Mark done</RowAction>}
        <MoveItems items={group} item={goal} move={move} from={menu}/>
      </RowMenu>
    </div>
    <div className={cn('px-1.5', group.length > 1 && 'sm:pl-7')}>
      {goal.notes && <p className="mt-1 line-clamp-3 whitespace-pre-line text-muted-foreground">{goal.notes}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="tabular-nums">{progress(goal)}</span>
        {goal.milestones.length > 0 && <Progress aria-hidden value={goal.done / goal.milestones.length * 100} className="w-40 max-sm:w-full"/>}
        {goal.next && !finished && <Facts className="min-w-0 text-muted-foreground" items={[<span>Next: <span className="text-foreground">{goal.next.name}</span></span>, goal.next.late && <Due date={goal.next.due} late/>]}/>}
      </div>
      {goal.closable && <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-muted px-3 py-2 text-sm"><p className="mr-auto">Every milestone is done. Is the goal done?</p>
        <Button size="sm" variant="outline" className="max-sm:h-11" onClick={() => set('Done')}>Mark done<span className="sr-only">: {goal.name}</span></Button></div>}
      <FoldBody open={fold.open} className="mt-4 border-t pt-2"><Milestones goal={goal} list={goal.milestones} page={page}/></FoldBody>
    </div>
  </li></Collapsible>
}

function Group({status, list, page, open}) {
  const move = page.move(({groups}) => groups.find(([name]) => name === status)[1]), drag = useDrag(list, move)
  return <ul ref={drag.list} aria-label={'Goals: ' + status} className="space-y-3">{list.map((goal, n) => <Goal key={goal.id} goal={goal} group={list} first={open && !n} {...{page, drag, move}}/>)}</ul>
}

export function Goals({route}) {
  const page = useGoals(), {data, error, plan, folds, said} = page, {name} = useReview(), ready = !!data
  const linked = data?.items.find(i => i.id === route.slug && i.kind === 'Goal'), active = plan?.groups.filter(([status]) => status !== 'Done'), done = plan?.groups.find(([status]) => status === 'Done')?.[1]
  useEffect(() => { if (route.slug) document.title = (linked?.title || route.title) + ' | ' + name }, [linked?.title, name])
  useEffect(() => {
    if (!linked) return
    folds.show(linked.id, ...linked.status === 'Done' ? ['done-goals'] : [])
    // By then what was folded is open and has its height.
    setTimeout(() => document.getElementById(linked.id)?.scrollIntoView({block: 'start'}), 50)
  }, [ready])
  return <>
    <TopBar crumbs={[[route.section], [route.title]]}/>
    <PageState data={data} error={error} label="the goals">{data && <PageBody>
      <PageHeader title={route.title} description="What has to be true for the project to have worked, and the steps to it. The Tracker has the single tasks."><Button id="add-goal" className="max-sm:h-11" onClick={() => page.edit('items', {kind: 'Goal', status: 'Queued'})}><Plus/>Add goal</Button></PageHeader>
      <p role="status" className="sr-only">{said}</p>
      {!active.length && !done && <Nothing>No goals yet. Add the first one.</Nothing>}
      <div className="space-y-3">{active.map(([status, list], n) => <Group key={status} status={status} list={list} page={page} open={!n}/>)}</div>
      {plan.loose.length > 0 && <Fold as="h2" folds={folds} id="loose-milestones" start title="Milestones without a goal" facts={[plan.loose.length]} className="mt-8"><Milestones list={plan.loose} page={page}/></Fold>}
      {done && <Fold as="h2" folds={folds} id="done-goals" title="Done" facts={[done.length]} className="mt-8"><div className="mt-3"><Group status="Done" list={done} page={page}/></div></Fold>}
    </PageBody>}</PageState>
  </>
}
