import { BoxGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, type Object3D, type Scene, type Sprite } from 'three'
import type { FacilityDef, Pack } from '../content/schema'
import { MAIN, placedDecor, planTiles, sectionAt } from '../content/sections'
import { sameTile } from '../core/grid'
import type { Tile, World } from '../core/types'
import type { Growth } from './growth'
import type { IconSet } from './icons'
import type { PropModel, SceneKit } from './kit'
import { servedAt } from './served'
import { box, paint } from './shapes'

/** Tall enough to hide any furniture under the floor before it rises. */
const DEPTH = 2
const NOTHING: readonly string[] = []

/** A closed place wears a lock. A partner does not: it comes with its place, and a lock would clutter it. */
export const showsLock = (def: Pick<FacilityDef, 'partnerTask'>, unlocked: boolean): boolean => !unlocked && !def.partnerTask

/** Until a partner is bought its floor is marked, so nobody is stopped by something they cannot see. */
export const showsPlan = (def: Pick<FacilityDef, 'partnerTask' | 'solid'>, unlocked: boolean): boolean =>
  !unlocked && def.partnerTask !== undefined && def.solid

interface Spot {
  def: FacilityDef
  model: PropModel
  lock: Sprite
  plan: Mesh
  job: Sprite
  ring: Mesh
  home: Home
}

/** Which section something stands in, and where. */
interface Home {
  section: string
  tile: Tile
}

/** On a wall that two sections share, the side it is worked from decides. */
function sectionOf(pack: Pack, { at, work }: FacilityDef): string {
  const shared = planTiles(pack).some((t) => sameTile(t, at) && t.sections.length > 1)
  return sectionAt(pack, shared ? work : at) ?? MAIN
}

/** Furniture, plus the signs that say what needs doing where. */
export class FacilityLayer {
  private readonly group = new Group()
  private readonly spots = new Map<string, Spot>()
  private readonly decor: Array<{ object: Object3D; home: Home }> = []
  private readonly ringShape = new RingGeometry(0.3, 0.42, 32)
  private readonly ringPaint = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false })
  private readonly planShape = new BoxGeometry(1, 0.12, 1)
  private readonly pointer: Sprite
  private readonly pack: Pack
  private readonly icons: IconSet
  private time = 0

  constructor(scene: Scene, pack: Pack, kit: SceneKit, icons: IconSet) {
    this.pack = pack
    this.icons = icons
    const build = (prop: string, size: { w: number; h: number }): PropModel =>
      kit.props[prop]?.(size) ?? { object: box('#c9a9e0', [size.w * 0.8, 0.6, size.h * 0.8]) }
    for (const d of placedDecor(pack)) {
      const { object } = build(d.prop, d.size)
      object.position.set(d.at.x + d.size.w / 2, 0, d.at.y + d.size.h / 2)
      this.group.add(object)
      this.decor.push({ object, home: { section: d.section, tile: d.at } })
    }
    for (const f of pack.facilities) {
      const model = build(f.prop, f.size)
      const x = f.at.x + f.size.w / 2
      const z = f.at.y + f.size.h / 2
      model.object.position.set(x, 0, z)
      const lock = icons.sprite(icons.bubble('🔒'), 0.7)
      lock.position.set(x, 0.5, z)
      const job = icons.sprite(icons.bubble('❗'), 0.85)
      job.position.set(x, 1.5, z)
      const ring = new Mesh(this.ringShape, this.ringPaint)
      ring.rotation.x = -Math.PI / 2
      ring.position.set(f.work.x + 0.5, 0.02, f.work.y + 0.5)
      const plan = new Mesh(this.planShape, paint('#d9c7a3'))
      plan.scale.set(f.size.w * 0.88, 1, f.size.h * 0.94)
      plan.position.set(x, 0.06, z)
      plan.receiveShadow = true
      this.group.add(model.object, lock, plan, job, ring)
      this.spots.set(f.id, { def: f, model, lock, plan, job, ring, home: { section: sectionOf(pack, f), tile: f.at } })
    }
    this.pointer = icons.sprite(icons.bubble('👇'), 0.9)
    this.group.add(this.pointer)
    scene.add(this.group)
  }

  /** Puts something at the height its section has risen to, or hides it while that is closed. */
  private raise(object: Object3D, { section, tile }: Home, growth: Growth): number {
    const rise = growth.rise(section, tile)
    object.position.y = (rise - 1) * DEPTH
    object.visible = rise > 0
    return rise
  }

  draw(world: World, seconds: number, growth: Growth): void {
    this.decor.forEach(({ object, home }) => this.raise(object, home, growth))
    this.time += seconds
    const bounce = Math.sin(this.time * 5) * 0.07
    const served = servedAt(this.pack, world)
    for (const state of world.facilities) {
      const spot = this.spots.get(state.id)
      if (!spot) continue
      const { model, lock, plan, job, ring } = spot
      const rise = this.raise(model.object, spot.home, growth)
      model.object.visible &&= state.unlocked
      lock.visible = showsLock(spot.def, state.unlocked) && rise === 1
      plan.visible = showsPlan(spot.def, state.unlocked) && rise === 1
      model.update?.(state, served.get(state.id) ?? NOTHING)
      const open = world.tasks.filter((t) => t.facilityId === state.id && !t.active)
      // The most important job at this spot decides the sign.
      const defs = open.map((t) => this.pack.tasks.find((d) => d.id === t.defId)!)
      const top = defs.reduce<(typeof defs)[number] | null>((best, d) => (best && best.priority >= d.priority ? best : d), null)
      job.visible = ring.visible = top !== null
      if (!top) continue
      job.material = this.icons.bubble(top.icon)
      job.position.y = 1.5 + bounce
      ring.scale.setScalar(1 + bounce)
    }
  }

  /** Points at a facility the current tip is about. */
  point(facilityId: string | null): void {
    const f = this.pack.facilities.find((x) => x.id === facilityId)
    this.pointer.visible = f !== undefined
    if (f) this.pointer.position.set(f.work.x + 0.5, 1.1 + Math.abs(Math.sin(this.time * 4)) * 0.3, f.work.y + 0.5)
  }

  dispose(): void {
    this.group.removeFromParent()
    this.ringShape.dispose()
    this.planShape.dispose()
    this.ringPaint.dispose()
  }
}
