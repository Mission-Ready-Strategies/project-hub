import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {AudioLines, Box, Check, CircleCheck, Film, ImageIcon, Inbox, LayoutList, ListChecks, TriangleAlert, Undo2} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Collapsible} from '@/components/ui/collapsible'
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from '@/components/ui/empty'
import {Spinner} from '@/components/ui/spinner'
import {Item, ItemContent, ItemDescription, ItemGroup, ItemTitle} from '@/components/ui/item'
import {go as open} from '@/app/go'
import {TopBar} from '@/app/top-bar'
import {openNotes, statusOf, useReview} from '@/app/review'
import {Menu, Segmented, SelectionCheckbox} from '@/components/controls'
import {Facts} from '@/components/facts'
import {FoldBody, FoldTitle} from '@/components/fold'
import {ConfirmDialog} from '@/components/prompt-dialog'
import {SearchInput} from '@/components/search-input'
import {SectionHeader, Trouble} from '@/components/section'
import {READY} from '@/components/status-mark'
import {say, takeMessages, useTakeBack} from '@/features/review/answer'
import {useMarkup} from '@/features/review/markup'
import {reviewColumns, usePanelBelow} from '@/features/review/panel-place'
import {ReviewPanel} from '@/features/review/review-panel'
import {useSeen, wasSeen} from '@/features/review/seen'
import {assetSteps, StepButtons, useSteps, opener} from '@/features/review/steps'
import {formatTime, matches, number, plural} from '@/lib/format'
import {cn} from '@/lib/utils'
import {MediaStage} from './media-stage'
import {ModelStage} from './model-stage'
import {groups, reviewSets} from './queue'
import {whole} from '@/features/review/whole'

const glyphs = {model: Box, image: ImageIcon, video: Film, audio: AudioLines}
const fromAddress = () => {
  let said = location.hash.slice(1)
  try { said = decodeURIComponent(said) } catch {} // a link somebody typed, with a % that means nothing
  const [id, note] = said.split('/')
  return {id, note: Number(note) || null}
}
const href = id => '#' + encodeURIComponent(id)
// The exact files of an asset, so the Hub approves these and no newer ones.
const versions = asset => ({files: asset.files.map(f => f.version)})

// The last things the reviewer approved, newest first. The parts of one set that were approved in one go are one of them.
function lastApproved(sets, reviews, reviewer, many = 3) {
  return sets.map(set => {
    const done = set.items.map(a => ({id: a.id, revision: reviews[a.id]?.revision, at: Date.parse(reviews[a.id]?.approvedAt), ours: statusOf(reviews, a.id) === 'Approved' && reviews[a.id].approvedBy === reviewer})).filter(d => d.ours && d.at)
    const at = Math.max(...done.map(d => d.at))
    return {set, at, parts: done.filter(d => d.at > at - 6e5)}
  }).filter(l => l.parts.length).sort((a, b) => b.at - a.at).slice(0, many)
}

export function Thumbnail({asset, className}) {
  const Glyph = glyphs[asset.files[0].kind]
  return <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-md bg-stage', className)}>
    {asset.preview ? <img src={asset.preview} alt="" loading="lazy" className="size-full object-cover"/> : <Glyph className="size-4 text-muted-foreground" aria-hidden/>}
  </span>
}

function LastApproved({list}) {
  const takeBack = useTakeBack(), [busy, setBusy] = useState('')
  return <ul aria-label="Approved last" className="divide-y border-b">
    {list.map(({set, at, parts}) => <li key={set.key} className="flex items-center gap-2 py-1">
      <div className="min-w-0 flex-1"><p className="text-sm font-medium wrap-anywhere">{set.name}</p>
        <Facts className="text-xs text-muted-foreground" items={[formatTime(at), set.items.length > 1 && (parts.length === set.items.length ? 'All ' + parts.length : parts.length + ' of ' + set.items.length)]}/></div>
      <Button size="sm" variant="ghost" className="max-lg:h-11" disabled={!!busy} aria-label={'Take back ' + set.name} onClick={async () => { setBusy(set.key); await takeBack(parts, set.name); setBusy('') }}><Undo2/>Take back</Button>
    </li>)}
  </ul>
}

function Library({current, sets, query, setQuery, start, begin, next, finished, lost, className}) {
  const {reviews, reviewer, approveMany} = useReview(), takeBack = useTakeBack()
  const [picked, setPicked] = useState(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState(''), [chosenFolds, setFolds] = useState({}), [ask, setAsk] = useState(null)
  const shown = sets.filter(s => matches(s.items.flatMap(a => [a.name, a.category, a.id, a.description]), query))
  const ready = shown.filter(s => s.group === 'ready'), chosen = picked ? ready.filter(s => picked.has(s.key)) : []
  const toggle = keys => setPicked(old => { const next = new Set(old), every = keys.every(k => next.has(k)); for (const k of keys) every ? next.delete(k) : next.add(k); return next })
  // What the question names is what gets approved, also when something new comes in while it is open.
  const question = () => {
    const items = chosen.flatMap(s => s.items.filter(a => statusOf(reviews, a.id) === READY)).map(a => ({id: a.id, revision: reviews[a.id].revision, ...versions(a)}))
    const blind = chosen.filter(s => !s.items.every(a => a.files.every(f => wasSeen(f.url)))).length
    setFailed('')
    setAsk({items, many: chosen.length, blind})
  }
  async function approve({items, many}) {
    setBusy(true)
    const saved = await approveMany(items), reasons = takeMessages(), done = items.length - reasons.length
    if (!saved) setFailed('Not approved. ' + reasons.join(' '))
    // What was refused is no longer picked, so the next press does not take it along unseen.
    else {
      setPicked(reasons.length ? new Set() : null)
      if (reasons.length) setFailed(`${done} of ${items.length} are approved. Look at the others again. ${reasons.slice(0, 3).join(' ')}${reasons.length > 3 ? ` And ${reasons.length - 3} more.` : ''}`)
      else say(plural(many, 'piece') + (many === 1 ? ' is' : ' are') + ' approved', {label: 'Undo', onClick: () => takeBack(items.map(i => ({id: i.id, revision: i.revision + 1})), plural(many, 'piece'))})
    }
    setBusy(false)
  }
  const due = sets.filter(s => s.group === 'ready'), last = query || picked ? [] : lastApproved(sets, reviews, reviewer)
  return <nav aria-label="Assets" data-review-list="" className={cn('flex min-h-0 min-w-0 flex-col', className)}>
    {!current && <h1 className="sr-only">Asset review</h1>}
    {lost && <p role="status" className="flex items-center gap-2 px-3 pt-3 text-sm lg:hidden"><TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden/>That piece is no longer here.</p>}
    {!picked && !query && <div className="space-y-2 px-3 pt-3 lg:hidden"><Standing {...{due, finished, next, begin}} className="w-full"/></div>}
    <div className="flex items-center gap-2 border-b p-3">
      <SearchInput label="Search assets" value={query} onChange={setQuery} className="min-w-0 flex-1 sm:w-auto"/>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      {!shown.length && <p className="py-4 text-muted-foreground">Nothing found</p>}
      {groups.map(([group, title]) => {
        const inside = shown.filter(s => s.group === group), kinds = [...new Set(inside.map(s => s.kind))]
        return inside.length > 0 && <section key={group} className="pt-4">
          <SectionHeader title={title} count={inside.length}>{group === 'ready' && !picked && inside.length > 1 && <Button size="sm" variant="ghost" className="max-lg:h-11" onClick={() => { setFailed(''); setPicked(new Set()) }}><ListChecks/>Select</Button>}</SectionHeader>
          {group === 'approved' && <LastApproved list={last}/>}
          {kinds.map(kind => {
            const list = inside.filter(s => s.kind === kind), id = group + ' ' + kind, keys = list.map(s => s.key), on = picked && keys.filter(k => picked.has(k)).length
            const open = chosenFolds[id] ?? (!!query.trim() || start === group || list.some(s => s.key === current))
            return <Collapsible key={kind} open={open} onOpenChange={v => setFolds(old => ({...old, [id]: v}))}>
              <div className="flex items-center gap-2">
                {picked && group === 'ready' && <SelectionCheckbox label={'Everything in ' + kind} checked={on === keys.length ? true : on ? 'mixed' : false} onCheckedChange={() => toggle(keys)}/>}
                <FoldTitle as="h3" title={kind} count={list.length} className="flex-1"/>
              </div>
              <FoldBody open={open}>{open && <ItemGroup className="pb-3">
                {list.map(s => {
                  const notes = s.items.reduce((n, a) => n + openNotes(reviews[a.id]).length, 0)
                  return <div key={s.key} className="flex items-center gap-2">
                    {picked && group === 'ready' && <SelectionCheckbox label={s.name} checked={picked.has(s.key)} onCheckedChange={() => toggle([s.key])}/>}
                    <Item size="sm" asChild className={cn('min-w-0 flex-1 flex-nowrap gap-3 rounded-md p-2 lg:-mx-2', s.key === current && 'bg-selected text-selected-foreground')}>
                      <a href={href(opener(s, reviews).id)} aria-current={s.key === current ? 'true' : undefined}>
                        <Thumbnail asset={s.main} className="size-14 lg:size-10"/>
                        <ItemContent className="min-w-0 gap-0">
                          <ItemTitle className="w-full truncate">{s.name}</ItemTitle>
                          {notes > 0 && <ItemDescription className="text-xs">{plural(notes, 'open note')}</ItemDescription>}
                        </ItemContent>
                      </a>
                    </Item>
                  </div>
                })}
              </ItemGroup>}</FoldBody>
            </Collapsible>
          })}
        </section>
      })}
    </div>
    {picked && <div className="space-y-2 border-t p-3">
      {failed && <p role="alert" className="flex items-start gap-2 text-sm"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden/><span className="min-w-0 wrap-anywhere">{failed}</span></p>}
      <div className="flex gap-2">
        <Button variant="ghost" className="max-lg:h-12" onClick={() => { setFailed(''); setPicked(null) }}>Cancel</Button>
        <Button className="min-w-0 flex-1 max-lg:h-12" disabled={!chosen.length || busy} onClick={question}>{busy ? <Spinner/> : <Check/>}{!chosen.length ? 'Choose what is good' : chosen.length === 1 ? 'Good' : 'All ' + chosen.length + ' good'}</Button>
      </div>
    </div>}
    {ask && <ConfirmDialog title={`Approve ${plural(ask.many, 'piece')}?`} description={!ask.blind ? 'You looked at all of them.' : ask.blind === ask.many ? 'You have not looked at any of them on this visit.' : `You have not looked at ${ask.blind} of them on this visit.`}
      confirm={'Approve ' + ask.many} keep="Not now" variant="default" close={() => setAsk(null)} onConfirm={() => approve(ask)}/>}
  </nav>
}

// What waits, kind by kind: the first few to look at, not a wall.
function Standing({due, finished, next, begin, className}) {
  if (!due.length) return <p className="flex min-h-11 items-center gap-2 font-medium"><CircleCheck className="size-4 text-positive" aria-hidden/>Nothing waits for you</p>
  const many = due.filter(s => s.kind === next.kind).length
  return <>
    <p className="flex items-center gap-2 text-sm">{finished && finished !== next.kind ? <><CircleCheck className="size-4 shrink-0 text-positive" aria-hidden/>{finished} is done, {due.length} left</> : plural(due.length, 'piece waits', 'pieces wait') + ' for you'}</p>
    <Button className={cn('h-12', className)} onClick={begin}><Inbox/>{finished ? 'Go on with' : 'Start with'} {next.kind}, {many}</Button>
  </>
}

function Measurements({asset, info}) {
  const {unit} = useReview()
  if (!info) return null
  const over = asset.budget && info.triangles > asset.budget
  const long = n => unit !== 'meter' ? (n < 10 ? n.toFixed(1) : Math.round(n)) + ' ' + unit + 's' : n < 1 ? Math.round(n * 1000) / 10 + ' cm' : n.toFixed(2) + ' m'
  return <Facts className="text-xs text-muted-foreground tabular-nums" items={[
    asset.budget
      ? <span className={cn('inline-flex items-center gap-1', over && 'font-medium text-destructive')}>{over ? <TriangleAlert className="size-3.5" aria-hidden/> : <CircleCheck className="size-3.5 text-positive" aria-hidden/>}
        {number(info.triangles)} of {number(asset.budget)} triangles{over && ', over the budget'}</span>
      : plural(info.triangles, 'triangle'),
    plural(info.parts.length, 'part'),
    <span>{long(info.size[0])} wide, {long(info.size[1])} tall, {long(info.size[2])} deep</span>,
  ]}/>
}

function Asset({set, id, wanted, left, kinds, toKind, look, skip, answered, back, onBusy}) {
  const {reviews, name, lead} = useReview()
  const stage = useRef()
  // A set shows one of its pictures at a time, and a picture can come as several files.
  const views = set.parts.flatMap(p => p.item.files.map((file, i) => ({key: p.item.id + '/' + i, asset: p.item, file, index: i, short: p.short,
    label: [set.parts.length > 1 && p.label, p.item.files.length > 1 && file.label].filter(Boolean).join(', ')})))
  const [chosen, setChosen] = useState(null), [info, setInfo] = useState(null), [shown, setShown] = useState(null)
  const view = views.find(v => v.key === chosen && v.asset.id === id) || views.find(v => v.asset.id === id) || views[0], {asset, file, index} = view, markup = useMarkup(file.url)
  const record = reviews[asset.id], notes = record?.notes || []
  const seen = useSeen(file.url), title = useRef(), gone = useRef(false), met = useRef(new Map())
  useEffect(() => { gone.current = false; return () => { gone.current = true } }, [])
  // The keyboard goes on from the new piece's name, not from the top of the page.
  useEffect(() => { if (document.activeElement === document.body) title.current?.focus({preventScroll: true}) }, [view.key])
  // A file that was replaced while it stood here.
  useEffect(() => { if (seen.here && !met.current.has(view.key)) met.current.set(view.key, file.url) }, [seen.here, view.key])
  const replaced = met.current.has(view.key) && met.current.get(view.key) !== file.url
  // "Good" is for what stands here. The other parts go with it only once each of them was looked at.
  const waiting = set.items.filter(a => statusOf(reviews, a.id) === READY), all = a => a.files.every(f => f.url === file.url || wasSeen(f.url))
  const good = !waiting.includes(asset) ? [] : waiting.every(all) ? waiting : [asset]
  const first = waiting.includes(asset) ? views.find(v => v.asset === asset && v !== view && !wasSeen(v.file.url)) : views.find(v => waiting.includes(v.asset))
  useEffect(() => { document.title = set.name + ' | ' + name }, [set.name, name])
  const show = useCallback(note => {
    setShown(note)
    if (note) markup.end()
    const at = note?.file ? asset.files.findIndex(f => f.label === note.file) : -1
    if (at >= 0) setChosen(asset.id + '/' + at)
  }, [asset])
  // A link to one note opens it.
  useEffect(() => { const note = wanted && notes.find(n => n.number === wanted); if (note) show(note) }, [wanted])
  const change = key => { markup.end(); setShown(null); setInfo(null); setChosen(key); look(views.find(v => v.key === key).asset.id) }
  const called = i => { const p = set.parts.find(p => p.item.id === i); return set.parts.length > 1 && p ? set.name + ', ' + p.label.toLowerCase() + ',' : set.name }
  const open = i => { const v = views.find(v => v.asset.id === i); if (v && v !== view) change(v.key) }
  // One part is answered: the next part of the same set comes first.
  const onAnswered = done => {
    if (gone.current) return
    const i = views.indexOf(view), next = done && [...views.slice(i + 1), ...views.slice(0, i)].find(v => waiting.includes(v.asset) && !done.includes(v.asset.id))
    if (next) change(next.key)
    else answered?.()
  }
  const props = {ref: stage, file, name: set.name, report: seen.report, lead, markup, shown, onShow: show, before: record?.before?.[index], poster: asset.preview,
    notes: notes.filter(n => !n.file || n.file === file.label)}
  return <>
    <section aria-label={set.name} className="flex min-w-0 flex-col max-lg:h-(--stage-tall) max-lg:shrink-0 lg:min-h-0 max-lg:[@media(height<480px)]:h-auto max-lg:[@media(height<480px)]:flex-1">
      <div className="space-y-2 border-b px-4 py-2 max-lg:[@media(height<480px)]:flex max-lg:[@media(height<480px)]:items-center max-lg:[@media(height<480px)]:gap-4 max-lg:[@media(height<480px)]:space-y-0 max-lg:[@media(height<480px)]:py-0">
        <div className="flex min-h-10 min-w-0 items-center justify-between gap-4 max-lg:[@media(height<480px)]:flex-1">
          <h1 ref={title} tabIndex={-1} className="min-w-0 truncate outline-none font-display text-lg leading-tight font-semibold">{set.name}</h1>
          {left > 0 && <Menu label="Kind of asset" value={set.kind} caption={left + ' left'} onChange={toKind} items={kinds} className="shrink-0 text-sm tabular-nums max-lg:max-w-1/2"/>}
        </div>
        {views.length > 1 && <Segmented full label="Which one" className="max-lg:[@media(height<480px)]:flex-1" value={view.key} onChange={change} items={views.map(v => ({id: v.key, label: v.label, short: v.short}))}/>}
      </div>
      {file.kind === 'model' ? <ModelStage key={'model ' + set.key} {...props} onInfo={setInfo}/> : <MediaStage key={file.path} {...props}/>}
    </section>
    <ReviewPanel thumb movable onBusy={onBusy} id={asset.id} items={good.map(a => a.id)} draft={set.key} name={set.name} called={called} proof={i => versions(set.items.find(a => a.id === i))} part={views.length > 1 ? view.label : undefined}
      markup={file.kind === 'audio' || seen.trouble ? undefined : markup} shown={shown} onShow={show} onAnswered={onAnswered} onLeft={open} skip={skip} back={back}
      wait={!seen.here} early={seen.early} missing={!!seen.trouble} news={replaced && seen.here && 'A new version came in while you looked. This is the new one.'}
      first={first && {words: 'Next: ' + first.label, go: () => change(first.key)}}
      capture={() => ({file: file.label, ...stage.current?.capture()})} className="lg:border-l">
      {asset.description && <p className="text-sm">{asset.description}</p>}
      {file.kind === 'model' && <Measurements asset={asset} info={info}/>}
      <Facts className="text-xs text-muted-foreground" items={[set.kind, formatTime(asset.modifiedAt, undefined, 'Changed')]}/>
      {asset.references.length > 0 && <div>
        <h2 className="mb-1.5 text-xs font-semibold text-muted-foreground">References</h2>
        <div className="flex flex-wrap gap-2">{asset.references.map((url, i) => <a key={url} href={url} target="_blank" rel="noopener" className="block rounded-md">
          <img src={url} alt={'Reference ' + (i + 1)} loading="lazy" className="h-16 rounded-md border object-cover"/></a>)}</div>
      </div>}
    </ReviewPanel>
  </>
}

export const AssetReview = whole(function AssetReview() {
  const {assets, reviews, problems} = useReview()
  const [params] = useState(() => new URLSearchParams(location.search))
  const [{id, note}, setPlace] = useState(fromAddress)
  const [query, setQuery] = useState(() => params.get('search') || '')
  const [busy, setBusy] = useState(false), below = usePanelBelow()
  const [answered, setAnswered] = useState(null), [finished, setFinished] = useState('')
  useEffect(() => {
    const move = () => setPlace(fromAddress())
    window.addEventListener('hashchange', move)
    return () => window.removeEventListener('hashchange', move)
  }, [])
  const sets = useMemo(() => reviewSets(assets, reviews), [assets, reviews])
  const queue = sets.filter(s => s.group === 'ready')
  const at = sets.findIndex(s => s.items.some(a => a.id === id)), set = sets[at]
  const start = groups.find(([, , statuses]) => statuses?.includes(params.get('status')))?.[0] || (params.get('status') === 'Approved' ? 'approved' : null)
  // The address follows what is on the stage, so a new arrival never changes the picture under a thumb.
  const look = next => { history.replaceState(null, '', href(next)); setPlace({id: next, note: null}) }
  const go = next => { location.hash = next ? href(opener(next, reviews).id) : '' }
  // Without a name in the address the list comes first on a phone. Beside the list there is room, so the first thing that waits is there at once.
  const [roomy] = useState(() => matchMedia('(width >= 64rem)').matches)
  const landing = roomy && !id && !start && !query && !finished && queue[0]
  useEffect(() => { if (landing) look(opener(landing, reviews).id) }, [landing])
  // What waits after this one, round to the start again.
  const later = [...sets.slice(at + 1), ...sets.slice(0, Math.max(at, 0))].filter(s => s.group === 'ready')
  // After an answer it goes on by itself, unless a part of the set still waits.
  useEffect(() => {
    if (!answered) return
    setAnswered(null)
    if (set?.key !== answered.key || set.group === 'ready') return
    const next = answered.later.map(s => sets.find(x => x.key === s.key)).find(s => s?.group === 'ready')
    // A kind that is done is a place to stop: the list says what is left, and the next kind is one press away.
    const done = !queue.some(s => s.kind === set.kind)
    setFinished(done ? set.kind : '')
    go(done ? null : next)
  }, [answered])
  // The list a step goes through is the group that is open: what waits, or else what was approved.
  const steps = useSteps({id: set?.key, list: assetSteps(set ? sets.filter(s => s.group === set.group) : queue, reviews), busy,
    go: to => to.href.startsWith('/assets#') ? location.hash = to.href.slice(7) : open(to.href)})
  const kinds = [...new Set(queue.map(s => s.kind))].map(kind => ({id: kind, label: kind, count: queue.filter(s => s.kind === kind).length}))
  const warning = problems.length > 0 && <Trouble className="m-3">{problems.join('. ')}.</Trouble>
  if (!assets.length) return <>
    <TopBar crumbs={[['Review'], ['Asset review']]}/>
    {warning}
    <Empty className="flex-1"><EmptyHeader><EmptyTitle>No assets yet</EmptyTitle>
      <EmptyDescription>Put a model, picture, video or sound in its own folder under assets, with an asset.json that names it. It shows up here by itself.</EmptyDescription></EmptyHeader></Empty>
  </>
  const done = !queue.length
  return <div className="flex min-h-0 flex-1 flex-col">
    <TopBar crumbs={[['Review'], ['Asset review']]}>
      <StepButtons steps={steps}/>
      {set && <Button asChild variant="ghost" className="lg:hidden"><a href="#"><LayoutList/>All assets</a></Button>}
    </TopBar>
    {!set && warning}
    <div className={cn('hub-page grid min-h-0 flex-1 grid-cols-1', reviewColumns(below && set), set && 'max-lg:flex max-lg:flex-col max-lg:overflow-y-auto max-lg:[@media(height<480px)]:flex-row max-lg:[@media(height<480px)]:overflow-hidden')}>
      <Library {...{current: set?.key, sets, query, setQuery, start, finished, next: queue[0], begin: () => go(queue[0]), lost: !!id && !set}} className={cn('lg:border-r', set && 'max-lg:hidden')}/>
      {set ? <Asset key={set.key} {...{set, id, wanted: note, kinds, look}} left={set.group === 'ready' ? queue.filter(s => s.kind === set.kind).length : 0}
        toKind={kind => go(queue.find(s => s.kind === kind))} skip={later.length ? () => go(later[0]) : undefined}
        answered={set.group === 'ready' ? () => setAnswered({key: set.key, later}) : undefined} back={() => { location.hash = href(id) }} onBusy={setBusy}/>
        : <Empty className="max-lg:hidden lg:col-span-2"><EmptyHeader>{done ? <><EmptyMedia><CircleCheck className="size-6 text-positive"/></EmptyMedia><EmptyTitle>Nothing waits for you</EmptyTitle></>
          : finished ? <Standing due={queue} finished={finished} next={queue[0]} begin={() => go(queue[0])}/>
          : <EmptyDescription>{id ? 'That piece is no longer here.' : 'Choose an asset to look at it.'}</EmptyDescription>}</EmptyHeader></Empty>}
    </div>
  </div>
})
