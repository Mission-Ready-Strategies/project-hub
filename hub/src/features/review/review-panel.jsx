import {useEffect, useRef, useState} from 'react'
import {Bot, Check, PanelBottom, PanelRight, PencilRuler, ScanEye, Send} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Kbd} from '@/components/ui/kbd'
import {Textarea} from '@/components/ui/textarea'
import {Spinner} from '@/components/ui/spinner'
import {StatusMark, reviewStatuses} from '@/components/status-mark'
import {openNotes, statusOf, useReview} from '@/app/review'
import {plural} from '@/lib/format'
import {shortcutTaken} from '@/lib/keys'
import {cn} from '@/lib/utils'
import {NoteList} from './notes'
import {setPanelBelow, usePanelBelow} from './panel-place'

const drafts = 'hub.drafts'
const readDrafts = () => { try { return JSON.parse(localStorage.getItem(drafts)) || {} } catch { return {} } }

// Status, approval and notes for one asset, mockup or the playground.
// `capture` says what was on the stage: the view, the marks and a picture of both.
// `movable`: the page can put the panel below what is reviewed, see panel-place.js.
export function ReviewPanel({id, name, markup, capture, shown, onShow, onApproved, movable, onBusy, children, className}) {
  const {reviews, send, lead} = useReview()
  const record = reviews[id], status = statusOf(reviews, id), open = openNotes(record)
  const [text, setText] = useState(() => readDrafts()[id] || ''), [busy, setBusy] = useState('')
  const field = useRef(), below = usePanelBelow() && movable
  const ready = status === 'Ready for review', writing = !!text.trim() || markup?.on
  useEffect(() => {
    onBusy?.(writing)
    return () => onBusy?.(false)
  }, [writing])
  // An approval can answer after this panel is gone. It must not move the page then.
  const here = useRef(false)
  useEffect(() => {
    here.current = true
    return () => { here.current = false }
  }, [])
  // An unsent note survives a reload.
  useEffect(() => {
    const all = readDrafts()
    if (text) all[id] = text
    else delete all[id]
    try { localStorage.setItem(drafts, JSON.stringify(all)) } catch {}
  }, [text, id])
  useEffect(() => { if (markup?.on && matchMedia('(any-pointer: fine)').matches) field.current?.focus() }, [markup?.on])

  const side = below && 'lg:@3xl:overflow-y-auto lg:@3xl:border-r lg:@3xl:border-b-0'
  const place = below ? 'Put this panel beside it' : 'Put this panel below it'

  async function submit(e) {
    e?.preventDefault()
    if (!text.trim() || busy) return
    setBusy('note')
    const saved = await send(id, {action: 'note', text: text.trim(), ...await capture?.()}, 'Note sent. ' + name + ' is in the queue.')
    setBusy('')
    if (!saved) return
    setText('')
    markup?.end()
  }
  async function approve() {
    setBusy('approve')
    const saved = await send(id, {action: 'approve', revision: record?.revision}, name + ' approved')
    setBusy('')
    if (saved && here.current) { onShow?.(null); onApproved?.() }
  }
  useEffect(() => {
    const key = e => {
      if (e.key.toLowerCase() !== 'a' || writing || !ready || busy || shortcutTaken(e)) return
      e.preventDefault()
      approve()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return <aside aria-label="Review" className={cn('flex min-h-0 min-w-0 flex-col', className, below && 'border-t lg:@container lg:border-l-0')}>
    {/* Below, the three parts sit side by side, or scroll as one when there is no room for that. */}
    <div className={below ? 'contents lg:block lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:@3xl:grid lg:@3xl:grid-cols-[18rem_minmax(0,1fr)_minmax(0,1fr)] lg:@3xl:grid-rows-[minmax(0,1fr)] lg:@3xl:overflow-hidden' : 'contents'}>
    <div className={cn('space-y-3 border-b p-4', side)}>
      {/* The panel button stays on the first row, last there and last for Tab. */}
      <div className="flex items-start gap-1">
      <div className="flex min-h-9 min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
        <StatusMark value={status} list={reviewStatuses} className="font-medium"/>
        {status === 'Waiting for audit' && <Button size="sm" variant="outline" className="max-sm:h-11" onClick={() => send(id, {action: 'ready'}, name + ' passed the audit')}><ScanEye/>Pass the audit</Button>}
        {ready && <Button variant={writing ? 'outline' : 'default'} className="max-sm:h-11" disabled={!!busy} onClick={approve}>{busy === 'approve' ? <Spinner/> : <Check/>}Approve<Kbd className="pointer-coarse:hidden">A</Kbd></Button>}
        {(status === 'Queued' || status === 'In progress') && <Button asChild size="sm" variant="outline" className="max-sm:h-11"><a href={'/agents?brief=' + encodeURIComponent(id)}><Bot/>Brief an agent</a></Button>}
      </div>
        {movable && <Button size="icon" variant="ghost" className="-mr-1 max-lg:hidden" aria-label={place} title={place} onClick={() => setPanelBelow(!below)}>{below ? <PanelRight/> : <PanelBottom/>}</Button>}
      </div>
      {status === 'Waiting for audit' && <p className="text-sm text-muted-foreground">{lead} checks it against the notes and rules first, then it comes to you.</p>}
      {children}
    </div>
    <form className={cn('space-y-2 border-b p-4', side)} onSubmit={submit}>
      <label htmlFor="review-note" className="text-sm font-medium">What should change?</label>
      <Textarea ref={field} id="review-note" rows={3} value={text} maxLength={6000} onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e) }}/>
      <div className="flex flex-wrap items-center gap-2">
        {markup && !markup.on && <Button type="button" variant="outline" className="max-sm:h-11" onClick={markup.begin}><PencilRuler/>Mark it up<Kbd className="pointer-coarse:hidden">M</Kbd></Button>}
        {markup?.on && <span className="text-sm text-muted-foreground">{markup.marks.length ? plural(markup.marks.length, 'mark') + ' on this view' : 'Draw on the view'}</span>}
        <Button type="submit" variant={writing ? 'default' : 'outline'} className="ml-auto max-sm:h-11" disabled={!!busy || !text.trim()}>{busy === 'note' ? <Spinner/> : <Send/>}Send note</Button>
      </div>
    </form>
    <div className={cn('min-h-0 flex-1 p-4', below ? 'lg:@3xl:overflow-y-auto' : 'lg:overflow-y-auto')}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Notes</h2>
        {record?.notes.length > 0 && <span className="text-xs text-muted-foreground tabular-nums">{open.length} open of {record.notes.length}</span>}
      </div>
      <NoteList id={id} name={name} notes={record?.notes || []} shown={shown} onShow={onShow}/>
    </div>
    </div>
  </aside>
}
