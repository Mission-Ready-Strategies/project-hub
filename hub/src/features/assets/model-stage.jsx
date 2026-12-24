import {useEffect, useImperativeHandle, useRef, useState} from 'react'
import {Eye, EyeOff, Grid3x3, History, ListTree, Pause, Play, Rotate3d, Triangle, View} from 'lucide-react'
import {useReview} from '@/app/review'
import {Button} from '@/components/ui/button'
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu'
import {Spinner} from '@/components/ui/spinner'
import {Count, Menu, NoteFlag, Tool, ViewerToolbar} from '@/components/controls'
import {MarkLayer, anchor, spaces, withMarks} from '@/features/review/marks'
import {MarkupBar} from '@/features/review/markup'
import {whyNot} from '@/features/review/seen'
import {NotHere} from './media-stage'
import {createModelViewer, viewNames} from './model-viewer'
import {shortcutTaken} from '@/lib/keys'


function Parts({parts, hidden, setHidden, viewer}) {
  const toggle = id => { const next = new Set(hidden); if (!next.delete(id)) next.add(id); setHidden(next) }
  const only = id => setHidden(hidden.size === parts.length - 1 && !hidden.has(id) ? new Set() : new Set(parts.filter(p => p.id !== id).map(p => p.id)))
  return <section aria-label="Parts" className="absolute top-2 left-2 z-10 flex max-h-3/5 w-64 max-w-[calc(100%-1rem)] flex-col rounded-md border bg-background shadow-md">
    <div className="flex items-center justify-between gap-2 border-b py-1 pr-1 pl-3">
      <h2 className="text-sm font-semibold">Parts <Count>{parts.length}</Count></h2>
      <Button size="sm" variant="ghost" disabled={!hidden.size} onClick={() => setHidden(new Set())}>Show all</Button>
    </div>
    <ul className="min-h-0 overflow-y-auto p-1">
      {parts.map(p => <li key={p.id} className="flex items-center gap-1" onPointerEnter={() => viewer.current.highlight(p.id)} onPointerLeave={() => viewer.current.highlight(null)}>
        <Tool label={(hidden.has(p.id) ? 'Show ' : 'Hide ') + p.name} icon={hidden.has(p.id) ? EyeOff : Eye} onClick={() => toggle(p.id)}/>
        <Button variant="ghost" size="sm" title="Show only this part" className="min-w-0 flex-1 justify-between gap-2 px-1.5 font-normal max-sm:h-11" onClick={() => only(p.id)}>
          <span className="truncate">{p.name}</span><Count>{p.triangles.toLocaleString('en-US')}</Count></Button>
      </li>)}
    </ul>
  </section>
}

// The 3D stage. `ref` gives the review panel what it needs: capture and show. `report` hears which model was really
// drawn, or why none was: the picture that stands here while it loads does not count.
export function ModelStage({ref, file, poster, before, notes, shown, onShow, markup, onInfo, name, report, lead}) {
  const box = useRef(), viewer = useRef(), flags = useRef(new Map())
  const [state, setState] = useState({loading: true}), [round, setRound] = useState(0), current = useRef(''), wanted = useRef(''), [turned, setTurned] = useState(false)
  const [panel, setPanel] = useState(false), [hidden, setHidden] = useState(() => new Set())
  const {unit} = useReview()
  const [wire, setWire] = useState(false), [grid, setGrid] = useState(false), [cell, setCell] = useState(null)
  const [old, setOld] = useState(false), [clip, setClip] = useState('0'), [playing, setPlaying] = useState(false)
  const url = old && before ? before : file.url, info = state.info
  const anchored = notes.filter(n => n.pin && n.state === 'Open' || n.pin && n.number === shown?.number)

  useEffect(() => {
    let v
    // Only so many 3D views fit on a phone, and some browsers have none.
    try { v = createModelViewer(box.current) } catch { return }
    viewer.current = v
    const failed = words => { setState({error: {words, again: true}}); report(wanted.current, words) }
    v.listeners.drawn = something => { if (current.current) something ? report(current.current) : failed('Nothing of this model can be seen.') }
    v.listeners.lost = () => failed('The 3D view stopped.')
    v.listeners.turned = () => setTurned(true)
    v.listeners.draw = project => {
      for (const [element, point] of flags.current) {
        const p = project(point)
        element.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`
        element.style.visibility = p.off ? 'hidden' : 'visible'
        element.dataset.behind = p.hidden
      }
    }
    return () => { v.dispose(); viewer.current = null }
  }, [round])
  useEffect(() => {
    setState(s => ({...s, loading: true, error: null}))
    setHidden(new Set())
    setPlaying(false)
    current.current = ''
    wanted.current = url
    const failed = trouble => { setState({error: trouble}); report(url, trouble.words) }
    if (!viewer.current) return failed({words: 'This device cannot show the model in 3D right now.', again: true})
    const mine = viewer.current
    let left = false
    mine.load(url, {keepView: !!state.info})
      .then(next => {
        if (!next || left) return
        if (!next.triangles) return failed({words: `This model is empty. ${lead} has to export it again.`})
        current.current = url
        setState({info: next})
        setClip('0')
        if (!old) onInfo(next)
        if (grid) setCell(mine.setGrid(true))
      })
      .catch(async e => {
        const trouble = await whyNot(url, 'model', lead)
        if (left) return
        console.warn(e)
        // The one before is only for comparing.
        if (old) setOld(false)
        else failed(trouble)
      })
    return () => { left = true }
  }, [url, round])
  useEffect(() => { if (info) viewer.current?.setHidden(hidden) }, [hidden, info])
  useEffect(() => { viewer.current?.setWireframe(wire) }, [wire, round])
  useEffect(() => { setCell(viewer.current?.setGrid(grid)) }, [grid])
  useEffect(() => { if (info?.clips.length) viewer.current?.play(Number(clip), playing) }, [clip, playing, info])
  useEffect(() => {
    if (markup.on) {
      setPlaying(false); setOld(false); onShow(null)
      // Marks only fit the side they were drawn from.
      if (markup.view) viewer.current?.setView(markup.view, true)
      else markup.setView(viewer.current?.getView())
    }
    viewer.current?.hold(markup.on)
  }, [markup.on])
  // Going to a note takes the view its writer had.
  useEffect(() => {
    if (!shown) return
    setTurned(false)
    if (shown.view) viewer.current?.setView(shown.view)
  }, [shown])
  useEffect(() => {
    const key = e => {
      if (shortcutTaken(e)) return
      const k = e.key.toLowerCase()
      if (k === 'm' && !markup.on && info) markup.begin()
      else if (k === 'escape' && markup.on) markup.end()
      else if (k === 'b' && before && !markup.on) setOld(v => !v)
      else if (k === 'p') setPanel(v => !v)
      else if (k === 'w') setWire(v => !v)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  useImperativeHandle(ref, () => ({
    capture() {
      if (!viewer.current || !info) return {}
      const v = viewer.current, {marks} = markup, canvas = v.canvas()
      const hits = marks.map(m => v.pick(anchor(m)))
      const pin = hits.find(Boolean)
      return {
        view: v.getView(), pin: pin || undefined,
        marks: marks.map((m, i) => ({...m, on: hits[i]?.part ? 'part ' + hits[i].part : undefined})),
        shot: withMarks(canvas, canvas.width, canvas.height, marks, spaces.view, getComputedStyle(box.current.parentElement).backgroundColor),
      }
    },
  }))

  const marks = markup.on ? markup.marks : shown?.marks && !turned ? shown.marks : []
  return <div className="relative min-h-0 flex-1 overflow-hidden bg-stage">
    <div ref={box} className="model-stage absolute inset-0" aria-label={'3D view of ' + name} role="img"/>
    {(markup.on || marks.length > 0) && <MarkLayer marks={marks} space={spaces.view} tool={markup.on ? markup.tool : null} onAdd={markup.add}/>}
    {!markup.on && !old && anchored.map(n => <NoteFlag key={n.number} number={n.number} active={shown?.number === n.number} label={'Note ' + n.number + ': ' + n.text}
      place={element => { if (!element) return; flags.current.set(element, n.pin.point); viewer.current?.redraw(); return () => flags.current.delete(element) }} onClick={() => onShow(shown?.number === n.number ? null : n)}/>)}
    {/* Its picture is there at once; the model that can be turned takes its place. */}
    {state.loading && (poster && !state.info ? <><img src={poster} alt="" className="absolute inset-0 size-full object-contain"/><Spinner className="absolute right-3 bottom-3 size-5"/></> : <div className="absolute inset-0 grid place-items-center"><Spinner className="size-6"/></div>)}
    {state.error && <div className="absolute inset-0 grid place-items-center bg-stage p-4"><NotHere trouble={state.error} retry={() => setRound(n => n + 1)}/></div>}
    {old && <p className="absolute top-3 left-1/2 -translate-x-1/2 rounded-md border bg-background px-3 py-1.5 text-sm shadow-md">The version that was sent back</p>}
    {panel && info && !markup.on && <Parts {...{parts: info.parts, hidden, setHidden, viewer}}/>}
    {info?.clips.length > 0 && !markup.on && <div className="absolute top-2 right-2 flex max-w-[60%] items-center gap-1 rounded-md border bg-background p-1 shadow-md">
      <Tool label={playing ? 'Pause the animation' : 'Play the animation'} icon={playing ? Pause : Play} onClick={() => setPlaying(v => !v)}/>
      {info.clips.length > 1 ? <Menu label="Animation" value={clip} onChange={setClip} items={info.clips.map(c => [c.id, c.name])}/> : <span className="truncate pr-2 text-xs">{info.clips[0].name}</span>}
    </div>}
    {markup.on ? <MarkupBar markup={markup} className="bottom-3"/> : info && <ViewerToolbar label="View" className="bottom-3">
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Look from" title="Look from" className="text-muted-foreground max-sm:size-11"><View/></Button></DropdownMenuTrigger>
        <DropdownMenuContent side="top">{Object.entries(viewNames).map(([id, label]) => <DropdownMenuItem key={id} onSelect={() => { setTurned(true); viewer.current.look(id) }}>{label}</DropdownMenuItem>)}</DropdownMenuContent>
      </DropdownMenu>
      <Tool label="Start view" icon={Rotate3d} onClick={() => { setTurned(true); viewer.current.look('corner') }}/>
      <Tool label="Parts (P)" icon={ListTree} active={panel} onClick={() => setPanel(v => !v)}/>
      <Tool label="Triangles (W)" icon={Triangle} active={wire} onClick={() => setWire(v => !v)}/>
      <Tool label={grid && cell ? 'Grid, ' + (cell < 1 && unit === 'meter' ? '10 centimeter' : cell + ' ' + unit) + ' squares' : 'Grid'} icon={Grid3x3} active={grid} onClick={() => setGrid(v => !v)}/>
      {before && <Tool label="The version before (B)" icon={History} active={old} onClick={() => { onShow(null); setOld(v => !v) }}/>}
    </ViewerToolbar>}
  </div>
}
