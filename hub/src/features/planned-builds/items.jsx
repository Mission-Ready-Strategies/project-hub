import {useState} from 'react'
import {Hand, LogOut, MessageSquareText, Pencil, Plus, Trash2, TriangleAlert} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Menu} from '@/components/controls'
import {Facts} from '@/components/facts'
import {Fold} from '@/components/fold'
import {Grip, MoveButtons, MoveItems, useDrag} from '@/components/reorder'
import {Nothing} from '@/components/page'
import {RowAction, RowMenu} from '@/components/row-menu'
import {StatusMark} from '@/components/status-mark'
import {TextLink} from '@/components/text-link'
import {TrackerLines} from '@/features/work/tracker-lines'
import {formatDate} from '@/lib/format'
import {cn} from '@/lib/utils'
import {BlockedDialog, DropDialog, ItemDialog, LineDialog} from './dialogs'
import {isIn, opens, progress, stagesFor, stageStatuses, stageWord} from './words'

// The owner's turn stands out: there is something to open and only they can do it.
export const Turn = ({turn}) => turn === 'you' ? <span className="inline-flex items-center gap-1 font-medium whitespace-nowrap text-foreground"><Hand className="size-3.5 shrink-0 text-warning" aria-hidden/>Your turn</span> : <span className="whitespace-nowrap">Our turn</span>
export const OpenLink = ({step: s}) => <Button asChild size="sm" variant="outline" className="max-sm:h-11"><a href={s.link} target={s.link.startsWith('/') ? undefined : '_blank'} rel="noopener">{opens(s.link)}<span className="sr-only">: {s.name}</span></a></Button>
export const ForYou = ({n, word = 'ready for you'}) => <span className="inline-flex items-center gap-1 font-medium text-foreground"><Hand className="size-3.5 shrink-0 self-center text-warning" aria-hidden/>{n} {word}</span>
// The row a link points to.
export const pointed = 'bg-accent'
export const Tag = ({children}) => <span className="rounded-md border px-1.5 py-0.5 text-xs font-medium text-foreground">{children}</span>
export const Aside = ({children}) => <p className="mt-1 flex items-start gap-1.5 text-sm"><TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden/><span className="min-w-0 wrap-anywhere">{children}</span></p>

function Item({item: i, items, build, page, drag, move}) {
  const [ask, setAsk] = useState(''), scope = build.id + '-items-' + i.id, menu = scope + '-menu', stage = scope + '-stage', close = () => setAsk('')
  const {data, edit} = page, save = page.saveIn(build, 'items'), change = (fields, done, focus = menu) => save({action: 'set', id: i.id, ...fields}, done, focus)
  return <li id={scope} className={cn('relative flex items-start gap-1 py-2', page.pointed === scope && pointed, drag.held === i.id && 'bg-muted')}>
    {drag.line(i)}
    {items.length > 1 && <Grip {...drag.grip(i)}/>}
    <div className="flex min-w-0 flex-1 flex-wrap items-start gap-x-4 gap-y-2 py-1">
      <div className="min-w-0 flex-1 basis-60">
        <p className="leading-snug font-medium wrap-anywhere">{i.name}</p>
        {i.stage === 'blocked' && <Aside>Blocked: {i.blocked}</Aside>}
        {i.differs && <Aside>{i.differs === 'done' ? 'The tracker says this is done, but it is not in the build yet.' : 'This is Ready, but the tracker does not say it is done.'}</Aside>}
        {i.alone && <p className="mt-1"><Tag>Gets its own check first</Tag></p>}
        {i.late && <p className="mt-1 text-sm text-muted-foreground wrap-anywhere"><Tag>Added later</Tag> {formatDate(i.late.at)}: {i.late.why}</p>}
        {i.milestone && <p className="mt-1 text-sm text-muted-foreground">Milestone: <TextLink href={'/goals' + (i.milestone.goal && '/' + i.milestone.goal)} title={i.milestone.goalName && 'Goal: ' + i.milestone.goalName}>{i.milestone.name}</TextLink></p>}
        <TrackerLines items={i.tracker} of={i.name}/>
        {i.turn === 'you' && i.stage !== 'ready' && <div className="mt-2"><OpenLink step={i}/></div>}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        {i.stage !== 'ready' && <span className="text-sm text-muted-foreground"><Turn turn={i.turn}/></span>}
        <Menu id={stage} label={'Stage of ' + i.name} value={i.stage} items={stagesFor(i)} className="w-50 text-sm max-sm:w-52" onChange={value => value === 'blocked' ? setAsk('blocked') : edit(build, 'items')({action: 'set', id: i.id, stage: value}, `${stageWord(value)}: ${i.name}`, stage)}/>
      </div>
    </div>
    {items.length > 1 && <MoveButtons items={items} item={i} move={move} scope={scope}/>}
    <RowMenu id={menu} name={i.name}>
      <RowAction icon={Pencil} onSelect={() => setAsk('edit')}>Edit</RowAction>
      <MoveItems items={items} item={i} move={move} from={menu}/>
      <RowAction icon={MessageSquareText} onSelect={() => setAsk('line')}>Add message line</RowAction>
      <RowAction icon={LogOut} onSelect={() => setAsk('drop')}>Move or take out</RowAction>
      {!build.lock && <RowAction icon={Trash2} variant="destructive" onSelect={() => page.removeFrom(build, 'items')(i, items)}>Delete</RowAction>}
    </RowMenu>
    {ask === 'edit' && <ItemDialog item={i} build={build} save={fields => change(fields, 'Saved')} close={close} back={menu}/>}
    {ask === 'blocked' && <BlockedDialog item={i} save={fields => change({stage: 'blocked', ...fields}, 'Blocked: ' + i.name, stage)} close={close} back={stage}/>}
    {ask === 'line' && <LineDialog build={build} about={i} save={fields => page.saveIn(build, 'lines')({action: 'add', of: i.id, ...fields}, 'Added', menu)} close={close} back={menu}/>}
    {ask === 'drop' && <DropDialog item={i} build={build} builds={data.list} close={close} back={menu} save={fields => save({action: 'drop', id: i.id, ...fields}, 'Taken out: ' + i.name, build.id + '-items-add')}/>}
  </li>
}

function Items({title, count, items, build, page, children}) {
  const move = page.moveIn(build, 'items', items), drag = useDrag(items, move)
  return <div className="mt-3"><h5 className="border-b pb-1.5 text-sm font-semibold">{title}{count != null && <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">{count}</span>}</h5>
    {items.length > 0 && <ol ref={drag.list} aria-label={`${title}, ${build.name}`} className="divide-y">{items.map(i => <Item key={i.id} item={i} items={items} build={build} page={page} drag={drag} move={move}/>)}</ol>}{children}</div>
}

// What is left comes first. What is merged, then what is Ready, stands under it, out of the way.
export function BuildItems({build, page}) {
  const [adding, setAdding] = useState(false), left = build.items.filter(i => !isIn(i)), waiting = build.items.filter(i => i.stage === 'in-build'), done = build.items.filter(i => i.stage === 'ready')
  const yours = left.filter(i => i.turn === 'you').length
  return <Fold folds={page.folds} id={build.id + '-items'} start title="What goes in" facts={[progress(build), yours > 0 && <ForYou n={yours}/>]} className="mt-5">
    <Items title="What's left" count={left.length || null} items={left} build={build} page={page}>
      {!left.length && <Nothing>{waiting.length ? 'Everything is in the build. Next, all of it is tried together.' : done.length ? 'Everything in the list is checked and ready.' : 'Nothing in the list yet. Add the first thing this build needs.'}</Nothing>}
      <Button id={build.id + '-items-add'} size="sm" variant="outline" className="mt-3 max-sm:h-11" onClick={() => setAdding(true)}><Plus/>Add item<span className="sr-only"> to {build.name}</span></Button>
    </Items>
    {waiting.length > 0 && <Items title="In the build, waiting for the check of the whole build" count={waiting.length} items={waiting} build={build} page={page}/>}
    {done.length > 0 && <Items title="Checked and ready" count={done.length} items={done} build={build} page={page}/>}
    {adding && <ItemDialog build={build} close={() => setAdding(false)} save={fields => page.saveIn(build, 'items')({action: 'add', ...fields}, 'Added')}/>}
  </Fold>
}
// The list of a build that is out, as people got it.
export const Shipped = ({build, folds}) => <Fold folds={folds} id={build.id + '-items'} start title="What is in it" facts={[build.total]} className="mt-4">
  <ul className="divide-y">{build.items.map(i => <li key={i.id} className="py-2.5"><Facts className="items-center" items={[<span className="font-medium wrap-anywhere">{i.name}</span>, i.late && <span className="text-sm text-muted-foreground">Added later: {i.late.why}</span>]}/>
    {i.stage !== 'ready' && <StatusMark value={stageWord(i.stage)} list={stageStatuses} className="text-sm"/>}<TrackerLines items={i.tracker} of={i.name}/></li>)}</ul></Fold>
