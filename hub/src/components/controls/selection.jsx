import {Checkbox} from '@/components/ui/checkbox'

// A group and its children share the same independent selection control.
export function SelectionCheckbox({label, checked, ...props}) {
  return <Checkbox aria-label={label} checked={checked === 'mixed' ? 'indeterminate' : checked}
    className="rounded-md cursor-pointer data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground"
    {...props}/>
}

export {Switch} from '@/components/ui/switch'
