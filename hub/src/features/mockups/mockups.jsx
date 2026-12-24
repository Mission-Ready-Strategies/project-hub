import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {ExternalLink, FileCode, LayoutList} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle} from '@/components/ui/item'
import {go as open} from '@/app/go'
import {TopBar} from '@/app/top-bar'
import {openNotes, statusOf, useReview} from '@/app/review'
import {Segmented} from '@/components/controls'
import {Fold} from '@/components/fold'
import {SearchInput} from '@/components/search-input'
import {Facts} from '@/components/facts'
import {StatusMark} from '@/components/status-mark'
import {useMarkup} from '@/features/review/markup'
import {reviewColumns, usePanelBelow} from '@/features/review/panel-place'
import {ReviewPanel} from '@/features/review/review-panel'
import {useSeen, whyNot} from '@/features/review/seen'
import {mockupSteps, StepButtons, useSteps} from '@/features/review/steps'
import {NotHere} from '@/features/assets/media-stage'
import {ScreenStage} from '@/features/review/screen-stage'
import {useFolds} from '@/hooks/use-folds'
import {formatTime, matches, plural} from '@/lib/format'
import {shortcutTaken} from '@/lib/keys'
import {cn} from '@/lib/utils'
import {whole} from '@/features/review/whole'
import {folderSaid, mockupHref, mockupSets} from './sets'

// Each device draws the page at its real size, then scales it to fit.
const devices = {
  phone: {label: 'Phone', width: 390, height: 844, frame: 'phone'},
  wide: {label: 'Phone, sideways', short: 'Sideways', width: 844, height: 390, frame: 'phone'},
  desktop: {label: 'Computer', saved: 'Desktop', width: 1440, height: 900, frame: 'desktop'},
}
function Mockup({set, mockup: m, title, choose, skip, back, onBusy}) {
  const {reviews, lead} = useReview(), stage = useRef()
  const [device, setDevice] = useState(() => { const last = localStorage.getItem('hub.mockup.device'); return devices[last] ? last : innerWidth < 1024 ? 'phone' : 'desktop' })
  const [shown, setShown] = useState(null), [size, setSize] = useState(null), [trouble, setTrouble] = useState(null), [round, setRound] = useState(0)
  const picture = m.kind === 'image', frame = picture ? size && {label: 'Picture', ...size} : devices[device], notes = reviews[m.id]?.notes || []
  // One that nobody has to answer has no record: with `mockupsWait` off that is each one without a note. Its digest stands for
  // the page with all its styles and pictures, so a change in one of those draws it anew.
  const record = reviews[m.id], version = m.url + ' ' + (record?.digest || ''), seen = useSeen(version), markup = useMarkup(picture ? version : undefined)
  useEffect(() => { try { localStorage.setItem('hub.mockup.device', device) } catch {} }, [device])
  useEffect(() => {
    if (!picture) return
    const image = new Image()
    image.onload = () => { setTrouble(null); setSize({width: image.naturalWidth, height: image.naturalHeight}) }
    image.onerror = async () => { const why = await whyNot(m.url, 'picture', lead); setTrouble(why); seen.report(version, why.words) }
    image.src = m.url
    return () => { image.onload = image.onerror = null }
  }, [version, round])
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
    return picture ? rest : {...rest, screen: {id: device, device: devices[device].saved || devices[device].label, scroll}}
  }
  return <>
    <section aria-label={title} className="flex min-w-0 flex-col max-lg:h-(--stage-tall) max-lg:shrink-0 lg:min-h-0 max-lg:[@media(height<480px)]:h-auto max-lg:[@media(height<480px)]:flex-1">
      <div className="flex min-h-14 flex-wrap max-lg:[@media(height<480px)]:flex-nowrap max-lg:[@media(height<480px)]:py-0 items-center justify-between gap-3 border-b px-4 py-2">
        <h1 className="min-w-0 truncate font-display text-lg font-semibold">{title}</h1>
        {set.items.length > 1 && <Segmented full label="Which one" className="sm:w-auto sm:min-w-80" value={m.id} onChange={choose} items={set.parts.map(p => ({id: p.item.id, label: p.label, short: p.short}))}/>}
        {!picture && <Segmented label="Device" value={device} onChange={d => { markup.end(); setShown(null); setDevice(d) }} items={Object.entries(devices).map(([id, d]) => ({id, label: d.label, short: d.short}))}/>}
      </div>
      {trouble ? <div className="grid min-h-0 flex-1 place-items-center bg-stage p-4"><NotHere trouble={trouble} retry={() => { setTrouble(null); setRound(n => n + 1) }}/></div>
        : frame ? <ScreenStage key={version} onLoad={() => seen.report(version)} ref={stage} src={picture ? undefined : m.url} picture={picture ? m.url : undefined} title={title} device={frame} {...{markup, shown}}/> : <div className="flex-1 bg-stage"/>}
    </section>
    <ReviewPanel thumb movable onBusy={onBusy} id={m.id} draft={set.key} name={title} part={set.items.length > 1 ? set.parts.find(p => p.item === m).label : undefined}
      markup={trouble ? undefined : {...markup, begin}} items={record ? [m.id] : []} shown={shown} onShow={show} capture={capture} onAnswered={skip} skip={skip} back={back} wait={!seen.here} early={seen.early} missing={!!trouble} judge={!!record} proof={() => ({digest: record?.digest})} className="lg:border-l">
      <Facts className="text-xs text-muted-foreground" items={[folderSaid(set.folder), formatTime(m.modifiedAt, undefined, 'Changed')]}/>
    </ReviewPanel>
  </>
}

export const Mockups = whole(function Mockups({route}) {
  const {mockups, reviews, name} = useReview()
  const [query, setQuery] = useState(''), [file, setFile] = useState(route.slug), folds = useFolds('hub.mockups'), [busy, setBusy] = useState(false), below = usePanelBelow()
  // Beside the list there is room, so the newest one is there at once.
  const [roomy] = useState(() => matchMedia('(width >= 64rem)').matches)
  // The folder that was worked on last comes first.
  const folders = useMemo(() => {
    const all = new Map()
    for (const s of mockupSets(mockups)) all.set(s.folder, [...all.get(s.folder) || [], s])
    return [...all].map(([id, sets]) => ({id, title: folderSaid(id) || 'Other', sets, at: Math.max(...sets.flatMap(s => s.items.map(m => m.modifiedAt)))})).sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
  }, [mockups])
  const sets = folders.flatMap(f => f.sets), current = mockups.find(m => m.file === (file || roomy && sets[0]?.main.file)), set = current && sets.find(s => s.items.includes(current))
  const next = set && sets[sets.indexOf(set) + 1], title = set?.name
  const choose = id => { const m = mockups.find(x => x.id === id); history.replaceState(null, '', mockupHref(m.file)); setFile(m.file) }
  const go = m => { history.pushState(null, '', mockupHref(m.file)); setFile(m.file) }
  const steps = useSteps({id: set?.key, list: mockupSteps(sets, reviews), busy, go: to => {
    const m = mockups.find(x => mockupHref(x.file) === to.href)
    if (m) go(m); else open(to.href)
  }})
  useEffect(() => {
    const move = () => setFile(decodeURIComponent(location.pathname.split('/').slice(2).join('/')) || undefined)
    window.addEventListener('popstate', move)
    return () => window.removeEventListener('popstate', move)
  }, [])
  const found = s => matches([s.name, s.folder, ...s.items.map(m => m.file)], query)
  useEffect(() => { if (title) document.title = title + ' | ' + name }, [title, name])
  if (!mockups.length) return <>
    <TopBar crumbs={[['Review'], ['Mockups']]}/>
    <Empty className="flex-1"><EmptyHeader><EmptyTitle>No mockups yet</EmptyTitle>
      <EmptyDescription>Pages and pictures saved in Planning/mockups show here, on a phone or a computer.</EmptyDescription></EmptyHeader></Empty>
  </>
  const row = s => {
    const open = s.items.reduce((n, m) => n + openNotes(reviews[m.id]).length, 0), known = s.items.find(m => reviews[m.id])
    return <Item key={s.key} size="sm" asChild className={cn('flex-nowrap gap-3 rounded-md p-2 lg:-mx-2', s === set && 'bg-selected text-selected-foreground')}>
      <a href={mockupHref(s.main.file)} aria-current={s === set ? 'page' : undefined}>
        <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-md bg-stage lg:size-10">{s.main.kind === 'image' ? <img src={s.main.url} alt="" loading="lazy" className="size-full object-cover"/> : <FileCode className="size-4 text-muted-foreground"/>}</span>
        <ItemContent className="min-w-0 gap-0"><ItemTitle className="w-full truncate">{s.name}</ItemTitle>{open > 0 && <ItemDescription className="text-xs">{plural(open, 'open note')}</ItemDescription>}</ItemContent>
        {known && <ItemActions><StatusMark value={statusOf(reviews, known.id)} iconOnly/></ItemActions>}
      </a></Item>
  }
  const shown = query.trim() ? folders.map(f => ({...f, sets: f.sets.filter(found)})).filter(f => f.sets.length) : folders
  return <div className="flex min-h-0 flex-1 flex-col">
    <TopBar crumbs={[['Review'], ['Mockups']]}>
      <StepButtons steps={steps}/>
      {current && <Button asChild variant="ghost" className="lg:hidden"><a href="/mockups"><LayoutList/>All</a></Button>}
      {current && <Button asChild variant="outline" className="max-sm:size-11"><a href={current.url} target="_blank" rel="noopener" aria-label="Open in a new tab"><ExternalLink/><span className="max-sm:hidden">Open in a new tab</span></a></Button>}
    </TopBar>
    <div className={cn('hub-page grid min-h-0 flex-1 grid-cols-1', reviewColumns(below && current), current && 'max-lg:flex max-lg:flex-col max-lg:overflow-y-auto max-lg:[@media(height<480px)]:flex-row max-lg:[@media(height<480px)]:overflow-hidden')}>
      <nav aria-label="Mockups" data-review-list="" className={cn('flex min-h-0 min-w-0 flex-col lg:border-r', current && 'max-lg:hidden')}>
        {!current && <h1 className="sr-only">Mockups</h1>}
        <div className="border-b p-3"><SearchInput label="Search mockups" value={query} onChange={setQuery} className="sm:w-full"/></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4">
          {shown.map((f, i) => query.trim() ? <section key={f.id}><h2 className="pt-3 pb-1 font-semibold">{f.title}</h2><ItemGroup>{f.sets.map(row)}</ItemGroup></section>
            : <Fold key={f.id} as="h2" folds={folds} id={f.id} start={set ? f.sets.includes(set) : i === 0} title={f.title} count={f.sets.length}><ItemGroup className="py-2">{f.sets.map(row)}</ItemGroup></Fold>)}
          {!shown.length && <p className="py-3 text-muted-foreground">Nothing found</p>}
        </div>
      </nav>
      {current ? <Mockup key={current.id} set={set} mockup={current} title={title} choose={choose} skip={next ? () => go(next.main) : undefined} back={() => go(current)} onBusy={setBusy}/>
        : <div className="hidden place-items-center p-8 text-muted-foreground lg:col-span-2 lg:grid"><p>Choose a mockup to look at it.</p></div>}
    </div>
  </div>
})
