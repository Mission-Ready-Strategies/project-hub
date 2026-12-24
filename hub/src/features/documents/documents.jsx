import {useEffect, useMemo, useState} from 'react'
import {Pencil, Plus} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {TopBar} from '@/app/top-bar'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {Fold} from '@/components/fold'
import {PageBody, PageHeader, Toolbar} from '@/components/page'
import {PageState} from '@/components/page-state'
import {Place} from '@/components/prose'
import {Row, Rows} from '@/components/row'
import {SearchInput} from '@/components/search-input'
import {SectionHeader, Trouble, useFirst} from '@/components/section'
import {Spinner} from '@/components/ui/spinner'
import {useFolds} from '@/hooks/use-folds'
import {useIsMobile} from '@/hooks/use-mobile'
import {useLive} from '@/hooks/use-live'
import {askTexts} from '@/lib/api'
import {dayName, formatTime, matches} from '@/lib/format'
import {cn} from '@/lib/utils'
import {About, Notes} from './about'
import {first as opening, grouped, moved} from './groups'
import {bodyOf, find, slug} from './markdown'
import {Reader} from './reader'
import {addressOf, Checks, OutOfPlace, Research, SourceRows, Sources} from './shelves'
import {useFound} from './use-found'

// A long title says after a colon what is in it. In the list the name is enough.
const nameOf = title => title.length > 40 ? title.split(': ')[0] : title
// Every document is about this project, so its name before a title says nothing.
const without = (title, project) => title.startsWith(project + ': ') ? title[project.length + 2].toUpperCase() + title.slice(project.length + 3) : title

const Line = ({doc, href = addressOf(doc.id), name = nameOf(doc.title), detail}) => <Row href={href} title={name} detail={detail}/>

// Coming from another page the text of the documents takes a moment.
const Waiting = ({children, className}) => <p role="status" className={cn('flex items-center justify-center gap-2 text-muted-foreground', className)}><Spinner/>{children}</p>

// How many of the newest stand on top. More would push the groups off the screen of a phone.
const NEWEST = 3
const inAddress = () => new URLSearchParams(location.search).get('q') || ''

// What a search found: the part it is in and the line with the words. The link opens the document at that place.
// `got` is the Hub's answer for a document whose text is not here.
function Found({doc, query, got}) {
  const hit = got ? got.hit : query.trim().length > 1 && doc.markdown && find(doc.markdown, query), words = got?.words || query.trim(), of = doc.shelf && from[doc.shelf]?.(doc)
  return <Line doc={doc} name={doc.title} href={addressOf(doc.id) + (hit ? '?q=' + encodeURIComponent(words) : '') + (hit?.under ? '#' + encodeURIComponent(hit.under) : '')} detail={(of || hit) && <>
    {of && <span className="block">{of}</span>}
    {hit?.part.length > 0 && <span className="block text-foreground">In {hit.part.at(-1)}</span>}
    {hit && !hit.heading && <span className="mt-0.5 block">{hit.before}<span className="font-medium text-foreground">{hit.hit}</span>{hit.after}</span>}
  </>}/>
}
const from = {research: () => 'What we found out', checks: d => 'Report of a check' + (d.date ? ', ' + dayName(d.date) : ''), notes: () => 'Notes behind what we found out'}
// Among what fits as well: what we found out, how it is meant to work, and then the many reports and notes.
const order = ['research', 'start', 'documents', 'notes', 'checks'], rank = d => order.indexOf(d.shelf || 'documents')

function Results({documents, sources, query, hits}) {
  const titled = d => matches([d.title], query), here = d => matches([d.title, d.answer || '', d.file, d.markdown || ''], query)
  const list = documents.filter(d => here(d) || hits?.has(d.id)).toSorted((a, b) => titled(b) - titled(a) || rank(a) - rank(b)), pages = (sources || []).filter(p => matches([p.title, p.topics, p.url], query))
  const [shown, more] = useFirst(list, 30), waits = !hits || documents.some(d => (d.shelf || 'documents') === 'documents' && d.markdown === undefined)
  if (!list.length && !pages.length) return waits ? <Waiting className="py-12">Searching</Waiting> : <Empty className="border py-12"><EmptyHeader><EmptyTitle>No matching documents</EmptyTitle><EmptyDescription>Try another word from the text.</EmptyDescription></EmptyHeader></Empty>
  return <>
    {list.length > 0 && <><Rows aria-label="Found" className="border-t">{shown.map(d => <Found key={d.id} doc={d} query={query} got={hits?.get(d.id)}/>)}{waits && <li><Waiting className="min-h-11">Still searching</Waiting></li>}</Rows>{more}</>}
    {pages.length > 0 && <section className="mt-8"><SectionHeader title="Pages of others we read" count={pages.length}/><SourceRows pages={pages} first={list.length ? 5 : 20}/></section>}
  </>
}

// How it is meant to work, by topic. Beside other shelves the topics start folded, so the next shelf is in view.
function Topics({sets, folds, open, inside}) {
  if (sets.length === 1) return <Rows className="border-t">{sets[0].documents.map(d => <Line key={d.id} doc={d}/>)}</Rows>
  return <div className={cn('gap-x-12 @2xl:columns-2', inside && 'pt-2 pl-4')}>{sets.map(set => <Fold key={set.title} as={inside ? 'h3' : 'h2'} folds={folds} id={'documents-' + (inside ? 'topic-' : '') + slug(set.title)} start={open && !set.old} title={set.title} count={set.documents.length} className={cn('mb-2 break-inside-avoid', !inside && '@2xl:mb-6')}>
    <Rows>{set.documents.map(d => <Line key={d.id} doc={d} detail={set.dated && formatTime(d.modifiedAt)}/>)}</Rows></Fold>)}</div>
}

function DocumentList({documents: all, start, items, library, edit}) {
  const {name: game} = useReview(), documents = all.map(d => ({...d, title: without(d.title, game)}))
  const [query, setQuery] = useState(inAddress), folds = useFolds('hub.documents.folds'), phone = useIsMobile()
  const first = documents.find(d => d.id === start), plans = documents.filter(d => !d.shelf || d.shelf === 'documents'), sets = grouped(plans.filter(d => d !== first)), hits = useFound(query, !!library)
  const front = documents.filter(d => d.shelf === 'start'), newest = plans.toSorted((a, b) => b.modifiedAt - a.modifiedAt).slice(0, NEWEST)
  // The search stays in the address, so going back from a document keeps the word and the list.
  useEffect(() => {
    const later = setTimeout(() => history.replaceState(null, '', '/documents' + (query.trim() ? '?q=' + encodeURIComponent(query.trim()) : '')), 150)
    return () => clearTimeout(later)
  }, [query])
  return <PageBody className="max-w-4xl">
    <PageHeader title="Documents"><Button variant="outline" size="icon" className="max-sm:size-11" aria-label="New document" title="New document" onClick={() => edit('documents', {})}><Plus/></Button></PageHeader>
    <Toolbar><SearchInput label="Search document text" value={query} onChange={setQuery}/></Toolbar>
    {!documents.length ? <Empty className="border py-12"><EmptyHeader><EmptyTitle>No documents yet</EmptyTitle><EmptyDescription>Write one here, or save Markdown files in Planning/Documents.</EmptyDescription></EmptyHeader></Empty>
      : query.trim() ? <Results key={query} {...{documents, query, hits}} sources={library?.sources}/>
      : <>
        {library && <><Trouble className="mb-6">{library.trouble}</Trouble><OutOfPlace problems={library.problems} folds={folds}/></>}
        {front.length > 0 && <section className="mb-6"><SectionHeader title="Start here"/>
          <Rows>{front.map(d => <Line key={d.id} doc={d} name={opening[d.id]?.[0] || d.title} detail={opening[d.id]?.[1]}/>)}{first && <Line doc={first} name={first.title} detail="How the game is meant to work, in short"/>}</Rows></section>}
        {!library && plans.length > 2 * NEWEST && <section className="mb-6"><SectionHeader title="Changed last"/>
          <Rows>{newest.map(d => <Line key={d.id} doc={d} detail={formatTime(d.modifiedAt)}/>)}</Rows></section>}
        {first && !front.length && <Rows aria-label="Start here" className="mb-6 border-t"><Line doc={first} name={first.title} detail="Start here"/></Rows>}
        {!library ? <Topics {...{sets, folds}} open={!phone}/> : <>
          <Fold as="h2" folds={folds} id="documents-plans" start={!phone} title="How it is meant to work" count={plans.length - !!first} className="mb-6"><Topics sets={sets.length > 1 ? [...sets, {title: 'Changed last', documents: newest, dated: true}] : sets} folds={folds} inside/></Fold>
          {library.reading && <Waiting className="min-h-11">Reading the other shelves</Waiting>}
          <Research documents={documents} items={items}/>
          <Checks documents={documents} folds={folds}/>
          <Sources sources={library.sources} folds={folds}/>
        </>}
      </>}
  </PageBody>
}

// The document an address means. An old one leads to where it lies now.
function named(id, documents) {
  const is = id => documents.find(d => d.id === id)
  return is(id) || is(moved[id]) || is(id.replace(/^documents\//, ''))
}

// A document of another shelf: its text comes by itself, under its answer and its tasks.
function Shelved({doc, query}) {
  const {data, error} = useLive('/api/document?id=' + encodeURIComponent(doc.id), 15000)
  // Its name stands above already.
  return <PageBody><About doc={doc}/><PageState data={data} error={error} label="the text">{data && <><Reader markdown={data.markdown.replace(/^# .+\n+/, '')} query={query} lead={!doc.answer}/><Notes doc={doc}/></>}</PageState></PageBody>
}

export function Documents({route}) {
  const {data, error, edit} = useProject(), {name} = useReview()
  const doc = data && route.slug ? named(route.slug, data.documents) : null, elsewhere = !!doc?.shelf && doc.shelf !== 'documents', written = doc?.markdown !== undefined, [searched] = useState(inAddress)
  // Links in a text start from the folder it lies in.
  const place = useMemo(() => ({folder: doc?.file.split('/').slice(0, -1).join('/'), idOf: file => data?.documents.find(d => d.file === file)?.id}), [doc?.file, data?.documents])
  useEffect(askTexts, [])
  useEffect(() => { if (doc && doc.id !== route.slug) history.replaceState(history.state, '', addressOf(doc.id) + location.search + location.hash) }, [doc?.id, route.slug])
  useEffect(() => { if (doc) document.title = doc.title + ' | ' + name }, [doc?.title, name])
  return <>
    <TopBar crumbs={route.slug ? [['Documents', '/documents' + (searched ? '?q=' + encodeURIComponent(searched) : '')], [doc?.title || 'Document']] : [['Reference'], ['Documents']]}>
      {written && <Button variant="outline" className="max-sm:h-11" onClick={() => edit('documents', doc)}><Pencil/>Edit</Button>}
    </TopBar>
    <PageState data={data} error={error}>{data && (!route.slug ? <DocumentList documents={data.documents} start={data.start} items={data.items} library={data.library} edit={edit}/>
      : elsewhere ? <Place value={place}><Shelved key={doc.id} doc={doc} query={searched}/></Place>
      : !doc && data.library?.reading ? <Waiting className="flex-1">Looking for it</Waiting>
      : doc && !written ? <Waiting className="flex-1">Loading the text</Waiting>
      : doc ? <PageBody><Place value={place}><Reader key={doc.id} markdown={bodyOf(doc.markdown)} query={searched}/></Place></PageBody>
      : <Empty className="flex-1"><EmptyHeader><EmptyTitle>Document not found</EmptyTitle><EmptyDescription>There is no document called {route.slug}. It may have been renamed or deleted.</EmptyDescription></EmptyHeader>
        <EmptyContent><Button asChild variant="outline"><a href="/documents">All documents</a></Button></EmptyContent></Empty>)}</PageState>
  </>
}
