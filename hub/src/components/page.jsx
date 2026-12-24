import {Button} from '@/components/ui/button'
import {cn} from '@/lib/utils'

// Shared page frame for every workspace page: one width, one rhythm.
export function PageBody({className, children}) {
  // It is the frame for text that only a screen reader gets: without "relative" that text would make the window behind it scroll too.
  return <div className="hub-page relative min-h-0 flex-1 overflow-y-auto">
    {/* A page of text is narrower, but starts on the same line as every other, so the title stays put from page to page. */}
    <div className="mx-auto w-full max-w-6xl"><div className={cn('@container px-4 pt-6 pb-16 sm:px-6 lg:px-10 lg:pt-8', className)}>{children}</div></div>
  </div>
}

export function PageHeader({title, description, children}) {
  return <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
    <div className="mr-auto min-w-0 sm:flex-1">
      <h1 className="font-display text-2xl leading-tight sm:text-3xl font-semibold">{title}</h1>
      {description && <p className="mt-2 max-w-xl text-muted-foreground">{description}</p>}
    </div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </div>
}

export {SectionHeader} from './section'

export const Nothing = ({children}) => <p className="py-4 text-muted-foreground">{children}</p>

// The rest of a long list, one press away. Its words stand on the line of the list.
export const More = ({className, ...props}) => <Button variant="ghost" size="sm" className={cn('mt-2 -ml-3 text-muted-foreground max-sm:h-11', className)} {...props}/>

export function Toolbar({className, children}) {
  return <div className={cn('mb-4 flex flex-wrap items-center gap-2', className)}>{children}</div>
}
