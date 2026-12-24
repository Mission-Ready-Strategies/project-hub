// The update message of a build, made from the lines its items carry. Pure: it writes text and posts nothing.
export const sections = {additions: 'Additions', changes: 'Changes', fixes: 'Fixes', test: 'Please test', known: 'Known issues'}
// The first three say what an item changed. The other two are about a whole build, and only testers read them.
export const forBuild = section => ['test', 'known'].includes(section)
const longest = 80

// Merged into the build: only then may its lines be in a message.
export const merged = item => ['in-build', 'ready'].includes(item.stage)

const emoji = /(?![©®™])[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u
const warnings = ({section, text}) => [
  text.length > longest && `${text.length} characters, and ${longest} is the most`,
  emoji.test(text) && 'It has an emoji',
  section === 'fixes' && !/^Fixed\s/.test(text) && 'A fix starts with "Fixed"',
].filter(Boolean)

const longDate = value => new Date(value + 'T12:00:00').toLocaleDateString('en-US', {day: 'numeric', month: 'long', year: 'numeric'})
const linesOf = item => item.lines.map(line => ({...line, of: item.id, about: item.name, draft: !merged(item)}))

// One message belongs to the first step, for testers, and the public one to the second. Both gather the lines of the builds that
// go along (`along`), each once. Testers read what is new first, and no known issue of an older build. The public one leaves out
// what is only for testers and what was hidden from the public.
export function messageOf(build, on, {along, at, names, project, end}) {
  const test = on === 'test', seen = new Set(), hidden = new Set([...along, build].flatMap(b => b.hidden))
  const whole = b => b.lines.map(line => ({...line, of: '', about: '', draft: false})), from = (b, lines) => lines.map(line => ({...line, from: {id: b.id, name: b.name}}))
  const all = test ? [...build.items.flatMap(linesOf), ...whole(build), ...along.flatMap(b => from(b, [...b.items.flatMap(linesOf), ...whole(b).filter(l => l.section !== 'known')]))]
    : [...along.flatMap(b => from(b, b.items.flatMap(linesOf))), ...build.items.flatMap(linesOf)]
  const lines = all.filter(l => { const key = l.text.toLowerCase(), first = !seen.has(key); if (!l.draft) seen.add(key); return test && !l.from || first })
    .map(l => ({...l, hidden: !test && hidden.has(l.text), warnings: warnings(l)}))
  const posted = lines.filter(l => !l.draft && !l.hidden)
  const parts = Object.entries(sections).map(([id, word]) => [word, posted.filter(l => l.section === id)]).filter(([, list]) => list.length)
  const text = [`**${test ? names.test : project} update: ${longDate(at)}**`, ...parts.map(([word, list]) => [`**${word}**`, ...list.map(l => '- ' + l.text)].join('\n')), ...end ? [end] : []].join('\n\n')
  return {text: posted.length ? text : '', lines, silent: build.items.filter(i => !i.lines.length).map(i => i.name)}
}
