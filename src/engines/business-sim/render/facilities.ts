import { Group, Mesh, MeshBasicMaterial, RingGeometry, type Scene, type Sprite } from 'three'
import type { Pack } from '../content/schema'
import { placedDecor } from '../content/sections'
import type { World } from '../core/types'
import type { IconSet } from './icons'
import type { PropModel, SceneKit } from './kit'
import { box } from './shapes'

interface Spot {
  model: PropModel
  lock: Sprite
  job: Sprite
  ring: Mesh
}

/** Furniture, plus the signs that say what needs doing where. */
export class FacilityLayer {
  private readonly group = new Group()
  private readonly spots = new Map<string, Spot>()
  private readonly ringShape = new RingGeometry(0.3, 0.42, 32)
  private readonly ringPaint = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false })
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
      this.group.add(model.object, lock, job, ring)
      this.spots.set(f.id, { model, lock, job, ring })
    }
    this.pointer = icons.sprite(icons.bubble('👇'), 0.9)
    this.group.add(this.pointer)
    scene.add(this.group)
  }

  draw(world: World, seconds: number): void {
    this.time += seconds
    const bounce = Math.sin(this.time * 5) * 0.07
    for (const state of world.facilities) {
      const spot = this.spots.get(state.id)
      if (!spot) continue
      const { model, lock, job, ring } = spot
      model.object.visible = state.unlocked
      lock.visible = !state.unlocked
      model.update?.(state)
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
    this.ringPaint.dispose()
  }
}
