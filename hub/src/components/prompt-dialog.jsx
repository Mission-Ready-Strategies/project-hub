import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from '@/components/ui/alert-dialog'
import {Field, FieldLabel} from '@/components/ui/field'
import {Textarea} from '@/components/ui/textarea'
import {useForm} from '@/hooks/use-form'
import {FormShell, orReason, useOpener} from './form-shell'

// One question with one answer. onSubmit resolves to something truthy when it worked. `draft` names what it is about,
// so the answer is still there after a reload.
export function PromptDialog({title, description, label, initial = '', optional, confirm, onSubmit, close, draft}) {
  const form = useForm({text: initial}, draft), {text} = form.value
  return <FormShell form={form} title={title} description={description} names={{text: 'it'}} confirm={confirm} ready={!!optional || !!text.trim()} close={close} className="sm:max-w-lg"
    save={() => orReason(onSubmit(form.latest().value.text.trim()))}>
    <Field>
      <FieldLabel htmlFor="prompt-text">{label}</FieldLabel>
      <Textarea id="prompt-text" autoFocus rows={4} className="max-h-(--text-room) min-h-24!" maxLength={4000} value={text} onChange={e => form.patch('text', e.target.value)}/>
    </Field>
  </FormShell>
}

// `back` is the button that gets the keyboard back, for one opened from a menu.
export function ConfirmDialog({title, description, confirm, keep = 'Keep it', variant = 'destructive', onConfirm, close, back}) {
  const giveBack = useOpener(back)
  return <AlertDialog open onOpenChange={open => { if (!open) close() }}>
    <AlertDialogContent onCloseAutoFocus={giveBack}>
      <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel className="max-sm:h-11">{keep}</AlertDialogCancel>
        <AlertDialogAction variant={variant} className="max-sm:h-11" onClick={onConfirm}>{confirm}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
}
