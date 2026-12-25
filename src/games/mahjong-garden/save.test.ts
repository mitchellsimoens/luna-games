import { resetStorageStateForTests } from '../../platform/storage/kv'
import { newRound, pointsOf, recordOf, replay } from './engine/round'
import { almost, playAll, wayToClear } from './engine/testing'
import { emptySave, loadSave, payFor, storeSave, totalCleared, withRound } from './save'

const KEY = 'luna.v1.game.mahjong-garden.p1'
const near = almost('easy', 9, 1)
const cleared = playAll(near, wayToClear(near))

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('keeps a round and the tiles over a reload, exactly', () => {
  const round = { ...near, hints: 1, undone: 2 }
  storeSave('p1', { ...withRound(emptySave(), round), set: 'toys' })
  expect(loadSave('p1')).toMatchObject({ level: 'easy', set: 'toys' })
  expect(replay(loadSave('p1').round!)).toEqual(round)
})
it('counts a cleared garden, keeps the most points, and lets the round go', () => {
  const once = withRound(emptySave(), cleared)
  expect(once).toMatchObject({ round: null, stats: { easy: { cleared: 1, best: pointsOf(cleared) } } })
  const twice = withRound(once, { ...cleared, hints: 3 })
  expect(twice.stats.easy).toEqual({ cleared: 2, best: pointsOf(cleared) })
  expect(totalCleared(twice)).toBe(2)
})
it('pays for stars, more on harder levels', () => {
  expect(payFor(cleared)).toBe(15)
  expect(payFor({ ...cleared, hints: 9 })).toBe(5)
  expect(payFor({ ...cleared, level: 'expert' })).toBe(90)
})
it.each([
  ['a pair that does not go together', { moves: [[0, 1]] }],
  ['a tile that is not there', { moves: [[900, 901]] }],
  ['everything cleared', { moves: recordOf(cleared).moves }],
  ['nonsense', { moves: 'x' }],
] as [string, object][])('drops a round with %s, and keeps the points', (_, change) => {
  const stats = { ...emptySave().stats, hard: { cleared: 3, best: 700 } }
  const round = { ...recordOf(newRound('easy', 9)), ...change }
  localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data: { level: 'hard', set: 'treats', stats, round } }))
  expect(loadSave('p1')).toEqual({ level: 'hard', set: 'treats', stats, round: null })
})
it('takes the first tiles when it does not know the ones in the save', () => {
  localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data: { ...emptySave(), set: 'gone' } }))
  expect(loadSave('p1')).toEqual(emptySave())
})
