// Every page tells the same time, wherever its device is: src/lib/format.js in three zones, over midnight and the two nights
// the clocks change. `npm run build` runs it.
import assert from 'node:assert/strict'

const zones = ['America/Detroit', 'Europe/Berlin', 'UTC'], said = []
let load = 0
async function format(device, zone) {
  process.env.TZ = device
  globalThis.document = {documentElement: {dataset: zone === undefined ? {} : {timeZone: zone}}}
  return import('../src/lib/format.js?' + load++)
}
// What is said, about which moment, at which moment. The offsets are Detroit's.
const cases = [
  ['8:15 PM', '2026-12-23T20:15-05:00', '2026-12-23T21:00-05:00'],
  ['12:00 AM', '2026-12-23T00:00-05:00', '2026-12-23T23:59-05:00'],
  ['11:59 PM', '2026-12-23T23:59-05:00', '2026-12-23T23:59:30-05:00'],
  ['Yesterday at 11:59 PM', '2026-12-23T23:59-05:00', '2026-12-24T00:00-05:00'],
  ['Yesterday at 10:50 PM', '2026-12-22T22:50-05:00', '2026-12-23T23:59-05:00'],
  ['Dec 12 at 4:00 PM', '2026-12-12T16:00-05:00', '2026-12-23T12:00-05:00'],
  ['Tomorrow at 8:00 PM', '2026-12-24T20:00-05:00', '2026-12-23T23:59-05:00'],
  ['Yesterday at 9:00 PM', '2026-12-31T21:00-05:00', '2027-01-01T08:00-05:00'],
  ['Dec 30, 2026', '2026-12-30T21:00-05:00', '2027-01-01T08:00-05:00'],
  // November 1 has 25 hours: 24 hours before 11:30 PM it is still November 1.
  ['Yesterday at 8:00 PM', '2026-10-31T20:00-04:00', '2026-11-01T23:30-05:00'],
  ['12:15 AM', '2026-11-01T00:15-04:00', '2026-11-01T23:59-05:00'],
  ['Tomorrow at 11:30 PM', '2026-11-01T23:30-05:00', '2026-10-31T23:45-04:00'],
  // March 14 has 23: 24 hours before 12:30 AM on the 15th it is already March 13.
  ['Yesterday at 9:00 AM', '2027-03-14T09:00-04:00', '2027-03-15T00:30-04:00'],
  ['Yesterday at 11:30 PM', '2027-03-13T23:30-05:00', '2027-03-14T23:59-04:00'],
  ['Mar 13 at 11:30 PM', '2027-03-13T23:30-05:00', '2027-03-15T00:30-04:00'],
]
for (const device of zones) {
  const f = await format(device, 'America/Detroit')
  for (const [words, at, now] of cases) assert.equal(f.formatTime(Date.parse(at), Date.parse(now)), words, `${at} at ${now} on a device in ${device}`)
  const now = Date.parse('2026-12-23T23:59-05:00')
  said.push([f.formatTime('2026-12-24T03:50:00Z', now), f.formatTime('2026-12-23T03:50:00Z', now, 'Updated'), f.formatTime(now, now, 'Updated'), f.formatDate('2026-12-26'), f.dayName('2026-12-22', now), f.dayOf(now), f.shortDate('2025-12-26', now)].join(' | '))
}
assert.deepEqual([...new Set(said)], ['10:50 PM | Updated yesterday at 10:50 PM | Updated 11:59 PM | Dec 26, 2026 | Yesterday | 2026-12-23 | Dec 26, 2025'])

// Without a zone in the settings, or with one nobody knows, it is the device's. A page never breaks on it.
for (const zone of [undefined, '', 'Detroit', '{{zone}}']) {
  const at = [Date.parse('2026-12-23T20:15-05:00'), Date.parse('2026-12-23T21:00-05:00')]
  assert.equal((await format('Europe/Berlin', zone)).formatTime(...at), '2:15 AM')
  assert.equal((await format('America/Detroit', zone)).formatTime(...at), '8:15 PM')
}
const f = await format('UTC', 'America/Detroit')
// In the middle of a sentence the words are small: "Live since yesterday at 10:50 PM".
{
  const now = Date.parse('2026-12-23T21:00-05:00'), at = ['2026-12-23T20:15-05:00', '2026-12-22T22:50-05:00', '2026-12-24T07:00-05:00', '2026-12-12T16:00-05:00', '2025-12-12T16:00-05:00'].map(text => Date.parse(text))
  assert.deepEqual(at.map(at => f.formatTime(at, now, 'Live since')), ['Live since 8:15 PM', 'Live since yesterday at 10:50 PM', 'Live since tomorrow at 7:00 AM', 'Live since Dec 12 at 4:00 PM', 'Live since Dec 12, 2025'])
  assert.deepEqual(at.map(at => f.timeInside(at, now)), ['8:15 PM', 'yesterday at 10:50 PM', 'tomorrow at 7:00 AM', 'Dec 12 at 4:00 PM', 'Dec 12, 2025'])
  assert.deepEqual(at.map(at => f.timeOn(at, now)), ['at 8:15 PM', 'yesterday at 10:50 PM', 'tomorrow at 7:00 AM', 'on Dec 12 at 4:00 PM', 'on Dec 12, 2025'])
  assert.deepEqual(at.map(at => f.dayOn(at, now)), ['today', 'yesterday', 'tomorrow', 'on Dec 12', 'on Dec 12, 2025'])
}
// A day and a time in a file, and the moment they mean. An hour that comes twice is the first one, one that never comes is an hour later.
for (const [day, time, at] of [['2026-12-23', '20:15', '2026-12-23T20:15-05:00'], ['2026-07-04', '00:00', '2026-07-04T00:00-04:00'], ['2026-11-01', '01:30', '2026-11-01T01:30-04:00'], ['2027-03-14', '02:30', '2027-03-14T03:30-04:00'], ['2026-12-27', undefined, '2026-12-27T00:00-05:00']]) {
  assert.equal(f.momentOf(day, time), Date.parse(at), day + ' ' + time)
  if (day !== '2027-03-14') assert.equal(f.stampOf(at), day + ' ' + (time || '00:00') + ':00')
}
assert.deepEqual([undefined, null, 'soon', NaN].map(at => f.formatTime(at)), ['', '', '', ''])
assert.deepEqual([3e4, 6e4, 36e5 - 1, 7.1e6, 864e5 - 1, 2 * 864e5, 31 * 864e5, 366 * 864e5].map(ms => f.ago(0, ms)), ['Just now', '1 minute ago', '59 minutes ago', '1 hour ago', '23 hours ago', '2 days ago', '1 month ago', '1 year ago'])
assert.deepEqual([44e3, 12 * 6e4, 125 * 6e4].flatMap(ms => [f.duration(ms), f.duration(ms, true)]), ['44 sec', '44 seconds', '12 min', '12 minutes', '2 hr 5 min', '2 hours 5 minutes'])
assert.deepEqual([f.number(1203.6), f.number(9.74, 1), f.money(12.5), f.money(1204, 0), f.money(-3)], ['1,204', '9.7', '$12.50', '$1,204', '-$3.00'])
assert.deepEqual([[], ['a'], ['a', 'b'], ['a', 'b', 'c']].map(f.join), ['', 'a', 'a and b', 'a, b and c'])
assert.deepEqual([f.short('A short one'), f.short('One two, three', 8)], ['A short one', 'One two…'])
console.log(`Times read the same in ${zones.join(', ')}: ${cases.length} moments each.`)
