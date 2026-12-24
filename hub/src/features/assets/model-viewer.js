import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export const viewNames = {corner: 'Corner', front: 'Front', back: 'Back', left: 'Left', right: 'Right', top: 'Top', bottom: 'Underneath'}
const directions = {corner: [1, .65, 1.25], front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, .0001], bottom: [0, -1, .0001]}

// One glb on a neutral stage. It draws only when something changes.
export function createModelViewer(container) {
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true})
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  container.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture
  const camera = new THREE.PerspectiveCamera(35, 1, .01, 5000)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  const ray = new THREE.Raycaster(), timer = new THREE.Timer(), scratch = new THREE.Vector3()
  const listeners = {draw: null, turned: null, drawn: null, lost: null}
  let model = null, bounds = null, frame = 0, disposed = false, ticket = 0, moved = false, fresh = false
  let parts = [], mixer = null, clips = [], action = null, wire = false, grid = null, outline = null, flight = null

  const draw = time => {
    frame = 0
    if (disposed) return
    timer.update(time)
    if (flight) {
      const t = Math.min(1, (performance.now() - flight.began) / flight.length), k = 1 - (1 - t) ** 3
      camera.position.lerpVectors(flight.from[0], flight.to[0], k)
      controls.target.lerpVectors(flight.from[1], flight.to[1], k)
      if (t === 1) flight = null
      request()
    }
    if (action && !action.paused) { mixer.update(Math.min(timer.getDelta(), .1)); request() }
    if (controls.update()) request()
    renderer.render(scene, camera)
    listeners.draw?.(project)
    // The first time a new model was really on the stage, or that nothing of it was.
    if (fresh && container.clientWidth && container.clientHeight && !renderer.getContext().isContextLost()) {
      fresh = false
      const {triangles, lines, points} = renderer.info.render
      listeners.drawn?.(triangles + lines + points > 0)
    }
  }
  const request = () => { if (!frame && !disposed) frame = requestAnimationFrame(draw) }
  const lost = () => listeners.lost?.()
  renderer.domElement.addEventListener('webglcontextlost', lost)
  controls.addEventListener('change', request)
  controls.addEventListener('start', () => { moved = true; flight = null; listeners.turned?.() })
  const resize = () => {
    const {clientWidth: w, clientHeight: h} = container
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // Until someone turns the model, keep it framed as the stage changes shape.
    if (model && !moved) look('corner', false)
    request()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  // Where a point in the model lands on the stage, and whether something hides it.
  const lastSight = new Map()
  function project(point) {
    scratch.fromArray(point)
    const distance = camera.position.distanceTo(scratch), key = point.join()
    const p = scratch.clone().project(camera)
    let sight = lastSight.get(key)
    if (model && (!sight || performance.now() - sight.at > 150)) {
      ray.set(camera.position, scratch.clone().sub(camera.position).normalize())
      const hit = ray.intersectObject(model, true).find(h => shown(h.object))
      lastSight.set(key, sight = {at: performance.now(), hidden: !!hit && hit.distance < distance - bounds.radius * .02})
    }
    return {x: (p.x + 1) / 2 * container.clientWidth, y: (1 - p.y) / 2 * container.clientHeight, off: p.z > 1, hidden: !!sight?.hidden}
  }
  const shown = object => { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true }

  function fly(position, target, animate = true) {
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      flight = null
      camera.position.copy(position)
      controls.target.copy(target)
      controls.update()
    } else flight = {from: [camera.position.clone(), controls.target.clone()], to: [position, target], began: performance.now(), length: 420}
    request()
  }
  function look(name, animate = true) {
    if (!bounds) return
    const vertical = THREE.MathUtils.degToRad(camera.fov / 2), horizontal = Math.atan(Math.tan(vertical) * camera.aspect)
    // The tool strip covers the bottom of the stage, so the model sits a little above the middle.
    const strip = Math.min(.3, 64 / container.clientHeight), upright = Math.abs(directions[name][1]) < .9
    const distance = Math.max(bounds.radius / Math.sin(vertical) / (1 - strip), bounds.radius / Math.sin(horizontal)) * 1.08
    const center = bounds.center.clone()
    if (upright) center.y -= strip * distance * Math.tan(vertical)
    fly(center.clone().addScaledVector(new THREE.Vector3(...directions[name]).normalize(), distance), center, animate)
  }

  function clear() {
    outlinePart(null)
    if (grid) { scene.remove(grid); grid.dispose(); grid = null }
    mixer?.stopAllAction()
    mixer = action = null
    clips = parts = []
    if (!model) return
    scene.remove(model)
    model.traverse(node => {
      node.geometry?.dispose()
      for (const m of [].concat(node.material || [])) {
        for (const v of Object.values(m)) if (v?.isTexture) v.dispose()
        m.dispose()
      }
    })
    model = null
  }
  // A mesh split by material comes in as unnamed pieces under the part's own name.
  const partOf = object => {
    for (let o = object; o && o !== model; o = o.parent) { const part = parts.find(p => p.node === o); if (part) return part }
    return null
  }
  const materials = () => { const all = new Set(); model?.traverse(n => { for (const m of [].concat(n.material || [])) all.add(m) }); return all }
  function outlinePart(part) {
    if (outline) { scene.remove(outline); outline.dispose(); outline = null }
    if (part) {
      outline = new THREE.Box3Helper(new THREE.Box3().setFromObject(part.node), new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue('--ring').trim()))
      scene.add(outline)
    }
    request()
  }

  return {
    listeners,
    async load(url, {keepView = false} = {}) {
      const id = ++ticket
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      const gltf = await loader.loadAsync(url)
      if (disposed || id !== ticket) return null
      const kept = keepView && model ? [camera.position.clone(), controls.target.clone()] : null
      clear()
      model = gltf.scene
      scene.add(model)
      model.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3())
      bounds = {box, size, center: box.getCenter(new THREE.Vector3()), radius: Math.max(size.length() / 2, .001)}
      camera.near = bounds.radius / 200
      camera.far = bounds.radius * 200
      camera.updateProjectionMatrix()
      controls.minDistance = bounds.radius / 20
      controls.maxDistance = bounds.radius * 40
      let triangles = 0
      const count = g => g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0
      const found = new Map()
      model.traverse(node => {
        if (!node.isMesh) return
        const n = count(node.geometry) * (node.isInstancedMesh ? node.count : 1)
        triangles += n
        const owner = node.parent !== model && node.parent?.isGroup && node.parent.name && node.parent.children.every(c => c.isMesh) ? node.parent : node
        if (!found.has(owner)) found.set(owner, {node: owner, name: owner.name || 'Part ' + (found.size + 1), triangles: 0})
        found.get(owner).triangles += n
      })
      parts = [...found.values()].map((p, i) => ({...p, id: i, triangles: Math.round(p.triangles)}))
      clips = gltf.animations
      if (clips.length) mixer = new THREE.AnimationMixer(model)
      for (const m of materials()) m.wireframe = wire
      lastSight.clear()
      fresh = true
      if (kept) fly(...kept, false)
      else { moved = false; look('corner', false) }
      return {triangles: Math.round(triangles), size: size.toArray(), parts: parts.map(({node, ...p}) => p), clips: clips.map((c, i) => ({id: String(i), name: c.name || 'Clip ' + (i + 1), length: c.duration}))}
    },
    look(name) { moved = name !== 'corner'; look(name) },
    getView: () => ({position: camera.position.toArray(), target: controls.target.toArray()}),
    setView({position, target}, atOnce) { moved = true; fly(new THREE.Vector3(...position), new THREE.Vector3(...target), !atOnce) },
    // What is under a spot on the stage, given from the middle in heights.
    pick([x, y]) {
      if (!model) return null
      ray.setFromCamera(new THREE.Vector2(x * 2 / camera.aspect, -y * 2), camera)
      const hit = ray.intersectObject(model, true).find(h => shown(h.object))
      return hit ? {point: hit.point.toArray().map(n => Math.round(n * 1e4) / 1e4), part: partOf(hit.object)?.name} : null
    },
    redraw: request,
    hold(value) { controls.enabled = !value; if (value) flight = null },
    setHidden(ids) { for (const p of parts) p.node.visible = !ids.has(p.id); lastSight.clear(); request() },
    highlight(id) { outlinePart(parts.find(p => p.id === id)) },
    setWireframe(value) { wire = value; for (const m of materials()) m.wireframe = value; request() },
    setGrid(value) {
      if (grid) { scene.remove(grid); grid.dispose(); grid = null }
      if (value && bounds) {
        const across = Math.max(bounds.size.x, bounds.size.z), cell = across < 1 ? .1 : across < 30 ? 1 : 10, cells = Math.ceil(across * 1.6 / cell / 2) * 2
        grid = new THREE.GridHelper(cells * cell, cells, 0x7a8492, 0x9aa3b0)
        grid.position.set(bounds.center.x, bounds.box.min.y, bounds.center.z)
        scene.add(grid)
        request()
        return cell
      }
      request()
    },
    play(index, playing) {
      if (!mixer) return
      const clip = clips[index]
      if (action?.getClip() !== clip) { action?.stop(); action = clip ? mixer.clipAction(clip).reset().play() : null }
      if (action) { action.paused = !playing; mixer.update(0) }
      timer.update()
      request()
    },
    // The stage as it is now, for a picture of the marks.
    canvas() { renderer.render(scene, camera); return renderer.domElement },
    dispose() {
      disposed = true
      renderer.domElement.removeEventListener('webglcontextlost', lost)
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.dispose()
      clear()
      pmrem.dispose()
      renderer.dispose()
      // Without this the browser keeps up to 16 of them, each with its memory.
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
