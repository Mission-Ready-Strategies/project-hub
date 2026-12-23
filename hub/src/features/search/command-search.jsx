import {useEffect, useState} from 'react'
import {Box, FileText, ListTodo, MonitorSmartphone, Ruler} from 'lucide-react'
import {CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList} from '@/components/ui/command'
import {go as visit} from '@/app/navigate'
import {pages} from '@/app/routes'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {getJson} from '@/lib/api'

// Every word has to be there. What starts closer to the front comes first.
function rank(value, query) {
  const text = value.toLowerCase(), places = query.toLowerCase().split(/\s+/).filter(Boolean).map(word => text.indexOf(word))
  return places.includes(-1) ? 0 : 1 / (1 + Math.max(0, ...places))
}

function Result({icon: Icon, value, label, detail, onSelect}) {
  return <CommandItem value={value} onSelect={onSelect}><Icon/><span className="truncate">{label}</span>{detail && <span className="ml-auto text-xs text-muted-foreground">{detail}</span>}</CommandItem>
}

export function CommandSearch({open, onOpenChange}) {
  const [query, setQuery] = useState(''), [rules, setRules] = useState([])
  const {data, edit} = useProject(), {assets, mockups, reviews} = useReview()
  useEffect(() => { if (open) getJson('/api/rules').then(r => setRules(r.rules)).catch(() => {}) }, [open])
  const go = url => () => { onOpenChange(false); visit(url) }
  return <CommandDialog filter={rank} open={open} onOpenChange={onOpenChange} title="Search the hub" description="Find a page, asset, mockup, work item, rule or document">
    <CommandInput value={query} onValueChange={setQuery} name="search" aria-label="Search the hub" placeholder="Search the hub"/>
    <CommandList>
      <CommandEmpty>No results found.</CommandEmpty>
      <CommandGroup heading="Pages">{pages.map(([key, name, Icon]) => <Result key={key} icon={Icon} value={name + ' page'} label={name} onSelect={go('/' + key)}/>)}</CommandGroup>
      {assets.length > 0 && <CommandGroup heading="Assets">{assets.map(a => <Result key={a.id} icon={Box} value={a.name + ' ' + a.category + ' asset ' + a.id} label={a.name} detail={reviews[a.id]?.status} onSelect={go('/assets#' + a.id)}/>)}</CommandGroup>}
      <CommandGroup heading="Mockups">{mockups.map(m => <Result key={m.id} icon={MonitorSmartphone} value={m.name + ' ' + m.id} label={m.name} detail={reviews[m.id]?.status} onSelect={go('/mockups/' + m.file)}/>)}</CommandGroup>
      {data && <CommandGroup heading="Work">{data.items.map(i => <Result key={i.id} icon={ListTodo} value={i.title + ' ' + i.kind + ' ' + i.id + ' ' + (i.notes || '')} label={i.title} detail={i.kind} onSelect={() => { onOpenChange(false); edit('items', i) }}/>)}</CommandGroup>}
      {rules.length > 0 && <CommandGroup heading="Rules">{rules.map(r => <Result key={r.number} icon={Ruler} value={'R' + r.number + ' ' + r.title + ' ' + r.body} label={'R' + r.number + '. ' + r.title} onSelect={go('/rules#r' + r.number)}/>)}</CommandGroup>}
      {data && <CommandGroup heading="Documents">{data.documents.map(d => <Result key={d.id} icon={FileText} value={d.title + ' document ' + d.id} label={d.title} onSelect={go('/documents/' + d.id)}/>)}</CommandGroup>}
    </CommandList>
  </CommandDialog>
}
