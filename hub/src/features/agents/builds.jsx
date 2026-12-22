import {useState} from 'react'
import {ArrowUpToLine, Layers, Mountain, OctagonMinus, Pause, Play} from 'lucide-react'
import {TopBar} from '@/app/top-bar'
import {Count, Menu, Notice, Switch} from '@/components/controls'
import {Facts} from '@/components/facts'
import {FileLink} from '@/components/log-view'
import {PageBody, PageHeader, SectionHeader} from '@/components/page'
import {PageState} from '@/components/page-state'
import {ConfirmDialog} from '@/components/prompt-dialog'
import {StatusMark, runStatuses} from '@/components/status-mark'
import {Button} from '@/components/ui/button'
import {useLive} from '@/hooks/use-live'
import {duration, formatTime} from '@/lib/format'

const size = bytes => (bytes / 1e9).toFixed(1) + ' GB'
const choices = (most, value, words) => [...new Set([...Array.from({length: most}, (_, i) => i + 1), value])].toSorted((a, b) => a - b).map(n => [String(n), words(n)])

function Row({build, status, facts, latest, children}) {
  return <li className="py-3.5">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-medium wrap-anywhere">{build.name}{build.more > 0 && ' and ' + build.more + ' more'}</h3>
        <Facts className="mt-1 text-xs text-muted-foreground tabular-nums" items={[build.kind, build.big && 'Large scene', ...facts, build.by && 'For brief ' + build.by.match(/^\d+/)?.[0]]}/>
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}<StatusMark value={status} list={runStatuses} className="min-w-20 text-sm font-medium"/></div>
    </div>
    {latest && <p className="mt-1.5 truncate font-mono text-xs text-muted-foreground" title={latest}>{latest}</p>}
  </li>
}

export function Builds() {
  const {data, error, act} = useLive('/api/builds', 2000)
  const [stop, setStop] = useState(null), [all, setAll] = useState(false)
  return <>
    <TopBar crumbs={[['Work'], ['Blender builds']]}/>
    <PageState data={data} error={data ? '' : error} label="the Blender line">{data && (() => {
      const {now, running, waiting, finished, settings, free} = data
      // A project's own line may not know how to stop a build, or how one ended.
      const canStop = settings.stop !== false
      const short = running.length > 0 && free !== null && free < settings.minFreeMemory
      return <PageBody className="max-w-4xl">
        <PageHeader title="Blender builds" description="Builds take turns, so the computer never runs out of memory."/>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md border bg-card p-4">
          <div className="min-w-0">
            <p className="font-medium">{settings.paused ? 'The line is paused' : 'The line is moving'}</p>
            <p className="text-sm text-muted-foreground tabular-nums">{settings.paused ? 'What is building finishes. Nothing new starts.' : free === null ? 'Builds start as places come free.' : free + '% of memory is free. ' + (short ? 'The next build waits until it is back above ' + settings.minFreeMemory + '%.' : 'A build starts when there is a place.')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Menu label="Builds at once" icon={Layers} value={String(settings.limit)} onChange={v => act({action: 'limit', value: Number(v)})} items={choices(settings.most || 8, settings.limit, n => n === 1 ? '1 build at once' : n + ' builds at once')}/>
            {settings.bigLimit && <Menu label="Large scenes at once" icon={Mountain} value={String(settings.bigLimit)} onChange={v => act({action: 'bigLimit', value: Number(v)})} items={choices(4, settings.bigLimit, n => n === 1 ? '1 large scene' : n + ' large scenes')}/>}
            <Button variant="outline" className="max-sm:h-11" onClick={() => act({action: settings.paused ? 'resume' : 'pause'})}>{settings.paused ? <Play/> : <Pause/>}{settings.paused ? 'Resume' : 'Pause'}</Button>
          </div>
        </div>
        {data.asked > 0 && <div role="status" className="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md border border-ring bg-selected p-4 text-selected-foreground">
          <div className="min-w-0 max-w-prose"><p className="font-medium">ChatGPT is waiting to build</p>
            <p className="text-sm">Blender cannot start inside its sandbox. The hub can run its builds instead, with the same access to this computer that you have.</p></div>
          <Button className="max-sm:h-11" onClick={() => act({action: 'handOff', value: true}, 'The hub runs them from now on')}>Allow its builds</Button></div>}
        {error && <Notice className="mb-6">{error} The line carries on without the hub.</Notice>}
        <section className="mb-10">
          <SectionHeader title={<>In line <Count className="ml-1">{running.length + waiting.length}</Count></>}/>
          {running.length + waiting.length ? <ul className="divide-y border-b">
            {running.map(b => <Row key={b.id} build={b} status="Building" latest={b.latest} facts={[duration(now - b.started) + ' so far', b.usual && 'Usually ' + duration(b.usual * 1000), b.memory && size(b.memory) + ' of memory']}>
              {canStop && <Button size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" disabled={b.stopping} onClick={() => setStop(b)}><OctagonMinus/>{b.stopping ? 'Stopping' : 'Stop'}</Button>}</Row>)}
            {waiting.map((b, i) => <Row key={b.id} build={b} status="Waiting" facts={[b.why, 'In line for ' + duration(now - b.created), b.usual && 'Usually ' + duration(b.usual * 1000)]}>
              {i > 0 && <Button size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" onClick={() => act({action: 'first', id: b.id}, b.name + ' goes next')}><ArrowUpToLine/>Move to the front</Button>}
              {canStop && <Button size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" onClick={() => setStop(b)}><OctagonMinus/>Take out</Button>}</Row>)}
          </ul> : <p className="border-b py-4 text-sm text-muted-foreground">Nothing is building.</p>}
        </section>
        {finished.length > 0 && <section>
          <SectionHeader title={<>Finished <Count className="ml-1">{finished.length}</Count></>}/>
          <ul className="divide-y border-b">{finished.slice(0, all ? undefined : 10).map(b => <Row key={b.id} build={b} status={b.exit === undefined ? 'Ended' : b.exit === 0 ? 'Done' : b.exit === 'stopped' ? 'Stopped' : 'Failed'}
            facts={['Took ' + duration(b.seconds * 1000), b.waited > 5 && 'Waited ' + duration(b.waited * 1000), formatTime(b.ended, now, 'Ended')]}>{b.exit !== undefined && <FileLink label="Log" href={'/api/builds/log?id=' + b.id}/>}</Row>)}</ul>
          {!all && finished.length > 10 && <Button variant="ghost" size="sm" className="mt-2 max-sm:h-11" onClick={() => setAll(true)}>Show all {finished.length}</Button>}
        </section>}
        {settings.handOff && <div className="mt-10 flex min-h-11 items-center justify-between gap-4 border-t pt-4">
          <label htmlFor="hand-off" className="text-sm"><span className="font-medium">Run ChatGPT's builds outside its sandbox</span><span className="block text-muted-foreground">Blender cannot start inside it on a Mac. Turned off, those builds wait for you.</span></label>
          <Switch id="hand-off" checked onCheckedChange={() => act({action: 'handOff', value: false}, 'ChatGPT builds wait for you again')}/>
        </div>}
        {stop && <ConfirmDialog title={stop.why ? 'Take "' + stop.name + '" out of the line?' : 'Stop "' + stop.name + '"?'} description={stop.why ? 'It does not build. Whoever started it sees that it was taken out.' : 'Blender closes and the build is recorded as stopped.'}
          keep={stop.why ? 'Leave it in' : 'Let it build'} confirm={stop.why ? 'Take out' : 'Stop'} close={() => setStop(null)} onConfirm={() => act({action: 'stop', id: stop.id})}/>}
      </PageBody>
    })()}</PageState>
  </>
}
