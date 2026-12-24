import {useEffect} from 'react'
import {Plus} from 'lucide-react'
import {useReview} from '@/app/review'
import {Button} from '@/components/ui/button'
import {Collapsible} from '@/components/ui/collapsible'
import {Due} from '@/components/due'
import {Facts} from '@/components/facts'
import {Fold, FoldBody, FoldTitle, useFold} from '@/components/fold'
import {Nothing, PageHeader} from '@/components/page'
import {StatusMark} from '@/components/status-mark'
import {TextLink} from '@/components/text-link'
import {TaskList, onLine} from '@/features/work/task-row'
import {needs} from '@/features/work/tasks'
import {Close, Held, Left, MilestoneMenu, Tick} from './milestones'
import {nextFirst} from './plan'
import {useGoals} from './use-goals'

// What still stands between here and done. The one that holds it up comes first in the list.
function Holding({milestone: m, reviewer}) {
  const [first] = m.left
  if (!first) return null
  return <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground"><Held milestone={m} reviewer={reviewer}/>
    <span className="min-w-0 wrap-anywhere">{first.title}</span></p>
}

function Milestone({milestone: m, goal, page}) {
  const fold = useFold(page.folds, m.id), finished = m.work.length - m.left.length
  return <Collapsible asChild {...fold}><li id={m.id} className="scroll-mt-4 py-3">
    <div className="flex items-start gap-1">
      <Tick milestone={m} page={page}/>
      <div className="flex min-h-8 min-w-0 flex-1 items-center gap-x-4 max-sm:min-h-12">
        <FoldTitle as={m.status === 'Done' ? 'h3' : 'h2'} look="card" title={<span className="block leading-snug">{m.name}</span>} className="mr-auto"/>
        <Left milestone={m}/>
      </div>
      <MilestoneMenu milestone={m} page={page}/>
    </div>
    <div className="pl-5.5">
      {m.due && <p className="text-sm text-muted-foreground"><Due date={m.due} late={m.late} before="Due"/></p>}
      {!fold.open && <Holding milestone={m} reviewer={page.reviewer}/>}
      {m.closable && !page.follows && <Close item={m} page={page} words="Everything in it is done. Is this milestone done?"/>}
      <FoldBody open={fold.open}>
        {m.left.length > 0 && <TaskList tasks={m.left} label={'Left in ' + m.name} mark/>}
        {!m.work.length && <Nothing>Nothing in it yet.</Nothing>}
        <Facts className="mt-2 text-sm text-muted-foreground" items={[
          finished > 0 && <TextLink href={'/tracker/' + m.id}>{finished === 1 ? 'See the done task' : `See the ${finished} done tasks`}</TextLink>,
          goal && <TextLink href={'/goals/' + goal.id}>Goal: {goal.name}</TextLink>,
          ...m.builds.map(b => <span>Goes out with <TextLink href={'/planned-builds/' + b.id}>{b.name}</TextLink></span>),
        ]}/>
      </FoldBody>
    </div>
  </li></Collapsible>
}

export function MilestonesPage({route}) {
  const page = useGoals('hub.milestones.folds'), {plan, folds, said} = page, {name} = useReview()
  const every = [...plan.goals.flatMap(g => g.milestones.map(m => ({...m, goal: g}))), ...plan.loose], linked = every.find(m => m.id === route.slug)
  const waits = m => m.held.some(t => needs(t, page.reviewer))
  const open = every.filter(m => m.status !== 'Done').toSorted((a, b) => waits(b) - waits(a) || nextFirst(a, b)), done = every.filter(m => m.status === 'Done')
  const list = (items, label) => <ol aria-label={label} className="divide-y">{items.map(m => <Milestone key={m.id} milestone={m} goal={m.goal} page={page}/>)}</ol>
  useEffect(() => { if (route.slug) document.title = (linked?.name || route.title) + ' | ' + name }, [linked?.name, name])
  useEffect(() => {
    if (!linked) return
    folds.show(linked.id, ...linked.status === 'Done' ? ['done-milestones'] : [])
    // By then what was folded is open and has its height.
    setTimeout(() => document.getElementById(linked.id)?.scrollIntoView({block: 'start'}), 50)
  }, [])
  return <>
    <PageHeader title={route.title}><Button variant="outline" className="max-sm:h-11" onClick={() => page.edit('items', {kind: 'Milestone', status: 'Queued'})}><Plus/>Add milestone</Button></PageHeader>
    <p role="status" className="sr-only">{said}</p>
    {!every.length && <Nothing>No milestones yet. A milestone is one step to a goal.</Nothing>}
    {open.length > 0 && <div className="border-y">{list(open, 'Milestones, the nearest to done first')}</div>}
    {done.length > 0 && <Fold as="h2" folds={folds} id="done-milestones" start={!open.length} title={<StatusMark value="Done" className={onLine}/>} facts={[done.length]} className="mt-8">{list(done, 'Done milestones')}</Fold>}
  </>
}
