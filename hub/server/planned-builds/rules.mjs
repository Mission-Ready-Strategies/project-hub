// How a build changes and how people read it. Pure: nothing here reads or writes a file.
// Once the owner locks the list, everything that comes in or goes out needs a reason and is written down.
import {need} from '../files.mjs'
import {fields, made, place, take, words, yesNo} from './fields.mjs'
import {joined, mergeable, preview, tookIn} from './merge.mjs'
import {merged, messageOf} from './message.mjs'
import {beside, checks, empty, find, firstChecks, fitting, isChecks, isPlanned, lineChecks, lists, newBuild, onTest, pastReview, places, rebuild, saysWhatIsIn, went, why} from './shape.mjs'

const usual = 6 // things in one build, more is said but not stopped
export const queue = 3 // builds waiting to go out, so this stays the order things go out in and not a list of everything planned

// What is left before a build goes out to testers, and then to everyone.
const isDone = (check, build) => check.auto ? build.items.length > 0 && build.items.every(merged) : check.done
const leftFor = {
  test: build => [...build.items.filter(i => i.stage !== 'ready'), ...build.checks.filter(c => !isDone(c, build))],
  live: build => build.liveChecks.filter(c => !isDone(c, build)),
}
// What goes to everyone together with this build: what testers have when it goes there without waiting for them,
// because each build is made on top of the last.
const along = (build, builds) => build.live ? builds.filter(b => b.live?.with === build.id) : isPlanned(build) ? onTest(builds) : []

function reasonFor(build, body) {
  const reason = why(body.reason ?? '')
  need(reason || !build.lock, `The list of ${build.name} is locked, so say why`)
  return reason
}
const note = (build, today, what, entry) => { build.history.push({at: today, what, name: '', to: '', why: '', ...entry}) }

// A step of the owner's waits on us until there is something to open. Only then is it their turn.
const turn = step => step.who === 'you' && step.link ? 'you' : 'us'
function soundStep(step, sent) {
  need(!step.auto || !step.done && step.who === 'us', 'This one ticks itself, once everything in the list is in the build')
  if (step.who === 'us' || sent.waits) step.link = ''
  if (step.who === 'us' || step.link) step.waits = ''
  need(step.who === 'us' || step.link || step.waits, 'A step of the owner needs a link to what they open, or a word on what it waits for')
  need(!/^publish(ed|ing)?( (it|this|the|to)\b.*)?$/i.test(step.name), 'Publishing always comes after these steps, so it is not one of them')
}
function sound(item) {
  if (item.who === 'us') item.link = ''
  need(item.who === 'us' || item.link, 'It is only the turn of the owner with a link to what they open')
  need(item.stage !== 'blocked' || item.blocked, 'Say what blocks it')
  if (item.stage !== 'blocked') item.blocked = ''
  need(item.stage !== 'own-check' || item.alone, 'Only something tagged "Checked alone first" has a check of its own. Tag it, or choose another stage.')
  return item
}
// Something comes into a build's list: late when the list is locked, and no longer left out.
function arrive(build, sent, body, today) {
  const reason = reasonFor(build, body), added = sound(made(sent, checks.items, empty.items, build.items, sent.id))
  if (build.lock) {
    added.late = {at: today, why: reason}
    note(build, today, 'added', {name: added.name, why: reason})
  }
  build.items.push(added)
  build.out = build.out.filter(o => o.name.toLowerCase() !== added.name.toLowerCase())
  return added
}

// A line is hidden from the public by its words, so new words for it are hidden as well, in every build whose message has it.
function keepHidden(builds, build, was, now) {
  for (const b of builds.filter(b => b === build || along(b, builds).includes(build))) if (b.hidden.includes(was)) {
    const still = [b, ...along(b, builds)].some(({lines, items}) => [...lines, ...items.flatMap(i => i.lines)].some(l => l.text === was))
    b.hidden = [...new Set([...b.hidden.filter(text => still || text !== was), now])]
  }
}

// `one` is what the change is about, in `list`: the build itself when no list was named.
const actions = {
  set({builds, build, body, kind, one, today}) {
    const {name: was, text} = one
    Object.assign(one, fields(body, checks[kind]))
    if (kind === 'items') sound(one)
    if (isChecks(kind)) soundStep(one, body)
    if (kind === 'lines' && one.text !== text) keepHidden(builds, build, text, one.text)
    if (kind === 'items' && build.lock && one.name !== was) note(build, today, 'renamed', {name: was, to: one.name})
    return {id: one.id}
  },
  move({list, one, body}) { take(list, one); place(list, one, body.before); return {id: one.id} },
  remove({build, body, kind, list, one}) {
    need(kind !== 'items' || !build.lock, 'The list is locked. Take it out with a reason instead of deleting it.')
    return {id: one.id, removed: {build: kind === 'build' ? '' : build.id, list: body.list || '', of: body.of || '', item: one, before: take(list, one)}}
  },
  // Out of this build: to another one, or left out with a word on where it goes instead.
  drop({builds, build, body, one, today, kind}) {
    need(kind === 'items', 'Only something in the list can be taken out')
    const reason = reasonFor(build, body), to = body.to && find(builds, body.to), goes = words(120, 'Where it goes')(body.goes ?? '')
    need(!body.to || to && to !== build && isPlanned(to), 'That build is not there any more, or it is out already', 404)
    need(to || goes, 'Say where it goes instead')
    need(reason || !pastReview(one), `${one.name} is past its review, so say why it comes out`)
    take(build.items, one)
    const {late: _, id, ...rest} = one
    if (merged(one)) rest.stage = 'building' // it has to be merged again
    if (to) {
      arrive(to, {...rest, id}, {reason: reason || body.reason}, today)
      to.hidden = [...new Set([...to.hidden, ...build.hidden.filter(text => one.lines.some(l => l.text === text))])]
    }
    build.out = build.out.filter(o => o.name.toLowerCase() !== one.name.toLowerCase())
    build.out.push(made({...rest, goes: to ? to.name : goes, to: to?.id || '', why: reason}, checks.out, empty.out, build.out, id))
    if (build.lock) note(build, today, to ? 'moved' : 'left-out', {name: one.name, to: to ? to.name : goes, why: reason})
    return {id}
  },
  // Something left out comes into this build after all.
  include({builds, build, body, one, today, kind}) {
    need(kind === 'out', 'Only something that was left out can come back')
    const other = one.to && find(builds, one.to)
    need(!other, `It is in ${other?.name} now. Move it from there.`)
    const {goes, to, ...rest} = one
    return {id: arrive(build, rest, body, today).id}
  },
  lock({build, today}) {
    need(!build.lock, 'The list is locked already')
    need(build.items.length, 'Put something in the list first')
    build.lock = {at: today, items: build.items.map(({id, name}) => ({id, name}))}
    for (const i of build.items) delete i.late
    note(build, today, 'locked')
    return {id: build.id}
  },
  unlock({build, today}) {
    need(build.lock, 'The list is not locked')
    build.lock = null
    note(build, today, 'unlocked')
    return {id: build.id}
  },
  // Two planned builds become one. The one that went into the other stays, so its links lead on and it can be undone.
  merge({builds, build, body, today}) {
    const to = find(builds, body.to)
    mergeable(to, build)
    const reason = to.lock ? reasonFor(to, body) : reasonFor(build, body), before = structuredClone(to)
    const {name} = fields({name: body.name ?? preview(to, build).name}, checks.build)
    build.merged = {into: to.id, at: today, name, why: reason, before}
    Object.assign(to, joined(before, build, build.merged))
    return {id: to.id, from: build.id}
  },
  unmerge({builds, build, names}) {
    const {merged: how} = build, to = builds.find(b => b.id === how?.into)
    need(how && to, 'That build was not merged into another one')
    need(!build.test, `It is on ${names.test} as a part of ${to.name}. Take that step back to have two builds again.`)
    need(JSON.stringify(joined(how.before, build, how)) === JSON.stringify(to), `${to.name} changed since, so taking them apart would lose that. Move the things back one by one.`)
    builds[builds.indexOf(to)] = how.before
    build.merged = null
    return {id: build.id}
  },
  // A line that the public doesn't get to read: only the public message leaves it out.
  hide({build, body}) {
    const text = lineChecks.text(body.text), hidden = build.hidden.filter(t => t !== text)
    build.hidden = yesNo('Hidden')(body.hidden) ? [...hidden, text] : hidden
    return {id: build.id}
  },
  publish({builds, build, body, today, names, project, end}) {
    const {on} = body, left = build.items.filter(i => i.stage !== 'ready')
    need(places.includes(on), 'Say where it went out: test or live')
    need(!build[on] && !build.live, `It is on ${names[build.live ? 'live' : 'test']} already`)
    need(!left.length, `Not everything in it is Ready: ${left.map(i => i.name).join(', ')}. Mark it Ready or take it out first, so the list says what went out.`)
    need(build.items.length, 'There is nothing in the list')
    const out = went({version: body.version, at: body.at || today})
    need(!builds.some(b => b !== build && b[on]?.version === out.version), `Another build is on ${names[on]} with version ${out.version}`)
    const taken = on === 'live' ? along(build, builds) : yesNo('Apart')(body.apart ?? false) ? [] : onTest(builds)
    build.messages[on] = {text: messageOf(build, on, {along: taken, at: out.at, names, project, end}).text}
    if (on === 'live') for (const b of taken) b.live = {...out, with: build.id}
    else for (const b of taken) {
      b.merged = {into: build.id, at: today, name: build.name, why: '', before: {...structuredClone(build), messages: {}}}
      Object.assign(build, tookIn(b.merged.before, b, b.merged), {messages: build.messages})
    }
    build[on] = on === 'live' ? {...out, with: ''} : {...out, ...(body.apart && {apart: true})}
    return {id: build.id, took: on === 'test' ? taken.map(b => b.name) : []}
  },
  // It did not go out after all: the last step is taken back.
  reopen({builds, build, names}) {
    const on = build.live ? 'live' : 'test'
    need(build[on], 'It is not out yet')
    need(!build.live?.with, `It went to ${names.live} with ${find(builds, build.live?.with)?.name}. Take it back there.`)
    if (on === 'live') for (const b of along(build, builds)) b.live = null
    build[on] = null
    delete build.messages[on]
    // What it took in is there again as its own build.
    if (on === 'test') for (const b of builds.filter(b => b.test && b.merged?.into === build.id).reverse()) {
      need(JSON.stringify(tookIn(b.merged.before, b, b.merged)) === JSON.stringify({...build, messages: {}}), `${build.name} changed since it went to ${names.test}, so taking ${b.name} out of it again would lose that.`)
      Object.assign(build, b.merged.before)
      b.merged = null
    }
    return {id: build.id}
  },
}
// What may still change once a build is out. With testers its list stays as they got it.
function open(build, kind, action, names) {
  if (build.merged) return need(['remove', 'unmerge'].includes(action), `It is merged into ${build.merged.name}, so change that one`)
  if (['reopen', 'move', 'remove', 'publish'].includes(action) && kind === 'build') return
  need(!build.live, `That build is on ${names.live}, so it stays as it went out`)
  need(!build.test || ['build', 'liveChecks', 'lines'].includes(kind) && !['lock', 'unlock', 'merge'].includes(action), `That build is on ${names.test}, so its list stays as testers got it`)
}

// The list after one change, and what a delete took out. The list it was given is left alone.
// `names` are what the two steps are called, and `project` starts the public message.
export function change(builds, body, {today, names, project, end}) {
  const waiting = list => list.filter(isPlanned).length, before = waiting(builds)
  builds = structuredClone(builds)
  const exact = builds.find(b => b.id === body.build), build = exact?.merged && ['remove', 'unmerge'].includes(body.action) ? exact : find(builds, body.build), adds = ['add', 'restore'].includes(body.action)
  need(build || !body.build && adds, 'That build is not there any more', 404)
  need(!body.list || body.list === 'lines' || lists.includes(body.list), 'That is not a list in a build')
  // A line belongs to an item (`of`), or to the build itself.
  const kind = body.list || 'build', owner = kind === 'lines' && body.of ? build?.items.find(i => i.id === body.of) : build
  need(owner || !body.of, 'That is not there any more', 404)
  const list = body.list ? owner?.[body.list] : builds
  need(list && (body.list || !build || !adds), 'Say which build and which list')
  if (build) open(build, kind, body.action, names)
  if (kind === 'build' && body.name !== undefined) saysWhatIsIn(String(body.name), names)
  let said
  if (body.action === 'add' && kind === 'items') said = {id: arrive(build, {...body, id: ''}, body, today).id}
  else if (adds) {
    need(body.action === 'add' || kind !== 'items' || !build.lock, 'The list was locked since. Add it again with a reason.')
    const others = isChecks(kind) ? beside(build, kind) : list
    const one = body.action === 'restore' ? rebuild(body.item, others, kind) : kind === 'build' ? newBuild(body, builds) : made(body, checks[kind], empty[kind], others)
    if (body.action === 'add' && kind === 'build') for (const [key, first] of Object.entries(firstChecks)) for (const c of first) one[key].push(made(c, checks[key], empty[key], beside(one, key)))
    if (body.action === 'add' && isChecks(kind)) soundStep(one, body)
    // What it stood in front of may be gone too by the time it is put back.
    place(list, one, body.action === 'restore' && !list.some(i => i.id === body.before) ? '' : body.before)
    said = {id: one.id}
  } else {
    const one = body.list ? list.find(i => i.id === body.id) : build
    need(one, 'That is not there any more', 404)
    need(Object.hasOwn(actions, body.action || ''), 'That is not something a build can do')
    said = actions[body.action]({builds, build, body, kind, list, one, today, names, project, end})
  }
  if (kind === 'lines') for (const line of list) fitting(line, body.of ? 'item' : 'build')
  need(waiting(builds) <= Math.max(before, queue) || body.action === 'reopen', 'Three builds are already waiting. Merge two, or keep this in Goals for now.')
  return {list: builds, ...said}
}

// Where the tracker and the stage say different things: 'done' means the tracker calls it done and this isn't merged.
function differs(item, linked) {
  const known = linked.filter(i => i.status)
  if (!known.length) return ''
  if (item.stage === 'ready') return known.some(i => i.status !== 'Done') ? 'open' : ''
  return !merged(item) && known.length === linked.length && known.every(i => i.status === 'Done') ? 'done' : ''
}
const step = build => build.live ? 'live' : build.test ? 'test' : build.items.some(i => i.stage !== 'not-started') ? 'building' : 'planning'

// The list as people read it, in the order they go out. `itemOf` finds a tracker item by its id.
export function describe(builds, itemOf, {today, names, project, end}) {
  const waiting = builds.filter(isPlanned), byName = id => itemOf(id)?.title || ''
  const linked = ids => ids.map(id => { const {title = '', status = '', kind = ''} = itemOf(id) || {}; return {id, title, status, kind} })
  const milestoneOf = id => { const m = itemOf(id); return m ? {id, name: m.title, goal: m.parent, goalName: byName(m.parent)} : null }
  return builds.map(build => {
    if (build.merged) return {id: build.id, name: build.name, step: 'merged', into: find(builds, build.id)?.id || '', intoName: find(builds, build.id)?.name || '', at: build.merged.at}
    const planned = isPlanned(build), number = waiting.indexOf(build) + 1
    const items = build.items.map(i => { const tracker = linked(i.tracker); return {...i, tracker, milestone: milestoneOf(i.milestone), differs: planned ? differs(i, tracker) : '', pastReview: pastReview(i), turn: turn(i)} })
    const done = items.filter(i => i.stage === 'ready').length, total = items.length, taken = number > 1 ? [] : along(build, builds) // for the later ones it isn't known yet
    const steps = list => build[list].map(c => ({...c, done: isDone(c, build), turn: turn(c)}))
    // A step that this build has too is done here once for all of them.
    const theirs = taken.map(b => ({id: b.id, name: b.name, checks: leftFor.live(b).filter(c => !build.liveChecks.some(own => own.name.toLowerCase() === c.name.toLowerCase())).map(c => ({...c, turn: turn(c)}))}))
    const left = planned ? leftFor.test(build) : build.live ? [] : leftFor.live(build)
    const message = on => build.messages[on] ? {...build.messages[on], lines: [], silent: []} : messageOf(build, on, {along: on === 'live' ? taken : number === 1 ? onTest(builds) : [], at: today, names, project, end})
    return {...build, items, checks: steps('checks'), liveChecks: steps('liveChecks'), out: build.out.map(o => { const to = o.to && find(builds, o.to); return {...o, tracker: linked(o.tracker), goes: to ? to.name : o.goes, moved: !!to} }),
      step: step(build), number, was: builds.flatMap(b => find(builds, b.id) === build ? [b.id, ...b.was] : []).filter(id => id !== build.id),
      done, total, late: planned && !!build.date && build.date < today,
      // Until the shared check marks the first thing Ready, what counts is how much is in the build.
      counted: done ? {n: done, word: 'ready'} : {n: items.filter(merged).length, word: 'in the build'}, over: planned && total > usual ? usual : 0,
      // Which step is all that is left, and what is the owner's turn before it.
      publish: total && !left.length ? planned ? 'test' : build.live ? '' : 'live' : '', left: left.length, yours: left.filter(s => turn(s) === 'you').length,
      scope: build.lock && {planned: build.lock.items.length, added: items.filter(i => i.late).length, out: build.lock.items.filter(l => !items.some(i => i.id === l.id && !i.late)).length},
      takes: planned ? onTest(builds).map(b => b.name).join(' and ') : '', along: theirs, wentWith: build.live?.with ? find(builds, build.live.with)?.name || '' : '',
      merges: planned ? waiting.filter(b => b !== build).map(to => ({id: to.id, into: to.name, ...preview(to, build)})) : [],
      messages: {test: message('test'), live: message('live')}}
  })
}
