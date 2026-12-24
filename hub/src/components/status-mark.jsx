import {Ban, Circle, CircleCheck, CircleDashed, CircleDot, CirclePause, CirclePlay, CircleX, Clock3, FileX, FlaskConical, Globe, Hand, Hourglass, Inbox, LoaderCircle, OctagonMinus, PackageCheck, Timer, TriangleAlert} from 'lucide-react'
import {cn} from '@/lib/utils'
import * as mine from '@/own'

// Every status of the Hub: the word, its icon and its color. Status is an icon plus a word, and color only reinforces it.
// A page that needs another word adds it here, or in `statuses` of hub/src/own for a page only this project has.
const quiet = 'text-muted-foreground', busy = 'text-info', good = 'text-positive', look = 'text-warning', bad = 'text-destructive'
const turning = 'text-info motion-safe:animate-spin [animation-duration:2.4s]'
const looks = {
  // Work: a task, a milestone, a goal, a version, a piece of art.
  'Not started': [CircleDashed, quiet],
  'In progress': [CircleDot, busy],
  Testing: [FlaskConical, busy],
  Blocked: [Ban, bad],
  Ready: [PackageCheck, good],
  Live: [Globe, good],
  Done: [CircleCheck, good],
  Approved: [CircleCheck, good],
  Fixed: [CircleCheck, good],
  Added: [CircleCheck, good],
  Declined: [CircleX, quiet],
  'Not fixed': [TriangleAlert, look],
  'No task': [TriangleAlert, look],
  Late: [TriangleAlert, look],
  Right: [CircleCheck, good],
  // Whose turn it is. The hand is only for what the owner alone can do.
  'Needs you': [Hand, look],
  'Waiting for you': [Inbox, look],
  'Changed, look again': [Inbox, look],
  Waiting: [Clock3, quiet], // also "Waiting for a check", or for whoever it is
  // What runs: an agent, a Blender job. What runs for days does not turn.
  Working: [LoaderCircle, turning],
  Running: [CirclePlay, busy],
  Building: [LoaderCircle, turning],
  'In line': [Clock3, quiet],
  Scheduled: [Clock3, quiet],
  Paused: [CirclePause, look],
  'On hold': [CirclePause, look],
  Stuck: [Hourglass, look],
  'Gone quiet': [Hourglass, look],
  'Open too long': [Timer, look],
  Passed: [CircleCheck, good],
  Ended: [CircleCheck, quiet],
  Failed: [CircleX, bad],
  Rejected: [CircleX, bad],
  Stopped: [OctagonMinus, quiet],
  // What a number says.
  Good: [CircleCheck, good],
  'No numbers yet': [Clock3, quiet],
  'The file is gone': [FileX, quiet],
  // A rule, and what a person has to try.
  Open: [CircleDashed, look],
}
// Words that go on: "Live since Friday", "Waiting for a check".
const longer = ['Live', 'Waiting', 'In line']

// What a file saves, as a person reads it. What is saved never changes.
const said = {Queued: 'Not started', 'Ready for review': 'Waiting for you', 'Waiting for audit': 'Waiting for a check'}
export const statusWord = value => said[value] || value

// [word, icon, color]. A word nobody knows shows itself with a plain circle, never as another status.
// `list` is for a page that still brings its own.
export function statusOf(value, list) {
  const own = list?.find(([name]) => name === value)
  if (own) return [statusWord(own[0]), ...own.slice(1)]
  const {statuses = {}} = mine, all = {...looks, ...statuses}
  const word = statusWord(value) || 'Not known', known = Object.hasOwn(all, word) ? word : longer.find(start => word.startsWith(start + ' '))
  return [word, ...all[known] || [Circle, quiet]]
}

// `word` is what it says when there is more to say than the status: value="Fixed" word="Fixed on Friday".
export function StatusMark({value, list, word, className, iconOnly}) {
  const [name, Icon, tone] = statusOf(value, list), shown = word || name
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', className)}>
    <Icon aria-hidden={!iconOnly} aria-label={iconOnly ? shown : undefined} className={cn('size-4 shrink-0', tone)}/>
    {!iconOnly && shown}
  </span>
}

// Saved, and it waits for the owner's answer.
export const READY = 'Ready for review'
