// What an agent works for, in plain words. A row that names its own `group` goes by that. For the others the name says it:
// the first line that fits counts.
const purposes = [
  ['Fixing problems', /^(fix|fixes|repairs?)\b|\bfixed$|\brepairs\b/i],
  ['Checking the work', /^(check|review|audit|qa|second (look|reader|pair of eyes))\b|\bchecked$|\btests?\b/i],
  ['Finding things out', /^(research|read)\b|\bfacts$/i],
]
const rest = 'Building'
// These words only repeat the group, so inside it they go.
const lead = /^(fix|fixes|check|review|research)( \d+)?: /i

export const groupOf = a => a.group || purposes.find(([, fits]) => fits.test(a.name))?.[0] || rest
export const shortName = a => { const name = a.name.replace(lead, ''); return name.charAt(0).toUpperCase() + name.slice(1) }

// Rows by their agent's group, the biggest group first and the catch-all last.
export function grouped(rows) {
  const by = Map.groupBy(rows, r => groupOf(r.agent))
  return [...by].map(([name, list]) => ({name, list})).toSorted((a, b) => (a.name === rest) - (b.name === rest) || b.list.length - a.list.length)
}

// One run can stand in the list twice: under its row in the plan and once more as a session, or in two rows of the plan.
const words = name => new Set(name.toLowerCase().match(/[a-z\d]{3,}/g))
export function once(agents) {
  const runs = new Map(), planned = []
  for (const a of agents) {
    if (a.status === 'running' && a.run && !(runs.get(a.run)?.started)) runs.set(a.run, a)
    if (a.source === 'project') planned.push([a, words(a.name)])
  }
  const near = (one, other) => one && other && Math.abs(one - other) < 6e5
  return agents.filter(a => {
    if (a.status === 'running' && a.run && runs.get(a.run) !== a) return false
    if (a.source !== 'session') return true
    const mine = words(a.name), on = a.status === 'running'
    const same = theirs => { const n = mine.intersection(theirs).size; return n > 0 && n * 2 >= Math.min(mine.size, theirs.size) }
    return !planned.some(([b, theirs]) => (on ? ['running', 'review'].includes(b.status) && near(a.started, b.started) : near(a.ended, b.ended)) && same(theirs))
  })
}
