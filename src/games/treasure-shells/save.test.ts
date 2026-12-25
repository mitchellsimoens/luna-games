import { resetStorageStateForTests } from '../../platform/storage/kv'
import { newRound, openShell, replay } from './engine/round'
import { finish, missIn, turn } from './engine/testing'
import { emptySave, loadSave, payFor, storeSave, totalFinished, withRound } from './save'

const KEY = 'luna.v1.game.treasure-shells.p1'
const start = newRound('hard', 9)

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('keeps a round over a reload, exactly', () => {
  const round = { ...openShell(turn(start, missIn(start)), 3)!, peeked: true }
  storeSave('p1', withRound(emptySave(), round))
  expect(loadSave('p1').level).toBe('hard')
  expect(replay(loadSave('p1').round!)).toEqual(round)
})
it('counts a finished round, keeps the most points, and lets the round go', () => {
  const end = finish(start)
  const once = withRound(emptySave(), end)
  expect(once).toMatchObject({ level: 'hard', round: null, stats: { hard: { finished: 1, best: end.points } } })
  const twice = withRound(once, { ...end, peeked: true })
  expect(twice.stats.hard).toEqual({ finished: 2, best: end.points })
  expect(totalFinished(twice)).toBe(2)
  storeSave('p1', twice)
  expect(loadSave('p1')).toEqual(twice)
})
it('pays for stars, more on harder levels', () => {
  expect(payFor(finish(start))).toBe(60)
  expect(payFor({ ...finish(start), peeked: true })).toBe(40)
  expect(payFor(finish(newRound('easy', 1)))).toBe(15)
})
it.each([
  ['the same shell twice', { picks: [0, 0] }],
  ['a square that is not there', { picks: [99] }],
  ['everything found', { picks: finish(start).picks }],
  ['nonsense', { picks: 'x' }],
] as [string, object][])('drops a round with %s, and keeps the points', (_, change) => {
  const stats = { ...emptySave().stats, easy: { finished: 3, best: 95 } }
  const round = { level: 'hard', seed: 9, picks: [], peeked: false, ...change }
  localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data: { level: 'easy', stats, round } }))
  expect(loadSave('p1')).toEqual({ level: 'easy', stats, round: null })
})
