import {useEffect, useRef, useState} from 'react'

const plain = value => value ?? ''
const same = (a, b) => JSON.stringify(plain(a)) === JSON.stringify(plain(b))
const pick = (from, keys) => Object.fromEntries(keys.map(key => [key, from[key]]))
const changes = ({value, first}) => pick(value, Object.keys(value).filter(key => !same(value[key], first[key])))

// Something new carries a mark, `made`, so the server knows it again when it is sent twice. It is kept with the draft.
const newMark = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), n => n.toString(16).padStart(2, '0')).join('')

// What was typed and not saved, on this device. It holds only what is different, and what stood there before.
const drafts = 'hub.draft.'
const read = key => { try { return key && JSON.parse(localStorage.getItem(drafts + key)) } catch { return null } }
const write = (key, draft) => { try { draft ? localStorage.setItem(drafts + key, JSON.stringify(draft)) : localStorage.removeItem(drafts + key) } catch {} }

// What stands in a form, what of it was typed, and its draft. `start` is what it opens with; `name` is the draft's.
export function useForm(start, name) {
  const [key] = useState(name), [kept] = useState(() => read(key)), [, draw] = useState(0)
  // Read by a save that takes a while, so it is always the newest.
  const now = useRef(null)
  now.current ??= {first: start, value: {...start, ...kept?.changed}, over: false, touched: false, made: kept?.made || newMark()}
  const set = next => {
    now.current.value = typeof next === 'function' ? next(now.current.value) : next
    now.current.touched = true
    draw(n => n + 1)
  }
  const keep = () => {
    const {first, over, touched, made} = now.current, changed = changes(now.current), keys = Object.keys(changed)
    if (!key || over) return
    if (!keys.length) write(key, null)
    else if (touched) write(key, {at: Date.now(), made, changed, was: pick(first, keys)})
  }
  const {value, first} = now.current, changed = changes(now.current), dirty = Object.keys(changed).length > 0
  useEffect(() => {
    const soon = setTimeout(keep, 300)
    return () => clearTimeout(soon)
  }, [value])
  useEffect(() => {
    window.addEventListener('pagehide', keep)
    document.addEventListener('visibilitychange', keep)
    return () => {
      window.removeEventListener('pagehide', keep)
      document.removeEventListener('visibilitychange', keep)
      keep()
    }
  }, [])
  useEffect(() => {
    if (!dirty) return
    const stay = e => { if (!now.current.over) e.preventDefault() }
    window.addEventListener('beforeunload', stay)
    return () => window.removeEventListener('beforeunload', stay)
  }, [dirty])
  return {
    value, first, changed, dirty, set, made: now.current.made, latest: () => now.current,
    patch: (field, next) => set(old => ({...old, [field]: next})),
    // When the text it opened with was typed, and which of it somebody else changed since.
    kept: kept && Object.keys(changes({value: {...start, ...kept.changed}, first: start})).length ? {at: kept.at, others: Object.keys(kept.changed).filter(name => !same(kept.was[name], start[name]) && !same(kept.changed[name], start[name]))} : null,
    // Saved or thrown away.
    forget() {
      now.current.over = true
      if (key) write(key, null)
    },
    // Puts what was typed on top of what somebody else saved. Says which of it both changed.
    onto(theirs, together = []) {
      const mine = changes(now.current), {first} = now.current
      const keys = Object.keys(mine), all = keys.some(name => together.includes(name)) ? [...new Set([...keys, ...together])] : keys
      const both = all.filter(name => !same(theirs[name], first[name]) && !same(theirs[name], now.current.value[name]))
      now.current = {...now.current, first: theirs, value: {...theirs, ...pick(now.current.value, all)}}
      draw(n => n + 1)
      return both
    },
  }
}

const listed = words => words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words.at(-1) : words[0]
export const naming = (names, keys) => listed([...new Set(keys.map(key => names[key] || 'something'))])

// Saves a form that names the version it was made from. When somebody else saved in between, only what was typed here goes
// on top of theirs. When both changed the same, nothing is saved before it was said.
// `send(value, revision)` saves, `newest()` gives {record, revision}, `revision` is a ref.
export async function saveOnto(form, {revision, send, newest, names, together}) {
  for (let turn = 0; ; turn++) {
    try { return await send(form.latest().value, revision.current) } catch (e) {
      const next = turn < 4 && await newest().catch(() => null)
      if (!next || next.revision === revision.current) throw e
      if (!next.record) throw Error('Somebody else deleted it meanwhile.')
      revision.current = next.revision
      const both = form.onto(next.record, together)
      if (both.length) throw Object.assign(Error(`Somebody else changed ${naming(names, both)} meanwhile.`), {now: Object.fromEntries(both.map(key => [key, next.record[key]]))})
    }
  }
}
