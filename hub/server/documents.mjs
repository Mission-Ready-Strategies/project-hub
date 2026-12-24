// The documents. Those in Planning/Documents are written and changed on the page itself. A project may have more shelves
// (server/own/shelves.mjs): what was found out, reports of checks, the first page. Those are only read here, and their
// text is asked for one by one, because there are many.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {root} from './config.mjs'
import {need, rel, stamp, text, under} from './files.mjs'
import {mine} from './own.mjs'
import {bodyOf, find} from '../src/features/documents/markdown.js'
import {isPicturePath, pictured} from '../src/features/documents/pictures.js'
import {around, bare, best, wordsOf} from '../src/features/search/find.js'

export const folder = path.join(root, 'Planning/Documents')
export const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 16)
const heading = markdown => markdown.match(/^# (.+)$/m)?.[1]

export function documents() {
  if (!fs.existsSync(folder)) return []
  return fs.readdirSync(folder).filter(n => /^[\w-]+\.md$/.test(n) && fs.lstatSync(path.join(folder, n)).isFile()).sort().map(n => {
    const file = path.join(folder, n), markdown = fs.readFileSync(file, 'utf8'), id = n.slice(0, -3)
    return {id, title: heading(markdown) || id, file: rel(file), markdown, revision: hash(markdown), modifiedAt: fs.statSync(file).mtimeMs}
  })
}

// ---- The other shelves

// A text and what a search needs of it, read again only when the file changed.
const texts = new Map()
function opened(file) {
  const at = path.join(root, file), stat = fs.statSync(at, {throwIfNoEntry: false})
  if (!stat?.isFile()) return null
  const now = stamp(at, stat), known = texts.get(file)
  if (known?.now === now) return known
  const markdown = bodyOf(fs.readFileSync(at, 'utf8')), next = {now, markdown, title: heading(markdown), said: bare(markdown), modifiedAt: stat.mtimeMs}
  texts.set(file, next)
  return next
}

// Everything on them but Planning/Documents, and the notes behind a page as documents of their own: `of` is that page.
function shelved(items) {
  return items.filter(i => i.shelf !== 'documents').flatMap(({id: _, named, notes, ...item}) => {
    const id = mine.shelves.idOf(item.file)
    return [{...item, id, modifiedAt: fs.statSync(path.join(root, item.file), {throwIfNoEntry: false})?.mtimeMs},
      ...notes.map(file => ({id: mine.shelves.idOf(file), shelf: 'notes', of: id, file, title: opened(file)?.title || path.basename(file, '.md')}))]
  })
}

// All of them, and `library`: the names of the shelves, what is out of place, and the pages of others. Without other
// shelves it is nothing. `short` leaves out the text and the pages of others.
export function library(short) {
  const own = documents().map(({markdown, ...d}) => short ? d : {...d, markdown})
  if (!mine.shelves) return {documents: own}
  const {shelves, items, sources, problems, trouble, reading} = mine.shelves.state(), about = new Map(items.map(i => [i.file, i]))
  return {
    documents: [...own.map(d => { const {answer = '', tasks = [], state, date} = about.get(d.file) || {}; return {...d, shelf: 'documents', answer, tasks, state, date} }), ...shelved(items)],
    library: {shelves, problems, trouble, reading, ...!short && {sources}},
  }
}

const others = () => mine.shelves ? shelved(mine.shelves.state().items) : []

// The text of one that the page only reads.
export function documentText(id) {
  const doc = others().find(d => d.id === id), read = doc && opened(doc.file)
  need(read, 'That document is not here any more', 404)
  return {id, markdown: read.markdown}
}

// What a search finds in them. `text` has every word that is not in the title, for the search of the whole Hub; `hit` is
// the line with the words and the part it is in, and `words` is what to look for in the open document.
const MOST = 60
export function findDocuments(asked) {
  const query = text(asked, 120), words = wordsOf(query)
  if (query.length < 2) return {hits: []}
  const all = others().map(d => ({...d, read: opened(d.file)})).filter(d => d.read)
  return {hits: best(words, all, d => d.title, d => [d.answer, d.read.said, d.id].join(' ')).slice(0, MOST).map(({item: {id, title, answer = '', read}}) => {
    const known = (title + ' ' + answer).toLowerCase(), whole = find(read.markdown, query), word = words.toSorted((a, b) => b.length - a.length)[0]
    // A word that is nowhere but in its address counts too: "retention" for /documents/research/retention.
    return {id, text: [answer, ...words.filter(w => !known.includes(w)).map(w => around([w], '', read.said).replace(/^… | …$/g, '') || id)].filter(Boolean).join(' … '), words: whole ? query : word, hit: whole || find(read.markdown, word)}
  })}
}

// Pictures of a document, by their path from the top of the project. Those of a mockup have an address of their own.
export const documentImage = file => isPicturePath(file) && pictured.some(place => file.startsWith(place)) ? under(root, file) : null
