import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {Button} from '@/components/ui/button'
import {Collapsible, CollapsibleContent} from '@/components/ui/collapsible'
import {FoldTitle} from '@/components/fold'
import {Prose} from '@/components/prose'
import {useIsMobile} from '@/hooks/use-mobile'
import {find, shorten, slug, split} from './markdown'
import {clearWords, showWords} from './place'
import {css} from './reader-css'

// What is longer opens as its headings: about three screens of a phone, about ten hand widths of a computer.
const LONG = 9000, LONG_ON_A_PHONE = 3500
// How much of an introduction stands above the parts on a phone.
const INTRO = 900

const asked = () => { try { return decodeURIComponent(location.hash.slice(1)) } catch { return '' } }

// A table of short figures in many columns says something only as a table.
function setTables(box) {
  for (const frame of box.querySelectorAll('[data-slot=table-container]')) {
    const table = frame.firstElementChild, heads = [...table.tHead?.rows[0]?.cells || []], rows = [...table.tBodies[0]?.rows || []]
    if (heads.length < 4 || heads.slice(1).some(h => h.textContent.length > 24) || !rows.length) continue
    if (rows.some(r => r.querySelector('img') || [...r.cells].slice(1).some(c => c.textContent.length > 14))) continue
    frame.removeAttribute('data-stack')
    frame.dataset.figures = ''
    if (frame.scrollWidth <= frame.clientWidth + 1) continue
    frame.dataset.moves = ''
    frame.tabIndex = 0
    frame.setAttribute('role', 'region')
    frame.setAttribute('aria-label', 'Table: ' + heads.map(h => h.textContent.trim()).filter(Boolean).slice(0, 3).join(', '))
  }
}

function Text({children}) {
  const box = useRef(null)
  useLayoutEffect(() => setTables(box.current), [children])
  return <div ref={box}><Prose>{children}</Prose></div>
}

// A part and, when it is long itself, its own parts. The heading of an open part stays in view, so it can be closed from anywhere in it.
function Part({part, as = 'h2', open, turn}) {
  const on = open.has(part.key), box = useRef(null)
  const change = next => {
    turn(part.key, next)
    // Closed from far down, the page would stand somewhere below it.
    if (!next) requestAnimationFrame(() => requestAnimationFrame(() => box.current?.scrollIntoView({block: 'nearest'})))
  }
  return <Collapsible asChild open={on} onOpenChange={change}><section ref={box}>
    <FoldTitle as={as} look="section" title={part.title} className={'[&>button]:min-h-11 [&>button]:font-sans' + (on && !part.parts ? ' sticky top-0 z-10 bg-background' : '')}/>
    <CollapsibleContent className={part.parts ? 'pb-6 pl-4' : 'pb-6'}>
      {part.text.trim() && <Text>{part.text}</Text>}
      {part.parts?.map(p => <Part key={p.key} part={p} as="h3" open={open} turn={turn}/>)}
    </CollapsibleContent>
  </section></Collapsible>
}

// A document as what stands above its parts, and the parts, or nothing but its text when it is short.
function inParts(source, phone) {
  // A remark for the tools that write a document is not for its readers.
  const markdown = source.replace(/^\s*<!--.*?-->\s*$/gm, '')
  const long = phone ? LONG_ON_A_PHONE : LONG, {intro, sections} = split(markdown)
  if (markdown.length <= long || sections.length < 3) return {intro: markdown, parts: []}
  const [start, rest] = phone ? shorten(intro, INTRO) : [intro, '']
  const parts = sections.map((s, i) => {
    const inner = s.markdown.length > long && s.under.length > 1 ? split(s.markdown, 3) : null
    return {key: String(i), title: s.title, ids: [s.id, ...s.under], text: inner ? inner.intro : s.markdown,
      parts: inner?.sections.map((p, j) => ({key: i + '.' + j, title: p.title, ids: [p.id], text: p.markdown}))}
  })
  return {intro: start, parts: rest ? [{key: 'intro', title: 'More of the introduction', ids: [], text: rest}, ...parts] : parts}
}

// A long document opens as its headings, so what is in it can be seen at once. A link to a heading opens that part,
// one from the search opens at the words. `query` is what was searched for. With `lead` the first part is open when nothing
// stands above it: a report says there in one sentence what it found.
export function Reader({markdown, query, lead}) {
  const phone = useIsMobile(), {intro, parts} = useMemo(() => inParts(markdown, phone), [markdown, phone]), box = useRef(null), searched = useRef(query)
  const keys = parts.flatMap(p => [p.key, ...(p.parts || []).map(q => q.key)])
  const holding = id => { const p = parts.find(p => p.ids.includes(id)), q = p?.parts && p.parts.find(q => q.ids.includes(id)); return [p?.key, q?.key].filter(Boolean) }
  const [open, setOpen] = useState(() => new Set([...holding(asked()), ...lead && !intro.trim() && parts.length ? ['0'] : []]))
  const all = keys.every(k => open.has(k))
  const turn = (key, on) => setOpen(old => { const next = new Set(old); if (on) next.add(key); else next.delete(key); return next })
  useEffect(() => {
    const go = () => {
      const id = asked(), words = searched.current
      if (!id && !words) return
      setOpen(old => new Set([...old, ...id ? holding(id) : ['intro']]))
      // By then the part is open and has its height.
      setTimeout(() => {
        if (!box.current) return
        const heading = id && [...box.current.querySelectorAll('h2, h3')].find(h => slug(h.textContent) === id)
        const hit = words && find(markdown, words)
        searched.current = ''
        if (!(hit && showWords(box.current, heading, words, !!hit.row)) && heading) (heading.closest('section') || heading).scrollIntoView({block: 'start'})
      }, 80)
    }
    const follow = () => { clearWords(); go() }
    go()
    window.addEventListener('hashchange', follow)
    return () => { window.removeEventListener('hashchange', follow); clearWords() }
  }, [parts])
  return <div ref={box} className="max-w-3xl">
    <style href="hub-reader" precedence="default">{css}</style>
    <Text>{intro}</Text>
    {parts.length > 0 && <>
      <div className="mt-2 flex justify-end"><Button variant="ghost" size="sm" className="-mr-3 text-muted-foreground max-sm:h-11" onClick={() => setOpen(new Set(all ? [] : keys))}>{all ? 'Close all parts' : 'Open all parts'}</Button></div>
      {parts.map(p => <Part key={p.key} part={p} open={open} turn={turn}/>)}
    </>}
  </div>
}
