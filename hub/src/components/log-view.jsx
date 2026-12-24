import {useLayoutEffect, useRef, useState} from 'react'
import {ChevronDown, FileText, ScrollText} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from '@/components/ui/collapsible'
import {cn} from '@/lib/utils'

export function FileLink({label, href}) {
  return <a href={href} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-info hover:text-foreground"><FileText className="size-3.5" aria-hidden/>{label}</a>
}

// The end of a log. It follows new lines unless the reader has scrolled up.
export function LogView({name, lines, full}) {
  const [open, setOpen] = useState(false), box = useRef(), pinned = useRef(true)
  useLayoutEffect(() => { if (open && pinned.current && box.current) box.current.scrollTop = box.current.scrollHeight }, [lines, open])
  return <Collapsible open={open} onOpenChange={setOpen}>
    <CollapsibleTrigger asChild>
      <Button variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground max-sm:h-11"><ScrollText/>{open ? 'Hide log' : 'Show log'}<ChevronDown className={cn('transition-transform', open && 'rotate-180')}/></Button>
    </CollapsibleTrigger>
    <CollapsibleContent>
      <pre ref={box} tabIndex={0} aria-label={'The end of the log for ' + name} onScroll={e => { const el = e.currentTarget; pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24 }}
        className="mt-2 max-h-80 overflow-auto rounded-md border bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere">{lines.join('\n') || 'The log is empty.'}</pre>
      <p className="mt-1.5 text-xs"><FileLink label="Whole log" href={full}/></p>
    </CollapsibleContent>
  </Collapsible>
}
