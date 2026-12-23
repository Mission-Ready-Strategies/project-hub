import {useEffect, useSyncExternalStore} from 'react'
import {currentRoute, pages} from './routes'

// Moving between the hub's own pages without loading the hub again. A link is
// still a plain link: this answers the click, and anything it does not know
// (another site, a file, a new tab) goes the browser's way.
const address = () => location.pathname + location.search
const ours = url => url.origin === location.origin && pages.some(([id]) => id === url.pathname.slice(1).split('/')[0])
// currentRoute can move an old address to its new one, so what is shown is read after it.
let route = {...currentRoute(), visit: 0}, shown = address(), outdated = false
const listeners = new Set()
const subscribe = run => { listeners.add(run); return () => listeners.delete(run) }

function show() {
  route = {...currentRoute(), visit: route.visit + 1}
  shown = address()
  for (const run of listeners) run()
}

// Once the hub itself was updated, the next page loads from scratch and has the new version.
export const loadNextPage = () => { outdated = true }

export function go(href) {
  const url = new URL(href, location.href)
  if (outdated || !ours(url)) return location.assign(url)
  if (url.hash && url.pathname + url.search === address()) { location.hash = url.hash; return }
  if (url.href === location.href) history.replaceState(null, '', url)
  else history.pushState(null, '', url)
  show()
}

function click(e) {
  const link = e.target.closest?.('a[href]')
  if (!(link instanceof HTMLAnchorElement) || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  if ((link.target && link.target !== '_self') || link.hasAttribute('download') || outdated || !ours(link)) return
  // A place on the same page is the browser's: it tells the page with hashchange.
  if (link.pathname + link.search === address() && link.getAttribute('href').includes('#')) return
  e.preventDefault()
  go(link.href)
}
// Back and Forward. A page that keeps its own places in the history answers for those itself.
const back = () => { if (address() !== shown) show() }

export function useRoute() {
  useEffect(() => {
    document.addEventListener('click', click)
    window.addEventListener('popstate', back)
    return () => { document.removeEventListener('click', click); window.removeEventListener('popstate', back) }
  }, [])
  return useSyncExternalStore(subscribe, () => route)
}
