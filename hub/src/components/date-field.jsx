import {useState} from 'react'
import {CalendarDays} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Calendar} from '@/components/ui/calendar'
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover'
import {Dialog, DialogContent, DialogTitle, DialogTrigger} from '@/components/ui/dialog'
import {useMediaQuery} from '@/hooks/use-media-query'
import {formatDate} from '@/lib/format'

const toIso = date => date ? date.toLocaleDateString('sv-SE') : ''
const fromIso = value => value ? new Date(value + 'T12:00:00') : undefined

export function DateField({id, value, onChange, placeholder = 'Choose a date', clearable = true}) {
  const [open, setOpen] = useState(false)
  const sheet = useMediaQuery('(any-pointer: coarse), (width < 600px), (height < 540px)')
  const pick = date => {
    if (date || clearable) onChange(toIso(date))
    setOpen(false)
  }
  const trigger = <Button type="button" id={id} variant="outline" className="w-full justify-start border-input font-normal data-[empty=true]:text-muted-foreground" data-empty={!value}>
    <CalendarDays/>{formatDate(value) || placeholder}
  </Button>
  const calendar = <div className="min-h-0 overflow-y-auto">
    <Calendar autoFocus mode="single" selected={fromIso(value)} defaultMonth={fromIso(value)} onSelect={pick}/>
    {clearable && value && <div className="border-t p-2">
      <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => pick()}>Clear date</Button>
    </div>}
  </div>
  if (sheet) return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent aria-describedby={undefined} className="date-sheet">
      <DialogTitle>{placeholder}</DialogTitle>
      {calendar}
    </DialogContent>
  </Dialog>
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>{trigger}</PopoverTrigger>
    <PopoverContent className="w-auto p-0" align="start">{calendar}</PopoverContent>
  </Popover>
}
