import { createRng } from '../../../platform/play/rng'
import { DECK, follows, KING, rankOf, RANKS, suitOf, SUITS, type Card } from './cards'
import type { Level } from './levels'

export const COLUMNS = 7
/** Piles have numbers: the columns 0 to 6, a home for each suit, the turned cards, the pack. */
export const HOME = COLUMNS
export const WASTE = HOME + SUITS.length
export const STOCK = WASTE + 1

export interface Column {
  cards: readonly Card[]
  /** How many of them, from the back, lie face down. */
  down: number
}

export interface Table {
  columns: readonly Column[]
  /** How many cards of each suit are home. */
  home: readonly number[]
  /** The last one is on top. */
  waste: readonly Card[]
  stock: readonly Card[]
  /** Which time through the pack this is, from 1. */
  pass: number
}

/** From a pile, to a pile, how many cards. Turning the pack is `TURN`. */
export type Move = readonly [from: number, to: number, count: number]
export const TURN: Move = [STOCK, WASTE, 0]

export const isHome = (pile: number): boolean => pile >= HOME && pile < WASTE
export const cardsHome = (table: Table): number => table.home.reduce((a, b) => a + b, 0)
export const isWon = (table: Table): boolean => cardsHome(table) === DECK
export const topOfHome = (table: Table, suit: number): Card | null => (table.home[suit] > 0 ? suit * RANKS + table.home[suit] - 1 : null)

export function deal(seed: number, level: Level): Table {
  const rng = createRng(seed)
  const pack = Array.from({ length: DECK }, (_, i) => i)
  for (let i = DECK - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[pack[i], pack[j]] = [pack[j], pack[i]]
  }
  let next = 0
  const columns = Array.from({ length: COLUMNS }, (_, i): Column => {
    const cards = pack.slice(next, (next += i + 1))
    return { cards, down: level.open ? 0 : i }
  })
  return { columns, home: SUITS.map(() => 0), waste: [], stock: pack.slice(next), pass: 1 }
}

/** The cards a move would take, or null when they do not come off together. */
export function lifted(table: Table, from: number, count: number): readonly Card[] | null {
  if (from === WASTE) return count === 1 && table.waste.length > 0 ? table.waste.slice(-1) : null
  if (isHome(from)) {
    const top = topOfHome(table, from - HOME)
    return count === 1 && top !== null ? [top] : null
  }
  const column = table.columns[from]
  if (!column || count < 1 || count > column.cards.length - column.down) return null
  const cards = column.cards.slice(-count)
  return cards.every((card, i) => i === 0 || follows(card, cards[i - 1])) ? cards : null
}

export function accepts(table: Table, to: number, cards: readonly Card[]): boolean {
  if (isHome(to)) return cards.length === 1 && suitOf(cards[0]) === to - HOME && rankOf(cards[0]) === table.home[to - HOME]
  const column = table.columns[to]
  if (!column) return false
  return column.cards.length === 0 ? rankOf(cards[0]) === KING : follows(cards[0], column.cards[column.cards.length - 1])
}

function turnPack(table: Table, { turn, passes }: Level): Table | null {
  const { stock, waste, pass } = table
  if (stock.length > 0) return { ...table, stock: stock.slice(0, -turn), waste: [...waste, ...stock.slice(-turn).reverse()] }
  if (waste.length === 0 || pass >= passes) return null
  return { ...table, stock: [...waste].reverse(), waste: [], pass: pass + 1 }
}

/** The table after a move, or null when the rules forbid it. */
export function step(table: Table, move: Move, level: Level): Table | null {
  const [from, to, count] = move
  if (from === STOCK) return to === WASTE && count === 0 ? turnPack(table, level) : null
  const cards = from === to ? null : lifted(table, from, count)
  if (!cards || !accepts(table, to, cards)) return null
  const columns = table.columns.map((column, i): Column => {
    if (i === to) return { ...column, cards: [...column.cards, ...cards] }
    if (i !== from) return column
    const left = column.cards.slice(0, -count)
    // A card that is uncovered turns over.
    return { cards: left, down: Math.min(column.down, Math.max(0, left.length - 1)) }
  })
  const home = table.home.map((n, suit) => n + (suit === to - HOME ? 1 : 0) - (suit === from - HOME ? 1 : 0))
  return { ...table, columns, home, waste: from === WASTE ? table.waste.slice(0, -1) : table.waste }
}

/** A whole column that starts with a king gains nothing from another empty place. */
const isIdle = (table: Table, from: number, to: number, count: number): boolean =>
  from < COLUMNS && to < COLUMNS && table.columns[to].cards.length === 0 && table.columns[from].cards.length === count

/** Every pile that takes these cards: home first, then the columns after the one they come from. */
export function targets(table: Table, from: number, count: number): readonly number[] {
  const cards = lifted(table, from, count)
  if (!cards) return []
  const start = from < COLUMNS ? from + 1 : 0
  const columns = Array.from({ length: COLUMNS }, (_, i) => (start + i) % COLUMNS).filter((c) => c !== from)
  return [...(isHome(from) ? [] : [HOME + suitOf(cards[0])]), ...columns].filter((to) => accepts(table, to, cards) && !isIdle(table, from, to, count))
}
