import { resetStorageStateForTests } from '../../platform/storage/kv'
import { DEALS } from './content/deals'
import { newRound, play, pointsOf, recordOf, replay } from './engine/round'
import { TURN } from './engine/table'
import { almost, playAll, wayToWin } from './engine/testing'
import { emptySave, loadSave, payFor, storeSave, totalWon, withRound } from './save'

const KEY = 'luna.v1.game.paw-solitaire.p1'
const near = almost('hard', DEALS.hard[0], 3)
const won = playAll(near, wayToWin(near))

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('keeps a round and the deck over a reload, exactly', () => {
  const round = { ...play(newRound('hard', DEALS.hard[0]), TURN)!, hints: 1, undone: 2 }
  storeSave('p1', { ...withRound(emptySave(), round), deck: 'space' })
  expect(loadSave('p1')).toMatchObject({ level: 'hard', deck: 'space' })
  expect(replay(loadSave('p1').round!)).toEqual(round)
})
it('counts a win, keeps the most points, and lets the round go', () => {
  const once = withRound(emptySave(), won)
  expect(once).toMatchObject({ level: 'hard', round: null, stats: { hard: { won: 1, best: pointsOf(won) } } })
  const twice = withRound(once, { ...won, hints: 3 })
  expect(twice.stats.hard).toEqual({ won: 2, best: pointsOf(won) })
  expect(totalWon(twice)).toBe(2)
})
it('pays for stars, more on harder levels', () => {
  expect(payFor(won)).toBe(75)
  expect(payFor({ ...won, hints: 9 })).toBe(25)
  expect(payFor({ ...won, level: 'easy' })).toBe(30)
})
it.each([
  ['a move that is not allowed', { moves: [[0, 0, 1]] }],
  ['a pile that is not there', { moves: [[99, 3, 1]] }],
  ['every card home', { moves: recordOf(won).moves }],
  ['nonsense', { moves: 'x' }],
] as [string, object][])('drops a round with %s, and keeps the points', (_, change) => {
  const stats = { ...emptySave().stats, easy: { won: 3, best: 700 } }
  const round = { ...recordOf(newRound('hard', DEALS.hard[0])), ...change }
  localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data: { level: 'easy', deck: 'sea', stats, round } }))
  expect(loadSave('p1')).toEqual({ level: 'easy', deck: 'sea', stats, round: null })
})
it('takes the first deck when it does not know the one in the save', () => {
  localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data: { ...emptySave(), level: 'medium', deck: 'gone' } }))
  expect(loadSave('p1')).toEqual({ ...emptySave(), level: 'medium' })
})
