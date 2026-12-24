import {useEffect, useState} from 'react'
import {CircleAlert, RotateCw} from 'lucide-react'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'
import {SidebarInset, SidebarProvider} from '@/components/ui/sidebar'
import {Spinner} from '@/components/ui/spinner'
import {TooltipProvider} from '@/components/ui/tooltip'
import {Toaster} from '@/components/ui/sonner'
import {retryAll, useTrouble} from '@/hooks/use-live'
import {silence} from '@/lib/api'
import {statusLine} from '@/lib/place'
import {formatTime} from '@/lib/format'
import {useNavigation} from './go'
import {Menu, PhoneTabs} from './menu'
import {Net} from './net'
import {ProjectProvider} from './project'
import {ReviewProvider, useReview} from './review'
import {currentRoute, isPage, stagePages} from './routes'
import {RouteContext, SearchContext} from './top-bar'
import {useWaiting} from './waiting'
import {CommandSearch} from '@/features/search/command-search'
import {Overview} from '@/features/overview/overview'
import {Goals} from '@/features/goals/goals'
import {WorkPage} from '@/features/work/work-page'
import {Documents} from '@/features/documents/documents'
import {AssetReview} from '@/features/assets/asset-review'
import {Eyes} from '@/features/eyes/eyes'
import {Mockups} from '@/features/mockups/mockups'
import {Playground} from '@/features/playground/playground'
import {Agents} from '@/features/agents/agents'
import {Builds} from '@/features/agents/builds'
import {PlannedBuilds} from '@/features/planned-builds/planned-builds'
import {NotesPage} from '@/features/notes/notes-page'
import {Rules} from '@/features/rules/rules'
import {Sounds} from '@/features/sounds/sounds'
import {StoreArt} from '@/features/store-art/store-art'
import {pages as ownPages} from '@/own'

const screens = {
  '': Overview, agents: Agents, builds: Builds, tracker: WorkPage, milestones: WorkPage, goals: Goals, 'planned-builds': PlannedBuilds,
  assets: AssetReview, playground: Playground, mockups: Mockups, 'store-art': StoreArt, sounds: Sounds, eyes: Eyes, notes: NotesPage, rules: Rules, documents: Documents,
  ...Object.fromEntries(ownPages.map(p => [p.id, p.screen])),
}

// Something here is older than it should be: since when, why, and one key to ask again.
function Stale() {
  const trouble = useTrouble(), [asking, setAsking] = useState(false)
  if (!trouble) return null
  const again = async () => { setAsking(true); await retryAll(); setAsking(false) }
  return <div role="alert" className="flex shrink-0 items-center gap-2 border-b bg-muted py-2 pr-2 pl-4 text-sm">
    <CircleAlert className="size-4 shrink-0 text-destructive" aria-hidden/>
    <p className="min-w-0 flex-1 wrap-anywhere"><span className="font-medium">{trouble.error}</span> {formatTime(trouble.at, Date.now(), 'This is from')}.</p>
    <Button variant="outline" size="sm" className="max-sm:h-11" disabled={asking} onClick={again}>{asking ? <Spinner/> : <RotateCw/>}Try again</Button>
  </div>
}

function Frame({route, turn, onSearch}) {
  const waits = useWaiting(), closed = stagePages.has(route.page), [open, setOpen] = useState(!closed && innerWidth >= 1024), Screen = screens[route.page]
  // Pages with a stage get the room of the menu, and give it back. A small screen always keeps it for the page.
  useEffect(() => setOpen(!closed && innerWidth >= 1024), [closed])
  return <SidebarProvider open={open} onOpenChange={setOpen} className="h-dvh min-h-0">
    <a href="#page" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-md focus:border focus:bg-background focus:px-4 focus:py-3" onClick={e => { e.preventDefault(); document.getElementById('page')?.focus() }}>Go to the page</a>
    <Menu page={route.page} waits={waits} onSearch={onSearch}/>
    <SidebarInset id="page" tabIndex={-1} className="hub-main min-h-0 min-w-0 overflow-hidden outline-none">
      <Stale/>
      <RouteContext.Provider value={route}><SearchContext.Provider value={onSearch}>
        <Net key={turn} title={route.title}><Screen route={route}/></Net>
      </SearchContext.Provider></RouteContext.Provider>
      <PhoneTabs page={route.page} waits={waits}/>
      <p id={statusLine} role="status" className="sr-only"/>
    </SidebarInset>
  </SidebarProvider>
}

function Hub() {
  const {route, turn} = useNavigation(currentRoute, isPage), {name} = useReview()
  const [search, setSearch] = useState(false)
  useEffect(() => {
    // Pages that open one item name it themselves.
    const title = () => { if (!route.slug && !(route.page === 'assets' && location.hash.length > 1)) document.title = route.title + ' | ' + name }
    title()
    window.addEventListener('hashchange', title)
    return () => window.removeEventListener('hashchange', title)
  }, [route, name])
  useEffect(() => {
    const key = e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearch(open => !open)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return <ProjectProvider>
    <Frame {...{route, turn}} onSearch={() => setSearch(true)}/>
    <Net quiet open={search} onBreak={() => { setSearch(false); toast.error('Search could not open. Try again.') }}><CommandSearch open={search} onOpenChange={setSearch}/></Net>
  </ProjectProvider>
}

// Before the Hub has answered once there is nothing to show. It keeps asking by itself.
const Start = ({error}) => <main className="grid h-dvh place-items-center p-6 text-center">
  {error ? <div className="flex max-w-sm flex-col items-center gap-3">
    <CircleAlert className="size-6 text-destructive" aria-hidden/>
    <h1 className="font-display text-2xl font-semibold">{error === silence ? 'The Hub does not answer' : 'The Hub could not load'}</h1>
    <p className="text-muted-foreground">{error === silence ? 'This page opens by itself as soon as it does.' : error}</p>
    <Button variant="outline" className="h-11" onClick={() => location.reload()}><RotateCw/>Try again</Button>
  </div> : <Spinner className="late size-6"/>}
</main>

export function App() {
  return <TooltipProvider delayDuration={400}>
    <ReviewProvider fallback={error => <Start error={error}/>}><Hub/></ReviewProvider>
    <Toaster position="bottom-center" offset={{bottom: 'calc(1.5rem + var(--under))'}} mobileOffset={{bottom: 'calc(1rem + var(--under))'}}/>
  </TooltipProvider>
}
