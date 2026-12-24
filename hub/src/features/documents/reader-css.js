// Only the shared styles are bundled as a file, so the few rules of an open document travel with it.
export const css = `/* The words that were searched for, in the open document. */
::highlight(found) { background-color: var(--selected); color: var(--selected-foreground); }

/* A table of figures is read down its columns, so on a narrow page it stays a table: its first column stands still and the
   rest moves sideways under it. */
[data-figures] :is(th, td):first-child { position: sticky; left: 0; z-index: 1; background: var(--background); font-weight: 500; }
[data-figures] tbody tr:hover > td:first-child { background: color-mix(in oklab, var(--muted) 50%, var(--background)); }
[data-figures]:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
[data-figures] td { font-variant-numeric: tabular-nums; }
@container (width < 40rem) {
  [data-figures] :is(th, td) { padding-inline: .5rem; }
  [data-figures] th { height: auto; padding-block: .5rem; }
  [data-figures] :is(th, td):first-child { min-width: 6.5rem; max-width: 9rem; padding-left: .75rem; }
  [data-figures] :is(th, td):last-child { padding-right: .75rem; }
  [data-figures] td:not(:first-child) { white-space: nowrap; }
}
[data-figures][data-moves] :is(th, td):first-child { box-shadow: inset -1px 0 var(--border); }
`
