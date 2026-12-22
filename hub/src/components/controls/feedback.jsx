import {cn} from '@/lib/utils'

export function Count({className,...props}) {
  return <span className={cn('shrink-0 font-sans text-xs font-normal text-muted-foreground tabular-nums',className)} {...props}/>
}

export function Notice({className,...props}) {
  return <div role="status" className={cn('flex items-center gap-1.5 rounded-md border bg-muted px-3 py-2 text-xs',className)} {...props}/>
}
