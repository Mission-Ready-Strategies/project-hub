import {useEffect, useState} from 'react'
import {Plus, Trash2, Undo2} from 'lucide-react'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'
import {useReview} from '@/app/review'
import {TopBar} from '@/app/top-bar'
import {Fold} from '@/components/fold'
import {Nothing, PageBody, PageHeader} from '@/components/page'
import {PageState} from '@/components/page-state'
import {RowAction, RowMenu} from '@/components/row-menu'
import {TextLink} from '@/components/text-link'
import {focusOn, useChanges} from '@/hooks/use-changes'
import {useFolds} from '@/hooks/use-folds'
import {useLive} from '@/hooks/use-live'
import {formatDate} from '@/lib/format'
import {Build} from './build-card'
import {BuildDialog, DeleteDialog} from './dialogs'
import {isPlanned, newestFirst} from './words'

// Changes to a build, or to a thing in one of its lists: items, checks, liveChecks and out (what was left out).
function useBuilds() {
  const builds = useChanges(useLive('/api/planned-builds', 10000), ['live-builds', 'add-build']), folds = useFolds('hub.planned-builds.folds'), [pointed, point] = useState('')
  const listIn = (next, build, list) => next.list.find(b => b.id === build.id)[list]
  const apart = id => builds.change({action: 'unmerge', build: id}, 'Two builds again', id + '-menu')
  return {...builds, folds, pointed, point, apart,
    // `edit` is for a button and `saveIn` for a dialog, as `change` and `save` are.
    edit: (build, list) => (body, done, focus) => builds.change({build: build.id, list, ...body}, done, focus),
    saveIn: (build, list) => (body, done, focus) => builds.save({build: build.id, list, ...body}, done, focus),
    moveIn: (build, list, shown) => builds.move(item => ({build: build.id, list, id: item.id}), next => listIn(next, build, list).filter(i => !shown || shown.some(s => s.id === i.id))),
    removeFrom: (build, list) => (item, items) => builds.remove({build: build.id, list, id: item.id}, item, items, build.id + '-' + list + '-'),
    moveBuild: builds.move(build => ({build: build.id}), next => next.list.filter(isPlanned)),
    async merge(build, into, fields) {
      const next = await builds.save({action: 'merge', build: build.id, to: into.id, ...fields}, null, into.id + '-menu')
      // It stays until it is used or closed, so there is no hurry to undo.
      toast(`Merged: ${build.name} is in ${fields.name}`, {duration: Infinity, closeButton: true, action: {label: 'Undo', onClick: async () => { if (await apart(build.id)) focusOn(build.id + '-menu') }}})
    }}
}

const Group = ({title, note, children}) => <section className="mt-8 first-of-type:mt-0"><h2 className="text-lg font-semibold">{title}</h2>{note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}<div className="mt-3">{children}</div></section>
const Cards = ({label, builds, page}) => <ul aria-label={label} className="space-y-4">{builds.map(b => <Build key={b.id} build={b} builds={builds} page={page}/>)}</ul>

// A build that went into another one. It leads there, and can be taken out again until something in it changes.
function Merged({build: b, builds, page}) {
  const [asked, setAsked] = useState(false)
  return <li id={b.id} className="flex items-center gap-2 py-2">
    <p className="min-w-0 flex-1 wrap-anywhere"><span className="font-medium">{b.name}</span><span className="block text-sm text-muted-foreground">Merged into {b.intoName ? <TextLink href={'/planned-builds/' + b.into}>{b.intoName}</TextLink> : 'a build that was deleted'}, {formatDate(b.at)}</span></p>
    <RowMenu id={b.id + '-menu'} name={b.name}>{b.into && <RowAction icon={Undo2} onSelect={() => page.apart(b.id)}>Make it two builds again</RowAction>}<RowAction icon={Trash2} variant="destructive" onSelect={() => setAsked(true)}>Delete</RowAction></RowMenu>
    {asked && <DeleteDialog build={b} builds={builds} page={page} close={() => setAsked(false)}/>}
  </li>
}

export function PlannedBuilds({route}) {
  const [first, step] = (route.slug || '').split('/'), page = useBuilds(), {data, error, save, said, folds} = page, [adding, setAdding] = useState(false)
  // An old name in a link, or a build that was merged, leads to the one it is now.
  const {name} = useReview(), ready = !!data, linked = data?.list.find(b => b.id === first && b.step !== 'merged') || data?.list.find(b => b.was?.includes(first))
  useEffect(() => { if (route.slug) document.title = (linked?.name || 'Builds') + ' | ' + name }, [linked?.name, name])
  // A link opens the build it names, and the part its step is in: /planned-builds/<build>/<step>, with the ids the tool prints.
  useEffect(() => {
    if (!linked) return
    const part = ['items', 'checks', 'liveChecks', 'out'].find(list => linked[list].some(s => s.id === step)), row = part && `${linked.id}-${part}-${step}`
    folds.show('live-builds', linked.id, ...part ? [`${linked.id}-${part}`] : [])
    if (row) page.point(row)
    // By then what was folded is open and has its height.
    setTimeout(() => document.getElementById(row || linked.id)?.scrollIntoView({block: row ? 'center' : 'start'}), 50)
  }, [ready])
  async function add(fields) {
    const next = await save({action: 'add', ...fields}, 'Added')
    // The third build turns the button off, so the keyboard goes to the new build.
    if (next.full) focusOn(next.id + '-menu')
  }
  const planned = data?.list.filter(isPlanned), on = where => data.list.filter(b => b.step === where).toReversed().sort(newestFirst(where)), merged = data?.list.filter(b => b.step === 'merged')
  return <>
    <TopBar crumbs={[[route.section], [route.title]]}/>
    <PageState data={data} error={data ? '' : error} label="the builds">{data && <PageBody>
      <PageHeader title="Builds" description={`A build is a few finished pieces that go out together. They go out in this order: first to ${data.names.test}, then to ${data.names.live}.`}><Button id="add-build" className="max-sm:h-11" disabled={data.full} aria-describedby={data.full ? 'builds-full' : undefined} onClick={() => setAdding(true)}><Plus/>Add build</Button></PageHeader>
      <p role="status" className="sr-only">{said}</p>
      <Group title="Waiting in line" note={data.full && <span id="builds-full">Three builds are waiting, and that is the most. Merge two to add another, or keep new work in Goals for now.</span>}>
        {planned.length ? <Cards label="Builds waiting in line" builds={planned} page={page}/> : <Nothing>No build is waiting. Add the next one.</Nothing>}</Group>
      <Group title={`On ${data.names.test}, not on ${data.names.live} yet`}>{on('test').length ? <Cards label={`Builds on ${data.names.test}`} builds={on('test')} page={page}/> : <Nothing>Nothing on {data.names.test} is waiting to go to {data.names.live}.</Nothing>}</Group>
      {on('live').length > 0 && <Fold as="h2" folds={folds} id="live-builds" title={`On ${data.names.live}`} facts={[on('live').length]} className="mt-8"><div className="mt-3"><Cards label={`Builds on ${data.names.live}`} builds={on('live')} page={page}/></div></Fold>}
      {merged.length > 0 && <Fold as="h2" folds={folds} id="merged-builds" title="Merged into another build" facts={[merged.length]} className="mt-8"><ul className="divide-y">{merged.map(b => <Merged key={b.id} build={b} builds={merged} page={page}/>)}</ul></Fold>}
      {adding && <BuildDialog names={data.names} save={add} close={() => setAdding(false)}/>}
    </PageBody>}</PageState>
  </>
}
