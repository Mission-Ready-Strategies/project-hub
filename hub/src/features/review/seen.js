import {useCallback, useEffect, useRef, useState} from 'react'
import {silence} from '@/lib/api'

// What was looked at on this visit, by the address of the exact version of a file.
const looked = new Set()
export const wasSeen = key => looked.has(key)
// Long enough that no second tap, meant for the one before, can answer for what has just come up.
const HOLD = 600

// Whether the thing with this address stands on the stage. The stage reports what it really drew, or why it could not.
export function useSeen(key) {
  const [stage, setStage] = useState({}), since = useRef(Infinity), [, again] = useState(0)
  const report = useCallback((key, trouble = '') => setStage({key, trouble}), [])
  const mine = !!key && stage.key === key, here = mine && !stage.trouble
  useEffect(() => {
    since.current = Infinity
    if (!here) return
    let timer
    const begin = () => {
      clearTimeout(timer)
      since.current = Infinity
      if (document.hidden) return
      since.current = performance.now()
      timer = setTimeout(() => { if (!looked.has(key)) { looked.add(key); again(n => n + 1) } }, HOLD)
    }
    begin()
    document.addEventListener('visibilitychange', begin)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', begin) }
  }, [key, here])
  return {here, trouble: mine ? stage.trouble : '', report, early: () => !(performance.now() - since.current >= HOLD)}
}

// Why a file did not come up, in words that say who has to do something about it.
export async function whyNot(url, what, lead) {
  let answer
  try { answer = await fetch(url, {method: 'HEAD', cache: 'no-store'}) } catch { return {words: silence, again: true} }
  if (answer.status === 404) return {words: `This ${what} is missing. ${lead} has to put it back.`}
  if (!answer.ok) return {words: `The Hub could not read this ${what}.`, again: true}
  return {words: `This ${what} cannot be shown. ${lead} has to make it again.`}
}
