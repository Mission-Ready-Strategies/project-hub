import {pages} from '@/app/routes'
import {CircleCheck, CircleDashed, ClipboardCheck, Hammer, OctagonAlert, PackageCheck, ScanEye} from 'lucide-react'

// Every build goes through the same four steps. The project names the last two, and the one for testers may be skipped.
export const buildSteps = names => [['planning', 'Planning'], ['building', 'Building'], ['test', names.test], ['live', names.live]]
export const isPlanned = build => ['planning', 'building'].includes(build.step)
export const newestFirst = on => (a, b) => (b[on].at || '').localeCompare(a[on].at || '')
// What is left for the owner, once there is something to open.
export const readyForYou = build => (isPlanned(build) ? [...build.items.filter(i => i.stage !== 'ready'), ...build.checks] : build.step === 'test' ? build.liveChecks : []).filter(s => !s.done && s.turn === 'you')

// How far along one thing in a build is: a shape and a word each.
export const stages = [['not-started', 'Not started', CircleDashed], ['building', 'Building', Hammer], ['review', 'In review', ScanEye], ['own-check', 'Own check', ClipboardCheck], ['in-build', 'In the build', PackageCheck], ['ready', 'Ready', CircleCheck], ['blocked', 'Blocked', OctagonAlert]]
// Only what is checked alone first has a check of its own.
export const stagesFor = ({alone, stage} = {}) => stages.filter(([id]) => id !== 'own-check' || alone || stage === id)
// Merged or further: nothing left to do on it alone.
export const isIn = item => ['in-build', 'ready'].includes(item.stage)
export const stageStatuses = stages.map(([id, word, Icon]) => [word, Icon, id === 'ready' ? 'text-positive' : id === 'blocked' ? 'text-destructive' : id === 'not-started' ? 'text-muted-foreground' : 'text-info'])
export const stageWord = id => stages.find(([key]) => key === id)?.[1]

// The parts of an update message, in order. The last two are about a whole build, and only testers read them.
export const sections = [['additions', 'Additions'], ['changes', 'Changes'], ['fixes', 'Fixes'], ['test', 'Please test'], ['known', 'Known issues']]
export const forBuild = section => ['test', 'known'].includes(section)

// What a link of a step opens, in words.
export function opens(link) {
  if (link.startsWith('/assets#')) return 'Open it in Asset review'
  if (link.startsWith('/mockups/')) return 'Open the mockup'
  if (!link.startsWith('/')) return URL.canParse(link) ? 'Open ' + new URL(link).host : 'Open it'
  return 'Open ' + (pages.find(([key]) => key === link.slice(1).split(/[/?#]/)[0])?.[1] || 'the page')
}

export const progress = build => build.total ? `${build.counted.n} of ${build.total} ${build.counted.word}` : 'Nothing in the list yet'
export const tooMany = build => build.over > 0 && `${build.total} items, more than the usual ${build.over}`
// What was planned when the list was locked, and what changed since.
export const scope = ({planned, added, out}) => [`${planned} planned`, added > 0 && `${added} added later`, out > 0 && `${out} taken out`].filter(Boolean).join(', ')
