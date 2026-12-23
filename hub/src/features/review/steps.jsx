import {useEffect, useMemo, useRef} from 'react'
import {ArrowRight, ChevronDown, ChevronUp} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Kbd} from '@/components/ui/kbd'
import {useReview} from '@/app/review'
import {shortcutTaken} from '@/lib/keys'
import {announce, keepFocus} from '@/lib/place'

export const assetOrder = (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
export const mockupHref = file => '/mockups/' + file.split('/').map(encodeURIComponent).join('/')
export const assetSteps = list => list.map(a => ({id: a.id, name: a.name, href: '/assets#' + encodeURIComponent(a.id), pictures: a.files.filter(f => f.kind === 'image').map(f => f.url)}))
export const mockupSteps = list => list.map(m => ({id: m.id, name: m.name || m.file, href: mockupHref(m.file), pictures: m.kind === 'image' ? [m.url] : []}))

const beside = (list, id, by) => {
  const at = list.findIndex(s => s.id === id), step = at < 0 ? list[0] : list[(at + by + list.length) % list.length]
  return step?.id === id ? undefined : step
}

// Moving from one review to the next. `list` is what the page's own list shows,
// `go` opens one of them, without loading the page again when it can. What waits
// for a review is counted across Asset review and Mockups, so one button walks
// through all of it. While `busy` (marking up, or a note not yet sent) the keys
// stay put, so nothing is lost by a slip.
export function useSteps({id, list, go, busy}) {
  const {assets, mockups, reviews} = useReview()
  const every = useMemo(() => [...assetSteps(assets.toSorted(assetOrder)), ...mockupSteps(mockups)], [assets, mockups])
  const at = every.findIndex(s => s.id === id)
  // From here to the end, then from the start. A mockup nobody waits for has no record.
  const waiting = every.slice(at + 1).concat(every.slice(0, Math.max(at, 0))).filter(s => reviews[s.id]?.status === 'Ready for review')
  const move = step => { announce(step.name); go(step) }
  const here = reviews[id]?.status === 'Ready for review'
  const steps = {previous: beside(list, id, -1), next: beside(list, id, 1), wait: waiting[0], waiting, here, id, go: move}
  // The pictures that are likely next load ahead, so they are there at once.
  const ahead = [...new Set([...(every[at]?.pictures || []), ...(steps.wait?.pictures.slice(0, 1) || []), ...(steps.next?.pictures.slice(0, 1) || [])])].join('\n')
  useEffect(() => {
    if (!id || !ahead) return
    const timer = setTimeout(() => { for (const url of ahead.split('\n')) new Image().src = url }, 400)
    return () => clearTimeout(timer)
  }, [id, ahead])
  useEffect(() => { document.querySelector('[data-review-list] [aria-current]')?.scrollIntoView({block: 'nearest'}) }, [id])
  const last = useRef(id)
  useEffect(() => {
    if (last.current === id) return
    last.current = id
    keepFocus()
  }, [id])
  useEffect(() => {
    const key = e => {
      const pressed = e.key.toLowerCase()
      // A held N would run through everything that waits.
      if (busy || shortcutTaken(e) || (e.repeat && pressed === 'n')) return
      const to = {j: steps.next, k: steps.previous, n: steps.wait}[pressed]
      if (!to) return
      e.preventDefault()
      move(to)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return steps
}

// A button with nowhere to go says so but keeps the keyboard, so pressing one until it stops never drops the focus.
export function StepButtons({steps: {previous, next, wait, waiting, here, id, go}}) {
  // The open one is not in the count, so it may be the last that waits.
  const counted = wait ? `${waiting.length} ${id ? 'other ' : ''}waiting in assets and mockups. Next: ${wait.name}`
    : here ? 'Only this one still waits, of all assets and mockups' : 'No asset or mockup waits for a review'
  // In a narrow top bar these take a row of their own.
  return <div role="group" aria-label="Go to another review" className="flex items-center gap-1 @max-3xl:order-last @max-3xl:w-full @max-3xl:justify-end @max-3xl:pb-1">
    <Button size="icon" variant="ghost" className="aria-disabled:opacity-50 max-sm:size-11" aria-disabled={!previous} aria-label="Previous in the list (K)" title="Previous in the list (K)" onClick={() => previous && go(previous)}><ChevronUp/></Button>
    <Button size="icon" variant="ghost" className="aria-disabled:opacity-50 max-sm:size-11" aria-disabled={!next} aria-label="Next in the list (J)" title="Next in the list (J)" onClick={() => next && go(next)}><ChevronDown/></Button>
    <Button variant="outline" className={wait ? 'max-sm:h-11' : 'opacity-50 max-sm:hidden'} aria-disabled={!wait} title={counted} onClick={() => wait && go(wait)}>
      {wait ? <><span className="max-sm:sr-only">Next to review</span><span className="tabular-nums">{waiting.length}<span className="sr-only"> waiting</span></span><Kbd className="pointer-coarse:hidden max-sm:hidden">N</Kbd><ArrowRight/></> : here ? 'Last one' : 'All reviewed'}
    </Button>
  </div>
}
