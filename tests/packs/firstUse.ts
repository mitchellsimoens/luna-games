import { soak, TICKS_PER_SECOND, type Pack } from '../../src/engines/business-sim/headless'

const MINUTE = 60 * TICKS_PER_SECOND

/** Plays through a shopping list and gives the minutes from each facility opening to somebody first being there. */
export function minutesToFirstUse(pack: Pack, facilities: string[], shoppingList: string[], seed: number, minutes: number) {
  const opened: Record<string, number> = {}
  const used: Record<string, number> = {}
  soak(pack, {
    seed,
    ticks: minutes * MINUTE,
    policy: { shoppingList, works: true },
    onTick(world) {
      for (const f of world.facilities) {
        if (f.unlocked) opened[f.id] ??= world.tick
        if (f.slots.includes('inUse')) used[f.id] ??= world.tick
      }
    },
  })
  return Object.fromEntries(facilities.map((id) => [id, (used[id] - opened[id]) / MINUTE]))
}
