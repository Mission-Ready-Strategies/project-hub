import {useCallback, useEffect, useRef, useState} from 'react'
import {ChevronLeft, ChevronRight, Maximize, PencilRuler, RotateCcw} from 'lucide-react'
import {TopBar} from '@/app/top-bar'
import {openNotes, useReview} from '@/app/review'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {Input} from '@/components/ui/input'
import {Segmented, Slider, Switch, Tabs, TabsContent, TabsList, Tiles} from '@/components/controls'
import {Fold} from '@/components/fold'
import {PageState} from '@/components/page-state'
import {useMarkup} from '@/features/review/markup'
import {ReviewPanel} from '@/features/review/review-panel'
import {ScreenStage} from '@/features/review/screen-stage'
import {useFolds} from '@/hooks/use-folds'
import {getJson} from '@/lib/api'
import {useChanged} from './changed'
import {shortcutTaken} from '@/lib/keys'

const store = 'hub.playground', id = 'ui-playground'
const saved = () => { try { return JSON.parse(localStorage.getItem(store)) || {} } catch { return {} } }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Keep only what the kit knows: a control that was removed, or a screen that was renamed, falls back.
function clean(value, s) {
  const state = {...s.defaults}
  for (const key of Object.keys(state)) if (value?.[key] !== undefined && typeof value[key] === typeof state[key]) state[key] = value[key]
  if (!s.devices[state.device]) state.device = Object.keys(s.devices)[0]
  if (!s.screens.some(x => x.id === state.screen)) state.screen = s.screens[0].id
  if (s.backgrounds.length && !s.backgrounds.some(b => b.id === state.background)) state.background = s.backgrounds[0].id
  return state
}

// One short word for each size, so all of them fit side by side on a phone.
function sizes(devices) {
  const list = Object.entries(devices).map(([id, d]) => ({id, label: d.label + ', ' + d.width + ' × ' + d.height, long: Math.max(d.width, d.height), upright: d.height > d.width}))
  const phones = list.filter(d => d.long < 1000 && !d.upright), widest = Math.max(...phones.map(d => d.long))
  const word = d => d.long >= 1400 ? 'Computer' : d.long >= 1000 ? 'Tablet' : d.upright ? 'Upright' : phones.length > 1 && d.long < widest ? 'Small' : 'Phone'
  const names = list.map(word)
  return list.map((d, i) => ({id: d.id, label: names.filter(n => n === names[i]).length > 1 ? d.label : names[i]}))
}

function Labeled({label, htmlFor, children}) {
  return <div className="flex min-w-0 flex-col gap-1.5"><label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>{children}</div>
}

// One control from Design/ui/settings.json.
function Control({control: c, value, set}) {
  const field = 'state-' + c.id
  if (c.type === 'slider') return <Labeled label={c.label}><Slider label={c.label} unit={c.unit} min={c.min ?? 0} max={c.max ?? 100} step={c.step ?? 1} value={value} onChange={set}/></Labeled>
  if (c.type === 'switch') return <div className="flex min-h-11 items-center justify-between gap-3"><label htmlFor={field} className="text-sm font-medium">{c.label}</label><Switch id={field} checked={value} onCheckedChange={set}/></div>
  if (c.type === 'choice') return <Labeled label={c.label}><Segmented full label={c.label} value={value} onChange={set} items={c.options}/></Labeled>
  if (c.type === 'text') return <Labeled label={c.label} htmlFor={field}><Input id={field} maxLength={c.max ?? 120} value={value} onChange={e => set(e.target.value)}/></Labeled>
  return <Labeled label={c.label} htmlFor={field}><Input id={field} type="number" inputMode="decimal" min={c.min} max={c.max} step={c.step ?? 1} value={value}
    onChange={e => { const n = e.target.valueAsNumber; if (Number.isFinite(n)) set(Math.max(c.min ?? -Infinity, Math.min(c.max ?? Infinity, n))) }}/></Labeled>
}

function Player({info}) {
  const s = info.settings, {reviews} = useReview()
  const [stored] = useState(saved)
  const [state, setState] = useState(() => clean(stored.state, s))
  const [versions, setVersions] = useState(() => (stored.versions || []).map(v => ({...v, state: clean(v.state, s)})))
  const [label, setLabel] = useState(''), [taken, setTaken] = useState(false)
  const [full, setFull] = useState(false), [ready, setReady] = useState(false), [broken, setBroken] = useState(false)
  const [tab, setTab] = useState(location.hash ? 'notes' : 'screen'), [shown, setShown] = useState(null)
  const frame = useRef(), stage = useRef(), latest = useRef(state), markup = useMarkup()
  latest.current = state
  const device = s.devices[state.device], screen = s.screens.find(x => x.id === state.screen), at = s.screens.indexOf(screen)
  const background = s.backgrounds.find(b => b.id === state.background), notes = reviews[id]?.notes || []
  const api = () => frame.current?.contentWindow?.playground
  const version = versions.find(v => same(v.state, state))
  const {changed, fresh} = useChanged(info), folds = useFolds('hub.playground.folds')
  // `lost` is the screen the kit could not draw. `heard` is the last screen the kit itself said it shows, null until it answers.
  const [lost, setLost] = useState(null), heard = useRef(null), speaks = useRef(false), wait = useRef(), touched = useRef(false)
  const cannot = lost === state.screen

  useEffect(() => { try { localStorage.setItem(store, JSON.stringify({state, versions})) } catch {} }, [state, versions])
  // The kit tells the hub when someone taps to another screen inside it.
  useEffect(() => {
    const receive = e => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data?.source !== (s.source || 'hub-playground')) return
      heard.current = e.data.state?.screen
      speaks.current = true
      setLost(now => now === heard.current ? null : now)
      // A screen that is not on the list keeps the name it had.
      setState(now => clean({...now, ...e.data.state, device: now.device, screen: s.screens.some(x => x.id === heard.current) ? heard.current : now.screen}, s))
    }
    window.addEventListener('message', receive)
    return () => { window.removeEventListener('message', receive); clearTimeout(wait.current) }
  }, [s])
  useEffect(() => { if (cannot) { markup.end(); setFull(false) } }, [cannot])
  // Somebody is at work here, so nothing may move the page to another screen any more.
  const touch = () => { touched.current = true }
  useEffect(() => {
    for (const name of ['pointerdown', 'keydown']) window.addEventListener(name, touch, true)
    return () => { for (const name of ['pointerdown', 'keydown']) window.removeEventListener(name, touch, true) }
  }, [])
  // Ask the kit for a screen and hear whether it came. The kit throws when a screen breaks, and says nothing when it does
  // not know one; the picture before would then pass for this one.
  function ask(screen, call) {
    const kit = api(), fail = () => setLost(screen)
    if (!kit) return
    clearTimeout(wait.current)
    heard.current = null
    wait.current = setTimeout(() => { if (speaks.current && heard.current !== screen) fail() }, 1000)
    try { Promise.resolve(call(kit)).catch(fail) } catch { fail() }
  }
  function load() {
    const kit = api()
    setBroken(!kit)
    if (kit) for (const name of ['pointerdown', 'keydown']) frame.current.contentWindow.addEventListener(name, touch, true)
    ask(latest.current.screen, kit => kit.restore(withBackground(latest.current)))
    setReady(true)
  }
  const withBackground = next => { const b = s.backgrounds.find(x => x.id === next.background); return {...next, backdrop: b ? {url: b.url, color: b.color} : null} }
  const restore = useCallback(next => { const target = clean(next, s); touch(); setState(target); ask(target.screen, kit => kit.restore(withBackground(target))) }, [s])
  const change = patch => {
    setShown(null)
    // Marks belong to the picture they were made on. They do not move along to another one.
    if (markup.marks.length && ('screen' in patch || 'device' in patch)) { markup.end(); markup.begin() }
    const next = {...state, ...patch}
    setState(next)
    ask(next.screen, kit => 'background' in patch ? kit.restore(withBackground(next)) : 'screen' in patch ? kit.go(patch.screen) : kit.edit(patch))
  }
  const move = by => change({screen: s.screens[(at + by + s.screens.length) % s.screens.length].id})

  // A note goes back to the screen, device and numbers its writer saw.
  const show = useCallback(note => {
    markup.end()
    setShown(note)
    if (note?.screen?.state) restore(note.screen.state)
  }, [restore])
  useEffect(() => { if (ready && location.hash) { const note = notes.find(n => n.number === Number(location.hash.slice(1))); if (note) show(note) } }, [ready])
  // Something changed since the last visit: that is the screen to look at. Finding it takes a while, so whoever began
  // something meanwhile stays where they are and finds it under "Changed last".
  useEffect(() => { if (fresh && ready && !location.hash && !touched.current && !markup.on) change({screen: changed[0]}) }, [fresh, ready])
  const begin = () => { if (cannot || broken) return; touch(); setShown(null); setTab('notes'); markup.begin() }
  useEffect(() => {
    const key = e => {
      if (e.key === 'Escape') { if (markup.on) markup.end(); else if (full) setFull(false); return }
      if (full || shortcutTaken(e)) return
      if (e.key.toLowerCase() === 'm' && !markup.on) { e.preventDefault(); begin() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function keep(e) {
    e.preventDefault()
    const name = label.trim()
    if (versions.some(v => v.name === name)) return setTaken(true)
    setVersions([{name, state}, ...versions])
    setLabel('')
    setTaken(false)
  }
  async function capture() {
    if (cannot || broken) return {screen: {label: screen.label, device: device.label, state}}
    const {marks, shot} = await stage.current.capture()
    return {marks, shot, screen: {label: screen.label, device: device.label, state}}
  }
  const screens = list => <Tiles label="Screens" layout="list" value={state.screen} onChange={v => change({screen: v})} items={list.map(x => ({id: x.id, label: x.label}))}/>
  const groups = [...new Set(s.screens.map(x => x.group || 'Screens'))]
  return <>
    <TopBar crumbs={[['Review'], ['UI playground']]}>
      <Button variant="outline" aria-label="Full screen" disabled={cannot || broken} className="max-sm:size-11" onClick={() => { markup.end(); setFull(true) }}><Maximize/><span className="max-lg:sr-only">Full screen</span></Button>
    </TopBar>
    <div className="hub-page relative flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto lg:flex-row">
      <h1 className="sr-only">UI playground</h1>
      {/* On a phone the stage is as tall as the screen on it, so the controls follow right under it. */}
      <div className="flex min-h-0 min-w-0 flex-col max-lg:shrink-0 lg:flex-1">
      <div className="relative flex min-h-0 flex-col max-lg:h-(--screen-room) lg:flex-1" style={{'--screen-room': `calc(min(60dvh, 100vw * ${device.height / device.width}) + ${markup.on ? '5rem' : '0px'})`}}>
        <div className="contents" inert={cannot || broken}><ScreenStage ref={stage} frame={frame} src={info.url} title={screen.label + ' on ' + device.label} device={device} {...{markup, shown, full}} onLoad={load} onExit={() => setFull(false)}/></div>
        {(cannot || broken) && <div role="alert" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-stage p-6 text-center">
          <p className="font-medium">{broken ? 'The screens could not load' : 'This screen cannot be drawn'}</p>
          <Button variant="outline" className="max-sm:h-11 dark:bg-background" onClick={() => { setLost(null); frame.current.contentWindow.location.reload() }}><RotateCcw/>Try again</Button>
        </div>}
      </div>
        {!broken && <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-t px-2 py-1.5">
          <Segmented full label="Size" className="sm:w-auto sm:min-w-90" value={state.device} onChange={v => change({device: v})} items={sizes(s.devices)}/>
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <Button variant="ghost" size="icon" className="max-sm:size-11" aria-label="Previous screen" onClick={() => move(-1)}><ChevronLeft/></Button>
            <span className="min-w-0 max-sm:flex-1 max-sm:text-center"><span className="block truncate text-sm leading-tight font-medium">{screen.label}</span>
              <span className="block text-xs text-muted-foreground tabular-nums">{at + 1} of {s.screens.length}</span></span>
            <Button variant="ghost" size="icon" className="max-sm:size-11" aria-label="Next screen" onClick={() => move(1)}><ChevronRight/></Button>
          </div>
          {!markup.on && !cannot && <Button variant="outline" size="sm" className="max-sm:h-11" onClick={begin}><PencilRuler/>Mark it up</Button>}
        </div>}
      </div>
      <Tabs value={broken ? 'notes' : tab} onValueChange={setTab} className="min-h-0 shrink-0 border-t lg:w-88 lg:border-t-0 lg:border-l">
        {!broken && <div className="border-b p-3"><TabsList full label="Playground" items={[{id: 'screen', label: 'Screens'}, {id: 'state', label: 'Numbers'}, {id: 'versions', label: 'Versions'}, {id: 'notes', label: 'Notes', count: openNotes(reviews[id]).length || null}]}/></div>}
        <TabsContent value="screen" className="space-y-5 p-4 lg:overflow-y-auto">
          {changed.length > 0 && <section><h2 className="mb-1.5 text-sm font-medium">Changed last</h2>{screens(changed.map(x => s.screens.find(y => y.id === x)).filter(Boolean))}</section>}
          <div>{groups.map(group => { const list = s.screens.filter(x => (x.group || 'Screens') === group), here = list.includes(screen)
            return <Fold key={group} as="h2" folds={folds} id={group} start={here} title={group} count={list.length}><div className="py-2">{screens(list)}</div></Fold> })}</div>
          {s.backgrounds.length > 1 && <section><h2 className="mb-1.5 text-sm font-medium">Background</h2>
            <Tiles label="Background" value={state.background} onChange={v => change({background: v})} items={s.backgrounds.map(b => ({id: b.id, label: b.label, image: b.url,
              preview: b.url ? undefined : <span className="h-16 w-full rounded-md border" style={{background: b.color}}/>}))}/>
            {background?.credit && <p className="mt-1.5 text-xs text-muted-foreground">{background.credit}</p>}</section>}
        </TabsContent>
        <TabsContent value="state" className="space-y-4 p-4 lg:overflow-y-auto">
          {s.controls.map(c => <Control key={c.id} control={c} value={state[c.id]} set={v => change({[c.id]: v})}/>)}
          {s.events.length > 0 && <section><h2 className="mb-1.5 text-sm font-medium">Make it happen</h2>
            <div className="flex flex-wrap gap-2">{s.events.map(e => <Button key={e.id} variant="outline" size="sm" className="max-sm:h-11" onClick={() => { try { api()?.activate(e.id) } catch {} }}>{e.label}</Button>)}</div></section>}
          <Button variant="ghost" size="sm" className="-ml-2.5 max-sm:h-11" onClick={() => { setShown(null); restore({...s.defaults, device: state.device, screen: state.screen, background: state.background}) }}><RotateCcw/>Reset the numbers</Button>
        </TabsContent>
        <TabsContent value="versions" className="space-y-4 p-4 lg:overflow-y-auto">
          <form onSubmit={keep} className="space-y-1.5">
            <label htmlFor="version" className="text-sm font-medium">Save this screen and its numbers as</label>
            <div className="flex gap-2"><Input id="version" maxLength={60} value={label} onChange={e => { setLabel(e.target.value); setTaken(false) }}/><Button type="submit" variant="outline" disabled={!label.trim()}>Save</Button></div>
            {taken && <p role="alert" className="text-sm text-destructive">That name is taken.</p>}
          </form>
          {versions.length ? <Tiles label="Saved versions" layout="list" value={version?.name} onChange={name => { setShown(null); restore(versions.find(v => v.name === name).state) }}
            items={versions.map(v => ({id: v.name, label: v.name, detail: s.screens.find(x => x.id === v.state.screen)?.label + ' on ' + s.devices[v.state.device].label}))}/>
            : <p className="text-sm text-muted-foreground">Versions stay in this browser, so you can go back and compare.</p>}
          {version && <Button variant="ghost" size="sm" className="-ml-2.5 max-sm:h-11" onClick={() => setVersions(versions.filter(v => v !== version))}>Remove "{version.name}"</Button>}
        </TabsContent>
        <TabsContent value="notes" className="flex flex-col"><ReviewPanel id={id} name="UI playground" markup={cannot || broken ? undefined : {...markup, begin}} shown={shown} onShow={show} capture={capture} wait={cannot || broken} className="flex-1"/></TabsContent>
      </Tabs>
    </div>
  </>
}

export function Playground() {
  const [info, setInfo] = useState(null), [error, setError] = useState('')
  useEffect(() => { getJson('/api/playground').then(setInfo).catch(e => setError(e.message)) }, [])
  if (info?.settings) return <Player info={info}/>
  return <>
    <TopBar crumbs={[['Review'], ['UI playground']]}/>
    <PageState data={info} error={error} label="the UI playground">
      <Empty className="flex-1"><EmptyHeader><EmptyTitle>No screens yet</EmptyTitle>
      <EmptyDescription>Put your interface in Design/ui as index.html, with a settings.json that names its screens, devices and numbers.</EmptyDescription></EmptyHeader></Empty>
    </PageState>
  </>
}
