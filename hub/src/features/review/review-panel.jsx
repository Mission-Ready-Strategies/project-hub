import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {Bot, Check, MessageSquareText, PanelBottom, PanelRight, PencilRuler, RefreshCw, ScanEye, Send, SkipForward, TriangleAlert, Undo2} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Kbd} from '@/components/ui/kbd'
import {Textarea} from '@/components/ui/textarea'
import {Spinner} from '@/components/ui/spinner'
import {READY, StatusMark} from '@/components/status-mark'
import {openNotes, statusOf, useReview} from '@/app/review'
import {plural} from '@/lib/format'
import {shortcutTaken} from '@/lib/keys'
import {cn} from '@/lib/utils'
import {silence} from '@/lib/api'
import {say, takeMessages, useTakeBack} from './answer'
import {NoteList} from './notes'
import {setPanelBelow, usePanelBelow} from './panel-place'

const drafts = 'hub.drafts'
const beside = ' beside', newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2)
const readDrafts = () => { try { return JSON.parse(localStorage.getItem(drafts)) || {} } catch { return {} } }

const big = 'flex-1 max-lg:h-12 lg:order-first lg:h-10 lg:basis-full max-lg:[@media(height<480px)]:order-first max-lg:[@media(height<480px)]:basis-full'
// A tap that comes this soon after one that did not count belongs to the same burst.
const PAUSE = 400

// The answer to what is on the stage: good, or what should change. Then the notes it has.
// `items` are the ones that "Good" is for: what is on the stage, and with it only what was looked at before.
// `proof` says which version of one was seen, so the Hub can refuse a newer one. `wait` until it stands there, `early`
// while a tap may still be meant for the one before. `missing` when it could not be shown: then nobody can call it good.
// `first` is what still has to be looked at before anything can be answered. A note goes to `id`, the one on the stage.
// `capture` says what was on the stage: the view, the marks and a picture of both. `judge` is off where nothing waits for an answer.
// With `thumb` the buttons stay at the bottom of a phone, where the thumb is, and beside the picture when it lies on its side.
// `movable`: the page can put the panel below what is reviewed (panel-place.js). `onBusy` hears whether something is being written or drawn.
export function ReviewPanel({id, name, items = [id], draft = id, part, markup, capture, shown, onShow, onAnswered, onLeft, called = i => i === id ? name : i,
  proof, early, missing, news, first, judge = true, skip, back, wait, thumb, movable, onBusy, children, className}) {
  const {reviews, send, reviewer} = useReview(), takeBack = useTakeBack()
  const record = reviews[id], status = statusOf(reviews, id), open = openNotes(record), notes = record?.notes || []
  const [text, setText] = useState(() => readDrafts()[draft] || ''), [old] = useState(() => readDrafts()[draft + beside]), [asked, setAsked] = useState(false)
  const [busy, setBusy] = useState(''), [failed, setFailed] = useState('')
  const below = usePanelBelow() && movable, place = below ? 'Put this panel beside it' : 'Put this panel below it'
  const field = useRef(), changer = useRef(), ignored = useRef(-PAUSE), gone = useRef(false)
  const ready = missing || first ? [] : items.filter(i => statusOf(reviews, i) === READY), writing = asked || !!markup?.on
  useEffect(() => { onBusy?.(writing); return () => onBusy?.(false) }, [writing])
  const good = ready.length < 2 ? 'Good' : ready.length === 2 ? 'Both good' : 'All ' + ready.length + ' good'
  const waits = judge && (status === READY || ready.length > 0 || !!first)
  // The Hub knows a note by its key, so one that is sent again after a lost answer does not stand there twice.
  const [key, setKey] = useState(() => old?.key || newKey()), [owed, setOwed] = useState(false)
  useState(() => { if (markup && old?.marks) markup.aside.current = {place: old.place, marks: old.marks, view: old.view} })
  // An unsent note survives a reload, with the marks it has.
  useEffect(() => {
    const all = readDrafts()
    if (text) all[draft] = text
    else delete all[draft]
    const drawn = markup?.on && markup.marks.length ? {place: markup.place, marks: markup.marks, view: markup.view} : markup ? markup.aside.current : all[draft + beside]
    if (text || drawn) all[draft + beside] = {...drawn, key}
    else delete all[draft + beside]
    try { localStorage.setItem(drafts, JSON.stringify(all)) } catch {}
  }, [text, draft, key, markup?.on, markup?.marks, markup?.view])
  // Marks come back once what they were drawn on stands there again.
  const laid = markup?.aside.current, fits = laid && laid.place && laid.place === markup.place
  useEffect(() => { if (owed && !wait && !missing) { setOwed(false); markup.begin() } }, [owed, wait, missing])
  useEffect(() => { if (markup?.on && matchMedia('(any-pointer: fine)').matches) field.current?.focus() }, [markup?.on])

  // The next picture starts with nothing being saved.
  useLayoutEffect(() => setBusy(''), [id])
  useEffect(() => { gone.current = false; return () => { gone.current = true } }, [])

  const change = () => { setFailed(''); setAsked(true); setOwed(!!fits); setTimeout(() => field.current?.focus()) }
  const cancel = () => { setAsked(false); setOwed(false); setFailed(''); markup?.rest(); setTimeout(() => changer.current?.focus()) }
  async function submit(e) {
    e?.preventDefault()
    if (!text.trim() || busy || owed && !missing) return
    setBusy('note')
    setFailed('')
    let seen
    try { seen = await capture?.() } catch (e) { setBusy(''); return setFailed('Not sent. The picture with your marks could not be made: ' + e.message) }
    const saved = await send(id, {action: 'note', text: text.trim(), key, ...seen})
    const reasons = takeMessages()
    setBusy('')
    if (!saved) return setFailed('Not sent. Your words' + (markup?.marks.length ? ' and marks' : '') + ' are still here. ' + reasons.join(' '))
    setText('')
    setKey(newKey())
    setAsked(false)
    if (markup) markup.aside.current = null
    markup?.end()
    say(name + ' goes back to be changed', back && {label: 'Look again', onClick: back})
    onAnswered?.()
  }
  async function approve() {
    if (busy || wait || !ready.length) return
    const now = performance.now()
    if (early?.() || now - ignored.current < PAUSE) { ignored.current = now; return }
    // What was seen is written down before anything is sent: while it saves, the page may learn of newer files.
    const list = ready.map(i => ({id: i, revision: reviews[i]?.revision, ...proof?.(i)})), done = []
    let left, why
    setBusy(good)
    setFailed('')
    for (const {id: i, ...seen} of list) {
      const saved = await send(i, {action: 'approve', ...seen}), [reason] = takeMessages()
      if (saved) { done.push({id: i, revision: saved.revision}); continue }
      if (!left) [left, why] = [i, reason]
      if (reason === silence) break
    }
    onShow?.(null)
    if (done.length) {
      const words = list.length < 2 ? called(done[0].id) : done.length === list.length ? name : plural(done.length, 'picture')
      say(words + (done.length > 1 && words !== name ? ' are' : ' is') + ' approved', {label: 'Undo', onClick: () => takeBack(done, words, back)})
    }
    if (!left && onAnswered) return onAnswered(done.map(d => d.id))
    setBusy('')
    if (!left) return
    // Whoever went on while it was still being saved hears about it all the same.
    if (gone.current) return say(called(left) + ' is not approved. ' + (why || ''), back && {label: 'Look again', onClick: back})
    setFailed((list.length < 2 ? 'Not approved. ' : `${done.length} of ${list.length} are approved. ${called(left)} is not. `) + (why || ''))
    onLeft?.(left)
  }
  useEffect(() => {
    const key = e => {
      if (e.key.toLowerCase() !== 'a' || e.repeat || writing || !ready.length || shortcutTaken(e)) return
      e.preventDefault()
      approve()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return <aside aria-label="Review" className={cn('flex min-h-0 min-w-0 flex-col', className, thumb && 'max-lg:contents max-lg:[@media(height<480px)]:flex max-lg:[@media(height<480px)]:w-64 max-lg:[@media(height<480px)]:shrink-0 max-lg:[@media(height<480px)]:overflow-y-auto max-lg:[@media(height<480px)]:border-l', below && 'border-t lg:flex-row lg:border-l-0')}>
    <div className={cn('border-b bg-background p-4', below && 'w-88 shrink-0 overflow-y-auto border-r border-b-0', thumb && 'max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:order-last max-lg:mt-auto max-lg:border-t max-lg:border-b-0 max-lg:p-3 max-lg:[@media(height<480px)]:static max-lg:[@media(height<480px)]:order-first max-lg:[@media(height<480px)]:mt-0 max-lg:[@media(height<480px)]:border-t-0 max-lg:[@media(height<480px)]:border-b')}>
      {failed && <p role="alert" className="mb-3 flex items-start gap-2 text-sm"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden/><span className="min-w-0 wrap-anywhere">{failed}</span></p>}
      {!failed && news && <p role="status" className="mb-3 flex items-start gap-2 text-sm"><RefreshCw className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden/>{news}</p>}
      {writing ? <form className="space-y-2" onSubmit={submit}>
        <label htmlFor="review-note" className="text-sm font-medium">What should change?{part && <span className="ml-2 font-normal text-muted-foreground">{part}</span>}</label>
        <Textarea ref={field} id="review-note" rows={2} style={{maxHeight: '33dvh'}} value={text} maxLength={6000} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e); if (e.key === 'Escape') cancel() }}/>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" className="max-lg:h-12" onClick={cancel}>Cancel</Button>
          {markup && !markup.on && <Button type="button" variant="outline" className="max-lg:h-12" onClick={markup.begin}><PencilRuler/>Draw on it</Button>}
          {markup?.on && <span className="text-sm text-muted-foreground">{markup.marks.length ? plural(markup.marks.length, 'mark') : 'Draw on the picture'}</span>}
          <Button type="submit" className="ml-auto max-lg:h-12" disabled={!!busy || !text.trim() || owed && !missing}>{busy === 'note' ? <Spinner/> : <Send/>}Send</Button>
        </div>
      </form> : <>
        {text.trim() && <p className="mb-3 flex items-center gap-2 text-sm"><MessageSquareText className="size-4 shrink-0 text-muted-foreground" aria-hidden/>Your note is not sent{laid && !fits && '. Draw its marks again'}</p>}
        {judge && !waits && <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-3">
          <StatusMark value={status} className="font-medium"/>
          {status === 'Approved' && <Button size="sm" variant="outline" className="max-sm:h-11" onClick={() => takeBack([{id, revision: record.revision}], called(id))}><Undo2/>Take it back</Button>}
          {status === 'Waiting for audit' && <Button size="sm" variant="outline" className="max-sm:h-11" onClick={() => send(id, {action: 'ready'}, name + ' waits for ' + reviewer + ' now')}><ScanEye/>Pass it on to {reviewer}</Button>}
          {(status === 'Queued' || status === 'In progress') && <Button asChild size="sm" variant="outline" className="max-sm:h-11"><a href={'/agents?brief=' + encodeURIComponent(id)}><Bot/>Start an agent</a></Button>}
        </div>}
        <div className="flex items-center gap-2 max-[23rem]:[&_svg]:hidden lg:flex-wrap max-lg:[@media(height<480px)]:flex-wrap">
          {skip && <Button variant="ghost" className="max-lg:h-12 max-lg:px-3 lg:order-last max-lg:[@media(height<480px)]:order-last" onClick={skip}><SkipForward/>{waits ? 'Skip' : 'Next'}</Button>}
          {movable && <Button size="icon" variant="ghost" className="order-last max-lg:hidden" aria-label={place} title={place} onClick={() => setPanelBelow(!below)}>{below ? <PanelRight/> : <PanelBottom/>}</Button>}
          <Button ref={changer} variant="outline" className="flex-1 max-lg:h-12" onClick={change}><MessageSquareText/>Change this</Button>
          {first && <Button className={big} onClick={first.go}>{first.words}</Button>}
          {(ready.length > 0 || busy) && <Button className={big} disabled={!!busy || wait} onClick={approve}>{busy ? <Spinner/> : <Check/>}{busy || good}<Kbd className="pointer-coarse:hidden max-lg:hidden">A</Kbd></Button>}
        </div>
      </>}
    </div>
    <div className={cn('min-h-0 flex-1 space-y-4 p-4 lg:overflow-y-auto', below && 'grid grid-cols-2 items-start gap-x-8 space-y-0')}>
      <div className="space-y-4">{children}</div>
      {notes.length > 0 && <section aria-label="Notes">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Notes</h2>
          <span className="text-xs text-muted-foreground tabular-nums">{open.length} open of {notes.length}</span>
        </div>
        <NoteList id={id} name={name} notes={notes} shown={shown} onShow={onShow}/>
      </section>}
    </div>
  </aside>
}
