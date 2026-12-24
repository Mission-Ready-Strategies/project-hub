import {CircleAlert} from 'lucide-react'
import {Progress} from '@/components/ui/progress'
import {formatTime, thousands, timeOn} from '@/lib/format'

const HIGH = 80
const used = (w, now) => w.resets && w.resets < now ? 0 : w.used

// A plan that is nearly used up, in one sentence. Nothing while there is room.
export function UsageLine({usage, makers, now}) {
  const high = usage.flatMap(u => (u.limits?.windows || []).filter(w => used(w, now) >= HIGH).map(w => ({...w, who: makers[u.agent].label})))
  return high.map(w => <p key={w.who + w.label} className="flex items-start gap-2">
    <CircleAlert aria-hidden className="mt-0.5 size-4 max-sm:mt-1 shrink-0 text-warning"/><span>{w.who} has used {w.used}% of {w.label === 'Weekly' ? 'its week' : 'its ' + w.label.toLowerCase() + ' limit'}.{w.resets && ' It starts again ' + timeOn(w.resets, now) + '.'}</span></p>)
}

// How much of each plan is gone, straight from what the two command lines report.
export function Usage({usage, makers, now}) {
  return <dl className="divide-y">
    {usage.map(u => <div key={u.agent} className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <dt className="font-medium">{makers[u.agent].label}</dt>
      <dd className="grid gap-y-2">
        {u.limits?.windows.length ? u.limits.windows.map(w => <div key={w.label} className="min-w-0">
          <div className="flex justify-between gap-3 text-sm tabular-nums"><span>{w.label} limit</span><span>{used(w, now)}% used</span></div>
          <Progress value={used(w, now)} aria-label={makers[u.agent].label + ' ' + w.label + ' limit used'} className="mt-1.5 h-2 bg-secondary"/>
          <p className="mt-1 text-xs text-muted-foreground">{w.resets ? formatTime(w.resets, now, w.resets < now ? 'Reset' : 'Resets') : formatTime(u.limits.at, now, 'Updated')}</p>
        </div>) : <p className="text-sm text-muted-foreground">No numbers yet.</p>}
        {u.tokens.week > 0 && <p className="text-xs text-muted-foreground tabular-nums">Agents started here used {thousands(u.tokens.today)} tokens today and {thousands(u.tokens.week)} in the last seven days.</p>}
      </dd>
    </div>)}
  </dl>
}
