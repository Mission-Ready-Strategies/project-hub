import {useState} from 'react'
import {Button} from '@/components/ui/button'
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog'
import {Field, FieldDescription, FieldGroup, FieldLabel} from '@/components/ui/field'
import {Input} from '@/components/ui/input'
import {Textarea} from '@/components/ui/textarea'
import {Spinner} from '@/components/ui/spinner'
import {Menu, Segmented} from '@/components/controls'
import {useReview} from '@/app/review'

const efforts = [['', 'Default'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra high'], ['max', 'Max']]

export function BriefDialog({brief, makers, queueOn, act, close}) {
  const {reviews} = useReview()
  const [value, setValue] = useState({agent: 'claude', title: '', body: '', model: '', effort: '', lane: '', asset: '', ...brief})
  const [busy, setBusy] = useState('')
  const patch = (key, next) => setValue(v => ({...v, [key]: next}))
  const maker = makers[value.agent]
  async function save(hold) {
    setBusy(hold ? 'hold' : 'queue')
    const done = hold ? 'Saved on hold' : queueOn ? 'In the queue' : 'In the queue. It starts when you turn the queue on.'
    if (await act({action: 'save', brief: {...value, hold}}, done)) close()
    else setBusy('')
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="sm:max-w-2xl" onInteractOutside={e => e.preventDefault()}>
      <form className="record-form flex min-h-0 min-w-0 flex-col gap-4" onSubmit={e => { e.preventDefault(); save(false) }}>
        <DialogHeader>
          <DialogTitle>{brief.id ? 'Edit brief' : 'New brief'}</DialogTitle>
          <DialogDescription>The agent also gets the project rules and every open note, so the brief only has to say what this piece of work is.</DialogDescription>
        </DialogHeader>
        <FieldGroup className="min-h-0 max-h-(--form-room) gap-5 overflow-y-auto px-0.5">
          <Field><FieldLabel htmlFor="brief-title">Title</FieldLabel>
            <Input id="brief-title" autoFocus={!brief.title} required maxLength={120} value={value.title} onChange={e => patch('title', e.target.value)}/></Field>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field><FieldLabel>Agent</FieldLabel>
              <Segmented label="Agent" full value={value.agent} onChange={agent => setValue(v => ({...v, agent, model: ''}))} items={Object.entries(makers).map(([id, m]) => [id, m.label])}/></Field>
            <Field><FieldLabel htmlFor="brief-model">Model</FieldLabel>
              <Input id="brief-model" maxLength={60} value={value.model} placeholder={maker.model || 'Default'} onChange={e => patch('model', e.target.value)}/></Field>
            <Field><FieldLabel htmlFor="brief-effort">Effort</FieldLabel>
              <Menu id="brief-effort" label="Effort" className="w-full" value={value.effort || 'default'} onChange={next => patch('effort', next === 'default' ? '' : next)}
                items={efforts.map(([id, label]) => [id || 'default', id ? label : 'Default' + (maker.effort ? ', ' + maker.effort : '')])}/></Field>
          </div>
          <Field><FieldLabel htmlFor="brief-body">What to do</FieldLabel>
            <Textarea id="brief-body" required rows={11} maxLength={60000} className="font-mono text-sm" value={value.body} onChange={e => patch('body', e.target.value)}/>
            <FieldDescription>Name the files to work in, what done looks like, and how to check it.</FieldDescription></Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field><FieldLabel htmlFor="brief-asset">About</FieldLabel>
              <Menu id="brief-asset" label="About" className="w-full" value={value.asset || 'none'} onChange={next => patch('asset', next === 'none' ? '' : next)}
                items={[['none', 'Nothing in review'], ...Object.entries(reviews).filter(([id]) => !id.includes('/')).map(([id, r]) => [id, r.name])]}/>
              <FieldDescription>It is marked In progress when the agent starts.</FieldDescription></Field>
            <Field><FieldLabel htmlFor="brief-lane">Lane</FieldLabel>
              <Input id="brief-lane" maxLength={60} value={value.lane} onChange={e => patch('lane', e.target.value)}/>
              <FieldDescription>Briefs in the same lane run one after another, so they never edit the same files at once.</FieldDescription></Field>
          </div>
        </FieldGroup>
        <DialogFooter className="shrink-0 flex-row flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" className="mr-auto" onClick={close}>Cancel</Button>
          <Button type="button" variant="outline" disabled={!!busy || !value.title.trim() || !value.body.trim()} onClick={() => save(true)}>{busy === 'hold' && <Spinner/>}Save on hold</Button>
          <Button type="submit" disabled={!!busy || !value.title.trim() || !value.body.trim()}>{busy === 'queue' && <Spinner/>}Add to the queue</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}
