import {useState} from 'react'
import {TriangleAlert} from 'lucide-react'
import {useReview} from '@/app/review'
import {Notice} from '@/components/controls'
import {Facts} from '@/components/facts'
import {Button} from '@/components/ui/button'
import {number} from '@/lib/format'
import {cn} from '@/lib/utils'

// The parts every page is made of, so a first sentence, a heading, a "show more" and a trouble look the same everywhere.

// What the page has to say, in one sentence under its title. `detail` is the quiet line below it.
export const Answer = ({detail, className, children}) => <div className={cn('mb-8', className)}>
  <p className="font-display text-xl leading-snug font-semibold text-balance">{children}</p>
  {detail && <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">{detail}</p>}
</div>

// The words of a heading: its icon, how many there are, and what else counts. A section and a fold both use it.
export const HeadingWords = ({icon: Icon, tone = 'text-muted-foreground', count, facts, children}) => <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
  <span className={cn('min-w-0 wrap-anywhere', Icon && 'inline-flex items-baseline gap-x-1.5')}>{Icon && <Icon className={cn('size-4 shrink-0 self-center', tone)} aria-hidden/>}{children}</span>
  {(count > 0 || facts?.some(Boolean)) && <Facts className="font-sans text-sm font-normal text-muted-foreground tabular-nums" items={[count > 0 && number(count), ...facts || []]}/>}
</span>

// A section that does not fold: <SectionHeader title="To fix" icon={Wrench} tone="text-destructive" count={3}/>.
// On its right side only a link or a menu.
export const SectionHeader = ({title, id, icon, tone, count, children}) => <div className="flex min-h-9 flex-wrap items-center justify-between gap-3 border-b pb-2">
  <h2 id={id} className="min-w-0 font-display text-base font-semibold"><HeadingWords {...{icon, tone, count}}>{title}</HeadingWords></h2>
  {children}
</div>

// The rest of a long list: "Show 40 more", or "Show all 47" when that is the rest. Nothing when all of it is there.
export function More({shown, of, step, className, ...props}) {
  return of > shown && <Button variant="ghost" size="sm" className={cn('mt-2 -ml-3 text-muted-foreground tabular-nums max-sm:h-11', className)} {...props}>{of - shown > step ? `Show ${step} more` : `Show all ${number(of)}`}</Button>
}

// The first of a long list and the button for more: const [shown, more] = useFirst(list, 20, 40). Without a step one press shows all.
export function useFirst(list, first, step = Infinity) {
  const [many, setMany] = useState(first)
  return [list.slice(0, many), <More shown={many} of={list.length} step={step} onClick={() => setMany(many + step)}/>]
}

// The number a line is about.
export const Figure = ({className, ...props}) => <span className={cn('font-display text-xl leading-none font-semibold tabular-nums', className)} {...props}/>

// Something is wrong, and the page still shows what it has. `error` is an answer that failed: quiet while the band on top
// says already that the Hub does not answer.
export function Trouble({error, className, children}) {
  const {offline} = useReview(), words = children || !offline && error
  return words ? <Notice className={cn('text-sm', className)}><TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden/><span className="min-w-0 wrap-anywhere">{words}</span></Notice> : null
}
