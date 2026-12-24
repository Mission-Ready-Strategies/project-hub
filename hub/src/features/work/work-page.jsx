import {TopBar} from '@/app/top-bar'
import {useProject} from '@/app/project'
import {PageBody} from '@/components/page'
import {PageState} from '@/components/page-state'
import {MilestonesPage} from '@/features/goals/milestones-page'
import {Tracker} from './tracker'

export function WorkPage({route}) {
  const {data, error} = useProject(), Page = route.page === 'milestones' ? MilestonesPage : Tracker
  return <>
    <TopBar crumbs={[[route.section], [route.title]]}/>
    <PageState data={data} error={error}>{data && <PageBody><Page route={route}/></PageBody>}</PageState>
  </>
}
