import {useMemo, useState} from 'react'
import {Download, Inbox, MessageSquareText} from 'lucide-react'
import {TopBar} from '@/app/top-bar'
import {statusOf, useReview} from '@/app/review'
import {PageBody, PageHeader} from '@/components/page'
import {PictureDialog} from '@/components/picture-dialog'
import {SectionHeader} from '@/components/section'
import {READY, StatusMark} from '@/components/status-mark'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {cn} from '@/lib/utils'
import {whole} from '@/features/review/whole'

// Every picture people see before they are in the game or app, by where they see it.
// They are assets like any other; an id that starts with store- puts one here.
const GROUPS = [
  {id: 'icon', title: 'Icon', match: /^store-icon/, square: true},
  {id: 'pictures', title: 'Store page', match: /^store-best-/},
  {id: 'thumbnails', title: 'Thumbnails', match: /^store-thumb-/},
  {id: 'ads', title: 'Ads', match: /^store-ad-/},
  {id: 'passes', title: 'Things to buy', match: /^store-(pass|product)-/, square: true},
  {id: 'badges', title: 'Badges', match: /^store-badge-/, square: true},
]
// "Ad picture, At the counter" is "At the counter" under its own heading.
const short = name => {
  const words = name.replace(/^(Ad( picture)?|Icon|Pass icon|Product icon|Badge \d+|Thumbnail \d+), /, '')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export const StoreArt = whole(function StoreArt() {
  const {assets, reviews} = useReview()
  const groups = useMemo(() => GROUPS.map(group => ({...group, pictures: assets.filter(a => group.match.test(a.id) && a.files[0].kind === 'image').toSorted((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true}))
    .map(a => ({id: a.id, url: a.files[0].url, name: short(a.name), file: a.files[0].path.split('/').pop(), group: group.title, square: group.square, waits: statusOf(reviews, a.id) === READY}))})).filter(g => g.pictures.length), [assets, reviews])
  const all = groups.flatMap(g => g.pictures), waiting = all.filter(p => p.waits)
  const [open, setOpen] = useState(null)
  const at = all.findIndex(p => p.id === open)
  const picture = all[at]
  const step = by => setOpen(all[(at + by + all.length) % all.length].id)
  return <>
    <TopBar crumbs={[['Review'], ['Store art']]}/>
    <PageBody>
      <PageHeader title="Store art" description={all.length > 0 && !waiting.length && 'Nothing waits for you.'}>
        {waiting.length > 0 && <Button asChild className="max-sm:h-12"><a href={'/assets#' + waiting[0].id}><Inbox/>Look at {waiting.length} waiting for you</a></Button>}
      </PageHeader>
      {!all.length && <Empty className="border py-12"><EmptyHeader><EmptyTitle>No store art yet</EmptyTitle>
      <EmptyDescription>Give a picture in assets an id that starts with store-icon, store-thumb, store-ad, store-product or store-badge, and it shows here.</EmptyDescription></EmptyHeader></Empty>}
      {groups.length > 1 && <nav aria-label="Kinds of picture" className="mb-6 flex flex-wrap gap-2">
        {groups.map(g => <Button key={g.id} asChild variant="outline" size="sm" className="max-sm:h-11"><a href={'#' + g.id}>{g.title}<span className="text-muted-foreground tabular-nums">{g.pictures.length}</span></a></Button>)}
      </nav>}
      <div className="space-y-10">
        {groups.map(g => <section key={g.id} id={g.id} aria-label={g.title} className="scroll-mt-4">
          <SectionHeader title={g.title}/>
          <ul className={cn('grid gap-4 pt-4', g.pictures.length === 1 ? g.square ? 'max-w-64' : 'max-w-md' : g.square ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6' : 'sm:grid-cols-2 lg:grid-cols-3')}>
            {g.pictures.map(p => <li key={p.id}>
              <Button variant="ghost" className="h-auto w-full flex-col items-start gap-2 p-0 whitespace-normal hover:bg-transparent dark:hover:bg-transparent" onClick={() => setOpen(p.id)}>
                <img src={p.url} alt="" loading="lazy" decoding="async" className={cn('w-full rounded-md object-cover', g.square ? 'aspect-square' : 'aspect-video')}/>
                <span className="text-left text-sm font-medium">{p.name}{p.waits && <StatusMark value={READY} className="mt-0.5 flex text-xs font-normal text-muted-foreground"/>}</span>
              </Button>
            </li>)}
          </ul>
        </section>)}
      </div>
    </PageBody>
    {picture && <PictureDialog title={picture.name} description={picture.group} src={picture.url} alt={picture.name} shape={picture.square ? 1 : 16 / 9} step={step} close={() => setOpen(null)} className={picture.square ? 'sm:max-w-xl' : 'sm:max-w-5xl'}>
      <Button asChild variant={picture.waits ? 'default' : 'outline'} className="ml-auto h-11"><a href={'/assets#' + picture.id}>{picture.waits ? <Inbox/> : <MessageSquareText/>}{picture.waits ? 'Review it' : 'Change this'}</a></Button>
      <Button asChild variant="outline" className="h-11"><a href={picture.url} download={picture.file} aria-label="Download"><Download/><span className="max-sm:sr-only">Download</span></a></Button>
    </PictureDialog>}
  </>
})
