import {cn} from '@/lib/utils'

// A link inside a line of text. On a touch screen it is tall enough to tap, with its words still on the line.
export const TextLink = ({className, ...props}) => <a className={cn('inline-flex items-center rounded-md py-0.5 text-foreground wrap-anywhere hover:text-info max-sm:py-1.5 any-pointer-coarse:-my-2.5', className)} {...props}/>
