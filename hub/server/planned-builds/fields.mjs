// Checked fields, ids that never change, and an order. Pure: nothing here reads or writes a file.
import {need} from '../files.mjs'

// One check a field: it answers the value to keep, or says what is wrong with it.
export const words = (max, what, missing) => value => {
  need(typeof value === 'string', what + ' is words')
  const said = value.replace(/\s+/g, ' ').trim()
  need(said.length <= max, `${what} is too long: ${said.length} characters, and ${max} fit`)
  need(said || !missing, missing)
  return said
}
export const name = words(120, 'The name', 'Give it a name')
export const oneOf = (list, what) => value => { need(list.includes(value), `${what} is one of: ${list.join(', ')}`); return value }
export const yesNo = what => value => { need(typeof value === 'boolean', what + ' is yes or no'); return value }
export function day(value) {
  need(!value || /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value + 'T00:00:00Z').toJSON()?.startsWith(value), 'The date is not a real day')
  return value || null
}
const trackerId = /^[\w-]{1,60}$/
export const link = what => value => { need(value === '' || trackerId.test(value), what); return value }
export function links(value) {
  need(Array.isArray(value) && value.length <= 20 && value.every(id => trackerId.test(id)), 'Up to 20 tracker items fit, each by its id')
  return [...new Set(value)]
}
// Only the fields that were sent, checked.
export const fields = (sent, checks) => Object.fromEntries(Object.entries(checks).filter(([key]) => sent[key] !== undefined).map(([key, check]) => [key, check(sent[key])]))

// An id is made from the first name and then never changes, so a link to it keeps working.
function newId(name, list) {
  const start = name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/^(.{1,40})(?:-.*)?$/, '$1').slice(0, 40) || 'item'
  let id = start
  for (let n = 2; list.some(item => item.id === id); n++) id = start + '-' + n
  return id
}
// A new item for a list, with `id` when it had one before and it is still free.
export function made(sent, checks, empty, list, id) {
  const checked = fields({...empty, ...sent}, checks)
  return {id: id && !list.some(item => item.id === id) ? id : newId(checked.name ?? checked.text, list), ...checked}
}
// What was deleted comes back from the page, so it is checked like anything else it sends.
export function whole(sent) {
  need(sent && typeof sent === 'object' && /^[a-z0-9-]{1,50}$/.test(sent.id), 'There is nothing to put back')
  return sent
}
// `before` is the id of the item it goes in front of. An empty one means the end.
export function place(list, item, before) {
  const at = before ? list.findIndex(other => other.id === before) : list.length
  need(at >= 0, 'What it should go in front of is not there: ' + before, 404)
  list.splice(at, 0, item)
}
export function take(list, item) {
  const at = list.indexOf(item)
  list.splice(at, 1)
  return list[at]?.id || '' // what it stood in front of
}
