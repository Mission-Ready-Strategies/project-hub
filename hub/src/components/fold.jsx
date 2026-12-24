import {useState} from 'react'
import {ChevronDown, ChevronRight} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from '@/components/ui/collapsible'
import {HeadingWords} from '@/components/section'
import {cn} from '@/lib/utils'

// Whether a part of the page is open. `start` counts until someone folds or opens it: once it was true the part stays
// open for this visit, so nothing closes under the hands of someone who is working in it.
export function useFold(folds, id, start = false) {
  const [started, setStarted] = useState(start)
  if (start && !started) setStarted(true)
  return {open: folds.chosen(id) ?? (start || started), onOpenChange: on => folds.toggle(id, on)}
}

const looks = {
  card: 'min-h-8 py-1 text-lg max-sm:min-h-11',
  section: 'min-h-9 w-full border-b py-1 font-display text-base max-sm:min-h-11',
  // The same with a button beside it, where the line runs under both.
  beside: 'min-h-9 py-1 font-display text-base max-sm:min-h-11',
  // Inside a card a line only stands over what is open under it.
  part: 'min-h-9 w-full border-b border-b-transparent py-1 text-base data-[state=open]:border-b-border max-sm:min-h-11',
}
// A heading that folds what is under it. `facts` say what matters while it is folded.
export const FoldTitle = ({as: As, look = As === 'h2' ? 'section' : 'part', id, title, icon, tone, count, facts, className}) => <As className={cn('min-w-0', className)}><CollapsibleTrigger asChild>
  <Button id={id} variant="ghost" className={cn('hub-row group h-auto max-w-full justify-start gap-1.5 text-left leading-snug font-semibold whitespace-normal', looks[look])}>
    <ChevronRight className="text-muted-foreground transition-transform group-data-[state=open]:rotate-90"/>
    <HeadingWords {...{icon, tone, count, facts}}>{title}</HeadingWords>
  </Button></CollapsibleTrigger></As>
// What is folded stays on the page, only hidden, so an open question and what was typed in it are still there.
export const FoldBody = ({open, ...props}) => <CollapsibleContent forceMount hidden={!open} {...props}/>

// A section that folds. `as` is its heading, one level under what it stands in.
export function Fold({as = 'h4', folds, id, start, title, icon, tone, count, facts, className, children}) {
  const fold = useFold(folds, id, start)
  return <Collapsible asChild {...fold}><section className={className}><FoldTitle as={as} {...{id, title, icon, tone, count, facts}}/><FoldBody open={fold.open}>{children}</FoldBody></section></Collapsible>
}

// A row that opens in place: `line` is what it says, the children what is in it. With `folds` and an `id` the browser keeps
// it open; with `open` and `onOpenChange` the page does. `heading` is for a row that is a heading too, `bodyClass` for the room around what is in it.
export function RowFold({as: As = 'li', heading: Heading, line, folds, id, open, onOpenChange, className, lineClass, bodyClass = 'pt-1 pb-6', children}) {
  const row = <CollapsibleTrigger asChild><Button variant="ghost" className={cn('hub-row group h-auto min-h-11 w-full justify-start gap-3 py-3 text-left whitespace-normal', lineClass)}>
    {line}<ChevronDown className="ml-auto text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden/></Button></CollapsibleTrigger>
  return <Collapsible asChild {...folds ? {open: !!folds.chosen(id), onOpenChange: on => folds.toggle(id, on)} : {open, onOpenChange}}><As id={id} className={className}>
    {Heading ? <Heading>{row}</Heading> : row}
    <CollapsibleContent className={bodyClass}>{children}</CollapsibleContent>
  </As></Collapsible>
}
