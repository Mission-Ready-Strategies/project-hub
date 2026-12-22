// The page never hears a mouse release that happens outside the window or under
// a right-click menu. The next move arrives with no button down: end the drag
// there, so nothing keeps following the cursor.
let held=null
const listen=(event,fn)=>window.addEventListener(event,fn,true)
listen('pointerdown',e=>{if(e.pointerType==='mouse') held=e.target})
listen('pointerup',()=>{held=null})
listen('pointermove',e=>{
  if(!held || e.pointerType!=='mouse' || e.buttons) return
  const target=held, {pointerId,pointerType,isPrimary,clientX,clientY}=e
  held=null
  target.dispatchEvent(new PointerEvent('pointercancel',{pointerId,pointerType,isPrimary,clientX,clientY,bubbles:true}))
  if(target.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId)
})
