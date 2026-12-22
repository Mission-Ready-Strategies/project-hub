import {Ban, CircleCheck, CircleDot, CirclePause, CircleX, Clock3, Hand, Inbox, LoaderCircle, OctagonMinus, ScanEye} from 'lucide-react'
import {cn} from '@/lib/utils'

// Status is an icon plus a word. Color only reinforces it.
export const workStatuses = [
  ['Queued', Clock3, 'text-muted-foreground'],
  ['In progress', CircleDot, 'text-info'],
  ['Blocked', Ban, 'text-destructive'],
  ['Done', CircleCheck, 'text-positive'],
]

export const reviewStatuses = [
  ['Ready for review', Inbox, 'text-warning'],
  ['Waiting for audit', ScanEye, 'text-muted-foreground'],
  ['Queued', Clock3, 'text-muted-foreground'],
  ['In progress', LoaderCircle, 'text-info'],
  ['Approved', CircleCheck, 'text-positive'],
]

// An agent's run or a Blender build.
const turning = 'text-info motion-safe:animate-spin [animation-duration:2.4s]'
export const runStatuses = [
  ['Running', LoaderCircle, turning],
  ['Building', LoaderCircle, turning],
  ['Waiting', Clock3, 'text-muted-foreground'],
  ['On hold', Hand, 'text-warning'],
  ['Paused', CirclePause, 'text-warning'],
  ['Waiting for review', Inbox, 'text-warning'],
  ['Done', CircleCheck, 'text-positive'],
  ['Ended', CircleCheck, 'text-muted-foreground'],
  ['Failed', CircleX, 'text-destructive'],
  ['Stopped', OctagonMinus, 'text-muted-foreground'],
]

export function statusOf(value, list = workStatuses) {
  return list.find(([name]) => name === value) || list[0]
}

export function StatusMark({value, list = workStatuses, className, iconOnly}) {
  const [name, Icon, tone] = statusOf(value, list)
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', className)}>
    <Icon aria-hidden={!iconOnly} aria-label={iconOnly ? name : undefined} className={cn('size-4 shrink-0', tone)}/>
    {!iconOnly && name}
  </span>
}
