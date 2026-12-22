import {Button} from '@/components/ui/button'
import {ToggleButton} from './options'
import {Tooltip, TooltipTrigger, TooltipContent} from '@/components/ui/tooltip'
import {cn} from '@/lib/utils'

// An icon control with a tooltip. Passing `active` makes it an on/off toggle.
export function Tool({label, icon: Icon, active, className, onClick, ...props}) {
  if (active !== undefined) return <ToggleButton label={label} icon={Icon} pressed={!!active} onClick={onClick} className={className} {...props}/>
  const control = <Button variant="ghost" size="icon-sm" aria-label={label} className={cn('text-muted-foreground hover:text-foreground max-sm:size-11',className)} onClick={onClick} {...props}><Icon/></Button>
  return <Tooltip><TooltipTrigger asChild>{control}</TooltipTrigger><TooltipContent className="[@media(pointer:coarse)]:hidden">{label}</TooltipContent></Tooltip>
}

// The floating control strip over the 3D stage.
export function ViewerToolbar({label, className, children}) {
  return <div role="toolbar" aria-label={label} className={cn('absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-md border bg-background p-1 whitespace-nowrap shadow-md', className)}>{children}</div>
}

// A note's number, pinned to a spot on the model. The stage moves it.
export function NoteFlag({number, active, label, place, onClick}) {
  return <button ref={place} type="button" aria-label={label} aria-pressed={!!active} title={label} onClick={onClick}
    className={cn('absolute top-0 left-0 z-[5] grid size-7 cursor-pointer place-items-center rounded-md border-2 border-white text-xs font-bold text-white shadow-md data-[behind=true]:opacity-45 pointer-coarse:size-11',
      active ? 'bg-foreground dark:text-background' : 'bg-mark dark:text-background')}>{number}</button>
}
