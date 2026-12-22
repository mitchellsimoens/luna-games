import type { Pack, StockDef } from '../content/schema'
import type { Actor, Counts, World } from '../core/types'
import { facility, facilityDef, itemDef, taskDef, type Ctx } from './context'

export const stockDef = (pack: Pack, facilityId: string, item: string): StockDef | undefined =>
  facilityDef(pack, facilityId).stock.find((s) => s.item === item)

export const carried = (a: Actor, item: string): number => a.carry[item] ?? 0
export const carriedTotal = (a: Actor): number => Object.values(a.carry).reduce((x, y) => x + y, 0)

export function addTo(counts: Counts, item: string, by: number): void {
  const next = (counts[item] ?? 0) + by
  if (next < 0) throw new Error(`Negative amount of ${item}`)
  if (next === 0) delete counts[item]
  else counts[item] = next
}

/**
 * Units promised to work in progress. Worked out from who owns which task, never stored,
 * so letting go of a task can never leave stock locked away.
 */
export function promised(world: World, pack: Pack, facilityId: string, item: string): number {
  let total = 0
  for (const t of world.tasks) {
    if (!t.ownerId) continue
    for (const n of taskDef(pack, t.defId).needs) {
      if (n.item !== item) continue
      if (n.from === 'facility' && t.facilityId === facilityId) total += n.qty
      if (n.from === 'hands' && t.sourceId === facilityId) total += n.qty
    }
  }
  return total
}

/** Units free to use now. Endless supplies always have plenty. */
export function available(world: World, pack: Pack, facilityId: string, item: string): number {
  const def = stockDef(pack, facilityId, item)
  const state = facility(world, facilityId)
  if (!def || !state.unlocked) return 0
  if (def.infinite) return Number.MAX_SAFE_INTEGER
  return (state.stock[item] ?? 0) - promised(world, pack, facilityId, item)
}

export function freeSpace(world: World, pack: Pack, facilityId: string, item: string): number {
  const def = stockDef(pack, facilityId, item)
  const state = facility(world, facilityId)
  if (!def || !state.unlocked || def.infinite) return 0
  let incoming = 0
  for (const t of world.tasks) {
    if (!t.ownerId || t.intoId !== facilityId) continue
    const makes = taskDef(pack, t.defId).makes
    if (makes?.item === item) incoming += makes.qty
  }
  return def.capacity - (state.stock[item] ?? 0) - incoming
}

export function findOutput(world: World, pack: Pack, tag: string, item: string, qty: number): string | null {
  const place = pack.facilities.find((f) => f.tags.includes(tag) && freeSpace(world, pack, f.id, item) >= qty)
  return place?.id ?? null
}

/** True when the item can always be fetched again for free, so putting it down loses nothing. */
export const isEndless = (pack: Pack, item: string): boolean =>
  pack.facilities.some((f) => f.stock.some((s) => s.item === item && s.infinite))

/**
 * How many more made-to-order units may leave the shelves. Units already in someone's hands
 * or being fetched cover open hand-delivery jobs first.
 */
export function pickupAllowance(world: World, pack: Pack, item: string): number {
  if (!itemDef(pack, item).madeToOrder) return Number.MAX_SAFE_INTEGER
  let wanted = 0
  let fetching = 0
  for (const t of world.tasks) {
    for (const n of taskDef(pack, t.defId).needs) {
      if (n.item !== item || n.from !== 'hands') continue
      wanted += n.qty
      if (t.ownerId && t.sourceId) fetching += n.qty
    }
  }
  const held = world.actors.reduce((sum, a) => sum + carried(a, item), 0)
  return wanted - held - fetching
}

/** After an order is cancelled, throws away made items that no remaining customer is owed. */
export function discardUnowed(ctx: Ctx): void {
  const { world, pack, events } = ctx
  for (const { id: item, madeToOrder } of pack.items) {
    if (!madeToOrder) continue
    const owed = world.visits.reduce((sum, v) => sum + (v.owed[item] ?? 0), 0)
    const shelves = world.facilities.filter((f) => (f.stock[item] ?? 0) > 0)
    const held = world.actors.reduce((sum, a) => sum + carried(a, item), 0)
    let extra = held + shelves.reduce((sum, f) => sum + f.stock[item], 0) - owed
    if (extra <= 0) continue
    events.push({ type: 'wasted', item, qty: extra })
    // Hands first when they hold more than hand deliveries need, so nobody is left stuck with it.
    for (const a of world.actors) {
      const own = ownNeed(world, pack, a, item)
      while (extra > 0 && carried(a, item) > own && pickupAllowance(world, pack, item) < 0) {
        addTo(a.carry, item, -1)
        extra--
      }
    }
    for (const f of shelves) {
      while (extra > 0 && available(world, pack, f.id, item) > 0) {
        addTo(f.stock, item, -1)
        extra--
      }
    }
    for (const a of world.actors) {
      while (extra > 0 && carried(a, item) > 0) {
        addTo(a.carry, item, -1)
        extra--
      }
    }
  }
}

function ownNeed(world: World, pack: Pack, a: Actor, item: string): number {
  const task = world.tasks.find((t) => t.ownerId === a.id)
  if (!task) return 0
  return taskDef(pack, task.defId).needs.reduce((n, x) => (x.from === 'hands' && x.item === item ? n + x.qty : n), 0)
}
