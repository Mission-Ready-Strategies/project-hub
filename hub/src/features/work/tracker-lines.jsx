import {Button} from '@/components/ui/button'
import {StatusMark} from '@/components/status-mark'
import {useProject} from '@/app/project'

// The tasks, issues and playtests something is made of, each as the tracker has it right now.
export function TrackerLines({items, of}) {
  const {data, edit} = useProject()
  if (!items.length) return null
  return <ul aria-label={'Tracker items of ' + of} className="mt-1.5 border-l pl-3">{items.map(i => i.status ? <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
    <Button variant="ghost" size="sm" className="h-auto min-w-0 shrink justify-start px-1 py-1 text-left font-normal text-muted-foreground whitespace-normal wrap-anywhere max-sm:min-h-11" onClick={() => edit('items', data.items.find(x => x.id === i.id))}>{i.title}</Button>
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">{i.kind}: <StatusMark value={i.status}/></span>
  </li> : <li key={i.id} className="py-1 pl-1 text-sm text-muted-foreground">{i.id}: not in the tracker any more</li>)}</ul>
}
