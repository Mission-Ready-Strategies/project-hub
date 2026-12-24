import {ChevronRight, CircleAlert, CircleCheck, CircleX, ExternalLink, Hand, TriangleAlert} from 'lucide-react'
import {useEffect, useState} from 'react'
import {Button} from '@/components/ui/button'
import {Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle} from '@/components/ui/item'
import {Skeleton} from '@/components/ui/skeleton'
import {Spinner} from '@/components/ui/spinner'
import {TopBar} from '@/app/top-bar'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {pages} from '@/app/routes'
import {PageBody, SectionHeader} from '@/components/page'
import {StatusMark} from '@/components/status-mark'
import {isPlanned, progress} from '@/features/planned-builds/words'
import {useLive, useTrouble} from '@/hooks/use-live'
import {plural} from '@/lib/format'
import {cn} from '@/lib/utils'
import {answerOf, silence} from './answers'
import {newsOf, workOf} from './moving'
import {needsOf} from './needs'
import * as mine from '@/own'

// What a project may add of its own: something that needs the owner first, a line above everything, and a part of its own.
const none = () => null
const {useNeeds = found => found, OverviewTop = none, OverviewPart = none} = mine

const stuckLooks = [['Failed', CircleX, 'text-destructive'], ['Gone quiet', CircleAlert, 'text-warning']]

const ViewAll = ({href, children}) => <Button asChild variant="link" size="sm" className="h-auto px-0 any-pointer-coarse:-my-2.5"><a href={href}>{children}</a></Button>

// One line that opens the page behind it.
function Row({title, detail, side, href, className}) {
  return <div role="listitem"><Item size="sm" className={cn('hub-row min-h-14 flex-nowrap text-left', className)} asChild>
    <a href={href}>
      <ItemContent className="min-w-0"><ItemTitle className="wrap-anywhere">{title}</ItemTitle>{detail && <ItemDescription className="line-clamp-none">{detail}</ItemDescription>}</ItemContent>
      <ItemActions className="shrink-0">{side}<ChevronRight className="size-4 text-muted-foreground" aria-hidden/></ItemActions>
    </a>
  </Item></div>
}
const Rows = ({children}) => <ItemGroup className="divide-y border-b">{children}</ItemGroup>
const Figure = ({children}) => <span className="font-display text-xl leading-none font-semibold tabular-nums">{children}</span>
const Silent = ({children, className}) => children && <p className={cn('text-muted-foreground', className)}>{children}</p>

const onSheet = 'h-11 focus-visible:ring-sheet-foreground! focus-visible:ring-offset-2 focus-visible:ring-offset-sheet'
const act = cn(onSheet, 'bg-sheet-foreground px-4 text-sheet hover:bg-sheet-muted @3xl:px-6')

// The key says what it opens: a page of the Hub by its name, or the site.
function placeOf(href) {
  if (href.startsWith('/')) return pages.find(([id]) => id === href.slice(1).split(/[/?#]/)[0])?.[1] || 'the page'
  return new URL(href, location.origin).hostname.replace(/^www\./, '')
}
function Open({need, edit}) {
  const href = need.href || need.item?.link
  if (!href) return <Button className={act} onClick={() => edit('items', need.item)}>Open the task</Button>
  return href.startsWith('/') ? <Button asChild className={act}><a href={href}>Open {placeOf(href)}</a></Button>
    : <Button asChild className={act}><a href={href} target="_blank" rel="noreferrer">Open {placeOf(href)}<ExternalLink aria-label="in a new tab"/></a></Button>
}

// What waits for the owner, one thing at a time. The one that shows stays when others come in or go,
// only a question goes first: it is answered by a time.
function NeedsYou({needs, edit}) {
  const [shown, setShown] = useState(needs[0].id), [moved, setMoved] = useState(false), place = Math.max(0, needs.findIndex(n => n.id === shown || !moved && n.card)), need = needs[place]
  const show = () => { setMoved(true); setShown(needs[(place + 1) % needs.length].id) }
  if (need.card) return need.card(needs.length > 1 && {place: place + 1, of: needs.length, show})
  return <section aria-label="Needs you" className="flex flex-col gap-4 rounded-md bg-sheet p-5 text-sheet-foreground @3xl:flex-row @3xl:items-center @3xl:gap-5 @3xl:p-6">
    {need.picture && <img src={need.picture} alt="" className="aspect-video w-full rounded-md bg-stage object-cover @3xl:w-44"/>}
    <div className="min-w-0 flex-1" aria-live="polite">
      <h2 className="font-display text-xl leading-snug font-semibold wrap-anywhere">{need.title}</h2>
      {need.why && <p className="mt-1.5 line-clamp-3 text-sheet-muted">{need.why}</p>}
    </div>
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <Open need={need} edit={edit}/>
      {needs.length > 1 && <Button variant="ghost" className={cn(onSheet, 'text-sheet-foreground hover:bg-sheet-foreground/10 hover:text-sheet-foreground dark:hover:bg-sheet-foreground/10')} onClick={show}>Next<span className="text-sheet-muted tabular-nums">{place + 1} of {needs.length}</span></Button>}
    </div>
  </section>
}

function WorkingNow({news, team, lead}) {
  const work = team && workOf(team.agents, team.now, lead), stuck = work?.stuck || []
  const most = stuck.length > 3 ? 2 : 3
  return <section>
    <SectionHeader title="Working now"><ViewAll href="/agents">All agents</ViewAll></SectionHeader>
    <div className="space-y-2.5 border-b py-3.5">
      {news.map(n => <p key={n.words}>{n.title && <strong className="font-medium">{n.title}. </strong>}<span className="text-muted-foreground">{n.words}</span></p>)}
      {work && <p>{work.working ? <><Figure>{work.working}</Figure> {work.working === 1 ? 'agent' : 'agents'} working</> : 'No agent is working right now.'}</p>}
      {work?.late > 0 && <p className="text-muted-foreground">{work.late === 1 ? 'One of them is' : work.late + ' of them are'} open too long. {lead} looks into it.</p>}
    </div>
    {stuck.length > 0 && <Rows>
      {stuck.slice(0, most).map(a => <Row key={a.id} href="/agents" title={a.name} detail={<span className="inline-flex items-center gap-x-1.5"><StatusMark value={a.state} list={stuckLooks} className="text-foreground"/>{a.time}</span>}/>)}
      {stuck.length > most && <Row href="/agents" title={stuck.length - most + ' more are stuck'}/>}
    </Rows>}
  </section>
}

const said = text => <span className="inline-block text-sm text-muted-foreground tabular-nums first-letter:uppercase">{text}</span>

// What is good to know and asks for nothing, a line each.
const Quiet = ({goals, work, pieces, build}) => (goals.length > 0 || pieces > 0 || build) && <ItemGroup className="divide-y border-y @max-4xl:order-last">
  {build && <Row href={'/planned-builds/' + build.id} className="min-h-12 py-2" title={'Next build: ' + build.name} side={said(progress(build))}/>}
  {goals.length > 0 && <Row href="/goals" className="min-h-12 py-2" title="Goals" side={said(`${work.filter(t => t.status === 'Done').length} of ${plural(work.length, 'task')} done`)}/>}
  {pieces > 0 && <Row href="/assets" className="min-h-12 py-2" title={plural(pieces, 'piece') + ' to look at'} side={said('When you have time')}/>}
</ItemGroup>

export function Overview() {
  const trouble = useTrouble(), {name, reviewer, lead, assets, mockups, reviews, offline} = useReview(), project = useProject(), {data, edit} = project
  const agents = useLive('/api/agents', 5000), builds = useLive('/api/builds', 5000), planned = useLive('/api/planned-builds', 10000)
  const team = agents.data
  // A place that is slow holds the first line up for a second. Then it says what is known.
  const [late, setLate] = useState(false)
  useEffect(() => { const timer = setTimeout(() => setLate(true), 1000); return () => clearTimeout(timer) }, [])
  const places = [answerOf('the tracker', project), answerOf('the agents', agents), answerOf('Blender', builds), answerOf('the builds', planned)], waiting = places.filter(p => p.waiting), reading = waiting.length > 0 && !late
  // When the whole Hub is gone the line above every page says so.
  const silent = offline ? '' : silence(places), unsure = !!trouble || places.some(p => p.silent)
  const items = data?.items || [], goals = items.filter(i => i.kind === 'Goal')
  const inside = new Set(items.filter(i => i.kind === 'Milestone' && goals.some(g => g.id === i.parent)).map(m => m.id)), work = items.filter(i => inside.has(i.parent))
  const {needs, pieces, note} = useNeeds(needsOf({reviewer, reviews, assets, mockups, items, agents: team?.agents || [], queueOn: team?.queue.on, line: builds.data, planned: planned.data}))
  return <>
    <TopBar crumbs={[['Work'], ['Overview']]}/>
    <PageBody className="pb-6">
      <OverviewTop/>
      <h1 className="mb-4 flex items-center gap-3 font-display text-2xl leading-tight font-semibold sm:text-3xl">
        {reading ? <><span className="sr-only">Overview</span><Skeleton className="h-7.5 w-56 sm:h-9.5"/></>
          : needs.length ? <><Hand className="size-6 shrink-0 text-warning" aria-hidden/>{plural(needs.length, 'thing needs you', 'things need you')}</>
          : unsure ? <><TriangleAlert className="size-6 shrink-0 text-warning" aria-hidden/>Could not read everything</>
          : waiting.length ? <><Spinner className="size-6 shrink-0 text-muted-foreground"/>Nothing needs you so far</>
          : <><CircleCheck className="size-6 shrink-0 text-positive" aria-hidden/>Nothing needs you</>}
      </h1>
      {!reading && waiting.length > 0 && <p className="mb-4 text-muted-foreground">Still reading {waiting.map(p => p.name).join(' and ')}.</p>}
      <Silent className="mb-4">{silent}</Silent>
      {note}
      {!reading && needs.length > 0 && <NeedsYou needs={needs} edit={edit}/>}
      {reading ? <p role="status" className="mt-7 flex min-h-11 items-center gap-2 text-muted-foreground"><Spinner/>Reading what is new</p> : <div className="mt-6 grid items-start gap-x-12 gap-y-6 @4xl:grid-cols-2">
        <WorkingNow news={newsOf(data?.overview, name)} team={team} lead={lead}/>
        <div className="contents @4xl:block @4xl:space-y-9">
          <OverviewPart/>
          <Quiet goals={goals} work={work} pieces={pieces} build={planned.data?.list.find(isPlanned)}/>
        </div>
      </div>}
    </PageBody>
  </>
}
