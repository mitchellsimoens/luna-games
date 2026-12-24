import { TICKS_PER_SECOND } from '../../src/engines/business-sim/headless'
import { harborHouseInput, samplePlan, towerPlan } from '../../src/games/harbor-house/pack/pack'
import { playAtPace, share } from './pace'
import { wealthy } from './run'

const MINUTE = 60 * TICKS_PER_SECOND
/** The hotel fills in the first minutes; only what comes after counts for the rooms. */
const FILLED = 3 * MINUTE

/** Everything on this many floors bought at once, every helper hired. */
function planFor(floors: number): string[] {
  if (floors === 1) return samplePlan
  const last = towerPlan.indexOf(`floor${floors + 1}`)
  return last < 0 ? towerPlan : towerPlan.slice(0, last)
}

/** Shares of guests lost, in percent, of open rooms in use or being cleaned, and of her time spent on bells. */
export function towerPace(floors: number, seeds = 4, minutes = 16) {
  const rich = wealthy(harborHouseInput)
  const pack = { ...rich, currency: { ...rich.currency, initial: 900_000 } }
  let [open, used] = [0, 0]
  let [ticks, answering] = [0, 0]
  const { full } = playAtPace(pack, planFor(floors), {
    seeds, minutes,
    watch(w) {
      const mine = w.actors.find((a) => a.kind === 'player')!.taskId
      ticks++
      if (mine && w.tasks.find((t) => t.id === mine)?.defId === 'roomCall') answering++
      if (w.tick % 100 !== 0 || w.tick < FILLED) return
      for (const f of w.facilities) {
        if (!f.unlocked || !/^(room\d|f\d+r\d)$/.test(f.id)) continue
        open++
        if (f.slots[0] !== 'free') used++
      }
    },
  })
  return { calm: 100 * share(full.calm), rush: 100 * share(full.working), idle: 100 * share(full.idle), rooms: (100 * used) / open, bells: (100 * answering) / ticks }
}
