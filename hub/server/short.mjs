// The short form of /api/review, for every page that shows no pictures: what the menu, the search and the Overview
// need, a tenth of the whole. src/hooks/use-review-data.js puts it back in the shape of the whole answer, and the pages
// that need the whole one ask for it there. What is on the list of one must be on the list of the other.
import {reviewSets} from '../src/features/assets/queue.js'

// The pages that open with the whole answer. Another page that needs it (src/features/review/whole.jsx) gets it one step later.
export const wholePages = new Set(['assets', 'store-art', 'mockups', 'notes'])

// The Overview shows a picture of the first piece only while few wait (src/features/overview/needs.js). A longer line goes without.
const few = 30

export function short({assets, mockups, reviews, ...about}) {
  const left = {...reviews}
  // Where it stands, and how many notes are open.
  const standing = id => {
    const record = left[id]
    if (!record) return {}
    delete left[id]
    const open = record.notes.filter(n => n.state === 'Open').length
    return {status: record.status, ...(open && {open})}
  }
  const due = reviewSets(assets, reviews).filter(s => s.group === 'ready'), pictured = new Set(due.length > few ? [] : due.map(s => s.main))
  return {
    ...about, short: true,
    assets: assets.map(a => ({id: a.id, name: a.name, category: a.category, ...standing(a.id), ...(pictured.has(a) && {preview: a.preview})})),
    mockups: mockups.map(m => ({id: m.id, name: m.name, ...standing(m.id)})),
    // The map and the playground have one record each and show its notes, so these are whole. So is what is gone and still has notes.
    others: left,
  }
}
