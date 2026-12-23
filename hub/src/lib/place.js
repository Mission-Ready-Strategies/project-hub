// What a move inside a page owes the keyboard and screen readers.

// The focused control can be gone, or hidden, after a move. Then the page takes the focus.
export function keepFocus(main = document.querySelector('.hub-main')) {
  const at = document.activeElement
  if (!at || at === document.body || !at.checkVisibility()) main?.focus({preventScroll: true})
}

// Says where the reader has been taken, through the status line in app.jsx.
export const statusLine = 'hub-said'
export function announce(text) {
  const line = document.getElementById(statusLine)
  if (line) line.textContent = text
}
