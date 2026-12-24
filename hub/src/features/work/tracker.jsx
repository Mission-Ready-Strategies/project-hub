import {useState} from 'react'
import {Plus} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Menu} from '@/components/controls'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {Fold} from '@/components/fold'
import {Nothing, PageHeader, Toolbar} from '@/components/page'
import {itemKinds} from '@/components/record-editor'
import {SearchInput} from '@/components/search-input'
import {useFirst} from '@/components/section'
import {TextLink} from '@/components/text-link'
import {useFolds} from '@/hooks/use-folds'
import {isWork} from './progress'
import {NeedsYou, Stands, TaskList, onLine} from './task-row'
import {find, needs, newest, stands, waitsFor} from './tasks'

const all = 'all'

// A long list of finished work starts with the last twenty.
function Finished({tasks, ...props}) {
  const [shown, more] = useFirst(tasks, 20, 40)
  return <><TaskList tasks={shown} {...props}/>{more}</>
}

export function Tracker({route}) {
  const {data, edit} = useProject(), {reviewer} = useReview(), folds = useFolds('hub.tracker.folds')
  const milestones = data.items.filter(i => i.kind === 'Milestone')
  const [query, setQuery] = useState(''), [kind, setKind] = useState(all), [parent, setParent] = useState(() => milestones.some(m => m.id === route.slug) ? route.slug : all)
  const milestone = milestones.find(m => m.id === parent), titleOf = t => milestones.find(m => m.id === t.parent)?.title
  const work = data.items.filter(isWork), kinds = itemKinds.filter(k => work.some(t => t.kind === k))
  const here = work.filter(t => (kind === all || t.kind === kind) && (!milestone || t.parent === parent)).toSorted(newest)
  const left = id => work.filter(t => t.parent === id && t.status !== 'Done').length
  const pick = id => { setParent(id); history.replaceState(null, '', '/tracker' + (id === all ? '' : '/' + id)) }
  const milestoneOf = milestone ? undefined : titleOf, wordsOf = t => [t.title, t.notes, t.kind, t.area, t.owner, stands(t), titleOf(t), waitsFor(t) && 'Waiting for ' + waitsFor(t) + ' ' + (t.step || '')]
  const found = query.trim() ? find(here, query, wordsOf) : null, open = found?.filter(t => t.status !== 'Done').length
  const groups = [
    ['needs', <NeedsYou className={onLine}/>, here.filter(t => needs(t, reviewer))],
    ...['Blocked', 'In progress', 'Queued'].map(s => [s, <Stands task={{status: s}} className={onLine}/>, here.filter(t => t.status === s && !needs(t, reviewer))]),
  ].filter(([, , tasks]) => tasks.length)
  const done = here.filter(t => t.status === 'Done')
  const create = (title = '') => edit('items', {kind: kind === all ? 'Task' : kind, status: 'Queued', parent: milestone ? parent : '', ...title && {title}})
  return <>
    <PageHeader title={route.title}><Button variant="outline" className="max-sm:h-11" onClick={() => create()}><Plus/>Add task</Button></PageHeader>
    <Toolbar className="mb-6">
      <SearchInput label="Find a task" value={query} onChange={setQuery} className="sm:w-96"/>
      {kinds.length > 1 && <Menu label="All types" value={kind} onChange={setKind} items={[[all, 'All types'], ...kinds.map(k => [k, k])]}/>}
      <Menu label="Milestone" value={parent} onChange={pick} className="max-sm:w-full" items={[[all, 'All milestones'], ...milestones.toSorted((a, b) => !left(a.id) - !left(b.id)).map(m => ({id: m.id, label: m.title, count: left(m.id) || undefined}))]}/>
    </Toolbar>
    <p role="status" className={found?.length ? 'text-sm text-muted-foreground' : 'sr-only'}>{found && (found.length ? [open && open + ' left', found.length > open && found.length - open + ' done'].filter(Boolean).join(', ') : 'Nothing found')}</p>
    {found ? found.length ? <Finished key={query} tasks={found} label="Found" mark milestoneOf={milestoneOf}/>
      : <div className="space-y-3 py-4"><p>No task has “{query.trim()}” in it{milestone && ' in this milestone'}.</p><Button variant="outline" className="max-sm:h-11" onClick={() => create(query.trim())}><Plus/>Add it as a task</Button></div>
      : !here.length ? <Nothing>{milestone ? 'Nothing in this milestone yet.' : 'No tasks yet.'}</Nothing>
      : <div className="space-y-8">
        {groups.map(([id, title, tasks]) => <Fold key={id} as="h2" folds={folds} id={'tracker-' + id.replace(' ', '-')} start title={title} count={tasks.length}><TaskList {...{tasks, milestoneOf}}/></Fold>)}
        {done.length > 0 && <Fold as="h2" folds={folds} id="tracker-Done" start={!groups.length} title={<Stands task={{status: 'Done'}} className={onLine}/>} count={done.length}><Finished key={parent} tasks={done} mark milestoneOf={milestoneOf}/></Fold>}
      </div>}
    {milestone && <p className="mt-8 text-sm text-muted-foreground"><TextLink href={'/milestones/' + parent}>See the milestone</TextLink></p>}
  </>
}
