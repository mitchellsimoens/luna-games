import { without, type There } from './board'
import { pairsOf, type Move, type Round } from './round'

type Spot = Pick<Round, 'board' | 'there' | 'kinds'>

/** Pairs worth taking first: all that is left of a picture, and then what opens the most. */
export function sorted({ board, there, kinds }: Spot, pairs: readonly Move[]): Move[] {
  const left = new Map<number, number>()
  kinds.forEach((kind, i) => there[i] && left.set(kind, (left.get(kind) ?? 0) + 1))
  const count = new Map<number, number>()
  for (const [a] of pairs) count.set(kinds[a], (count.get(kinds[a]) ?? 0) + 1)
  const opens = (tile: number) => board.places.reduce((n, _, i) => n + (there[i] && (board.above[i].includes(tile) || board.left[i].includes(tile) || board.right[i].includes(tile)) ? 1 : 0), 0)
  const worth = ([a, b]: Move) => {
    const all = left.get(kinds[a]) === 2 || count.get(kinds[a]) === 6
    return (all ? 100 : 0) + opens(a) + opens(b) + (board.places[a].layer + board.places[b].layer) * 2
  }
  return pairs.map((move) => ({ move, worth: worth(move) })).sort((a, b) => b.worth - a.worth).map(({ move }) => move)
}

/** A way to clear the board, or null when none was found after looking at `most` boards. */
export function solve({ board, there, kinds }: Spot, most: number): readonly Move[] | null {
  const seen = new Set<string>()
  const path: Move[] = []
  const search = (now: There): boolean => {
    if (!now.includes(true)) return true
    const key = now.map((t) => (t ? 1 : 0)).join('')
    if (seen.has(key) || seen.size >= most) return false
    seen.add(key)
    const spot = { board, there: now, kinds }
    const pairs = sorted(spot, pairsOf(spot))
    // Taking all four of a picture can never hurt, so nothing else needs a try.
    const free = pairs.find(([a]) => pairs.filter(([c]) => kinds[c] === kinds[a]).length === 6 || kinds.filter((k, i) => now[i] && k === kinds[a]).length === 2)
    for (const move of free ? [free] : pairs) {
      path.push(move)
      if (search(without(now, ...move))) return true
      path.pop()
    }
    return false
  }
  return search(there) ? path : null
}
