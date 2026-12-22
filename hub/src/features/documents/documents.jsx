import {useEffect, useState} from 'react'
import {ChevronRight, Pencil, Plus} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle} from '@/components/ui/item'
import {TopBar} from '@/app/top-bar'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {Facts} from '@/components/facts'
import {PageBody, PageHeader, Toolbar} from '@/components/page'
import {PageState} from '@/components/page-state'
import {Prose} from '@/components/prose'
import {SearchInput} from '@/components/search-input'
import {formatTime, matches} from '@/lib/format'

function DocumentList({documents, start, edit}) {
  const [query, setQuery] = useState('')
  const shown = documents.filter(d => matches([d.title, d.file, d.markdown], query)).toSorted((a, b) => (b.id === start) - (a.id === start))
  return <PageBody className="max-w-4xl">
    <PageHeader title="Documents"><Button onClick={() => edit('documents', {})}><Plus/>New document</Button></PageHeader>
    <Toolbar><SearchInput label="Search document text" value={query} onChange={setQuery}/></Toolbar>
    {shown.length ? <ItemGroup className="divide-y border-y">
      {shown.map(d => <Item key={d.id} size="sm" className="flex-nowrap rounded-md px-1 py-3" asChild><a href={'/documents/' + d.id}>
        <ItemContent className="min-w-0"><ItemTitle className="wrap-anywhere">{d.title}</ItemTitle><ItemDescription className="text-xs"><Facts items={[d.id === start && <span className="font-medium text-foreground">Start here</span>, d.file.split('/').pop(), formatTime(d.modifiedAt, undefined, 'Changed')]}/></ItemDescription></ItemContent>
        <ItemActions><ChevronRight className="size-4 text-muted-foreground"/></ItemActions>
      </a></Item>)}
    </ItemGroup> : <Empty className="border py-12"><EmptyHeader><EmptyTitle>{documents.length ? 'No matching documents' : 'No documents yet'}</EmptyTitle>
      <EmptyDescription>{documents.length ? 'Try another word from the document text.' : 'Write one here, or save Markdown files in Planning/Documents.'}</EmptyDescription></EmptyHeader></Empty>}
  </PageBody>
}

export function Documents({route}) {
  const {data, error, edit} = useProject(), {name} = useReview()
  const doc = data?.documents.find(d => d.id === route.slug)
  useEffect(() => { if (doc) document.title = doc.title + ' | ' + name }, [doc?.title, name])
  return <>
    <TopBar crumbs={route.slug ? [['Documents', '/documents'], [doc?.title || 'Document']] : [['Reference'], ['Documents']]}>
      {doc && <Button variant="outline" className="max-sm:h-11" onClick={() => edit('documents', doc)}><Pencil/>Edit</Button>}
    </TopBar>
    <PageState data={data} error={error}>{data && (!route.slug ? <DocumentList documents={data.documents} start={data.start} edit={edit}/>
      : doc ? <PageBody><Prose className="mx-auto">{doc.markdown}</Prose></PageBody>
      : <Empty className="flex-1"><EmptyHeader><EmptyTitle>Document not found</EmptyTitle><EmptyDescription>There is no document called {route.slug}. It may have been renamed or deleted.</EmptyDescription></EmptyHeader>
        <EmptyContent><Button asChild variant="outline"><a href="/documents">All documents</a></Button></EmptyContent></Empty>)}</PageState>
  </>
}
