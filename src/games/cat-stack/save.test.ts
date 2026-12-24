import { resetStorageStateForTests } from '../../platform/storage/kv'
import { drop, newMatch, replay } from './engine/match'
import { emptySave, loadSave, starsFor, storeSave, totalWins, whoBegins, withMatch, type CatSave } from './save'

const KEY = 'luna.v1.game.cat-stack.p1'
const store = (data: unknown) => localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, data }))
const ended = (columns: number[], first: 'me' | 'them' = 'me') => replay({ level: 'hard', seed: 1, first, columns })!
const WON = ended([0, 1, 0, 1, 0, 1, 0])
const LOST = ended([0, 1, 0, 1, 0, 1, 0], 'them')

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('keeps a match over a reload, exactly', () => {
  const match = drop(newMatch('medium', 9, 'them'), 4)!
  storeSave('p1', withMatch(emptySave(), match))
  expect(replay(loadSave('p1').match!)).toEqual(match)
})

it('counts a finished match, lets it go, and lets the other one begin', () => {
  let save: CatSave = { ...emptySave(), level: 'hard' }
  expect(whoBegins(save)).toBe('me')
  save = withMatch(save, WON)
  expect(save).toMatchObject({ match: null, stats: { hard: { played: 1, won: 1 } } })
  expect(whoBegins(save)).toBe('them')
  save = withMatch(save, LOST)
  expect(save.stats.hard).toEqual({ played: 2, won: 1 })
  expect(totalWins(save)).toBe(1)
})

it('pays for a win by level, and a little for every finished match', () => {
  expect([starsFor(WON), starsFor(LOST), starsFor({ ...WON, level: 'easy' })]).toEqual([100, 10, 25])
})

it.each([
  ['a column that is too full', { columns: [1, 1, 1, 1, 1, 1, 1] }],
  ['a finished match', { columns: [0, 1, 0, 1, 0, 1, 0] }],
  ['a column that is not there', { columns: [7] }],
  ['nonsense', { columns: 'abc' }],
  ['an unknown level', { level: 'silly' }],
])('drops a match with %s, and keeps the wins', (_, change) => {
  const stats = { ...emptySave().stats, easy: { played: 4, won: 3 } }
  store({ level: 'easy', stats, match: { level: 'easy', seed: 1, first: 'me', columns: [3], ...change } })
  expect(loadSave('p1')).toEqual({ level: 'easy', stats, match: null })
})

it('stays with the opponent just played, also when another card was looked at', () => {
  expect(withMatch({ ...emptySave(), level: 'expert' }, WON).level).toBe('hard')
})
