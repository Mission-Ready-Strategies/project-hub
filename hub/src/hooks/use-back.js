import {useEffect, useLayoutEffect, useRef} from 'react'

// The back button closes what lies over the page before it leaves the page. Every open dialog, question and sheet has one
// step of its own in the browser's history. Closing may ask something first: what is still open then gets its step again.
const open = [], depth = () => history.state?.over || 0
let later, travelling

function settle() {
  clearTimeout(later)
  later = setTimeout(() => {
    if (travelling) return
    const spare = depth() - open.length
    if (spare > 0) {
      travelling = setTimeout(arrived, 500)
      history.go(-spare)
    }
    push()
  })
}
const push = () => { while (depth() < open.length) history.pushState({over: depth() + 1}, '') }
function arrived() {
  clearTimeout(travelling)
  travelling = 0
  settle()
}
window.addEventListener('popstate', () => {
  if (travelling) return arrived()
  if (depth() < open.length) open.at(-1).close()
  settle()
})
// Loaded again while something was open: its step goes, so the first press on back does something.
settle()

export function useBack(on, close) {
  const latest = useRef(close)
  useEffect(() => { latest.current = close })
  useLayoutEffect(() => {
    if (!on) return
    const me = {close: () => latest.current()}
    open.push(me)
    // At once, for whoever goes back at once. Only a step back takes the browser a moment.
    if (!travelling) push()
    settle()
    return () => {
      open.splice(open.indexOf(me), 1)
      settle()
    }
  }, [on])
}
