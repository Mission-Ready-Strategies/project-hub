import {Copy} from 'lucide-react'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'

export function CopyButton({text, label = 'Copy', name, ...props}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Copied')
    } catch { toast.error('The browser did not allow copying. Select the text instead.') }
  }
  return <Button type="button" variant="outline" size="sm" className="max-sm:h-11" aria-label={name ? label + ' ' + name : undefined} onClick={copy} {...props}><Copy/>{label}</Button>
}
