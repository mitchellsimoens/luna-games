/**
 * Some places come with a partner beside them: used at the same time, tidied on its own, and both must
 * be ready before the place is offered again.
 */
import type { Pack, Stage } from '../content/schema'
import type { World } from '../core/types'
import { count, facility, facilityDef, type Ctx } from './context'
import { openTask } from './tasks'

/** Marks a place whose partner was bought while somebody had it, so that it counts from the next one. */
const early = (placeId: string): string => `early.${placeId}`

/** The partner that counts for whoever has this place, or gets it next. */
export function openPartner(world: World, pack: Pack, placeId: string): string | null {
  const id = facilityDef(pack, placeId).partner
  return id && facility(world, id).unlocked && !(early(placeId) in world.counters) ? id : null
}

export function partnerReady(world: World, pack: Pack, placeId: string): boolean {
  const id = openPartner(world, pack, placeId)
  return !id || facility(world, id).slots[0] === 'free'
}

export function dirtyPartner(ctx: Ctx, partnerId: string): void {
  const defId = facilityDef(ctx.pack, partnerId).partnerTask!
  facility(ctx.world, partnerId).slots[0] = 'blocked'
  openTask(ctx, { key: `slot:${partnerId}:0`, defId, facilityId: partnerId, slotIndex: 0 })
}

/** Call just before a locked facility opens. */
export function partnerBought(world: World, pack: Pack, facilityId: string): void {
  const home = pack.facilities.find((f) => f.partner === facilityId)
  if (!home || facility(world, facilityId).unlocked) return
  if (facility(world, home.id).slots.some((s) => s === 'reserved' || s === 'inUse')) count(world, early(home.id))
}

/** Call when a place is vacated. */
export function forgetEarly(world: World, placeId: string): void {
  delete world.counters[early(placeId)]
}

/** What a partner adds to the price of the place held, once its upgrade is owned. */
export function partnerExtra(world: World, pack: Pack, placeId: string | undefined, stage: Extract<Stage, { kind: 'settle' }>): number {
  const { extra } = stage
  if (!extra || !placeId || !world.levels[extra.upgrade]) return 0
  return openPartner(world, pack, placeId) ? extra.amount : 0
}
