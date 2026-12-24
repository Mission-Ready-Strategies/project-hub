// The text of a document without its Markdown marks, for headings and for what a search found.
export const plain = text => text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]|<!--.*?-->/g, '').replace(/^\s*(?:#+|>|[-+]|\d+\.)\s+/, '').replace(/\s*\|\s*/g, '  ').trim()

// A text without the lines about it that a tool wrote between two --- at its top.
export const bodyOf = source => source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, '')

// The address of a heading, as links in the documents write it: economy.md#the-pace.
export const slug = heading => plain(heading).toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-')

// A document in its parts: what stands before the first "## ", then one part for each. With 3 it splits a part at its "### ".
export function split(markdown, level = 2) {
  const sections = []
  let intro = '', code = false
  for (const line of markdown.split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) code = !code
    const heading = !code && line.match(/^(#{2,4}) (.+)$/), depth = heading ? heading[1].length : 0
    if (depth === level) { sections.push({title: plain(heading[2]), id: slug(heading[2]), under: [], markdown: ''}); continue }
    if (depth === level + 1 && sections.length) sections.at(-1).under.push(slug(heading[2]))
    if (sections.length) sections.at(-1).markdown += line + '\n'
    else intro += line + '\n'
  }
  // A link may name an address that stands somewhere else in the document.
  const addresses = markdown.match(/^\[[^\]]+\]: \S+.*$/gm)
  if (addresses) for (const s of sections) s.markdown += '\n' + addresses.join('\n')
  return {intro, sections}
}

// The start of a long introduction, and the rest of it. It breaks between paragraphs only.
export function shorten(intro, room) {
  let used = 0, code = false, start = ''
  const blocks = intro.split(/\n{2,}/)
  while (blocks.length && (used < room || code)) {
    // A table right after the room is used up would push the parts off the screen again.
    if (used > room / 2 && !code && blocks[0].startsWith('|')) break
    const block = blocks.shift()
    if ((block.match(/^\s*(?:```|~~~)/gm) || []).length % 2) code = !code
    used += block.length
    start += block + '\n\n'
  }
  const rest = blocks.join('\n\n')
  return rest.trim().length > room / 2 ? [start, rest] : [intro, '']
}

const sentence = /\p{Ll}[.!?:]["”)]?(?:\s|$)/u

// The best line with these words, and the part it is in: a sentence first, then any other line, a table only when there is
// nothing else. `row` says that it came from a table.
export function find(markdown, query) {
  const words = query.trim().toLowerCase(), names = [], lines = markdown.split('\n')
  let code = false, best
  if (!words) return
  for (const [i, line] of lines.entries()) {
    if (/^\s*(?:```|~~~)/.test(line)) code = !code
    // The names of the columns say nothing alone, and on a phone they are not shown as a row.
    if (!code && line.trim().startsWith('|') && /^\s*\|[\s:|-]+$/.test(lines[i + 1] || '')) continue
    const heading = !code && line.match(/^(#{1,3}) (.+)$/)
    if (heading?.[1] === '#') continue
    if (heading) names.splice(heading[1].length - 2, 2, heading[2])
    const row = !code && /^\s*\|/.test(line)
    let text = plain(line), from = 0
    if (row) {
      const cells = line.split(/(?<!\\)\|/).slice(1).map(plain), cell = cells.find(c => c.toLowerCase().includes(words))
      if (!cell) continue
      // The first cell says what the row is about.
      if (cell !== cells[0] && cells[0]) { from = cells[0].length + 2; text = cells[0] + ': ' + cell } else text = cell
    }
    const at = text.toLowerCase().indexOf(words, from)
    if (at < 0) continue
    const rank = row || code ? 1 : heading || !sentence.test(text) ? 2 : 3
    if (best && best.rank >= rank) continue
    const cut = at < 40 ? 0 : text.indexOf(' ', at - 40) + 1 || at - 40, end = at + words.length
    best = {rank, row, under: names.length ? slug(names.at(-1)) : '', part: names.filter(Boolean).map(plain), heading: !!heading,
      before: (cut ? '… ' : '') + text.slice(cut, at), hit: text.slice(at, end), after: text.slice(end, end + 90) + (text.length > end + 90 ? ' …' : '')}
    if (rank === 3) break
  }
  return best
}
