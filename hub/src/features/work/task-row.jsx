import {ChevronRight} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Facts} from '@/components/facts'
import {StatusMark} from '@/components/status-mark'
import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {cn} from '@/lib/utils'
import {changed, needs, noteOf, stands, waitsFor} from './tasks'

// In a heading the words, not the icon, stand on the line of the count behind them.
export const onLine = 'items-baseline [&>svg]:self-center'
export const NeedsYou = ({className}) => <StatusMark value="Needs you" className={cn('font-medium text-foreground', className)}/>
export const Waits = ({task, className}) => <StatusMark value={'Waiting for ' + waitsFor(task)} className={cn('text-foreground', className)}/>
// A status in the words of the Hub. What is saved stays as it is.
export const Stands = ({task, className}) => <StatusMark value={stands(task)} className={className}/>

// One task: what it is, where it stands or what it waits for, and when that changed. The whole row opens it.
// `mark` says its status too, where the heading above does not. `milestone` is the name of what it belongs to: beside a
// status it needs more room than a phone has.
export function TaskRow({task, mark, milestone}) {
  const {edit} = useProject(), {reviewer} = useReview(), note = waitsFor(task) && task.step || noteOf(task)
  return <li><Button variant="ghost" className="hub-row h-auto w-full items-start justify-start gap-3 py-3 text-left font-normal whitespace-normal" onClick={() => edit('items', task)}>
    <span className="flex min-w-0 flex-1 flex-col gap-x-8 gap-y-1 @3xl:flex-row">
      <span className="min-w-0 flex-1">
        <span className={cn('block text-base leading-snug wrap-anywhere', task.status === 'Done' ? 'text-muted-foreground' : 'font-medium')}>{task.title}</span>
        {note && <span className="mt-0.5 line-clamp-2 max-w-prose text-sm text-muted-foreground">{note}</span>}
      </span>
      <Facts className="text-xs text-muted-foreground @3xl:w-60 @3xl:shrink-0 @3xl:flex-col @3xl:pt-0.5" items={[
        needs(task, reviewer) ? mark && <NeedsYou/> : waitsFor(task) ? <Waits task={task}/> : mark && <Stands task={task} className="text-foreground"/>, changed(task), milestone && <span className={cn(mark && 'hidden @3xl:inline')}>{milestone}</span>]}/>
    </span>
    <ChevronRight className="mt-1 size-4 text-muted-foreground" aria-hidden/>
  </Button></li>
}
export const TaskList = ({tasks, label, milestoneOf, ...props}) => <ul aria-label={label} className="divide-y">{tasks.map(t => <TaskRow key={t.id} task={t} milestone={milestoneOf?.(t)} {...props}/>)}</ul>
