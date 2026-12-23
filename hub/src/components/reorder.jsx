import {useEffect, useRef, useState} from 'react'
import {ArrowDown, ArrowUp, GripVertical} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {DropdownMenuItem} from '@/components/ui/dropdown-menu'

// Where an item lands one step up or down: the id it goes in front of, '' for the end, null when it can't move.
function steps(items, item) {
  const at = items.findIndex(i => i.id === item.id)
  return {up: at > 0 ? items[at - 1].id : null, down: at < items.length - 1 ? items[at + 2]?.id || '' : null}
}

export function MoveButtons({items, item, move, scope}) {
  const {up, down} = steps(items, item)
  const button = (way, before, Icon) => <Button id={`${scope}-${way}`} size="icon-sm" variant="ghost" aria-label={`Move ${item.name} ${way}`} title={'Move ' + way} aria-disabled={before === null}
    className="text-muted-foreground aria-disabled:opacity-50 max-sm:hidden" onClick={() => before !== null && move(item, before, `${scope}-${way}`)}><Icon/></Button>
  return <span className="flex">{button('up', up, ArrowUp)}{button('down', down, ArrowDown)}</span>
}

// The same two steps inside the row's menu, where a phone has no room for the buttons. `always` is for a row without them.
export function MoveItems({items, item, move, from, always, up: upWord = 'Move up', down: downWord = 'Move down'}) {
  const look = always ? 'max-sm:min-h-11' : 'min-h-11 sm:hidden'
  const {up, down} = steps(items, item)
  return <>
    <DropdownMenuItem className={look} disabled={up === null} onSelect={() => move(item, up, from)}><ArrowUp/>{upWord}</DropdownMenuItem>
    <DropdownMenuItem className={look} disabled={down === null} onSelect={() => move(item, down, from)}><ArrowDown/>{downWord}</DropdownMenuItem>
  </>
}

// Dragging by the grip. The arrows do the same for everyone else. `at` is the gap it would land in, 0 above the first row.
export function useDrag(items, move) {
  const list = useRef(null), [held, setHeld] = useState(''), [at, setAt] = useState(-1)
  const stop = () => { setHeld(''); setAt(-1) }
  useEffect(() => {
    if (!held) return
    const key = e => { if (e.key === 'Escape') stop() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [held])
  const from = items.findIndex(i => i.id === held), stays = at < 0 || at === from || at === from + 1
  const grip = item => ({
    onPointerDown: e => { if (!e.button) { e.currentTarget.setPointerCapture(e.pointerId); setHeld(item.id) } },
    onPointerMove: e => {
      if (held !== item.id) return
      const below = [...list.current.children].findIndex(row => { const box = row.getBoundingClientRect(); return e.clientY < box.top + box.height / 2 })
      setAt(below < 0 ? items.length : below)
    },
    onPointerUp: () => { if (held && from >= 0 && !stays) move(items[from], items[at]?.id || ''); stop() },
    onPointerCancel: stop,
  })
  const line = item => {
    const row = items.indexOf(item), above = row === at
    return !stays && (above || at === items.length && row === at - 1) && <span aria-hidden className={'pointer-events-none absolute inset-x-0 h-0.5 bg-primary ' + (above ? '-top-px' : '-bottom-px')}/>
  }
  return {list, grip, line, held}
}

export const Grip = props => <span {...props} aria-hidden title="Drag to reorder" className="flex h-8 w-5 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground select-none active:cursor-grabbing max-sm:hidden"><GripVertical className="size-4"/></span>
