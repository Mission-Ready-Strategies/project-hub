import {useEffect, useRef, useState} from 'react'
import {RotateCw} from 'lucide-react'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'
import {Spinner} from '@/components/ui/spinner'
import {silence} from './api'

// A page, or a window on a page, whose code comes on its own. scripts/build.mjs puts this around
// the ones it cuts off, so the pages themselves are written as if everything were there.
const parts = []

// The page at this address starts loading. The address may be one of the hub's old ones; then it loads when it is drawn.
export const begin = page => parts.find(p => p.pages?.includes(page))?.load().catch(() => {})
// Once the first page stands, the others come one after another, so the next one opens at once. The one with 3D waits until there is a model to show.
export async function warm() {
  try { for (const part of parts) if (!part.heavy) await part.load() } catch {} // the rest then comes when it is needed
}
// A finger on a link is a head start of a tenth of a second.
const near = e => { const link = e.target.closest?.('a[href^="/"]'); if (link) begin(link.pathname.split('/')[1]) }
document.addEventListener('pointerdown', near, {passive: true})

// Why a part did not come. After an update the old code asks for one that is gone: then the page opens once more with the
// new code. Without a connection that would only replace the page by the browser's own error, so the Hub is asked first.
async function missing() {
  const there = await fetch('/api/config', {cache: 'no-store', signal: AbortSignal.timeout(8000)}).then(r => r.ok, () => false)
  if (!there) return silence + ' Try again.'
  const key = 'hub.reopened', before = Number(sessionStorage.getItem(key)) || 0
  if (Date.now() - before < 60000) return 'This could not be loaded. Try again.'
  sessionStorage.setItem(key, Date.now())
  location.reload()
  return new Promise(() => {})
}

// `pages`: the ids of the pages this is. None: a window or a piece of a page. A window shows nothing while it loads.
export function later(name, get, pages, heavy) {
  let ready, asked
  const load = () => asked ||= get().then(all => ready = all[name]).catch(error => { asked = null; throw error })
  parts.push({load, pages, heavy})
  return function Later(props) {
    const [Part, setPart] = useState(() => ready), [lost, setLost] = useState(''), [turn, setTurn] = useState(0)
    // A closed window waits until it is opened for the first time.
    const isWindow = 'open' in props || 'close' in props, wanted = props.open !== false, latest = useRef(props)
    latest.current = props
    useEffect(() => {
      if (Part || !wanted) return
      let gone = false
      load().then(() => { if (!gone) setPart(() => ready) }, () => missing().then(why => {
        if (gone) return
        if (!isWindow) return setLost(why)
        // It closes again, so the next tap on its button opens it.
        toast.error(why)
        const {onOpenChange, close} = latest.current
        onOpenChange?.(false)
        close?.()
      }))
      return () => { gone = true }
    }, [Part, wanted, turn])
    if (Part) return <Part {...props}/>
    if (isWindow) return null
    if (lost) return <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <p>{lost}</p>
      <Button variant="outline" className="max-sm:h-11" onClick={() => { setLost(''); setTurn(turn + 1) }}><RotateCw/>Try again</Button>
    </div>
    return <div role="status" className="grid flex-1 place-items-center"><Spinner className="size-6"/></div>
  }
}
