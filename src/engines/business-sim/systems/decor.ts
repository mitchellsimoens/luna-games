/**
 * What the player has chosen lives in counters, because the shape of a save is frozen:
 * `style.<spot>.<part>` and `layout.<spot>` are indexes, `owned.<part>.<option>` is 1 once bought, and
 * `wish.<spot>` is one more than a layout that waits until the place is free.
 */
import { effectivePack, layoutIndex, layoutKey, partOf, spotOf, styleKey, styleOf, wishedLayout, wishKey } from '../content/layouts'
import type { DecorSpot, Pack } from '../content/schema'
import { tileOf } from '../core/grid'
import type { Command, RejectReason, World } from '../core/types'
import { count, facility, type Ctx } from './context'
import { post } from './economy'
import { bloomPercent, totalPercent } from './growing'
import { moveOutOfWalls } from './setup'

const ownedKey = (partId: string, optionId: string): string => `owned.${partId}.${optionId}`

export const spotOpen = (world: World, spot: DecorSpot): boolean => facility(world, spot.facilities[0]).unlocked

/** `yours` can be used at once, `buy` costs coins first, `locked` waits for a goal. */
export function optionState(world: World, pack: Pack, partId: string, index: number): 'yours' | 'buy' | 'locked' {
  const option = partOf(pack, partId)!.options[index]
  if (index === 0 || (option.cost === 0 && !option.goal) || world.counters[ownedKey(partId, option.id)]) return 'yours'
  if (option.goal && world.goalsDone.includes(option.goal)) return 'yours'
  return option.cost > 0 ? 'buy' : 'locked'
}

/** Colours for furniture that has not been bought would be paid for and never seen. */
export function partReady(world: World, pack: Pack, spot: DecorSpot, partId: string): boolean {
  const part = partOf(pack, partId)!
  if (part.paints !== 'prop') return true
  const mine = pack.facilities.filter((f) => spot.facilities.includes(f.id) && (!part.props || part.props.includes(f.prop)))
  // With none of them it paints scenery, which is always there.
  return mine.length === 0 || mine.some((f) => facility(world, f.id).unlocked)
}

/** Whether anybody ever pays from this spot: without a place for a customer, a bonus would be an empty promise. */
export const earnsHere = (pack: Pack, spot: DecorSpot): boolean =>
  pack.facilities.some((f) => spot.facilities.includes(f.id) && f.slots.length > 0)

/** Percent more that is paid from this place, for what has been chosen around it. */
export function bonusPercent(world: World, pack: Pack, facilityId: string): number {
  const spot = pack.decorating?.spots.find((s) => s.facilities.includes(facilityId))
  if (!spot) return 0
  return spot.parts.reduce((n, id) => n + partOf(pack, id)!.options[styleOf(world, spot, id, pack)].bonus, 0)
}

/** The part of a price that the decoration, and anything in bloom, adds, to the nearest coin. */
export function decorBonus(world: World, pack: Pack, facilityId: string | undefined, price: number): number {
  const decor = facilityId ? bonusPercent(world, pack, facilityId) : 0
  return Math.floor((price * totalPercent(decor, bloomPercent(world, pack)) + 50) / 100)
}

/** Furniture only moves when nothing there is in use and no customer is about. Whoever else stands there is moved. */
export function canArrange(world: World, spot: DecorSpot): boolean {
  const here = (id: string | null) => id !== null && spot.facilities.includes(id)
  const inUse = spot.facilities.some((id) => facility(world, id).slots.some((s) => s !== 'free'))
  const wanted = world.tasks.some(
    (t) => (t.ownerId || t.visitId) && (here(t.facilityId) || here(t.sourceId) || here(t.intoId)),
  )
  const { x, y, w, h } = spot.area
  const standing = world.actors.some((a) => {
    const t = tileOf(a.pos)
    return a.kind === 'customer' && t.x >= x && t.y >= y && t.x < x + w && t.y < y + h
  })
  return !inUse && !wanted && !standing
}

export function decorate(ctx: Ctx, { spotId, partId, option }: Extract<Command, { type: 'decorate' }>): RejectReason | null {
  const { world, pack } = ctx
  const spot = spotOf(pack, spotId)
  const chosen = spot?.parts.includes(partId) ? partOf(pack, partId)?.options[option] : undefined
  if (!spot || !chosen) return 'unknown'
  if (!spotOpen(world, spot) || !partReady(world, pack, spot, partId)) return 'locked'
  const state = optionState(world, pack, partId, option)
  if (state === 'locked') return 'locked'
  if (state === 'buy') {
    if (world.wallet < chosen.cost) return 'tooExpensive'
    post(world, `decor:${partId}:${chosen.id}`, -chosen.cost, chosen.label)
    world.counters[ownedKey(partId, chosen.id)] = 1
  }
  if (styleOf(world, spot, partId, pack) === option) return null
  world.counters[styleKey(spotId, partId)] = option
  count(world, 'decorated')
  return null
}

/** Moves the furniture at once, or as soon as the place is free. Asking again changes the wish. */
export function arrange(ctx: Ctx, { spotId, layout }: Extract<Command, { type: 'arrange' }>): RejectReason | null {
  const { world, pack } = ctx
  const spot = spotOf(pack, spotId)
  if (!spot || !spot.layouts[layout]) return 'unknown'
  if (!spotOpen(world, spot)) return 'locked'
  delete world.counters[wishKey(spotId)]
  if (layoutIndex(world.counters, spot) === layout) return null
  if (canArrange(world, spot)) moveFurniture(ctx, spot, layout)
  else world.counters[wishKey(spotId)] = layout + 1
  return null
}

function moveFurniture({ world, pack }: Ctx, spot: DecorSpot, layout: number): void {
  world.counters[layoutKey(spot.id)] = layout
  count(world, 'decorated')
  // Furniture may have landed on somebody, and routes past it have changed.
  world.actors = moveOutOfWalls(world, effectivePack(pack, world.counters)).actors
}

/** Grants every wish whose place is free now. Says whether anything moved. */
export function grantWishes(ctx: Ctx): boolean {
  const { world, pack } = ctx
  let moved = false
  for (const spot of pack.decorating?.spots ?? []) {
    if (!(wishKey(spot.id) in world.counters)) continue
    const layout = wishedLayout(world.counters, spot)
    if (layout !== null && !canArrange(world, spot)) continue
    delete world.counters[wishKey(spot.id)]
    if (layout === null || layout === layoutIndex(world.counters, spot)) continue
    moveFurniture(ctx, spot, layout)
    moved = true
  }
  return moved
}

/** A place that is about to be rearranged is given to nobody new. */
export const awaitsMove = (world: World, pack: Pack, facilityId: string): boolean =>
  pack.decorating?.spots.some((s) => wishKey(s.id) in world.counters && s.facilities.includes(facilityId)) ?? false
