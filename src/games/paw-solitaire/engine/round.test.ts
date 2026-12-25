import { DEALS } from '../content/deals'
import { isDone, movesOf, newRound, play, pointsOf, recordOf, replay, starsOf, undo } from './round'
import { TURN } from './table'
import { almost, playAll, wayToWin } from './testing'

const start = newRound('medium', DEALS.medium[0])

it('is the same again from its moves', () => {
  const round = playAll(start, wayToWin(start).slice(0, 40))
  expect(replay(recordOf(round))).toEqual(round)
  expect(replay({ ...recordOf(start), moves: [[0, 0, 1]] })).toBeNull()
})
it('goes back one move at a time, to the very start, and counts it', () => {
  const [one, two] = [play(start, TURN)!, play(play(start, TURN)!, TURN)!]
  expect(undo(two)).toEqual({ ...one, undone: 1 })
  expect(movesOf(undo(two)!)).toBe(2)
  expect(undo(undo(two)!)).toEqual({ ...start, undone: 2 })
  expect(undo(start)).toBeNull()
})
it('gives ten points for a card at home, and more for a quick win', () => {
  const near = almost('easy', DEALS.easy[0], 1)
  expect(pointsOf(near)).toBe(510)
  const won = playAll(near, wayToWin(near))
  expect(isDone(won)).toBe(true)
  expect(pointsOf(won)).toBe(520 + 2 * (300 - won.moves.length))
  expect(pointsOf({ ...won, undone: 500 })).toBe(520)
  expect(undo(won)).toBeNull()
})
it('takes stars and points only for hints, and never below nothing', () => {
  expect([0, 1, 3, 4].map((hints) => starsOf({ ...start, hints }))).toEqual([3, 2, 2, 1])
  expect(pointsOf({ ...start, hints: 2 })).toBe(0)
})
