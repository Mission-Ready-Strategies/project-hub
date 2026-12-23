import {Ban, Bot, ChevronRight, Hand, MessageSquareText, Plus, ScanEye} from 'lucide-react'
import {useLayoutEffect, useRef, useState} from 'react'
import {Button} from '@/components/ui/button'
import {Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle} from '@/components/ui/item'
import {TopBar} from '@/app/top-bar'
import {useProject} from '@/app/project'
import {openNotes, useReview} from '@/app/review'
import {Facts} from '@/components/facts'
import {PageBody, PageHeader, SectionHeader} from '@/components/page'
import {StatusMark, runStatuses} from '@/components/status-mark'
import {readyForYou} from '@/features/planned-builds/words'
import {Progress, isWork} from '@/features/work/progress'
import {useLive} from '@/hooks/use-live'
import {duration, formatDate, plural} from '@/lib/format'
import {cn} from '@/lib/utils'

const ViewAll = ({href, children = 'View all'}) => <Button asChild variant="link" size="sm" className="h-auto px-0"><a href={href}>{children}</a></Button>

// A screen drawn live and small. It is a picture here, so nothing in it can be reached.
const live = [1080, 810]
function LiveThumb({src}) {
  const box = useRef(), [scale, setScale] = useState(0)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => setScale(e.contentRect.width / live[0]))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  return <span ref={box} inert className="size-full overflow-hidden">
    {scale > 0 && <iframe title="" src={src} loading="lazy" width={live[0]} height={live[1]} className="pointer-events-none origin-top-left" style={{transform: `scale(${scale})`}}/>}
  </span>
}

// What waits for your eye, laid out like a contact sheet: one frame per piece, numbered.
// Up to a sheet full comes first on the page. A longer line would push the project itself
// out of sight, so it stands below that, as one row of the newest.
const sheetful = 12
function ContactSheet({frames, className}) {
  return <section aria-labelledby="sheet" className={cn('rounded-md bg-sheet p-4 text-sheet-foreground sm:p-5', className)}>
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 id="sheet" className="text-base font-semibold">Ready for you</h2>
      <p className="text-sm text-sheet-muted">{frames.length ? plural(frames.length, 'piece') + ' to look at' : 'Nothing is waiting for review'}</p>
    </div>
    {frames.length > 0 && <ol className="grid grid-cols-2 gap-x-4 gap-y-5 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-6">
      {frames.slice(0, frames.length > sheetful ? 6 : sheetful).map((f, i) => <li key={f.id} className="min-w-0">
        <a href={f.url} className="group block rounded-md outline-offset-4">
          <span className="grid aspect-4/3 place-items-center overflow-hidden rounded-md bg-stage">
            {f.picture ? <img src={f.picture} alt="" className="size-full object-cover"/> : f.live ? <LiveThumb src={f.live}/> : <f.icon className="size-6 text-muted-foreground" aria-hidden/>}
          </span>
          <span className="mt-2 flex items-baseline gap-2">
            <span className="shrink-0 font-mono text-xs text-sheet-muted" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
            <span className="min-w-0 truncate text-sm font-medium group-hover:text-sheet-muted">{f.name}</span>
          </span>
        </a>
      </li>)}
    </ol>}
    {frames.length > sheetful && <p className="mt-4 text-sm"><a href="/assets?status=Ready+for+review" className="font-medium">See all {frames.length}</a></p>}
  </section>
}

function Row({icon: Icon, title, detail, note, href, onClick, children}) {
  const inside = <>
    {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden/>}
    <ItemContent className="min-w-0"><ItemTitle className="wrap-anywhere">{title}</ItemTitle>{detail && <ItemDescription className="text-xs">{detail}</ItemDescription>}
      {note && <ItemDescription className="line-clamp-none whitespace-pre-line">{note}</ItemDescription>}</ItemContent>
    <ItemActions>{children}<ChevronRight className="size-4 text-muted-foreground"/></ItemActions>
  </>
  return <Item size="sm" className="flex-nowrap rounded-md px-1 text-left" asChild>
    {href ? <a href={href}>{inside}</a> : <Button variant="ghost" className="h-auto w-full justify-start whitespace-normal has-[>svg]:px-1" onClick={onClick}>{inside}</Button>}
  </Item>
}

// A goal with its milestones under it: the one place that says how far the project is.
function Goal({title, goal, milestones, items, edit}) {
  return <section>
    <SectionHeader title={title}>{goal ? <Progress item={goal} items={items}/> : <ViewAll href="/milestones"/>}</SectionHeader>
    {milestones.length ? <ItemGroup className="divide-y">{milestones.map(m => <Row key={m.id} onClick={() => edit('items', m)} title={m.title} detail={m.due && 'Due ' + formatDate(m.due)}><Progress item={m} items={items}/></Row>)}</ItemGroup>
      : <p className="py-4 text-muted-foreground">No milestones yet.</p>}
  </section>
}

export function Overview() {
  const {name, tagline, assets, mockups, reviews, lead, auditFirst} = useReview()
  const {data, edit} = useProject()
  const {data: team} = useLive('/api/agents', 5000), {data: line} = useLive('/api/builds', 5000), {data: planned} = useLive('/api/planned-builds', 10000)
  const now = team?.now || Date.now()
  // What came in last is first in line.
  const frames = Object.entries(reviews).filter(([, r]) => r.status === 'Ready for review' && r.type !== 'gone').map(([id, r]) => ({
    id, name: r.name, url: r.url, icon: ScanEye, at: r.updatedAt || '',
    picture: assets.find(a => a.id === id)?.preview || r.picture || mockups.find(m => m.id === id && m.kind === 'image')?.url,
    live: id === 'ui-playground' ? '/ui/live/index.html' : mockups.find(m => m.id === id)?.url,
  })).toSorted((a, b) => b.at.localeCompare(a.at) || a.name.localeCompare(b.name))
  const audits = Object.values(reviews).filter(r => r.status === 'Waiting for audit').length
  const open = Object.values(reviews).reduce((n, r) => n + openNotes(r).length, 0), noted = Object.values(reviews).filter(r => openNotes(r).length).length
  const items = data?.items || [], work = items.filter(isWork)
  const goals = items.filter(i => i.kind === 'Goal'), loose = items.filter(i => i.kind === 'Milestone' && !goals.some(g => g.id === i.parent))
  const blocked = items.filter(i => i.status === 'Blocked'), active = work.filter(i => i.status === 'In progress')
  const agents = team?.agents || [], running = agents.filter(a => a.status === 'running'), held = agents.filter(a => a.status === 'held')
  const recent = agents.filter(a => a.status === 'failed' && now - a.ended < 864e5), back = agents.filter(a => a.status === 'review')
  const queued = agents.filter(a => a.status === 'queued' && a.source === 'brief').length
  // The owner's steps for a build, once there is something to open, and publishing it when all else is done.
  const steps = (planned?.list || []).filter(b => b.step !== 'merged').flatMap(b => [...readyForYou(b).map(s => ({id: b.id + s.id, title: s.name, href: s.link, detail: 'Ready for you, for ' + b.name})),
    ...(b.publish ? [{id: b.id, title: `Publish ${b.name} to ${planned.names[b.publish]}`, href: '/planned-builds/' + b.id, detail: 'Everything else is done'}] : [])])
  const waits = steps.length + held.length + blocked.length + recent.length + (back.length ? 1 : 0) + (open ? 1 : 0) + (auditFirst && audits ? 1 : 0) + (queued && !team.queue.on ? 1 : 0) + (line?.asked ? 1 : 0)
  // "Name: what it is" reads as a title with its line underneath.
  const [, title, words] = data?.overview.match(/^([^:\n]{2,60}): ([\s\S]+)$/) || [, name, data?.overview || tagline]
  return <>
    <TopBar crumbs={[['Work'], ['Overview']]}/>
    <PageBody>
      <PageHeader title={title} description={words && words.charAt(0).toUpperCase() + words.slice(1)}><Button disabled={!data} onClick={() => edit('items')}><Plus/>New item</Button></PageHeader>
      {frames.length <= sheetful && <ContactSheet frames={frames} className="mb-10"/>}
      <div className="grid gap-x-12 gap-y-10 @4xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
        <div className="space-y-10">
          {goals.map(g => <Goal key={g.id} title={g.title} goal={g} milestones={items.filter(i => i.parent === g.id)} {...{items, edit}}/>)}
          {(loose.length > 0 || !goals.length) && <Goal title={goals.length ? 'Other milestones' : 'Milestones'} milestones={loose.toSorted((a, b) => (a.due || '9').localeCompare(b.due || '9'))} {...{items, edit}}/>}
        </div>
        <div className="space-y-10 @max-4xl:order-first">
          <section>
            <SectionHeader title="Working now"><ViewAll href="/agents">All agents</ViewAll></SectionHeader>
            {running.length + (line?.running.length || 0) ? <ItemGroup className="divide-y">
              {running.map(a => <Row key={a.id} href="/agents" title={a.name} detail={<Facts items={[a.who, a.started && duration(now - a.started) + ' so far']}/>}><StatusMark value="Running" list={runStatuses} className="text-xs"/></Row>)}
              {line?.running.map(b => <Row key={b.id} href="/builds" title={b.name} detail={<Facts items={['Blender', duration(line.now - b.started) + ' so far']}/>}><StatusMark value="Building" list={runStatuses} className="text-xs"/></Row>)}
            </ItemGroup> : <p className="py-4 text-muted-foreground">No agent or build is running.</p>}
          </section>
          <section>
            <SectionHeader title="Waiting on someone"/>
            {waits ? <ItemGroup className="divide-y">
              {steps.map(s => <Row key={s.id} icon={Hand} href={s.href} title={s.title} detail={s.detail}/>)}
              {queued > 0 && !team.queue.on && <Row icon={Bot} href="/agents" title={plural(queued, 'brief') + ' in a paused queue'} detail="Turn the queue on to start"/>}
              {line?.asked > 0 && <Row icon={Hand} href="/builds" title={plural(line.asked, 'ChatGPT build') + ' waiting for your OK'} detail="Its sandbox stops Blender"/>}
              {blocked.map(i => <Row key={i.id} icon={Ban} onClick={() => edit('items', i)} title={i.title} detail={i.kind + ', blocked'} note={i.notes}/>)}
              {held.map(a => <Row key={a.id} icon={Hand} href="/agents" title={a.name} detail={'Brief on hold, for ' + a.who}/>)}
              {recent.map(a => <Row key={a.id} icon={Ban} href="/agents" title={a.name} detail="The agent failed"/>)}
              {back.length > 0 && <Row icon={Bot} href="/agents" title={plural(back.length, 'agent') + ' finished'} detail={'Waiting for ' + lead + ' to look at the work'}/>}
              {auditFirst && audits > 0 && <Row icon={ScanEye} href="/assets?status=Waiting+for+audit" title={plural(audits, 'piece') + ' waiting for ' + lead + '\'s audit'}/>}
              {open > 0 && <Row icon={MessageSquareText} href="/notes" title={plural(open, 'open note') + ' on ' + plural(noted, 'piece')} detail="Not fixed yet"/>}
            </ItemGroup> : <p className="py-4 text-muted-foreground">Nothing is waiting.</p>}
          </section>
          <section>
            <SectionHeader title="In progress"><ViewAll href="/tracker">Whole tracker</ViewAll></SectionHeader>
            {active.length ? <ItemGroup className="divide-y">{active.slice(0, 8).map(i => <Row key={i.id} onClick={() => edit('items', i)} title={i.title} detail={<Facts items={[i.kind, i.area, i.owner]}/>} note={i.notes}/>)}</ItemGroup>
              : <p className="py-4 text-muted-foreground">Nothing on the tracker is in progress.</p>}
          </section>
        </div>
      </div>
      {frames.length > sheetful && <ContactSheet frames={frames} className="mt-10"/>}
    </PageBody>
  </>
}
