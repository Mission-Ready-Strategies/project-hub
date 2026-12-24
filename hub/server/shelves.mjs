// Folders beside Planning/Documents that the Documents page shows by itself, only to read: Planning/research, what was
// found out, and Planning/reviews, what a check said. README.md and AGENTS.md stand above them. Lines between two --- at
// the top of a page say more about it, and all of them are optional:
//   title:   its name, otherwise the first heading
//   date:    2026-01-31, otherwise the day the file changed
//   answer:  what came out, in a sentence or two. It stands in the list, so most pages need not be opened
//   tasks:   ids from the tracker that came of it, with commas between them
//   state:   old, for a page that is only kept for the record
// A project that keeps its documents another way exports `shelves` from server/own.
import fs from 'node:fs'
import path from 'node:path'
import {root} from './config.mjs'
import {stamp} from './files.mjs'
import {dayOf} from '../src/lib/format.js'

const front = ['README.md', 'AGENTS.md'], folders = {research: 'Planning/research', checks: 'Planning/reviews'}
const titles = {start: 'Start here', documents: 'How it is meant to work', research: 'What we found out', checks: 'Reports of checks'}

const known = new Map()
function about(file) {
  const at = path.join(root, file), stat = fs.statSync(at, {throwIfNoEntry: false})
  if (!stat?.isFile()) return null
  const now = stamp(at, stat), last = known.get(file)
  if (last?.now === now) return last.said
  const source = fs.readFileSync(at, 'utf8'), head = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)?.[1] || ''
  const lines = Object.fromEntries([...head.matchAll(/^(title|date|answer|tasks|state):[ \t]*(.*?)[ \t]*$/gm)].map(([, key, value]) => [key, value.replace(/^"(.*)"$/, '$1')]))
  const said = {
    title: lines.title || source.match(/^# (.+)$/m)?.[1] || path.basename(file, '.md'), date: /^\d{4}-\d{2}-\d{2}$/.test(lines.date) ? lines.date : dayOf(stat.mtimeMs),
    answer: lines.answer || '', tasks: (lines.tasks || '').split(',').map(t => t.trim()).filter(Boolean), state: lines.state === 'old' ? 'old' : 'current', notes: [],
  }
  known.set(file, {now, said})
  return said
}

const pages = folder => { try { return fs.readdirSync(path.join(root, folder)).filter(n => /^[\w-]+\.md$/.test(n)).sort().map(n => folder + '/' + n) } catch { return [] } }

function state() {
  const lying = Object.entries(folders).flatMap(([shelf, folder]) => pages(folder).map(file => ({file, shelf})))
  const items = [...front.map(file => ({file, shelf: 'start'})), ...lying].map(i => ({...i, ...about(i.file)})).filter(i => i.title)
  return {shelves: Object.entries(titles).map(([id, title]) => ({id, title})), items, sources: [], problems: [], trouble: '', reading: false}
}

// What a document is called in the address of the page: /documents/research/pacing. Nothing for a file on no shelf.
function idOf(file) {
  const name = path.posix.basename(file, '.md'), folder = path.posix.dirname(file)
  if (front.includes(file)) return 'start/' + name
  if (folder === 'Planning/Documents') return name
  const shelf = Object.keys(folders).find(id => folders[id] === folder)
  return shelf && /^[\w-]+$/.test(name) ? shelf + '/' + name : undefined
}

// Nothing while both folders are empty: then the page is the list of the documents, as before.
export const lyingBeside = () => Object.values(folders).some(folder => pages(folder).length) ? {ready() {}, state, idOf} : null
