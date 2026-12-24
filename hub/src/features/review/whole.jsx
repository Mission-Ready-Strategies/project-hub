import {useEffect} from 'react'
import {useReview} from '@/app/review'
import {PageState} from '@/components/page-state'
import {askWhole} from '@/hooks/use-review-data'

// Around a page that shows pictures or notes. The other pages know only names and counts (hooks/use-review-data.js),
// so coming from one of them this page waits for the rest instead of drawing half of it.
export const whole = Page => function Whole(props) {
  const {short, offline} = useReview()
  useEffect(askWhole, [])
  return short ? <PageState error={offline}/> : <Page {...props}/>
}
