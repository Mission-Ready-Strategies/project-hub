import {useEffect, useMemo, useState, useSyncExternalStore} from 'react'
import {useLive} from './use-live'

// Every asset and mockup with its notes is a lot to read for a page that only counts them. So the Hub has a short form
// (server/short.mjs), and the whole one comes with the first page that needs it. index.html already asked for one of the two.
const all = '/api/review', brief = all + '?short=yes'
let url = window.hubFirst?.[brief] ? brief : all
const watchers = new Set(), watch = tell => { watchers.add(tell); return () => watchers.delete(tell) }
export function askWhole() {
  if (url === all) return
  url = all
  for (const tell of watchers) tell()
}

// The short form in the shape of the whole one, only with less in it. `short` stays on it.
const note = {state: 'Open'}
function opened(data) {
  const reviews = {...data.others}
  const read = type => ({status, open = 0, ...item}) => {
    if (status) reviews[item.id] = {name: item.name, type, status, notes: Array(open).fill(note)}
    return item
  }
  return {...data, assets: data.assets.map(read('asset')), mockups: data.mockups.map(read('mockup')).map(m => ({...m, file: m.id.slice('mockup/'.length)})), reviews}
}

export function useReviewData() {
  // Every page reads this, and it seldom changes: often only while something in it is being worked on.
  const [busy, setBusy] = useState(false)
  const live = useLive(useSyncExternalStore(watch, () => url), busy ? 4000 : 15000), {data: read} = live
  const data = useMemo(() => read?.short ? opened(read) : read, [read])
  const works = useMemo(() => Object.values(data?.reviews || {}).some(r => r.status === 'In progress'), [data])
  useEffect(() => setBusy(works), [works])
  return {...live, data}
}
