import {useEffect, useState} from 'react'

const key = 'agents-visit', AWAY = 10 * 60e3
const recall = () => { try { return JSON.parse(localStorage.getItem(key)) || {} } catch { return {} } }

// When this browser last had the page in view, before this visit. Ten minutes away starts a new visit, so a reload changes
// nothing. Null the first time.
export function useLastVisit() {
  const [from, setFrom] = useState(() => { const {from, last} = recall(); return last && Date.now() - last > AWAY ? last : from || null })
  useEffect(() => {
    const look = () => {
      if (document.hidden) return
      const kept = recall(), now = Date.now(), next = kept.last && now - kept.last > AWAY ? kept.last : kept.from || null
      setFrom(next)
      try { localStorage.setItem(key, JSON.stringify({from: next, last: now})) } catch {}
    }
    look()
    const timer = setInterval(look, 10000)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [])
  return from
}
