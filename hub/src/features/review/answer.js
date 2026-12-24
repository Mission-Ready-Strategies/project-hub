import {useCallback} from 'react'
import {toast} from 'sonner'
import {useReview} from '@/app/review'

// The page's own messages come up at the bottom, over the very buttons that answer. So here the reason a save
// failed is taken out of them and stands beside the buttons until the next try, and a success is said at the top.
export function takeMessages() {
  const reasons = []
  for (const t of toast.getToasts()) {
    if (t.type === 'error') reasons.push(String(t.title))
    if (t.type === 'error' || t.type === 'success') toast.dismiss(t.id)
  }
  return reasons
}

// One message at a time. Each is a new one, so the button on it stays for the whole time and never does what an older one said.
let shown
export function say(words, action) {
  if (shown !== undefined) toast.dismiss(shown)
  shown = toast(words, {position: 'top-center', duration: action ? 8000 : 4000, action, style: {paddingBlock: '.375rem', minHeight: '3.5rem'},
    // As tall as every other thing a thumb has to hit.
    actionButtonStyle: {height: '2.75rem', minWidth: '4.5rem', justifyContent: 'center', fontSize: '.875rem'}})
}

// Takes approvals back. `list` has each one with the revision it got, so a newer answer is never undone by an old message.
export function useTakeBack() {
  const {approveMany} = useReview()
  return useCallback(async (list, name, then) => {
    const answered = await approveMany(list.map(({id, revision}) => ({id, revision, undo: true}))), reasons = takeMessages()
    if (answered && reasons.length < list.length) then?.()
    say(answered && !reasons.length ? name + ' waits for you again' : 'Not taken back. ' + (reasons[0] || 'The Hub did not save it.'))
  }, [approveMany])
}
