import {
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  PCFShadowMap,
  Scene,
  WebGLRenderer,
  type Sprite,
} from 'three'
import type { Pack } from '../content/schema'
import { mapSize, planTiles } from '../content/sections'
import { tillOverdue } from '../core/money'
import { TILE, type SimEvent, type Tile, type World } from '../core/types'
import { ActorLayer } from './actors'
import { FollowCamera, viewBounds, type Bounds } from './camera'
import { FacilityLayer } from './facilities'
import { Growth } from './growth'
import { IconSet } from './icons'
import type { SceneKit } from './kit'
import { MoneyLayer } from './money'
import { disposeShapes } from './shapes'
import { SignLayer } from './signs'
import { buildStage } from './stage'

export interface SceneView {
  /**
   * `alpha` 0..1 blends from the previous tick to the current one. While `covered` by a panel, a new
   * section waits to rise until it can be seen.
   */
  draw(before: World, now: World, alpha: number, seconds: number, covered: boolean): void
  /** Shows one-off effects such as coins floating up. Never affects the game. */
  play(events: readonly SimEvent[], world: World): void
  /** Forgets everyone on screen, for when a different game is loaded into the same scene. */
  reset(): void
  /** Rendering cost of the last frame, for the developer panel. */
  stats(): { calls: number; triangles: number }
  dispose(): void
}

const MAX_PIXEL_RATIO = 1.5
const FLOAT_SECONDS = 1.3
const MAX_FLOATS = 12

interface Float {
  sprite: Sprite
  age: number
}

/** Worked out again only when a section opens. */
function boundsFor(pack: Pack): (open: readonly string[]) => Bounds {
  let key: string | null = null
  let known: Bounds
  return (open) => {
    if (key !== open.join()) known = viewBounds(pack, open)
    key = open.join()
    return known
  }
}

function middleOf(pack: Pack, section: string): Tile {
  const tiles = planTiles(pack).filter((t) => t.sections.includes(section))
  const middle = (all: number[]) => (Math.min(...all) + Math.max(...all) + 1) / 2
  return { x: middle(tiles.map((t) => t.x)), y: middle(tiles.map((t) => t.y)) }
}

/** Throws when the device cannot make a WebGL 2 context. */
export function createSceneView(canvas: HTMLCanvasElement, pack: Pack, kit: SceneKit): SceneView {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  const scene = new Scene()
  scene.background = new Color(kit.background)
  const { width, height } = mapSize(pack)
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
  const floats: Float[] = []
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  const money = new MoneyLayer(scene, pack, kit, !reducedMotion)
  const signs = new SignLayer(scene, pack, icons)
  const growth = new Growth(pack, !reducedMotion)
  const eye = new FollowCamera(!reducedMotion)
  const bounds = boundsFor(pack)

  let size = ''
  const resize = () => {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    if (size === `${w}x${h}`) return
    size = `${w}x${h}`
    renderer.setSize(w, h, false)
    eye.resize(w, h)
  }

  /** Follows the player, but visits a section while it rises. The first steer ends the visit for good. */
  const look = (before: World, now: World, alpha: number, seconds: number) => {
    const from = before.actors.find((a) => a.kind === 'player')!
    const to = now.actors.find((a) => a.kind === 'player')!
    if (to.steer.x !== 0 || to.steer.y !== 0) growth.lookAway()
    const rising = growth.rising()
    const at = rising
      ? middleOf(pack, rising)
      : { x: (from.pos.x + (to.pos.x - from.pos.x) * alpha) / TILE, y: (from.pos.y + (to.pos.y - from.pos.y) * alpha) / TILE }
    eye.follow(at.x, at.y, bounds(now.zones), seconds)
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
    draw(before, now, alpha, seconds, covered) {
      resize()
      growth.update(now.zones, covered ? 0 : seconds)
      stage.draw(now.zones, growth)
      signs.draw(now.zones)
      facilities.draw(now, seconds, growth)
      actors.draw(before, now, alpha, seconds)
      money.draw(now, seconds, actors.bodyOf)
      const tip = now.tipsHidden ? undefined : pack.tips.find((t) => (now.counters[t.counter] ?? 0) < t.until)
      facilities.point(tip?.facility ?? tillOverdue(now))
      look(before, now, alpha, seconds)
      moveFloats(seconds)
      renderer.render(scene, eye.camera)
    },
    play(events) {
      for (const e of events) {
        if ((e.type !== 'paid' && e.type !== 'banked') || floats.length >= MAX_FLOATS) continue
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
      eye.reset()
      growth.reset()
    },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() {
      actors.dispose()
      facilities.dispose()
      money.dispose()
      signs.dispose()
      stage.dispose()
      icons.dispose()
      sun.dispose()
      disposeShapes()
      renderer.dispose()
    },
  }
}
