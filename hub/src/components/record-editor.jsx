import {useRef} from 'react'
import {go} from '@/app/go'
import {useReview} from '@/app/review'
import {Menu} from '@/components/controls'
import {DateField} from '@/components/date-field'
import {FormShell, MoreFields} from '@/components/form-shell'
import {StatusMark, statusWord} from '@/components/status-mark'
import {TextLink} from '@/components/text-link'
import {addressOf} from '@/features/documents/shelves'
import {Field, FieldLabel} from '@/components/ui/field'
import {Input} from '@/components/ui/input'
import {Textarea} from '@/components/ui/textarea'
import {waitsFields, withStatus} from '@/features/work/waits-fields'
import {saveOnto, useForm} from '@/hooks/use-form'
import {getJson} from '@/lib/api'
import {formatDate} from '@/lib/format'

export const itemKinds = ['Task', 'Issue', 'Playtest', 'Goal', 'Milestone']
export const itemStatuses = ['Queued', 'In progress', 'Blocked', 'Done']
const none = 'none', nouns = {documents: 'document'}
const names = {title: 'the title', status: 'the status', area: 'the area', owner: 'the owner', due: 'the due date', notes: 'the details', parent: 'where it belongs', markdown: 'the text', waitsFor: 'who it waits for', step: 'the step', link: 'the link'}
// Who it waits for, the step and the link are one answer: server/task-fields.mjs.
const together = ['waitsFor', 'step', 'link']

function slugOf(title) {
  return title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'document'
}

export function RecordEditor({spec, data, commit, close}) {
  const {collection, record} = spec, {statusFromWork, waiters, reviewer} = useReview(), isText = collection === 'documents'
  const form = useForm(record, [collection, record.id || ['new', record.kind, record.parent].filter(Boolean).join(' ')].join('/'))
  const {value, set: setValue, patch} = form, revision = useRef(spec.revision)
  const noun = isText ? nouns.documents : (value.kind || 'item').toLowerCase()
  const parentKind = value.kind === 'Milestone' ? 'Goal' : 'Milestone', isTask = !isText && !['Goal', 'Milestone'].includes(value.kind)

  // The newest of it, for when somebody else saved in between.
  async function newest() {
    const now = await getJson('/api/project'), found = now[collection].find(r => r.id === record.id)
    return {record: record.id ? found : record, revision: found?.revision}
  }
  async function save() {
    if (record.id && !form.dirty) return
    const updated = await saveOnto(form, {revision, names, together, newest, send: (value, revision) => commit({collection, record: value, revision, made: form.made})})
    if (isText && !record.id) {
      const doc = updated.documents.find(d => d.id === slugOf(form.latest().value.title || ''))
      form.forget()
      if (doc) go('/documents/' + doc.id)
    }
  }
  async function remove() {
    try { await commit({collection, record: {id: record.id}, revision: revision.current, remove: true}) } catch (e) {
      const next = await newest().catch(() => null)
      if (!next || next.record && next.revision === revision.current) throw e
      // Somebody else deleted it already.
      if (!next.record) return
      revision.current = next.revision
      form.onto(next.record, together)
      throw Error('Somebody else changed it meanwhile. Look at it again before you delete it.')
    }
  }

  const says = (key, value) => key === 'parent' ? data.items.find(r => r.id === value)?.title : key === 'status' ? statusWord(value) : key === 'due' ? value && formatDate(value) : value
  const text = (key, label, props = {}) => <Field>
    <FieldLabel htmlFor={'f-' + key}>{label}</FieldLabel>
    <Input name={key} id={'f-' + key} value={value[key] ?? ''} maxLength={180} onChange={e => patch(key, e.target.value)} {...props}/>
  </Field>
  const choice = (key, label, options, onChange = next => patch(key, next)) => <Field>
    <FieldLabel htmlFor={'f-' + key}>{label}</FieldLabel>
    <Menu id={'f-' + key} label={label} value={value[key] || none} onChange={onChange} className="w-full"
      items={options.map(o => Array.isArray(o) ? o : [o, o])}/>
  </Field>
  const area = (key, label, props = {}) => <Field>
    <FieldLabel htmlFor={'f-' + key}>{label}</FieldLabel>
    <Textarea name={key} id={'f-' + key} className="max-h-(--text-room) min-h-24!" rows={4} value={value[key] || ''} maxLength={12000} onChange={e => patch(key, e.target.value)} {...props}/>
  </Field>
  const status = statusFromWork && !isTask
    ? <Field><FieldLabel asChild><span>Status</span></FieldLabel><p className="flex min-h-9 items-center gap-3 text-sm"><StatusMark value={value.status}/><span className="text-muted-foreground">Follows the work in it</span></p></Field>
    : choice('status', 'Status', itemStatuses.map(s => [s, statusWord(s)]), next => setValue(v => withStatus(v, next, form.first)))
  // The documents this came of.
  const found = value.id && !isText ? data.documents.filter(d => d.tasks?.includes(value.id)) : []
  // A new one has not begun, so its status is one of the things nobody has to look at.
  const seldom = [value.area, value.owner, value.due && 'due ' + formatDate(value.due), !value.id && isTask && value.status !== 'Queued' && statusWord(value.status)].filter(Boolean)

  return <FormShell form={form} title={(value.id ? 'Edit ' : 'New ') + noun} names={names} says={says} confirm="Save" save={save} close={close}
    className={isText ? 'sm:max-w-3xl' : 'sm:max-w-xl'} style={isText ? {'--text-room': 'max(5rem, min(70dvh, calc(var(--visible-height, 100dvh) - 13rem)))'} : undefined}
    remove={value.id && !isText ? {title: 'Delete this ' + noun + '?', description: 'It leaves the tracker. This cannot be undone.', run: remove} : undefined}>
    {isText ? <>
      {!value.id && text('title', 'Document name', {autoFocus: true, required: true, maxLength: 72})}
      {area('markdown', 'Text', {rows: 16, maxLength: 400000, className: 'max-h-(--text-room) min-h-(--text-room) font-mono text-xs leading-relaxed'})}
    </> : <>
      {text('title', 'Title', {required: true, autoFocus: true})}
      {area('notes', 'Details')}
      {found.length > 0 && <Field><FieldLabel asChild><span>Where it comes from</span></FieldLabel>
        <ul>{found.map(d => <li key={d.id}><TextLink href={addressOf(d.id)} onClick={close} className="text-info">{d.title}</TextLink></li>)}</ul></Field>}
      {value.id && status}
      {waitsFields({value, setValue, record: form.first, text, choice, waiters, reviewer})}
      {value.kind !== 'Goal' && choice('parent', parentKind, [[none, 'None'], ...data.items.filter(r => r.kind === parentKind).map(r => [r.id, r.title])],
        parent => patch('parent', parent === none ? '' : parent))}
      <MoreFields facts={seldom.length ? seldom : ['area, owner', !value.id && isTask && 'status', 'due date']}>
        <div className="grid gap-5 sm:grid-cols-2">{text('area', 'Area')}{text('owner', 'Owner')}{!value.id && isTask && status}
          <Field><FieldLabel htmlFor="f-due">Due</FieldLabel><DateField id="f-due" value={value.due || ''} onChange={next => patch('due', next)} clearable/></Field></div>
      </MoreFields>
    </>}
  </FormShell>
}
