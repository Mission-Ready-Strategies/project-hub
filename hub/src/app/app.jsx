import {useEffect, useRef, useState} from 'react'
import {CircleAlert} from 'lucide-react'
import {keepFocus, statusLine} from '@/lib/place'
import {SidebarInset, SidebarProvider} from '@/components/ui/sidebar'
import {Spinner} from '@/components/ui/spinner'
import {TooltipProvider} from '@/components/ui/tooltip'
import {Toaster} from '@/components/ui/sonner'
import {AppSidebar} from './app-sidebar'
import {useRoute} from './navigate'
import {ProjectProvider} from './project'
import {ReviewProvider, useReview} from './review'
import {stagePages, steadyPages} from './routes'
import {SearchContext} from './top-bar'
import {CommandSearch} from '@/features/search/command-search'
import {Overview} from '@/features/overview/overview'
import {Goals} from '@/features/goals/goals'
import {PlannedBuilds} from '@/features/planned-builds/planned-builds'
import {WorkPage} from '@/features/work/work-page'
import {Documents} from '@/features/documents/documents'
import {AssetReview} from '@/features/assets/asset-review'
import {Eyes} from '@/features/eyes/eyes'
import {Mockups} from '@/features/mockups/mockups'
import {Playground} from '@/features/playground/playground'
import {Agents} from '@/features/agents/agents'
import {Builds} from '@/features/agents/builds'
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

function Hub() {
  const route = useRoute(), main = useRef()
  const [search, setSearch] = useState(false)
  const {name, offline} = useReview()
  const Screen = screens[route.page]
  useEffect(() => {
    // Pages that open one item name it themselves.
    if (!route.slug && !(route.page === 'assets' && location.hash.length > 1)) document.title = route.title + ' | ' + name
  }, [name, route])
  // A new page starts at its top, for the keyboard and for screen readers too. A move
  // inside one page leaves the focus where it is, unless what held it is gone.
  const page = useRef(route.page)
  useEffect(() => {
    const other = page.current !== route.page
    page.current = route.page
    if (!route.visit) return
    if (other) main.current?.focus({preventScroll: true})
    else keepFocus(main.current)
  }, [route.visit])
  // Opened or closed by hand, the navigation stays that way until the next page.
  const [chosen, setChosen] = useState({}), navigation = chosen.page === route.page ? chosen.open : !stagePages.has(route.page)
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
    <SidebarProvider open={navigation} onOpenChange={open => setChosen({page: route.page, open})} className="h-dvh min-h-0">
      <AppSidebar page={route.page} onSearch={() => setSearch(true)}/>
      <SidebarInset ref={main} tabIndex={-1} className="hub-main outline-none min-h-0 min-w-0 overflow-hidden">
        {offline && <p role="alert" className="flex items-center gap-2 border-b bg-muted px-4 py-2 text-sm"><CircleAlert className="size-4 shrink-0 text-destructive"/>{offline} This page shows what it last read.</p>}
        <SearchContext.Provider value={() => setSearch(true)}>
          <Screen key={steadyPages.has(route.page) ? route.page : route.visit} route={route}/>
        </SearchContext.Provider>
      </SidebarInset>
    </SidebarProvider>
    <CommandSearch open={search} onOpenChange={setSearch}/>
    <p id={statusLine} role="status" className="sr-only"/>
  </ProjectProvider>
}

export function App() {
  return <TooltipProvider delayDuration={400}>
    <ReviewProvider fallback={error => <main className="grid h-dvh place-items-center p-6 text-center">
      {error ? <div><h1 className="text-2xl font-semibold">The hub could not load</h1><p className="mt-2 text-muted-foreground">{error}</p></div> : <Spinner className="size-6"/>}
    </main>}><Hub/></ReviewProvider>
    <Toaster position="bottom-center"/>
  </TooltipProvider>
}
