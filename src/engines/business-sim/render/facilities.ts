import { BoxGeometry, Group, Mesh, type Object3D, type Scene, type Sprite } from 'three'
import { effectivePack } from '../content/layouts'
import { levelAt } from '../content/levels'
import { plannedSections } from '../content/plans'
import type { FacilityDef, Pack } from '../content/schema'
import { MAIN, placedDecor, planTiles, sectionAt } from '../content/sections'
import { sameTile } from '../core/grid'
import type { Tile, World } from '../core/types'
import type { Growth } from './growth'
import type { IconSet } from './icons'
import type { PropModel, PropPaint, SceneKit } from './kit'
import { decorPaint, hop, propPaint, spotKey } from './restyle'
import { Rings } from './rings'
import { servedAt } from './served'
import { box, paint as painted, release } from './shapes'
import { placeSigns } from './signsOfPlace'

/** Tall enough to hide any furniture under the floor before it rises. */
const DEPTH = 2
const NOTHING: readonly string[] = []

/**
 * A closed place wears a lock. A partner does not: it comes with its place, and a lock would clutter it.
 * Nor does anything tagged `scenery`, which is only there to look at.
 */
export const showsLock = (def: Partial<Pick<FacilityDef, 'partnerTask' | 'tags'>>, unlocked: boolean): boolean =>
  !unlocked && !def.partnerTask && !def.tags?.includes('scenery')

/** Radians a second. */
const TURNING = 1.3

export function spin({ turns }: PropModel, seconds: number, animated: boolean): void {
  if (turns && animated) turns.rotation.y += seconds * TURNING
}

/** Until a partner is bought its floor is marked, so nobody is stopped by something they cannot see. */
export const showsPlan = (def: Pick<FacilityDef, 'partnerTask' | 'solid'>, unlocked: boolean): boolean =>
  !unlocked && def.partnerTask !== undefined && def.solid

/** A prop, and what it was built from. */
interface Built {
  model: PropModel
  key: string
  /** Seconds since it hopped. */
  age: number
}

interface Spot extends Built {
  def: FacilityDef
  lock: Sprite
  plan: Mesh
  job: Sprite
  /** Where its jobs are done from. */
  work: Tile
  home: Home
}

/** Which section something stands in, and where. */
interface Home {
  section: string
  tile: Tile
}

const keyOf = (d: { prop: string; at: Tile; size: { w: number; h: number } }, paint?: PropPaint): string =>
  [d.prop, d.at.x, d.at.y, d.size.w, d.size.h, paint?.option, ...(paint?.colors ?? [])].join()

/** On a wall that two sections share, the side it is worked from decides. */
function sectionOf(pack: Pack, { at, work }: FacilityDef): string {
  const shared = planTiles(pack).some((t) => sameTile(t, at) && t.sections.length > 1)
  return sectionAt(pack, shared ? work : at) ?? MAIN
}

/** Furniture, plus the signs that say what needs doing where. */
export class FacilityLayer {
  private readonly group = new Group()
  private readonly spots = new Map<string, Spot>()
  private readonly decor: Array<Built & { home: Home }> = []
  private readonly rings: Rings
  private readonly planShape = new BoxGeometry(1, 0.12, 1)
  private readonly pointer: Sprite
  private pack: Pack
  /** The map the decor was built from. Another plan has another. */
  private map: Pack['map']
  private readonly base: Pack
  private readonly kit: SceneKit
  private readonly icons: IconSet
  private readonly animated: boolean
  /** What each decorating spot had last time. Null until the first look, so nothing hops on loading. */
  private chosen: Map<string, string> | null = null
  private time = 0

  constructor(scene: Scene, pack: Pack, kit: SceneKit, icons: IconSet, animated = true) {
    this.pack = this.base = pack
    this.map = pack.map
    this.kit = kit
    this.icons = icons
    this.animated = animated
    this.furnish()
    for (const f of pack.facilities) {
      const lock = icons.sprite(icons.bubble('🔒'), 0.7)
      const job = icons.sprite(icons.bubble('❗'), 0.85)
      const plan = new Mesh(this.planShape, painted('#d9c7a3'))
      plan.receiveShadow = true
      this.group.add(lock, plan, job)
      const spot: Spot = { def: f, model: this.stand(f.prop, f), key: keyOf(f), age: Infinity, lock, plan, job, work: f.work, home: { section: sectionOf(pack, f), tile: f.at } }
      spot.model.object.name = `facility:${f.id}`
      this.spots.set(f.id, spot)
      this.settle(spot, f)
    }
    this.pointer = icons.sprite(icons.bubble('👇'), 0.9)
    this.rings = new Rings(pack.facilities.length)
    this.group.add(this.pointer, this.rings.mesh)
    scene.add(this.group)
  }

  private stand(prop: string, { at, size }: { at: Tile; size: { w: number; h: number } }, paint?: PropPaint): PropModel {
    const model = this.kit.props[prop]?.(size, paint) ?? { object: box('#c9a9e0', [size.w * 0.8, 0.6, size.h * 0.8]) }
    model.object.position.set(at.x + size.w / 2, 0, at.y + size.h / 2)
    this.group.add(model.object)
    return model
  }

  private furnish(): void {
    for (const d of placedDecor(this.pack))
      this.decor.push({ model: this.stand(d.prop, d), key: keyOf(d), age: Infinity, home: { section: d.section, tile: d.at } })
  }

  /** Takes on the plans chosen: other decor, and facilities that may be worked from elsewhere. */
  private replan(): void {
    this.map = this.pack.map
    this.decor.splice(0).forEach(({ model }) => release(model.object))
    this.furnish()
    for (const f of this.pack.facilities) this.settle(this.spots.get(f.id)!, f)
  }

  /** Puts the signs of a facility where it stands now. */
  private settle(spot: Spot, f: FacilityDef): void {
    const { lock, plan, job, home } = spot
    const x = f.at.x + f.size.w / 2
    const z = f.at.y + f.size.h / 2
    lock.position.set(x, 0.5, z)
    plan.position.set(x, 0.06, z)
    plan.scale.set(f.size.w * 0.88, 1, f.size.h * 0.94)
    job.position.set(x, 1.5, z)
    spot.work = f.work
    home.tile = f.at
  }

  /** Builds anew whatever has been moved or painted since last time. */
  private rebuild(built: Built, prop: string, def: { at: Tile; size: { w: number; h: number } }, paint: PropPaint | undefined): boolean {
    const key = keyOf({ prop, ...def }, paint)
    if (key === built.key) return false
    const { name } = built.model.object
    release(built.model.object)
    built.model = this.stand(prop, def, paint)
    built.model.object.name = name
    built.key = key
    return true
  }

  /** Follows the choices made. Returns the decorating spots that changed while being watched. */
  private restyle(world: World): string[] {
    const spots = this.base.decorating?.spots ?? []
    if (spots.length === 0 && plannedSections(this.base).length === 0) return []
    this.pack = effectivePack(this.base, world.counters)
    if (this.pack.map !== this.map) this.replan()
    for (const f of this.pack.facilities) {
      const spot = this.spots.get(f.id)!
      const original = this.base.facilities.find((x) => x.id === f.id)!.prop
      if (this.rebuild(spot, f.prop, f, propPaint(this.pack, world, f.id, original))) this.settle(spot, f)
    }
    placedDecor(this.pack).forEach((d, i) => this.rebuild(this.decor[i], d.prop, d, decorPaint(this.pack, world, d)))
    const now = new Map(spots.map((s) => [s.id, spotKey(this.pack, world, s)]))
    const before = this.chosen
    this.chosen = now
    const changed = before && this.animated ? spots.filter((s) => before.get(s.id) !== now.get(s.id)) : []
    for (const s of changed) for (const id of s.facilities) this.spots.get(id)!.age = 0
    return changed.map((s) => s.id)
  }

  /** The next game drawn is simply there, with nothing hopping. */
  reset(): void {
    this.chosen = null
  }

  /** Puts something at the height its section has risen to, or hides it while that is closed. */
  private raise(object: Object3D, { section, tile }: Home, growth: Growth): number {
    const rise = growth.rise(section, tile)
    object.position.y = (rise - 1) * DEPTH
    object.visible = rise > 0
    return rise
  }

  draw(world: World, seconds: number, growth: Growth, level = 0): string[] {
    const changed = this.restyle(world)
    const here = (home: Home) => levelAt(this.pack, home.tile) === level
    this.decor.forEach(({ model, home }) => {
      this.raise(model.object, home, growth)
      model.object.visible &&= here(home)
    })
    this.time += seconds
    const bounce = Math.sin(this.time * 5) * 0.07
    const served = servedAt(this.pack, world)
    const waiting: Tile[] = []
    for (const state of world.facilities) {
      const spot = this.spots.get(state.id)
      if (!spot) continue
      const { model, lock, plan, job } = spot
      if (!here(spot.home)) {
        model.object.visible = lock.visible = plan.visible = job.visible = false
        continue
      }
      const rise = this.raise(model.object, spot.home, growth)
      model.object.visible &&= state.unlocked
      lock.visible = showsLock(spot.def, state.unlocked) && rise === 1
      plan.visible = showsPlan(spot.def, state.unlocked) && rise === 1
      model.update?.(state, served.get(state.id) ?? NOTHING, placeSigns(world, this.pack, state.id))
      spot.age += seconds
      spin(model, seconds, this.animated)
      model.object.scale.setScalar(hop(spot.age))
      const open = world.tasks.filter((t) => t.facilityId === state.id && !t.active)
      // The most important job at this spot decides the sign.
      const defs = open.map((t) => this.pack.tasks.find((d) => d.id === t.defId)!)
      const top = defs.reduce<(typeof defs)[number] | null>((best, d) => (best && best.priority >= d.priority ? best : d), null)
      job.visible = top !== null
      if (!top) continue
      job.material = this.icons.bubble(top.icon)
      job.position.y = 1.5 + bounce
      waiting.push(spot.work)
    }
    this.rings.show(waiting, 1 + bounce)
    return changed
  }

  /** Points at a facility the current tip is about. */
  point(facilityId: string | null, level = 0): void {
    const f = this.pack.facilities.find((x) => x.id === facilityId && levelAt(this.pack, x.work) === level)
    this.pointer.visible = f !== undefined
    if (f) this.pointer.position.set(f.work.x + 0.5, 1.1 + Math.abs(Math.sin(this.time * 4)) * 0.3, f.work.y + 0.5)
  }

  dispose(): void {
    this.group.removeFromParent()
    this.rings.dispose()
    this.planShape.dispose()
  }
}
