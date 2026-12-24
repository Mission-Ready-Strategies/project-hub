import {useState} from 'react'

const recall = key => { try { const kept = JSON.parse(localStorage.getItem(key)); return kept && typeof kept === 'object' ? kept : {} } catch { return {} } }

// What someone folded or opened on a page, remembered in this browser under `key`. What they never touched starts as `Fold` says.
export function useFolds(key) {
  const [now, setNow] = useState({}), [kept] = useState(() => recall(key))
  // A link opens what it points to for this visit only, so what was folded before stays folded next time.
  const show = (...ids) => setNow(old => ({...old, ...Object.fromEntries(ids.map(id => [id, true]))}))
  const toggle = (id, on) => {
    setNow(old => ({...old, [id]: on}))
    // Another tab may have saved since, so its answers are read again first.
    try { localStorage.setItem(key, JSON.stringify({...recall(key), [id]: on})) } catch {}
  }
  return {chosen: id => now[id] ?? kept[id], show, toggle}
}
