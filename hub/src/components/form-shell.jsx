import {useEffect, useRef, useState} from 'react'
import {ChevronRight, History, Trash2, TriangleAlert} from 'lucide-react'
import {toast} from 'sonner'
import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from '@/components/ui/alert-dialog'
import {Button} from '@/components/ui/button'
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from '@/components/ui/collapsible'
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog'
import {FieldGroup} from '@/components/ui/field'
import {Spinner} from '@/components/ui/spinner'
import {naming} from '@/hooks/use-form'
import {formatTime} from '@/lib/format'
import {cn} from '@/lib/utils'

const PATIENCE = 15000
// A long text scrolls inside its own field, so its name and the buttons stay in sight, also above a phone's keyboard.
const room = {'--text-room': 'max(5rem, min(60dvh, calc(var(--visible-height, 100dvh) - 13rem)))', '--their-room': 'min(10rem, calc(var(--visible-height, 100dvh) * .25))'}
const field = 'input, textarea, [data-slot="field"] button'
const sentence = words => /[.!?]$/.test(words) ? words : words + '.'
const sentenceCase = words => words[0].toUpperCase() + words.slice(1)
const visible = e => e?.isConnected && e.checkVisibility() && !e.closest('[inert]')

// Safari does not give the keyboard to a button that is pressed, so the last one pressed is kept here for a moment.
let pressed = {}
document.addEventListener('click', e => { pressed = {button: e.target.closest?.('button, a[href]'), at: performance.now()} }, true)

// What had the keyboard when a dialog opened gets it back. Search and a menu are gone by then, so their button does;
// `back` names the button when the caller knows it.
export function useOpener(back) {
  const [opener] = useState(() => {
    const holds = document.activeElement, own = holds?.matches('button, a[href], input, textarea, [role="menu"], [role="menu"] *')
    const from = !own && pressed.button && performance.now() - pressed.at < 1000 ? pressed.button : holds, menu = from?.closest('[role="menu"][aria-labelledby]')
    return back ? document.getElementById(back) : from?.closest('[cmdk-root]') ? document.querySelector('button[aria-label="Search the Hub"]:not([inert] *)')
      : menu ? document.getElementById(menu.getAttribute('aria-labelledby')) : from
  })
  return e => {
    e?.preventDefault()
    const to = [opener, document.getElementById(back || opener?.id)].find(visible)
    to?.focus({preventScroll: true})
    // The row may be gone, and whoever took it away may know a better place. Without one the page itself has it.
    setTimeout(() => { if (document.activeElement === document.body) document.querySelector('.hub-main')?.focus({preventScroll: true}) }, 450)
  }
}

// For a save that says itself what went wrong and resolves to nothing: its message goes away and becomes the reason here.
export async function orReason(saving) {
  const done = await saving
  if (done) return done
  const errors = toast.getToasts().filter(t => t.type === 'error')
  for (const t of errors) toast.dismiss(t.id)
  throw Error(errors.length ? String(errors.at(-1).title) : 'The Hub did not save it.')
}

// One question before something is lost. `go` runs when the answer is yes, `stay` takes the keyboard back.
const Question = ({title, children, yes, no, go, close, stay}) => <AlertDialog open onOpenChange={on => { if (!on) close() }}>
    <AlertDialogContent onCloseAutoFocus={e => { e.preventDefault(); stay() }}>
      <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{children}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel className="max-sm:h-11">{no}</AlertDialogCancel>
        <AlertDialogAction variant="destructive" className="max-sm:h-11" onClick={go}>{yes}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>

// The one dialog for everything that is typed in. `form` comes from `useForm`. It asks once before typed text is thrown away,
// whichever way it is left, shows a refused save above its buttons, and gives the keyboard back where it was.
// `save` throws the reason when it was refused, and resolves to false when something has to be filled in first.
// `second` is another way to save: {label, save}. `remove` deletes what is edited: {title, description, run}.
// `names` are the words for the fields, for what somebody else changed, and `says` turns a value of theirs into words.
export function FormShell({form, title, description, confirm, save, second, remove, names = {}, says = (key, value) => value, ready = true, close, back, className, group, children, ...props}) {
  const giveBack = useOpener(back), typedIn = useRef(null), attempt = useRef(0), working = useRef('')
  const [busy, setBusy] = useState(''), [refused, setRefused] = useState(''), [theirs, setTheirs] = useState(null), [ask, setAsk] = useState('')
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const stay = () => { if (!form.latest().over) typedIn.current?.focus({preventScroll: true}) }
  const work = kind => { working.current = kind; setBusy(kind) }
  const leave = () => { form.forget(); close() }
  function dismiss() {
    if (working.current || form.latest().over) return
    if (form.dirty) setAsk('discard')
    else leave()
  }
  async function run(kind, saving) {
    if (working.current) return
    const mine = ++attempt.current
    work(kind)
    setRefused('')
    setTheirs(null)
    // A phone that lost the Hub may wait for minutes, and nobody is locked in for that long.
    const slow = setTimeout(() => {
      work('')
      setRefused('No answer yet. It may have been saved.')
    }, PATIENCE)
    try {
      const done = await saving()
      if (!mounted.current) return
      if (done !== false) return leave()
    } catch (e) {
      if (!mounted.current || mine !== attempt.current) return
      setTheirs(e.now)
      setRefused('Not saved. ' + sentence(e.message.replace(/^Not saved\. /, '')))
    } finally { clearTimeout(slow) }
    if (mounted.current && mine === attempt.current) work('')
  }
  const {kept} = form
  return <>
    <Dialog open onOpenChange={on => { if (!on) dismiss() }}>
      <DialogContent className={className} {...!description && {'aria-describedby': undefined}} onCloseAutoFocus={giveBack}
        onInteractOutside={e => { if (e.detail.originalEvent.target.closest?.('[data-sonner-toaster]')) e.preventDefault() }}>
        <form {...props} style={{...room, ...props.style}} aria-label={title} className="record-form flex min-h-0 min-w-0 flex-col gap-4" onFocus={e => { if (e.target.matches(field)) typedIn.current = e.target }}
          onSubmit={e => { e.preventDefault(); if (ready) run('save', save) }}>
          <DialogHeader><DialogTitle className="wrap-anywhere">{title}</DialogTitle>{description && <DialogDescription className="max-sm:sr-only">{description}</DialogDescription>}</DialogHeader>
          {kept && <p role="status" className="flex shrink-0 items-start gap-2 text-sm max-sm:border-b max-sm:px-4 max-sm:py-2.5"><History className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden/>
            <span className="min-w-0">Not saved yet, from {formatTime(kept.at).replace('Today at ', '')}.{kept.others.length > 0 && ` Somebody else changed ${naming(names, kept.others)} since then. Saving puts yours in its place.`}</span></p>}
          <FieldGroup className={cn('min-h-0 content-start gap-5 overflow-y-auto p-0.5', group)}>{children}</FieldGroup>
          {refused && <p role="alert" className="flex shrink-0 items-start gap-2 text-sm max-sm:border-t"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden/><span className="min-w-0 wrap-anywhere">{refused}</span></p>}
          {theirs && <dl tabIndex={0} aria-label="What stands there now" className="max-h-(--their-room) shrink-0 space-y-2 overflow-y-auto rounded-md border bg-muted p-3 text-sm max-sm:mx-4 max-sm:mb-3">{Object.entries(theirs).map(([key, value]) => <div key={key}>
            <dt className="text-muted-foreground">{sentenceCase(names[key] || 'it')} now</dt><dd className="whitespace-pre-wrap wrap-anywhere">{says(key, value) || 'Empty'}</dd></div>)}</dl>}
          <DialogFooter className="shrink-0 flex-row flex-wrap justify-end gap-2">
            {remove && <Button type="button" variant="ghost" className="mr-auto text-destructive hover:text-destructive max-sm:h-11" aria-disabled={!!busy} onClick={() => { if (!working.current) setAsk('delete') }}><Trash2/>Delete</Button>}
            <Button type="button" variant="outline" className="max-sm:h-11" onClick={dismiss}>Cancel</Button>
            {second && <Button type="button" variant="outline" className="aria-disabled:opacity-50 max-sm:h-11" disabled={!ready} aria-disabled={!!busy} onClick={() => run('second', second.save)}>{busy === 'second' && <Spinner/>}{second.label}</Button>}
            <Button type="submit" className="aria-disabled:opacity-50 max-sm:h-11" disabled={!ready} aria-disabled={!!busy}>{busy === 'save' && <Spinner/>}{theirs ? 'Save anyway' : confirm}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {ask === 'discard' && <Question title="Discard your changes?" yes="Discard" no="Keep editing" go={leave} close={() => setAsk('')} stay={stay}>What you typed here is not saved.</Question>}
    {ask === 'delete' && <Question title={remove.title} yes="Delete" no="Keep it" go={() => { setAsk(''); run('delete', remove.run) }} close={() => setAsk('')} stay={stay}>{remove.description}</Question>}
  </>
}

// What is seldom needed, closed. `facts` say what stands in it.
export function MoreFields({facts, children}) {
  const [open, setOpen] = useState(false)
  return <Collapsible open={open} onOpenChange={setOpen}>
    <CollapsibleTrigger asChild><Button type="button" variant="ghost" className="group h-auto min-h-9 w-full justify-start gap-1.5 px-0 text-left has-[>svg]:px-0 whitespace-normal max-sm:min-h-11">
      <ChevronRight className="text-muted-foreground transition-transform group-data-[state=open]:rotate-90"/>More<span className="min-w-0 font-normal text-muted-foreground wrap-anywhere">{facts.filter(Boolean).join(', ')}</span></Button></CollapsibleTrigger>
    <CollapsibleContent className="flex flex-col gap-5 pt-3">{children}</CollapsibleContent>
  </Collapsible>
}
