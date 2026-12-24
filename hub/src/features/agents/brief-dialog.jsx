import {useRef} from 'react'
import {Menu, Segmented} from '@/components/controls'
import {FormShell, MoreFields, orReason} from '@/components/form-shell'
import {Field, FieldDescription, FieldLabel} from '@/components/ui/field'
import {Input} from '@/components/ui/input'
import {Textarea} from '@/components/ui/textarea'
import {useReview} from '@/app/review'
import {saveOnto, useForm} from '@/hooks/use-form'
import {getJson} from '@/lib/api'

const efforts = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'Extra high'], ['max', 'Max']]
const models = {claude: [['opus', 'Opus'], ['sonnet', 'Sonnet'], ['haiku', 'Haiku']], chatgpt: [['gpt-6.3-astra', 'Astra']]}
const wordOf = (list, id) => list.find(([known]) => known === id)?.[1] || id
const names = {title: 'the title', body: 'what to do', agent: 'the agent', model: 'the model', effort: 'the effort', asset: 'the model or screen', lane: 'whose turn it is'}
// Only what a person writes. The rest of an agent changes by itself while it is open here.
const written = brief => ({...Object.fromEntries(Object.keys(names).map(key => [key, brief[key] || ''])), title: brief.title || brief.name || '', agent: brief.agent || 'claude'})
// The first line with words in it, cut between two words.
function firstLine(body) {
  const line = body.split('\n').map(l => l.replace(/^[#*>\s-]+/, '').trim()).find(Boolean) || ''
  return line.length <= 80 ? line : line.slice(0, 80).replace(/\s+\S*$/, '')
}

export function BriefDialog({brief, makers, queueOn, act, close}) {
  const {reviews} = useReview()
  const form = useForm(written(brief), 'agent/' + (brief.id || 'new ' + (brief.asset || ''))), {value, patch} = form, revision = useRef(brief.revision)
  const maker = makers[value.agent], known = models[value.agent] || [], own = value.model && !known.some(([id]) => id === value.model)
  const usualModel = maker.model && wordOf(known, maker.model), usualEffort = maker.effort && wordOf(efforts, maker.effort)
  const usual = word => 'Usual' + (word ? ' (' + word + ')' : '')
  const save = hold => {
    const done = hold ? 'Saved. It waits for you to start it.' : queueOn ? 'It starts when there is room' : 'Saved. It starts when you press Resume.'
    return saveOnto(form, {revision, names, send: (value, revision) => orReason(act({action: 'save', brief: {...value, title: value.title.trim() || firstLine(value.body), id: brief.id, revision, made: form.made, hold}}, done)), newest: async () => {
      if (!brief.id) return null
      const now = (await getJson('/api/agents')).agents.find(a => a.source === 'brief' && a.id === brief.id)
      return {record: now && written(now), revision: now?.revision}
    }})
  }
  const says = (key, value) => key === 'agent' ? makers[value]?.label : key === 'effort' ? wordOf(efforts, value) : key === 'model' ? wordOf(Object.values(models).flat(), value) : key === 'asset' ? reviews[value]?.name || value : value
  const list = Object.entries(reviews).filter(([id]) => !id.includes('/')).map(([id, r]) => [id, r.name])
  return <FormShell form={form} title={brief.id ? 'Edit the task' : 'Start an agent'} names={names} says={says} confirm="Start" save={() => save(false)} second={{label: 'Save for later', save: () => save(true)}}
    ready={!!value.body.trim()} close={close} className="sm:max-w-2xl" description="The agent also gets the project rules and every open note, so say only what this piece of work is.">
    <Field><FieldLabel htmlFor="brief-body">What to do</FieldLabel>
      <Textarea id="brief-body" autoFocus={!brief.body} required rows={9} maxLength={60000} className="max-h-(--text-room) min-h-48 text-sm" value={value.body} onChange={e => patch('body', e.target.value)}/>
      <FieldDescription>Name the files to work in, what done looks like, and how to check it.</FieldDescription></Field>
    <Field><FieldLabel htmlFor="brief-title">Title</FieldLabel>
      <Input id="brief-title" maxLength={120} value={value.title} placeholder={firstLine(value.body) || 'The first line, if you leave it empty'} onChange={e => patch('title', e.target.value)}/></Field>
    <MoreFields facts={[maker.label, wordOf(known, value.model || maker.model), value.effort || maker.effort ? wordOf(efforts, value.effort || maker.effort).toLowerCase() + ' effort' : '', value.asset && reviews[value.asset]?.name, value.lane && 'takes turns with ' + value.lane]}>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field><FieldLabel>Agent</FieldLabel>
          <Segmented label="Agent" full value={value.agent} onChange={agent => form.set(v => ({...v, agent, model: ''}))} items={Object.entries(makers).map(([id, m]) => [id, m.label])}/></Field>
        <Field><FieldLabel htmlFor="brief-model">Model</FieldLabel>
          <Menu id="brief-model" label="Model" className="w-full" value={value.model || 'usual'} onChange={next => patch('model', next === 'usual' ? '' : next)}
            items={[['usual', usual(usualModel)], ...known, ...own ? [[value.model, value.model]] : []]}/></Field>
        <Field><FieldLabel htmlFor="brief-effort">Effort</FieldLabel>
          <Menu id="brief-effort" label="Effort" className="w-full" value={value.effort || 'usual'} onChange={next => patch('effort', next === 'usual' ? '' : next)} items={[['usual', usual(usualEffort && usualEffort.toLowerCase())], ...efforts]}/></Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field><FieldLabel htmlFor="brief-asset">For which model or screen</FieldLabel>
          <Menu id="brief-asset" label="For which model or screen" className="w-full" value={value.asset || 'none'} onChange={next => patch('asset', next === 'none' ? '' : next)} items={[['none', 'None'], ...list]}/>
          <FieldDescription>It is marked In progress when the agent starts.</FieldDescription></Field>
        <Field><FieldLabel htmlFor="brief-lane">Take turns with</FieldLabel>
          <Input id="brief-lane" maxLength={60} value={value.lane} onChange={e => patch('lane', e.target.value)}/>
          <FieldDescription>Agents with the same word here run one after another, so they never edit the same files at once.</FieldDescription></Field>
      </div>
    </MoreFields>
  </FormShell>
}
