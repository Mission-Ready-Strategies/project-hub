import {createContext, useCallback, useContext, useEffect, useRef} from 'react'
import {toast} from 'sonner'
import {useLive} from '@/hooks/use-live'
import {loadNextPage} from './navigate'
import {postJson, reviewUrl} from '@/lib/api'

const ReviewContext = createContext(null)
// Assets, mockups, their notes and the hub's own name, for every page.
export const useReview = () => useContext(ReviewContext)

export function ReviewProvider({children, fallback}) {
  const {data, error, take, refresh} = useLive('/api/review')
  const built = useRef()
  useEffect(() => {
    if (!data) return
    built.current ??= data.built
    if (built.current === data.built) return
    loadNextPage()
    toast('The hub was updated.', {id: 'updated', duration: Infinity, action: {label: 'Reload', onClick: () => location.reload()}})
  }, [data?.built])

  // One change to one asset, mockup or screen.
  const send = useCallback(async (id, body, done) => {
    try {
      const next = await postJson(reviewUrl(id), body)
      take(next)
      if (done) toast.success(done)
      return next.reviews[id]
    } catch (e) {
      toast.error(e.message)
      refresh()
      return null
    }
  }, [take, refresh])
  const approveMany = useCallback(async items => {
    try {
      const next = await postJson('/api/approve', {items})
      take(next)
      toast.success(next.approved + ' approved')
      for (const {id, reason} of next.left) toast.error((next.reviews[id]?.name || id) + ': ' + reason)
      return true
    } catch (e) {
      toast.error(e.message)
      return false
    }
  }, [take])

  if (!data) return fallback(error)
  return <ReviewContext.Provider value={{...data, offline: error, send, approveMany}}>{children}</ReviewContext.Provider>
}

export const statusOf = (reviews, id) => reviews[id]?.status || 'Ready for review'
export const openNotes = record => record?.notes.filter(n => n.state === 'Open') || []
