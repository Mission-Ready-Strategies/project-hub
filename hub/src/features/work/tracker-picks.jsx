import {useState} from 'react'
import {SelectionCheckbox} from '@/components/controls'
import {SearchInput} from '@/components/search-input'
import {StatusMark} from '@/components/status-mark'
import {useProject} from '@/app/project'
import {matches} from '@/lib/format'
import {isWork} from './progress'

const many = 8
// Choosing tasks, issues and playtests from the tracker. What is chosen stands first, what is done last.
export function TrackerPicks({id, label, value, change}) {
  const {data} = useProject(), [query, setQuery] = useState(''), [first] = useState(value)
  const all = (data?.items || []).filter(isWork), place = i => first.includes(i.id) ? 0 : i.status === 'Done' ? 2 : 1
  const shown = all.filter(i => value.includes(i.id) || matches({title: i.title, kind: i.kind}, query)).toSorted((a, b) => place(a) - place(b))
  if (!all.length) return <p id={id} className="text-sm text-muted-foreground">The tracker has no tasks, issues or playtests yet.</p>
  return <div id={id} role="group" aria-label={label} className="min-w-0 rounded-md border">
    {all.length > many && <div className="border-b p-2"><SearchInput label="Search the tracker" value={query} onChange={setQuery}/></div>}
    <ul className="max-h-40 divide-y overflow-y-auto">{shown.map(i => <li key={i.id}><label className="flex min-h-9 cursor-pointer items-center gap-2 px-2 py-1.5 text-sm max-sm:min-h-11">
      <SelectionCheckbox label={i.title} checked={value.includes(i.id)} onCheckedChange={on => change(on ? [...value, i.id] : value.filter(x => x !== i.id))}/>
      <span className="min-w-0 flex-1 wrap-anywhere">{i.title}</span><span className="inline-flex shrink-0 items-center text-xs text-muted-foreground"><StatusMark value={i.status}/></span></label></li>)}</ul>
  </div>
}
