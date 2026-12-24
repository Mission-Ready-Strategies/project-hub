import {useProject} from '@/app/project'
import {useReview} from '@/app/review'
import {useChanges} from '@/hooks/use-changes'
import {useFolds} from '@/hooks/use-folds'
import {useLive} from '@/hooks/use-live'
import {goalsOf} from './plan'

// Goals and Milestones are views of the tracker: they save there, and what they open is the tracker's own editor.
export function useGoals(key) {
  const project = useProject(), {statusFromWork, reviewer} = useReview(), {data: builds} = useLive('/api/planned-builds', 10000), folds = useFolds(key)
  const {change, move, said} = useChanges(project, ['done-goals', 'add-goal'], data => data.revisions.items), target = item => ({collection: 'items', record: {id: item.id}})
  const plan = items => goalsOf(items, builds?.list, reviewer)
  return {folds, said, reviewer, follows: statusFromWork, data: project.data, error: project.error, edit: project.edit,
    plan: project.data && plan(project.data.items),
    record: item => project.data.items.find(i => i.id === item.id),
    set: (item, status, done) => change({collection: 'items', record: {id: item.id, status}}, done, item.id + '-menu'),
    // `listOf` finds the rows that stand together with the one that moved.
    move: listOf => move(target, next => listOf(plan(next.items)))}
}
