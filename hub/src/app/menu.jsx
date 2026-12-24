import {ChevronRight, LayoutGrid, Search} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from '@/components/ui/collapsible'
import {Kbd, KbdGroup} from '@/components/ui/kbd'
import {Sheet, SheetContent, SheetDescription, SheetTitle} from '@/components/ui/sheet'
import {Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar} from '@/components/ui/sidebar'
import {useFold} from '@/components/fold'
import {useFolds} from '@/hooks/use-folds'
import {cn} from '@/lib/utils'
import {useReview} from './review'
import {main, rest, short} from './routes'

const command = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
// A long line holds nothing up. A number that never goes down only teaches people to look past numbers, so it stands at its own page alone.
const few = 12
const sum = (links, waits) => links.reduce((n, [id]) => n + (waits[id] > few ? 0 : waits[id] || 0), 0)

const Count = ({n, className}) => n > 0 && <span className={cn('text-xs font-semibold tabular-nums', className)}><span className="sr-only">, </span>{n}<span className="sr-only"> waiting for you</span></span>

const Entry = ({link: [id, label, Icon], here, n, onClick}) => <SidebarMenuItem>
  <SidebarMenuButton asChild isActive={here === id}>
    <a onClick={onClick} href={'/' + id} aria-current={here === id ? 'page' : undefined}><Icon/><span className="min-w-0 truncate">{label}</span><Count n={n} className="ml-auto"/></a>
  </SidebarMenuButton>
</SidebarMenuItem>

function Group({title, links, here, waits, folds}) {
  const fold = useFold(folds, title, links.some(([id]) => id === here))
  return <Collapsible asChild {...fold}><SidebarGroup className="py-0.5">
    <CollapsibleTrigger asChild>
      <SidebarMenuButton className="group/fold text-muted-foreground"><ChevronRight className="transition-transform group-data-[state=open]/fold:rotate-90"/><span>{title}</span>{!fold.open && <Count n={sum(links, waits)} className="ml-auto text-foreground"/>}</SidebarMenuButton>
    </CollapsibleTrigger>
    {/* Folded links stay in the page, hidden: scripts/check-pages.mjs reads from here which pages there are. */}
    <CollapsibleContent asChild forceMount><SidebarGroupContent className="pt-1 pb-2 data-[state=closed]:hidden"><SidebarMenu>
      {links.map(link => <Entry key={link[0]} {...{link, here}} n={waits[link[0]]}/>)}
    </SidebarMenu></SidebarGroupContent></CollapsibleContent>
  </SidebarGroup></Collapsible>
}

// On a computer: the daily pages first, the others folded under what they are about.
function SideMenu({here, waits, onSearch}) {
  const {name, tagline} = useReview(), folds = useFolds('hub.menu.folds')
  return <Sidebar collapsible="offcanvas">
    <SidebarHeader className="gap-3 p-3">
      <a href="/" className="flex items-center gap-3 rounded-md p-1.5 hover:bg-sidebar-accent">
        <img alt="" src="/icon-180.png" width="40" height="40" className="size-10 shrink-0 rounded-md object-cover"/>
        <span className="min-w-0">
          <span className="block truncate font-display text-lg leading-tight font-semibold">{name}</span>
          {tagline && <span className="block truncate text-xs text-muted-foreground">{tagline}</span>}
        </span>
      </a>
      <SidebarMenu><SidebarMenuItem>
        <SidebarMenuButton aria-label="Search the Hub" onClick={onSearch} className="h-10 border bg-background py-1 text-muted-foreground">
          <Search/><span>Search</span>
          <KbdGroup className="ml-auto pointer-coarse:hidden"><Kbd>{command}</Kbd><Kbd>K</Kbd></KbdGroup>
        </SidebarMenuButton>
      </SidebarMenuItem></SidebarMenu>
    </SidebarHeader>
    <SidebarContent>
      <nav aria-label="Hub pages">
        <SidebarGroup className="pb-3"><SidebarGroupContent><SidebarMenu>{main.map(link => <Entry key={link[0]} {...{link, here}} n={waits[link[0]]}/>)}</SidebarMenu></SidebarGroupContent></SidebarGroup>
        {rest.map(([title, links]) => <Group key={title} {...{title, links, here, waits, folds}}/>)}
      </nav>
    </SidebarContent>
    <SidebarRail className="pointer-coarse:hidden"/>
  </Sidebar>
}

// On a phone everything else comes up from below, all of it in sight at once.
function MoreSheet({here, waits, onSearch}) {
  const {openMobile, setOpenMobile} = useSidebar(), close = () => setOpenMobile(false)
  return <Sheet open={openMobile} onOpenChange={setOpenMobile}>
    <SheetContent side="bottom" className="more-sheet gap-0 rounded-t-md bg-sidebar text-sidebar-foreground"
      onCloseAutoFocus={e => { e.preventDefault(); document.getElementById('more-pages')?.focus() }}>
      <SheetTitle className="flex h-14 shrink-0 items-center px-4 font-display text-lg">More pages</SheetTitle>
      <SheetDescription className="sr-only">Every page that is not in the bar at the bottom.</SheetDescription>
      <nav aria-label="More pages" className="min-h-0 overflow-y-auto px-2">
        {rest.map(([title, links]) => <section key={title} className="pb-3">
          <h2 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{title}</h2>
          <ul className="grid grid-cols-2 gap-x-2">{links.map(link => <Entry key={link[0]} {...{link, here}} n={waits[link[0]]} onClick={close}/>)}</ul>
        </section>)}
      </nav>
      <div className="shrink-0 px-4 pt-1 pb-3">
        <Button variant="outline" className="h-12 w-full justify-start gap-3 font-normal text-muted-foreground" onClick={() => { close(); onSearch() }}><Search/>Search the Hub</Button>
      </div>
    </SheetContent>
  </Sheet>
}

export function Menu({page, waits, onSearch}) {
  const {isMobile} = useSidebar()
  const Shown = isMobile ? MoreSheet : SideMenu
  return <Shown {...{here: page, waits, onSearch}}/>
}

const tab = 'hub-tab flex h-full w-full min-w-0 flex-col gap-1 rounded-md px-1 text-xs'
const chosen = on => on ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground' : 'font-normal text-sidebar-foreground'
// The daily pages, under the thumb. Pressing the one that is open goes back to its top.
export function PhoneTabs({page: here, waits}) {
  const {isMobile, openMobile, setOpenMobile} = useSidebar()
  if (!isMobile) return null
  const inside = main.some(([id]) => id === here)
  return <nav aria-label="Main pages" className="hub-tabs shrink-0 border-t bg-sidebar">
    <ul className="grid h-16 auto-cols-fr grid-flow-col gap-1 p-1">
      {main.map(([id, label, Icon]) => <li key={id} className="min-w-0"><Button asChild variant="ghost" className={cn(tab, chosen(here === id))}>
        <a href={'/' + id} aria-label={short[id] && label + (waits[id] ? ', ' + waits[id] + ' waiting for you' : '')} aria-current={here === id ? 'page' : undefined}><span className="flex items-center gap-1"><Icon className="size-5"/><Count n={waits[id]}/></span><span className="max-w-full truncate">{short[id] || label}</span></a>
      </Button></li>)}
      <li className="min-w-0"><Button id="more-pages" variant="ghost" className={cn(tab, chosen(!inside))} aria-haspopup="dialog" aria-expanded={openMobile} onClick={() => setOpenMobile(true)}>
        <span className="flex items-center gap-1"><LayoutGrid className="size-5"/><Count n={rest.reduce((n, [, links]) => n + sum(links, waits), 0)}/></span><span>More</span>
      </Button></li>
    </ul>
  </nav>
}
