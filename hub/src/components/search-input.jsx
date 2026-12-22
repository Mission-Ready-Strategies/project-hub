import {Search, X} from 'lucide-react'
import {InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput} from '@/components/ui/input-group'
import {cn} from '@/lib/utils'

export function SearchInput({value, onChange, label, inputRef, className}) {
  return <InputGroup className={cn('w-full sm:w-72', className)}>
    <InputGroupAddon><Search/></InputGroupAddon>
    <InputGroupInput ref={inputRef} type="search" name="query" aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)}/>
    {value && <InputGroupAddon align="inline-end">
      <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => onChange('')}><X/></InputGroupButton>
    </InputGroupAddon>}
  </InputGroup>
}
