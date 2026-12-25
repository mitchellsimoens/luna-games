import { DECK, KING } from './cards'
import { LEVELS } from './levels'
import { accepts, deal, HOME, lifted, step, STOCK, targets, TURN, WASTE, type Column, type Table } from './table'

// Spades 0-12, hearts 13-25, clubs 26-38, diamonds 39-51.
const [SPADE, HEART, CLUB, DIAMOND] = [0, 13, 26, 39]
const column = (cards: number[] = [], down = 0): Column => ({ cards, down })
const table = (columns: Column[], more: Partial<Table> = {}): Table => ({
  columns: Array.from({ length: 7 }, (_, i) => columns[i] ?? column()), home: [0, 0, 0, 0], waste: [], stock: [], pass: 1, ...more,
})
const { medium, hard, expert } = LEVELS

it('deals every card once: one to seven in the columns, the rest in the pack', () => {
  const { columns, stock } = deal(7, medium)
  expect(columns.map((c) => c.cards.length)).toEqual([1, 2, 3, 4, 5, 6, 7])
  expect(columns.map((c) => c.down)).toEqual([0, 1, 2, 3, 4, 5, 6])
  expect(new Set([...columns.flatMap((c) => c.cards), ...stock]).size).toBe(DECK)
  expect(deal(7, medium)).toEqual(deal(7, medium))
  expect(deal(8, medium)).not.toEqual(deal(7, medium))
  expect(deal(7, LEVELS.easy).columns.every((c) => c.down === 0)).toBe(true)
})

it('puts a card only on the next one in the other colour', () => {
  const t = table([column([HEART + 5])])
  expect(accepts(t, 0, [SPADE + 4])).toBe(true)
  expect(accepts(t, 0, [CLUB + 4])).toBe(true)
  expect(accepts(t, 0, [DIAMOND + 4])).toBe(false)
  expect(accepts(t, 0, [SPADE + 3])).toBe(false)
  expect(accepts(t, 0, [SPADE + 6])).toBe(false)
})
it('keeps empty places for kings', () => {
  expect(accepts(table([]), 0, [SPADE + KING])).toBe(true)
  expect(accepts(table([]), 0, [SPADE + 11])).toBe(false)
})
it('fills a home from the ace up, one suit and one card at a time', () => {
  const t = table([], { home: [2, 0, 0, 0] })
  expect(accepts(t, HOME, [SPADE + 2])).toBe(true)
  expect(accepts(t, HOME, [SPADE + 3])).toBe(false)
  expect(accepts(t, HOME + 1, [HEART])).toBe(true)
  expect(accepts(t, HOME, [HEART])).toBe(false)
  expect(accepts(t, HOME, [SPADE + 2, HEART + 1])).toBe(false)
})

it('moves a run together, and turns over what was under it', () => {
  const t = table([column([CLUB, DIAMOND + 8, SPADE + 7, HEART + 6], 1), column([CLUB + 9])])
  const after = step(t, [0, 1, 3], medium)!
  expect(after.columns[0]).toEqual({ cards: [CLUB], down: 0 })
  expect(after.columns[1].cards).toEqual([CLUB + 9, DIAMOND + 8, SPADE + 7, HEART + 6])
  expect(t.columns[0].cards).toHaveLength(4)
})
it('takes no face-down card, no broken run, and nothing from nowhere', () => {
  const t = table([column([CLUB, DIAMOND + 8, HEART + 6], 1)])
  expect(lifted(t, 0, 1)).toEqual([HEART + 6])
  expect(lifted(t, 0, 2)).toBeNull()
  expect(lifted(t, 0, 3)).toBeNull()
  expect(lifted(t, 1, 1)).toBeNull()
  expect(lifted(t, WASTE, 1)).toBeNull()
  expect(lifted(t, HOME, 1)).toBeNull()
  expect(lifted(t, 0, 0)).toBeNull()
  expect(step(t, [0, 0, 1], medium)).toBeNull()
  expect(step(t, [99, 0, 1], medium)).toBeNull()
  expect(step(t, [0, 99, 1], medium)).toBeNull()
})

it('turns one card or three, and starts the pack again in the same order', () => {
  const t = table([], { stock: [1, 2, 3, 4, 5] })
  expect(step(t, TURN, medium)).toMatchObject({ stock: [1, 2, 3, 4], waste: [5] })
  const three = step(t, TURN, hard)!
  expect(three).toMatchObject({ stock: [1, 2], waste: [5, 4, 3] })
  const all = step(three, TURN, hard)!
  expect(all).toMatchObject({ stock: [], waste: [5, 4, 3, 2, 1], pass: 1 })
  expect(step(all, TURN, hard)).toMatchObject({ stock: t.stock, waste: [], pass: 2 })
  expect(step(table([]), TURN, medium)).toBeNull()
})
it('goes through the pack only three times on Expert', () => {
  const end = table([], { waste: [1], pass: 2 })
  expect(step(end, TURN, expert)?.pass).toBe(3)
  expect(step({ ...end, pass: 3 }, TURN, expert)).toBeNull()
  expect(step({ ...end, pass: 3 }, TURN, hard)?.pass).toBe(4)
})

it('sends a tapped card home first, and then to the next column each time', () => {
  const t = table([column([HEART + 5]), column([SPADE + 4]), column([DIAMOND + 5])], { home: [4, 0, 0, 0] })
  expect(targets(t, 1, 1)).toEqual([HOME, 2, 0])
  const after = step(t, [1, 2, 1], medium)!
  expect(targets({ ...after, home: [0, 0, 0, 0] }, 2, 1)).toEqual([0])
  expect(targets(t, HOME, 1)).toEqual([])
  expect(targets(t, STOCK, 1)).toEqual([])
})
it('does not send a king from one empty place to another', () => {
  expect(targets(table([column([SPADE + KING])]), 0, 1)).toEqual([])
  expect(targets(table([column([CLUB, SPADE + KING], 1)]), 0, 1)).toEqual([1, 2, 3, 4, 5, 6])
})
