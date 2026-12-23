import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Scene, type Sprite } from 'three'
import { effectivePack } from '../content/layouts'
import { levelAt } from '../content/levels'
import type { Pack } from '../content/schema'
import { footKey } from '../core/drivers'
import { sameTile, tileOf } from '../core/grid'
import { insideLift } from '../core/rides'
import { isScored } from '../core/scored'
import { TILE, type Actor, type Point, type Task, type Visit, type World } from '../core/types'
import type { IconSet } from './icons'
import type { SceneKit } from './kit'
import { buildPerson, isFlat, type Person, type Pose } from './person'
import { box, fuse } from './shapes'
import { buildVehicle, vehicleLook } from './vehicle'

interface Figure {
  person: Person
  drives: boolean
  mood: Sprite
  bar: Group
  fill: Mesh
  angle: number
  carrying: string
}

const barGeometry = new PlaneGeometry(1, 1)
const BAR_WIDTH = 0.9

/** Keeps one figure per actor and moves it smoothly between ticks. */
export class ActorLayer {
  private readonly figures = new Map<string, Figure>()
  private readonly back = new MeshBasicMaterial({ color: '#3b3347', depthTest: false, transparent: true, opacity: 0.8 })
  private readonly front = new MeshBasicMaterial({ color: '#5fd38a', depthTest: false, transparent: true })
  private readonly scene: Scene
  private pack: Pack
  private readonly kit: SceneKit
  private readonly icons: IconSet

  constructor(scene: Scene, pack: Pack, kit: SceneKit, icons: IconSet) {
    this.scene = scene
    this.pack = pack
    this.kit = kit
    this.icons = icons
  }

  draw(before: World, now: World, alpha: number, seconds: number, level = 0): void {
    // People face and lie on furniture, which a layout may have moved.
    this.pack = effectivePack(this.pack, now.counters)
    const earlier = new Map(before.actors.map((a) => [a.id, a]))
    const visits = new Map(now.visits.map((v) => [v.actorId, v]))
    const alive = new Set<string>()
    for (const a of now.actors) {
      alive.add(a.id)
      const f = this.figureFor(a, visits.get(a.id), now)
      f.person.object.visible = levelAt(this.pack, tileOf(a.pos)) === level && !insideLift(now, a.id)
      if (!f.person.object.visible) continue
      const from = cameFrom(earlier.get(a.id), a)
      const x = (from.x + (a.pos.x - from.x) * alpha) / TILE
      const z = (from.y + (a.pos.y - from.y) * alpha) / TILE
      const moving = from.x !== a.pos.x || from.y !== a.pos.y
      const task = now.tasks.find((t) => t.id === a.taskId)
      const visit = visits.get(a.id)
      const pose = this.pose(a, moving, task, visit, now)
      this.place(f, a, x, z, pose, seconds, task)
      f.person.animate(pose, seconds)
      this.showCarry(f, a)
      this.showProgress(f, task)
      this.showMood(f, visit, now, pose)
    }
    for (const [id, f] of this.figures) {
      if (alive.has(id)) continue
      this.remove(f)
      this.figures.delete(id)
    }
  }

  /** The figure's body, for things it wears. */
  bodyOf = (actorId: string) => this.figures.get(actorId)?.person.object

  clear(): void {
    this.figures.forEach((f) => this.remove(f))
    this.figures.clear()
  }

  private remove({ person }: Figure): void {
    this.scene.remove(person.object)
    person.dispose()
  }

  dispose(): void {
    this.clear()
    this.back.dispose()
    this.front.dispose()
    barGeometry.dispose()
  }

  /** Somebody who has left their car is a person from then on. */
  private figureFor(a: Actor, visit: Visit | undefined, world: World): Figure {
    const lane = this.pack.archetypes.some((x) => x.id === visit?.archetype && x.lane)
    const drives = lane && !(footKey(visit!.id) in world.counters)
    const known = this.figures.get(a.id)
    if (known && known.drives === drives) return known
    if (known) this.remove(known)
    return this.add(a, drives)
  }

  private build(a: Actor, drives: boolean): Person {
    if (drives) return buildVehicle(vehicleLook(this.kit, a.look))
    const looks = a.kind === 'player' ? [this.kit.player] : a.kind === 'worker' ? this.kit.staff : this.kit.customers
    return buildPerson(looks[a.look % looks.length])
  }

  private add(a: Actor, drives: boolean): Figure {
    const person = this.build(a, drives)
    const mood = this.icons.sprite(this.icons.bubble('🙂'), 0.62)
    mood.position.y = 1.65
    const bar = new Group()
    const back = new Mesh(barGeometry, this.back)
    back.scale.set(BAR_WIDTH + 0.08, 0.2, 1)
    const fill = new Mesh(barGeometry, this.front)
    back.renderOrder = 11
    fill.renderOrder = 12
    bar.add(back, fill)
    bar.position.y = 1.55
    person.object.add(mood, bar)
    this.scene.add(person.object)
    const figure = { person, drives, mood, bar, fill, angle: drives ? heading(a) : 0, carrying: '' }
    this.figures.set(a.id, figure)
    return figure
  }

  private pose(a: Actor, moving: boolean, task: Task | undefined, visit: Visit | undefined, world: World): Pose {
    if (moving) return 'walk'
    if (task?.active) return 'work'
    if (visit?.slot) {
      const status = world.facilities.find((f) => f.id === visit.slot!.facilityId)?.slots[visit.slot.index]
      const spot = this.facility(visit.slot.facilityId)
      const there = spot?.slots[visit.slot.index]
      if (status === 'inUse' && there && sameTile(there, tileOf(a.pos))) return spot.pose
    }
    return a.kind === 'player' && (a.steer.x !== 0 || a.steer.y !== 0) ? 'walk' : 'stand'
  }

  private facility = (id: string) => this.pack.facilities.find((f) => f.id === id)

  private place(f: Figure, a: Actor, x: number, z: number, pose: Pose, seconds: number, task: Task | undefined): void {
    const o = f.person.object
    o.position.set(x, 0, z)
    let toward = heading(a)
    // Face the furniture being worked at or sat at.
    const slot = this.facility(task?.active ? task.facilityId : '')
    const seat = pose === 'sit' || isFlat(pose) ? this.nearest(x, z) : undefined
    const look = f.drives ? undefined : (slot ?? seat)
    if (look) {
      const cx = look.at.x + look.size.w / 2
      const cz = look.at.y + look.size.h / 2
      if (isFlat(pose)) {
        // Head to the north, or to the west on furniture turned sideways.
        const sideways = look.size.w > look.size.h
        o.position.set(sideways ? look.at.x + look.size.w - 0.35 : cx, 0, sideways ? cz : look.at.y + look.size.h - 0.35)
        toward = sideways ? Math.PI / 2 : 0
      } else toward = Math.atan2(cx - x, cz - z)
    }
    const turn = Math.atan2(Math.sin(toward - f.angle), Math.cos(toward - f.angle))
    f.angle = isFlat(pose) ? toward : f.angle + turn * Math.min(1, seconds * 12)
    o.rotation.y = f.angle
    // Signs stay flat to the camera while the body turns under them.
    f.bar.rotation.set(-0.9, -f.angle, 0, 'YXZ')
  }

  private nearest(x: number, z: number) {
    return this.pack.facilities.find((f) => f.slots.some((s) => Math.abs(s.x + 0.5 - x) < 0.1 && Math.abs(s.y + 0.5 - z) < 0.1))
  }

  private showCarry(f: Figure, a: Actor): void {
    const items = Object.entries(a.carry).flatMap(([item, qty]) => Array.from({ length: Math.min(qty, 6) }, () => item))
    const key = items.join()
    if (key === f.carrying) return
    f.carrying = key
    f.person.hands.clear()
    if (items.length === 0) return
    const pile = items.map((item, i) => box(this.kit.items[item] ?? '#ffffff', [0.34, 0.11, 0.26], [0, i * 0.125, 0]))
    f.person.hands.add(fuse(pile, `pile:${key}`))
  }

  private showProgress(f: Figure, task: Task | undefined): void {
    f.bar.visible = task?.active ?? false
    if (!task?.active) return
    const total = (this.pack.tasks.find((t) => t.id === task.defId)?.ticks ?? 1) * 100
    const share = Math.max(0.02, Math.min(1, task.progress / total))
    f.fill.scale.set(BAR_WIDTH * share, 0.13, 1)
    f.fill.position.set((BAR_WIDTH * (share - 1)) / 2, 0, 0.01)
  }

  private showMood(f: Figure, visit: Visit | undefined, world: World, pose: Pose): void {
    const icon = visit ? moodIcon(visit, world, pose) : null
    f.mood.visible = icon !== null
    if (icon) f.mood.material = this.icons.bubble(icon)
  }
}

/** A rider appears at the other stop: blending there would fly them across the building. */
export function cameFrom(before: Actor | undefined, now: Actor): Point {
  if (!before) return now.pos
  const jumped = Math.abs(before.pos.x - now.pos.x) > TILE || Math.abs(before.pos.y - now.pos.y) > TILE
  return jumped ? now.pos : before.pos
}

const heading = (a: Actor): number => Math.atan2(a.facing.x, a.facing.y)

/** Different faces, not just different colours, show how long somebody has left. */
function moodIcon(v: Visit, world: World, pose: Pose): string | null {
  if (pose === 'lie') return '💤'
  if (pose === 'swim') return '😊'
  // Somebody who only skipped an extra stop says goodbye: their visit had been counted already.
  if (v.status === 'leaving') return v.patience > 0 ? '💛' : isScored(world, v) ? '👋' : '💨'
  const share = v.patience / v.maxPatience
  const waiting = v.queueId !== null || world.tasks.some((t) => t.id === v.taskId && !t.active)
  if (!waiting) return null
  return share > 0.66 ? '🙂' : share > 0.4 ? '😐' : share > 0.18 ? '😟' : '😠'
}
