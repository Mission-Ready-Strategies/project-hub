import {useEffect, useState} from 'react'
import {getJson} from '@/lib/api'

// What the Hub finds in the documents whose text is not on this page: a map from the document to what the server says
// about it (findDocuments in server/documents.mjs). Null while it looks.
export function useFound(query, on = true) {
  const words = query.trim(), [got, setGot] = useState({words: '', hits: new Map()})
  useEffect(() => {
    if (!on || words.length < 2) return
    const stop = new AbortController(), has = hits => { if (!stop.signal.aborted) setGot({words, hits: new Map(hits.map(h => [h.id, h]))}) }
    const later = setTimeout(() => getJson('/api/documents/find?q=' + encodeURIComponent(words), {signal: stop.signal}).then(r => has(r.hits), () => has([])), 200)
    return () => { clearTimeout(later); stop.abort() }
  }, [words, on])
  return !on || words.length < 2 ? new Map() : got.words === words ? got.hits : null
}
