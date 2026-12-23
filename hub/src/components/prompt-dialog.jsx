import {useState} from 'react'
import {Button} from '@/components/ui/button'
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog'
import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from '@/components/ui/alert-dialog'
import {Field, FieldGroup, FieldLabel} from '@/components/ui/field'
import {Textarea} from '@/components/ui/textarea'
import {Spinner} from '@/components/ui/spinner'

// One question with one answer. onSubmit resolves to something truthy when it worked.
export function PromptDialog({title, description, label, initial = '', optional, confirm, onSubmit, close}) {
  const [text, setText] = useState(initial), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    if (await onSubmit(text.trim())) close()
    else setBusy(false)
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="sm:max-w-lg" onInteractOutside={e => { if (text !== initial) e.preventDefault() }}>
      <form className="record-form flex min-h-0 min-w-0 flex-col gap-4" onSubmit={submit}>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription className={description ? undefined : 'sr-only'}>{description || label}</DialogDescription></DialogHeader>
        <FieldGroup><Field>
          <FieldLabel htmlFor="prompt-text">{label}</FieldLabel>
          <Textarea id="prompt-text" autoFocus rows={4} maxLength={4000} value={text} onChange={e => setText(e.target.value)}/>
        </Field></FieldGroup>
        <DialogFooter className="shrink-0 flex-row justify-end gap-2">
          <Button type="button" variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" disabled={busy || !optional && !text.trim()}>{busy && <Spinner/>}{confirm}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}

// `back` is the button that gets the keyboard back, for one opened from a menu.
export function ConfirmDialog({title, description, confirm, keep = 'Keep it', variant = 'destructive', onConfirm, close, back}) {
  return <AlertDialog open onOpenChange={open => { if (!open) close() }}>
    <AlertDialogContent onCloseAutoFocus={e => { if (back) { e.preventDefault(); document.getElementById(back)?.focus() } }}>
      <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{keep}</AlertDialogCancel>
        <AlertDialogAction variant={variant} onClick={onConfirm}>{confirm}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
}
