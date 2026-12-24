import {createContext, useContext, useState} from 'react'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from '@/components/ui/table'
import {home, mockupName, pathFrom, pictureUrl} from '@/features/documents/pictures'
import {cn} from '@/lib/utils'

// The folder the text lies in, because its links are written from there, and what another document is called in the
// address of its page.
export const Place = createContext({folder: home, idOf: file => file.match(/^Planning\/Documents\/([\w-]+)\.md$/)?.[1]})

// Other documents and mockups open in the hub, pictures go through the route for them. Nothing for what the hub cannot show.
function link(url = '', {folder, idOf}) {
  if (/^(https?:|\/[^/]|#)/.test(url)) return url
  const file = pathFrom(folder, url), doc = file && idOf(file)
  if (doc) return '/documents/' + doc + (url.match(/#.*$/)?.[0] || '')
  return mockupName(file) ? '/mockups/' + mockupName(file) : pictureUrl(url, folder)
}
function Link({href, children}) {
  const url = link(href, useContext(Place))
  return url ? <a href={url} className="text-info hover:text-foreground">{children}</a> : <span>{children}</span>
}

function Picture({src, alt, title}) {
  const [failed, setFailed] = useState(null), {folder} = useContext(Place), url = pictureUrl(src, folder)
  return <span className="my-6 block">
    {!url || failed === url ? <span className="text-muted-foreground">{alt || 'This picture could not be shown.'}</span> : <a href={url} target="_blank" rel="noopener" className="block">
      <img src={url} alt={alt || ''} loading="lazy" onError={() => setFailed(url)} className="h-auto w-full rounded-md border"/></a>}
    {title && <span className="mt-2 block text-sm text-muted-foreground">{title}</span>}
  </span>
}

// A number, with at most a sign before it and a unit after it.
const figure = /^[-+~<>$]*\d[\d.,]*\s?(%|¢|x|k|m|s|h|min)?$/i
// Keep each column name beside its value when narrow tables stack, and set columns of figures as figures.
const tableLabels = () => function visit(node) {
  if (node.type === 'table') {
    const text = n => n.value ?? n.children?.map(text).join('') ?? ''
    const [head, ...rows] = node.children, labels = head.children.map(text), said = i => rows.map(r => text(r.children[i] || {}).trim()).filter(Boolean)
    const figures = labels.map((_, i) => i > 0 && said(i).length > 0 && said(i).every(t => figure.test(t)))
    head.children.forEach((cell, i) => { cell.data = {hProperties: {'data-numeric': figures[i] || undefined}} })
    for (const row of rows) row.children.forEach((cell, i) => { cell.data = {hProperties: {'data-label': labels[i], 'data-numeric': figures[i] || undefined}} })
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
  table: p => <div className="my-6 leading-normal"><Table {...plain(p)}/></div>,
  thead: p => <TableHeader {...plain(p)}/>, tbody: p => <TableBody {...plain(p)}/>, tr: p => <TableRow {...plain(p)}/>,
  th: p => <TableHead className="whitespace-normal" {...plain(p)}/>, td: p => <TableCell {...plain(p)}/>,
  a: Link,
  img: Picture,
}

export function Prose({children, className}) {
  return <article className={cn('@container max-w-3xl text-base leading-relaxed wrap-anywhere', className)}><Markdown remarkPlugins={[gfm, tableLabels]} components={parts}>{children}</Markdown></article>
}
