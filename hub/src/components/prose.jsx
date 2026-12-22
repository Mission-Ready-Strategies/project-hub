import {useState} from 'react'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table'
import {pictureUrl} from '@/features/documents/pictures'
import {cn} from '@/lib/utils'

// Links are written relative to Planning/Documents. Pictures go through the
// document picture route; other documents and mockups open in the hub.
function link(url = '') {
  if (/^(https?:|\/[^/]|#)/.test(url)) return url
  const doc = url.match(/^(?:\.\/)?([\w-]+)\.md(#.*)?$/)
  if (doc) return '/documents/' + doc[1] + (doc[2] || '')
  const mock = url.match(/^(?:\.\.\/)?mockups\/(.+)$/)
  return mock ? '/mockups/' + mock[1] : pictureUrl(url)
}

function Picture({src, alt, title}) {
  const [failed, setFailed] = useState(null), url = pictureUrl(src)
  return <span className="my-6 block">
    {!url || failed === url ? <span className="text-muted-foreground">{alt || 'This picture could not be shown.'}</span> : <a href={url} target="_blank" rel="noopener" className="block">
      <img src={url} alt={alt || ''} loading="lazy" onError={() => setFailed(url)} className="h-auto w-full rounded-md border"/></a>}
    {title && <span className="mt-2 block text-sm text-muted-foreground">{title}</span>}
  </span>
}

// Keep each column name beside its value when narrow tables stack.
const tableLabels = () => function visit(node) {
  if (node.type === 'table') {
    const text = n => n.value ?? n.children?.map(text).join('') ?? ''
    const labels = node.children[0].children.map(text)
    for (const row of node.children.slice(1)) row.children.forEach((cell, i) => { cell.data = {hProperties: {'data-label': labels[i]}} })
  }
  node.children?.forEach(visit)
}

const plain = ({node, ...props}) => props
const parts = {
  h1: p => <h1 className="mb-6 text-3xl leading-tight font-semibold" {...plain(p)}/>,
  h2: p => <h2 className="mt-10 mb-3 text-xl font-semibold" {...plain(p)}/>,
  h3: p => <h3 className="mt-8 mb-2 text-base font-semibold" {...plain(p)}/>,
  p: p => <p className="my-4" {...plain(p)}/>,
  ul: p => <ul className="my-4 list-disc pl-6" {...plain(p)}/>,
  ol: p => <ol className="my-4 list-decimal pl-6" {...plain(p)}/>,
  li: p => <li className="my-1.5" {...plain(p)}/>,
  blockquote: p => <blockquote className="my-4 pl-6 text-muted-foreground italic" {...plain(p)}/>,
  hr: () => <hr className="my-8"/>,
  code: ({node, className, ...p}) => <code className="rounded-md bg-muted px-1 py-0.5 font-mono text-sm" {...p}/>,
  pre: p => <pre className="my-4 overflow-x-auto rounded-md border bg-muted p-4 font-mono text-sm leading-relaxed [&_code]:bg-transparent [&_code]:p-0" {...plain(p)}/>,
  table: p => <div className="hub-rows my-6 rounded-md border text-sm"><Table {...plain(p)}/></div>,
  thead: p => <TableHeader {...plain(p)}/>, tbody: p => <TableBody {...plain(p)}/>, tr: p => <TableRow {...plain(p)}/>,
  th: p => <TableHead className="whitespace-normal" {...plain(p)}/>, td: p => <TableCell className="align-top whitespace-normal" {...plain(p)}/>,
  a: ({href, children}) => link(href) ? <a href={link(href)} className="text-info hover:text-foreground">{children}</a> : <span>{children}</span>,
  img: Picture,
}

export function Prose({children, className}) {
  return <article className={cn('@container max-w-3xl text-base leading-relaxed wrap-anywhere', className)}><Markdown remarkPlugins={[gfm, tableLabels]} components={parts}>{children}</Markdown></article>
}
