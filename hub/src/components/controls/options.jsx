import {useEffect, useRef} from 'react'
import {Check} from 'lucide-react'
import {Toggle} from '@/components/ui/toggle'
import {Tooltip, TooltipTrigger, TooltipContent} from '@/components/ui/tooltip'
import {cn} from '@/lib/utils'
import {StatusMark, reviewStatuses} from '@/components/status-mark'

export function ToggleButton({icon: Icon, label, children, className, pressed, ...props}) {
  const control = <Toggle data-slot="toggle-button" size="sm" variant="outline" pressed={pressed} aria-label={label}
    className={cn('gap-1 text-xs max-sm:h-11',Icon && 'size-8 border-transparent px-0 text-muted-foreground shadow-none max-sm:w-11',className)} {...props}>
    {Icon ? <Icon/> : <>{pressed && <Check className="size-3.5"/>}{children || label}</>}
  </Toggle>
  return Icon ? <Tooltip><TooltipTrigger asChild>{control}</TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip> : control
}

export function Tiles({label, items, value, onChange, disabled, layout='grid', className, empty='No matching choices'}) {
  const grid = useRef()
  useEffect(() => {
    const group = grid.current
    const active = group.querySelector('[aria-pressed=true]')
    const button = active?.parentElement === group ? active : active?.parentElement
    if (button && (button.offsetTop < group.scrollTop || button.offsetTop + button.offsetHeight > group.scrollTop + group.clientHeight))
      group.scrollTop = button.offsetTop - 2
  }, [value])
  const list = layout === 'list', swatch = layout === 'swatch'
  return <div ref={grid} role="group" aria-label={label} data-slot="tiles"
    className={cn('relative grid auto-rows-max gap-1.5',list ? 'grid-cols-1' : swatch ? 'grid-cols-4' : 'grid-cols-2',className)}>
    {items.map(item => {
      const active = item.pressed ?? (item.id === value)
      const check = active && <Check className="size-3.5 shrink-0"/>
      const button = <button key={item.id} type="button" aria-pressed={active} aria-label={item.name || item.label} title={item.name || item.label}
        disabled={disabled || item.disabled} onClick={e => onChange(item.id,!active,e)}
        className={cn('flex min-w-0 gap-1 rounded-md border p-1 text-xs font-medium focus-visible:-outline-offset-2 disabled:opacity-50',
          list ? cn('h-11 items-center gap-2 text-left', !item.image && !item.preview && 'px-3') : swatch ? 'relative h-11 items-center justify-center' : 'relative flex-col items-stretch', item.selection && 'h-full w-full',
          active ? 'border-ring bg-selected text-selected-foreground' : 'hover:bg-accent')}>
        {swatch ? <>
          <span className="absolute inset-1 rounded-md" style={{backgroundColor:item.color}}/>
          {active && <span className="relative rounded-md bg-selected p-0.5">{check}</span>}
        </> : <>
          {item.preview || (item.image && <img src={item.image} loading="lazy" alt=""
            className={cn('rounded-md bg-stage object-contain',list ? 'h-8 w-14' : 'h-16 w-full')}/>)}
          <span className={cn('flex min-w-0 flex-1 items-center gap-1',!list && 'justify-center wrap-anywhere')}>
            {!list && (item.image || item.preview ? active && <span className="absolute top-1.5 right-1.5 rounded-md bg-selected p-0.5">{check}</span> : check)}<span className={list ? 'truncate' : undefined}>{item.label}
              {item.detail && <span className="block truncate text-muted-foreground">{item.detail}</span>}
            </span>
            {item.status && <StatusMark iconOnly value={item.status} list={reviewStatuses}/>}
          </span>
          {list && check}
        </>}
      </button>
      return item.selection ? <div key={item.id} className="relative min-w-0">
        {button}
        <div className="absolute top-1 left-1">{item.selection}</div>
      </div> : button
    })}
    {!items.length && <p className="col-span-full py-2 text-xs text-muted-foreground">{empty}</p>}
  </div>
}
