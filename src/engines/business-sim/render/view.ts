import {
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  OrthographicCamera,
  PCFShadowMap,
  Scene,
  Vector3,
  WebGLRenderer,
  type Sprite,
} from 'three'
import type { Pack } from '../content/schema'
import { TILE, type SimEvent, type World } from '../core/types'
import { ActorLayer } from './actors'
import { FacilityLayer } from './facilities'
import { IconSet } from './icons'
import type { SceneKit } from './kit'
import { disposeShapes } from './shapes'
import { buildStage } from './stage'

export interface SceneView {
  /** `alpha` 0..1 blends from the previous tick to the current one. */
  draw(before: World, now: World, alpha: number, seconds: number): void
  /** Shows one-off effects such as coins floating up. Never affects the game. */
  play(events: readonly SimEvent[], world: World): void
  /** Forgets everyone on screen, for when a different game is loaded into the same scene. */
  reset(): void
  /** Rendering cost of the last frame, for the developer panel. */
  stats(): { calls: number; triangles: number }
  dispose(): void
}

const MAX_PIXEL_RATIO = 1.5
/** Tiles that must fit across a narrow screen, and up a short one. */
const MIN_WIDTH = 8.6
const MIN_HEIGHT = 12
/** Tiles the view may slide past the map's edge, so the buttons on top never hide a corner. */
const OVERSCROLL = 1.8
const CAMERA_OFFSET = new Vector3(0, 15, 13)
const FLOAT_SECONDS = 1.3
const MAX_FLOATS = 12

interface Float {
  sprite: Sprite
  age: number
}

/** Throws when the device cannot make a WebGL 2 context. */
export function createSceneView(canvas: HTMLCanvasElement, pack: Pack, kit: SceneKit): SceneView {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  const scene = new Scene()
  scene.background = new Color(kit.background)
  const width = Math.max(...pack.map.rows.map((r) => r.length))
  const height = pack.map.rows.length
  const sun = new DirectionalLight('#fff3dc', 2.1)
  sun.position.set(width / 2 - 6, 14, height / 2 + 5)
  sun.target.position.set(width / 2, 0, height / 2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.002
  const reach = Math.max(width, height) * 0.75
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 })
  scene.add(sun, sun.target, new AmbientLight('#ffffff', 0.7), new HemisphereLight('#ffffff', '#d8c7b8', 1.1))

  const icons = new IconSet()
  const stage = buildStage(pack, kit)
  scene.add(stage.object)
  const facilities = new FacilityLayer(scene, pack, kit, icons)
  const actors = new ActorLayer(scene, pack, kit, icons)
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80)
  const focus = new Vector3(Number.NaN, 0, 0)
  const floats: Float[] = []
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  let size = ''
  const resize = () => {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    if (size === `${w}x${h}`) return
    size = `${w}x${h}`
    renderer.setSize(w, h, false)
    const halfHeight = Math.max(MIN_HEIGHT / 2, (MIN_WIDTH / 2) * (h / w))
    camera.top = halfHeight
    camera.bottom = -halfHeight
    camera.right = (halfHeight * w) / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
  }

  /** Centres on the player, but never drifts so far that the map leaves the screen. */
  const follow = (x: number, z: number, seconds: number) => {
    const clamp = (value: number, length: number, half: number, over: number) =>
      half * 2 >= length + over * 2 ? length / 2 : Math.min(Math.max(value, half - over), length + over - half)
    // The camera looks down at an angle, which squeezes the map from front to back.
    const squeeze = CAMERA_OFFSET.y / CAMERA_OFFSET.length()
    const tx = clamp(x, width, camera.right, 0.5)
    const tz = clamp(z, height, camera.top / squeeze, OVERSCROLL)
    const first = Number.isNaN(focus.x)
    const blend = first || reducedMotion ? 1 : 1 - Math.exp(-seconds * 6)
    focus.x = first ? tx : focus.x + (tx - focus.x) * blend
    focus.z = first ? tz : focus.z + (tz - focus.z) * blend
    camera.position.copy(focus).add(CAMERA_OFFSET)
    camera.lookAt(focus)
  }

  const moveFloats = (seconds: number) => {
    for (const f of [...floats]) {
      f.age += seconds
      f.sprite.position.y += seconds * (reducedMotion ? 0 : 0.9)
      if (f.age < FLOAT_SECONDS) continue
      scene.remove(f.sprite)
      floats.splice(floats.indexOf(f), 1)
    }
  }

  return {
    draw(before, now, alpha, seconds) {
      resize()
      stage.setZones(now.zones)
      facilities.draw(now, seconds)
      actors.draw(before, now, alpha, seconds)
      const tip = now.tipsHidden ? undefined : pack.tips.find((t) => (now.counters[t.counter] ?? 0) < t.until)
      facilities.point(tip?.facility ?? null)
      const from = before.actors.find((a) => a.kind === 'player')!.pos
      const to = now.actors.find((a) => a.kind === 'player')!.pos
      follow((from.x + (to.x - from.x) * alpha) / TILE, (from.y + (to.y - from.y) * alpha) / TILE, seconds)
      moveFloats(seconds)
      renderer.render(scene, camera)
    },
    play(events) {
      for (const e of events) {
        if (e.type !== 'paid' || floats.length >= MAX_FLOATS) continue
        const sprite = icons.sprite(icons.text(`+${e.amount}`, '#c77700'), 1.5)
        sprite.position.set(e.at.x / TILE, 1.7, e.at.y / TILE)
        scene.add(sprite)
        floats.push({ sprite, age: 0 })
      }
    },
    reset() {
      actors.clear()
      floats.forEach((f) => scene.remove(f.sprite))
      floats.length = 0
      focus.x = Number.NaN
    },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() {
      actors.dispose()
      facilities.dispose()
      stage.dispose()
      icons.dispose()
      sun.dispose()
      disposeShapes()
      renderer.dispose()
    },
  }
}
