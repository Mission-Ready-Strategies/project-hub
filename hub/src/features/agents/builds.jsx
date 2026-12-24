import {useState} from 'react'
import {ArrowUpToLine, CircleX, Layers, Mountain, OctagonMinus, Pause, Play} from 'lucide-react'
import {pages} from '@/app/routes'
import {TopBar} from '@/app/top-bar'
import {Menu, Switch} from '@/components/controls'
import {Facts} from '@/components/facts'
import {FileLink} from '@/components/log-view'
import {PageBody, PageHeader} from '@/components/page'
import {PageState} from '@/components/page-state'
import {Rows} from '@/components/row'
import {Answer, SectionHeader, Trouble, useFirst} from '@/components/section'
import {StatusMark} from '@/components/status-mark'
import {Button} from '@/components/ui/button'
import {useLive} from '@/hooks/use-live'
import {duration, formatTime} from '@/lib/format'
import {Ask} from './ask'
import {about, buildsLeft, failedBuilds, gathered, spoken} from './line-state'

const size = bytes => (bytes / 1e9).toFixed(1) + ' GB'
const choices = (most, value, words) => [...new Set([...Array.from({length: most}, (_, i) => i + 1), value])].toSorted((a, b) => a - b).map(n => [String(n), words(n)])
const log = b => '/api/builds/log?id=' + b.id
const FEW = 5

// `ask` is the build that is about to be stopped, for the question under its row.
function Job({build, status, facts, latest, ask, close, act, children}) {
  const waits = !!build.why
  return <li className="py-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-medium wrap-anywhere">{build.name}{build.more > 0 && ' and ' + build.more + ' more'}</h3>
        <Facts className="mt-1 text-xs text-muted-foreground tabular-nums" items={[build.kind, build.big && 'Large scene', ...facts, build.by && 'For brief ' + build.by.match(/^\d+/)?.[0]]}/>
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}<StatusMark value={status} className="text-sm font-medium"/></div>
    </div>
    {ask?.id === build.id && <Ask className="mt-3" question={waits ? 'Take it out of the line?' : 'Stop it?'} keep={waits ? 'Leave it in' : 'Let it finish'} confirm={waits ? 'Take out' : 'Stop'} back={'stop-' + build.id} close={close} onConfirm={() => act({action: 'stop', id: build.id})}>
      {waits ? 'It is not made. Whoever started it sees that it was taken out.' : 'Blender closes and what it was making is lost.'}</Ask>}
    {latest && <p className="mt-1.5 truncate font-mono text-xs text-muted-foreground" title={latest}>{latest}</p>}
  </li>
}

// Builds of one name that ended close together, each with its log.
const span = list => { const s = list.map(b => b.seconds), [low, high] = [Math.min(...s), Math.max(...s)].map(n => duration(n * 1000)); return 'Took ' + (low === high ? low : low + ' to ' + high) }
function Work({work: {name, builds}, now}) {
  const [shown, more] = useFirst(builds, 3)
  return <li className="py-3.5">
    <h3 className="font-medium wrap-anywhere">{name}</h3>
    <Facts className="mt-0.5 text-xs text-muted-foreground tabular-nums" items={[builds.length > 1 && builds.length + ' times', span(builds)]}/>
    <ul className="mt-2 space-y-1 text-xs text-muted-foreground tabular-nums">{shown.map(b => <li key={b.id} className="flex flex-wrap items-center gap-x-3">
      <StatusMark value={b.exit === undefined ? 'Ended' : b.exit === 0 ? 'Done' : b.exit === 'stopped' ? 'Stopped' : 'Failed'}/>{formatTime(b.ended, now)}{b.exit !== undefined && <FileLink label="Log" href={log(b)}/>}</li>)}</ul>
    {more}
  </li>
}
function Made({list, now}) {
  const [shown, more] = useFirst(list, FEW, 20)
  return <section className="mb-8"><SectionHeader title="Made lately"/><Rows>{shown.map(g => <Work key={g.builds.at(-1).id} work={g} now={now}/>)}</Rows>{more}</section>
}
function Failing({list, now}) {
  const [shown, more] = useFirst(list, FEW)
  return <section className="mb-10"><SectionHeader title="Still failing" count={list.length}/>
    <Rows>{shown.map(b => <li key={b.id} className="flex items-start gap-2.5 py-3">
      <CircleX aria-label="Failed" className="mt-0.5 size-4 shrink-0 text-destructive"/>
      <div className="min-w-0 flex-1"><p className="leading-snug font-medium wrap-anywhere">{b.name}</p><p className="mt-0.5 text-xs"><FileLink label="Log" href={log(b)}/></p></div>
      <span className="shrink-0 text-xs leading-5 text-muted-foreground tabular-nums">{formatTime(b.ended, now)}</span></li>)}</Rows>{more}</section>
}

export function Builds() {
  const {data, error, act} = useLive('/api/builds', 2000), [stop, setStop] = useState(null)
  const title = pages.find(([id]) => id === 'builds')[1]
  return <>
    <TopBar crumbs={[['Work'], [title]]}/>
    <PageState data={data} error={data ? '' : error} label="the Blender line">{data && (() => {
      const {now, running, waiting, finished, settings, free} = data
      // A project's own line may not know how to stop a build, or how one ended.
      const canStop = settings.stop !== false, asking = {ask: stop, close: () => setStop(null), act}
      const short = running.length > 0 && free !== null && free < settings.minFreeMemory
      const busy = running.length + waiting.length, left = buildsLeft(data, now), amounts = [running.length > 0 && running.length + ' in progress', waiting.length > 0 && waiting.length + ' in line'].filter(Boolean).join(', ')
      const groups = gathered(finished), broken = failedBuilds(data)
      return <PageBody className="max-w-4xl">
        <PageHeader title={title}/>
        <Answer className="mb-6 tabular-nums" detail={left > 0 && waiting.length > 0 && amounts + '. If nothing new joins.'}>{left > 0 && waiting.length > 0 ? about(left) + ' until the line is free' : amounts || 'Blender has nothing to do'}</Answer>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md border bg-card p-4">
          <div className="min-w-0">
            <p className="font-medium">{settings.paused ? 'The line is paused' : 'The line is moving'}</p>
            <p className="text-sm text-muted-foreground tabular-nums">{settings.paused ? 'What is in progress finishes. Nothing new starts.' : free === null ? 'The next one starts when there is room.' : free + '% of memory is free. ' + (short ? 'The next one waits for more.' : 'The next one starts when there is room.')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Menu label="Models at once" icon={Layers} value={String(settings.limit)} onChange={v => act({action: 'limit', value: Number(v)})} items={choices(settings.most || 8, settings.limit, n => n === 1 ? '1 model at once' : n + ' models at once')}/>
            {settings.bigLimit && <Menu label="Large scenes at once" icon={Mountain} value={String(settings.bigLimit)} onChange={v => act({action: 'bigLimit', value: Number(v)})} items={choices(4, settings.bigLimit, n => n === 1 ? '1 large scene' : n + ' large scenes')}/>}
            <Button variant="outline" className="max-sm:h-11" onClick={() => act({action: settings.paused ? 'resume' : 'pause'})}>{settings.paused ? <Play/> : <Pause/>}{settings.paused ? 'Resume' : 'Pause'}</Button>
          </div>
        </div>
        {broken.length > 0 && <Failing list={broken} now={now}/>}
        {data.asked > 0 && <div role="status" className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md border border-ring bg-selected p-4 text-selected-foreground">
          <div className="min-w-0 max-w-prose"><p className="font-medium">ChatGPT needs Blender. Let the Hub run it?</p>
            <p className="text-sm">It then has the same access to this computer that you have.</p></div>
          <Button className="max-sm:h-11" onClick={() => act({action: 'handOff', value: true}, 'The Hub runs it from now on')}>Let the Hub run it</Button></div>}
        <Trouble error={error && error + ' The line carries on without the Hub.'} className="mb-6"/>
        {busy > 0 && <section className="mb-10">
          <SectionHeader title="Now" count={busy}/>
          <Rows>
            {running.map(b => <Job key={b.id} build={b} status="In progress" latest={b.latest} {...asking} facts={[duration(now - b.started) + ' so far', b.usual && 'Usually ' + duration(b.usual * 1000), b.memory && size(b.memory) + ' of memory']}>
              {canStop && <Button id={'stop-' + b.id} size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" disabled={b.stopping} onClick={() => setStop(b)}><OctagonMinus/>{b.stopping ? 'Stopping' : 'Stop'}</Button>}</Job>)}
            {waiting.map((b, i) => <Job key={b.id} build={b} status="In line" {...asking} facts={[b.why, 'In line for ' + spoken(now - b.created), b.usual && 'Usually ' + duration(b.usual * 1000)]}>
              {i > 0 && <Button size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" onClick={() => act({action: 'first', id: b.id}, b.name + ' goes next')}><ArrowUpToLine/><span className="max-sm:sr-only">Move to the front</span></Button>}
              {canStop && <Button id={'stop-' + b.id} size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" onClick={() => setStop(b)}><OctagonMinus/>Take out</Button>}</Job>)}
          </Rows>
        </section>}
        {groups.length > 0 && <Made list={groups} now={now}/>}
        {settings.handOff && <div className="mt-10 flex min-h-11 items-center justify-between gap-4 border-t pt-4">
          <label htmlFor="hand-off" className="text-sm"><span className="font-medium">Let ChatGPT use Blender on this computer</span><span className="block text-muted-foreground">Blender cannot start inside it on a Mac. Turned off, those builds wait for you.</span></label>
          <Switch id="hand-off" checked onCheckedChange={() => act({action: 'handOff', value: false}, 'ChatGPT builds wait for you again')}/>
        </div>}
      </PageBody>
    })()}</PageState>
  </>
}
