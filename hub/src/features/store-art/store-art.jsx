import {useMemo, useState} from 'react'
import {ChevronLeft, ChevronRight, Download, MessageSquareText} from 'lucide-react'
import {TopBar} from '@/app/top-bar'
import {useReview} from '@/app/review'
import {PageBody, PageHeader, SectionHeader} from '@/components/page'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyTitle} from '@/components/ui/empty'
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog'
import {cn} from '@/lib/utils'

// Every picture people see before they are in the game or app, by where they see it.
// They are assets like any other; an id that starts with store- puts one here.
const GROUPS = [
  {id: 'icon', title: 'Icon', words: 'The square people see in lists and in search.', match: /^store-icon/, square: true},
  {id: 'thumbnails', title: 'Thumbnails', words: 'The wide pictures at the top of the store page, in this order.', match: /^store-thumb-/},
  {id: 'ads', title: 'Ads', words: 'Pictures for the paid ads.', match: /^store-ad-/},
  {id: 'passes', title: 'Things to buy', words: 'What people see when they buy something.', match: /^store-(pass|product)-/, square: true},
  {id: 'badges', title: 'Badges', words: 'Earned by playing and shown on a profile.', match: /^store-badge-/, square: true},
]
// "Ad picture, At the counter" is "At the counter" under its own heading.
const short = name => {
  const words = name.replace(/^(Ad( picture)?|Icon|Pass icon|Product icon|Badge \d+|Thumbnail \d+), /, '')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function StoreArt() {
  const {assets} = useReview()
  const groups = useMemo(() => GROUPS.map(group => ({...group, pictures: assets.filter(a => group.match.test(a.id) && a.files[0].kind === 'image').toSorted((a, b) => a.id.localeCompare(b.id, undefined, {numeric: true}))
    .map(a => ({id: a.id, url: a.files[0].url, name: short(a.name), file: a.files[0].path.split('/').pop(), group: group.title, square: group.square}))})).filter(g => g.pictures.length), [assets])
  const all = groups.flatMap(g => g.pictures)
  const [open, setOpen] = useState(null)
  const at = all.findIndex(p => p.id === open)
  const picture = all[at]
  const step = by => setOpen(all[(at + by + all.length) % all.length].id)
  return <>
    <TopBar crumbs={[['Review'], ['Store art']]}/>
    <PageBody>
      <PageHeader title="Store art" description={all.length > 0 && 'Open a picture to see it large, download it or leave a note on it.'}/>
      {!all.length && <Empty className="border py-12"><EmptyHeader><EmptyTitle>No store art yet</EmptyTitle>
        <EmptyDescription>Give a picture in assets an id that starts with store-icon, store-thumb, store-ad, store-product or store-badge, and it shows here.</EmptyDescription></EmptyHeader></Empty>}
      {groups.length > 1 && <nav aria-label="Kinds of picture" className="mb-6 flex flex-wrap gap-2">
        {groups.map(g => <Button key={g.id} asChild variant="outline" size="sm" className="max-sm:h-11"><a href={'#' + g.id}>{g.title}<span className="text-muted-foreground tabular-nums">{g.pictures.length}</span></a></Button>)}
      </nav>}
      <div className="space-y-10 pb-10">
        {groups.map(g => <section key={g.id} id={g.id} aria-label={g.title} className="scroll-mt-4">
          <SectionHeader title={g.title}/>
          <p className="pt-2 pb-4 text-sm text-muted-foreground">{g.words}</p>
          <ul className={cn('grid gap-4', g.pictures.length === 1 ? g.square ? 'max-w-64' : 'max-w-md' : g.square ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6' : 'sm:grid-cols-2 lg:grid-cols-3')}>
            {g.pictures.map(p => <li key={p.id}>
              <Button variant="ghost" className="h-auto w-full flex-col items-start gap-2 p-0 whitespace-normal hover:bg-transparent" onClick={() => setOpen(p.id)}>
                <img src={p.url} alt="" loading="lazy" decoding="async" className={cn('w-full rounded-md object-cover', g.square ? 'aspect-square' : 'aspect-video')}/>
                <span className="text-left text-sm font-medium">{p.name}</span>
              </Button>
            </li>)}
          </ul>
        </section>)}
      </div>
    </PageBody>
    <Dialog open={!!picture} onOpenChange={on => {if (!on) setOpen(null)}}>
      {picture && <DialogContent className={cn('gap-3', picture.square ? 'sm:max-w-xl' : 'sm:max-w-5xl')}
        onKeyDown={e => {if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1)}}>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>{picture.name}</DialogTitle>
          <DialogDescription>{picture.group}</DialogDescription>
        </DialogHeader>
        <img src={picture.url} alt={picture.name} style={{maxHeight: '70dvh'}} className={cn('mx-auto w-full rounded-md object-contain', picture.square ? 'aspect-square' : 'aspect-video')}/>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" className="size-11" aria-label="Picture before" onClick={() => step(-1)}><ChevronLeft/></Button>
          <Button size="icon" variant="outline" className="size-11" aria-label="Next picture" onClick={() => step(1)}><ChevronRight/></Button>
          <Button asChild variant="outline" className="ml-auto h-11"><a href={'/assets#' + picture.id}><MessageSquareText/>Leave a note</a></Button>
          <Button asChild variant="outline" className="h-11"><a href={picture.url} download={picture.file} aria-label="Download"><Download/><span className="max-sm:sr-only">Download</span></a></Button>
        </div>
      </DialogContent>}
    </Dialog>
  </>
}
