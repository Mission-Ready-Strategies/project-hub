// The server counts from here too (server/short.mjs), so nothing here needs the page.
import {setsOf} from '../review/sets.js'

// As in components/status-mark.jsx, which only a page can read.
const READY = 'Ready for review'

// One of each for the whole list: `localeCompare` makes a new one for every two names, and there can be more than a thousand.
const kindOrder = new Intl.Collator(), nameOrder = new Intl.Collator(undefined, {numeric: true})
const byKind = (a, b) => kindOrder.compare(a.kind, b.kind) || nameOrder.compare(a.name, b.name)

// Where a set stands. While one of its pictures is being changed, the whole set waits for that.
export const groups = [
  ['ready', 'Waiting for you'],
  ['changing', 'Being changed', ['Queued', 'In progress']],
  ['audit', 'Waiting for a check', ['Waiting for audit']],
  ['approved', 'Approved'],
]
function standing(set, reviews) {
  const all = set.items.map(a => reviews[a.id]?.status || READY)
  return groups.find(([, , statuses]) => statuses?.some(s => all.includes(s)))?.[0] || (all.includes(READY) ? 'ready' : 'approved')
}

// Every asset in its set, each set with where it stands, in the order they are read. The Overview counts from here too.
export const reviewSets = (assets, reviews) => setsOf(assets).map(s => ({...s, kind: s.main.category, group: standing(s, reviews)})).sort(byKind)
