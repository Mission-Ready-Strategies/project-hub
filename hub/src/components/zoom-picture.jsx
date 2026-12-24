import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react'
import {Maximize, ZoomIn, ZoomOut} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Tool, ViewerToolbar} from '@/components/controls'

const most = 8, step = 1.5
// Room around the picture, so the tools above and below never cover it.
const side = 16, end = 76

// How large the picture is drawn, 1 being its real size. It starts fitted to the
// stage; `zoomTo` keeps the spot under the pointer (or the middle) where it is.
export function useZoom() {
  const area = useRef(), picture = useRef(), hold = useRef(null), now = useRef(1)
  const [natural, setNatural] = useState(null), [fit, setFit] = useState(1), [chosen, setChosen] = useState(null)
  const scale = chosen == null ? fit : Math.max(fit, chosen), zoomed = scale > fit * 1.001
  now.current = scale
  useLayoutEffect(() => {
    const element = area.current
    if (!element || !natural) return
    const measure = () => setFit(Math.max(.01, Math.min(1, (element.offsetWidth - side * 2) / natural[0], (element.offsetHeight - end * 2) / natural[1])))
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [natural])
  const zoomTo = useCallback((next, at) => {
    const stage = area.current.getBoundingClientRect(), r = picture.current.getBoundingClientRect()
    const [x, y] = at || [stage.left + stage.width / 2, stage.top + stage.height / 2]
    const part = (p, from, length) => Math.max(0, Math.min(1, (p - from) / length))
    hold.current = {x, y, across: part(x, r.left, r.width), down: part(y, r.top, r.height)}
    now.current = Math.max(fit, Math.min(most, next))
    setChosen(now.current <= fit * 1.001 ? null : now.current)
  }, [fit])
  useLayoutEffect(() => {
    const h = hold.current
    hold.current = null
    if (!h) return
    const r = picture.current.getBoundingClientRect()
    area.current.scrollLeft += r.left + h.across * r.width - h.x
    area.current.scrollTop += r.top + h.down * r.height - h.y
  }, [scale])
  // The wheel zooms. Zooming out past the fitted size leaves the wheel to the page.
  useEffect(() => {
    const element = area.current
    if (!element) return
    const wheel = e => {
      if (e.shiftKey || !e.deltaY || (e.deltaY > 0 && now.current <= fit * 1.001 && !e.ctrlKey)) return
      e.preventDefault()
      const pixels = e.deltaY * (e.deltaMode === 1 ? 32 : 1)
      zoomTo(now.current * Math.exp(-Math.max(-240, Math.min(240, pixels)) * (e.ctrlKey ? .01 : .0025)), [e.clientX, e.clientY])
    }
    element.addEventListener('wheel', wheel, {passive: false})
    return () => element.removeEventListener('wheel', wheel)
  }, [fit, zoomTo])
  return {area, picture, natural, setNatural, scale, zoomed, zoomTo,
    closer: () => zoomTo(now.current * step), further: () => zoomTo(now.current / step), whole: () => zoomTo(fit)}
}

// Answers a key press with true when it was one of the zoom's.
export function zoomKey(zoom, key) {
  if (key === '+' || key === '=') zoom.closer()
  else if (key === '-' || key === '_') zoom.further()
  else if (key === '0') zoom.whole()
  else return false
  return true
}

// A tool that can do no more says so but keeps the keyboard, so pressing one until it stops never drops the focus.
export function ZoomBar({zoom}) {
  return <ViewerToolbar label="Zoom" className="top-3 right-3 left-auto translate-x-0">
    <Tool label="Zoom out (-)" icon={ZoomOut} aria-disabled={!zoom.zoomed} className="aria-disabled:opacity-50" onClick={zoom.further}/>
    <Button size="sm" variant="ghost" className="min-w-14 px-1.5 tabular-nums max-sm:h-11" aria-label={`Zoom ${Math.round(zoom.scale * 100)} percent. Show at real size`} title="Show at real size" onClick={() => zoom.zoomTo(1)}>{Math.round(zoom.scale * 100)}%</Button>
    <Tool label="Zoom in (+)" icon={ZoomIn} aria-disabled={zoom.scale >= most} className="aria-disabled:opacity-50" onClick={zoom.closer}/>
    <Tool label="Show it all (0)" icon={Maximize} aria-disabled={!zoom.zoomed} className="aria-disabled:opacity-50" onClick={zoom.whole}/>
  </ViewerToolbar>
}

// Fitted, it can still hold the focus, so zooming out never drops it.
export function ZoomPicture({zoom, src, name}) {
  const {area, picture, natural, scale, zoomed} = zoom, drag = useRef(null)
  const down = e => {
    if (e.pointerType === 'touch' || !zoomed || e.button > 1) return
    const r = area.current.getBoundingClientRect()
    if (e.clientX > r.left + area.current.clientWidth || e.clientY > r.top + area.current.clientHeight) return // a scroll bar
    e.preventDefault()
    area.current.focus({preventScroll: true})
    area.current.setPointerCapture(e.pointerId)
    drag.current = [e.clientX, e.clientY]
  }
  const move = e => {
    if (!drag.current) return
    area.current.scrollLeft -= e.clientX - drag.current[0]
    area.current.scrollTop -= e.clientY - drag.current[1]
    drag.current = [e.clientX, e.clientY]
  }
  const stop = () => { drag.current = null }
  return <div ref={area} tabIndex={zoomed ? 0 : -1} role="group" aria-label={name + (zoomed ? ', zoomed in. Arrow keys move it' : '')}
    className={'absolute inset-0 overflow-auto outline-offset-[-3px]' + (zoomed ? ' cursor-grab active:cursor-grabbing' : '')}
    onPointerDownCapture={down} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
    onDoubleClick={e => zoom.zoomTo(zoomed ? 0 : Math.max(1, scale * 2), [e.clientX, e.clientY])}>
    <div className="grid min-h-full w-max min-w-full place-items-center" style={{padding: `${end}px ${side}px`}}>
      <div ref={picture} className="relative" style={natural ? {width: natural[0] * scale, height: natural[1] * scale} : {visibility: 'hidden'}}>
        <img src={src} alt={name} draggable={false} className="block size-full max-w-none"
          onLoad={e => zoom.setNatural([e.currentTarget.naturalWidth || 300, e.currentTarget.naturalHeight || 300])}/>
      </div>
    </div>
  </div>
}
