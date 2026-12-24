import {useRef, useState} from 'react'
import {toast} from 'sonner'
import {silence} from '@/lib/api'

// A row that moved or went away takes the keyboard's place with it, so it is put back by name: the first of these that shows.
// A menu that is still fading out drops the focus once more, so it is checked again after that.
export function focusOn(...ids) {
  const put = () => {
    const to = ids.map(id => document.getElementById(id)).find(e => e?.checkVisibility())
    to?.focus()
    // Leaving a message at the bottom, the message box first gives the focus back to where it was.
    if (document.activeElement !== to) to?.focus()
  }
  setTimeout(put, 60) // by then the new list is on the page
  setTimeout(() => { if (document.activeElement === document.body) put() }, 300)
}

// A list that people change here and with tools/hub.mjs. Every change names the version of the
// list it was made from, so an old tab can't write over a newer one.
// `live` is that list as useLive gives it. `target` says what is changed, in the words that list's rules use.
// `spare` are the ids that take the focus when a row's own is gone.
export function useChanges(live, spare, revisionOf = data => data.revision) {
  const [said, setSaid] = useState(''), newest = useRef(null)
  newest.current = live.data
  // For a dialog, which shows the reason itself when the hub refuses.
  // `focus` is what gets the keyboard back when the change took away the button that was pressed.
  async function save(body, done, focus) {
    const next = await live.send({revision: revisionOf(newest.current), ...body}, done).catch(e => { live.refresh(); throw e })
    if (focus) setTimeout(() => { if (document.activeElement === document.body) focusOn(focus, ...spare) }, 50)
    return next
  }
  // For a button: it says the reason, and resolves to null.
  const change = (...given) => save(...given).catch(e => { toast.error(e.message === silence ? 'Not saved. ' + silence : e.message); return null })
  // `listOf` finds the row's list in the answer, to say where it stands now.
  const move = (target, listOf) => async (item, before, from) => {
    const next = await change({action: 'move', before, ...target(item)})
    if (!next) return
    const list = listOf(next)
    setSaid(`${item.name} is now ${list.findIndex(i => i.id === item.id) + 1} of ${list.length}`)
    if (from) focusOn(from, ...spare)
  }
  // `scope` starts the ids of the row's buttons.
  async function remove(target, item, list, scope = '') {
    const row = list.indexOf(item), near = list[row + 1] || list[row - 1]
    const next = await change({action: 'remove', ...target})
    if (!next) return
    focusOn(scope + (near ? near.id + '-menu' : 'add'), ...spare)
    // It stays until it worked or was closed: this is the only copy of what was deleted, so a refusal offers it again.
    const offer = () => toast('Deleted: ' + item.name, {duration: Infinity, closeButton: true, action: {label: 'Undo', onClick: undo}})
    const undo = async () => { if (await change({action: 'restore', ...next.removed}, 'Back again: ' + item.name)) focusOn(scope + item.id + '-menu', ...spare); else offer() }
    offer()
  }
  return {...live, change, save, move, remove, said}
}
