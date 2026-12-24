import {duration} from '@/lib/format'

// What the Blender line leaves to work out: how long what is in it takes, what belongs together, and what still fails.

const middle = list => { const s = list.toSorted((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null }
const NEARLY = 5 // seconds left for one that already runs longer than usual

// Seconds until the last one in line ends, or null when nobody knows how long something takes. Whatever is next goes to the
// first place that comes free. Large scenes have places of their own, fewer of them.
export function buildsLeft({settings, running, waiting, finished}, now) {
  if (settings.paused && waiting.length) return null
  const usual = b => b.usual ?? middle(finished.filter(f => f.name === b.name && !!f.big === !!b.big).map(f => f.seconds))
  const end = (limit, big) => {
    const spots = Array.from({length: limit}, () => 0), mine = b => !!b.big === big
    for (const b of running.filter(mine)) {
      const seconds = usual(b)
      if (seconds === null) return null
      spots[Math.max(0, spots.indexOf(0))] = Math.max(NEARLY, seconds - (now - b.started) / 1000)
    }
    for (const b of waiting.filter(mine)) {
      const seconds = usual(b)
      if (seconds === null) return null
      spots[spots.indexOf(Math.min(...spots))] += seconds
    }
    return Math.max(...spots)
  }
  const single = end(settings.limit, false), large = end(settings.bigLimit || 1, true)
  return single === null || large === null ? null : Math.max(single, large)
}

// Never to the minute: what is in line now is all it knows.
export function about(seconds) {
  const minutes = Math.ceil(seconds / 300) * 5
  if (seconds < 150) return 'A minute or two'
  if (minutes < 60) return 'About ' + minutes + ' minutes'
  const half = Math.round(minutes / 30) / 2
  return 'About ' + (half === 1 ? 'an hour' : Math.floor(half) + (half % 1 ? ' and a half' : '') + ' hours')
}

// "44 seconds", "2 hours 10 minutes": the way a person says it.
export const spoken = ms => duration(ms, true)

// Runs of the same work that ended within two hours of each other are one row.
const PART = 2 * 3600e3
export function gathered(finished) {
  const out = []
  for (const b of finished) {
    const g = out.find(g => g.name === b.name && g.builds.at(-1).ended - b.ended < PART)
    if (g) g.builds.push(b); else out.push({name: b.name, builds: [b]})
  }
  return out
}
const wentWrong = b => b.exit !== undefined && b.exit !== null && b.exit !== 0 && b.exit !== 'stopped'
// The last build of a name has the last word, unless it is in line again.
export function failedBuilds({finished, running, waiting}) {
  const seen = new Set([...running, ...waiting].map(b => b.name))
  return finished.filter(b => { if (seen.has(b.name) || b.exit === 'stopped') return false; seen.add(b.name); return wentWrong(b) })
}
