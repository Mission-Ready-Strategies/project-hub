import {useEffect, useState} from 'react'

// Another page of the hub without loading the hub again: the menu stays where it is, and what was read before shows at once.
const read = new Map() // how far down each address was read
const address = () => location.pathname + location.search
const frame = () => document.querySelector('.hub-page')
let here = address(), isPage = () => false, show = null, old = false
// Once the hub itself was updated, the next page loads it fresh.
export const hubUpdated = () => { old = true }

export function go(url) {
  const to = new URL(url, location.href)
  if (old || !show || to.origin !== location.origin || !isPage(to.pathname)) return location.assign(to)
  const same = to.pathname + to.search === address()
  if (same && to.hash === location.hash) return frame()?.scrollTo({top: 0})
  // The page it is on listens for that itself.
  if (same && to.hash) { location.hash = to.hash; return }
  read.set(location.href, frame()?.scrollTop || 0)
  // What was open over this page is gone, and its step in the history (hooks/use-back.js) becomes the new page.
  history[history.state?.over ? 'replaceState' : 'pushState'](null, '', to)
  show(0)
}

// `route` reads the address. `turn` is new for every page that is opened, so each starts clean.
export function useNavigation(currentRoute, known) {
  const [now, setNow] = useState(() => ({route: currentRoute(), turn: 0, top: 0}))
  useEffect(() => {
    isPage = known
    show = top => {
      const route = currentRoute()
      here = address()
      setNow(({turn}) => ({route, turn: turn + 1, top}))
    }
    const click = e => {
      const link = e.target.closest?.('a[href]')
      if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return
      const to = new URL(link.href)
      if (to.origin !== location.origin || !known(to.pathname)) return
      e.preventDefault()
      go(to)
    }
    // Moving inside one page changes only what comes after the #, and that page handles it.
    const back = () => { if (address() !== here) show(read.get(location.href) || 0) }
    document.addEventListener('click', click)
    window.addEventListener('popstate', back)
    return () => { document.removeEventListener('click', click); window.removeEventListener('popstate', back) }
  }, [])
  useEffect(() => {
    if (!now.turn) return
    // The keyboard and a screen reader start at the page, not at the link that is gone.
    document.querySelector('.hub-main')?.focus({preventScroll: true})
    if (!now.top) return
    // Back to where it was read, as soon as the page is long enough again.
    let wait = 0
    const until = performance.now() + 3000, stop = () => cancelAnimationFrame(wait)
    const step = () => {
      const f = frame()
      if (f) { f.scrollTop = now.top; if (Math.abs(f.scrollTop - now.top) < 2) return }
      if (performance.now() < until) wait = requestAnimationFrame(step)
    }
    step()
    window.addEventListener('pointerdown', stop, {once: true})
    window.addEventListener('wheel', stop, {once: true})
    return () => { stop(); window.removeEventListener('pointerdown', stop); window.removeEventListener('wheel', stop) }
  }, [now])
  return now
}
