import type { Pack } from './schema'

/** These run out: there are only so many upgrades to buy. */
const runsOut = (counter: string): boolean => counter === 'hired' || counter === 'bought' || counter.startsWith('buy.')

/** An endless goal must always be reachable again. `counters` holds every counter the game can count. */
export function badEndless(pack: Pack, counters: ReadonlySet<string>): string[] {
  const out: string[] = []
  for (const g of pack.goals)
    for (const n of g.needs) if (!pack.upgrades.some((u) => u.id === n)) out.push(`goal "${g.id}" needs unknown upgrade "${n}"`)
  for (const g of pack.endlessGoals) {
    const who = `endless goal "${g.id}"`
    if (!counters.has(g.counter)) out.push(`${who} watches unknown counter "${g.counter}"`)
    else if (runsOut(g.counter)) out.push(`${who} watches "${g.counter}", which cannot go up for ever`)
    for (const n of g.needs)
      if (!pack.upgrades.some((u) => u.id === n)) out.push(`${who} needs unknown upgrade "${n}"`)
    if (g.target > g.most) out.push(`${who} starts above its most`)
  }
  return out
}
