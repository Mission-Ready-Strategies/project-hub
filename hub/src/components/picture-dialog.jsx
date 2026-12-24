import {useState} from 'react'
import {ChevronLeft, ChevronRight} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog'

// One picture, large. With a step it goes through the others too, by button or arrow key.
// The shape stays the same from one to the next, so the buttons do not move away under the pointer.
export function PictureDialog({title, description, src, alt, shape, step, close, className, children}) {
  const [opener] = useState(() => document.activeElement)
  return <Dialog open onOpenChange={on => { if (!on) close() }}>
    <DialogContent className={className} onOpenAutoFocus={e => { e.preventDefault(); e.currentTarget.focus() }} onCloseAutoFocus={e => { e.preventDefault(); opener?.focus() }}
      onKeyDown={e => { if (step && e.key === 'ArrowLeft') step(-1); if (step && e.key === 'ArrowRight') step(1) }}>
      <div className="picture-view flex min-h-0 min-w-0 flex-col gap-3">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="leading-tight wrap-anywhere">{title}</DialogTitle>
          <DialogDescription asChild><div>{description}</div></DialogDescription>
        </DialogHeader>
        <img src={src} alt={alt} style={{maxHeight: '70dvh', aspectRatio: shape}} className="my-auto min-h-0 w-full rounded-md bg-stage object-contain"/>
        {(step || children) && <div className="flex items-center gap-2">
          {step && <><Button size="icon" variant="outline" className="size-11" aria-label="Picture before" onClick={() => step(-1)}><ChevronLeft/></Button>
            <Button size="icon" variant="outline" className="size-11" aria-label="Next picture" onClick={() => step(1)}><ChevronRight/></Button></>}
          {children}
        </div>}
      </div>
    </DialogContent>
  </Dialog>
}
