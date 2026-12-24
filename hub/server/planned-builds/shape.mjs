// What a planned build holds, field by field, and how one is found and put back. Pure: nothing here reads or writes a file.
// There is one kind of build. It is planned, then goes out on the first step (`test`) and then on the second (`live`).
// hub.config.json says what those two are called.
import {HubError, need} from '../files.mjs'
import {day, link, links, made, name, oneOf, whole, words, yesNo} from './fields.mjs'
import {forBuild, merged, sections} from './message.mjs'

// Most things share one check a build: merged they are 'in-build', and 'ready' once that check passed.
// Only what is tagged `alone` has its own check before it is merged.
export const stages = ['not-started', 'building', 'review', 'own-check', 'in-build', 'ready', 'blocked']
export const places = ['test', 'live']
const events = ['locked', 'unlocked', 'added', 'renamed', 'moved', 'left-out', 'merged']
export const lists = ['items', 'checks', 'liveChecks', 'out']
export const isChecks = kind => kind === 'checks' || kind === 'liveChecks'
export const pastReview = item => merged(item) || item.stage === 'own-check'

// What a new build has to pass. `auto` ticks itself once everything in the list is merged.
export const firstChecks = {
  checks: [{name: 'Everything in the list is in the build', auto: true}, {name: 'The whole build was tried once, all together'}],
  liveChecks: [{name: 'Testers are happy with it', who: 'you', waits: 'testers trying it'}],
}

const buildLink = link('That is not a build')
const who = oneOf(['us', 'you'], 'Who acts next')
export const why = words(300, 'The reason')
const version = words(40, 'The version', 'Say which version it became, such as 1.4.0')

// A build is called after what is in it. The steps it goes through and its version change while it stays the same build,
// so a name made of nothing else says no more than that there is one.
export function saysWhatIsIn(said, names) {
  const split = words => words.toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter(Boolean)
  const plain = new Set([...Object.values(names).flatMap(split), ...split('next new the a build builds release releases version versions update updates')])
  need(split(said).some(word => !plain.has(word) && !/^v?[\d.]+$/.test(word)), `Name it after what is in it, such as "Desk lamp + Job board". ${names.test}, ${names.live} and versions change while it stays the same build.`)
}

// Lines for the update message. They stay with their item wherever it goes.
export const lineChecks = {section: oneOf(Object.keys(sections), 'The section'), text: words(200, 'The line', 'Write the line')}
const noLine = {section: '', text: ''}
const linesFrom = (sent, whose) => listOf(sent).reduce((list, line) => [...list, fitting(made(whole(line), lineChecks, noLine, list, line.id), whose)], [])
export function fitting(line, whose) {
  need(forBuild(line.section) === (whose === 'build'), forBuild(line.section) ? 'Please test and Known issues belong to the whole build, not to one item' : 'Additions, changes and fixes belong to an item')
  return line
}

// What the owner opens for a step of theirs: a page of the hub or a web address. index.mjs turns the id of a piece into one.
// A browser reads a backslash as a slash, so with one in it a page of the hub could lead anywhere.
const canOpen = value => value.length <= 400 && !/[\s\\]/.test(value) && (/^\/(?!\/)/.test(value) || /^https?:\/\//.test(value) && URL.canParse(value))
const opens = value => { need(value === '' || typeof value === 'string' && canOpen(value), 'That is not something to open'); return value }
// An item is one piece that can go out by itself, so it belongs to one milestone and never to a whole goal.
const itemChecks = {name, stage: oneOf(stages, 'The stage'), blocked: words(300, 'What blocks it'), who, link: opens, alone: yesNo('Checked alone first'), tracker: links, milestone: link('That is not a milestone'), lines: sent => linesFrom(sent, 'item')}
const checkChecks = {name, who, waits: words(200, 'What it waits for'), link: opens, auto: yesNo('Ticks itself'), done: yesNo('Done')}
export const checks = {
  build: {name, date: day},
  items: itemChecks, checks: checkChecks, liveChecks: checkChecks, lines: lineChecks,
  // What was left out keeps what it was, for when it comes back.
  out: {...itemChecks, goes: words(120, 'Where it goes'), to: buildLink, why},
}
const item = {name: '', stage: 'not-started', blocked: '', who: 'us', link: '', alone: false, tracker: [], milestone: '', lines: []}
const check = {name: '', who: 'us', waits: '', link: '', auto: false, done: false}
export const empty = {build: {name: '', date: null}, items: item, checks: check, liveChecks: check, out: {...item, goes: '', to: '', why: ''}, lines: noLine}

// A new name can't take an id that still leads to another build.
const taken = builds => builds.flatMap(b => [b, ...b.was.map(id => ({id}))])
export const isPlanned = build => !build.test && !build.live && !build.merged
// What testers have now: one build, because each is made on top of the last. Only one that was kept apart stands beside it.
export const onTest = builds => builds.filter(b => b.test && !b.test.apart && !b.live && !b.merged)
// A build by its id, by one it had before, or by one that was merged into it.
export function find(builds, id) {
  const build = builds.find(b => b.id === id) || builds.find(b => b.was.includes(id))
  return build?.merged ? find(builds, build.merged.into) : build
}

const lateOf = sent => sent && typeof sent === 'object' ? {late: {at: day(sent.at), why: why(sent.why)}} : {}
const kept = said => { need(typeof said?.text === 'string' && said.text.length < 20000, 'That is not a message'); return {text: said.text} }
const listOf = sent => [].concat(sent || [])
const bare = () => ({items: [], checks: [], liveChecks: [], out: [], lines: [], hidden: [], history: [], was: [], lock: null, test: null, live: null, messages: {}, merged: null})
export const newBuild = (sent, builds) => ({...made({name: sent.name, date: sent.date ?? null}, checks.build, empty.build, taken(builds)), ...bare()})

// The file as it is read. Someone may have written a build by hand, so what is missing starts empty.
export function filled(builds) {
  const sure = (ok, wrong = 'it is not a list of builds, each with an id and its lists') => { if (!ok) throw new HubError(500, 'Planning/builds.json can\'t be used: ' + wrong) }
  const fill = (one, start) => { sure(one && typeof one === 'object' && typeof one.id === 'string'); return {...one, ...Object.fromEntries(Object.entries(start).filter(([key]) => one[key] === undefined))} }
  sure(Array.isArray(builds))
  return builds.map(one => {
    const build = fill(one, {...empty.build, ...bare()})
    for (const key of [...lists, 'lines', 'hidden', 'history', 'was']) sure(Array.isArray(build[key]))
    for (const key of lists) build[key] = build[key].map(i => {
      const one = fill(i, empty[key])
      sure(one.link === '' || typeof one.link === 'string' && canOpen(one.link), `the link of ${build.id}/${one.id} is not something to open: ${one.link}`)
      return one
    })
    return build
  })
}
// When it went out and as which version.
export function went(sent) {
  const at = day(sent.at)
  need(at, 'Say on which day it went out')
  return {version: version(sent.version), at}
}

// What a new id in one of a build's lists has to differ from: a step from those of both lists, so its id says which one is meant.
export const beside = (build, kind) => isChecks(kind) ? [...build.checks, ...build.liveChecks] : build[kind]

// What a build, or a thing in one of its lists, looks like when it comes back from the page after a delete.
export function rebuild(sent, list, kind) {
  whole(sent)
  if (kind !== 'build') return {...made(sent, checks[kind], empty[kind], list, sent.id), ...(kind === 'items' && lateOf(sent.late))}
  const back = {...made(sent, checks.build, empty.build, taken(list), sent.id), items: [], checks: [], liveChecks: [], out: []}
  for (const key of lists) for (const one of listOf(sent[key])) back[key].push(rebuild(one, beside(back, key), key))
  return {...back, lines: linesFrom(sent.lines, 'build'), hidden: listOf(sent.hidden).map(lineChecks.text),
    history: listOf(sent.history).map(h => ({at: day(h.at), what: oneOf(events, 'What happened')(h.what), name: words(120, 'The name')(h.name), to: words(120, 'The build')(h.to), why: why(h.why)})),
    was: listOf(sent.was).map(buildLink), lock: sent.lock ? {at: day(sent.lock.at), items: listOf(sent.lock.items).map(i => ({id: whole(i).id, name: name(i.name)}))} : null,
    test: sent.test ? {...went(sent.test), ...(sent.test.apart && {apart: true})} : null, live: sent.live ? {...went(sent.live), with: buildLink(sent.live.with ?? '')} : null,
    messages: Object.fromEntries(places.filter(on => sent.messages?.[on]).map(on => [on, kept(sent.messages[on])])),
    merged: sent.merged ? {into: buildLink(sent.merged.into), at: day(sent.merged.at), name: name(sent.merged.name), why: why(sent.merged.why), before: rebuild(sent.merged.before, [], 'build')} : null}
}
