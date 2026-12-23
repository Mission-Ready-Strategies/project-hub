import {useCallback, useEffect, useRef, useState} from 'react'
import {ChevronLeft, ExternalLink, FileCode} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle} from '@/components/ui/item'
import {go as visit} from '@/app/navigate'
import {TopBar} from '@/app/top-bar'
import {openNotes, statusOf, useReview} from '@/app/review'
import {Segmented} from '@/components/controls'
import {SearchInput} from '@/components/search-input'
import {Facts} from '@/components/facts'
import {StatusMark, reviewStatuses} from '@/components/status-mark'
import {useMarkup} from '@/features/review/markup'
import {reviewColumns, usePanelBelow} from '@/features/review/panel-place'
import {ReviewPanel} from '@/features/review/review-panel'
import {ScreenStage} from '@/features/review/screen-stage'
import {StepButtons, mockupHref, mockupSteps, useSteps} from '@/features/review/steps'
import {formatTime, matches, plural} from '@/lib/format'
import {shortcutTaken} from '@/lib/keys'
import {cn} from '@/lib/utils'

// Each device draws the page at its real size, then scales it to fit.
const devices = {
  phone: {label: 'Phone', width: 390, height: 844, frame: 'phone'},
  wide: {label: 'Phone, sideways', short: 'Sideways', width: 844, height: 390, frame: 'phone'},
  desktop: {label: 'Desktop', width: 1440, height: 900, frame: 'desktop'},
}

function Mockup({mockup: m, title, next, onBusy}) {
  const {reviews} = useReview(), markup = useMarkup(), stage = useRef()
  const [device, setDevice] = useState(() => { const last = localStorage.getItem('hub.mockup.device'); return devices[last] ? last : innerWidth < 1024 ? 'phone' : 'desktop' })
  const [shown, setShown] = useState(null), [size, setSize] = useState(null)
  const picture = m.kind === 'image', bare = usePanelBelow() && picture, frame = picture ? size && {label: 'Picture', ...size} : devices[device], notes = reviews[m.id]?.notes || []
  useEffect(() => { try { localStorage.setItem('hub.mockup.device', device) } catch {} }, [device])
  useEffect(() => {
    if (!picture) return
    const image = new Image()
    image.onload = () => setSize({width: image.naturalWidth, height: image.naturalHeight})
    image.src = m.url
  }, [m.url])
  const show = useCallback(note => {
    markup.end()
    setShown(note)
    if (note?.screen?.id && devices[note.screen.id]) setDevice(note.screen.id)
    if (note?.screen?.scroll) setTimeout(() => stage.current?.scroll(note.screen.scroll), 80)
  }, [])
  useEffect(() => { const note = notes.find(n => n.number === Number(location.hash.slice(1))); if (note) show(note) }, [])
  const begin = () => { setShown(null); markup.begin() }
  useEffect(() => {
    const key = e => {
      if (e.key === 'Escape' && markup.on) return markup.end()
      if (e.key.toLowerCase() !== 'm' || markup.on || shortcutTaken(e)) return
      e.preventDefault()
      begin()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  async function capture() {
    const {scroll, ...rest} = await stage.current.capture()
    return picture ? rest : {...rest, screen: {id: device, device: devices[device].label, scroll}}
  }
  return <>
    <section aria-label={title} className="flex min-w-0 flex-col max-lg:h-(--stage-tall) max-lg:shrink-0 lg:min-h-0">
      <div className={bare ? 'sr-only' : 'flex min-h-14 flex-wrap items-center justify-between gap-3 border-b px-4 py-2'}>
        <h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>
        {!picture && <Segmented label="Device" value={device} onChange={d => { markup.end(); setShown(null); setDevice(d) }} items={Object.entries(devices).map(([id, d]) => ({id, label: d.label, short: d.short}))}/>}
      </div>
      {frame ? <ScreenStage ref={stage} src={picture ? undefined : m.url} picture={picture ? m.url : undefined} title={title} device={frame} {...{markup, shown}}/> : <div className="flex-1 bg-stage"/>}
    </section>
    <ReviewPanel movable onBusy={onBusy} id={m.id} name={title} markup={{...markup, begin}} shown={shown} onShow={show} onApproved={next} capture={capture} className="border-t lg:border-t-0 lg:border-l">
      <p className="font-mono text-xs text-muted-foreground wrap-anywhere">Planning/mockups/{m.file}</p>
    </ReviewPanel>
  </>
}

export function Mockups({route}) {
  const {mockups, reviews, name} = useReview(), below = usePanelBelow()
  const [query, setQuery] = useState('')
  const titleOf = m => m.name, folder = m => m.file.split('/').slice(0, -1).join('/'), current = mockups.find(m => m.file === route.slug)
  const shown = mockups.filter(m => matches([m.file, titleOf(m)], query))
  const title = current && titleOf(current)
  const go = step => visit(step.href)
  const [busy, setBusy] = useState(false)
  const steps = useSteps({id: current?.id, list: mockupSteps(shown), go, busy})
  // After an approval, go straight to the next mockup that waits.
  const next = () => {
    const step = steps.waiting.find(s => mockups.some(m => m.id === s.id))
    if (step) steps.go(step)
  }
  useEffect(() => { if (title) document.title = title + ' | ' + name }, [title, name])
  if (!mockups.length) return <>
    <TopBar crumbs={[['Review'], ['Mockups']]}/>
    <Empty className="flex-1"><EmptyHeader><EmptyTitle>No mockups yet</EmptyTitle><EmptyDescription>Pages and pictures saved in Planning/mockups show here, on a phone or a desktop.</EmptyDescription></EmptyHeader></Empty>
  </>
  return <div className="flex min-h-0 flex-1 flex-col">
    <TopBar crumbs={current ? [['Mockups', '/mockups'], [title]] : [['Review'], ['Mockups']]}>
      {current && <Button asChild variant="ghost" size="icon" className="lg:hidden"><a href="/mockups" aria-label="Back to mockups" title="Back to mockups"><ChevronLeft/></a></Button>}
      <StepButtons steps={steps}/>
      {current && <Button asChild variant="outline" className="max-lg:size-11"><a href={current.url} target="_blank" rel="noopener" aria-label="Open it alone in a new tab" title="Open alone"><ExternalLink/><span className="max-lg:hidden">Open alone</span></a></Button>}
    </TopBar>
    <div className={cn('hub-page grid min-h-0 flex-1 grid-cols-1', reviewColumns(below && current), current && 'max-lg:flex max-lg:flex-col max-lg:overflow-y-auto')}>
      <nav aria-label="Mockups" data-review-list="" className={cn('flex min-h-0 min-w-0 flex-col lg:border-r', current && 'max-lg:hidden')}>
        <div className="border-b p-3"><SearchInput label="Search mockups" value={query} onChange={setQuery} className="sm:w-full"/></div>
        <ItemGroup className="min-h-0 flex-1 overflow-y-auto p-2">
          {shown.map(m => { const open = openNotes(reviews[m.id]).length; return <Item key={m.id} size="sm" asChild className={cn('flex-nowrap gap-3 rounded-md p-2', m === current && 'bg-selected text-selected-foreground')}>
            <a href={mockupHref(m.file)} aria-current={m === current ? 'page' : undefined}>
              <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-stage">{m.kind === 'image' ? <img src={m.url} alt="" loading="lazy" className="size-full object-cover"/> : <FileCode className="size-4 text-muted-foreground"/>}</span>
              <ItemContent className="min-w-0 gap-0"><ItemTitle className="w-full truncate">{titleOf(m)}</ItemTitle><ItemDescription className="truncate text-xs">{open ? plural(open, 'open note') : <Facts items={[folder(m), formatTime(m.modifiedAt)]}/>}</ItemDescription></ItemContent>
              {reviews[m.id] && <ItemActions><StatusMark value={statusOf(reviews, m.id)} list={reviewStatuses} iconOnly/></ItemActions>}
            </a></Item> })}
          {!shown.length && <p className="p-3 text-muted-foreground">No mockups match.</p>}
        </ItemGroup>
      </nav>
      {current ? <Mockup key={current.id} mockup={current} title={title} next={next} onBusy={setBusy}/> : <div className="hidden place-items-center p-8 text-muted-foreground lg:col-span-2 lg:grid"><p>Choose a mockup to look at it.</p></div>}
    </div>
  </div>
}
