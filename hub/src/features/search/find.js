const plain = text => (text || '').toLowerCase()

// The words someone typed, and how well a line fits them: every word has to be in its title or its text. 0 is not at all.
export const wordsOf = query => plain(query).split(/\s+/).filter(Boolean)
export function fit(find, title, text = '') {
  const name = plain(title), more = plain(text)
  let points = 0
  for (const word of find) {
    const at = name.indexOf(word)
    if (at === 0) points += 5
    else if (at > 0) points += /[\s(]/.test(name[at - 1]) ? 4 : 2
    else if (more.includes(word)) points += 1
    else return 0
  }
  return points / find.length
}

// The best first. `lift` puts what is still open above what is long done, among lines that fit as well.
export const best = (find, list, title, text, lift = () => 0) => list
  .map(item => ({item, points: fit(find, title(item), text?.(item))}))
  .filter(hit => hit.points)
  .map(hit => ({...hit, points: hit.points + lift(hit.item)}))
  .toSorted((a, b) => b.points - a.points)

// A text without the marks of Markdown.
export const bare = text => text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>|]+/g, '').replace(/\s+/g, ' ').trim()

// The words around the first one that was found, when the title does not show why a line is here.
export function around(find, title, text = '') {
  const name = plain(title), word = find.find(w => !name.includes(w))
  if (!word) return ''
  const clean = bare(text), at = plain(clean).indexOf(word)
  if (at < 0) return ''
  const from = at < 30 ? 0 : clean.indexOf(' ', at - 30) + 1
  const to = clean.length > from + 110 ? clean.lastIndexOf(' ', from + 110) : clean.length
  return (from ? '… ' : '') + clean.slice(from, to) + (to < clean.length ? ' …' : '')
}
