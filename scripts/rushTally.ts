import { rushNow, type Pack, type World } from '../src/engines/business-sim/headless'

/** Compares how many are lost during rushes with how many are lost the rest of the time. */
export function rushTally(pack: Pack) {
  const calm = { done: 0, lost: 0 }
  const rush = { done: 0, lost: 0 }
  const seen = { done: 0, lost: 0 }
  let rushes = 0
  const percent = ({ done, lost }: typeof seen) => Math.round((1000 * lost) / Math.max(1, done + lost)) / 10
  return {
    /** Call after every tick. */
    tick(world: World): void {
      // The world has moved on to the next tick: ask about the one that just ran.
      const into = rushNow({ ...world, tick: world.tick - 1 }, pack).phase === 'on' ? rush : calm
      for (const [key, counter] of [['done', 'visits.done'], ['lost', 'visits.lost']] as const) {
        const now = world.counters[counter] ?? 0
        into[key] += now - seen[key]
        seen[key] = now
      }
      rushes = world.counters.rushes ?? 0
    },
    result(): Record<string, number> {
      return pack.rush ? { rushes, rushLostPercent: percent(rush), calmLostPercent: percent(calm) } : {}
    },
  }
}
