import {useEffect, useState} from 'react'
import {Hand, Pause, Play, Plus, Users} from 'lucide-react'
import {toast} from 'sonner'
import {useReview} from '@/app/review'
import {TopBar} from '@/app/top-bar'
import {Menu} from '@/components/controls'
import {Fold} from '@/components/fold'
import {Nothing, PageBody, PageHeader} from '@/components/page'
import {PageState} from '@/components/page-state'
import {Rows} from '@/components/row'
import {Answer, SectionHeader, Trouble, useFirst} from '@/components/section'
import {Button} from '@/components/ui/button'
import {useFolds} from '@/hooks/use-folds'
import {useLive} from '@/hooks/use-live'
import {getJson} from '@/lib/api'
import {plural, timeInside} from '@/lib/format'
import {grouped, shortName} from './agent-groups'
import {AgentRow} from './agent-row'
import {sort} from './agent-sort'
import {Usage, UsageLine} from './agent-usage'
import {useLastVisit} from './agent-visit'
import {BriefDialog} from './brief-dialog'

const FEW = 8 // so few agents need no folding
// What a folded group says: its only agent by name. That all of them work needs no words.
const about = rows => rows.length === 1 ? [<span className="group-data-[state=open]:hidden">{shortName(rows[0].agent)}</span>] : null

function List({rows, first = Infinity, row}) {
  const [shown, more] = useFirst(rows, first, 40)
  return <><Rows>{shown.map(row)}</Rows>{more}</>
}

// Agents asked for on this page start by themselves, so many at once. It only matters while there are some.
function Queue({queue, briefs, act}) {
  return <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
    {!queue.on && <p className="max-w-prose text-sm text-muted-foreground">{briefs ? plural(briefs, 'agent') + (briefs === 1 ? ' waits' : ' wait') + ' until you press Resume.' : 'Paused. No new agent starts until you press Resume.'}</p>}
    <div className="flex flex-wrap items-center gap-2">
      <Menu label="New agents at once" icon={Users} value={String(queue.limit)} onChange={v => act({action: 'limit', value: Number(v)})}
        items={[...new Set([1, 2, 3, 4, 5, 6, 8, 10, 15, 20, queue.limit])].toSorted((a, b) => a - b).map(n => [String(n), plural(n, 'agent') + ' at once'])}/>
      <Button variant="outline" className="max-sm:h-11" onClick={() => act({action: queue.on ? 'off' : 'on'}, queue.on ? 'Paused' : 'Agents start again')}>{queue.on ? <Pause/> : <Play/>}{queue.on ? 'Pause' : 'Resume'}</Button>
    </div>
  </div>
}

export function Agents() {
  const {data, error, act} = useLive('/api/agents', 3000)
  const {lead} = useReview(), folds = useFolds('agents'), visit = useLastVisit()
  const [brief, setBrief] = useState(null), [opened, setOpened] = useState({})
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
      const {queue, makers, now, usage} = data, {working, late, waiting, stuck, ended} = sort(data.agents, now, lead)
      const at = working.length + late.length, groups = grouped(working), few = working.length <= FEW, from = visit || now - 3 * 36e5
      const fresh = ended.filter(r => r.agent.ended > from), before = ended.filter(r => !(r.agent.ended > from))
      const briefs = waiting.filter(r => r.agent.source === 'brief'), stands = !queue.on && briefs.some(r => r.agent.status === 'queued'), held = briefs.filter(r => r.agent.status === 'held').length
      const row = r => { const key = r.agent.source + r.agent.id; return <AgentRow key={key} {...r} {...{now, act}} edit={setBrief} queueOn={queue.on} open={!!opened[key]} setOpen={on => setOpened(old => ({...old, [key]: on}))}/> }
      const queueBox = <Queue queue={queue} briefs={briefs.filter(r => r.agent.status === 'queued').length} act={act}/>
      return <PageBody>
        <PageHeader title="Agents"><Button onClick={() => setBrief({})}><Plus/>Start an agent</Button></PageHeader>
        <Trouble error={error} className="mb-6"/>
        <div className="mb-8 max-w-prose space-y-1.5 text-sm tabular-nums">
          <Answer className="mb-0">{at ? plural(at, 'agent') + (at === 1 ? ' is' : ' are') + ' working' : 'No agent is working'}</Answer>
          {stands || held > 0 ? <p className="flex items-start gap-2 font-medium"><Hand aria-hidden className="mt-0.5 size-4 max-sm:mt-1 shrink-0 text-warning"/>{stands ? 'New agents wait until you press Resume.' : plural(held, 'agent') + (held === 1 ? ' waits' : ' wait') + ' for you to start ' + (held === 1 ? 'it' : 'them') + '.'}</p> : <p className="text-muted-foreground">Nothing here needs you.</p>}
          <UsageLine {...{usage, makers, now}}/>
        </div>
        <div className="grid gap-x-12 gap-y-10 @4xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="space-y-10 empty:hidden">
            {late.length > 0 && <section>
              <SectionHeader title={`For ${lead} to look at`} count={late.length}/>
              <List rows={late} first={8} row={row}/>
            </section>}
            {stuck.length > 0 && <section>
              <SectionHeader title="Stuck" count={stuck.length}/>
              <List rows={stuck} first={8} row={row}/>
            </section>}
            {waiting.length > 0 && <section>
              <SectionHeader title="Waiting to start or go on" count={waiting.length}/>
              {briefs.length > 0 && queueBox}
              <List rows={waiting} first={8} row={row}/>
            </section>}
            {groups.length > 0 && <section>
              <SectionHeader title="What they work on"/>
              <div className="divide-y border-b">{groups.map(({name, list}) => <Fold key={name} as="h3" folds={folds} id={name} start={few} title={name} count={list.length} facts={about(list)} className="py-1.5">
                <ul className="divide-y pl-5.5">{list.map(r => row({...r, name: shortName(r.agent)}))}</ul>
              </Fold>)}</div>
            </section>}
          </div>
          <div className="space-y-10">
            <section>
              <SectionHeader title={visit ? 'Finished since you last looked' : 'Finished in the last 3 hours'} count={fresh.length}/>
              {fresh.length ? <List rows={fresh} first={6} row={row}/> : <Nothing>Nothing since {timeInside(from, now)}.</Nothing>}
            </section>
            <div className="space-y-2">
              {before.length > 0 && <Fold as="h2" folds={folds} id="before" title="Finished before that" count={before.length}>{folds.chosen('before') && <List rows={before} first={20} row={row}/>}</Fold>}
              <Fold as="h2" folds={folds} id="usage" title="Plan usage"><Usage {...{usage, makers, now}}/></Fold>
              {!briefs.length && <Fold as="h2" folds={folds} id="queue" title="Agents you start here" facts={[!queue.on && 'Paused']}>{queueBox}</Fold>}
            </div>
          </div>
        </div>
        {brief && <BriefDialog key={brief.id || 'new'} brief={brief} makers={makers} queueOn={queue.on} act={act} close={() => setBrief(null)}/>}
      </PageBody>
    })()}</PageState>
  </>
}
