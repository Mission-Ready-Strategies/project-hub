import {useRef, useState} from 'react'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {TopBar} from '@/app/top-bar'
import {Menu, ToggleButton} from '@/components/controls'
import {Facts} from '@/components/facts'
import {PageBody, PageHeader, Toolbar} from '@/components/page'
import {PageState} from '@/components/page-state'
import {PictureTile, PictureViewer} from '@/components/pictures'
import {Trouble} from '@/components/section'
import {useLive} from '@/hooks/use-live'
import {postJson} from '@/lib/api'
import {formatTime, plural} from '@/lib/format'

export function Eyes() {
  const [session, setSession] = useState(''), [agent, setAgent] = useState(''), [open, setOpen] = useState(null), [held, setHeld] = useState(null), tiles = useRef()
  const live = useLive('/api/eyes?' + new URLSearchParams({session, agent}), 3000)
  // Paused, or with a picture open, the page keeps what it had, so nothing moves while you look.
  const data = held || open?.data || live.data, choose = set => value => { setHeld(null); set(value === 'all' ? '' : value) }
  const list = data?.list.map(e => ({...e, name: e.agent})) || []
  return <>
    <TopBar crumbs={[['Review'], ['Agent eyes']]}/>
    <PageState data={data} error={!data && live.error} label="Agent eyes">{data && <PageBody>
      <PageHeader title="Agent eyes"/>
      <Trouble error={live.error} className="mb-6"/>
      <Toolbar>
        <Menu label="Session" value={session || 'all'} onChange={v => { setAgent(''); choose(setSession)(v) }} items={[['all', 'All sessions'], ...data.sessions.map(s => [s.id, s.name])]}/>
        <Menu label="Agent" value={agent || 'all'} onChange={choose(setAgent)} items={[['all', 'All agents'], ...data.agents.map(a => [a, a])]}/>
        <ToggleButton label="Pause" pressed={!!held} onPressedChange={on => setHeld(on ? live.data : null)}/>
        <p className="text-sm text-muted-foreground">{plural(data.total, 'picture')}{data.total > list.length && ', showing the newest ' + list.length}</p>
      </Toolbar>
      {list.length ? <ul ref={tiles} className="grid grid-cols-2 gap-x-4 gap-y-6 @lg:grid-cols-3 @4xl:grid-cols-4">{list.map(e => <li key={e.id} className="min-w-0">
        <PictureTile picture={e} detail={<Facts items={[formatTime(e.at), e.who]}/>} open={() => setOpen({id: e.id, data})}/></li>)}</ul>
        : <Empty className="border py-12"><EmptyHeader><EmptyTitle>{data.reading ? 'Looking for pictures' : 'No pictures yet'}</EmptyTitle>
          <EmptyDescription>What an agent looks at while this page is open shows here, and what it saw in the {data.hours} hours before.</EmptyDescription></EmptyHeader></Empty>}
      <PictureViewer list={list} at={list.findIndex(e => e.id === open?.id)} setAt={i => setOpen(i < 0 ? null : {id: list[i].id, data})} detail={e => [formatTime(e.at), e.session].filter(Boolean).join(', ')}
        markUp={e => postJson('/api/eyes', {action: 'mark up', id: e.id})} lost={() => tiles.current?.querySelector('li:last-child button')}>{e => e.words && <p className="order-first max-h-24 w-full overflow-y-auto text-sm whitespace-pre-wrap" tabIndex={0}>{e.words}</p>}</PictureViewer>
    </PageBody>}</PageState>
  </>
}
