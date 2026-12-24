import {useImperativeHandle, useRef, useState} from 'react'
import {ChevronLeft, ChevronRight, PencilRuler} from 'lucide-react'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'
import {Dialog, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog'
import {go as open} from '@/app/go'
import {ZoomBar, ZoomPicture, useZoom, zoomKey} from './zoom-picture'

export function PictureTile({picture: p, detail, open}) {
  return <Button variant="ghost" className="flex h-auto w-full flex-col items-stretch gap-2 p-0 text-left font-normal whitespace-normal hover:bg-transparent dark:hover:bg-transparent" onClick={open}>
    <span className="grid aspect-video place-items-center overflow-hidden rounded-md bg-stage"><img src={p.url} alt="" loading="lazy" decoding="async" className="size-full object-contain"/></span>
    <span className="text-sm font-medium wrap-anywhere">{p.name}</span><span className="line-clamp-3 text-xs text-muted-foreground wrap-anywhere">{detail}</span>
  </Button>
}

// The opened picture, with the zoom. `what` says what is in it, for who can't see it. `ref.key` answers true for a key it used:
// the zoom's own, and the arrows while zoomed in, which move the picture.
function Zoomable({ref, picture: p}) {
  const zoom = useZoom()
  useImperativeHandle(ref, () => ({key: e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return false
    if (zoomKey(zoom, e.key)) { e.preventDefault(); return true }
    return zoom.zoomed && zoom.area.current === e.target && /^Arrow/.test(e.key)
  }}))
  return <><ZoomPicture zoom={zoom} src={p.url} name={p.what || p.name}/><ZoomBar zoom={zoom}/></>
}

// One picture at full size, with the rest a key press away. markUp sends it to
// the mockups, where it can be drawn on, and answers with its address there.
// `lost` finds what gets the keyboard when the tile it was opened from is gone by the time it closes.
export function PictureViewer({list, at, setAt, detail, markUp, lost, children}) {
  const shown = list[at], [busy, setBusy] = useState(false), stage = useRef(), opener = useRef()
  const go = step => setAt((at + step + list.length) % list.length)
  async function send() {
    setBusy(true)
    try { open((await markUp(shown)).url) } catch (e) { toast.error(e.message); setBusy(false) }
  }
  return <Dialog open={!!shown} onOpenChange={open => { if (!open) setAt(-1) }}>
    {shown && <DialogContent className="h-dvh max-h-dvh w-screen max-w-none p-0 sm:max-w-none"
      onOpenAutoFocus={() => { opener.current = document.activeElement }} onCloseAutoFocus={e => { e.preventDefault(); (opener.current?.isConnected ? opener.current : lost())?.focus() }}
      onKeyDown={e => { if (stage.current?.key(e)) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}>
      <div className="flex min-h-0 min-w-0 flex-col gap-3 p-4">
        <DialogTitle className="pr-10 text-base wrap-anywhere">{shown.name}</DialogTitle>
        <DialogDescription>{at + 1} of {list.length}, {detail(shown)}</DialogDescription>
        <p role="status" className="sr-only">{at + 1} of {list.length}: {shown.what || shown.name}</p>
        <div className="relative grid min-h-0 flex-1 place-items-center overflow-hidden rounded-md bg-stage">
          <Zoomable key={shown.url} ref={stage} picture={shown}/>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => go(-1)}><ChevronLeft/>Previous</Button><Button variant="outline" onClick={() => go(1)}>Next<ChevronRight/></Button>
          <span className="mr-auto"/>
          {children?.(shown)}
          {!shown.url.endsWith('.gif') && <Button disabled={busy} onClick={send}><PencilRuler/>Draw on it</Button>}
        </div>
      </div>
    </DialogContent>}
  </Dialog>
}
