import type { Counts, Visit, World } from './types'

/** What a customer ordered lives in counters, because the shape of a save is frozen. */
export const WANTS = 'want.'
const prefix = (visitId: string): string => `${WANTS}${visitId}.`

export const wantKey = (v: Pick<Visit, 'id'>, item: string): string => `${prefix(v.id)}${item}`

/** Everything this customer ordered, by item. Empty when they ordered nothing. */
export function wantsOf(world: World, visitId: string | null): Counts {
  if (!visitId) return {}
  const start = prefix(visitId)
  return Object.fromEntries(
    Object.entries(world.counters)
      .filter(([c]) => c.startsWith(start))
      .map(([c, n]) => [c.slice(start.length), n]),
  )
}
