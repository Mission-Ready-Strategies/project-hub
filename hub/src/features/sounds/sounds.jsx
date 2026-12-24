import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {ListMusic, Pause, Play, Repeat, SkipBack, SkipForward} from 'lucide-react'
import {TopBar} from '@/app/top-bar'
import {FoldBody, FoldTitle, useFold} from '@/components/fold'
import {PageBody, PageHeader} from '@/components/page'
import {PageState} from '@/components/page-state'
import {Button} from '@/components/ui/button'
import {Collapsible} from '@/components/ui/collapsible'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {Spinner} from '@/components/ui/spinner'
import {useFolds} from '@/hooks/use-folds'
import {getJson} from '@/lib/api'
import {plural} from '@/lib/format'

// A place in a sound, not a time of day: 1:05.
const place = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')

// One recording. A sound with several takes has a row for each.
function Row({take, active, playing, loading, onPlay}) {
  const {sound} = take
  return <li id={take.key} data-on={active || undefined} className="hub-row flex items-center gap-3 py-2.5">
    <Button size="icon" variant={active ? 'default' : 'outline'} className="size-11 shrink-0" onClick={() => onPlay(take)}
      aria-label={(active && playing ? 'Pause ' : 'Play ') + take.label}>
      {active && loading ? <Spinner/> : active && playing ? <Pause/> : <Play/>}
    </Button>
    <div className="min-w-0 flex-1">
      <h3 className="font-medium">{take.label}</h3>
      {sound.when && <p className="text-sm text-muted-foreground">{sound.when}</p>}
    </div>
    <div className="shrink-0 text-right text-sm text-muted-foreground tabular-nums">
      {take.seconds > 0 && <div>{place(Math.max(take.seconds, 1))}</div>}
      {sound.loops && <div className="inline-flex items-center gap-1"><Repeat className="size-3.5" aria-hidden/>Repeats</div>}
    </div>
  </li>
}

// A kind of sound folds, so all kinds fit on one screen.
function Group({group: g, folds, start, playAll, children}) {
  const fold = useFold(folds, g.id, start)
  return <Collapsible asChild {...fold}><section aria-label={g.title}>
    <div className="flex items-center gap-2 border-b">
      <FoldTitle as="h2" id={g.id} title={g.title} look="beside" count={g.takes.length} className="flex-1"/>
      <Button size="sm" variant="ghost" className="max-sm:h-11" aria-label={'Play all of ' + g.title} onClick={playAll}><ListMusic/>Play all</Button>
    </div>
    <FoldBody open={fold.open}><ul className="divide-y border-b pb-2">{children}</ul></FoldBody>
  </section></Collapsible>
}

export function Sounds() {
  const folds = useFolds('hub.sounds')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(null) // the key of the take in the player
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [time, setTime] = useState([0, 0])
  const [failed, setFailed] = useState('')
  const [run, setRun] = useState(false) // one after another
  const player = useRef(null)
  useEffect(() => { getJson('/api/sounds').then(setData, e => setError(e.message)) }, [])
  const groups = useMemo(() => (data?.groups || []).map(group => ({...group, takes: group.sounds.flatMap(sound => sound.takes.map((take, i) => ({
    ...take, sound, group: group.title, key: sound.key + '-' + (i + 1), label: sound.name + (sound.takes.length > 1 ? ' ' + (i + 1) : ''),
  })))})), [data])
  const all = useMemo(() => groups.flatMap(g => g.takes), [groups])
  const at = all.findIndex(t => t.key === now)
  const current = all[at]
  const start = useCallback(take => {
    const audio = player.current
    if (!take || !audio) return
    setNow(take.key)
    setFailed('')
    setTime([0, 0])
    audio.src = '/api/sounds/' + encodeURIComponent(take.id)
    audio.play().catch(e => {if (e.name !== 'AbortError') setFailed('This one did not play. Try it again.')})
  }, [])
  const press = take => {
    const audio = player.current
    setRun(false)
    if (take.key !== now || failed) return start(take)
    if (audio.paused) audio.play().catch(() => {}); else audio.pause()
  }
  const step = by => {
    const next = all[at + by]
    if (!next) return
    start(next)
    folds.show(groups.find(g => g.takes.includes(next)).id)
    document.getElementById(next.key)?.scrollIntoView({block: 'nearest'})
  }
  return <>
    <TopBar crumbs={[['Review'], ['Sounds']]}/>
    <PageState data={data} error={error} label="the sounds">
      <PageBody className="max-w-4xl">
        <PageHeader title="Sounds" description={all.length > 0 && plural(all.length, 'sound')}/>
        {!all.length && <Empty className="border py-12"><EmptyHeader><EmptyTitle>No sounds yet</EmptyTitle>
      <EmptyDescription>Save recordings in the {data?.folder} folder, one folder for each kind. A sounds.json beside them can name them and say when they play.</EmptyDescription></EmptyHeader></Empty>}
        <div className="space-y-2">
          {groups.map((g, i) => <Group key={g.id} group={g} folds={folds} start={i === 0} playAll={() => {setRun(true); start(g.takes[0]); folds.show(g.id)}}>
            {g.takes.map(t => <Row key={t.key} take={t} active={t.key === now} playing={playing} loading={loading} onPlay={press}/>)}
          </Group>)}
        </div>
      </PageBody>
      {current && <div className="shrink-0 border-t bg-background py-2">
        {/* On the same line as the page above it. */}
        <div className="mx-auto w-full max-w-6xl"><div className="flex max-w-4xl items-center gap-2 px-4 sm:px-6 lg:px-10">
          <Button size="icon" variant="ghost" className="size-11" aria-label="Sound before" disabled={at < 1} onClick={() => step(-1)}><SkipBack/></Button>
          <Button size="icon" className="size-11" aria-label={playing ? 'Pause' : 'Play'} onClick={() => press(current)}>{loading ? <Spinner/> : playing ? <Pause/> : <Play/>}</Button>
          <Button size="icon" variant="ghost" className="size-11" aria-label="Next sound" disabled={at >= all.length - 1} onClick={() => step(1)}><SkipForward/></Button>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate font-medium" role="status">{failed || current.label}</span>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{place(time[0])}{time[1] > 0 && ' of ' + place(time[1])}</span>
            </div>
            <input type="range" aria-label="Place in the sound" min={0} max={time[1] || 1} step={0.1} value={Math.min(time[0], time[1] || 1)}
              aria-valuetext={place(time[0])} className="h-6 w-full cursor-pointer accent-primary"
              onChange={e => {player.current.currentTime = e.target.valueAsNumber}}/>
          </div>
        </div></div>
      </div>}
      <audio ref={player} hidden onPlay={() => {setPlaying(true); setLoading(true)}} onPause={() => {setPlaying(false); setLoading(false)}}
        onPlaying={() => setLoading(false)} onWaiting={() => setLoading(true)} onError={() => {setPlaying(false); setLoading(false); setFailed('This one did not play. Try it again.')}}
        onTimeUpdate={e => setTime([e.target.currentTime, Number.isFinite(e.target.duration) ? e.target.duration : 0])}
        onEnded={() => {if (run) step(1)}}/>
    </PageState>
  </>
}
