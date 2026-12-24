import '@/lib/older-safari'
import {createRoot} from 'react-dom/client'
import '@/lib/lost-release'
import {begin, warm} from '@/lib/later'
import {keepInSight} from '@/lib/in-sight'
import {App} from '@/app/app'
import {applyColorScheme} from '@/hooks/use-color-scheme'

applyColorScheme()
// iOS pans the visual viewport when a focused field opens the keyboard.
const viewport = window.visualViewport
if (viewport) {
  const update = () => {
    const style = document.documentElement.style
    style.setProperty('--visible-height', viewport.height + 'px')
    style.setProperty('--visible-top', viewport.offsetTop + 'px')
    // The keyboard lies over the home bar, so nothing has to keep clear of that then.
    if (viewport.height * viewport.scale < innerHeight - 120) style.setProperty('--safe-bottom', '0px')
    else style.removeProperty('--safe-bottom')
  }
  viewport.addEventListener('resize', update)
  viewport.addEventListener('scroll', update)
  update()
  viewport.addEventListener('resize', () => requestAnimationFrame(keepInSight))
}
sessionStorage.removeItem('hubTries') // index.html counts here how often it had to ask for this code again
begin(location.pathname.split('/')[1])
createRoot(document.getElementById('root')).render(<App/>)
// What index.html asked for early and nobody took is too old by now.
setTimeout(() => { window.hubFirst = null; warm() }, 5000)
