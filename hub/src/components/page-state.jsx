import {CircleAlert} from 'lucide-react'
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from '@/components/ui/empty'
import {Spinner} from '@/components/ui/spinner'

// Loading and failure states shared by every page that reads planning data.
export function PageState({data, error, label = 'the planning files', children}) {
  if (error) return <Empty className="flex-1">
    <EmptyHeader>
      <EmptyMedia><CircleAlert className="size-6 text-destructive"/></EmptyMedia>
      <EmptyTitle>Couldn't load {label}</EmptyTitle>
      <EmptyDescription>{error}</EmptyDescription>
    </EmptyHeader>
  </Empty>
  if (!data) return <div role="status" className="flex flex-1 items-center justify-center gap-2 text-muted-foreground"><Spinner/>Loading {label}</div>
  return children
}
