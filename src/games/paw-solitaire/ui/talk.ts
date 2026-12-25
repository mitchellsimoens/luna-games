import { cardName, suitName } from '../content/decks'
import { LEVELS } from '../engine/levels'
import { isDone, type Round } from '../engine/round'
import { COLUMNS, HOME, isHome, lifted, STOCK, WASTE, type Move } from '../engine/table'
import type { Note } from './useRound'

/** What a pile is called. */
export function pileName(pile: number): string {
  if (pile < COLUMNS) return `column ${pile + 1}`
  return pile === WASTE ? 'the turned cards' : pile === STOCK ? 'the pack' : `the ${suitName(pile - HOME)} home`
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

function goal({ table }: Round, to: number): string {
  const under = table.columns[to]?.cards.at(-1)
  if (isHome(to)) return 'home'
  return under === undefined ? `to the empty ${pileName(to)}` : `onto the ${cardName(under)}`
}

export function hintText(round: Round, move: Move): string {
  const [from, to, count] = move
  if (from === STOCK) return round.table.stock.length > 0 ? 'Turn over the pack.' : 'Start the pack again.'
  const cards = lifted(round.table, from, count)
  return cards ? `Try the ${cardName(cards[0])}: ${goal(round, to)}.` : ''
}

/** The line under the cards. It says what just happened, or what would help. */
export function news(round: Round, note: Note | null, hint: Move | null, stuck: boolean): string {
  if (isDone(round)) return 'Every card is home!'
  if (note === 'under') return 'The cards on top of it have to go first.'
  if (note === 'empty') return round.table.waste.length > 0 ? 'You cannot go through the pack again.' : 'The pack is all used up.'
  if (hint) return hintText(round, hint)
  if (note === 'lost') return 'I can’t find a way to win from here. Undo a few moves?'
  if (stuck) return 'These cards lead nowhere now. Undo some moves, or start a new game.'
  if (note === 'nowhere') return 'That card has nowhere to go yet.'
  const move = round.moves.at(-1)
  if (note === 'undone') return 'One step back.'
  if (!move) return 'Tap a card, or drag it.'
  const [from, to] = move
  const { waste, home, columns } = round.table
  if (from === STOCK) return waste.length > 0 ? `${capital(cardName(waste.at(-1)!))}.` : 'The pack starts again.'
  if (isHome(to)) {
    const suit = to - HOME
    return home[suit] === 13 ? `All the ${suitName(suit)} are home!` : `${capital(cardName(suit * 13 + home[suit] - 1))} is home!`
  }
  if (from < COLUMNS && columns[from].cards.length === 0) return 'An empty place! Only a king may go there.'
  return `${capital(cardName(columns[to].cards.at(-1)!))} moved to ${pileName(to)}.`
}

/** How far through the pack, where that matters. */
export function passText({ level, table }: Round): string | null {
  const { passes } = LEVELS[level]
  return Number.isFinite(passes) ? `${table.pass}/${passes}` : null
}
export const movesText = (moves: number): string => `${moves} ${moves === 1 ? 'move' : 'moves'}`
