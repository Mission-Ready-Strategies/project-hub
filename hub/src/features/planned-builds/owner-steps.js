import {isPlanned, readyForYou} from './words'

// What only the owner can do for the planned builds: a step with something to open, and publishing one that has everything.
// The Overview and the menu both count from here.
export const ownerSteps = planned => (planned?.list || []).filter(b => !b.merged).flatMap(b => [
  ...readyForYou(b).map(s => ({id: b.id + '-' + s.id, title: s.name, why: 'For the build ' + b.name, href: s.link || '/planned-builds/' + b.id})),
  ...b.publish ? [{id: b.id + '-publish', title: `Publish ${b.name} to ${planned.names[b.publish]}`, why: isPlanned(b) ? 'Everything in it is ready' : 'Every check is done', href: '/planned-builds/' + b.id}] : []])
