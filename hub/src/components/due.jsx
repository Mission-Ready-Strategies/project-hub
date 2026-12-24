import {StatusMark} from '@/components/status-mark'
import {formatDate} from '@/lib/format'

// A date, and plainly late once it has passed. `words` is for one with a time of day.
export function Due({date, late, before, words = formatDate(date)}) {
  if (!words) return null
  return late ? <StatusMark value="Late" word={'Late, was due ' + words} className="font-medium whitespace-normal text-foreground tabular-nums"/> : <span className="tabular-nums">{before} {words}</span>
}
