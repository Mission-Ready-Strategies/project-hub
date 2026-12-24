import {useCallback, useRef, useState} from 'react'
import {ArrowUpRight, MapPin, PenLine, Square, Undo2, X} from 'lucide-react'
import {Tool, ViewerToolbar} from '@/components/controls'

export const markTools = [['pin', 'Pin', MapPin], ['box', 'Box', Square], ['arrow', 'Arrow', ArrowUpRight], ['pen', 'Pen', PenLine]]

// Marking up: one mode, its tool, and the marks waiting for a note. `place` names the picture they are drawn on,
// where one can be named: marks that were laid aside come back only on that one, and in 3D from the same side (`view`).
export function useMarkup(place) {
  const [on, setOn] = useState(false), [tool, setTool] = useState('pin'), [marks, setMarks] = useState([]), [view, setView] = useState(null)
  const aside = useRef(null), now = useRef()
  now.current = {on, marks, view, place}
  return {
    on, tool, marks, setTool, view, setView, place, aside,
    begin: useCallback(() => {
      const old = aside.current
      if (!now.current.on && old && place && old.place === place) { aside.current = null; setMarks(old.marks); setView(old.view) }
      setOn(true)
    }, [place]),
    end: useCallback(() => { setOn(false); setMarks([]); setView(null) }, []),
    // The note is put off, and its marks with it.
    rest: useCallback(() => {
      const {on, ...drawn} = now.current
      if (on && drawn.marks.length) aside.current = drawn
      setOn(false); setMarks([]); setView(null)
    }, []),
    add: useCallback(mark => setMarks(list => [...list, mark]), []),
    undo: useCallback(() => setMarks(list => list.slice(0, -1)), []),
  }
}

export function MarkupBar({markup, className}) {
  return <ViewerToolbar label="Marking up" className={className}>
    {markTools.map(([id, label, icon]) => <Tool key={id} label={label} icon={icon} active={markup.tool === id} onClick={() => markup.setTool(id)}/>)}
    <Tool label="Undo the last mark" icon={Undo2} disabled={!markup.marks.length} onClick={markup.undo}/>
    <Tool label="Stop drawing" icon={X} onClick={markup.end}/>
  </ViewerToolbar>
}
