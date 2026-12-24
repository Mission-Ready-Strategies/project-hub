// How a time, a number and a list of words read, the same on every page.

// All times are in one zone, so every page and every device says the same: `timeZone` in hub.config.json. A page has it
// from index.html, the server from its settings (server/config.mjs). Without it, or with one that does not exist, it is
// the zone of the device.
export let zone
let hour, written
const maker = (how, timeZone, language = 'en-US') => new Intl.DateTimeFormat(language, {timeZone, ...how})
export function timesIn(name) {
  try { zone = maker({}, name || undefined) && name || undefined } catch { zone = undefined }
  hour = maker({hour: 'numeric', minute: '2-digit'}, zone)
  written = maker({year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'}, zone, 'sv-SE')
}
timesIn(globalThis.document?.documentElement.dataset.timeZone)
const thisYear = maker({month: 'short', day: 'numeric'}, 'UTC'), otherYear = maker({month: 'short', day: 'numeric', year: 'numeric'}, 'UTC')

const DAY = 864e5
const isDay = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
const near = (day, by) => new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10)

// "8:15 PM"
export const clock = at => hour.format(new Date(at)).replace(/\s/g, ' ')

// A time as a file has it: "2026-12-23 20:15:00".
export const stampOf = at => written.format(new Date(at))
// The day something was on, as 2026-12-23. A day that is written that way already stays that day in every zone.
export const dayOf = at => isDay(at) ? at : stampOf(at).slice(0, 10)
// The other way: the moment it is 20:15 on that day. When the clocks go back, an hour comes twice, and the first one counts.
export function momentOf(day, time = '00:00') {
  const shown = Date.parse(day + 'T' + time + 'Z'), ahead = at => Date.parse(stampOf(at).replace(' ', 'T') + 'Z') - at
  const about = shown - ahead(shown), exact = shown - ahead(about)
  return exact + ahead(exact) === shown ? exact : about
}
export const today = () => dayOf(Date.now())

// "Dec 12", and with its year when that is another one.
export function shortDate(at, now = Date.now()) {
  const day = dayOf(at)
  return (day.slice(0, 4) === dayOf(now).slice(0, 4) ? thisYear : otherYear).format(new Date(day))
}

// "Today", "Yesterday", "Tomorrow" or "Dec 12". The day before is the one before on the calendar: when the clocks change, a day
// has 23 or 25 hours.
export function dayName(at, now = Date.now()) {
  const day = dayOf(at), here = dayOf(now)
  return day === here ? 'Today' : day === near(here, -1) ? 'Yesterday' : day === near(here, 1) ? 'Tomorrow' : shortDate(day, now)
}

// The same in the middle of a sentence: "today", "Dec 12". dayOn says "on Dec 12".
export const dayInside = (at, now) => dayName(at, now).replace(/^(Today|Yesterday|Tomorrow)$/, name => name.toLowerCase())
export const dayOn = (at, now) => dayInside(at, now).replace(/^(?=[A-Z])/, 'on ')

// "8:15 PM" today, "Yesterday at 10:50 PM", "Dec 12 at 4:00 PM", and only the day in another year.
// With words before it: "Updated yesterday at 10:50 PM".
export function formatTime(at, now = Date.now(), before = '') {
  if (at == null || Number.isNaN(+new Date(at))) return ''
  const day = (before ? dayInside : dayName)(at, now), other = dayOf(at).slice(0, 4) !== dayOf(now).slice(0, 4)
  return (before ? before + ' ' : '') + (dayOf(at) === dayOf(now) ? clock(at) : other && day === shortDate(at, now) ? day : day + ' at ' + clock(at))
}
// In the middle of a sentence: "yesterday at 10:50 PM". timeOn also says "at 8:15 PM" and "on Dec 12 at 4:00 PM".
export const timeInside = (at, now) => formatTime(at, now, ' ').trim()
export const timeOn = (at, now) => timeInside(at, now).replace(/^(?=\d)/, 'at ').replace(/^(?=[A-Z])/, 'on ')

// "Dec 12, 2026", for a day that was planned or written down.
export const formatDate = value => value ? otherYear.format(new Date(dayOf(value))) : null

// How long ago, only where the age is the point: "5 minutes", "2 hours", "3 days".
const spans = [['year', 365 * DAY], ['month', 30 * DAY], ['day', DAY], ['hour', 36e5], ['minute', 6e4]]
export function age(ms) {
  const [name, length] = spans.find(([, length]) => ms >= length) || spans.at(-1)
  return plural(Math.max(1, Math.floor(ms / length)), name)
}
export const ago = (at, now = Date.now()) => now - new Date(at) < 6e4 ? 'Just now' : age(now - new Date(at)) + ' ago'

// How long something takes: "44 sec", "12 min", "2 hr 5 min". `words` writes the units out: "2 hours 5 minutes".
export function duration(ms, words) {
  const seconds = Math.max(0, Math.round(ms / 1000)), minutes = Math.round(seconds / 60), hours = Math.floor(minutes / 60), rest = minutes % 60
  if (words) return seconds < 60 ? plural(seconds, 'second') : [hours && plural(hours, 'hour'), rest && plural(rest, 'minute')].filter(Boolean).join(' ')
  return seconds < 60 ? seconds + ' sec' : minutes < 60 ? minutes + ' min' : hours + ' hr ' + rest + ' min'
}

// "1,204", rounded to whole ones unless told how many digits may follow.
export const number = (n, digits = 0) => n.toLocaleString('en-US', {maximumFractionDigits: digits})
// "$12.50", or "$1,204" with no digits.
export const money = (n, digits = 2) => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits})
export const thousands = n => n < 1000 ? String(n) : n < 1e6 ? (n / 1000).toFixed(n < 1e4 ? 1 : 0) + ' thousand' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' million'
export const plural = (n, one, many = one + 's') => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many)

// "a, b and c"
export const join = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1)
// About two lines on a phone, cut after a whole word.
export const short = (text, room = 90) => text.length <= room ? text : text.slice(0, room + 1).replace(/[\s,.;:]*\s\S*$/, '') + '…'

export const matches = (item, query) =>
  Object.values(item).join(' ').toLowerCase().includes(query.trim().toLowerCase())
