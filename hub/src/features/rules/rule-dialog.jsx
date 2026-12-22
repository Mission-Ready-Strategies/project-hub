import {useState} from 'react'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog'
import {Field, FieldError, FieldGroup, FieldLabel} from '@/components/ui/field'
import {Input} from '@/components/ui/input'
import {Textarea} from '@/components/ui/textarea'
import {Spinner} from '@/components/ui/spinner'
import {postJson} from '@/lib/api'

export function RuleDialog({rule = {}, groups = [], revision, onSaved, close}) {
  const [value, setValue] = useState({title: '', group: groups[0] || 'General', body: '', from: '', ...rule})
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const patch = key => e => setValue(v => ({...v, [key]: e.target.value}))
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const next = await postJson('/api/rules', {rule: value, revision})
      toast.success(rule.number ? 'Rule saved' : 'Saved as R' + Math.max(...next.rules.map(r => r.number)))
      onSaved?.(next)
      close()
    } catch (e) { setError(e.message); setBusy(false) }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="sm:max-w-xl" onInteractOutside={e => e.preventDefault()}>
      <form className="record-form flex min-h-0 min-w-0 flex-col gap-4" onSubmit={submit}>
        <DialogHeader>
          <DialogTitle>{rule.number ? 'Edit rule R' + rule.number : 'New rule'}</DialogTitle>
          <DialogDescription>Every agent reads the rules before it starts, so write it as something to do.</DialogDescription>
        </DialogHeader>
        <FieldGroup className="min-h-0 max-h-96 gap-5 overflow-y-auto px-0.5">
          <Field><FieldLabel htmlFor="rule-title">Rule</FieldLabel>
            <Input id="rule-title" autoFocus required maxLength={140} value={value.title} onChange={patch('title')} placeholder="Check every edge where two parts meet"/></Field>
          <Field><FieldLabel htmlFor="rule-body">What to do, and how to check it</FieldLabel>
            <Textarea id="rule-body" required rows={5} maxLength={4000} value={value.body} onChange={patch('body')}/></Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field><FieldLabel htmlFor="rule-group">Group</FieldLabel>
              <Input id="rule-group" list="rule-groups" maxLength={60} value={value.group} onChange={patch('group')}/>
              <datalist id="rule-groups">{groups.map(g => <option key={g} value={g}/>)}</datalist></Field>
            <Field><FieldLabel htmlFor="rule-from">Where it came from</FieldLabel>
              <Input id="rule-from" maxLength={160} value={value.from} onChange={patch('from')}/></Field>
          </div>
        </FieldGroup>
        {error && <FieldError role="alert">{error}</FieldError>}
        <DialogFooter className="shrink-0 flex-row justify-end gap-2">
          <Button type="button" variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" disabled={busy || !value.title.trim() || !value.body.trim()}>{busy && <Spinner/>}Save rule</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}
