import {cn} from '@/lib/utils'

// Separate facts as separate elements, never joined with a typed dot.
export function Facts({items, className}) {
  return <span className={cn('inline-flex flex-wrap gap-x-3 gap-y-0.5', className)}>
    {items.filter(Boolean).map((item, i) => <span key={i}>{item}</span>)}
  </span>
}
