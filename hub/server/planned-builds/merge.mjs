// Two planned builds become one. Pure: the page asks for the same result to show it first.
import {need} from '../files.mjs'
import {made} from './fields.mjs'
import {checks, empty, isPlanned, stages} from './shape.mjs'

const same = a => b => a.name.toLowerCase() === b.name.toLowerCase()
const lineJoin = (mine, other) => other.reduce((list, line) => list.some(l => l.text.toLowerCase() === line.text.toLowerCase()) ? list : [...list, made(line, checks.lines, empty.lines, list, line.id)], [...mine])
const far = item => item.stage === 'blocked' ? -1 : stages.indexOf(item.stage)

// The same thing in both lists stays once, as far along as the one that is behind.
function joinItems(target, from, late) {
  const list = target.items.map(i => {
    const twin = from.items.find(same(i))
    if (!twin) return i
    const behind = far(twin) < far(i) ? twin : i
    return {...i, stage: behind.stage, blocked: behind.blocked, alone: i.alone || twin.alone, tracker: [...new Set([...i.tracker, ...twin.tracker])].slice(0, 20), milestone: i.milestone || twin.milestone, lines: lineJoin(i.lines, twin.lines)}
  })
  for (const i of from.items) if (!list.some(same(i))) {
    const {late: _, ...rest} = i
    list.push({...made(rest, checks.items, empty.items, list, i.id), ...(late && {late})})
  }
  return list
}
// A tick only stands where both had it: what one build passed says nothing about the two together.
// A step of the owner's is only ready when neither still waits.
// `beside` are the steps of the other list, because an id stands for one step in the whole build.
function joinChecks(mine, other, beside) {
  const list = mine.map(c => {
    const twin = other.find(same(c))
    if (!twin) return {...c, done: false}
    const waiting = [c, twin].find(x => x.who === 'you' && !x.link)
    return {...c, ...(waiting && {who: 'you', link: '', waits: waiting.waits}), done: c.done && twin.done}
  })
  for (const c of other) if (!list.some(same(c))) list.push({...made(c, checks.checks, empty.checks, [...list, ...beside], c.id), done: false})
  return list
}

// `target` with everything of `from` in it.
export function joined(target, from, {name, why, at}) {
  const items = joinItems(target, from, target.lock && {at, why})
  const before = joinChecks(target.checks, from.checks, target.liveChecks)
  const out = [...target.out, ...from.out.filter(o => !target.out.some(same(o)))].filter(o => !items.some(same(o)))
  return {...target, name, date: target.date || from.date, items,
    checks: before, liveChecks: joinChecks(target.liveChecks, from.liveChecks, before),
    out: out.reduce((list, o) => [...list, made(o, checks.out, empty.out, list, o.id)], []),
    lines: lineJoin(target.lines, from.lines), hidden: [...new Set([...target.hidden, ...from.hidden])],
    history: [...target.history, ...from.history, {at, what: 'merged', name: from.name, to: name, why}]}
}

// A build that goes out to testers takes in the one they had. It keeps its own name and its own steps before that, and
// what was a known issue before is not carried on: the new build says itself what is still wrong. Nobody added those pieces to
// its list, so none of them comes late to it.
export const tookIn = (target, old, how) => ({...joined({...target, lock: null}, {...old, lines: old.lines.filter(l => l.section !== 'known')}, how), checks: target.checks, lock: target.lock})

// "Desk lamp + Job board" and "Shop upgrades" are "Desk lamp + Job board + Shop upgrades" until someone shortens it.
const joinedName = (target, from) => [...new Set([...target.name.split(' + '), ...from.name.split(' + ')])].join(' + ').slice(0, 120)
export function mergeable(target, from) {
  need(target && target !== from, 'Choose another build to merge it into')
  need(isPlanned(target) && isPlanned(from), 'Only builds that wait in line can be merged')
}
// What the owner reads before saying yes.
export function preview(target, from) {
  const after = joined(target, from, {name: target.name, why: '', at: null}), all = b => [...b.checks, ...b.liveChecks], count = b => all(b).filter(c => c.done).length
  const lines = b => b.lines.length + b.items.reduce((n, i) => n + i.lines.length, 0)
  const doubles = target.items.length + from.items.length - after.items.length
  return {name: joinedName(target, from), items: after.items.length, doubles, checks: all(after).length, lines: lines(after), reopened: count(target) + count(from) - 2 * count(after), needsReason: !!(target.lock || from.lock), locked: !!target.lock}
}
