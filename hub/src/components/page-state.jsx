import {useContext} from 'react'
import {CircleAlert, RotateCw} from 'lucide-react'
import {RouteContext} from '@/app/top-bar'
import {Button} from '@/components/ui/button'
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from '@/components/ui/empty'
import {Spinner} from '@/components/ui/spinner'

// Loading and failure states shared by every page that reads planning data.
export function PageState({data, error, label, children}) {
  const route = useContext(RouteContext)
  label ??= route ? 'the ' + route.title.toLowerCase() : 'this page'
  // What was read before stays on the page. The line above it says how old that is.
  if (error && !data) return <Empty className="flex-1">
    <EmptyHeader>
      <EmptyMedia><CircleAlert className="size-6 text-destructive"/></EmptyMedia>
      <EmptyTitle>Couldn't load {label}</EmptyTitle>
      <EmptyDescription>{error}</EmptyDescription>
    </EmptyHeader>
    <Button variant="outline" className="max-sm:h-11" onClick={() => location.reload()}><RotateCw/>Try again</Button>
  </Empty>
  if (!data) return <div role="status" className="late flex flex-1 items-center justify-center gap-2 text-muted-foreground"><Spinner/>Loading {label}</div>
  return children
}
