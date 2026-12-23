import {ChevronRight, CircleCheck, CircleDashed, CircleDot, CircleSlash} from 'lucide-react'
import {formatDate} from '@/lib/format'
import {buildSteps} from './words'

const said = out => out && 'version ' + out.version + ', ' + formatDate(out.at)
// Where a build is. What it skipped says so.
export function Steps({build, names}) {
  const steps = buildSteps(names), at = steps.findIndex(([id]) => id === build.step), skipped = !!build.live && !build.test
  return <><ol aria-label={'Steps of ' + build.name} className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">{steps.map(([id, word], n) => {
    const over = skipped && id === 'test', Icon = over ? CircleSlash : n < at || id === 'live' && build.live ? CircleCheck : n === at ? CircleDot : CircleDashed
    return <li key={id} aria-current={n === at ? 'step' : undefined} className="flex items-center gap-2">
      <span className={'inline-flex items-center gap-1.5 ' + (n === at ? 'font-medium' : 'text-muted-foreground')}><Icon className={'size-4 shrink-0 ' + (n > at || over ? '' : Icon === CircleDot ? 'text-info' : 'text-positive')} aria-hidden/>
        <span>{word}<span className="sr-only">{over ? ', skipped' : n < at ? ', done' : ''}</span>{build[id] && <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">{said(build[id])}</span>}</span></span>
      {n < steps.length - 1 && <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden/>}</li>
  })}</ol>
    {skipped && <p className="mt-1 text-sm">It went to {names.live} without {names.test}.</p>}</>
}
