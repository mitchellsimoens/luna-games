/** The money lying about, and the stack on the player's back. One shared mesh for each size. */
import { Group, type Mesh, type Object3D, type Scene } from 'three'
import { effectivePack } from '../content/layouts'
import { levelAt } from '../content/levels'
import type { FacilityDef, Pack } from '../content/schema'
import type { World } from '../core/types'
import { pileAmount, purseAmount } from '../core/money'
import type { MoneyLook, SceneKit } from './kit'
import { box, cylinder, fuse } from './shapes'

const PLAIN: MoneyLook = { note: '#5cbb72', band: '#fff4d6', coin: '#f5bf2f' }
/** The least amount shown at each size. */
const SIZES = [1, 10, 25, 50, 100, 200, 400]
/** For each size: notes in each bundle, then coins in each little tower. */
const PILES: ReadonlyArray<{ bundles: number[]; coins: number[] }> = [
  { bundles: [], coins: [2, 1] },
  { bundles: [2], coins: [2, 1] },
  { bundles: [5], coins: [3, 2] },
  { bundles: [6, 4], coins: [4, 2] },
  { bundles: [8, 6, 5], coins: [5, 3] },
  { bundles: [9, 7, 6, 5], coins: [6, 4, 2] },
  { bundles: [12, 10, 11, 8, 9, 7], coins: [8, 6, 4] },
]
const CARRIED = [2, 3, 5, 7, 9, 12, 15]
const NOTE = 0.05
const NOTE_WIDTH = 0.27
const CARRIED_NOTE = 0.085
/** Wider than the figure, so that even a little shows from the front. */
const CARRIED_WIDTH = 0.52
/** How far a pile is moved off the middle of the work tile. */
const ASIDE = 0.14

/** 0 for nothing, then 1 to 7. */
export const pileLevel = (amount: number): number => SIZES.filter((least) => amount >= least).length

/** Where the pile lies, in tiles. By default beside the work spot, on the side the customer is not. */
export function pileSpot({ work, slots, pileAt }: FacilityDef): { x: number; z: number } {
  if (pileAt) return { x: pileAt.x + 0.5, z: pileAt.y + 0.5 }
  const side = slots[0] && slots[0].x < work.x ? 1 : -1
  return { x: work.x + 0.5 + side * ASIDE, z: work.y + 0.5 }
}

/** A banded bundle of notes. Every other note is set in a little so that they can be counted. */
function bundle(look: MoneyLook, x: number, z: number, notes: number, thick: number, width: number): Mesh[] {
  const sheets = Array.from({ length: notes }, (_, i) =>
    box(look.note, [width - (i % 2) * 0.02, thick * 0.82, width * 0.6], [x, i * thick, z]),
  )
  return [...sheets, box(look.band, [width * 0.26, notes * thick, width * 0.63], [x, 0, z])]
}

const tower = (look: MoneyLook, x: number, z: number, coins: number): Mesh[] =>
  Array.from({ length: coins }, (_, i) => cylinder(look.coin, 0.085, 0.032, [x + (i % 2) * 0.012, i * 0.04, z]))

function pileParts(look: MoneyLook, level: number): Mesh[] {
  const { bundles, coins } = PILES[level - 1]
  const across = Math.min(3, bundles.length)
  const notes = bundles.flatMap((n, i) =>
    bundle(look, ((i % 3) - (across - 1) / 2) * 0.29, i < 3 ? 0 : -0.19, n, NOTE, NOTE_WIDTH),
  )
  const front = bundles.length > 0 ? 0.18 : 0
  return [...notes, ...coins.flatMap((n, i) => tower(look, (i - (coins.length - 1) / 2) * 0.19, front, n))]
}

const shape = (look: MoneyLook, kind: 'pile' | 'carry', level: number): Mesh =>
  fuse(
    kind === 'pile' ? pileParts(look, level) : bundle(look, 0, 0, CARRIED[level - 1], CARRIED_NOTE, CARRIED_WIDTH),
    `money:${kind}:${level}:${Object.values(look).join()}`,
  )

/** One mesh for each thing that holds money, swapped only when its size changes. */
interface Shown {
  level: number
  mesh: Mesh | null
}

export class MoneyLayer {
  private readonly group = new Group()
  private readonly piles = new Map<string, Shown>()
  private readonly carried: Shown = { level: 0, mesh: null }
  private pack: Pack
  private readonly look: MoneyLook
  private readonly moving: boolean
  private time = 0

  constructor(scene: Scene, pack: Pack, kit: SceneKit, moving: boolean) {
    this.pack = pack
    this.look = kit.money ?? PLAIN
    this.moving = moving
    scene.add(this.group)
  }

  /** `bodyOf` finds the figure that carries the purse. */
  draw(world: World, seconds: number, bodyOf: (actorId: string) => Object3D | undefined, level = 0): void {
    if (!this.pack.cash) return
    // Piles lie beside furniture, which a layout may have moved.
    this.pack = effectivePack(this.pack, world.counters)
    this.time += seconds
    this.pack.facilities.forEach((f, i) => {
      const shown = this.piles.get(f.id) ?? { level: 0, mesh: null }
      this.piles.set(f.id, shown)
      const mesh = this.show(shown, 'pile', pileAmount(world, f.id), this.group)
      if (!mesh) return
      const spot = pileSpot(f)
      // Neighbours are out of step with each other.
      const bob = this.moving ? (Math.sin(this.time * 3 + i) + 1) * 0.02 : 0
      mesh.position.set(spot.x, 0.01 + bob, spot.z)
      mesh.visible = levelAt(this.pack, f.work) === level
    })
    const player = world.actors.find((a) => a.kind === 'player')!
    const body = bodyOf(player.id)
    if (body) this.show(this.carried, 'carry', purseAmount(world), body)?.position.set(0, 0.55, -0.32)
  }

  private show(shown: Shown, kind: 'pile' | 'carry', amount: number, parent: Object3D): Mesh | null {
    const level = pileLevel(amount)
    if (level !== shown.level && level > 0) {
      shown.mesh?.removeFromParent()
      shown.mesh = shape(this.look, kind, level)
      shown.level = level
    }
    if (!shown.mesh) return null
    shown.mesh.visible = level > 0
    // The figure is built anew when a different game is loaded.
    if (shown.mesh.parent !== parent) parent.add(shown.mesh)
    return level > 0 ? shown.mesh : null
  }

  dispose(): void {
    this.group.removeFromParent()
    this.carried.mesh?.removeFromParent()
  }
}
