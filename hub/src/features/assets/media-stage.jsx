import {useEffect, useImperativeHandle, useRef, useState} from 'react'
import {History, ImageOff, RotateCcw} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Tool, ViewerToolbar} from '@/components/controls'
import {MarkLayer, spaces, withMarks} from '@/features/review/marks'
import {MarkupBar} from '@/features/review/markup'
import {whyNot} from '@/features/review/seen'
import {shortcutTaken} from '@/lib/keys'

// What stands where a picture or a model should be, with a second try when that can help.
export function NotHere({trouble, retry}) {
  return <div role="alert" className="grid justify-items-center gap-3 rounded-md border bg-background p-4 text-center text-sm">
    <ImageOff className="size-6 text-muted-foreground" aria-hidden/>
    <p className="max-w-xs text-pretty">{trouble.words}</p>
    {trouble.again && <Button variant="outline" className="max-lg:h-12" onClick={retry}><RotateCcw/>Try again</Button>}
  </div>
}

// Pictures, videos and sounds. Marks sit on the picture itself, at any size.
// `report` hears what stands on the stage: a picture once it is drawn, a video or a sound once it plays.
export function MediaStage({ref, file, before, name, markup, shown, onShow, report, lead}) {
  const media = useRef()
  const [old, setOld] = useState(false), [trouble, setTrouble] = useState(null), [round, setRound] = useState(0)
  const url = old && before ? before : file.url, video = file.kind === 'video', sound = file.kind === 'audio'
  const there = () => { setTrouble(null); report(url) }
  async function broken() {
    // The one before is only for comparing.
    if (old) return setOld(false)
    const why = await whyNot(url, video ? 'video' : sound ? 'sound' : 'picture', lead)
    setTrouble({...why, url})
    report(url, why.words)
  }
  const away = trouble?.url === url && trouble
  const retry = () => { setTrouble(null); setRound(n => n + 1) }
  useEffect(() => { if (markup.on) { setOld(false); onShow(null); if (video) media.current?.pause() } }, [markup.on])
  useEffect(() => { if (shown?.screen?.seconds != null && video) media.current.currentTime = shown.screen.seconds }, [shown])
  useEffect(() => {
    const key = e => {
      if (sound || shortcutTaken(e)) return
      if (e.key.toLowerCase() === 'm' && !markup.on && !away) markup.begin()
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
      if (!media.current) return {}
      const seconds = video || sound ? Math.round(media.current.currentTime * 10) / 10 : null
      const screen = seconds == null ? undefined : {seconds, label: 'at ' + seconds + ' seconds'}
      if (!markup.marks.length) return {screen}
      const element = media.current, w = element.naturalWidth || element.videoWidth, h = element.naturalHeight || element.videoHeight
      return {screen, marks: markup.marks, shot: withMarks(element, w, h, markup.marks, spaces.unit, 'white')}
    },
  }))
  const marks = markup.on ? markup.marks : shown?.marks || []
  if (away) return <div className="grid min-h-0 flex-1 place-items-center bg-stage p-4"><NotHere trouble={away} retry={retry}/></div>
  if (sound) return <div className="grid min-h-0 flex-1 place-items-center bg-stage p-6"><audio ref={media} key={url + round} src={url} controls onPlaying={there} onError={broken} aria-label={name} className="w-full max-w-md"/></div>
  return <div className="relative grid min-h-0 flex-1 place-items-center overflow-hidden bg-stage p-4 max-lg:[@media(height<480px)]:p-1">
    <div className="relative flex max-h-full min-h-0 max-w-full">
      {video
        ? <video ref={media} key={round} src={url} controls={!markup.on} playsInline onLoadedData={there} onPlaying={there} onError={broken} aria-label={name} className="max-h-full max-w-full object-contain"/>
        : <img ref={media} key={round} src={url} alt={name} onLoad={e => { if (e.currentTarget.complete) there() }} onError={broken} className="max-h-full min-h-0 max-w-full object-contain"/>}
      {(markup.on || marks.length > 0) && <MarkLayer marks={marks} space={spaces.unit} tool={markup.on ? markup.tool : null} onAdd={markup.add}/>}
    </div>
    {old && <p className="absolute top-3 rounded-md border bg-background px-3 py-1.5 text-sm shadow-md">The version that was sent back</p>}
    {markup.on ? <MarkupBar markup={markup} className="bottom-3"/> : !video && before && <ViewerToolbar label="View" className="bottom-3">
      <Tool label="The version before (B)" icon={History} active={old} onClick={() => { onShow(null); setOld(v => !v) }}/>
    </ViewerToolbar>}
  </div>
}
