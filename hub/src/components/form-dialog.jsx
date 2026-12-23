import {useState} from 'react'
import {Button} from '@/components/ui/button'
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog'
import {Field, FieldDescription, FieldError, FieldGroup, FieldLabel} from '@/components/ui/field'
import {Input} from '@/components/ui/input'
import {Spinner} from '@/components/ui/spinner'
import {Textarea} from '@/components/ui/textarea'
import {Menu} from '@/components/controls'
import {DateField} from '@/components/date-field'

const trimmed = value => typeof value === 'string' ? value.trim() : value
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function Control({field: f, value, change, described, invalid}) {
  const id = 'edit-' + f.key
  if (f.control) return <f.control id={id} label={f.label} value={value} change={change}/>
  if (f.items) return <Menu id={id} label={f.label} value={value} onChange={change} items={f.items} className="w-full text-sm data-[size=sm]:h-9 max-sm:data-[size=sm]:h-11"/>
  if (f.type === 'date') return <DateField id={id} value={value} onChange={change} clearable={!f.missing}/>
  const Box = f.rows ? Textarea : Input
  return <Box id={id} value={value} onChange={e => change(e.target.value)} rows={f.rows} maxLength={f.max} aria-required={!!f.missing || undefined}
    aria-invalid={invalid || undefined} aria-describedby={described || undefined}/>
}

// A few questions in a dialog. A field: key, label, and what it needs of `items` (a menu), `rows` (longer text), `type`, `max`,
// `control` (one of its own, with `empty` for what it starts as), `help`, `half` (beside the next one), `missing` (what to say when
// it is empty) and `when` (only asked if the answers so far say so).
// With an `item` it changes that one and `save` gets only what is different. `save` throws the reason when it was refused, and it stands here
// until something is changed or it is tried again.
// `back` is the button that gets the keyboard back, for a dialog opened from a menu.
export function FormDialog({title, description, confirm, fields, item, start, save, close, back}) {
  const [opener] = useState(() => document.activeElement)
  const [first] = useState(() => Object.fromEntries(fields.map(f => [f.key, (item || start)?.[f.key] || f.items?.[0][0] || (f.empty ?? '')])))
  const [form, setForm] = useState(first), [problem, setProblem] = useState({}), [busy, setBusy] = useState(false), [refused, setRefused] = useState('')
  const asked = fields.filter(f => !f.when || f.when(form)), unsaved = fields.some(f => !same(form[f.key], first[f.key]))

  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const wrong = asked.filter(f => f.missing && !trimmed(form[f.key]))
    if (wrong.length) {
      setProblem(Object.fromEntries(wrong.map(f => [f.key, f.missing])))
      return document.getElementById('edit-' + wrong[0].key).focus()
    }
    const sent = asked.filter(f => !item || !same(form[f.key], first[f.key]))
    if (!sent.length) return close()
    setBusy(true)
    setRefused('')
    try {
      await save(Object.fromEntries(sent.map(({key}) => [key, trimmed(form[key])])))
      close()
    } catch (e) {
      setRefused(e.message)
      setBusy(false)
    }
  }
  const giveBack = e => { e.preventDefault(); (back ? document.getElementById(back) : opener)?.focus() }
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="sm:max-w-lg" onCloseAutoFocus={giveBack} onInteractOutside={e => { if (unsaved) e.preventDefault() }}>
      <form className="record-form flex min-h-0 min-w-0 flex-col gap-4" onSubmit={submit} noValidate>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription className="max-sm:sr-only">{description}</DialogDescription></DialogHeader>
        <FieldGroup className="grid min-h-0 gap-4 overflow-y-auto p-0.5 sm:grid-cols-2">{asked.map(f => {
          const id = 'edit-' + f.key, wrong = problem[f.key]
          return <Field key={f.key} className={f.half ? undefined : 'sm:col-span-2'}><FieldLabel htmlFor={id}>{f.label}</FieldLabel>
            <Control field={f} value={form[f.key]} invalid={!!wrong} described={[f.help && id + '-help', wrong && id + '-problem'].filter(Boolean).join(' ')}
              change={value => { setForm(old => ({...old, [f.key]: value})); setProblem(old => ({...old, [f.key]: ''})); setRefused('') }}/>
            {f.help && <FieldDescription id={id + '-help'} className="text-xs">{f.help}</FieldDescription>}
            <FieldError id={id + '-problem'} className="max-sm:p-0!">{wrong}</FieldError></Field>
        })}</FieldGroup>
        <FieldError className="wrap-anywhere">{refused}</FieldError>
        <DialogFooter className="shrink-0 flex-row justify-end gap-2">
          <Button type="button" variant="outline" className="max-sm:h-11" onClick={close}>Cancel</Button>
          <Button type="submit" className="aria-disabled:opacity-50 max-sm:h-11" aria-disabled={busy}>{busy && <Spinner/>}{confirm}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}
