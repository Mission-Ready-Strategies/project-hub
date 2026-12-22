import {useEffect, useState} from 'react'
import {ArrowUpToLine, EllipsisVertical, Hand, OctagonMinus, Pause, Pencil, Play, Plus, RotateCcw, Trash2, Users} from 'lucide-react'
import {toast} from 'sonner'
import {TopBar} from '@/app/top-bar'
import {Count, Menu, Notice} from '@/components/controls'
import {Facts} from '@/components/facts'
import {FileLink, LogView} from '@/components/log-view'
import {PageBody, PageHeader, SectionHeader} from '@/components/page'
import {PageState} from '@/components/page-state'
import {ConfirmDialog} from '@/components/prompt-dialog'
import {StatusMark, runStatuses} from '@/components/status-mark'
import {Button} from '@/components/ui/button'
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu'
import {Progress} from '@/components/ui/progress'
import {useLive} from '@/hooks/use-live'
import {getJson} from '@/lib/api'
import {duration, formatTime, plural, thousands} from '@/lib/format'
import {cn} from '@/lib/utils'
import {BriefDialog} from './brief-dialog'

export const runWord = {running: 'Running', queued: 'Waiting', held: 'On hold', paused: 'Paused', review: 'Waiting for review', done: 'Done', failed: 'Failed', stopped: 'Stopped'}
const effortWord = {xhigh: 'extra high'}

function timing(a, now) {
  if (a.status === 'running') return a.started ? duration(now - a.started) + ' so far' : null
  if (a.ended && a.started) return 'Took ' + duration(a.ended - a.started) + ', ' + formatTime(a.ended, now, 'ended')
  return null
}
const usually = u => u && (u.low === u.high ? 'Usually ' + duration(u.middle * 1000) : 'Usually ' + duration(u.low * 1000) + ' to ' + duration(u.high * 1000))

export function AgentRow({agent: a, now, act, edit, makers, blocked, compact}) {
  const [ask, setAsk] = useState(null)
  const brief = a.source === 'brief', close = () => setAsk(null), did = (action, done) => act({action, id: a.id}, done)
  const actions = !act ? [] : brief ? [
    ['held', 'stopped', 'failed', 'done'].includes(a.status) && [a.status === 'held' ? 'Add to the queue' : 'Run again', a.status === 'held' ? Play : RotateCcw, () => did('queue', 'In the queue')],
    a.status === 'queued' && ['Move to the front', ArrowUpToLine, () => did('first', 'Moved to the front')],
    a.status === 'queued' && ['Put on hold', Hand, () => did('hold', 'On hold')],
    a.status !== 'running' && ['Edit', Pencil, () => edit(a)],
    a.status !== 'running' && ['Delete', Trash2, () => setAsk('delete'), true],
  ].filter(Boolean) : a.source === 'manual' ? [['Remove from this list', Trash2, () => act({action: 'forget', other: a.id})]] : []
  return <li className="py-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-medium wrap-anywhere">{a.name}</h3>
        <Facts className="mt-1 text-xs text-muted-foreground tabular-nums" items={[
          <span className="font-medium text-foreground">{a.who}</span>, a.model, a.effort && (effortWord[a.effort] || a.effort) + ' effort', timing(a, now), a.status === 'running' && a.seen && 'Last step ' + duration(now - a.seen) + ' ago', usually(a.usual),
          a.tokens?.total > 0 && thousands(a.tokens.total) + ' tokens', a.lane && 'Lane ' + a.lane, a.source === 'session' && 'Started in a ' + a.who + ' session',
        ]}/>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <StatusMark value={runWord[a.status]} list={runStatuses} className="text-sm font-medium"/>
        {a.status === 'running' && brief && act && <Button size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" onClick={() => setAsk('stop')}><OctagonMinus/>Stop</Button>}
        {actions.length > 0 && <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={'Actions for ' + a.name} className="text-muted-foreground max-sm:size-11"><EllipsisVertical/></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">{actions.map(([label, Icon, go, danger]) => <DropdownMenuItem key={label} variant={danger ? 'destructive' : 'default'} onSelect={go}><Icon/>{label}</DropdownMenuItem>)}</DropdownMenuContent>
        </DropdownMenu>}
      </div>
    </div>
    {blocked && <p className="mt-1.5 text-sm text-muted-foreground">{blocked}</p>}
    {a.why && <p className="mt-1.5 text-sm text-destructive wrap-anywhere">{a.why}</p>}
    {a.refused && <p className="mt-1.5 max-w-prose text-sm text-muted-foreground wrap-anywhere">Claude was not allowed to run <span className="font-mono text-xs text-foreground">{a.refused[0]}</span>{a.refused.length > 1 && ' and ' + plural(a.refused.length - 1, 'more command')}. Commands it may run are listed under agents in hub.config.json.</p>}
    {a.note && <p className="mt-1.5 max-w-prose text-sm text-muted-foreground wrap-anywhere">{a.note}</p>}
    {a.latest && <p className={cn('mt-1.5 max-w-prose text-sm whitespace-pre-line wrap-anywhere', a.status === 'running' ? 'line-clamp-4' : 'line-clamp-3')}>{a.latest}</p>}
    {!compact && (brief ? a.report || a.tail : a.brief || a.report || a.tail) && <div className="mt-2 space-y-1">
      <Facts className="items-center text-xs" items={[a.brief && <FileLink label="Brief" href={a.brief.url}/>, a.report && <FileLink label="Report" href={a.report.url}/>]}/>
      {a.tail && <LogView name={a.name} lines={a.tail} full={a.log?.url || '/api/agents/log?id=' + a.id}/>}
    </div>}
    {ask === 'stop' && <ConfirmDialog title={'Stop "' + a.name + '"?'} description="The agent ends where it is. Files it already changed stay as they are." keep="Let it run" confirm="Stop" close={close} onConfirm={() => did('stop', 'Stopping')}/>}
    {ask === 'delete' && <ConfirmDialog title={'Delete "' + a.name + '"?'} description="The brief and its log are deleted. A finished report stays in Planning/reports." confirm="Delete" close={close} onConfirm={() => did('delete', 'Brief deleted')}/>}
  </li>
}

function Group({title, agents, empty, limit = Infinity, children, row}) {
  const [all, setAll] = useState(false)
  if (!agents.length && !empty) return null
  const shown = all ? agents : agents.slice(0, limit)
  return <section className="mb-10">
    <SectionHeader title={<>{title} <Count className="ml-1">{agents.length}</Count></>}>{children}</SectionHeader>
    {agents.length ? <ul className="divide-y border-b">{shown.map(row)}</ul> : <p className="py-4 text-sm text-muted-foreground">{empty}</p>}
    {shown.length < agents.length && <Button variant="ghost" size="sm" className="mt-2 max-sm:h-11" onClick={() => setAll(true)}>Show all {agents.length}</Button>}
  </section>
}

// How much of each plan is gone, straight from what the two command lines report.
function Usage({usage, makers, now}) {
  return <section className="mb-10" aria-labelledby="usage">
    <div className="border-b pb-2"><h2 id="usage" className="flex min-h-9 items-center text-base font-semibold">Plan usage</h2></div>
    <dl className="divide-y border-b">
      {usage.map(u => <div key={u.agent} className="grid gap-x-6 gap-y-2 py-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <dt className="font-medium">{makers[u.agent].label}</dt>
        <dd className="grid gap-x-8 gap-y-2 @2xl:grid-cols-2">
          {u.limits?.windows.length ? u.limits.windows.map(w => {
            const past = w.resets && w.resets < now, used = past ? 0 : w.used
            return <div key={w.label} className="min-w-0">
              <div className="flex justify-between gap-3 text-sm tabular-nums"><span>{w.label} limit</span><span className={used >= 90 ? 'font-medium text-destructive' : undefined}>{used}% used</span></div>
              <Progress value={used} aria-label={makers[u.agent].label + ' ' + w.label + ' limit used'} className="mt-1.5 h-2 bg-secondary"/>
              <p className="mt-1 text-xs text-muted-foreground">{past ? formatTime(w.resets, now, 'Reset') : w.resets ? formatTime(w.resets, now, 'Resets') : formatTime(u.limits.at, now, 'Read')}</p>
            </div>
          }) : <p className="text-sm text-muted-foreground">Limits show after its first run.</p>}
          {u.tokens.week > 0 && <p className="text-xs text-muted-foreground tabular-nums @2xl:col-span-2">Briefs used {thousands(u.tokens.today)} tokens today and {thousands(u.tokens.week)} in the last seven days.</p>}
        </dd>
      </div>)}
    </dl>
  </section>
}

export function Agents() {
  const {data, error, act} = useLive('/api/agents', 3000)
  const [brief, setBrief] = useState(null)
  // "Brief an agent" beside an asset lands here with its notes written out.
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('brief')
    if (!id) return
    history.replaceState(null, '', location.pathname)
    getJson('/api/agents/draft?id=' + encodeURIComponent(id)).then(setBrief).catch(e => toast.error(e.message))
  }, [])
  return <>
    <TopBar crumbs={[['Work'], ['Agents']]}/>
    <PageState data={data} error={data ? '' : error} label="the agents">{data && (() => {
      const {queue, makers, now, usage} = data, of = (...s) => data.agents.filter(a => s.includes(a.status))
      const running = of('running').toSorted((a, b) => (b.started || 0) - (a.started || 0)), briefs = of('queued').filter(a => a.source === 'brief').length, waiting = of('queued').toSorted((a, b) => b.priority - a.priority)
      const busy = new Set(running.map(a => a.lane).filter(Boolean)), free = queue.limit - running.filter(a => a.source === 'brief').length
      const why = a => !queue.on || a.source !== 'brief' ? null : a.lane && busy.has(a.lane) ? 'Waits for the lane "' + a.lane + '" to be free' : free <= 0 ? 'Waits for a free place' : 'Starts in a moment'
      const row = extra => a => <AgentRow key={a.source + a.id} agent={a} {...{now, act, makers}} edit={setBrief} {...extra?.(a)}/>
      return <PageBody className="max-w-4xl">
        <PageHeader title="Agents"><Button onClick={() => setBrief({})}><Plus/>New brief</Button></PageHeader>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md border bg-card p-4">
          <div className="min-w-0">
            <p className="font-medium">{queue.on ? 'The queue is on' : 'The queue is paused'}</p>
            <p className="text-sm text-muted-foreground">{queue.on ? 'Waiting briefs start by themselves when there is room.' : briefs ? plural(briefs, 'brief') + (briefs === 1 ? ' waits' : ' wait') + ' for you to turn it on. Running agents carry on.' : 'Nothing starts until you turn it on.'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Menu label="Agents at once" icon={Users} value={String(queue.limit)} onChange={v => act({action: 'limit', value: Number(v)})}
              items={[...new Set([1, 2, 3, 4, 5, 6, 8, 10, 15, 20, queue.limit])].toSorted((a, b) => a - b).map(n => [String(n), plural(n, 'agent') + ' at once'])}/>
            <Button variant="outline" className="max-sm:h-11" onClick={() => act({action: queue.on ? 'off' : 'on'}, queue.on ? 'The queue is paused' : 'The queue is on')}>{queue.on ? <Pause/> : <Play/>}{queue.on ? 'Pause' : 'Turn it on'}</Button>
          </div>
        </div>
        {error && <Notice className="mb-6">{error}</Notice>}
        <Group title="Running" agents={running} empty="No agent is running." row={row()}/>
        <Group title="Waiting for review" agents={of('review').toSorted((a, b) => (b.ended || 0) - (a.ended || 0))} limit={8} row={row()}/>
        <Group title="Paused" agents={of('paused')} row={row()}/>
        <Group title="Waiting" agents={waiting} row={row(a => ({blocked: why(a)}))}/>
        <Group title="On hold" agents={of('held')} row={row()}/>
        <Group title="Finished" agents={of('done', 'failed', 'stopped').toSorted((a, b) => (b.ended || 0) - (a.ended || 0))} limit={8} row={row()}/>
        <Usage {...{usage, makers, now}}/>
        {brief && <BriefDialog key={brief.id || 'new'} brief={brief} makers={makers} queueOn={queue.on} act={act} close={() => setBrief(null)}/>}
      </PageBody>
    })()}</PageState>
  </>
}
