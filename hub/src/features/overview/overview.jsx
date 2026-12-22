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
import {Progress} from '@/features/work/progress'
import {useLive} from '@/hooks/use-live'
import {duration, formatDate, plural} from '@/lib/format'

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
function ContactSheet({frames}) {
  return <section aria-labelledby="sheet" className="mb-10 rounded-md bg-sheet p-4 text-sheet-foreground sm:p-5">
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 id="sheet" className="text-base font-semibold">Ready for you</h2>
      <p className="text-sm text-sheet-muted">{frames.length ? plural(frames.length, 'piece') + ' to look at' : 'Nothing is waiting for review'}</p>
    </div>
    {frames.length > 0 && <ol className="grid grid-cols-2 gap-x-4 gap-y-5 @lg:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5">
      {frames.slice(0, 10).map((f, i) => <li key={f.id} className="min-w-0">
        <a href={f.url} className="group block rounded-md outline-offset-4">
          <span className="grid aspect-4/3 place-items-center overflow-hidden rounded-md bg-stage">
            {f.picture ? <img src={f.picture} alt="" className="size-full object-cover"/> : f.live ? <LiveThumb src={f.live}/> : <f.icon className="size-6 text-muted-foreground" aria-hidden/>}
          </span>
          <span className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-xs text-sheet-muted" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
            <span className="min-w-0 truncate text-sm font-medium group-hover:text-mark">{f.name}</span>
          </span>
        </a>
      </li>)}
    </ol>}
    {frames.length > 10 && <p className="mt-4 text-sm"><a href="/assets?status=Ready+for+review" className="font-medium">See all {frames.length}</a></p>}
  </section>
}

function Row({icon: Icon, title, detail, href, onClick, children}) {
  const inside = <>
    {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden/>}
    <ItemContent className="min-w-0"><ItemTitle className="wrap-anywhere">{title}</ItemTitle>{detail && <ItemDescription className="text-xs">{detail}</ItemDescription>}</ItemContent>
    <ItemActions>{children}<ChevronRight className="size-4 text-muted-foreground"/></ItemActions>
  </>
  return <Item size="sm" className="flex-nowrap rounded-md px-1 text-left" asChild>
    {href ? <a href={href}>{inside}</a> : <Button variant="ghost" className="h-auto w-full justify-start whitespace-normal has-[>svg]:px-1" onClick={onClick}>{inside}</Button>}
  </Item>
}

export function Overview() {
  const {name, tagline, assets, mockups, reviews, lead, auditFirst} = useReview()
  const {data, edit} = useProject()
  const {data: team} = useLive('/api/agents', 5000), {data: line} = useLive('/api/builds', 5000)
  const now = team?.now || Date.now()
  const frames = Object.entries(reviews).filter(([, r]) => r.status === 'Ready for review').map(([id, r]) => ({
    id, name: r.name, url: r.url, icon: ScanEye,
    picture: assets.find(a => a.id === id)?.preview || mockups.find(m => m.id === id && m.kind === 'image')?.url,
    live: id === 'ui-playground' ? '/ui/live/index.html' : mockups.find(m => m.id === id)?.url,
  })).toSorted((a, b) => !!b.picture - !!a.picture || a.name.localeCompare(b.name))
  const audits = Object.values(reviews).filter(r => r.status === 'Waiting for audit').length
  const open = Object.values(reviews).reduce((n, r) => n + openNotes(r).length, 0), noted = Object.values(reviews).filter(r => openNotes(r).length).length
  const items = data?.items || [], work = items.filter(i => !['Goal', 'Milestone'].includes(i.kind)), milestones = items.filter(i => i.kind === 'Milestone' && i.status !== 'Done')
  const blocked = items.filter(i => i.status === 'Blocked'), active = work.filter(i => i.status === 'In progress')
  const agents = team?.agents || [], running = agents.filter(a => a.status === 'running'), held = agents.filter(a => a.status === 'held')
  const recent = agents.filter(a => a.status === 'failed' && now - a.ended < 864e5)
  const queued = agents.filter(a => a.status === 'queued').length
  const waits = held.length + blocked.length + recent.length + (open ? 1 : 0) + (auditFirst && audits ? 1 : 0) + (queued && !team.queue.on ? 1 : 0) + (line?.asked ? 1 : 0)
  return <>
    <TopBar crumbs={[['Work'], ['Overview']]}/>
    <PageBody>
      <PageHeader title={name} description={data?.overview || tagline}><Button disabled={!data} onClick={() => edit('items')}><Plus/>New item</Button></PageHeader>
      <ContactSheet frames={frames}/>
      <div className="grid gap-x-12 gap-y-10 @4xl:grid-cols-2">
        <section>
          <SectionHeader title="Working now"><ViewAll href="/agents">All agents</ViewAll></SectionHeader>
          {running.length + (line?.running.length || 0) ? <ItemGroup className="divide-y">
            {running.map(a => <Row key={a.id} href="/agents" title={a.name} detail={<Facts items={[a.who, duration(now - a.started) + ' so far']}/>}><StatusMark value="Running" list={runStatuses} className="text-xs"/></Row>)}
            {line?.running.map(b => <Row key={b.id} href="/builds" title={b.name} detail={<Facts items={['Blender', duration(line.now - b.started) + ' so far']}/>}><StatusMark value="Building" list={runStatuses} className="text-xs"/></Row>)}
          </ItemGroup> : <p className="py-4 text-muted-foreground">No agent or build is running.</p>}
        </section>
        <section>
          <SectionHeader title="Waiting on someone"/>
          {waits ? <ItemGroup className="divide-y">
            {queued > 0 && !team.queue.on && <Row icon={Bot} href="/agents" title={plural(queued, 'brief') + ' in a paused queue'} detail="Turn the queue on to start"/>}
            {line?.asked > 0 && <Row icon={Hand} href="/builds" title={plural(line.asked, 'ChatGPT build') + ' waiting for your OK'} detail="Its sandbox stops Blender"/>}
            {held.map(a => <Row key={a.id} icon={Hand} href="/agents" title={a.name} detail={'Brief on hold, for ' + a.who}/>)}
            {recent.map(a => <Row key={a.id} icon={Ban} href="/agents" title={a.name} detail="The agent failed"/>)}
            {blocked.map(i => <Row key={i.id} icon={Ban} onClick={() => edit('items', i)} title={i.title} detail={i.kind + ', blocked'}/>)}
            {auditFirst && audits > 0 && <Row icon={ScanEye} href="/assets?status=Waiting+for+audit" title={plural(audits, 'piece') + ' waiting for ' + lead + '\'s audit'}/>}
            {open > 0 && <Row icon={MessageSquareText} href="/feedback" title={plural(open, 'open note') + ' on ' + plural(noted, 'piece')} detail="Not fixed yet"/>}
          </ItemGroup> : <p className="py-4 text-muted-foreground">Nothing is waiting.</p>}
        </section>
        <section>
          <SectionHeader title="In progress"><ViewAll href="/tracker">Whole tracker</ViewAll></SectionHeader>
          {active.length ? <ItemGroup className="divide-y">{active.slice(0, 8).map(i => <Row key={i.id} onClick={() => edit('items', i)} title={i.title} detail={<Facts items={[i.kind, i.area, i.owner]}/>}/>)}</ItemGroup>
            : <p className="py-4 text-muted-foreground">Nothing on the tracker is in progress.</p>}
        </section>
        <section>
          <SectionHeader title="Milestones"><ViewAll href="/milestones"/></SectionHeader>
          {milestones.length ? <ItemGroup className="divide-y">{milestones.toSorted((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 5).map(m => <Row key={m.id} onClick={() => edit('items', m)} title={m.title} detail={m.due && 'Due ' + formatDate(m.due)}><Progress item={m} items={items}/></Row>)}</ItemGroup>
            : <p className="py-4 text-muted-foreground">No open milestones.</p>}
        </section>
      </div>
    </PageBody>
  </>
}
