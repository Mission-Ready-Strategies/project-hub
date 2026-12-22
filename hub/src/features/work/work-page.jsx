import {useState} from 'react'
import {ChevronRight, Plus} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Menu} from '@/components/controls'
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table'
import {Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle} from '@/components/ui/item'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {TopBar} from '@/app/top-bar'
import {useProject} from '@/app/project'
import {PageBody, PageHeader, Toolbar} from '@/components/page'
import {PageState} from '@/components/page-state'
import {SearchInput} from '@/components/search-input'
import {StatusMark} from '@/components/status-mark'
import {Facts} from '@/components/facts'
import {itemKinds, itemStatuses} from '@/components/record-editor'
import {formatDate, matches} from '@/lib/format'
import {Progress} from './progress'

const fixedKind = {goals: 'Goal', milestones: 'Milestone'}
const all = 'all'
const emptyWords = {
  goals: 'A goal says what has to be true for the project to have worked.',
  milestones: 'A milestone is a step you can show someone. Tasks belong to one.',
  tracker: 'Add the tasks, issues and playtests you want to keep an eye on.',
}

function Filter({label, value, onChange, options}) {
  return <Menu label={label} value={value} onChange={onChange} items={[[all, label], ...options]}/>
}

const muted = text => text || <span className="text-muted-foreground">Not set</span>

export function WorkPage({route}) {
  const {data, error, edit} = useProject()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState(all)
  const [kind, setKind] = useState(all)
  const [parent, setParent] = useState(all)
  const fixed = fixedKind[route.page]
  const parentKind = route.page === 'milestones' ? 'Goal' : 'Milestone'
  return <>
    <TopBar crumbs={[[route.section], [route.title]]}/>
    <PageState data={data} error={error}>{data && (() => {
      const parents = data.items.filter(x => x.kind === parentKind)
      const titleOf = id => data.items.find(i => i.id === id)?.title
      const here = data.items.filter(x => fixed ? x.kind === fixed : !['Goal', 'Milestone'].includes(x.kind))
      const list = here.filter(x =>
        (status === all || x.status === status) && (kind === all || x.kind === kind) &&
        (parent === all || x.parent === parent) && matches(x, query))
      const subtitle = x => fixed ? titleOf(x.parent) : <Facts items={[x.kind, x.area]}/>
      const create = () => edit('items', {kind: fixed || 'Task', status: 'Queued', parent: parent === all ? '' : parent})
      return <PageBody>
        <PageHeader title={route.title}><Button onClick={create}><Plus/>New {fixed?.toLowerCase() || 'item'}</Button></PageHeader>
        <Toolbar>
          <SearchInput label={'Search ' + route.title.toLowerCase()} value={query} onChange={setQuery}/>
          {!fixed && <Filter label="All types" value={kind} onChange={setKind} options={itemKinds.slice(0, 3).map(k => [k, k])}/>}
          <Filter label="All statuses" value={status} onChange={setStatus} options={itemStatuses.map(s => [s, s])}/>
          {route.page !== 'goals' && <Filter label={'All ' + parentKind.toLowerCase() + 's'} value={parent} onChange={setParent} options={parents.map(p => [p.id, p.title])}/>}
        </Toolbar>
        {!list.length ? <Empty className="border py-12">
          <EmptyHeader><EmptyTitle>{here.length ? 'Nothing matches' : 'No ' + (fixed ? fixed.toLowerCase() : 'item') + 's yet'}</EmptyTitle>
            <EmptyDescription>{here.length ? 'Change the search or the filters.' : emptyWords[route.page]}</EmptyDescription></EmptyHeader>
        </Empty> : <>
          <div className="hidden rounded-md border @4xl:block">
            <Table className="table-fixed [&_td]:whitespace-normal [&_td]:wrap-anywhere">
              <TableHeader><TableRow>
                <TableHead className="w-1/4 pl-4">{fixed || 'Work item'}</TableHead>
                <TableHead>Status</TableHead>
                {fixed && <TableHead>Progress</TableHead>}
                <TableHead>{fixed ? 'Area' : 'Milestone'}</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Target date</TableHead>
              </TableRow></TableHeader>
              <TableBody>{list.map(x => <TableRow key={x.id} className="cursor-pointer" onClick={() => edit('items', x)}>
                <TableCell className="max-w-96 py-3 pl-4 whitespace-normal">
                  <Button variant="ghost" size="sm" className="h-auto px-0 text-left whitespace-normal" onClick={e => {e.stopPropagation(); edit('items', x)}}>{x.title}</Button>
                  <div className="mt-0.5 text-xs text-muted-foreground">{subtitle(x)}</div>
                </TableCell>
                <TableCell><StatusMark value={x.status}/></TableCell>
                {fixed && <TableCell>{data.items.some(i => i.parent === x.id) ? <Progress item={x} items={data.items}/> : muted()}</TableCell>}
                <TableCell>{muted(fixed ? x.area : titleOf(x.parent))}</TableCell>
                <TableCell>{muted(x.owner)}</TableCell>
                <TableCell>{muted(formatDate(x.due))}</TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </div>
          <ItemGroup className="divide-y rounded-md border @4xl:hidden">
            {list.map(x => <Item key={x.id} size="sm" className="rounded-md text-left" asChild>
              <Button variant="ghost" className="h-auto w-full justify-start whitespace-normal" onClick={() => edit('items', x)}>
                <ItemContent className="min-w-0">
                  <ItemTitle>{x.title}</ItemTitle>
                  <ItemDescription>{subtitle(x)}</ItemDescription>
                  {fixed && <Facts className="text-xs text-muted-foreground" items={[x.area,
                    data.items.some(i => i.parent === x.id) && <Progress item={x} items={data.items}/>]}/>}
                  {!fixed && titleOf(x.parent) && <span className="text-xs text-muted-foreground">{titleOf(x.parent)}</span>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <StatusMark value={x.status}/>
                    {x.owner && <span className="text-muted-foreground">{x.owner}</span>}
                    {x.due && <span className="text-muted-foreground">Due {formatDate(x.due)}</span>}
                  </div>
                </ItemContent>
                <ItemActions><ChevronRight className="size-4 text-muted-foreground"/></ItemActions>
              </Button>
            </Item>)}
          </ItemGroup>
        </>}
      </PageBody>
    })()}</PageState>
  </>
}
