import {useState} from 'react'
import {CircleCheck, CircleDashed, Hand, Hourglass, Pencil, Plus, Trash2, Undo2} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {SelectionCheckbox} from '@/components/controls'
import {Fold} from '@/components/fold'
import {Grip, MoveButtons, MoveItems, useDrag} from '@/components/reorder'
import {Nothing} from '@/components/page'
import {RowAction, RowMenu} from '@/components/row-menu'
import {TextLink} from '@/components/text-link'
import {TrackerLines} from '@/features/work/tracker-lines'
import {formatDate, plural} from '@/lib/format'
import {cn} from '@/lib/utils'
import {CheckDialog, IncludeDialog, OutDialog} from './dialogs'
import {ForYou, OpenLink, pointed, Turn} from './items'
import {isIn, isPlanned} from './words'

function Check({check: c, checks, list, before, build, page, drag, move}) {
  const [edit, setEdit] = useState(false), scope = `${build.id}-${list}-${c.id}`, menu = scope + '-menu'
  return <li id={scope} className={cn('relative flex items-start gap-1 py-2', page.pointed === scope && pointed, drag.held === c.id && 'bg-muted')}>
    {drag.line(c)}
    {checks.length > 1 && <Grip {...drag.grip(c)}/>}
    {c.auto ? <span className={'flex size-8 shrink-0 items-center justify-center max-sm:size-11 ' + (c.done ? 'text-positive' : 'text-muted-foreground')}>{c.done ? <CircleCheck className="size-4" aria-hidden/> : <CircleDashed className="size-4" aria-hidden/>}<span className="sr-only">{c.done ? 'Done' : 'Not done yet'}</span></span>
      : <label className="flex size-8 shrink-0 cursor-pointer items-center justify-center max-sm:size-11"><SelectionCheckbox label={c.name + ', done'} checked={c.done} onCheckedChange={on => page.edit(build, list)({action: 'set', id: c.id, done: on}, on ? 'Done: ' + c.name : 'Open again: ' + c.name, menu)}/></label>}
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 py-1 max-sm:py-2.5">
      <div className="mr-auto min-w-0"><p className={'leading-snug wrap-anywhere ' + (c.done ? 'text-muted-foreground' : 'font-medium')}>{c.name}</p>
        {c.auto && <p className="mt-1 text-sm text-muted-foreground">{c.done ? 'It ticked itself.' : `Ticks itself once everything is in the build: ${build.items.filter(isIn).length} of ${build.total} so far.`}</p>}
        {c.who === 'you' && !c.done && (c.turn === 'you' ? <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"><span className="inline-flex items-center gap-1 font-medium"><Hand className="size-3.5 shrink-0 text-warning" aria-hidden/>Ready for you</span><OpenLink step={c}/></div>
          : <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground"><Hourglass className="mt-0.5 size-3.5 shrink-0" aria-hidden/><span className="min-w-0 wrap-anywhere">You do this later. Waiting: {c.waits}</span></p>)}</div>
      {!c.done && !c.auto && c.who === 'us' && <span className="text-sm text-muted-foreground"><Turn turn={c.turn}/></span>}
    </div>
    {checks.length > 1 && <MoveButtons items={checks} item={c} move={move} scope={scope}/>}
    <RowMenu id={menu} name={c.name}>
      {!c.auto && <RowAction icon={Pencil} onSelect={() => setEdit(true)}>Edit</RowAction>}
      <MoveItems items={checks} item={c} move={move} from={menu}/>
      <RowAction icon={Trash2} variant="destructive" onSelect={() => page.removeFrom(build, list)(c, checks)}>Delete</RowAction>
    </RowMenu>
    {edit && <CheckDialog item={c} build={build} before={before} save={fields => page.saveIn(build, list)({action: 'set', id: c.id, ...fields}, 'Saved', menu)} close={() => setEdit(false)} back={menu}/>}
  </li>
}
// The steps before it goes to testers (`checks`) or to everyone (`liveChecks`). `before` is where it goes then.
export function Checks({build, page, list, title, before, start, left, children}) {
  const checks = build[list], move = page.moveIn(build, list), drag = useDrag(checks, move), [adding, setAdding] = useState(false)
  const yours = checks.filter(c => !c.done && c.turn === 'you').length
  return <Fold folds={page.folds} id={`${build.id}-${list}`} start={start ?? yours > 0} title={title} className="mt-5" facts={[left ? left + ' left' : checks.length ? 'all done' : 'no steps yet', yours > 0 && <ForYou n={yours}/>]}>
    {checks.length ? <ol ref={drag.list} aria-label={`${title}, ${build.name}`} className="divide-y">{checks.map(c => <Check key={c.id} {...{check: c, checks, list, before, build, page, drag, move}}/>)}</ol> : <Nothing>No steps yet.</Nothing>}
    <Button id={`${build.id}-${list}-add`} size="sm" variant="outline" className="mt-3 max-sm:h-11" onClick={() => setAdding(true)}><Plus/>Add step<span className="sr-only"> before {build.name} goes to {before}</span></Button>
    {children}
    {adding && <CheckDialog build={build} before={before} close={() => setAdding(false)} save={fields => page.saveIn(build, list)({action: 'add', ...fields}, 'Added')}/>}</Fold>
}
// Sent out without waiting for testers, it takes along what they have now, so what is left on that is left here too.
export const Along = ({build, names}) => build.number > 1 ? <p className="mt-3 text-sm text-muted-foreground">What is on {names.test} by then and not on {names.live} yet goes there with it.</p>
  : build.along.length > 0 && <div className="mt-3 text-sm"><p>Goes there with it: {build.along.map((b, n) => <span key={b.id}>{n > 0 && ', '}<TextLink href={'/planned-builds/' + b.id} className="font-medium">{b.name}</TextLink></span>)}</p>
    {build.along.filter(b => b.checks.length).map(b => <div key={b.id} className="mt-2"><p className="text-muted-foreground">Still left on {b.name}:</p>
      <ul className="mt-1 space-y-1">{b.checks.map(c => <li key={c.id} className="flex flex-wrap items-center gap-x-3"><span className="min-w-0 wrap-anywhere">{c.name}</span>{c.turn === 'you' ? <ForYou n="" word="Ready for you"/> : c.waits && <span className="text-muted-foreground">Waiting: {c.waits}</span>}</li>)}</ul></div>)}</div>

// Publishing comes after everything else, so it stands alone and says what is still in the way.
export const Publish = ({build, on, names, ask}) => { const where = 'to ' + names[on]
  return build.publish === on ? <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-muted px-3 py-2">
    <p className="mr-auto flex min-w-0 items-start gap-1.5"><Hand className="mt-1 size-3.5 shrink-0 text-warning" aria-hidden/><span><span className="font-medium">Your turn: publish it {where}.</span> Then say here which version it became.</span></p>
    <Button id={`${build.id}-publish-${on}`} size="sm" className="max-sm:h-11" onClick={() => ask('publish-' + on)}>I published it {where}<span className="sr-only">: {build.name}</span></Button></div>
    : <p className="mt-4 text-muted-foreground">Then: you publish it {where}. <span className="text-sm">{!build.total ? 'The list is still empty.' : on === 'live' && isPlanned(build) ? `It goes to ${names.test} first.` : plural(build.left, 'thing') + ' left before that.'}</span></p>
}

function Left({entry: o, build, page}) {
  const [ask, setAsk] = useState(''), menu = build.id + '-out-' + o.id + '-menu', row = build.id + '-out-' + o.id, close = () => setAsk(''), save = page.saveIn(build, 'out')
  const include = send => fields => send(build, 'out')({action: 'include', id: o.id, ...fields}, 'In the list: ' + o.name, build.id + '-out-add')
  return <li id={row} className={cn('flex items-start gap-1 py-2', page.pointed === row && pointed)}>
    <div className="min-w-0 flex-1 py-1"><p className="leading-snug wrap-anywhere"><span className="font-medium">{o.name}</span></p>
      <p className="mt-0.5 text-sm text-muted-foreground wrap-anywhere">Plan: <span className="text-foreground">{o.goes}</span></p>{o.why && <p className="mt-0.5 text-sm text-muted-foreground wrap-anywhere">Why: <span className="text-foreground">{o.why}</span></p>}<TrackerLines items={o.tracker} of={o.name}/></div>
    <RowMenu id={menu} name={o.name}>
      {!o.moved && <RowAction icon={Pencil} onSelect={() => setAsk('edit')}>Edit</RowAction>}
      {!o.moved && <RowAction icon={Undo2} onSelect={() => build.lock ? setAsk('include') : include(page.edit)()}>Put it in this build</RowAction>}
      <RowAction icon={Trash2} variant="destructive" onSelect={() => page.removeFrom(build, 'out')(o, build.out)}>Delete</RowAction>
    </RowMenu>
    {ask === 'edit' && <OutDialog item={o} build={build} save={fields => save({action: 'set', id: o.id, ...fields}, 'Saved', menu)} close={close} back={menu}/>}
    {ask === 'include' && <IncludeDialog item={o} build={build} save={include(page.saveIn)} close={close} back={menu}/>}
  </li>
}
export function LeftOut({build, page}) {
  const [adding, setAdding] = useState(false)
  return <Fold folds={page.folds} id={build.id + '-out'} title="Not in this build" facts={[build.out.length || 'nothing left out']} className="mt-5">
    {build.out.length ? <ul className="divide-y">{build.out.map(o => <Left key={o.id} entry={o} build={build} page={page}/>)}</ul> : <Nothing>Nothing was left out on purpose.</Nothing>}
    <Button id={build.id + '-out-add'} size="sm" variant="outline" className="mt-3 max-sm:h-11" onClick={() => setAdding(true)}><Plus/>Add something left out<span className="sr-only"> of {build.name}</span></Button>
    {adding && <OutDialog build={build} close={() => setAdding(false)} save={fields => page.saveIn(build, 'out')({action: 'add', ...fields}, 'Added')}/>}</Fold>
}

const happened = {locked: () => 'The list was locked', unlocked: () => 'The list was unlocked', added: h => 'Added later: ' + h.name, renamed: h => `Renamed: ${h.name}, now ${h.to}`, moved: h => `Moved to ${h.to}: ${h.name}`, 'left-out': h => `Taken out: ${h.name}. Plan: ${h.to}`, merged: h => `Merged in: ${h.name}`}
export const History = ({build, folds}) => build.history.length > 0 && <Fold folds={folds} id={build.id + '-history'} title="Changes to the list" facts={[build.history.length]} className="mt-5">
  <ol className="divide-y">{build.history.map((h, n) => <li key={n} className="py-2 text-sm wrap-anywhere"><p>{happened[h.what](h)}</p><p className="mt-0.5 text-muted-foreground">{formatDate(h.at)}{h.why && ': ' + h.why}</p></li>)}</ol></Fold>
