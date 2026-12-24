import {useMemo, useState} from 'react'
import {SquareArrowOutUpRight} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {TopBar} from '@/app/top-bar'
import {useReview} from '@/app/review'
import {Facts} from '@/components/facts'
import {Fold} from '@/components/fold'
import {Nothing, PageBody, PageHeader, Toolbar} from '@/components/page'
import {SearchInput} from '@/components/search-input'
import {SectionHeader} from '@/components/section'
import {READY, StatusMark} from '@/components/status-mark'
import {OpenNoteActions} from './open-note-actions'
import {NoteActions, shotUrl, whereOf} from '@/features/review/notes'
import {useFolds} from '@/hooks/use-folds'
import {formatTime, matches, plural} from '@/lib/format'
import {whole} from '@/features/review/whole'

// Where a note stands, from the work it was put on.
const standing = ({note, type, status}) => note.state === 'Fixed' ? 'Fixed' : type === 'gone' ? 'The file is gone'
  : status === 'In progress' ? 'In progress' : status === READY ? 'Changed, look again' : 'Not fixed yet'
// So few notes are read faster than searched.
const few = 8
// What the heading above already says is not said again on each note.
const under = ['Not fixed yet', 'The file is gone', 'Fixed']

function Note({entry}) {
  const {id, name, note, url, type, state} = entry, {reviewer} = useReview()
  const link = url && url + (type === 'asset' ? '/' : '#') + note.number, look = state === 'Changed, look again'
  return <li className="flex flex-col gap-x-6 gap-y-3 py-5 @2xl:flex-row">
    {note.shot && <a href={link || shotUrl(note)} className="block shrink-0 self-start overflow-hidden rounded-md border bg-stage max-sm:w-full sm:w-72">
      <img src={shotUrl(note)} alt={'What note ' + note.number + ' on ' + name + ' points at'} loading="lazy" className="max-h-56 w-full object-contain"/></a>}
    <div className="min-w-0 flex-1">
      <h3 className="text-base font-medium whitespace-pre-wrap wrap-anywhere">{note.text}</h3>
      {note.fixed && <p className="mt-1.5 text-sm wrap-anywhere"><span className="text-muted-foreground">What changed:</span> {note.fixed.why}</p>}
      {!under.includes(state) && <StatusMark value={state} className="mt-2 text-sm font-medium"/>}
      <div className="mt-1"><Facts className="text-xs text-muted-foreground tabular-nums" items={[name, ...whereOf(note), note.by !== reviewer && note.by, formatTime(note.fixed?.at || note.at),
        note.reopened > 0 && 'Reopened ' + plural(note.reopened, 'time')]}/></div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {link && <Button asChild size="sm" variant={look ? 'outline' : 'ghost'} className={look ? 'mr-1 max-sm:h-11' : '-ml-2.5 text-muted-foreground max-sm:h-11'}><a href={link}><SquareArrowOutUpRight/>{look ? 'Look at it' : 'Open'}</a></Button>}
        {look || state === 'Fixed' ? <NoteActions id={id} name={name} note={note}/> : <OpenNoteActions id={id} name={name} note={note}/>}
      </div>
    </div>
  </li>
}

const Notes = ({list}) => <ol className="divide-y border-b">{list.map(n => <Note key={n.id + n.note.number} entry={n}/>)}</ol>

// A group of notes: folded with its number, or open while someone searches, so that nothing found is hidden.
const Group = ({title, id, folds, list, open}) => list.length > 0 && (open ? <section><SectionHeader title={title} count={list.length}/><Notes list={list}/></section>
  : <Fold as="h2" id={id} folds={folds} title={title} count={list.length}><Notes list={list}/></Fold>)

// Every note on every asset, mockup, screen and page. Only what came back to the reviewer stands open.
export const NotesPage = whole(function NotesPage() {
  const {reviews, lead} = useReview(), folds = useFolds('hub-notes'), [query, setQuery] = useState(''), searching = !!query.trim()
  const notes = useMemo(() => Object.entries(reviews).flatMap(([id, r]) => r.notes.map(note => ({id, name: r.name, type: r.type, url: r.url, status: r.status, note})))
    .map(n => ({...n, state: standing(n)}))
    .toSorted((a, b) => (b.note.fixed?.at || b.note.at).localeCompare(a.note.fixed?.at || a.note.at)), [reviews])
  const shown = notes.filter(n => matches([n.name, n.note.text, n.note.by, n.note.pin?.part, n.note.fixed?.why], query))
  const of = (...names) => shown.filter(n => names.includes(n.state)), back = of('Changed, look again')
  const yours = notes.filter(n => n.state === 'Changed, look again').length
  return <>
    <TopBar crumbs={[['Review'], ['Notes']]}/>
    <PageBody className="max-w-4xl">
      <PageHeader title="Notes" description={notes.length > 0 && (yours ? null : notes.every(n => n.state === 'Fixed') ? 'Every note is fixed.' : 'Nothing waits for you.')}/>
      {notes.length > few && <Toolbar><SearchInput label="Search notes" value={query} onChange={setQuery}/></Toolbar>}
      {back.length > 0 && <section className="mb-8"><SectionHeader title="Waiting for you" count={back.length}/><Notes list={back}/></section>}
      <div className={searching ? 'space-y-8' : 'space-y-2'}>
        <Group title={'Waiting for ' + lead} id="open" folds={folds} open={searching} list={of('In progress', 'Not fixed yet')}/>
        <Group title="The file is gone" id="gone" folds={folds} open={searching} list={of('The file is gone')}/>
        <Group title="Fixed" id="fixed" folds={folds} open={searching} list={of('Fixed')}/>
        {notes.length > 0 && !shown.length && <Nothing>No note says that.</Nothing>}
      </div>
      {!notes.length && <Empty className="py-12"><EmptyHeader><EmptyTitle>No notes</EmptyTitle>
        <EmptyDescription>Write one on a picture and it stands here until it is fixed.</EmptyDescription></EmptyHeader>
        <EmptyContent className="flex-row justify-center"><Button asChild variant="outline" className="max-sm:h-11"><a href="/assets">Asset review</a></Button><Button asChild variant="outline" className="max-sm:h-11"><a href="/mockups">Mockups</a></Button></EmptyContent></Empty>}
    </PageBody>
  </>
})
