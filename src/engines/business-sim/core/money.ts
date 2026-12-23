/**
 * Money that is left behind lives in counters, because the shape of a save is frozen: a pile lies on a
 * place (`pile.<id>`) until it is picked up into the player's purse (`purse`) and taken to the till.
 */
import type { World } from './types'

export const PILE = 'pile.'
export const PURSE = 'purse'
/** Keys of the two money jobs: `cash:<facility id>` to pick a pile up, and one to take it all in. */
export const CASH_KEY = 'cash:'
export const BANK_KEY = 'cash:bank'
/** After about ten seconds with money in hand, the till is pointed out. */
const OVERDUE_TICKS = 200

export const pileAmount = (world: World, facilityId: string): number => world.counters[PILE + facilityId] ?? 0
export const purseAmount = (world: World): number => world.counters[PURSE] ?? 0

/** The till to point at, once money has been carried around for a while. */
export function tillOverdue(world: World): string | null {
  const task = world.tasks.find((t) => t.key === BANK_KEY)
  return task && world.tick - task.createdTick > OVERDUE_TICKS ? task.facilityId : null
}
