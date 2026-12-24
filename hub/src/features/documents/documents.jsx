import {useEffect, useState} from 'react'
import {Pencil, Plus} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {TopBar} from '@/app/top-bar'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {Fold} from '@/components/fold'
import {PageBody, PageHeader, Toolbar} from '@/components/page'
import {PageState} from '@/components/page-state'
import {Row, Rows} from '@/components/row'
import {SearchInput} from '@/components/search-input'
import {SectionHeader} from '@/components/section'
import {Spinner} from '@/components/ui/spinner'
import {useFolds} from '@/hooks/use-folds'
import {useIsMobile} from '@/hooks/use-mobile'
import {askTexts} from '@/lib/api'
import {formatTime, matches} from '@/lib/format'
import {cn} from '@/lib/utils'
import {grouped} from './groups'
import {find, slug} from './markdown'
import {Reader} from './reader'

// A long title says after a colon what is in it. In the list the name is enough.
const nameOf = title => title.length > 40 ? title.split(': ')[0] : title
// Every document is about this project, so its name before a title says nothing.
const without = (title, project) => title.startsWith(project + ': ') ? title[project.length + 2].toUpperCase() + title.slice(project.length + 3) : title

const Line = ({doc, href = '/documents/' + doc.id, name = nameOf(doc.title), detail}) => <Row href={href} title={name} detail={detail}/>

// Coming from another page the text of the documents takes a moment.
const Waiting = ({children, className}) => <p role="status" className={cn('flex items-center justify-center gap-2 text-muted-foreground', className)}><Spinner/>{children}</p>

// How many of the newest stand on top. More would push the groups off the screen of a phone.
const NEWEST = 3
const inAddress = () => new URLSearchParams(location.search).get('q') || ''

// What a search found: the part it is in and the line with the words. The link opens the document at that place.
function Found({doc, query}) {
  const hit = query.trim().length > 1 && doc.markdown && find(doc.markdown, query)
  return <Line doc={doc} name={doc.title} href={'/documents/' + doc.id + (hit ? '?q=' + encodeURIComponent(query.trim()) : '') + (hit?.under ? '#' + encodeURIComponent(hit.under) : '')} detail={hit && <>
    {hit.part.length > 0 && <span className="block text-foreground">In {hit.part.at(-1)}</span>}
    {!hit.heading && <span className="mt-0.5 block">{hit.before}<span className="font-medium text-foreground">{hit.hit}</span>{hit.after}</span>}
  </>}/>
}

function DocumentList({documents: all, start, edit}) {
  const {name} = useReview(), documents = all.map(d => ({...d, title: without(d.title, name)}))
  const [query, setQuery] = useState(inAddress), folds = useFolds('hub.documents.folds'), phone = useIsMobile()
  const first = documents.find(d => d.id === start), sets = grouped(documents.filter(d => d !== first))
  const titled = d => matches([d.title], query), shown = documents.filter(d => matches([d.title, d.file, d.markdown], query)).toSorted((a, b) => titled(b) - titled(a))
  const newest = documents.toSorted((a, b) => b.modifiedAt - a.modifiedAt).slice(0, NEWEST)
  const waits = !!query.trim() && documents.some(d => d.markdown === undefined)
  // The search stays in the address, so going back from a document keeps the word and the list.
  useEffect(() => {
    const later = setTimeout(() => history.replaceState(null, '', '/documents' + (query.trim() ? '?q=' + encodeURIComponent(query.trim()) : '')), 150)
    return () => clearTimeout(later)
  }, [query])
  return <PageBody className="max-w-4xl">
    <PageHeader title="Documents"><Button variant="outline" size="icon" className="max-sm:size-11" aria-label="New document" title="New document" onClick={() => edit('documents', {})}><Plus/></Button></PageHeader>
    <Toolbar><SearchInput label="Search document text" value={query} onChange={setQuery}/></Toolbar>
    {!shown.length && waits ? <Waiting className="py-12">Searching</Waiting> : !shown.length ? <Empty className="border py-12"><EmptyHeader><EmptyTitle>{documents.length ? 'No matching documents' : 'No documents yet'}</EmptyTitle>
      {!documents.length && <EmptyDescription>Write one here, or save Markdown files in Planning/Documents.</EmptyDescription>}
      <EmptyDescription>{documents.length ? 'Try another word from the document text.' : 'Write one here, or save Markdown files in Planning/Documents.'}</EmptyDescription></EmptyHeader></Empty>
      : query.trim() ? <Rows aria-label="Found" className="border-t">{shown.map(d => <Found key={d.id} doc={d} query={query}/>)}{waits && <li><Waiting className="min-h-11">Still searching</Waiting></li>}</Rows>
      : <>
        {documents.length > 2 * NEWEST && <section className="mb-6"><SectionHeader title="Changed last"/>
          <Rows>{newest.map(d => <Line key={d.id} doc={d} detail={formatTime(d.modifiedAt)}/>)}</Rows></section>}
        {first && <Rows aria-label="Start here" className="mb-6 border-t"><Line doc={first} name={first.title} detail="Start here"/></Rows>}
        {sets.length === 1 ? <Rows className="border-t">{sets[0].documents.map(d => <Line key={d.id} doc={d}/>)}</Rows>
          : <div className="gap-x-12 @2xl:columns-2">{sets.map(set => <Fold key={set.title} as="h2" folds={folds} id={'documents-' + slug(set.title)} start={!phone && !set.old} title={set.title} count={set.documents.length} className="mb-2 break-inside-avoid @2xl:mb-6">
            <Rows>{set.documents.map(d => <Line key={d.id} doc={d}/>)}</Rows></Fold>)}</div>}
      </>}
  </PageBody>
}

export function Documents({route}) {
  const {data, error, edit} = useProject(), {name} = useReview()
  const doc = data?.documents.find(d => d.id === route.slug), written = doc?.markdown !== undefined, [searched] = useState(inAddress)
  useEffect(askTexts, [])
  useEffect(() => { if (doc) document.title = doc.title + ' | ' + name }, [doc?.title, name])
  return <>
    <TopBar crumbs={route.slug ? [['Documents', '/documents' + (searched ? '?q=' + encodeURIComponent(searched) : '')], [doc?.title || 'Document']] : [['Reference'], ['Documents']]}>
      {written && <Button variant="outline" className="max-sm:h-11" onClick={() => edit('documents', doc)}><Pencil/>Edit</Button>}
    </TopBar>
    <PageState data={data} error={error}>{data && (!route.slug ? <DocumentList documents={data.documents} start={data.start} edit={edit}/>
      : doc && !written ? <Waiting className="flex-1">Loading the text</Waiting>
      : doc ? <PageBody><Reader key={doc.id} markdown={doc.markdown} query={searched}/></PageBody>
      : <Empty className="flex-1"><EmptyHeader><EmptyTitle>Document not found</EmptyTitle><EmptyDescription>There is no document called {route.slug}. It may have been renamed or deleted.</EmptyDescription></EmptyHeader>
        <EmptyContent><Button asChild variant="outline"><a href="/documents">All documents</a></Button></EmptyContent></Empty>)}</PageState>
  </>
}
