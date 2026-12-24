import {useImperativeHandle, useLayoutEffect, useRef, useState} from 'react'
import {Minimize} from 'lucide-react'
import {domToCanvas} from 'modern-screenshot'
import {Button} from '@/components/ui/button'
import {cn} from '@/lib/utils'
import {MarkLayer, anchor, spaces, withMarks} from './marks'
import {MarkupBar} from './markup'

// What sits under a mark, in words an agent can find in the code.
function describe(element) {
  if (!element || /^(html|body)$/i.test(element.tagName)) return undefined
  const classes = [...element.classList].slice(0, 3).map(c => '.' + c).join('')
  const words = (element.getAttribute('aria-label') || element.textContent || element.getAttribute('alt') || '').replace(/\s+/g, ' ').trim().slice(0, 60)
  return element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + classes + (words ? ' "' + words + '"' : '')
}
const within = (ms, work) => Promise.race([work, new Promise((_, no) => setTimeout(() => no(Error('too slow')), ms))])

// A page or picture at its real size, scaled to fit the room, in its device.
// Marks lie on the screen itself, so they hold at any size.
export function ScreenStage({ref, frame, src, picture, title, device, markup, shown, onLoad, onError, full, onExit}) {
  const box = useRef(), area = useRef(), own = useRef(), iframe = frame || own, image = useRef()
  const [scale, setScale] = useState(0)
  const {width, height} = device, edge = device.frame === 'phone' ? 14 : device.frame ? 10 : 0
  const outer = [width + edge * 2, height + edge * 2]
  useLayoutEffect(() => {
    const element = area.current, room = full || !device.frame ? 0 : 32
    const fit = () => setScale(Math.max(.05, Math.min(full ? 4 : 1, (element.clientWidth - room) / outer[0], (element.clientHeight - room) / outer[1])))
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    fit()
    return () => observer.disconnect()
  }, [outer[0], outer[1], full])
  // Full screen: nothing behind it can be reached.
  useLayoutEffect(() => {
    if (!full) return
    const behind = []
    for (let el = box.current; el && el !== document.body; el = el.parentElement)
      for (const sibling of el.parentElement.children) if (sibling !== el && !sibling.inert) { sibling.inert = true; behind.push(sibling) }
    return () => behind.forEach(el => { el.inert = false })
  }, [full])

  useImperativeHandle(ref, () => ({
    async capture() {
      const {marks} = markup
      if (picture) return marks.length ? {marks, shot: withMarks(image.current, image.current.naturalWidth, image.current.naturalHeight, marks, spaces.unit, 'white')} : {}
      const win = iframe.current.contentWindow, doc = win.document
      const found = marks.map(m => { const [x, y] = anchor(m); return {...m, on: describe(doc.elementFromPoint(x * width, y * height))} })
      let canvas = null
      try {
        canvas = await within(8000, domToCanvas(doc.documentElement, {width, height, scale: Math.min(2, 1600 / Math.max(width, height)), style: {transform: `translate(${-win.scrollX}px, ${-win.scrollY}px)`, transformOrigin: 'top left'}}))
      } catch (e) { console.warn('The screen could not be drawn, so the note keeps the marks only.', e) }
      return {marks: found, scroll: win.scrollX || win.scrollY ? [Math.round(win.scrollX), Math.round(win.scrollY)] : undefined,
        shot: canvas || marks.length ? withMarks(canvas, width * 2, height * 2, marks, spaces.unit, 'white') : undefined}
    },
    scroll([x, y]) { iframe.current?.contentWindow.scrollTo(x, y) },
  }))

  const marks = markup.on ? markup.marks : shown?.marks || []
  return <div ref={box} role={full ? 'dialog' : undefined} aria-modal={full || undefined} aria-label={full ? title : undefined}
    className={cn('overflow-clip bg-stage', full ? 'fixed z-50' : 'relative min-h-0 min-w-0 flex-1')}
    style={full ? {inset: 'var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left)'} : undefined}>
    {/* The drawing tools get their own strip, so they never cover the screen. */}
    <div ref={area} className={cn('absolute inset-0', markup.on && 'bottom-14')}>
    <div className={cn('screen-frame absolute top-1/2 left-1/2 origin-center', edge > 0 && 'bg-device shadow-xl')}
      style={{width: outer[0], height: outer[1], padding: edge, borderRadius: device.frame === 'phone' ? 46 : edge, transform: `translate(-50%, -50%) scale(${scale})`}}>
      <div className="relative size-full overflow-hidden" style={{borderRadius: device.frame === 'phone' ? 34 : 0}}>
        {picture ? <img ref={image} src={picture} alt={title} onLoad={onLoad} onError={onError} className="size-full"/>
          : <iframe ref={iframe} title={title} src={src} onLoad={onLoad} width={width} height={height}/>}
      </div>
    </div>
    {/* The marks are drawn at the size on the stage, not scaled with the screen. */}
    {scale > 0 && (markup.on || marks.length > 0) && <div className="absolute top-1/2 left-1/2 -translate-1/2" style={{width: width * scale, height: height * scale}}>
      <MarkLayer marks={marks} space={spaces.unit} tool={markup.on ? markup.tool : null} onAdd={markup.add}/></div>}
    </div>
    {markup.on && <MarkupBar markup={markup} className="bottom-3"/>}
    {full && <Button className="absolute top-2 left-2 size-12" aria-label="Exit full screen" variant="outline" onClick={onExit}><Minimize/></Button>}
  </div>
}
