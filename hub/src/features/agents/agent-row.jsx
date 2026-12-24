import {useState} from 'react'
import {ArrowUpToLine, ChevronDown, Hand, OctagonMinus, Pencil, Play, RotateCcw, ScrollText, Trash2} from 'lucide-react'
import {Facts} from '@/components/facts'
import {RowFold} from '@/components/fold'
import {FileLink, LogView} from '@/components/log-view'
import {StatusMark} from '@/components/status-mark'
import {Button} from '@/components/ui/button'
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from '@/components/ui/collapsible'
import {ago, duration, formatTime, plural, thousands} from '@/lib/format'
import {cn} from '@/lib/utils'
import {Ask} from './ask'

const effortWord = {xhigh: 'extra high'}

const took = a => a.ended && a.started && a.ended > a.started && 'Took ' + duration(a.ended - a.started)
const usually = u => u && (u.low === u.high ? 'Usually ' + duration(u.middle * 1000) : 'Usually ' + duration(u.low * 1000) + ' to ' + duration(u.high * 1000))

// What it said last, as it wrote it: names of branches and files, so it stays behind the same words as a log.
function LastMessage({children}) {
  const [open, setOpen] = useState(false)
  return <Collapsible open={open} onOpenChange={setOpen}>
    <CollapsibleTrigger asChild>
      <Button variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground max-sm:h-11"><ScrollText/>{open ? 'Hide log' : 'Show log'}<ChevronDown className={cn('transition-transform', open && 'rotate-180')}/></Button>
    </CollapsibleTrigger>
    <CollapsibleContent className="mt-1 max-w-prose"><p className="font-medium">Last message</p><p className="mt-0.5 whitespace-pre-line text-muted-foreground wrap-anywhere">{children}</p></CollapsibleContent>
  </Collapsible>
}

// One agent in one line: its name, how it is, and one sentence when it has one. Everything else is one press away.
// `state` is a status, or nothing when the time alone says enough. `below` puts it under the sentence at any width.
// `unseen` is who still has to look at what it did. The page keeps which rows are `open`, so that one stays open when its agent
// moves to another list.
export function AgentRow({agent: a, now, name = a.name, state, line, time, below, unseen, act, edit, queueOn, open, setOpen}) {
  const [ask, setAsk] = useState(null), key = a.source + '-' + a.id + '-'
  const brief = a.source === 'brief', close = () => setAsk(null), did = (action, done) => act({action, id: a.id}, done)
  const actions = brief ? [
    a.status === 'running' && ['Stop', OctagonMinus, () => setAsk('stop')],
    ['held', 'stopped', 'failed', 'done'].includes(a.status) && [a.status === 'held' ? 'Start' : 'Run again', a.status === 'held' ? Play : RotateCcw, () => did('queue', queueOn ? 'It starts when there is room' : 'It starts when you press Resume')],
    a.status === 'queued' && ['Move to the front', ArrowUpToLine, () => did('first', 'Moved to the front')],
    a.status === 'queued' && ['Hold it back', Hand, () => did('hold', 'It waits for you')],
    a.status !== 'running' && ['Edit', Pencil, () => edit(a)],
    a.status !== 'running' && ['Delete', Trash2, () => setAsk('delete')],
  ].filter(Boolean) : a.source === 'manual' ? [['Remove from this list', Trash2, () => setAsk('forget')]] : []
  const question = {
    stop: {question: 'Stop this agent?', children: 'It ends where it is. Files it already changed stay as they are.', keep: 'Let it work', confirm: 'Stop', back: key + 'Stop', onConfirm: () => did('stop', 'Stopping')},
    delete: {question: 'Delete this task?', children: 'The task and its log are gone for good. Its report stays.', confirm: 'Delete', back: key + 'Delete', onConfirm: () => did('delete', 'Deleted')},
    forget: {question: 'Remove it from this list?', children: 'What is written here about it is gone for good. The agent itself goes on.', confirm: 'Remove', back: key + 'Remove from this list', onConfirm: () => act({action: 'forget', other: a.id}, 'Removed')},
  }[ask]
  const files = [a.brief && <FileLink label="The task" href={a.brief.url}/>, a.report && <FileLink label="Result" href={a.report.url}/>].filter(Boolean)
  return <RowFold open={open} onOpenChange={setOpen} lineClass="items-start font-normal" bodyClass="space-y-2 pt-1 pb-4 text-sm" line={<>
    <span className={'flex min-w-0 flex-1 flex-col gap-x-6 gap-y-1' + (below ? '' : ' sm:flex-row sm:items-start sm:justify-between')}>
      <span className="min-w-0"><span className="block text-base leading-snug font-medium wrap-anywhere">{name}</span>
        {line && <span className="mt-0.5 block max-w-prose text-sm text-muted-foreground wrap-anywhere">{line}</span>}</span>
      {(state || time) && <span className="flex min-h-5.5 shrink-0 flex-wrap items-center gap-x-3 text-sm text-muted-foreground tabular-nums">{state && <StatusMark value={state} className="text-foreground"/>}{time && <span className={below ? '' : 'sm:min-w-20 sm:text-right'}>{time}</span>}</span>}
    </span></>}>
    {a.note && a.note !== line && <p className="max-w-prose wrap-anywhere">{a.note}</p>}
    {a.why && a.why !== line && <p className="max-w-prose text-destructive wrap-anywhere">{a.why}</p>}
    {a.refused && <p className="max-w-prose text-muted-foreground wrap-anywhere">Claude was not allowed to run <span className="font-mono text-xs text-foreground">{a.refused[0]}</span>{a.refused.length > 1 && ' and ' + plural(a.refused.length - 1, 'more command')}.</p>}
    {unseen && <p>{unseen} still has to look at what it did.</p>}
    <Facts className="text-xs text-muted-foreground tabular-nums" items={[a.who, a.model, a.effort && (effortWord[a.effort] || a.effort) + ' effort', a.started && formatTime(a.started, now, 'Started'), took(a), a.status === 'running' && a.seen && 'Last step ' + ago(a.seen, now).toLowerCase(), usually(a.usual),
      a.tokens?.total > 0 && thousands(a.tokens.total) + ' tokens', a.lane && 'Takes turns with ' + a.lane]}/>
    {(files.length > 0 || a.tail || a.latest) && <div>
      <Facts className="items-center max-sm:[&_a]:min-h-11" items={files}/>
      {a.tail ? <LogView name={a.name} lines={a.tail} full={a.log?.url || '/api/agents/log?id=' + a.id}/> : a.latest && <LastMessage>{a.latest}</LastMessage>}
    </div>}
    {question ? <Ask key={ask} {...question} close={close} className="max-w-prose"/> : actions.length > 0 && <div className="flex flex-wrap gap-2">{actions.map(([label, Icon, go]) => <Button key={label} id={key + label} size="sm" variant="outline" className={cn('max-sm:h-11', label === 'Delete' && 'text-destructive')} onClick={go}><Icon/>{label}</Button>)}</div>}
  </RowFold>
}
