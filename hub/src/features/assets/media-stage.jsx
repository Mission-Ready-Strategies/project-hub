import {useEffect, useImperativeHandle, useRef, useState} from 'react'
import {History, PencilRuler} from 'lucide-react'
import {Tool, ViewerToolbar} from '@/components/controls'
import {MarkLayer, spaces, withMarks} from '@/features/review/marks'
import {MarkupBar} from '@/features/review/markup'

// Pictures, videos and sounds. Marks sit on the picture itself, at any size.
export function MediaStage({ref, file, before, name, markup, shown, onShow}) {
  const media = useRef()
  const [old, setOld] = useState(false)
  const url = old && before ? before : file.url, video = file.kind === 'video', sound = file.kind === 'audio'
  useEffect(() => { if (markup.on) { setOld(false); onShow(null); if (video) media.current?.pause() } }, [markup.on])
  useEffect(() => { if (shown?.screen?.seconds != null && video) media.current.currentTime = shown.screen.seconds }, [shown])
  useEffect(() => {
    const key = e => {
      if (sound || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('[role=dialog],[role=menu]')) return
      if (e.key.toLowerCase() === 'm' && !markup.on) markup.begin()
      else if (e.key === 'Escape' && markup.on) markup.end()
      else if (e.key.toLowerCase() === 'b' && before && !markup.on) setOld(v => !v)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useImperativeHandle(ref, () => ({
    capture() {
      const seconds = video || sound ? Math.round(media.current.currentTime * 10) / 10 : null
      const screen = seconds == null ? undefined : {seconds, label: 'at ' + seconds + ' seconds'}
      if (!markup.marks.length) return {screen}
      const element = media.current, w = element.naturalWidth || element.videoWidth, h = element.naturalHeight || element.videoHeight
      return {screen, marks: markup.marks, shot: withMarks(element, w, h, markup.marks, spaces.unit, 'white')}
    },
  }))
  const marks = markup.on ? markup.marks : shown?.marks || []
  if (sound) return <div className="grid min-h-0 flex-1 place-items-center bg-stage p-6"><audio ref={media} key={url} src={url} controls aria-label={name} className="w-full max-w-md"/></div>
  return <div className="relative grid min-h-0 flex-1 place-items-center overflow-hidden bg-stage p-4">
    <div className="relative flex max-h-full min-h-0 max-w-full">
      {video
        ? <video ref={media} src={url} controls={!markup.on} playsInline aria-label={name} className="max-h-full max-w-full object-contain"/>
        : <img ref={media} src={url} alt={name} className="max-h-full min-h-0 max-w-full object-contain"/>}
      {(markup.on || marks.length > 0) && <MarkLayer marks={marks} space={spaces.unit} tool={markup.on ? markup.tool : null} onAdd={markup.add}/>}
    </div>
    {old && <p className="absolute top-3 rounded-md border bg-background px-3 py-1.5 text-sm shadow-md">The version that was sent back</p>}
    {markup.on ? <MarkupBar markup={markup} className="bottom-3"/> : !video && <ViewerToolbar label="View" className="bottom-3">
      <Tool label="Mark it up (M)" icon={PencilRuler} onClick={markup.begin}/>
      {before && <Tool label="The version before (B)" icon={History} active={old} onClick={() => { onShow(null); setOld(v => !v) }}/>}
    </ViewerToolbar>}
  </div>
}
