import {useCallback, useState} from 'react'
import {ArrowUpRight, MapPin, PenLine, Square, Undo2} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Tool, ViewerToolbar} from '@/components/controls'

export const markTools = [['pin', 'Pin', MapPin], ['box', 'Box', Square], ['arrow', 'Arrow', ArrowUpRight], ['pen', 'Pen', PenLine]]

// Marking up: one mode, its tool, and the marks waiting for a note.
export function useMarkup() {
  const [on, setOn] = useState(false), [tool, setTool] = useState('pin'), [marks, setMarks] = useState([])
  return {
    on, tool, marks, setTool,
    begin: useCallback(() => setOn(true), []),
    end: useCallback(() => { setOn(false); setMarks([]) }, []),
    add: useCallback(mark => setMarks(list => [...list, mark]), []),
    undo: useCallback(() => setMarks(list => list.slice(0, -1)), []),
  }
}

export function MarkupBar({markup, className}) {
  return <ViewerToolbar label="Marking up" className={className}>
    {markTools.map(([id, label, icon]) => <Tool key={id} label={label} icon={icon} active={markup.tool === id} onClick={() => markup.setTool(id)}/>)}
    <Tool label="Undo the last mark" icon={Undo2} disabled={!markup.marks.length} onClick={markup.undo}/>
    <Button size="sm" variant="ghost" className="max-sm:h-11" onClick={markup.end}>Cancel</Button>
  </ViewerToolbar>
}
