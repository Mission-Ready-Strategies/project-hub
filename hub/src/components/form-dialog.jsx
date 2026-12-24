import {useState} from 'react'
import {Field, FieldDescription, FieldError, FieldLabel} from '@/components/ui/field'
import {Input} from '@/components/ui/input'
import {Textarea} from '@/components/ui/textarea'
import {Menu} from '@/components/controls'
import {DateField} from '@/components/date-field'
import {FormShell} from '@/components/form-shell'
import {useForm} from '@/hooks/use-form'

const trimmed = value => typeof value === 'string' ? value.trim() : value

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
// With an `item` it changes that one and `save` gets only what is different. `save` throws the reason when it was refused, and it stands
// above the buttons until the next try.
// `back` is the button that gets the keyboard back, for a dialog opened from a menu.
export function FormDialog({title, description, confirm, fields, item, start, save, close, back}) {
  const [first] = useState(() => Object.fromEntries(fields.map(f => [f.key, (item || start)?.[f.key] || f.items?.[0][0] || (f.empty ?? '')])))
  const form = useForm(first, [title, description, item?.id].filter(Boolean).join(' / ')), {value} = form, [problem, setProblem] = useState({})
  const asked = fields.filter(f => !f.when || f.when(value))

  async function submit() {
    const wrong = asked.filter(f => f.missing && !trimmed(value[f.key]).length)
    if (wrong.length) {
      setProblem(Object.fromEntries(wrong.map(f => [f.key, f.missing])))
      setTimeout(() => document.getElementById('edit-' + wrong[0].key)?.focus())
      return false
    }
    const sent = asked.filter(f => !item || f.key in form.changed)
    if (sent.length) await save(Object.fromEntries(sent.map(({key}) => [key, trimmed(value[key])])))
  }
  return <FormShell {...{form, title, description, confirm, close, back}} noValidate save={submit} names={Object.fromEntries(fields.map(f => [f.key, f.label.replace(' (optional)', '')]))}
    className="sm:max-w-lg" group="grid gap-4 sm:grid-cols-2">{asked.map(f => {
      const id = 'edit-' + f.key, wrong = problem[f.key]
      return <Field key={f.key} className={f.half ? undefined : 'sm:col-span-2'}><FieldLabel htmlFor={id}>{f.label}</FieldLabel>
        <Control field={f} value={value[f.key]} invalid={!!wrong} described={[f.help && id + '-help', wrong && id + '-problem'].filter(Boolean).join(' ')}
          change={next => { form.patch(f.key, next); setProblem(old => ({...old, [f.key]: ''})) }}/>
        {f.help && <FieldDescription id={id + '-help'} className="text-xs">{f.help}</FieldDescription>}
        <FieldError id={id + '-problem'} className="max-sm:p-0!">{wrong}</FieldError></Field>
    })}</FormShell>
}
