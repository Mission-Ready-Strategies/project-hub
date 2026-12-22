import {useCallback, useEffect, useRef, useState} from 'react'
import {ChevronLeft, ChevronRight, Maximize, PencilRuler, RotateCcw} from 'lucide-react'
import {TopBar} from '@/app/top-bar'
import {openNotes, useReview} from '@/app/review'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {Input} from '@/components/ui/input'
import {Menu, Notice, Segmented, Slider, Switch, Tabs, TabsContent, TabsList, Tiles} from '@/components/controls'
import {PageState} from '@/components/page-state'
import {useMarkup} from '@/features/review/markup'
import {ReviewPanel} from '@/features/review/review-panel'
import {ScreenStage} from '@/features/review/screen-stage'
import {getJson} from '@/lib/api'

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

  useEffect(() => { try { localStorage.setItem(store, JSON.stringify({state, versions})) } catch {} }, [state, versions])
  // The kit tells the hub when someone taps to another screen inside it.
  useEffect(() => {
    const receive = e => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data?.source !== (s.source || 'hub-playground')) return
      setState(now => clean({...now, ...e.data.state, device: now.device}, s))
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [s])
  function load() {
    const kit = api()
    setBroken(!kit)
    if (kit) kit.restore(withBackground(latest.current))
    setReady(true)
  }
  const withBackground = next => { const b = s.backgrounds.find(x => x.id === next.background); return {...next, backdrop: b ? {url: b.url, color: b.color} : null} }
  const restore = useCallback(next => { const target = clean(next, s); setState(target); api()?.restore(withBackground(target)) }, [s])
  const change = patch => { setShown(null); const next = {...state, ...patch}; setState(next); 'background' in patch ? api()?.restore(withBackground(next)) : 'screen' in patch ? api()?.go(patch.screen) : api()?.edit(patch) }
  const move = by => change({screen: s.screens[(at + by + s.screens.length) % s.screens.length].id})

  // A note goes back to the screen, device and numbers its writer saw.
  const show = useCallback(note => {
    markup.end()
    setShown(note)
    if (note?.screen?.state) restore(note.screen.state)
  }, [restore])
  useEffect(() => { if (ready && location.hash) { const note = notes.find(n => n.number === Number(location.hash.slice(1))); if (note) show(note) } }, [ready])
  const begin = () => { setShown(null); setTab('notes'); markup.begin() }
  useEffect(() => {
    const key = e => {
      if (e.key === 'Escape') { if (markup.on) markup.end(); else if (full) setFull(false); return }
      if (e.metaKey || e.ctrlKey || e.altKey || full || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('[role=dialog],[role=menu]')) return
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
    const {marks, shot} = await stage.current.capture()
    return {marks, shot, screen: {label: screen.label, device: device.label, state}}
  }
  const groups = [...new Set(s.screens.map(x => x.group || 'Screens'))]
  return <>
    <TopBar crumbs={[['Review'], ['UI playground']]}>
      <Button variant="outline" aria-label="Full screen" className="max-sm:size-11" onClick={() => { markup.end(); setFull(true) }}><Maximize/><span className="max-lg:sr-only">Full screen</span></Button>
    </TopBar>
    <div className="hub-page flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto lg:flex-row">
      <div className="flex min-h-0 min-w-0 flex-col max-lg:h-(--stage-short) max-lg:shrink-0 lg:flex-1">
        <ScreenStage ref={stage} frame={frame} src={info.url} title={screen.label + ' on ' + device.label} device={device} {...{markup, shown, full}} onLoad={load} onExit={() => setFull(false)}/>
        {broken && <Notice className="m-2">The kit does not set window.playground, so the controls here cannot reach it. Design/ui/README.md shows the four functions it needs.</Notice>}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t px-2 py-1">
          <div className="flex min-w-0 items-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Previous screen" onClick={() => move(-1)}><ChevronLeft/></Button>
            <span className="min-w-0 truncate text-sm font-medium">{screen.label}</span>
            <Button variant="ghost" size="icon" aria-label="Next screen" onClick={() => move(1)}><ChevronRight/></Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums max-sm:hidden">{device.width} × {device.height}</span>
            {!markup.on && <Button variant="outline" size="sm" className="max-sm:h-11" onClick={begin}><PencilRuler/>Mark it up</Button>}
          </div>
        </div>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="min-h-0 shrink-0 border-t lg:w-88 lg:border-t-0 lg:border-l">
        <div className="border-b p-3"><TabsList full label="Playground" items={[{id: 'screen', label: 'Screen'}, {id: 'state', label: 'State'}, {id: 'versions', label: 'Versions'}, {id: 'notes', label: 'Notes', count: openNotes(reviews[id]).length || null}]}/></div>
        <TabsContent value="screen" className="space-y-5 p-4 lg:overflow-y-auto">
          <Labeled label="Device" htmlFor="device"><Menu id="device" className="w-full" label="Device" value={state.device} onChange={v => change({device: v})}
            items={Object.entries(s.devices).map(([key, d]) => [key, d.label + ', ' + d.width + ' × ' + d.height])}/></Labeled>
          {groups.map(group => <section key={group}><h2 className="mb-1.5 text-sm font-medium">{group}</h2>
            <Tiles label={group} layout="list" value={state.screen} onChange={v => change({screen: v})} items={s.screens.filter(x => (x.group || 'Screens') === group).map(x => ({id: x.id, label: x.label}))}/></section>)}
          {s.backgrounds.length > 1 && <section><h2 className="mb-1.5 text-sm font-medium">Background</h2>
            <Tiles label="Background" value={state.background} onChange={v => change({background: v})} items={s.backgrounds.map(b => ({id: b.id, label: b.label, image: b.url,
              preview: b.url ? undefined : <span className="h-16 w-full rounded-md border" style={{background: b.color}}/>}))}/>
            {background?.credit && <p className="mt-1.5 text-xs text-muted-foreground">{background.credit}</p>}</section>}
        </TabsContent>
        <TabsContent value="state" className="space-y-4 p-4 lg:overflow-y-auto">
          {s.controls.map(c => <Control key={c.id} control={c} value={state[c.id]} set={v => change({[c.id]: v})}/>)}
          {s.events.length > 0 && <section><h2 className="mb-1.5 text-sm font-medium">Make it happen</h2>
            <div className="flex flex-wrap gap-2">{s.events.map(e => <Button key={e.id} variant="outline" size="sm" className="max-sm:h-11" onClick={() => api()?.activate(e.id)}>{e.label}</Button>)}</div></section>}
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
        <TabsContent value="notes" className="flex flex-col"><ReviewPanel id={id} name="UI playground" markup={{...markup, begin}} shown={shown} onShow={show} capture={capture} className="flex-1"/></TabsContent>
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
      <Empty className="flex-1"><EmptyHeader><EmptyTitle>No kit yet</EmptyTitle>
        <EmptyDescription>Put your interface in Design/ui as index.html, with a settings.json that names its screens, devices and numbers.</EmptyDescription></EmptyHeader></Empty>
    </PageState>
  </>
}
