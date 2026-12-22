import {format, isSameDay, isSameYear} from 'date-fns'

export const formatDate = value =>
  value ? new Date(value + 'T12:00:00').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}) : null

// Today reads as a time, this year as a day and time, anything older with its year.
// "Today" starts the label unless words come before it.
export function formatTime(value, now = Date.now(), before = '') {
  const at = new Date(value)
  return (before && before + ' ') + format(at, isSameDay(at, now) ? before ? "'today at' h:mm a" : "'Today at' h:mm a" : isSameYear(at, now) ? "MMM d 'at' h:mm a" : 'MMM d, yyyy')
}

export function duration(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000))
  if (seconds < 60) return seconds + ' sec'
  const minutes = Math.round(seconds / 60)
  return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' hr ' + minutes % 60 + ' min'
}

export const thousands = n => n < 1000 ? String(n) : n < 1e6 ? (n / 1000).toFixed(n < 1e4 ? 1 : 0) + ' thousand' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' million'
export const plural = (n, one, many = one + 's') => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many)

export const matches = (item, query) =>
  Object.values(item).join(' ').toLowerCase().includes(query.trim().toLowerCase())
