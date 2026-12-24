// A post that is too long for one message, cut into as many as it takes. A heading that goes on in the next one stands there again.
export function partsOf(text, limit) {
  if (text.length <= limit) return [text]
  const done = []
  let now = ''
  for (const block of text.split('\n\n')) {
    const rows = block.split('\n'), heading = rows.length > 1 && rows[0].startsWith('**') ? [rows.shift()] : []
    let begun = false
    for (const row of rows) {
      const fresh = [...heading, row].join('\n'), longer = begun ? now + '\n' + row : now ? now + '\n\n' + fresh : fresh
      if (longer.length <= limit || !now) now = longer
      else { done.push(now); now = fresh }
      begun = true
    }
  }
  return [...done, now]
}
