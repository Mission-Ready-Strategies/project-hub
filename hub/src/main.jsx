import {createRoot} from 'react-dom/client'
import '@/lib/lost-release'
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
  }
  viewport.addEventListener('resize', update)
  viewport.addEventListener('scroll', update)
  update()
}
createRoot(document.getElementById('root')).render(<App/>)
