import { DEALS } from '../content/deals'
import { LEVELS } from '../engine/levels'
import { newRound } from '../engine/round'
import { COLUMNS, HOME, STOCK, TURN, WASTE, step, type Column, type Table } from '../engine/table'
import { arrange, CARD, landing, placesOf, rowsOf, spotAt } from './layout'

const { table } = newRound('medium', DEALS.medium[0])
const SCREENS = [0.55, 0.75, 1.4, 1.9, 2.4]
const column = (cards: number[] = [], down = 0): Column => ({ cards, down })
const rest: Omit<Table, 'columns'> = { home: [0, 0, 0, 0], waste: [], stock: [], pass: 1 }

it.each(SCREENS)('keeps piles apart and on the table, on a screen of %d', (aspect) => {
  const plan = arrange(aspect)
  plan.piles.forEach((a, i) => {
    expect(Math.abs(a.x - plan.middle.x) + CARD.width / 2).toBeLessThanOrEqual(plan.width / 2)
    expect(Math.abs(a.z - plan.middle.z) + CARD.height / 2).toBeLessThanOrEqual(plan.depth / 2 + 1e-9)
    plan.piles.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= CARD.width || Math.abs(a.z - b.z) >= CARD.height).toBe(true))
  })
})
it.each(SCREENS)('fits the longest column there can be, on a screen of %d', (aspect) => {
  const { room } = arrange(aspect)
  const longest = column(Array.from({ length: 19 }, (_, i) => i), 6)
  expect(rowsOf(longest, room).at(-1)! + CARD.height).toBeLessThanOrEqual(room + 1e-9)
  expect(rowsOf(column([1, 2]), room)).toEqual([0, 0.43])
})

it.each(SCREENS)('finds the card under a finger, on a screen of %d', (aspect) => {
  const plan = arrange(aspect)
  const turned = step(table, TURN, LEVELS.medium)!
  const places = placesOf(turned, plan, 1)
  turned.columns.forEach(({ cards }, pile) => expect(spotAt(places[cards.at(-1)!], turned, plan, places)).toEqual({ pile, count: 1 }))
  expect(spotAt(places[turned.waste[0]], turned, plan, places)).toEqual({ pile: WASTE, count: 1 })
  expect(spotAt(plan.piles[STOCK], turned, plan, places)).toEqual({ pile: STOCK, count: 0 })
  expect(spotAt(plan.piles[HOME + 2], turned, plan, places)).toEqual({ pile: HOME + 2, count: 0 })
  expect(spotAt({ x: 40, z: 0 }, turned, plan, places)).toBeNull()
  // The edge of a face-down card takes nothing.
  const { x, z } = places[turned.columns[6].cards[0]]
  expect(spotAt({ x, z: z - CARD.height / 2 + 0.03 }, turned, plan, places)).toBeNull()
})

it('lands a held card on the nearest pile that takes it, and nowhere else', () => {
  const plan = arrange(0.75)
  // A black four, and red fives left and right.
  const t: Table = { ...rest, columns: [column([17]), column([3]), column([43]), ...Array.from({ length: COLUMNS - 3 }, () => column())] }
  const places = placesOf(t, plan, 1)
  const at = (pile: number, dx = 0, dz = 0) => ({ x: plan.piles[pile].x + dx, z: plan.piles[pile].z + dz })
  expect(landing(at(0, 0.3, 0.4), t, plan, places, 1, 1)).toEqual([1, 0, 1])
  expect(landing(at(2, -0.3), t, plan, places, 1, 1)).toEqual([1, 2, 1])
  expect(landing(at(5), t, plan, places, 1, 1)).toBeNull()
  expect(landing(at(0, 0, 5), t, plan, places, 1, 1)).toBeNull()
})
