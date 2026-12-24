import { squareName } from '../../../platform/play/SquareGrid'
import { TREASURES } from '../content/treasures'
import { LEVELS } from '../engine/levels'
import type { Round } from '../engine/round'
import type { Phase } from './useRound'

const a = (name: string) => `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`
const big = (text: string) => text[0].toUpperCase() + text.slice(1)

export function news(round: Round, phase: Phase): string {
  const { treasure, open, last, swap, streak, done } = round
  const name = (shell: number) => TREASURES[treasure[shell]].name
  if (done) return 'You found all the treasure!'
  if (phase === 'peek') return 'Quick, look!'
  if (open !== null) return `${big(a(name(open)))}! Where is the other one?`
  if (swap && phase !== 'show') return 'The crab swapped two shells!'
  if (last?.pair) return streak > 1 ? `${streak} pairs in a row!` : 'A pair!'
  if (last) return `${big(a(name(last.shells[0])))} and ${a(name(last.shells[1]))}. Not a pair.`
  return 'Open two shells. Find the same treasure!'
}

/** Which squares the crab swapped. The 3D beach has no letters, so only screen readers hear it there. */
export function swapped({ swap, level }: Round, phase: Phase): string | null {
  if (!swap || phase === 'show' || phase === 'peek') return null
  const [one, two] = swap.from.map((square) => squareName(square, LEVELS[level].columns))
  return `${one} and ${two}.`
}

/** What is in every closed shell: a peek for those who cannot see it. */
export const inside = ({ at, treasure, found, level }: Round): string =>
  at
    .map((square, shell) => ({ square, shell }))
    .filter(({ shell }) => !found[shell])
    .sort((one, two) => one.square - two.square)
    .map(({ square, shell }) => `${squareName(square, LEVELS[level].columns)} ${TREASURES[treasure[shell]].name}`)
    .join(', ')

export const turnsText = (turns: number): string => `${turns} ${turns === 1 ? 'turn' : 'turns'}`
