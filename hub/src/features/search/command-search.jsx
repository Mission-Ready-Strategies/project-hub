import {useEffect, useState} from 'react'
import {Bot, Box, ExternalLink, FileText, Flag, ListTodo, MonitorSmartphone, PackageCheck, Ruler, Target} from 'lucide-react'
import {CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList} from '@/components/ui/command'
import {StatusMark} from '@/components/status-mark'
import {go} from '@/app/go'
import {pages, words} from '@/app/routes'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {askTexts, getJson} from '@/lib/api'
import {addressOf} from '@/features/documents/shelves'
import {useFound} from '@/features/documents/use-found'
import {formatTime} from '@/lib/format'
import {around, best, wordsOf} from './find'

const few = 5
const KEY = 'hub.search.recent'
const recall = () => { try { const kept = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(kept) ? kept : [] } catch { return [] } }
const remember = id => { try { localStorage.setItem(KEY, JSON.stringify([id, ...recall().filter(k => k !== id)].slice(0, few))) } catch {} }
const icons = {Goal: Target, Milestone: Flag}
const openFirst = {'In progress': .6, Blocked: .6, Queued: .3}

function Result({id, icon: Icon, title, said, detail, onSelect}) {
  return <CommandItem value={id} onSelect={onSelect} className="items-start gap-3">
    <Icon className="mt-0.5"/>
    <span className="min-w-0 flex-1"><span className="block wrap-anywhere">{title}</span>{said && <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground wrap-anywhere">{said}</span>}</span>
    {detail && <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">{detail}</span>}
  </CommandItem>
}

export function CommandSearch({open, onOpenChange}) {
  const [query, setQuery] = useState(''), [all, setAll] = useState({})
  const [more, setMore] = useState({})
  const {data, edit} = useProject(), {assets, mockups} = useReview()
  useEffect(() => {
    if (!open) return
    askTexts()
    setAll({})
    for (const [name, url, pick] of [['rules', '/api/rules', r => r.rules], ['planned', '/api/planned-builds', r => r.list], ['agents', '/api/agents', r => r.agents]])
      getJson(url).then(answer => setMore(old => ({...old, [name]: pick(answer) || []}))).catch(() => {})
  }, [open])
  const find = wordsOf(query), close = () => onOpenChange(false), to = url => () => { close(); go(url) }
  const {rules = [], planned = [], agents = []} = more, items = data?.items || [], library = data?.library, deep = useFound(open ? query : '', !!library)
  // Every kind of thing: what it is called, what else is written in it, and what opens it.
  const item = i => ({id: 'item ' + i.id, icon: icons[i.kind] || ListTodo, title: i.title, text: (i.notes || '') + ' ' + i.kind + ' ' + (i.area || '') + ' ' + (i.owner || ''), lift: openFirst[i.status], detail: <StatusMark value={i.status} className="[&_svg]:size-4!"/>,
    open: i.kind === 'Goal' ? to('/goals/' + i.id) : () => { close(); edit('items', i) }})
  const groups = [
    ['Pages', pages.map(([key, title, icon]) => ({id: 'page /' + key, icon, title, text: (words[key] || '') + ' page', lift: 1, hide: true, open: to('/' + key)}))],
    ['Goals and milestones', items.filter(i => icons[i.kind]).map(item)],
    ['Tracker', items.filter(i => !icons[i.kind]).map(item)],
    ['Builds', planned.filter(b => b.step !== 'merged').map(b => ({id: 'planned ' + b.id, icon: PackageCheck, title: b.name, text: b.items.map(i => i.name).join('. '), open: to('/planned-builds/' + b.id)}))],
    ['Documents', (data?.documents || []).map(d => ({id: 'document ' + d.id, icon: FileText, title: d.title, text: d.markdown ?? (deep?.get(d.id)?.text || d.answer || ''), lift: d.shelf === 'research' ? .3 : 0, open: to(addressOf(d.id))}))],
    ['Pages of others', (library?.sources || []).map(p => ({id: 'source ' + p.file, icon: ExternalLink, title: p.title, text: p.topics + ' ' + p.url, lift: -.5, open: () => { close(); window.open(p.url, '_blank', 'noopener') }}))],
    ['Agents', agents.map(a => ({id: 'agent ' + a.id, icon: Bot, title: a.name, text: (a.note || '') + ' ' + a.who, lift: a.status === 'running' ? .6 : -2, detail: a.status === 'running' ? 'Working' : a.ended ? formatTime(a.ended) : null,
      open: a.status !== 'running' && (a.report?.url || a.brief?.url)?.startsWith('/api/') ? () => { close(); window.open(a.report?.url || a.brief?.url, '_blank', 'noopener') } : to((a.status !== 'running' && (a.report?.url || a.brief?.url)) || '/agents')}))],
    ['Rules', rules.map(r => ({id: 'rule ' + r.number, icon: Ruler, title: r.title, text: r.body, open: to('/rules#r' + r.number)}))],
    ['Assets', assets.map(a => ({id: 'asset ' + a.id, icon: Box, title: a.name, text: a.category + ' ' + a.id, hide: true, open: to('/assets#' + a.id)}))],
    ['Mockups', mockups.map(m => ({id: 'mockup ' + m.id, icon: MonitorSmartphone, title: m.name, text: m.id, hide: true, open: to('/mockups/' + m.file)}))],
  ]
  const row = (r, said) => <Result key={r.id} id={r.id} icon={r.icon} title={r.title} detail={r.detail} said={said} onSelect={() => { if (!r.id.startsWith('page')) remember(r.id); r.open() }}/>
  const everything = new Map(open && !find.length ? groups.flatMap(([, list]) => list.map(r => [r.id, r])) : [])
  const recent = recall().map(id => everything.get(id)).filter(Boolean)
  // The group with the best answer stands first.
  const found = open && find.length ? groups.map(([title, list]) => [title, best(find, list, r => r.title, r => r.text, r => r.lift || 0)]).filter(([, hits]) => hits.length).toSorted(([, a], [, b]) => b[0].points - a[0].points) : []
  return <>
    <CommandDialog shouldFilter={false} open={open} onOpenChange={onOpenChange} title="Search the Hub" description="Find a page, goal, task, build, document, agent or picture by any word in it">
      <CommandInput value={query} onValueChange={text => { setQuery(text); setAll({}) }} name="search" aria-label="Search the Hub" placeholder="Search the Hub"/>
      <CommandList>
        {!find.length ? <>
          {recent.length > 0 && <CommandGroup heading="Opened from here">{recent.map(r => row(r))}</CommandGroup>}
          <CommandGroup heading="Pages">{groups[0][1].map(r => row(r))}</CommandGroup>
        </> : <>
          <CommandEmpty>{deep && data?.documents.every(d => d.markdown !== undefined || d.shelf && d.shelf !== 'documents') ? 'Nothing found' : 'Still searching the documents'}</CommandEmpty>
          {found.map(([title, hits]) => <CommandGroup key={title} heading={title}>
            {(all[title] ? hits : hits.slice(0, few)).map(({item: r}) => row(r, !r.hide && around(find, r.title, r.text)))}
            {hits.length > few && !all[title] && <CommandItem value={'more ' + title} className="text-muted-foreground" onSelect={() => setAll({...all, [title]: true})}><span className="w-5 shrink-0"/>{hits.length - few} more</CommandItem>}
          </CommandGroup>)}
        </>}
      </CommandList>
    </CommandDialog>
  </>
}
