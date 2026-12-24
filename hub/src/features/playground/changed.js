import {useEffect, useState} from 'react'

const store = 'hub.playground.seen'
const read = () => { try { return JSON.parse(localStorage.getItem(store)) || {} } catch { return {} } }
const print = text => { let h = 5381; for (let i = 0; i < text.length; i++) h = (h * 33 ^ text.charCodeAt(i)) >>> 0; return h.toString(36) }

// The kit's own scripts and settings: while they are the same, no screen can have changed.
async function source(url, settings) {
  const page = new DOMParser().parseFromString(await (await fetch(url)).text(), 'text/html')
  const files = [...page.querySelectorAll('script[src]')].map(s => new URL(s.getAttribute('src'), new URL(url, location.href)).href)
  const texts = await Promise.all(files.map(f => fetch(f).then(r => r.text())))
  return print(JSON.stringify(settings) + texts.join(''))
}

// Draw every screen once in a kit nobody sees, without its pictures, and keep a fingerprint of each.
function prints(url, settings) {
  return new Promise((done, fail) => {
    const frame = document.createElement('iframe'), {width, height} = settings.devices[settings.defaults.device] || Object.values(settings.devices)[0]
    Object.assign(frame, {inert: true, width, height, tabIndex: -1})
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden'
    const timer = setTimeout(() => { frame.remove(); fail(Error('The kit took too long')) }, 60000)
    frame.onload = async () => {
      try {
        const {document: doc, playground: kit} = frame.contentWindow
        const still = doc.createElement('meta')
        Object.assign(still, {httpEquiv: 'Content-Security-Policy', content: "img-src 'none'; media-src 'none'"})
        doc.head.append(still)
        const round = async () => {
          const out = {}
          // A screen the kit cannot draw is left out, the others still count.
          for (const {id} of settings.screens) {
            // One screen at a time, so the page keeps answering meanwhile.
            await new Promise(next => setTimeout(next))
            try { await kit.restore({...settings.defaults, screen: id}); out[id] = print(doc.body.innerHTML) } catch {}
          }
          return out
        }
        // The first round settles what screens leave behind for each other. A screen that still draws itself differently
        // each time says nothing about a change.
        await round()
        const one = await round(), two = await round()
        done(Object.fromEntries(Object.entries(one).filter(([id, p]) => two[id] === p)))
      } catch (e) { fail(e) } finally { clearTimeout(timer); frame.remove() }
    }
    frame.src = url
    document.body.append(frame)
  })
}

// Which screens changed last, as this browser saw it. `fresh` is true when that happened since the last visit.
export function useChanged({url, settings}) {
  const [found, setFound] = useState(() => ({changed: read().changed || [], fresh: false}))
  useEffect(() => {
    let gone = false
    const look = async () => {
      const old = read(), now = await source(url, settings)
      if (gone || old.source === now) return
      const next = await prints(url, settings)
      if (gone) return
      const changed = old.prints ? settings.screens.map(s => s.id).filter(id => next[id] && next[id] !== old.prints[id]) : []
      localStorage.setItem(store, JSON.stringify({source: now, prints: next, changed: changed.length ? changed : old.changed || []}))
      if (changed.length) setFound({changed, fresh: true})
    }
    // Without an answer the page simply does not say what changed.
    look().catch(() => {})
    return () => { gone = true }
  }, [url, settings])
  return found
}
