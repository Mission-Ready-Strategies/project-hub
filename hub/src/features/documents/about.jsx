import {useProject} from '@/app/project'
import {Facts} from '@/components/facts'
import {Fold} from '@/components/fold'
import {Row, Rows} from '@/components/row'
import {TextLink} from '@/components/text-link'
import {TaskList} from '@/features/work/task-row'
import {useFolds} from '@/hooks/use-folds'
import {formatDate} from '@/lib/format'
import {addressOf, Came, tasksOf} from './shelves'

const kinds = {research: 'What we found out', checks: 'Report of a check'}

// What stands above the text of a document that is only read here: its name, its answer and the tasks that came of it.
export function About({doc}) {
  const {data} = useProject(), folds = useFolds('hub.document.folds'), page = doc.of && data.documents.find(d => d.id === doc.of)
  const tasks = tasksOf(doc, data.items)
  return <header className="mb-6 max-w-3xl">
    <h1 className="text-3xl leading-tight font-semibold wrap-anywhere">{doc.title}</h1>
    {doc.answer && <p className="mt-3 text-lg leading-relaxed">{doc.answer}</p>}
    <Facts className="mt-2 text-sm text-muted-foreground" items={[kinds[doc.shelf], page && <span>Notes behind <TextLink href={addressOf(page.id)} className="text-info">{page.title}</TextLink></span>, formatDate(doc.date), doc.state === 'old' && 'Old, kept for the record']}/>
    {tasks.length > 0 && <Fold as="h2" folds={folds} id={'came-' + doc.id} start={tasks.length < 4} title="What came of it" facts={[<Came tasks={tasks}/>]} className="mt-5">
      <TaskList tasks={tasks} label="Tasks that came of it" mark/></Fold>}
  </header>
}

// The longer notes a page was written from, after its text.
export function Notes({doc}) {
  const {data} = useProject(), folds = useFolds('hub.document.folds'), notes = data.documents.filter(d => d.of === doc.id)
  return notes.length > 0 && <Fold as="h2" folds={folds} id={'notes-' + doc.id} title="Notes behind it" count={notes.length} className="mt-10 max-w-3xl">
    <Rows>{notes.map(n => <Row key={n.id} href={addressOf(n.id)} title={n.title}/>)}</Rows></Fold>
}
