import {
  AmbientLight,
  Color,
  HemisphereLight,
  PCFShadowMap,
  Scene,
  WebGLRenderer,
  type Sprite,
} from 'three'
import { hasLevels, levelAt, levelOfSection } from '../content/levels'
import type { Pack } from '../content/schema'
import { planTiles } from '../content/sections'
import { tileOf } from '../core/grid'
import { tillOverdue } from '../core/money'
import { TILE, type SimEvent, type Tile, type World } from '../core/types'
import { ActorLayer, cameFrom } from './actors'
import { FollowCamera, viewBounds, type Bounds } from './camera'
import { FacilityLayer } from './facilities'
import { Growth } from './growth'
import { IconSet } from './icons'
import type { SceneKit } from './kit'
import { LiftLayer } from './lifts'
import { MoneyLayer } from './money'
import { disposeShapes } from './shapes'
import { SignLayer } from './signs'
import { buildStage } from './stage'
import { buildSun } from './sun'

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

/** Worked out again only when a section opens or another level is looked at. */
function boundsFor(pack: Pack): (open: readonly string[], level: number) => Bounds {
  let key: string | null = null
  let known: Bounds
  return (open, level) => {
    const wanted = `${level}|${open.join()}`
    if (key !== wanted) known = viewBounds(pack, open, level)
    key = wanted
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
  const sun = buildSun(pack)
  scene.add(sun.light, sun.light.target, new AmbientLight('#ffffff', 0.7), new HemisphereLight('#ffffff', '#d8c7b8', 1.1))

  const icons = new IconSet()
  const stage = buildStage(pack, kit)
  scene.add(stage.object)
  const facilities = new FacilityLayer(scene, pack, kit, icons)
  const actors = new ActorLayer(scene, pack, kit, icons)
  const lifts = new LiftLayer(scene, pack, kit)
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

  const clearFloats = () => {
    floats.forEach((f) => scene.remove(f.sprite))
    floats.length = 0
  }
  /** The level the player is on: the only one drawn. */
  let level = 0
  let seen = false
  const goTo = (now: World) => {
    const at = levelAt(pack, tileOf(now.actors.find((a) => a.kind === 'player')!.pos))
    if (seen && at === level) return
    level = at
    seen = true
    eye.reset()
    clearFloats()
    if (hasLevels(pack)) sun.aim(viewBounds(pack, now.zones, level))
  }

  /** Follows the player, but visits a section while it rises. The first steer ends the visit for good. */
  const look = (before: World, now: World, alpha: number, seconds: number) => {
    const to = now.actors.find((a) => a.kind === 'player')!
    const from = cameFrom(before.actors.find((a) => a.kind === 'player'), to)
    if (to.steer.x !== 0 || to.steer.y !== 0) growth.lookAway()
    const next = growth.rising()
    const rising = next && levelOfSection(pack, next) === level ? next : null
    const at = rising
      ? middleOf(pack, rising)
      : { x: (from.x + (to.pos.x - from.x) * alpha) / TILE, y: (from.y + (to.pos.y - from.y) * alpha) / TILE }
    eye.follow(at.x, at.y, bounds(now.zones, level), seconds)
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
      goTo(now)
      growth.update(now.zones, covered ? 0 : seconds)
      stage.draw(now.zones, growth, level)
      signs.draw(now.zones, level)
      lifts.draw(now.zones, level)
      facilities.draw(now, seconds, growth, level)
      actors.draw(before, now, alpha, seconds, level)
      money.draw(now, seconds, actors.bodyOf, level)
      const tip = now.tipsHidden ? undefined : pack.tips.find((t) => (now.counters[t.counter] ?? 0) < t.until)
      facilities.point(tip?.facility ?? tillOverdue(now), level)
      look(before, now, alpha, seconds)
      moveFloats(seconds)
      renderer.render(scene, eye.camera)
    },
    play(events) {
      for (const e of events) {
        if ((e.type !== 'paid' && e.type !== 'banked') || floats.length >= MAX_FLOATS) continue
        if (levelAt(pack, tileOf(e.at)) !== level) continue
        const sprite = icons.sprite(icons.text(`+${e.amount}`, '#c77700'), 1.5)
        sprite.position.set(e.at.x / TILE, 1.7, e.at.y / TILE)
        scene.add(sprite)
        floats.push({ sprite, age: 0 })
      }
    },
    reset() {
      actors.clear()
      clearFloats()
      seen = false
      eye.reset()
      growth.reset()
    },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() {
      actors.dispose()
      facilities.dispose()
      money.dispose()
      signs.dispose()
      lifts.dispose()
      stage.dispose()
      icons.dispose()
      sun.light.dispose()
      disposeShapes()
      renderer.dispose()
    },
  }
}
