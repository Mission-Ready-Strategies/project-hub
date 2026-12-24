import {ExternalLink, TriangleAlert} from 'lucide-react'
import {Facts} from '@/components/facts'
import {Fold} from '@/components/fold'
import {Row, Rows} from '@/components/row'
import {SectionHeader, useFirst} from '@/components/section'
import {StatusMark} from '@/components/status-mark'
import {onLine} from '@/features/work/task-row'
import {dayName, plural, today} from '@/lib/format'
import {cn} from '@/lib/utils'

export const addressOf = id => '/documents/' + id.split('/').map(encodeURIComponent).join('/')

// What came of a page: how many of its tasks are done.
export const tasksOf = (doc, items) => items.filter(i => doc.tasks?.includes(i.id))
export function Came({tasks, className}) {
  const done = tasks.filter(t => t.status === 'Done').length, moves = done > 0 || tasks.some(t => t.status === 'In progress')
  return <StatusMark className={cn(onLine, className)} value={done === tasks.length ? 'Done' : moves ? 'In progress' : 'Queued'}
    word={done < tasks.length ? `${done} of ${plural(tasks.length, 'task')} done` : tasks.length > 1 ? `All ${tasks.length} tasks done` : 'Done'}/>
}

// The answer stands in the list, so most pages need not be opened.
export function Research({documents, items}) {
  const pages = documents.filter(d => d.shelf === 'research').toSorted((a, b) => (a.state === 'old') - (b.state === 'old') || (b.date || '').localeCompare(a.date || '') || (b.modifiedAt || 0) - (a.modifiedAt || 0))
  const [shown, more] = useFirst(pages, 8)
  if (!pages.length) return null
  return <section aria-labelledby="research" className="mb-8">
    <SectionHeader id="research" title="What we found out" count={pages.length}/>
    <Rows>{shown.map(d => <Row key={d.id} href={addressOf(d.id)} title={d.title} detail={<>
      <span className="line-clamp-4 max-w-prose sm:line-clamp-none">{d.answer}</span>
      <Facts className="mt-1.5 items-baseline text-foreground" items={[tasksOf(d, items).length > 0 && <Came tasks={tasksOf(d, items)}/>, <span className="text-muted-foreground">{dayName(d.date)}</span>, d.state === 'old' && <span className="text-muted-foreground">Old, kept for the record</span>]}/>
    </>}/>)}</Rows>
    {more}
  </section>
}

function Day({reports}) {
  const [shown, more] = useFirst(reports, 12)
  return <><Rows>{shown.map(d => <Row key={d.id} href={addressOf(d.id)} title={d.title} detail={d.answer && <span className="line-clamp-2">{d.answer}</span>}/>)}</Rows>{more}</>
}

// There are more of them every day, so they stay folded: by day, the newest first.
export function Checks({documents, folds}) {
  const now = today(), reports = documents.filter(d => d.shelf === 'checks'), days = Map.groupBy(reports, d => d.date > now ? now : d.date || '')
  return reports.length > 0 && <Fold as="h2" folds={folds} id="documents-checks" title="Reports of checks" count={reports.length} className="mb-2">
    <div className="pl-4">{[...days].toSorted(([a], [b]) => b.localeCompare(a)).map(([day, list], i) => <Fold key={day} as="h3" folds={folds} id={'documents-checks-' + day} start={!i} title={day ? dayName(day) : 'No day'} count={list.length}>
      <Day reports={list}/></Fold>)}</div>
  </Fold>
}

// A page somebody else wrote. It opens beside the Hub.
const host = url => { try { return new URL(url).host.replace(/^www\./, '') } catch { return '' } }
const Source = ({page}) => <li><a href={page.url} target="_blank" rel="noopener noreferrer" className="hub-row flex min-h-11 items-center gap-3 py-2.5 text-sm outline-none">
  <span className="min-w-0 flex-1 wrap-anywhere"><span className="block font-medium">{page.title}</span><Facts className="mt-0.5 text-muted-foreground" items={[host(page.url), page.date && dayName(page.date)]}/></span>
  <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-label="Opens in a new tab"/>
</a></li>
export function SourceRows({pages, first = 12}) {
  const [shown, more] = useFirst(pages, first, 50)
  return <><Rows>{shown.map(p => <Source key={p.file} page={p}/>)}</Rows>{more}</>
}
export const Sources = ({sources, folds}) => sources?.length > 0 && <Fold as="h2" folds={folds} id="documents-sources" title="Pages of others we read" count={sources.length} className="mb-2">
  <SourceRows pages={sources.toSorted((a, b) => b.date.localeCompare(a.date))}/></Fold>

// Claude repairs these, so it says that first. `text` is what is wrong with a file.
export const outOfPlace = n => n === 1 ? 'A document is out of place' : n + ' documents are out of place'
export function OutOfPlace({problems, folds}) {
  return problems?.length > 0 && <Fold as="h2" folds={folds} id="documents-problems" icon={TriangleAlert} tone="text-warning" title={outOfPlace(new Set(problems.map(p => p.file)).size)} facts={['Claude puts that right']} className="mb-6">
    <Rows>{problems.map((p, i) => <li key={i} className="py-2.5 text-sm"><span className="block font-medium">{p.text}</span><span className="mt-0.5 block text-muted-foreground wrap-anywhere">{p.file}</span></li>)}</Rows>
  </Fold>
}
