import { allPlacements, around, beside, bigSplashCells, type View } from './board'
import { pick, type Rng } from '../../../platform/play/rng'
import { cellsOf, type PieceId } from './shapes'

export interface Throw {
  cell: number
  /** Use a Big Splash: this square and the ones beside it. */
  big: boolean
}

export type Thinker = 'easy' | 'medium' | 'hard' | 'expert'

/** How often Easy remembers to look next to a hit. */
const EASY_FOLLOWS_UP = 0.35
/** How often each just guesses while it is searching. Both always finish a hit cleverly. */
const HARD_GUESSES = 0.5
const EXPERT_GUESSES = 0.2
/** Close to the best square is as good as the best, so the first throws are not always the same. */
const GOOD_ENOUGH = 0.9
/** A place that explains one more open hit is worth this many times more. */
const HIT_WEIGHT = 12

const cellsWith = (view: View, test: (c: number) => boolean): number[] =>
  view.marks.flatMap((_, c) => (test(c) ? [c] : []))

interface Spot {
  cells: readonly number[]
  /** The squares touching it. */
  near: readonly number[]
}
const spots = new Map<string, readonly Spot[]>()

/** Every place a piece fits on an empty board. Always the same, so worked out once. */
function spotsFor(id: PieceId, size: number): readonly Spot[] {
  const key = `${id}.${size}`
  const known = spots.get(key)
  if (known) return known
  const made = allPlacements(id, size).map((place): Spot => {
    const cells = cellsOf(place, size) ?? []
    const near = new Set(cells.flatMap((c) => around(c, size)))
    return { cells, near: [...near].filter((c) => !cells.includes(c)) }
  })
  spots.set(key, made)
  return made
}

/** For each square, how many ways the pieces that are left could cover it. */
export function likelihood(view: View): number[] {
  const { size, marks } = view
  const score = marks.map(() => 0)
  const anyOpenHit = marks.includes('hit')
  for (const id of view.left) {
    for (const { cells, near } of spotsFor(id, size)) {
      if (!cells.every((c) => marks[c] === 'unknown' || marks[c] === 'hit')) continue
      const hits = cells.filter((c) => marks[c] === 'hit').length
      if (hits === cells.length || (anyOpenHit && hits === 0)) continue
      // Pieces never touch, so an open hit next to this place must belong to it.
      if (anyOpenHit && near.some((n) => marks[n] === 'hit')) continue
      const weight = HIT_WEIGHT ** Math.max(0, hits - 1)
      for (const c of cells) if (marks[c] === 'unknown') score[c] += weight
    }
  }
  return score
}

function byLikelihood(view: View, rng: Rng): number {
  const score = likelihood(view)
  const best = Math.max(...score)
  const good = cellsWith(view, (c) => view.marks[c] === 'unknown' && score[c] >= best * GOOD_ENOUGH)
  return pick(rng, good)
}

function guess(view: View, followsUp: boolean, rng: Rng): number {
  const open = cellsWith(view, (c) => view.marks[c] === 'unknown')
  if (!followsUp) return pick(rng, open)
  const next = open.filter((c) => beside(c, view.size).some((n) => view.marks[n] === 'hit'))
  return pick(rng, next.length > 0 ? next : open)
}

/** The centre whose plus covers the most promising squares. */
function bestBigSplash(view: View): number {
  const score = likelihood(view)
  const totals = view.marks.map((_, c) => bigSplashCells(c, view.size).reduce((sum, n) => sum + score[n], 0))
  return totals.indexOf(Math.max(...totals))
}

/** What an opponent throws next. It gets a View, so it cannot peek. Needs at least one unknown square. */
export function chooseThrow(view: View, thinker: Thinker, gifts: number, rng: Rng): Throw {
  const searching = !view.marks.includes('hit')
  if (thinker === 'expert' && gifts > 0 && searching) return { cell: bestBigSplash(view), big: true }
  switch (thinker) {
    case 'easy':
      return { cell: guess(view, rng() < EASY_FOLLOWS_UP, rng), big: false }
    case 'medium':
      return { cell: guess(view, true, rng), big: false }
    case 'hard':
    case 'expert': {
      const guesses = thinker === 'hard' ? HARD_GUESSES : EXPERT_GUESSES
      return { cell: searching && rng() < guesses ? guess(view, false, rng) : byLikelihood(view, rng), big: false }
    }
  }
}
