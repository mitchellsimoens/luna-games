import { follows, isRed, rankOf, SUITS, suitOf } from './cards'
import type { Level } from './levels'
import { accepts, COLUMNS, HOME, isWon, step, targets, TURN, WASTE, type Move, type Table } from './table'

/** Something sensible to do: maybe turn the pack a few times, then move. */
export interface Option {
  moves: readonly Move[]
  table: Table
  /** The higher, the sooner a player would think of it. */
  worth: number
}

/** Tables with each card of the pack that can come to the top, and how often to turn for it. */
function* turned(table: Table, level: Level): Generator<{ table: Table; turns: number }> {
  let now: Table | null = table
  const seen = new Set<string>()
  for (let turns = 0; now; turns++) {
    const place = `${now.stock.length}.${now.waste.length}`
    if (seen.has(place)) return
    seen.add(place)
    if (now.waste.length > 0) yield { table: now, turns }
    now = step(now, TURN, level)
  }
}

/** Nothing in the columns can still need this card, so it may as well go home. */
function isSafe(table: Table, card: number): boolean {
  const others = SUITS.map((_, suit) => suit).filter((suit) => (suit % 2 === 1) !== isRed(card))
  return others.every((suit) => table.home[suit] >= rankOf(card))
}

/** What a player would think of, best first. Leaves out moves that only shuffle, unless it has to be `thorough`. */
export function options(table: Table, level: Level, thorough = false): readonly Option[] {
  const found: Option[] = []
  const add = (before: Table, turns: number, move: Move, worth: number) => {
    const after = step(before, move, level)
    if (after) found.push({ moves: [...Array<Move>(turns).fill(TURN), move], table: after, worth })
  }
  const kings = table.columns.some(({ cards, down }) => cards.length > 0 && down > 0 && rankOf(cards[down]) === 12)

  for (const [from, { cards, down }] of table.columns.entries()) {
    if (cards.length === 0) continue
    const top = cards[cards.length - 1]
    const home = HOME + suitOf(top)
    if (accepts(table, home, [top])) {
      if (isSafe(table, top)) {
        const after = step(table, [from, home, 1], level)!
        return [{ moves: [[from, home, 1]], table: after, worth: 100 }]
      }
      add(table, 0, [from, home, 1], 60 - rankOf(top))
    }
    for (let i = cards.length - 1; i >= down; i--) {
      if (i < cards.length - 1 && !follows(cards[i + 1], cards[i])) break
      const count = cards.length - i
      const joined = i > down && follows(cards[i], cards[i - 1])
      const frees = i > 0 && accepts(table, HOME + suitOf(cards[i - 1]), [cards[i - 1]])
      // Taking a run apart only helps when the card below it can go home.
      if (joined && !frees && !thorough) continue
      for (const to of targets(table, from, count)) {
        if (to >= COLUMNS) continue
        add(table, 0, [from, to, count], joined ? (frees ? 20 : 5) : i === 0 ? 35 : 50 + (i === down ? down : 0))
      }
    }
  }
  if (thorough)
    for (let from = HOME; from < WASTE; from++) for (const to of targets(table, from, 1)) add(table, 0, [from, to, 1], 1)
  for (const { table: before, turns } of turned(table, level)) {
    const top = before.waste[before.waste.length - 1]
    for (const to of targets(before, WASTE, 1)) add(before, turns, [WASTE, to, 1], to >= HOME ? 45 - rankOf(top) : (rankOf(top) === 12 && !kings ? 40 : 30) - turns / 10)
  }
  return found.sort((a, b) => b.worth - a.worth)
}

const text = (cards: readonly number[]) => String.fromCharCode(...cards.map((c) => c + 48))
/** The same for tables that only differ in the order of their columns. */
export const keyOf = (table: Table): string =>
  [...table.columns.map((c) => `${c.down}${text(c.cards)}`).sort(), text(table.home), text(table.waste), text(table.stock), table.pass].join('|')

/** A way to win, or null when none was found after looking at `most` tables. Null does not prove that there is none. */
export function solve(start: Table, level: Level, most: number, thorough = false): readonly Move[] | null {
  interface Node { table: Table; moves: readonly Move[]; parent: Node | null }
  const seen = new Set<string>()
  const waiting: Node[] = [{ table: start, moves: [], parent: null }]
  while (waiting.length > 0 && seen.size < most) {
    const node = waiting.pop()!
    if (isWon(node.table)) {
      const way: (readonly Move[])[] = []
      for (let n: Node | null = node; n; n = n.parent) way.unshift(n.moves)
      return way.flat()
    }
    const key = keyOf(node.table)
    if (seen.has(key)) continue
    seen.add(key)
    const next = options(node.table, level, thorough)
    for (let i = next.length - 1; i >= 0; i--) waiting.push({ table: next[i].table, moves: next[i].moves, parent: node })
  }
  return null
}

/** Moves that bring everything home without a thought, or null when it is not that far yet. */
export function finishing(table: Table, level: Level): readonly Move[] | null {
  if (table.columns.some((c) => c.down > 0) || isWon(table)) return null
  const moves: Move[] = []
  let now = table
  let idle = 0
  while (!isWon(now)) {
    const from = [...now.columns.keys(), WASTE].find((pile) => targets(now, pile, 1).some((to) => to >= HOME))
    const top = from === undefined ? null : from === WASTE ? now.waste[now.waste.length - 1] : now.columns[from].cards[now.columns[from].cards.length - 1]
    const move: Move = from === undefined || top === null ? TURN : [from, HOME + suitOf(top), 1]
    idle = move === TURN ? idle + 1 : 0
    const next = step(now, move, level)
    if (!next || idle > now.stock.length + now.waste.length + 2) return null
    moves.push(move)
    now = next
  }
  return moves
}

/** A search this big has seen enough: there is still plenty to do. */
const PLENTY = 300

/** True when nothing leads anywhere any more: no card turns over, and none comes from the pack. Some may still move about. */
export function isStuck(start: Table, level: Level): boolean {
  const seen = new Set<string>()
  const waiting = [start]
  while (waiting.length > 0) {
    const table = waiting.pop()!
    const key = keyOf(table)
    if (seen.has(key)) continue
    if (isWon(table) || seen.size >= PLENTY) return false
    seen.add(key)
    for (const { table: before } of turned(table, level)) if (targets(before, WASTE, 1).length > 0) return false
    for (let from = 0; from < WASTE; from++) {
      const column = table.columns[from]
      const most = column ? column.cards.length - column.down : 1
      for (let count = 1; count <= most; count++) {
        for (const to of targets(table, from, count)) {
          const after = step(table, [from, to, count], level)!
          if (column && after.columns[from].down < column.down) return false
          waiting.push(after)
        }
      }
    }
  }
  return true
}

