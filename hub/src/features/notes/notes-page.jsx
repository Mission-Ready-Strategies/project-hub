import {useMemo, useState} from 'react'
import {ExternalLink} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {TopBar} from '@/app/top-bar'
import {useReview} from '@/app/review'
import {Menu, Segmented} from '@/components/controls'
import {PageBody, PageHeader, Toolbar} from '@/components/page'
import {SearchInput} from '@/components/search-input'
import {NoteActions, NoteBody, shotUrl} from '@/features/review/notes'
import {matches} from '@/lib/format'

const types = {asset: 'Assets', mockup: 'Mockups', playground: 'UI playground', page: 'Pages', gone: 'Removed files'}

// Every note on every asset, mockup, screen and page, newest first.
export function NotesPage() {
  const {reviews, files} = useReview()
  const [state, setState] = useState('Open'), [type, setType] = useState('all'), [query, setQuery] = useState('')
  const notes = useMemo(() => Object.entries(reviews).flatMap(([id, r]) => r.notes.map(note => ({id, name: r.name, type: r.type, url: r.url, note})))
    .toSorted((a, b) => (b.note.fixed?.at || b.note.at).localeCompare(a.note.fixed?.at || a.note.at)), [reviews])
  const inType = notes.filter(n => type === 'all' || n.type === type)
  const shown = inType.filter(n => (state === 'All' || n.note.state === state) && matches([n.name, n.note.text, n.note.by, n.note.pin?.part, n.note.fixed?.why], query))
  const count = s => inType.filter(n => n.note.state === s).length
  const clear = state === 'Open' && !query && !inType.some(n => n.note.state === 'Open')
  const link = n => n.url && n.url + (n.type === 'asset' ? '/' : '#') + n.note.number
  return <>
    <TopBar crumbs={[['Review'], ['Notes']]}/>
    <PageBody className="max-w-4xl">
      <PageHeader title="Notes" description={'Agents read the same notes in ' + files.notes + '. When one comes up twice, make it a rule.'}/>
      <Toolbar>
        <SearchInput label="Search notes" value={query} onChange={setQuery}/>
        <Segmented label="Notes" value={state} onChange={setState} items={[{id: 'Open', label: 'Open', count: count('Open')}, {id: 'Fixed', label: 'Fixed', count: count('Fixed')}, {id: 'All', label: 'All'}]}/>
        <Menu label="On" value={type} onChange={setType} items={[['all', 'Everything'], ...Object.entries(types).filter(([id]) => notes.some(n => n.type === id))]}/>
      </Toolbar>
      {shown.length ? <ol className="divide-y border-y">
        {shown.map(n => <li key={n.id + n.note.number} className="flex flex-col gap-4 py-5 sm:flex-row">
          {n.note.shot && <a href={link(n) || shotUrl(n.note)} className="block shrink-0 self-start overflow-hidden rounded-md border bg-stage max-sm:w-full sm:w-52">
            <img src={shotUrl(n.note)} alt={'What note ' + n.note.number + ' on ' + n.name + ' points at'} loading="lazy" className="max-h-64 w-full object-contain sm:max-h-36"/></a>}
          <div className="min-w-0 flex-1">
            <h2 className="mb-1.5 text-sm font-semibold">{n.name}, note {n.note.number}</h2>
            <NoteBody note={n.note}/>
            <div className="mt-2 -ml-2.5 flex flex-wrap items-center gap-1">
              {link(n) && <Button asChild size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11"><a href={link(n)}><ExternalLink/>Open</a></Button>}
              <NoteActions id={n.id} name={n.name} note={n.note}/>
            </div>
          </div>
        </li>)}
      </ol> : <Empty className="border py-12"><EmptyHeader><EmptyTitle>{!notes.length ? 'No notes yet' : clear ? 'Every note is fixed' : 'No matching notes'}</EmptyTitle>
        <EmptyDescription>{notes.length ? clear ? 'Fixed notes stay here, with what changed.' : 'Change the search or the filters.' : 'Notes from asset review, the UI playground and mockups collect here.'}</EmptyDescription></EmptyHeader></Empty>}
    </PageBody>
  </>
}
