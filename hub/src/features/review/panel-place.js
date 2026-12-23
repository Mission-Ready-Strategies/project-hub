import {useSyncExternalStore} from 'react'
import {useMediaQuery} from '@/hooks/use-media-query'

// Where the review panel sits on a wide window: beside the picture, or below it
// so a wide picture gets the full width. One choice for every page that offers it.
const key = 'hub.review.below'
let below = (() => { try { return localStorage.getItem(key) === 'yes' } catch { return false } })()
const listeners = new Set()
const subscribe = run => { listeners.add(run); return () => listeners.delete(run) }

// A narrow window stacks the page anyway, so there it is never `below`.
export function usePanelBelow() {
  const wide = useMediaQuery('(min-width: 64rem)')
  return useSyncExternalStore(subscribe, () => below) && wide
}

export function setPanelBelow(on) {
  below = on
  try { localStorage.setItem(key, on ? 'yes' : 'no') } catch {}
  for (const run of listeners) run()
}

// The page's columns: the list, the picture, then the panel beside or below.
export const reviewColumns = below => below
  ? 'lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_12rem] lg:[&>nav]:row-span-2'
  : 'lg:grid-cols-[17rem_minmax(0,1fr)_22rem] lg:grid-rows-1'
