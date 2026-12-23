import {useCallback, useEffect, useRef, useState} from 'react'
import {toast} from 'sonner'
import {getJson, postJson} from '@/lib/api'

// Data that refreshes by itself while the page is in view.
export function useLive(url, every = 4000) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const turn = useRef(0)
  const take = useCallback(next => { turn.current++; setData(next); setError('') }, [])
  const refresh = useCallback(async () => {
    const mine = ++turn.current
    try {
      const next = await getJson(url, {signal: AbortSignal.timeout(10000)})
      // A save that finished meanwhile is newer than this answer.
      if (mine === turn.current) { setData(next); setError('') }
    } catch (e) {
      if (mine === turn.current) setError(e.message)
    }
  }, [url])
  useEffect(() => {
    let timer, closed = false
    const loop = async () => {
      if (!document.hidden) await refresh()
      if (!closed) timer = setTimeout(loop, every)
    }
    const seen = () => { if (!document.hidden) refresh() }
    loop()
    document.addEventListener('visibilitychange', seen)
    return () => { closed = true; clearTimeout(timer); document.removeEventListener('visibilitychange', seen) }
  }, [refresh, every])
  // Change something, then show the hub's answer. `send` throws what went wrong; `act` says it and resolves to null.
  const send = useCallback(async (body, done) => {
    const next = await postJson(url, body)
    take(next)
    if (done) toast.success(done)
    return next
  }, [url, take])
  const act = useCallback((body, done) => send(body, done).catch(e => { toast.error(e.message); return null }), [send])
  return {data, error, act, send, refresh, take}
}
