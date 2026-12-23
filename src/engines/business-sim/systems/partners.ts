/**
 * Some places come with a partner beside them: used at the same time, tidied on its own, and both must
 * be ready before the place is offered again.
 */
import type { Pack, Stage } from '../content/schema'
import type { Task, World } from '../core/types'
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

/** How much more a helper wants a job that is all that stands between a place and its next customer. */
const FINISH = 900
/** Taken off for each step of the way to it, ten to a tile, so that only a helper near by changes course. */
const PER_STEP = 20

/**
 * Added to a helper's score for a job on one of a pair whose other half is ready or being seen to. Without
 * it helpers leave pairs half done all over the building, and no place is offered.
 */
export function pairPull(world: World, pack: Pack, task: Task, distance: number): number {
  if (task.slotIndex === null) return 0
  const home = pack.facilities.find((f) => f.partner && (f.id === task.facilityId || f.partner === task.facilityId))
  if (!home || !openPartner(world, pack, home.id)) return 0
  const other = home.id === task.facilityId ? home.partner : home.id
  const waiting = world.tasks.some((t) => t.facilityId === other && t.slotIndex !== null && !t.ownerId)
  return waiting ? 0 : FINISH - distance * PER_STEP
}
