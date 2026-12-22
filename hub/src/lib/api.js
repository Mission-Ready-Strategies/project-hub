// Every failure carries the hub's own reason, so the page can show it.
export async function getJson(url, options) {
  let response
  try {
    response = await fetch(url, {cache: 'no-store', ...options})
  } catch {
    throw Error('The hub is not responding. Check that it is running.')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) throw Error(body?.error || 'The hub answered ' + response.status + ' for ' + url)
  return body
}
export const postJson = (url, body) => getJson(url, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)})

export const reviewUrl = id => '/api/review/' + id.split('/').map(encodeURIComponent).join('/')
