import {EllipsisVertical} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from '@/components/ui/dropdown-menu'

// Everything a row can do, behind one button.
export function RowMenu({id, name, children}) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button id={id} size="icon-sm" variant="ghost" aria-label={'More for ' + name} className="text-muted-foreground max-sm:size-11"><EllipsisVertical/></Button></DropdownMenuTrigger>
    <DropdownMenuContent aria-labelledby={id} align="end" className="min-w-44">{children}</DropdownMenuContent>
  </DropdownMenu>
}
export const RowAction = ({icon: Icon, children, ...props}) => <DropdownMenuItem className="max-sm:min-h-11" {...props}><Icon/>{children}</DropdownMenuItem>
