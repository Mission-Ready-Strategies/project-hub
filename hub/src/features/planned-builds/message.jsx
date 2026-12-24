import {useState} from 'react'
import {Eye, EyeOff, Pencil, Plus, Trash2} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {CopyButton} from '@/components/copy-button'
import {Facts} from '@/components/facts'
import {Fold} from '@/components/fold'
import {Nothing} from '@/components/page'
import {RowAction, RowMenu} from '@/components/row-menu'
import {LineDialog} from './dialogs'
import {plural} from '@/lib/format'
import {Aside, Tag} from './items'
import {partsOf} from './post'
import {isPlanned, sections} from './words'

// Bold headings and bullets, the way a chat app such as Discord shows them. Everything else is plain text.
const bold = text => text.match(/^\*\*(.*)\*\*$/)?.[1]
function Posted({text}) {
  return <div className="space-y-3 text-sm wrap-anywhere">{text.split('\n\n').map((block, n) => {
    const rows = block.split('\n'), bullets = rows.filter(r => r.startsWith('- ')), said = rows.filter(r => !r.startsWith('- '))
    return <div key={n}>{said.map((r, k) => <p key={k} className={bold(r) ? 'font-semibold' : undefined}>{bold(r) || r}</p>)}
      {bullets.length > 0 && <ul className="list-disc space-y-0.5 pl-5">{bullets.map((r, k) => <li key={k}>{r.slice(2)}</li>)}</ul>}</div>
  })}</div>
}
function ToCopy({text, name, note, children}) {
  return <div className="mt-3 rounded-md border">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-3 py-1.5"><p className="mr-auto text-sm text-muted-foreground tabular-nums">{note}</p><CopyButton text={text} name={name}/></div>
    <div className="px-3 py-3">{children}</div>
  </div>
}

// One line in the editor. `line.id` also says whose it is, so every row on the page has its own.
function Line({line: l, rows, build, page, live, editable}) {
  const [edit, setEdit] = useState(false), scope = `${build.id}-${live ? 'live' : 'test'}-lines-`, menu = scope + l.id + '-menu'
  return <li className="flex items-start gap-1 py-1.5">
    <div className="min-w-0 flex-1 py-1">
      <p className={'text-sm wrap-anywhere ' + (l.draft || l.hidden ? 'text-muted-foreground' : '')}>{l.text}</p>
      <Facts className="mt-1 items-center text-sm text-muted-foreground" items={[l.draft && <Tag>Not in yet</Tag>, l.hidden && <Tag>Hidden from the public</Tag>, l.from ? 'From ' + l.from.name : l.about]}/>
      {l.warnings.map(w => <Aside key={w}>{w}.</Aside>)}
    </div>
    {live && <Button id={scope + l.id + '-hide'} size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" onClick={() => page.change({action: 'hide', build: build.id, text: l.text, hidden: !l.hidden}, l.hidden ? 'Everyone reads it again' : 'Hidden from the public', scope + l.id + '-hide')}>
      {l.hidden ? <Eye/> : <EyeOff/>}{l.hidden ? 'Show' : 'Hide'}<span className="sr-only">: {l.text}</span></Button>}
    {editable && !l.from && <RowMenu id={menu} name={l.text}>
      <RowAction icon={Pencil} onSelect={() => setEdit(true)}>Edit</RowAction>
      <RowAction icon={Trash2} variant="destructive" onSelect={() => page.remove({build: build.id, list: 'lines', of: l.of, id: l.line}, l, rows, scope)}>Delete</RowAction>
    </RowMenu>}
    {edit && <LineDialog item={l} build={build} save={fields => page.save({build: build.id, list: 'lines', of: l.of, id: l.line, action: 'set', ...fields}, 'Saved', menu)} close={() => setEdit(false)} back={menu}/>}
  </li>
}
// While a build waits in line its lines are written under the message for testers. Once testers have it, that one stays as it was
// posted, and what everyone will read can still be put better.
function Lines({build, page, live}) {
  const [adding, setAdding] = useState(false), {lines, silent} = build.messages[live ? 'live' : 'test'], editable = !live || !isPlanned(build)
  const rows = lines.map(l => ({...l, line: l.id, id: [l.from?.id, l.of || 'build', l.id].filter(Boolean).join('-'), name: l.text})), scope = `${build.id}-${live ? 'live' : 'test'}-lines-`
  return <div className="mt-5"><h5 className="font-semibold">Lines of this message</h5>
    <p className="mt-0.5 text-sm text-muted-foreground">{live ? 'The lines of every build that goes out with it, each once. Hide one that not everyone needs to read.' : 'Written as we go, one or more for each thing in the list. A line marked "Not in yet" joins the message by itself once its item is in the build.'}</p>
    {sections.map(([id, word]) => [id, word, rows.filter(l => l.section === id)]).filter(([, , list]) => list.length).map(([id, word, list]) => <div key={id} className="mt-3">
      <h6 className="text-sm font-semibold">{word}</h6><ul aria-label={`${word}, ${live ? 'public message' : 'message for testers'} of ${build.name}`} className="divide-y">{list.map(l => <Line key={l.id} line={l} rows={list} {...{build, page, live, editable}}/>)}</ul></div>)}
    {silent.length > 0 && <p className="mt-2 text-sm text-muted-foreground wrap-anywhere">Nothing written yet about: {silent.join(', ')}</p>}
    {editable && <Button id={scope + 'add'} size="sm" variant="outline" className="mt-3 max-sm:h-11" onClick={() => setAdding(true)}><Plus/>Add line<span className="sr-only"> to the message of {build.name}</span></Button>}
    {adding && <LineDialog build={build} close={() => setAdding(false)} save={({of = '', ...fields}) => page.saveIn(build, 'lines')({action: 'add', of, ...fields}, 'Added')}/>}
  </div>
}

// What to post when it goes to testers and when it goes to everyone. Copying is all the hub does with it.
export function Message({build, page, on}) {
  const {text} = build.messages[on], live = on === 'live', posted = !!build[on], limit = page.data.messageLimit, parts = partsOf(text, limit), lines = text.split('\n').filter(l => l.startsWith('- ')).length, title = live ? 'Public message' : 'Message for testers'
  return <Fold folds={page.folds} id={`${build.id}-message-${on}`} title={title} className="mt-5" facts={[lines ? plural(lines, 'line') + (posted ? '' : ' ready') : 'nothing in it yet', parts.length > 1 && 'in ' + parts.length + ' messages']}>
    {text ? parts.map((part, i) => <ToCopy key={i} text={part} name={(parts.length > 1 ? `part ${i + 1} of ` : '') + `the ${title.toLowerCase()} of ${build.name}`} note={(parts.length > 1 ? `Part ${i + 1} of ${parts.length}, ` : '') + `${part.length.toLocaleString('en-US')} of ${limit.toLocaleString('en-US')} characters`}><Posted text={part}/></ToCopy>) : <Nothing>{posted ? 'No message was kept for this.' : 'Nothing in it yet. A line joins once its item is in the build.'}</Nothing>}
    {!posted && <Lines build={build} page={page} live={live}/>}
  </Fold>
}
