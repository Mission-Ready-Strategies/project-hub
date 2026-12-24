import {useEffect, useMemo, useRef} from 'react'
import {ArrowRight, ChevronDown, ChevronUp} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Kbd} from '@/components/ui/kbd'
import {statusOf, useReview} from '@/app/review'
import {READY} from '@/components/status-mark'
import {reviewSets} from '@/features/assets/queue'
import {mockupHref, mockupSets} from '@/features/mockups/sets'
import {shortcutTaken} from '@/lib/keys'
import {announce, keepFocus} from '@/lib/place'

// A set opens at the part that still waits.
export const opener = (set, reviews) => set.items.find(a => reviews[a.id] && statusOf(reviews, a.id) === READY) || set.main
const pictures = set => { const {files, preview, kind, url} = set.main; return files ? [files[0].kind === 'image' ? files[0].url : preview].filter(Boolean) : kind === 'image' ? [url] : [] }
export const assetSteps = (sets, reviews) => sets.map(s => ({id: s.key, name: s.name, href: '/assets#' + encodeURIComponent(opener(s, reviews).id), waits: s.group === 'ready', pictures: pictures(s)}))
// Nobody has to answer a mockup, until one was sent back with a note and came in again.
export const mockupSteps = (sets, reviews) => sets.map(s => ({id: s.key, name: s.name, href: mockupHref(opener(s, reviews).file), waits: s.items.some(m => reviews[m.id]?.status === READY), pictures: pictures(s)}))

const beside = (list, id, by) => {
  const at = list.findIndex(s => s.id === id), step = at < 0 ? list[0] : list[(at + by + list.length) % list.length]
  return step?.id === id ? undefined : step
}

// Moving from one review to the next. `list` is what the page's own list shows, `go` opens one of them. What waits for a
// review is counted across Asset review and Mockups, so one button walks through all of it. While `busy` (drawing, or a note
// being written) the keys stay put, so nothing is lost by a slip.
export function useSteps({id, list, go, busy}) {
  const {assets, mockups, reviews} = useReview()
  const every = useMemo(() => [...assetSteps(reviewSets(assets, reviews), reviews), ...mockupSteps(mockupSets(mockups), reviews)], [assets, mockups, reviews])
  const at = every.findIndex(s => s.id === id)
  // From here to the end, then from the start.
  const waiting = every.slice(at + 1).concat(every.slice(0, Math.max(at, 0))).filter(s => s.waits)
  const move = step => { announce(step.name); go(step) }
  const steps = {previous: beside(list, id, -1), next: beside(list, id, 1), wait: waiting[0], waiting, here: !!every[at]?.waits, id, go: move}
  // The pictures that are likely next load ahead, so they are there at once.
  const ahead = [...new Set([...(steps.wait?.pictures || []), ...(steps.next?.pictures || [])])].join('\n')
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

// For a window with room and a keyboard: a phone has its own buttons under the picture.
// One with nowhere to go says so but keeps the keyboard, so pressing it until it stops never drops the focus.
export function StepButtons({steps: {previous, next, wait, waiting, here, id, go}}) {
  // The open one is not in the count, so it may be the last that waits.
  const counted = wait ? `${waiting.length} ${id ? 'other ' : ''}waiting in assets and mockups. Next: ${wait.name}`
    : here ? 'Only this one still waits, of all assets and mockups' : 'No asset or mockup waits for a review'
  return <div role="group" aria-label="Go to another review" className="flex items-center gap-1 max-lg:hidden">
    <Button size="icon" variant="ghost" className="aria-disabled:opacity-50" aria-disabled={!previous} aria-label="Previous in the list (K)" title="Previous in the list (K)" onClick={() => previous && go(previous)}><ChevronUp/></Button>
    <Button size="icon" variant="ghost" className="aria-disabled:opacity-50" aria-disabled={!next} aria-label="Next in the list (J)" title="Next in the list (J)" onClick={() => next && go(next)}><ChevronDown/></Button>
    <Button variant="outline" className={wait ? undefined : 'opacity-50'} aria-disabled={!wait} title={counted} onClick={() => wait && go(wait)}>
      {wait ? <>Next to review<span className="tabular-nums">{waiting.length}<span className="sr-only"> waiting</span></span><Kbd className="pointer-coarse:hidden">N</Kbd><ArrowRight/></> : here ? 'Last one' : 'All reviewed'}
    </Button>
  </div>
}
