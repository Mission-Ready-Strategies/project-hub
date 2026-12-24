import {READY} from '@/components/status-mark'
import {reviewSets} from '@/features/assets/queue'
import {mockupHref, mockupSets} from '@/features/mockups/sets'
import {ownerSteps} from '@/features/planned-builds/owner-steps'
import {needs as waitsForThem} from '@/features/work/tasks'
import {plural} from '@/lib/format'

// Up to this many pieces to look at are a request. A longer line holds nothing up, so it is only mentioned.
const few = 12

// A task leads to where its step is done, or else opens itself.
const opens = item => item.waitsFor && item.link ? {href: item.link} : {item}

// What only the person who owns the project can do, the thing that holds up the most first.
// Blocked work that waits for something else, and agents that wait for the lead, do not belong here.
export function needsOf({reviewer, reviews, assets, mockups, items, agents, queueOn, line, planned}) {
  const needs = [
    ...ownerSteps(planned),
    ...(line?.asked ? [{id: 'asked', title: plural(line.asked, 'Blender job') + ' from ChatGPT', why: 'ChatGPT cannot use Blender until you say OK', href: '/builds'}] : []),
    ...items.filter(i => waitsForThem(i, reviewer)).map(i => i.waitsFor && i.step ? {id: i.id, title: i.step, why: i.title, ...opens(i)} : {id: i.id, title: i.title, why: i.notes, ...opens(i)}),
    ...agents.filter(a => a.status === 'held' && a.who === reviewer).map(a => ({id: a.id, title: a.name, why: 'This agent waits until you start it', href: '/agents'})),
  ]
  const queued = agents.filter(a => a.status === 'queued' && a.source === 'brief').length
  if (queued && !queueOn) needs.push({id: 'queue', title: 'Turn the agents back on', why: plural(queued, 'agent') + (queued === 1 ? ' waits' : ' wait') + ' until you press Resume', href: '/agents'})

  // The same count as in the menu: a screen at four sizes is one thing to look at. What a step above opens already is not said twice.
  const ready = id => reviews[id]?.status === READY, said = new Set(needs.map(n => n.href))
  const due = [
    ...reviewSets(assets, reviews).filter(s => s.group === 'ready').map(s => ({name: s.name, href: '/assets#' + encodeURIComponent(s.main.id), picture: s.main.preview})),
    ...mockupSets(mockups).filter(s => s.items.some(m => ready(m.id))).map(s => ({name: s.name, href: mockupHref(s.items.find(m => ready(m.id)).file)})),
    ...Object.entries(reviews).filter(([id, r]) => !['asset', 'mockup', 'gone'].includes(r.type) && ready(id)).map(([, r]) => ({name: r.name, href: r.url})),
  ].filter(d => !said.has(d.href)), first = due[0]
  if (due.length && due.length <= few) needs.push({id: 'pieces', title: 'Look at ' + (due.length === 1 ? first.name : due.length + ' new pieces'), why: due.length === 1 ? '' : 'The first is ' + first.name, href: first.href, picture: first.picture})
  return {needs, pieces: due.length > few ? due.length : 0}
}
