import {ChevronRight} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {cn} from '@/lib/utils'

// Lines that lead somewhere: <Rows><Row href="/goals" title="Goals" detail="..." side="4 left"/></Rows>.
// The arrow says what a press does. At the right and pointing right it goes somewhere, at the right and pointing down it
// opens the row in place (RowFold), at the left it folds a group (Fold).
export const Rows = ({className, ...props}) => <ul className={cn('divide-y border-b', className)} {...props}/>

const line = 'hub-row flex h-auto min-h-11 w-full items-center justify-start gap-3 py-2.5 text-left text-sm font-normal whitespace-normal outline-none'

// `detail` is what stands under the name, `side` what stands at the end. Without an address it is a button.
export function Row({title, detail, side, href, onClick, className}) {
  const words = <>
    <span className="min-w-0 flex-1 wrap-anywhere"><span className="block font-medium">{title}</span>{detail && <span className="mt-0.5 block text-muted-foreground">{detail}</span>}</span>
    {side && <span className="shrink-0 text-muted-foreground tabular-nums">{side}</span>}
    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden/>
  </>
  return <li>{href ? <a href={href} className={cn(line, className)}>{words}</a> : <Button variant="ghost" onClick={onClick} className={cn(line, className)}>{words}</Button>}</li>
}
