/** A scripted player, to measure how hard the levels are. Only used by tests. */
import { createRng, pick } from '../../../platform/play/rng'
import type { LevelId } from './levels'
import { beforeSwap, newRound, openShell, type Round } from './round'

/** `memory`: the chance to still know a shell a turn later. `eyes`: the chance to follow the crab. */
export interface Player {
  memory: number
  eyes: number
}

export function playRound(level: LevelId, seed: number, { memory, eyes }: Player): Round {
  const rng = createRng(seed ^ 0x5bd1e995)
  let round = newRound(level, seed)
  /** What the player thinks is on a square. */
  let known = new Map<number, string>()
  const closed = () => round.at.filter((_, shell) => !round.found[shell])
  const open = (square: number): string => {
    round = openShell(round, square)!
    const what = round.treasure[beforeSwap(round).indexOf(square)]
    known.set(square, what)
    return what
  }
  while (!round.done) {
    const free = closed()
    const knownPair = free.flatMap((a) => free.filter((b) => a < b && known.has(a) && known.get(a) === known.get(b)).map((b) => [a, b]))[0]
    if (knownPair) {
      open(knownPair[0])
      const other = known.get(knownPair[0]) === known.get(knownPair[1]) ? knownPair[1] : pick(rng, free.filter((s) => s !== knownPair[0]))
      open(other)
    } else {
      const fresh = free.filter((s) => !known.has(s))
      const first = pick(rng, fresh.length > 0 ? fresh : free)
      const what = open(first)
      const match = free.find((s) => s !== first && known.get(s) === what)
      const others = free.filter((s) => s !== first)
      const unknown = others.filter((s) => !known.has(s))
      open(match ?? pick(rng, unknown.length > 0 ? unknown : others))
    }
    if (round.swap && rng() < eyes) {
      const [a, b] = round.swap.from
      const next = new Map(known)
      for (const [to, from] of [[a, b], [b, a]]) {
        const what = known.get(from)
        if (what === undefined) next.delete(to)
        else next.set(to, what)
      }
      known = next
    }
    known = new Map([...known].filter(([square]) => closed().includes(square) && rng() < memory))
    if (round.turns > 400) throw new Error('never ends')
  }
  return round
}
