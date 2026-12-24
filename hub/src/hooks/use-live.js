import {useCallback, useEffect, useRef, useState, useSyncExternalStore} from 'react'
import {toast} from 'sonner'
import {forgetAnswers, getJson, postJson, silence} from '@/lib/api'

// What each address answered last, and when. A page that was open before shows that at once, and asks again.
const kept = new Map()
// A page that broke may have broken on what is kept here, so its next try asks for everything again.
export const forget = () => { kept.clear(); forgetAnswers() }

// The addresses on this page that stopped answering. A restart takes a few seconds, so silence says nothing before ten.
// When the Hub does answer, only with an error, what is shown may first miss its next turn.
const failing = new Map(), retries = new Set(), watchers = new Set()
let trouble = null
function judge() {
  const old = [...failing.values()].filter(f => Date.now() - f.at > (f.error === silence ? 10000 : Math.max(10000, f.every * 1.5))).sort((a, b) => a.at - b.at)[0] || null
  if (old?.at === trouble?.at && old?.error === trouble?.error) return
  trouble = old
  for (const tell of watchers) tell()
}
const watch = tell => { watchers.add(tell); return () => watchers.delete(tell) }
// {at, error} while something on the page is older than it should be, else null.
export const useTrouble = () => useSyncExternalStore(watch, () => trouble)
export const retryAll = () => Promise.all([...retries].map(ask => ask()))

// While the Hub does not answer, every address waits twice as long before it asks again, up to a minute.
// The first answer of any of them wakes the others.
const LONGEST = 60000, asleep = new Set()
const wake = () => { for (const ask of [...asleep]) ask() }

// Data that refreshes by itself while the page is in view. `at` is when it was read.
// `quiet` is for a number on the side: it asks seldom, and a failure is not worth a word.
export function useLive(url, every = 4000, {quiet = false} = {}) {
  const [data, setData] = useState(() => kept.get(url)?.data ?? null)
  const [error, setError] = useState(''), [, draw] = useState(0)
  const turn = useRef(0), me = useRef({missed: 0}).current
  me.drawn = Date.now()
  const has = useCallback(next => {
    kept.set(url, {data: next, at: Date.now()})
    me.missed = 0
    wake()
    failing.delete(me)
    judge()
    setData(next)
    setError('')
  }, [url])
  const take = useCallback(next => { turn.current++; has(next) }, [has])
  const refresh = useCallback(async () => {
    const mine = ++turn.current
    try {
      const next = await getJson(url, {signal: AbortSignal.timeout(every < 60000 ? 25000 : 60000)})
      if (next === null) throw Error('The Hub stopped in the middle of its answer.')
      // A save that finished meanwhile is newer than this answer.
      if (mine === turn.current) has(next)
    } catch (e) {
      if (mine !== turn.current || quiet) return
      if (e.message === silence) me.missed++
      else { me.missed = 0; wake() }
      setError(e.message)
      if (kept.has(url)) { failing.set(me, {at: kept.get(url).at, error: e.message, every}); judge() }
    }
  }, [url, has, every, quiet])
  useEffect(() => {
    let timer, closed = false, round = 0
    const loop = async () => {
      const mine = ++round
      clearTimeout(timer)
      asleep.delete(loop)
      if (!document.hidden) await refresh()
      if (closed || mine !== round) return
      // The same answer draws nothing, but "3 minutes ago" moves on.
      if (!document.hidden && Date.now() - me.drawn > 59000) draw(n => n + 1)
      // A Hub that was gone is asked again soon, also for what is read only once a minute. An error is not: something outside may be behind it.
      if (me.missed) asleep.add(loop)
      timer = setTimeout(loop, me.missed ? Math.min(Math.min(every, 4000) * 2 ** (me.missed - 1), LONGEST) : every)
    }
    const seen = () => { if (!document.hidden && !(quiet && Date.now() - kept.get(url)?.at < every)) { me.missed = 0; loop() } }
    // Somebody is back at a page that was in view all the time, or the device has a network again.
    const back = () => { if (me.missed) seen() }
    if (quiet && Date.now() - kept.get(url)?.at < every) timer = setTimeout(loop, every)
    else loop()
    if (!quiet) retries.add(refresh)
    document.addEventListener('visibilitychange', seen)
    for (const name of ['focus', 'online']) addEventListener(name, back)
    return () => {
      closed = true
      clearTimeout(timer)
      asleep.delete(loop)
      retries.delete(refresh)
      failing.delete(me)
      judge()
      document.removeEventListener('visibilitychange', seen)
      for (const name of ['focus', 'online']) removeEventListener(name, back)
    }
  }, [refresh, every])
  // Change something, then show the hub's answer. `send` throws what went wrong; `act` says it and resolves to null.
  const send = useCallback(async (body, done) => {
    const next = await postJson(url, body)
    take(next)
    if (done) toast.success(done)
    return next
  }, [url, take])
  const act = useCallback((body, done) => send(body, done).catch(e => { toast.error(e.message === silence ? 'Not saved. ' + silence : e.message); return null }), [send])
  return {data, error, act, send, refresh, take, at: kept.get(url)?.at}
}
