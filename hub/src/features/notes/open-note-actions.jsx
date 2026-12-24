import {useState} from 'react'
import {CircleCheck, Pencil, Trash2} from 'lucide-react'
import {ConfirmDialog, PromptDialog} from '@/components/prompt-dialog'
import {RowAction, RowMenu} from '@/components/row-menu'
import {useReview} from '@/app/review'

// What can be done with a note that waits for Claude. Nobody else has to mark it fixed, so that stands in the menu with the rest.
export function OpenNoteActions({id, name, note}) {
  const {send} = useReview(), [ask, setAsk] = useState(null), close = () => setAsk(null)
  const act = (body, done) => send(id, {note: note.number, ...body}, done), said = 'note ' + note.number
  return <>
    <RowMenu id={'note-' + id.replace(/\W/g, '-') + '-' + note.number} name={said + ' on ' + name}>
      <RowAction icon={CircleCheck} onSelect={() => setAsk('fix')}>Mark fixed</RowAction>
      <RowAction icon={Pencil} onSelect={() => setAsk('edit')}>Edit</RowAction>
      <RowAction icon={Trash2} variant="destructive" onSelect={() => setAsk('delete')}>Delete</RowAction>
    </RowMenu>
    {ask === 'fix' && <PromptDialog draft={'note/fix/' + id + '/' + note.number} title={'Mark ' + said + ' fixed'} label="What was fixed?" confirm="Mark fixed" close={close} onSubmit={why => act({action: 'fix', why}, 'Note ' + note.number + ' is fixed')}/>}
    {ask === 'edit' && <PromptDialog draft={'note/edit/' + id + '/' + note.number} title={'Edit ' + said} label="Note" initial={note.text} confirm="Save" close={close} onSubmit={text => act({action: 'edit', text}, 'Saved')}/>}
    {ask === 'delete' && <ConfirmDialog title={'Delete ' + said + '?'} description="The note and its picture are removed for everyone." confirm="Delete" close={close} onConfirm={() => act({action: 'delete'}, 'Note deleted')}/>}
  </>
}
