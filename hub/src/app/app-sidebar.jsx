import {Search} from 'lucide-react'
import {useSidebar, Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail} from '@/components/ui/sidebar'
import {Kbd, KbdGroup} from '@/components/ui/kbd'
import {openNotes, useReview} from './review'
import {navigation} from './routes'

const command = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'

export function AppSidebar({page, onSearch}) {
  const {name, tagline, reviews} = useReview()
  const {setOpenMobile} = useSidebar()
  const close = () => setOpenMobile(false)
  const waiting = type => Object.values(reviews).filter(r => r.type === type && r.status === 'Ready for review').length
  const counts = {
    assets: waiting('asset'), mockups: waiting('mockup'), playground: waiting('playground'),
    notes: Object.values(reviews).reduce((n, r) => n + openNotes(r).length, 0),
  }
  return <Sidebar collapsible="offcanvas">
    <SidebarHeader className="gap-3 p-3">
      <a onClick={close} href="/" className="flex items-center gap-3 rounded-md p-1.5 hover:bg-sidebar-accent">
        <img alt="" src="/icon" width="40" height="40" className="size-10 shrink-0 rounded-md object-cover"/>
        <span className="min-w-0">
          <span className="block truncate font-display text-lg leading-tight font-semibold">{name}</span>
          {tagline && <span className="block truncate text-xs text-muted-foreground">{tagline}</span>}
        </span>
      </a>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton aria-label="Search the hub" onClick={() => {close(); onSearch()}} className="h-10 border bg-background py-1 text-muted-foreground">
            <Search/><span>Search</span>
            <KbdGroup className="ml-auto pointer-coarse:hidden"><Kbd>{command}</Kbd><Kbd>K</Kbd></KbdGroup>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>
    <SidebarContent>
      <nav aria-label="Hub pages">
        {navigation.map(([group, links]) => <SidebarGroup key={group}>
          <SidebarGroupLabel>{group}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {links.map(([id, label, Icon]) => <SidebarMenuItem key={id}>
                <SidebarMenuButton asChild isActive={page === id}>
                  <a onClick={close} href={'/' + id} aria-current={page === id ? 'page' : undefined}><Icon/><span>{label}</span></a>
                </SidebarMenuButton>
                {counts[id] > 0 && <SidebarMenuBadge className="pointer-coarse:top-1/2 pointer-coarse:-translate-y-1/2">
                  {counts[id]}<span className="sr-only">{id === 'feedback' ? ' open notes' : ' ready for review'}</span></SidebarMenuBadge>}
              </SidebarMenuItem>)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>)}
      </nav>
    </SidebarContent>
    <SidebarRail className="pointer-coarse:hidden"/>
  </Sidebar>
}
