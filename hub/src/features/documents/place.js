// Finds and marks the words of a search in an open document, so a link from the search ends at them and not at the top of a part.
const mark = 'found'

function rangeIn(block, words) {
  const nodes = [], walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) nodes.push(walk.currentNode)
  const from = nodes.map(n => n.data).join('').toLowerCase().indexOf(words)
  if (from < 0) return
  const range = document.createRange()
  let at = 0, started = false
  for (const n of nodes) {
    if (!started && from < at + n.length) { range.setStart(n, from - at); started = true }
    if (started && from + words.length <= at + n.length) { range.setEnd(n, from + words.length - at); return range }
    at += n.length
  }
}

// `heading` is the one the words stand under. It takes a paragraph before a table, as the search does.
export function showWords(box, heading, query, row) {
  const words = query.trim().toLowerCase()
  const blocks = [...box.querySelectorAll('p, li, blockquote, h2, h3, td, pre')].filter(b => !heading || b === heading || heading.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
  for (const b of blocks.filter(b => (b.tagName === 'TD') === row)) {
    const range = rangeIn(b, words)
    if (!range) continue
    if (window.Highlight && CSS.highlights) CSS.highlights.set(mark, new Highlight(range))
    b.scrollIntoView({block: 'center'})
    // A block of code can be many screens tall, so the words themselves go to the middle.
    const page = box.closest('.hub-page'), at = range.getBoundingClientRect(), frame = page.getBoundingClientRect()
    page.scrollBy(0, at.top - frame.top - frame.height / 2)
    return true
  }
}
export const clearWords = () => window.CSS?.highlights?.delete(mark)
