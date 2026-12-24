import {useMemo} from 'react'
import {reviewSets} from '@/features/assets/queue'
import {ownerSteps} from '@/features/planned-builds/owner-steps'
import {needs} from '@/features/work/tasks'
import {useLive} from '@/hooks/use-live'
import * as mine from '@/own'
import {useProject} from './project'
import {useReview} from './review'

// How much waits for the person who owns the project, by page. What waits for an agent does not count.
// Builds, Blender and the Tracker count what the Overview lists under "needs you" (features/overview/needs.js).
export function useWaiting() {
  const {useWaits = () => null} = mine // a project's own pages can count too: {map: 3}
  const {assets, reviews, reviewer} = useReview(), {data} = useProject(), own = useWaits()
  const {data: planned} = useLive('/api/planned-builds', 60000, {quiet: true}), {data: line} = useLive('/api/builds', 60000, {quiet: true})
  // The same count as on Asset review and the Overview: a screen at four sizes is one thing to look at.
  const sets = useMemo(() => reviewSets(assets, reviews).filter(s => s.group === 'ready').length, [assets, reviews])
  const ready = type => Object.values(reviews).filter(r => r.type === type && r.status === 'Ready for review').length
  return {
    assets: sets, mockups: ready('mockup'), playground: ready('playground'),
    'planned-builds': ownerSteps(planned).length,
    builds: line?.asked || 0,
    tracker: data?.items.filter(i => needs(i, reviewer)).length || 0,
    ...own,
  }
}
