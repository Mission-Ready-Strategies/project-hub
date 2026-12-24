import {useEffect, useRef, useState} from 'react'
import {Check, Copy} from 'lucide-react'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'

// A page that did not come over https, and an old browser, copy only what is marked.
function copyMarked(text, beside) {
  const field = Object.assign(document.createElement('textarea'), {value: text, readOnly: true, className: 'sr-only'})
  beside.after(field); field.select()
  const done = document.execCommand('copy')
  field.remove(); beside.focus({preventScroll: true})
  return done
}

// It says "Copied" until the text is another one, so among several you see which you had.
export function CopyButton({text, label = 'Copy', name, ...props}) {
  const [had, setHad] = useState(null), button = useRef(null), done = had === text, Icon = done ? Check : Copy
  useEffect(() => { if (had !== null && had !== text) setHad(null) }, [had, text])
  async function copy() {
    const worked = await Promise.resolve(navigator.clipboard?.writeText(text).then(() => true)).catch(() => false) || copyMarked(text, button.current)
    if (worked) setHad(text)
    else toast.error('The browser did not allow copying. Mark the text and copy it.')
  }
  return <Button ref={button} type="button" size="sm" className="max-sm:h-11" onClick={copy} {...props}><Icon aria-hidden/><span aria-live="polite">{done ? 'Copied' : label}</span>{name && <span className="sr-only"> {name}</span>}</Button>
}
