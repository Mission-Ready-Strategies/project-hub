import {useState} from 'react'
import {Lock, LockOpen, Merge, Pencil, Rocket, Trash2, Undo2} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Collapsible} from '@/components/ui/collapsible'
import {Progress} from '@/components/ui/progress'
import {Due} from '@/components/due'
import {Facts} from '@/components/facts'
import {FoldBody, FoldTitle, useFold} from '@/components/fold'
import {ConfirmDialog} from '@/components/prompt-dialog'
import {MoveItems} from '@/components/reorder'
import {RowAction, RowMenu} from '@/components/row-menu'
import {formatDate, plural} from '@/lib/format'
import {BuildDialog, DeleteDialog, MergeDialog, PublishDialog} from './dialogs'
import {BuildItems, ForYou, Shipped, Tag} from './items'
import {Message} from './message'
import {Along, Checks, History, LeftOut, Publish} from './parts'
import {Steps} from './steps'
import {isPlanned, progress, scope, tooMany} from './words'

function BuildMenu({build, builds, page, ask}) {
  const {names} = page.data, menu = build.id + '-menu', act = (action, done) => () => page.change({action, build: build.id}, done, menu)
  return <RowMenu id={menu} name={build.name}>
    {!build.live && <RowAction icon={Pencil} onSelect={() => ask('edit')}>Edit</RowAction>}
    {isPlanned(build) ? <>
      {builds.length > 1 && <MoveItems always up="Goes out sooner" down="Goes out later" items={builds} item={build} move={page.moveBuild} from={menu}/>}
      {build.merges.map(m => <RowAction key={m.id} icon={Merge} onSelect={() => ask('merge ' + m.id)}>Merge into {m.into}</RowAction>)}
      {build.lock ? <RowAction icon={LockOpen} onSelect={() => ask('unlock')}>Unlock the list</RowAction> : build.total > 0 && <RowAction icon={Lock} onSelect={() => ask('lock')}>Lock the list</RowAction>}
      <RowAction icon={Rocket} onSelect={() => ask('publish-test')}>I published it to {names.test}</RowAction>
      <RowAction icon={Rocket} onSelect={() => ask('publish-live')}>I published it to {names.live}, without {names.test}</RowAction>
    </> : build.live ? !build.live.with && <RowAction icon={Undo2} onSelect={act('reopen', `Not on ${names.live}: ${build.name}`)}>It did not go to {names.live}</RowAction> : <>
      <RowAction icon={Rocket} onSelect={() => ask('publish-live')}>I published it to {names.live}</RowAction>
      <RowAction icon={Undo2} onSelect={act('reopen', `Not on ${names.test}: ${build.name}`)}>It did not go to {names.test}</RowAction>
    </>}
    <RowAction icon={Trash2} variant="destructive" onSelect={() => ask('delete')}>Delete</RowAction>
  </RowMenu>
}

function Asked({ask, build, builds, page, close}) {
  const {names} = page.data, menu = build.id + '-menu', act = (body, done) => page.change({build: build.id, ...body}, done, menu), save = (body, done) => page.save({build: build.id, ...body}, done, menu), [what, on] = ask.split(/-| /)
  if (ask === 'edit') return <BuildDialog item={build} names={names} save={fields => save({action: 'set', ...fields}, 'Saved')} close={close} back={menu}/>
  if (ask === 'lock') return <ConfirmDialog title="Lock the list?" description={`${plural(build.total, 'thing')} in ${build.name}. After this, adding, taking out or moving anything needs a reason and is written down.`} confirm="Lock the list" keep="Not yet" variant="default" close={close} back={menu} onConfirm={() => act({action: 'lock'}, 'Locked: ' + build.name)}/>
  if (ask === 'unlock') return <ConfirmDialog title="Unlock the list?" description="Things can come and go without a reason until you lock it again. What was written down stays." confirm="Unlock the list" keep="Keep it locked" variant="default" close={close} back={menu} onConfirm={() => act({action: 'unlock'}, 'Unlocked: ' + build.name)}/>
  if (ask === 'delete') return <DeleteDialog build={build} builds={builds} page={page} close={close}/>
  const merge = what === 'merge' && build.merges.find(m => 'merge ' + m.id === ask)
  if (merge) return <MergeDialog build={build} merge={merge} save={fields => page.merge(build, merge, fields)} close={close} back={menu}/>
  if (what !== 'publish') return null
  return <PublishDialog build={build} on={on} names={names} save={({apart, ...fields}) => save({action: 'publish', on, ...fields, ...(on === 'test' && {apart: apart === 'yes'})}, `${build.name} is on ${names[on]}`)} close={close} back={menu}/>
}

// Its place in line. The first one goes out next.
const Place = ({n}) => <span className={'mt-0.5 flex size-8 max-sm:mt-2 shrink-0 items-center justify-center rounded-md border text-base font-semibold tabular-nums ' + (n === 1 ? 'border-primary bg-primary text-primary-foreground' : '')}><span className="sr-only">Number </span>{n}</span>

const Planned = ({build, page, names, ask}) => <>
  <BuildItems build={build} page={page}/>
  <Checks build={build} page={page} list="checks" title={`Before it goes to ${names.test}`} before={names.test} left={build.checks.filter(c => !c.done).length}/>
  <Publish build={build} on="test" names={names} ask={ask}/>
  <Message build={build} page={page} on="test"/>
  <Checks build={build} page={page} list="liveChecks" title={`Before it goes to ${names.live}`} before={names.live} start={false} left={build.liveChecks.filter(c => !c.done).length}><Along build={build} names={names}/><Publish build={build} on="live" names={names} ask={ask}/></Checks>
  <Message build={build} page={page} on="live"/>
  <LeftOut build={build} page={page}/>
</>
const missed = (list, where) => { const names = list.filter(c => !c.done).map(c => c.name); return names.length > 0 && <p>Not ticked off before it went to {where}: {names.join(', ')}</p> }
const Out = ({build, page, names, ask}) => <>
  <Shipped build={build} folds={page.folds}/>
  <div className="mt-3 space-y-1 text-sm text-muted-foreground wrap-anywhere empty:hidden">
    {missed(build.checks, build.test ? names.test : names.live)}{build.live && build.test && missed(build.liveChecks, names.live)}
    {build.out.length > 0 && <p>Left out: {build.out.map(o => o.name).join(', ')}</p>}
    {build.wentWith && <p>It went to {names.live} with {build.wentWith}, and its lines are in that public message.</p>}{build.live && build.along.length > 0 && <p>Went there with it: {build.along.map(b => b.name).join(', ')}</p>}</div>
  {!build.live && <><Checks build={build} page={page} list="liveChecks" title={`Before it goes to ${names.live}`} before={names.live} start left={build.left}/><Publish build={build} on="live" names={names} ask={ask}/></>}
  {build.test && <Message build={build} page={page} on="test"/>}
  {!build.wentWith && <Message build={build} page={page} on="live"/>}
</>

export function Build({build, builds, page}) {
  const [ask, setAsk] = useState(''), {names} = page.data, planned = isPlanned(build), fold = useFold(page.folds, build.id, build.number === 1)
  return <Collapsible asChild {...fold}><li id={build.id} className="rounded-md border p-4 max-sm:px-3">
    <div className="flex items-start gap-2">
      {planned && <Place n={build.number}/>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><FoldTitle as="h3" look="card" id={build.id + '-fold'} title={build.name}/>
          <Facts className="items-center text-sm" items={[build.number === 1 && <Tag>Goes out next</Tag>, planned && build.date && <Due date={build.date} late={build.late} before="Target"/>, build.yours > 0 && <ForYou n={build.yours}/>, build.publish && <ForYou n="Your turn:" word={'publish it to ' + names[build.publish]}/>]}/></div>
      </div>
      <BuildMenu build={build} builds={builds} page={page} ask={setAsk}/>
    </div>
    <Steps build={build} names={names}/>
    {planned ? <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="tabular-nums">{progress(build)}</span>
      {build.total > 0 && <Progress aria-hidden value={build.counted.n / build.total * 100} className="w-40 max-sm:w-full"/>}
      <Facts className="text-muted-foreground" items={[tooMany(build) && <span className="text-foreground">{tooMany(build)}</span>, build.scope && <span className="text-foreground">{scope(build.scope)}</span>, build.lock && <span className="inline-flex items-center gap-1"><Lock className="size-3.5" aria-hidden/>List locked {formatDate(build.lock.at)}</span>]}/>
    </div> : !build.live && <p className="mt-2 text-sm text-muted-foreground">{build.left ? plural(build.left, 'step') + ' left before it goes to ' + names.live : 'Nothing left before it goes to ' + names.live}</p>}
    <FoldBody open={fold.open}>{planned ? <Planned build={build} page={page} names={names} ask={setAsk}/> : <Out build={build} page={page} names={names} ask={setAsk}/>}<History build={build} folds={page.folds}/></FoldBody>
    <Asked ask={ask} build={build} builds={builds} page={page} close={() => setAsk('')}/>
  </li></Collapsible>
}
