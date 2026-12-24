import { resetStorageStateForTests } from '../../platform/storage/kv'
import { go, newRound, replay, type Round } from './engine/round'
import { solve } from './engine/solve'
import { emptySave, loadSave, nextPuzzle, payFor, solvedAt, starsAt, storeSave, withRound } from './save'

const KEY = 'luna.v1.game.parking-muddle.p1'
const start = newRound('medium', 2)!
const end = (round: Round): Round => solve(round.lot)!.reduce((r, move) => go(r, move)!, round)

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('keeps a round over a reload, exactly', () => {
  const round = go(start, solve(start.lot)![0])!
  storeSave('p1', withRound(emptySave(), round))
  expect(loadSave('p1').level).toBe('medium')
  expect(replay(loadSave('p1').round!)).toEqual(round)
})

it('keeps the most stars of every puzzle, and lets the round go', () => {
  const best = withRound(emptySave(), end(start))
  expect(best).toMatchObject({ round: null, stars: { medium: [0, 0, 3] } })
  expect(withRound(best, { ...end(start), hinted: true }).stars.medium).toEqual([0, 0, 3])
  expect([starsAt(best, 'medium'), solvedAt(best, 'medium'), starsAt(best, 'easy')]).toEqual([3, 1, 0])
  storeSave('p1', best)
  expect(loadSave('p1')).toEqual(best)
})

it('pays for new stars only', () => {
  const hinted = { ...end(start), hinted: true }
  expect(payFor(emptySave(), hinted)).toBe(20)
  const after = withRound(emptySave(), hinted)
  expect([payFor(after, end(start)), payFor(after, hinted)]).toEqual([10, 0])
})

it('offers the next puzzle that is not solved', () => {
  const save = { ...emptySave(), stars: { ...emptySave().stars, easy: [3, 0, 1] } }
  expect([nextPuzzle(save, 'easy'), nextPuzzle(save, 'easy', 2), nextPuzzle(save, 'hard', 4)]).toEqual([1, 3, 4])
  const all = { ...save, stars: { ...save.stars, easy: Array<number>(30).fill(1) } }
  expect([nextPuzzle(all, 'easy', 30), nextPuzzle(all, 'easy', 7)]).toEqual([0, 7])
})

it.each([
  ['an impossible move', { moves: [{ car: 1, by: 9 }] }],
  ['a puzzle that is not there', { puzzle: 400 }],
  ['a car that is already out', { moves: end(start).moves }],
  ['nonsense', { moves: 'x' }],
])('drops a round with %s, and keeps the stars', (_, change) => {
  const stars = { ...emptySave().stars, easy: [3, 2] }
  const round = { level: 'medium', puzzle: 2, moves: [], hinted: false, ...change }
  localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data: { level: 'easy', stars, round } }))
  expect(loadSave('p1')).toEqual({ level: 'easy', stars, round: null })
})
