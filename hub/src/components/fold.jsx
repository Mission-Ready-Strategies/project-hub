import {useState} from 'react'
import {ChevronRight} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from '@/components/ui/collapsible'
import {Facts} from '@/components/facts'
import {cn} from '@/lib/utils'

// Whether a part of the page is open. `start` counts until someone folds or opens it: once it was true the part stays
// open for this visit, so nothing closes under the hands of someone who is working in it.
export function useFold(folds, id, start = false) {
  const [started, setStarted] = useState(start)
  if (start && !started) setStarted(true)
  return {open: folds.chosen(id) ?? (start || started), onOpenChange: on => folds.toggle(id, on)}
}

const looks = {
  card: 'min-h-8 px-1.5 has-[>svg]:px-1.5 py-1 text-lg max-sm:min-h-11',
  section: 'min-h-9 w-full rounded-b-none border-b border-b-border px-1.5 has-[>svg]:px-1.5 py-1 text-base max-sm:min-h-11',
}
// A heading that folds what is under it. `facts` say what matters while it is folded.
export const FoldTitle = ({as: As, look = 'section', id, title, facts, className}) => <As className={cn('min-w-0', className)}><CollapsibleTrigger asChild>
  <Button id={id} variant="ghost" className={cn('group h-auto max-w-full justify-start gap-1.5 text-left leading-snug font-semibold whitespace-normal', looks[look])}>
    <ChevronRight className="text-muted-foreground transition-transform group-data-[state=open]:rotate-90"/>
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5"><span className="min-w-0 wrap-anywhere">{title}</span>{facts && <Facts className="text-sm font-normal text-muted-foreground tabular-nums" items={facts}/>}</span>
  </Button></CollapsibleTrigger></As>
// What is folded stays on the page, only hidden, so an open question and what was typed in it are still there.
export const FoldBody = ({open, ...props}) => <CollapsibleContent forceMount hidden={!open} {...props}/>

// A section that folds. `as` is its heading, one level under what it stands in.
export function Fold({as = 'h4', folds, id, start, title, facts, className, children}) {
  const fold = useFold(folds, id, start)
  return <Collapsible asChild {...fold}><section className={className}><FoldTitle as={as} id={id} title={title} facts={facts}/><FoldBody open={fold.open}>{children}</FoldBody></section></Collapsible>
}
