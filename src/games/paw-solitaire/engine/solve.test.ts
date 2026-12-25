import { createRng } from '../../../platform/play/rng'
import { DEALS, dealFor } from '../content/deals'
import { LEVEL_IDS, LEVELS } from './levels'
import { playThrough } from './player'
import { newRound, play } from './round'
import { finishing, isStuck, options, solve } from './solve'
import { deal, isWon, step, type Column, type Table } from './table'
import { almost, playAll, wayToWin } from './testing'

const column = (cards: number[] = [], down = 0): Column => ({ cards, down })
const table = (columns: Column[], more: Partial<Table> = {}): Table => ({
  columns: Array.from({ length: 7 }, (_, i) => columns[i] ?? column()), home: [0, 0, 0, 0], waste: [], stock: [], pass: 1, ...more,
})

describe.each(LEVEL_IDS)('the deals of %s', (id) => {
  it('are many, and all different', () => expect(new Set(DEALS[id]).size).toBe(250))
  // `npm run gen:deals` checked all of them; a sample shows that the rules are still the same.
  it('can be won, by the rules of the game', () => {
    for (const number of DEALS[id].filter((_, i) => i % 25 === 0)) {
      let now: Table | null = deal(number, LEVELS[id])
      for (const move of solve(now, LEVELS[id], 4000)!) now = now && step(now, move, LEVELS[id])
      expect(now && isWon(now)).toBe(true)
    }
  })
})
it('get harder: a player like you and me wins less and less', () => {
  const wins = LEVEL_IDS.map((id) =>
    DEALS[id].slice(0, 25).reduce((sum, number) => sum + [1, 2, 3].filter((i) => playThrough(deal(number, LEVELS[id]), LEVELS[id], createRng(i), 0.15).won).length, 0),
  )
  expect(wins[0]).toBeGreaterThan(wins[1])
  expect(wins[1]).toBeGreaterThan(wins[2])
  expect(wins[2]).toBeGreaterThan(wins[3])
})
it('picks a deal for every seed', () => {
  expect(dealFor('hard', 4_294_967_295)).toBe(DEALS.hard[4_294_967_295 % 250])
})

it('brings the last cards home without a thought', () => {
  const round = almost('easy', DEALS.easy[0], 12)
  const rest = finishing(round.table, LEVELS.easy)!
  expect(isWon(playAll(round, rest).table)).toBe(true)
  expect(finishing(newRound('medium', DEALS.medium[0]).table, LEVELS.medium)).toBeNull()
  const won = playAll(round, wayToWin(round))
  expect(finishing(won.table, LEVELS.easy)).toBeNull()
  expect(play(won, [12, 11, 0])).toBeNull()
})
it('does not promise to finish when the pack may not be started again', () => {
  // The queen of spades lies under the king, and this is the last time through.
  const last = table([], { home: [11, 13, 13, 13], waste: [11, 12], pass: 3 })
  expect(finishing(last, LEVELS.medium)).not.toBeNull()
  // Three at a time, the king comes up on top every time.
  expect(finishing(last, LEVELS.hard)).toBeNull()
  expect(finishing(last, LEVELS.expert)).toBeNull()
})

it('finds a way that takes a card back from home, when it has to look well', () => {
  // The two of spades lies on its ace, and only a red three could take it: that one is home.
  const t = table([column([0, 1]), column([29])], { home: [0, 3, 0, 13] })
  const taken = (thorough: boolean) => options(t, LEVELS.medium, thorough).some(({ moves }) => moves[0][0] === 8)
  expect([taken(false), taken(true)]).toEqual([false, true])
})

it('knows when nothing leads anywhere', () => {
  // The two of spades covers its ace, and no red three is in sight.
  const stuck = table([column([20, 0, 1], 2)], { home: [0, 0, 0, 0] })
  expect(isStuck(stuck, LEVELS.medium)).toBe(true)
  expect(isStuck({ ...stuck, columns: [stuck.columns[0], column([15]), ...stuck.columns.slice(2)] }, LEVELS.medium)).toBe(false)
  expect(isStuck({ ...stuck, stock: [15, 13] }, LEVELS.medium)).toBe(false)
  for (const id of LEVEL_IDS) expect(isStuck(newRound(id, DEALS[id][1]).table, LEVELS[id])).toBe(false)
})
