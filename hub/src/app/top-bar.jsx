import {createContext, Fragment, useContext} from 'react'
import {ArrowLeft, Search} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {SidebarTrigger, useSidebar} from '@/components/ui/sidebar'
import {Separator} from '@/components/ui/separator'
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from '@/components/ui/breadcrumb'
import {cn} from '@/lib/utils'
import {stagePages} from './routes'

export const SearchContext = createContext(null)
export const RouteContext = createContext(null)

export function TopBar({crumbs, children, className}) {
  const search = useContext(SearchContext), route = useContext(RouteContext)
  const {isMobile, open} = useSidebar(), up = crumbs.length > 1 && crumbs.at(-2)
  // A page inside another one starts with that one. The first word of any other is where it stands in the menu; a daily page stands on its own.
  const trail = up && !up[1] && route ? [...route.daily ? [] : [[route.section]], ...crumbs.slice(1)] : crumbs
  // On a phone there is one step back: to the page it is in, or from one goal or version to all of them. Pages with a stage have their own "All".
  const back = up?.[1] ? up : route?.slug && !stagePages.has(route.page) && [route.title, '/' + route.page]
  return <header className={cn('hub-bar flex h-14 min-w-0 shrink-0 items-center gap-2 border-b bg-background px-1 sm:px-4', className)}>
    {isMobile ? back && <Button asChild variant="ghost" size="icon"><a href={back[1]} aria-label={'Back to ' + back[0]}><ArrowLeft/></a></Button>
      : <><SidebarTrigger aria-label={open ? 'Close the menu' : 'Open the menu'} aria-expanded={open}/><Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-5"/></>}
    <Breadcrumb className={cn('min-w-0 flex-1', isMobile && !back && 'pl-3')}>
      <BreadcrumbList className="flex-nowrap">
        {trail.map(([label, href], i) => <Fragment key={i}>
          {i > 0 && <BreadcrumbSeparator className="max-sm:hidden"/>}
          <BreadcrumbItem className={cn('min-w-0', i < trail.length - 1 && 'max-sm:hidden')}>
            {i === trail.length - 1
              ? <BreadcrumbPage className="truncate font-medium max-sm:text-base">{label}</BreadcrumbPage>
              : href ? <BreadcrumbLink className="inline-flex items-center truncate" href={href}>{label}</BreadcrumbLink> : <span className="truncate">{label}</span>}
          </BreadcrumbItem>
        </Fragment>)}
      </BreadcrumbList>
    </Breadcrumb>
    {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    {(isMobile || !open) && <Button variant="ghost" size="icon" aria-label="Search the Hub" onClick={search}><Search/></Button>}
  </header>
}
