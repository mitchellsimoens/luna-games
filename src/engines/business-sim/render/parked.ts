/**
 * Cars their drivers have left. One stands while its counter is there; when that goes, a picture of it
 * drives off to the end of the lane and fades. Nothing here touches the game.
 */
import { Group, Mesh, MeshBasicMaterial, type Material, type Scene } from 'three'
import { drivesTo } from '../content/getOut'
import { levelAt } from '../content/levels'
import { buildGrid } from '../content/packGrid'
import type { Pack } from '../content/schema'
import { CAR, carPlace } from '../core/drivers'
import { distanceField, nextTile } from '../core/grid'
import type { Tile, World } from '../core/types'
import type { SceneKit } from './kit'
import { buildVehicle, vehicleLook } from './vehicle'

/** Tiles a second: quicker than a car arrives, so the next one never catches up. */
const SPEED = 4
/** It fades over this many tiles at the end of its way. */
const FADE_TILES = 2

interface Car {
  object: Group
  look: number
  /** From its place to the end of the lane. */
  route: Tile[]
  level: number
  driven: number
  /** Materials of its own, made when it starts to leave. */
  faded: Material[]
}

export function laneRoute(pack: Pack, zones: readonly string[], from: Tile, to: Tile): Tile[] {
  const grid = buildGrid(pack, zones, 'lane')
  const field = distanceField(grid, to)
  const route = [from]
  for (let t = nextTile(grid, field, from); t; t = nextTile(grid, field, t)) route.push(t)
  return route
}

/** Where a car is after driving this far, and which way it points. */
function place({ object, route }: Car, driven: number): void {
  const i = Math.min(Math.floor(driven), Math.max(0, route.length - 2))
  const [from, to = from] = [route[i], route[i + 1]]
  const part = Math.min(1, driven - i)
  object.position.set(from.x + 0.5 + (to.x - from.x) * part, 0, from.y + 0.5 + (to.y - from.y) * part)
  if (to !== from) object.rotation.y = Math.atan2(to.x - from.x, to.y - from.y)
}

/**
 * Readies a car for fading. The shared paint must stay solid, so it gets a copy, and its depth is
 * drawn first, or its own far side would show through. A ghost casts no shadow.
 */
function ghost({ object, faded }: Car): void {
  const solid: Mesh[] = []
  object.traverse((o) => void (o instanceof Mesh && solid.push(o)))
  for (const mesh of solid) {
    const depth = mesh.clone(false)
    depth.material = new MeshBasicMaterial({ colorWrite: false, transparent: true })
    const paint = (mesh.material as Material).clone()
    paint.transparent = true
    mesh.material = paint
    // After everything else that is see-through, depth before paint.
    depth.renderOrder = 1
    mesh.renderOrder = 2
    mesh.castShadow = depth.castShadow = false
    mesh.parent!.add(depth)
    faded.push(paint, depth.material)
  }
}

export class ParkedLayer {
  private readonly standing = new Map<string, Car>()
  private leaving: Car[] = []
  private readonly scene: Scene
  private readonly pack: Pack
  private readonly kit: SceneKit
  private readonly animated: boolean

  constructor(scene: Scene, pack: Pack, kit: SceneKit, animated = true) {
    this.scene = scene
    this.pack = pack
    this.kit = kit
    this.animated = animated
  }

  draw(world: World, seconds: number, level = 0): void {
    for (const [key, car] of this.standing) {
      if (world.counters[key] === car.look) continue
      this.standing.delete(key)
      this.sendOff(car)
    }
    for (const key of Object.keys(world.counters)) if (key.startsWith(CAR) && !this.standing.has(key)) this.park(world, key)
    for (const car of this.standing.values()) car.object.visible = car.level === level
    this.drive(seconds, level)
  }

  private park(world: World, key: string): void {
    const { facilityId, index } = carPlace(key)
    const home = this.pack.facilities.find((f) => f.id === facilityId)
    const slot = home?.slots[index]
    const lane = home && this.pack.archetypes.find((a) => drivesTo(a, home))?.lane
    if (!slot || !lane) return
    const look = world.counters[key]
    const object = new Group().add(buildVehicle(vehicleLook(this.kit, look - 1)).object)
    object.name = key
    const car: Car = { object, look, route: laneRoute(this.pack, world.zones, slot, lane.end), level: levelAt(this.pack, slot), driven: 0, faded: [] }
    place(car, 0)
    this.scene.add(object)
    this.standing.set(key, car)
  }

  private sendOff(car: Car): void {
    if (!this.animated) return this.remove(car)
    ghost(car)
    this.leaving.push(car)
  }

  private drive(seconds: number, level: number): void {
    this.leaving = this.leaving.filter((car) => {
      car.driven += seconds * SPEED
      const left = car.route.length - 1 - car.driven
      if (left <= 0) {
        this.remove(car)
        return false
      }
      place(car, car.driven)
      car.object.visible = car.level === level
      for (const m of car.faded) m.opacity = Math.min(1, left / FADE_TILES)
      return true
    })
  }

  private remove({ object, faded }: Car): void {
    this.scene.remove(object)
    faded.forEach((m) => m.dispose())
  }

  clear(): void {
    for (const car of [...this.standing.values(), ...this.leaving]) this.remove(car)
    this.standing.clear()
    this.leaving = []
  }
}
