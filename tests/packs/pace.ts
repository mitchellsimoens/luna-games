import { readFileSync } from 'node:fs'
import { createSim, nextCommands, parseWorld, rushNow, soak, TICKS_PER_SECOND, type Pack, type World } from '../../src/engines/business-sim/headless'
import { saveFile, type SavedGame } from '../saves/files'
import { count, lostShare, run } from './run'
import { standAside } from './standAside'

const MINUTE = 60 * TICKS_PER_SECOND
/** Somebody slower than a script: a new job at most every two seconds. */
const PACE = 2 * TICKS_PER_SECOND

export type Tally = { done: number; lost: number; happy: number }
const tally = (): Tally => ({ done: 0, lost: 0, happy: 0 })
export const share = ({ done, lost }: Tally) => lost / Math.max(1, done + lost)
const add = (into: Tally, from: World, to: World) => {
  for (const key of ['done', 'lost', 'happy'] as const) into[key] += count(to, `visits.${key}`) - count(from, `visits.${key}`)
}
const windows = () => ({ calm: tally(), working: tally(), idle: tally() })

/**
 * Plays a few games, in the first ten minutes and once everything is bought. Every rush in those is also
 * played a second time from the same moment by somebody who does nothing.
 */
export function playAtPace(
  pack: Pack,
  plan: string[],
  { seeds, minutes, watch }: { seeds: number; minutes: number; watch?: (w: World) => void },
) {
  const [first, full] = [windows(), windows()]
  const hired: number[] = []
  for (let seed = 1; seed <= seeds; seed++) {
    let [all, hire] = [false, Infinity]
    let before: World | null = null
    let start: World | null = null
    soak(pack, {
      seed, ticks: minutes * MINUTE, policy: { shoppingList: plan, works: true, paceTicks: PACE },
      onTick(w) {
        watch?.(w)
        const open = [w.tick <= 10 * MINUTE ? first : null, all ? full : null].filter((x) => x !== null)
        const on = rushNow({ ...w, tick: w.tick - 1 }, pack).phase === 'on'
        if (before && !on) for (const x of open) add(x.calm, before, w)
        before = structuredClone(w)
        if (w.counters['rush.at'] === w.tick) start = before
        if (start && w.tick === start.counters['rush.at'] + pack.rush!.lastTicks) {
          if (open.length > 0) {
            const idle = run({ p: pack, from: standAside(pack, start), seed, ticks: pack.rush!.lastTicks, works: false })
            for (const x of open) {
              add(x.working, start, w)
              add(x.idle, start, idle)
            }
          }
          start = null
        }
        if (w.counters.hired) hire = Math.min(hire, w.tick)
        all ||= w.counters.bought === plan.length
      },
    })
    if (!all) throw new Error(`seed ${seed} did not buy everything`)
    hired.push(hire)
  }
  return { first, full, hired }
}

/** The share lost by somebody who goes on with a save from before rushes, for a quarter of an hour. */
export function lostFromSave(pack: Pack, name: string, shoppingList: string[]): number {
  const { world } = JSON.parse(readFileSync(saveFile(pack.id, name), 'utf8')) as SavedGame
  const from = parseWorld(world, pack)
  const ends = [1, 2, 3].map((seed) => {
    const sim = createSim(pack, seed, from)
    for (let i = 0; i < 15 * MINUTE; i++) {
      for (const c of nextCommands(sim.snapshot(), pack, { shoppingList, works: true, paceTicks: PACE })) sim.enqueue(c)
      sim.step()
    }
    return sim.snapshot()
  })
  return lostShare(ends.map(() => from), ends)
}
