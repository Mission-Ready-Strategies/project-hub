import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {AudioLines, Box, Check, ChevronLeft, CircleCheck, Film, ImageIcon, ListChecks, TriangleAlert, X} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle} from '@/components/ui/item'
import {go as visit} from '@/app/navigate'
import {TopBar} from '@/app/top-bar'
import {openNotes, statusOf, useReview} from '@/app/review'
import {Menu, Notice, Segmented, SelectionCheckbox} from '@/components/controls'
import {Facts} from '@/components/facts'
import {SearchInput} from '@/components/search-input'
import {StatusMark, reviewStatuses} from '@/components/status-mark'
import {useMarkup} from '@/features/review/markup'
import {reviewColumns, usePanelBelow} from '@/features/review/panel-place'
import {ReviewPanel} from '@/features/review/review-panel'
import {StepButtons, assetOrder, assetSteps, useSteps} from '@/features/review/steps'
import {formatTime, matches, plural} from '@/lib/format'
import {cn} from '@/lib/utils'
import {MediaStage} from './media-stage'
import {ModelStage} from './model-stage'

const all = 'all', READY = 'Ready for review'
const glyphs = {model: Box, image: ImageIcon, video: Film, audio: AudioLines}
const fromAddress = () => {
  const [id, note] = decodeURIComponent(location.hash.slice(1)).split('/')
  return {id, note: Number(note) || null}
}
const href = id => '#' + encodeURIComponent(id)
// Another asset opens in place, with the list as it is; a mockup is another page.
const go = step => {
  if (step.href.startsWith('/assets#')) location.hash = step.href.slice('/assets'.length)
  else visit(step.href)
}

export function Thumbnail({asset, className}) {
  const Glyph = glyphs[asset.files[0].kind]
  return <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-md bg-stage', className)}>
    {asset.preview ? <img src={asset.preview} alt="" loading="lazy" className="size-full object-cover"/> : <Glyph className="size-4 text-muted-foreground" aria-hidden/>}
  </span>
}

function Library({current, shown, filter, setFilter, query, setQuery, className}) {
  const {assets, reviews, approveMany} = useReview()
  const [picked, setPicked] = useState(null), [busy, setBusy] = useState(false)
  const count = status => assets.filter(a => statusOf(reviews, a.id) === status).length
  const categories = [...new Set(shown.map(a => a.category))].sort()
  const ready = shown.filter(a => statusOf(reviews, a.id) === READY)
  const chosen = picked ? ready.filter(a => picked.has(a.id)) : []
  const toggle = ids => setPicked(old => { const next = new Set(old), every = ids.every(id => next.has(id)); for (const id of ids) every ? next.delete(id) : next.add(id); return next })
  async function approve() {
    setBusy(true)
    if (await approveMany(chosen.map(a => ({id: a.id, revision: reviews[a.id].revision})))) setPicked(null)
    setBusy(false)
  }
  return <nav aria-label="Assets" data-review-list="" className={cn('flex min-h-0 min-w-0 flex-col', className)}>
    <div className="space-y-2 border-b p-3">
      <SearchInput label="Search assets" value={query} onChange={setQuery} className="sm:w-full"/>
      <div className="flex items-center gap-2">
        <Menu label="Status" value={filter} onChange={setFilter} className="flex-1"
          items={[{id: all, label: 'Every status', count: assets.length}, ...reviewStatuses.map(([id, icon]) => ({id, label: id, icon, count: count(id)})).filter(s => s.count || s.id === filter)]}/>
        {ready.length > 0 && <Button size="sm" variant="ghost" className="max-sm:h-11" onClick={() => setPicked(picked ? null : new Set())}>{picked ? <X/> : <ListChecks/>}{picked ? 'Cancel' : 'Select'}</Button>}
      </div>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto p-2">
      {!shown.length ? <p className="p-3 text-muted-foreground">No assets match.</p> : categories.map(category => {
        const inside = shown.filter(a => a.category === category), open = inside.filter(a => statusOf(reviews, a.id) === READY).map(a => a.id)
        const on = picked && open.filter(id => picked.has(id)).length
        return <section key={category} className="mb-3">
          <div className="flex min-h-8 items-center gap-2 px-2">
            {picked && open.length > 0 && <SelectionCheckbox label={'Every ready asset in ' + category} checked={on === open.length ? true : on ? 'mixed' : false} onCheckedChange={() => toggle(open)}/>}
            <h2 className="text-xs font-semibold text-muted-foreground">{category}</h2>
          </div>
          <ItemGroup>
            {inside.map(a => {
              const status = statusOf(reviews, a.id), notes = openNotes(reviews[a.id]).length
              return <div key={a.id} className="flex items-center gap-2">
                {picked && <span className="grid w-6 shrink-0 place-items-center pl-2">{status === READY && <SelectionCheckbox label={a.name} checked={picked.has(a.id)} onCheckedChange={() => toggle([a.id])}/>}</span>}
                <Item size="sm" asChild className={cn('min-w-0 flex-1 flex-nowrap gap-3 rounded-md p-2', a.id === current && 'bg-selected text-selected-foreground')}>
                  <a href={href(a.id)} aria-current={a.id === current ? 'true' : undefined}>
                    <Thumbnail asset={a} className="size-10"/>
                    <ItemContent className="min-w-0 gap-0">
                      <ItemTitle className="w-full truncate">{a.name}</ItemTitle>
                      {notes > 0 && <ItemDescription className="text-xs">{plural(notes, 'open note')}</ItemDescription>}
                    </ItemContent>
                    <ItemActions><StatusMark value={status} list={reviewStatuses} iconOnly/></ItemActions>
                  </a>
                </Item>
              </div>
            })}
          </ItemGroup>
        </section>
      })}
    </div>
    {picked && <div className="flex items-center justify-between gap-2 border-t p-3">
      <span className="text-sm text-muted-foreground">{chosen.length} selected</span>
      <Button disabled={!chosen.length || busy} onClick={approve}><Check/>Approve selected</Button>
    </div>}
  </nav>
}

function Measurements({asset, info}) {
  const {unit} = useReview()
  if (!info) return null
  const over = asset.budget && info.triangles > asset.budget
  const long = n => unit !== 'meter' ? (n < 10 ? n.toFixed(1) : Math.round(n)) + ' ' + unit + 's' : n < 1 ? Math.round(n * 1000) / 10 + ' cm' : n.toFixed(2) + ' m'
  return <Facts className="text-xs text-muted-foreground tabular-nums" items={[
    asset.budget
      ? <span className={cn('inline-flex items-center gap-1', over && 'font-medium text-destructive')}>{over ? <TriangleAlert className="size-3.5" aria-hidden/> : <CircleCheck className="size-3.5 text-positive" aria-hidden/>}
        {info.triangles.toLocaleString('en-US')} of {asset.budget.toLocaleString('en-US')} triangles{over && ', over the budget'}</span>
      : plural(info.triangles, 'triangle'),
    plural(info.parts.length, 'part'),
    <span>{long(info.size[0])} wide, {long(info.size[1])} tall, {long(info.size[2])} deep</span>,
  ]}/>
}

function Asset({asset, wanted, next, onBusy}) {
  const {reviews, name} = useReview()
  const record = reviews[asset.id], stage = useRef(), markup = useMarkup()
  const bare = usePanelBelow() && asset.files.length === 1 && asset.files[0].kind !== 'model' // the top bar already names it
  const [index, setIndex] = useState(0), [info, setInfo] = useState(null), [shown, setShown] = useState(null)
  const file = asset.files[index] || asset.files[0], notes = record?.notes || []
  useEffect(() => { document.title = asset.name + ' | ' + name }, [asset.name, name])
  const show = useCallback(note => {
    setShown(note)
    if (note) markup.end()
    const at = note?.file ? asset.files.findIndex(f => f.label === note.file) : -1
    if (at >= 0) setIndex(at)
  }, [asset])
  // A link to one note opens it.
  useEffect(() => { const note = wanted && notes.find(n => n.number === wanted); if (note) show(note) }, [wanted])
  const change = i => { markup.end(); setShown(null); setIndex(Number(i)) }
  const props = {ref: stage, file, name: asset.name, markup, shown, onShow: show, before: record?.before?.[index],
    notes: notes.filter(n => !n.file || n.file === file.label)}
  return <>
    <section aria-label={asset.name} className="flex min-w-0 flex-col max-lg:h-(--stage-tall) max-lg:shrink-0 lg:min-h-0">
      <div className={bare ? 'sr-only' : 'flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-2'}>
        <div className="min-w-0">
          <h1 className="truncate text-lg leading-tight font-semibold">{asset.name}</h1>
          {file.kind === 'model' && <Measurements asset={asset} info={info}/>}
        </div>
        {asset.files.length > 1 && <Segmented label="File" value={String(index)} onChange={change} items={asset.files.map((f, i) => [String(i), f.label])}/>}
      </div>
      {file.kind === 'model' ? <ModelStage key="model" {...props} onInfo={setInfo}/> : <MediaStage key={file.path} {...props}/>}
    </section>
    <ReviewPanel movable onBusy={onBusy} id={asset.id} name={asset.name} markup={file.kind === 'audio' ? undefined : markup} shown={shown} onShow={show} onApproved={next}
      capture={() => ({file: file.label, ...stage.current.capture()})} className="border-t lg:border-t-0 lg:border-l">
      {asset.description && <p className="text-sm">{asset.description}</p>}
      <Facts className="text-xs text-muted-foreground" items={[<span className="font-mono wrap-anywhere">{asset.folder}</span>, formatTime(asset.modifiedAt, undefined, 'Changed')]}/>
      {asset.references.length > 0 && <div>
        <h2 className="mb-1.5 text-xs font-semibold text-muted-foreground">References</h2>
        <div className="flex flex-wrap gap-2">{asset.references.map((url, i) => <a key={url} href={url} target="_blank" rel="noopener" className="block rounded-md">
          <img src={url} alt={'Reference ' + (i + 1)} loading="lazy" className="h-16 rounded-md border object-cover"/></a>)}</div>
      </div>}
    </ReviewPanel>
  </>
}

export function AssetReview() {
  const {assets, reviews, problems} = useReview(), below = usePanelBelow()
  const [{id, note}, setPlace] = useState(fromAddress)
  const [filter, setFilter] = useState(() => new URLSearchParams(location.search).get('status') || all)
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('search') || '')
  useEffect(() => {
    const move = () => setPlace(fromAddress())
    window.addEventListener('hashchange', move)
    return () => window.removeEventListener('hashchange', move)
  }, [])
  const shown = useMemo(() => assets.filter(a => (filter === all || statusOf(reviews, a.id) === filter) && matches([a.name, a.category, a.id, a.description], query))
    .toSorted(assetOrder), [assets, reviews, filter, query])
  const asset = assets.find(a => a.id === id)
  const [busy, setBusy] = useState(false)
  const steps = useSteps({id, list: assetSteps(shown), go, busy})
  // After an approval, go straight to the next asset that waits.
  const next = () => {
    const step = steps.waiting.find(s => assets.some(a => a.id === s.id))
    if (step) steps.go(step)
  }
  const warning = problems.length > 0 && <Notice className="m-3 items-start"><TriangleAlert className="size-4 shrink-0 text-warning"/><span className="min-w-0 wrap-anywhere">{problems.join('. ')}.</span></Notice>
  if (!assets.length) return <>
    <TopBar crumbs={[['Review'], ['Asset review']]}/>
    {warning}
    <Empty className="flex-1"><EmptyHeader><EmptyTitle>No assets yet</EmptyTitle>
      <EmptyDescription>Put a model, picture, video or sound in its own folder under assets, with an asset.json that names it. It shows up here by itself, ready for review.</EmptyDescription></EmptyHeader></Empty>
  </>
  return <div className="flex min-h-0 flex-1 flex-col">
    <TopBar crumbs={asset ? [['Asset review', '/assets'], [asset.name]] : [['Review'], ['Asset review']]}>
      {asset && <Button asChild variant="ghost" size="icon" className="lg:hidden"><a href="/assets#" aria-label="Back to assets" title="Back to assets"><ChevronLeft/></a></Button>}
      <StepButtons steps={steps}/>
    </TopBar>
    {!asset && warning}
    <div className={cn('hub-page grid min-h-0 flex-1 grid-cols-1', reviewColumns(below && asset), asset && 'max-lg:flex max-lg:flex-col max-lg:overflow-y-auto')}>
      <Library {...{current: id, shown, filter, setFilter, query, setQuery}} className={cn('lg:border-r', asset && 'max-lg:hidden')}/>
      {asset ? <Asset key={asset.id} asset={asset} wanted={note} next={next} onBusy={setBusy}/>
        : <div className="hidden min-h-0 place-items-center p-8 text-center text-muted-foreground lg:col-span-2 lg:grid"><p>Choose an asset to review it.</p></div>}
    </div>
  </div>
}
