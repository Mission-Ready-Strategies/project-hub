import {createContext, Fragment, useContext} from 'react'
import {Search} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {SidebarTrigger, useSidebar} from '@/components/ui/sidebar'
import {Separator} from '@/components/ui/separator'
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from '@/components/ui/breadcrumb'
import {cn} from '@/lib/utils'

export const SearchContext = createContext(null)

export function TopBar({crumbs, children, className}) {
  const search = useContext(SearchContext)
  const {isMobile, open, openMobile} = useSidebar()
  // A narrow bar wraps: what a page marks order-last takes a second row.
  return <header className={cn('@container shrink-0 border-b bg-background', className)}>
    <div className="hub-bar flex min-h-14 min-w-0 items-center gap-2 px-1 sm:px-4 @max-3xl:flex-wrap">
      <SidebarTrigger aria-label="Toggle navigation" aria-expanded={isMobile ? openMobile : open}/>
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-5 max-sm:hidden"/>
      <Breadcrumb className="min-w-0 flex-1 @max-3xl:basis-0">
        <BreadcrumbList className="flex-nowrap">
          {crumbs.map(([label, href], i) => <Fragment key={i}>
            {i > 0 && <BreadcrumbSeparator className="max-sm:hidden"/>}
            <BreadcrumbItem className={cn('min-w-0', i < crumbs.length - 1 && 'max-sm:hidden')}>
              {i === crumbs.length - 1
                ? <BreadcrumbPage className="truncate font-medium max-sm:text-base">{label}</BreadcrumbPage>
                : href ? <BreadcrumbLink className="inline-flex items-center truncate" href={href}>{label}</BreadcrumbLink> : <span className="truncate">{label}</span>}
            </BreadcrumbItem>
          </Fragment>)}
        </BreadcrumbList>
      </Breadcrumb>
      {children && <div className="flex shrink-0 items-center gap-2 @max-3xl:contents">{children}</div>}
      {(isMobile || !open) && <Button variant="ghost" size="icon" aria-label="Search the hub" onClick={search}><Search/></Button>}
    </div>
  </header>
}
