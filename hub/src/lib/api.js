// What it says when there is no answer at all, so a page can tell that from an answer that is an error.
export const silence = 'The Hub does not answer.'

// The last answer of every address, with the tag the Hub gave it.
const last = new Map()
export const forgetAnswers = () => last.clear()

// The server's `difference` (server/files.mjs) put back in. What did not change stays the same object, so React leaves it alone.
export function withChanges(old, patch) {
  if (!patch) return old
  if ('is' in patch) return patch.is
  const out = patch.from ? patch.from.map(at => at < 0 ? undefined : old[at]) : Array.isArray(old) ? [...old] : {...old}
  for (const name of patch.drop || []) delete out[name]
  for (const [name, value] of Object.entries(patch.set || {})) out[name] = value
  for (const [name, inner] of Object.entries(patch.in || {})) out[name] = withChanges(out[name], inner)
  return out
}

// Two answers are mostly text that one page shows, so the others ask without it (the plain address
// always gives the full answer): the end of every run's log is for the page of the agents only,
// the text of the documents for their own pages and the search.
const on = page => location.pathname.split('/')[1] === page
const agentsUrl = '/api/agents', projectUrl = '/api/project'
let texts = on('documents')
const address = url => url === agentsUrl && !on('agents') ? url + '?tail=no' : url === projectUrl && !texts ? url + '?text=no' : url
// Whoever shows or searches the documents calls this first. Until the text is there a document has no `markdown`.
export function askTexts() {
  if (texts) return
  texts = true
  // What is open asks again when the page comes into view: this tells it that there is more.
  document.dispatchEvent(new Event('visibilitychange'))
}

// Every failure carries the Hub's own reason, so the page can show it.
export async function getJson(url, options) {
  const reads = !options?.method
  if (reads) url = address(url)
  const known = reads && last.get(url), first = reads && window.hubFirst?.[url]
  if (first) delete window.hubFirst[url]
  let response
  try {
    // index.html asked for the first answers while this code was still on its way.
    // What is known here is asked past the browser's own copy: that one stays whole, and the next visit needs it.
    response = await (first || fetch(url, {cache: known ? 'no-store' : 'no-cache', ...options, ...known && {headers: {'x-hub-has': known.tag}}}))
  } catch {
    throw Error(silence)
  }
  let body
  try { body = await response.json() } catch (e) {
    // An answer that broke off on its way is no answer: what is known here keeps its own tag, and the next turn asks again.
    if (response.ok || e.name === 'AbortError' || e.name === 'TimeoutError') throw Error(silence)
  }
  if (!response.ok) throw Error(body?.error || 'The Hub could not load this. Try again.')
  if (!reads) return body
  // Nothing changed: the same object again, and nothing is drawn again.
  if (known && response.headers.get('etag') === known.tag) return known.value
  const changed = response.headers.get('x-hub-changes'), tag = changed || response.headers.get('etag')
  const value = changed ? withChanges(known.value, body) : body
  if (tag && value !== null) last.set(url, {tag, value})
  return value
}
export const postJson = (url, body) => getJson(url, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)})

export const reviewUrl = id => '/api/review/' + id.split('/').map(encodeURIComponent).join('/')
