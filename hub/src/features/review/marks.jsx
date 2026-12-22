import {useEffect, useRef, useState} from 'react'

// Marks are kept as plain numbers that hold at any size. `unit` counts from the
// top left corner as parts of the width and height, for pictures and screens.
// `view` counts from the middle in heights, because that is how a 3D view grows.
export const spaces = {
  unit: {to: ([x, y], w, h) => [x * w, y * h], from: ([x, y], w, h) => [x / w, y / h]},
  view: {to: ([x, y], w, h) => [w / 2 + x * h, h / 2 + y * h], from: ([x, y], w, h) => [(x - w / 2) / h, (y - h / 2) / h]},
}

// The drawing of one mark, from points in pixels.
function outline(tool, points, size = 1) {
  const [[x, y]] = points, [ex, ey] = points.at(-1), r = 11 * size
  if (tool === 'pin') return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0M${x} ${y}h.01`
  if (tool === 'box') return `M${x} ${y}H${ex}V${ey}H${x}Z`
  if (tool === 'arrow') {
    const angle = Math.atan2(ey - y, ex - x), head = Math.min(18 * size, Math.hypot(ex - x, ey - y) * .6)
    const wing = side => `${ex - head * Math.cos(angle + side)} ${ey - head * Math.sin(angle + side)}`
    return `M${x} ${y}L${ex} ${ey}M${wing(.5)}L${ex} ${ey}L${wing(-.5)}`
  }
  return 'M' + points.map(p => p.join(' ')).join('L')
}

// The spot a mark is about: a pin, an arrow's tip, or the middle of a box or line.
export function anchor({tool, points}) {
  if (tool === 'pin') return points[0]
  if (tool === 'arrow') return points.at(-1)
  const xs = points.map(p => p[0]), ys = points.map(p => p[1])
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
}

export function paintMarks(context, marks, space, w, h) {
  const size = Math.max(1, Math.max(w, h) / 1000)
  context.lineCap = context.lineJoin = 'round'
  for (const mark of marks) {
    const path = new Path2D(outline(mark.tool, mark.points.map(p => space.to(p, w, h)), size))
    for (const [color, width] of [['white', 7], ['rgb(224 67 43)', 3]]) {
      context.strokeStyle = color
      context.lineWidth = width * size
      context.stroke(path)
    }
  }
}

// A picture with the marks on it, small enough to save beside the note.
export function withMarks(source, width, height, marks, space, background) {
  const scale = Math.min(1, 1600 / Math.max(width, height)), canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  if (background) { context.fillStyle = background; context.fillRect(0, 0, canvas.width, canvas.height) }
  if (source) context.drawImage(source, 0, 0, canvas.width, canvas.height)
  paintMarks(context, marks, space, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', .88)
}

// Lies over the stage. With `tool` set it draws; without, it only shows.
export function MarkLayer({marks, space, tool, onAdd}) {
  const box = useRef(), start = useRef(null)
  const [size, setSize] = useState([0, 0]), [draft, setDraft] = useState(null)
  useEffect(() => {
    const element = box.current
    const measure = () => setSize([element.clientWidth, element.clientHeight])
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [])
  const at = e => {
    const r = box.current.getBoundingClientRect()
    return [Math.max(0, Math.min(r.width, e.clientX - r.left)) / r.width * size[0], Math.max(0, Math.min(r.height, e.clientY - r.top)) / r.height * size[1]]
  }
  const down = e => {
    if (!tool || e.button || !e.isPrimary) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = [at(e)]
    setDraft({tool, points: tool === 'pin' ? [at(e)] : [at(e), at(e)]})
  }
  const move = e => {
    if (!start.current) return
    const p = at(e)
    if (tool === 'pen') {
      const last = start.current.at(-1)
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 3) start.current.push(p)
      setDraft({tool, points: [...start.current, p]})
    } else setDraft({tool, points: tool === 'pin' ? [p] : [start.current[0], p]})
  }
  const up = () => {
    const mark = draft
    start.current = null
    setDraft(null)
    if (!mark) return
    const xs = mark.points.map(p => p[0]), ys = mark.points.map(p => p[1])
    // A tap with the box, arrow or pen is a slip, not a mark.
    if (mark.tool !== 'pin' && Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) < 8) return
    onAdd({tool: mark.tool, points: mark.points.map(p => space.from(p, ...size))})
  }
  const paths = [...marks.map(m => outline(m.tool, m.points.map(p => space.to(p, ...size)))), ...(draft ? [outline(draft.tool, draft.points)] : [])]
  return <svg ref={box} className="marks" data-drawing={tool || undefined} style={tool ? undefined : {pointerEvents: 'none'}} role="img"
    aria-label={marks.length ? marks.length + ' marks on this view' : 'Draw on this view'}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { start.current = null; setDraft(null) }}>
    {size[0] > 0 && paths.map((d, i) => <g key={i}><path className="edge" d={d}/><path d={d}/></g>)}
  </svg>
}
