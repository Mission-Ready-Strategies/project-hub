import {cn} from '@/lib/utils'

// Shared page frame for every workspace page: one width, one rhythm.
export function PageBody({className, children}) {
  // It is the frame for text that only a screen reader gets: without "relative" that text would make the window behind it scroll too.
  return <div className="hub-page relative min-h-0 flex-1 overflow-y-auto">
    <div className={cn('@container mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8', className)}>{children}</div>
  </div>
}

export function PageHeader({title, description, children}) {
  return <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
    <div className="mr-auto min-w-0 sm:flex-1">
      <h1 className="font-display text-2xl leading-tight sm:text-3xl font-semibold">{title}</h1>
      {description && <p className="mt-2 text-muted-foreground">{description}</p>}
    </div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </div>
}

export function SectionHeader({title, children}) {
  return <div className="flex min-h-9 flex-wrap items-center justify-between gap-3 border-b pb-2">
    <h2 className="text-base font-semibold">{title}</h2>
    {children}
  </div>
}

export const Nothing = ({children}) => <p className="py-4 text-muted-foreground">{children}</p>

export function Toolbar({className, children}) {
  return <div className={cn('mb-4 flex flex-wrap items-center gap-2', className)}>{children}</div>
}
