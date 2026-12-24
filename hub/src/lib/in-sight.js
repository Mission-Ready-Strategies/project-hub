// How far down the cursor stands in a longer text. The browser does not say, so the text before it is laid out once more.
function cursorIn(field) {
  const copy = document.createElement('div'), style = getComputedStyle(field)
  for (const name of ['font', 'letterSpacing', 'lineHeight', 'padding', 'tabSize']) copy.style[name] = style[name]
  Object.assign(copy.style, {position: 'absolute', visibility: 'hidden', width: field.clientWidth + 'px', boxSizing: 'border-box', whiteSpace: 'pre-wrap', overflowWrap: 'break-word'})
  copy.textContent = field.value.slice(0, field.selectionEnd) + '\u200b'
  document.body.append(copy)
  const bottom = copy.offsetHeight - parseFloat(style.paddingBottom)
  copy.remove()
  return {bottom, line: parseFloat(style.lineHeight) || 24}
}

// The keyboard of a phone makes a dialog smaller. Then the field with the cursor, and the cursor in it, stay in sight.
export function keepInSight() {
  const field = document.activeElement
  if (!field?.closest('[role="dialog"]')) return
  // With its name above it, when both fit.
  field.closest('[data-slot="field"]')?.scrollIntoView({block: 'nearest'})
  field.scrollIntoView({block: 'nearest'})
  if (field.tagName !== 'TEXTAREA' || field.scrollHeight <= field.clientHeight) return
  const {bottom, line} = cursorIn(field)
  if (bottom > field.scrollTop + field.clientHeight || bottom - line < field.scrollTop) field.scrollTop = bottom - field.clientHeight / 2
}
