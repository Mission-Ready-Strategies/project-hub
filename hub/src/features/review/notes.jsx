import {useState} from 'react'
import {CircleCheck, CircleDot, EllipsisVertical, Eye, Pencil, RotateCcw, Ruler, Trash2} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu'
import {Facts} from '@/components/facts'
import {ConfirmDialog, PromptDialog} from '@/components/prompt-dialog'
import {RuleDialog} from '@/features/rules/rule-dialog'
import {useReview} from '@/app/review'
import {formatTime, plural} from '@/lib/format'
import {cn} from '@/lib/utils'

export const shotUrl = note => note.shot && '/shots/' + note.shot.split('/').pop()

// Where on the work a note points, in words.
export const whereOf = note => [
  note.pin?.part, note.file && note.file !== 'File' && note.file,
  note.screen?.label, note.screen?.device,
  note.marks?.length > 0 && plural(note.marks.length, 'mark'),
].filter(Boolean)

// Everything one note can do. Used beside the work and on the Feedback page.
export function NoteActions({id, name, note}) {
  const {send} = useReview()
  const [ask, setAsk] = useState(null)
  const act = (body, done) => send(id, {note: note.number, ...body}, done)
  const open = note.state === 'Open', close = () => setAsk(null)
  return <>
    <Button size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" onClick={() => setAsk(open ? 'fix' : 'reopen')}>
      {open ? <CircleCheck/> : <RotateCcw/>}{open ? 'Mark fixed' : 'Reopen'}</Button>
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={'More for note ' + note.number} className="text-muted-foreground max-sm:size-11"><EllipsisVertical/></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem onSelect={() => setAsk('rule')}><Ruler/>Make it a rule</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setAsk('edit')}><Pencil/>Edit</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => setAsk('delete')}><Trash2/>Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {ask === 'fix' && <PromptDialog title={'Mark note ' + note.number + ' fixed'} label="What was fixed?" confirm="Mark fixed" close={close} onSubmit={why => act({action: 'fix', why}, 'Note ' + note.number + ' is fixed')}/>}
    {ask === 'reopen' && <PromptDialog title={'Reopen note ' + note.number} label="What is still wrong?" optional confirm="Reopen" close={close} onSubmit={text => act({action: 'reopen', text}, name + ' goes back in the queue')}/>}
    {ask === 'edit' && <PromptDialog title={'Edit note ' + note.number} label="Note" initial={note.text} confirm="Save" close={close} onSubmit={text => act({action: 'edit', text}, 'Saved')}/>}
    {ask === 'delete' && <ConfirmDialog title={'Delete note ' + note.number + '?'} description="The note and its picture are removed for everyone." confirm="Delete" close={close} onConfirm={() => act({action: 'delete'}, 'Note deleted')}/>}
    {ask === 'rule' && <RuleDialog rule={{body: note.text, from: name + ', note ' + note.number}} close={close}/>}
  </>
}

export function NoteState({note}) {
  return note.state === 'Open'
    ? <span className="inline-flex items-center gap-1 whitespace-nowrap"><CircleDot className="size-3.5 text-mark" aria-hidden/>Open</span>
    : <span className="inline-flex items-center gap-1 whitespace-nowrap"><CircleCheck className="size-3.5 text-positive" aria-hidden/>Fixed</span>
}

export function NoteBody({note, className}) {
  return <div className={cn('min-w-0 space-y-1.5', className)}>
    <p className="text-sm whitespace-pre-wrap wrap-anywhere">{note.text}</p>
    {note.fixed && <p className="text-sm text-muted-foreground wrap-anywhere">{note.fixed.by} fixed it: {note.fixed.why}</p>}
    <Facts className="items-center text-xs text-muted-foreground" items={[<NoteState note={note}/>, ...whereOf(note), note.by, formatTime(note.fixed?.at || note.at), note.reopened > 0 && 'Reopened ' + plural(note.reopened, 'time')]}/>
  </div>
}

// The list beside the work. Showing a note takes the stage back to what its writer saw.
export function NoteList({id, name, notes, shown, onShow}) {
  if (!notes.length) return <p className="text-sm text-muted-foreground">No notes yet. Mark it up or write what should change.</p>
  const sorted = notes.toSorted((a, b) => (a.state === 'Open' ? 0 : 1) - (b.state === 'Open' ? 0 : 1) || b.number - a.number)
  return <ol className="space-y-1">
    {sorted.map(note => {
      const active = shown?.number === note.number, visible = note.view || note.marks || note.screen || note.file
      return <li key={note.number} className={cn('rounded-md p-3', active && 'bg-selected text-selected-foreground [&_.text-muted-foreground]:text-inherit')}>
        <div className="flex gap-3">
          <span className="min-w-5 pt-px text-sm font-semibold tabular-nums" aria-label={'Note ' + note.number}>{note.number}</span>
          <NoteBody note={note} className="flex-1"/>
        </div>
        <div className="mt-1 -mb-1 flex flex-wrap items-center gap-1 pl-5.5">
          {visible && onShow && <Button size="sm" variant="ghost" className="text-muted-foreground max-sm:h-11" onClick={() => onShow(active ? null : note)}><Eye/>{active ? 'Hide' : 'Show'}</Button>}
          <NoteActions id={id} name={name} note={note}/>
        </div>
      </li>
    })}
  </ol>
}
