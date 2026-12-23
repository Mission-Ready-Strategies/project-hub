import {TriangleAlert} from 'lucide-react'
import {formatDate} from '@/lib/format'

// A date, and plainly late once it has passed.
export function Due({date, late, before}) {
  if (!date) return null
  if (!late) return <span>{before} {formatDate(date)}</span>
  return <span className="inline-flex items-center gap-1 font-medium text-foreground"><TriangleAlert className="size-3.5 shrink-0 text-warning" aria-hidden/>Late, was due {formatDate(date)}</span>
}
