import {useEffect, useId, useRef, useState} from 'react'
import {Button} from '@/components/ui/button'
import {cn} from '@/lib/utils'

// A question right where the button was that asks it, for what cannot be undone. The keyboard starts on the way out, and
// `back` is the id of the button that gets it again. `onConfirm` resolves to something truthy when it worked.
export function Ask({question, children, confirm, keep = 'Keep it', variant = 'destructive', back, onConfirm, close, className}) {
  const id = useId(), out = useRef(null), box = useRef(null), [busy, setBusy] = useState(false)
  // A menu that is still closing takes the keyboard back once, so it is put here again after that.
  useEffect(() => {
    out.current.focus()
    const again = setTimeout(() => { if (!box.current?.contains(document.activeElement)) out.current?.focus() }, 250)
    return () => clearTimeout(again)
  }, [])
  const leave = () => { close(); if (back) setTimeout(() => document.getElementById(back)?.focus()) }
  const go = async () => { setBusy(true); if (await onConfirm()) leave(); else setBusy(false) }
  return <div ref={box} role="group" aria-labelledby={id} className={cn('rounded-md border bg-muted p-3 text-sm', className)} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); leave() } }}>
    <p id={id} className="font-medium wrap-anywhere">{question}</p>
    {children && <p className="mt-0.5 max-w-prose text-muted-foreground wrap-anywhere">{children}</p>}
    <div className="mt-2.5 flex flex-wrap gap-2">
      <Button size="sm" variant={variant} className="max-sm:h-11" disabled={busy} onClick={go}>{confirm}</Button>
      <Button ref={out} size="sm" variant="outline" className="max-sm:h-11" onClick={leave}>{keep}</Button>
    </div>
  </div>
}
