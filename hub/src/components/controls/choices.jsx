import {useLayoutEffect, useRef, useState} from 'react'
import {Tabs as Panels, ToggleGroup} from 'radix-ui'
import {ListFilter} from 'lucide-react'
import {Select, SelectContent, SelectItem, SelectTrigger} from '@/components/ui/select'
import {cn} from '@/lib/utils'
import {Count} from './feedback'

const option = item => Array.isArray(item)
  ? {id:item[0], label:item[1], icon:item[2]} : item

function Caption({item, compact}) {
  return <>{compact && item.short || item.label}{item.count != null && <Count>{item.count}</Count>}</>
}

function menuPadding() {
  const style = getComputedStyle(document.documentElement)
  const inset = side => 12 + (parseFloat(style.getPropertyValue('--safe-' + side)) || 0)
  return {top:inset('top'), bottom:inset('bottom'), left:inset('left'), right:inset('right')}
}

export function Menu({label, items, value, onChange, disabled, id, side='bottom', className, placeholder, icon: Icon, caption}) {
  const options = items.map(option)
  const [padding, setPadding] = useState(12)
  const current = options.find(o => o.id === value)
  const Glyph = Icon || current?.icon || ListFilter
  const text = caption || current?.label || placeholder || label
  return <Select onOpenChange={open => { if (open) setPadding(menuPadding()) }} value={value} onValueChange={onChange} disabled={disabled}>
    <SelectTrigger id={id} aria-label={label} title={text} size="sm" data-slot="menu"
      className={cn('min-w-0 max-w-full gap-1.5 bg-background px-2 text-xs dark:bg-background max-sm:data-[size=sm]:h-11', className)}>
      <Glyph/><span className="min-w-0 flex-1 truncate text-left">{text}</span>
    </SelectTrigger>
    <SelectContent position="popper" side={side} align="start" sideOffset={4} collisionPadding={padding} className="min-w-44 max-w-[95vw]">
      {options.map(item => <SelectItem key={item.id} value={item.id} disabled={item.disabled} textValue={item.label}
        className="min-h-8 rounded-md text-xs max-sm:min-h-11">
        {item.icon && <item.icon/>}<Caption item={item}/>
      </SelectItem>)}
    </SelectContent>
  </Select>
}

const track = 'choice-track inline-flex h-8 items-center gap-0.5 rounded-md border bg-background p-[3px] max-sm:h-11'
const segment = 'inline-flex h-full flex-auto items-center justify-center gap-1 rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50'
const selected = 'data-[state=on]:bg-selected data-[state=on]:text-selected-foreground data-[state=active]:bg-selected data-[state=active]:text-selected-foreground'

// Measure labels in the actual container, including font changes and panel resizes.
// Only the selected presentation is interactive or exposed to assistive technology.
export function Segmented({label, items, value, onChange, className, disabled, side, icon, full, placeholder}) {
  const box = useRef(), measure = useRef()
  const [fit, setFit] = useState('normal')
  const options = items.map(option)
  const many = options.length > 6
  useLayoutEffect(() => {
    if (many) return
    const update = () => {
      const [regular, tight] = measure.current.children
      const width = box.current.clientWidth
      setFit(regular.offsetWidth <= width ? 'normal' : tight.offsetWidth <= width ? 'compact' : 'menu')
    }
    const observer = new ResizeObserver(update)
    observer.observe(box.current)
    for (const row of measure.current.children) observer.observe(row)
    update()
    return () => observer.disconnect()
  }, [many])
  const cls = compact => cn(segment, compact && 'px-1')
  const menu = many || fit === 'menu'
  return <div ref={box} className={cn('relative flex min-w-0 max-w-full flex-col items-center', full && 'w-full', className)}>
    {!many && <div aria-hidden="true" ref={measure} className="invisible pointer-events-none h-0 max-w-full overflow-hidden">
      {[false,true].map(compact => <span key={String(compact)} className={cn(track,'flex w-max')}>
        {options.map(o => <span key={o.id} className={cls(compact)}><Caption item={o} compact={compact}/></span>)}
      </span>)}
    </div>}
    {menu ? <Menu {...{label, items:options, value, onChange, disabled, side, icon, placeholder}} className={full || !many ? 'w-full' : undefined}/> :
      <ToggleGroup.Root type="single" aria-label={label} data-slot="segmented" disabled={disabled} value={value}
        onValueChange={next => next && onChange(next)} className={cn(track, (full || fit === 'compact') && 'w-full')}>
        {options.map(o => <ToggleGroup.Item key={o.id} value={o.id} aria-label={o.label} title={o.label}
          disabled={disabled || o.disabled} className={cn(cls(fit === 'compact'), selected)}>
          <Caption item={o} compact={fit === 'compact'}/>
        </ToggleGroup.Item>)}
      </ToggleGroup.Root>}
  </div>
}

export function Tabs({className, ...props}) {
  return <Panels.Root data-slot="tabs" className={cn('flex min-w-0 flex-col',className)} {...props}/>
}
export function TabsList({label, items, full}) {
  return <div className="min-w-0 shrink-0 overflow-x-auto">
    <Panels.List aria-label={label} className={cn(track,'min-w-max align-top', full && 'w-full')}>
      {items.filter(Boolean).map(item => <Panels.Trigger key={item.id} value={item.id} disabled={item.disabled}
        className={cn(segment, full && 'px-1', selected)}>
        <Caption item={item}/>
      </Panels.Trigger>)}
    </Panels.List>
  </div>
}
export function TabsContent({className,...props}) {
  return <Panels.Content className={cn('min-h-0 flex-1',className)} {...props}/>
}
