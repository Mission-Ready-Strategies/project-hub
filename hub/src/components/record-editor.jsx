import {useState} from 'react'
import {Trash2} from 'lucide-react'
import {go} from '@/app/navigate'
import {Button} from '@/components/ui/button'
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog'
import {AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from '@/components/ui/alert-dialog'
import {Field, FieldError, FieldGroup, FieldLabel} from '@/components/ui/field'
import {Input} from '@/components/ui/input'
import {Textarea} from '@/components/ui/textarea'
import {Menu} from '@/components/controls'
import {Spinner} from '@/components/ui/spinner'
import {DateField} from '@/components/date-field'

export const itemKinds = ['Task', 'Issue', 'Playtest', 'Goal', 'Milestone']
export const itemStatuses = ['Queued', 'In progress', 'Blocked', 'Done']
const none = 'none'
const nouns = {documents: 'document'}

function slugOf(title) {
  return title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'document'
}

export function RecordEditor({spec, data, commit, close}) {
  const {collection, record} = spec
  // Search and a menu are gone by the time this closes, so their button gets the keyboard back.
  const [opener] = useState(() => {
    const from = document.activeElement, menu = from?.closest('[role="menu"][aria-labelledby]')
    return from?.closest('[cmdk-root]') ? document.querySelector('button[aria-label="Search the hub"]:not([inert] *)')
      : menu ? document.getElementById(menu.getAttribute('aria-labelledby')) : from
  })
  const [value, setValue] = useState(record)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(null)
  const patch = (key, next) => setValue(v => ({...v, [key]: next}))
  const dirty = JSON.stringify(record) !== JSON.stringify(value)
  const noun = collection === 'items' ? (value.kind || 'item').toLowerCase() : nouns[collection]
  const parentKind = value.kind === 'Milestone' ? 'Goal' : 'Milestone'

  async function save(remove = false) {
    setBusy(true)
    setError('')
    try {
      const updated = await commit({collection, record: value, revision: spec.revision, remove})
      if (collection === 'documents' && !record.id) {
        const doc = updated.documents.find(d => d.id === slugOf(value.title || ''))
        if (doc) go('/documents/' + doc.id)
      }
      close()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  const dismiss = () => {
    if (busy) return
    if (dirty) setAsk('discard')
    else close()
  }

  const text = (key, label, props = {}) => <Field>
    <FieldLabel htmlFor={'f-' + key}>{label}</FieldLabel>
    <Input name={key} id={'f-' + key} value={value[key] ?? ''} maxLength={180} onChange={e => patch(key, e.target.value)} {...props}/>
  </Field>
  const choice = (key, label, options, onChange = next => patch(key, next)) => <Field>
    <FieldLabel htmlFor={'f-' + key}>{label}</FieldLabel>
    <Menu id={'f-'+key} label={label} value={value[key] || none} onChange={onChange} className="w-full"
      items={options.map(o => Array.isArray(o) ? o : [o,o])}/>
  </Field>
  const area = (key, label, rows = 4, props = {}) => <Field>
    <FieldLabel htmlFor={'f-' + key}>{label}</FieldLabel>
    <Textarea name={key} id={'f-' + key} rows={rows} value={value[key] || ''} maxLength={key === 'markdown' ? 400000 : 12000} onChange={e => patch(key, e.target.value)} {...props}/>
  </Field>
  const date = (key, label) => <Field>
    <FieldLabel htmlFor={'f-' + key}>{label}</FieldLabel>
    <DateField id={'f-' + key} value={value[key] || ''} onChange={next => patch(key, next)} clearable/>
  </Field>

  return <>
    <Dialog open onOpenChange={open => {if (!open) dismiss()}}>
      <DialogContent onCloseAutoFocus={event => {event.preventDefault(); (opener?.isConnected ? opener : document.getElementById(opener?.id))?.focus({preventScroll:true})}} className={collection === 'documents' ? 'sm:max-w-3xl' : 'sm:max-w-xl'} onInteractOutside={e => {if (dirty) e.preventDefault()}}>
        <form aria-label={(value.id ? 'Edit ' : 'New ') + noun} aria-describedby={error ? 'save-error' : undefined} className="record-form flex min-h-0 min-w-0 flex-col gap-4" onSubmit={e => {e.preventDefault(); save()}}>
          <DialogHeader>
            <DialogTitle>{(value.id ? 'Edit ' : 'New ') + noun}</DialogTitle>
            <DialogDescription className="sr-only">Changes save to the files in Planning.</DialogDescription>
          </DialogHeader>
          <FieldGroup className="min-h-0 max-h-96 gap-5 overflow-y-auto px-0.5">
            {collection === 'items' && <>
              {text('title', 'Title', {required: true, autoFocus: true})}
              <div className="grid gap-5 sm:grid-cols-2">
                {!value.id
                  ? choice('kind', 'Type', itemKinds, kind => setValue(v => ({...v, kind, parent: ''})))
                  : text('area', 'Area')}
                {choice('status', 'Status', itemStatuses)}
              </div>
              {value.kind !== 'Goal' && choice('parent', parentKind, [[none, 'None'], ...data.items.filter(r => r.kind === parentKind).map(r => [r.id, r.title])],
                parent => patch('parent', parent === none ? '' : parent))}
              {!value.id && text('area', 'Area')}
              <div className="grid gap-5 sm:grid-cols-2">{text('owner', 'Owner')}{date('due', 'Target date')}</div>
              {area('notes', 'Notes')}
            </>}
            {collection === 'documents' && <>
              {!value.id && text('title', 'Document name', {autoFocus: true, required: true, maxLength: 72})}
              {area('markdown', 'Markdown', 16, {className: 'font-mono text-xs leading-relaxed'})}
            </>}
          </FieldGroup>
          {error && <FieldError id="save-error" role="alert">{error}</FieldError>}
          <DialogFooter className="shrink-0 flex-row justify-end gap-2">
            {value.id && collection !== 'documents' && <Button type="button" variant="ghost" className="mr-auto text-destructive hover:text-destructive" disabled={busy} onClick={() => setAsk('delete')}><Trash2/>Delete</Button>}
            <Button type="button" variant="outline" onClick={dismiss}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy && <Spinner/>}{busy ? 'Saving' : 'Save'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <AlertDialog open={!!ask} onOpenChange={open => {if (!open) setAsk(null)}}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{ask === 'delete' ? 'Delete this ' + noun + '?' : 'Discard your changes?'}</AlertDialogTitle>
          <AlertDialogDescription>{ask === 'delete' ? 'It is removed from the planning file. This cannot be undone here.' : 'Your edits to this ' + noun + ' have not been saved.'}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{ask === 'delete' ? 'Keep it' : 'Keep editing'}</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={() => ask === 'delete' ? save(true) : close()}>{ask === 'delete' ? 'Delete' : 'Discard'}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>
}
