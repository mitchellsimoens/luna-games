import { resetStorageStateForTests } from '../../platform/storage/kv'
import { begin, newMatch, takeThrow, type Match } from './engine/match'
import { cellsOf } from './engine/shapes'
import { emptySave, loadSave, splashSaveSchema, starsFor, storeSave, totalWins, withResult } from './save'

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

/** Finds `n` of the opponent's friends without giving it a turn. */
function after(n: number): Match {
  let m = begin(newMatch('easy', 4))
  for (const p of m.boards.them.pieces.slice(0, n))
    for (const cell of cellsOf(p, 6)!) m = { ...takeThrow(m, { cell, big: false })!.match, turn: 'me' }
  return m
}

describe('the save', () => {
  it('starts empty and comes back as it was', () => {
    expect(loadSave('p1')).toEqual(emptySave())
    const save = { ...emptySave(), world: 'space' as const, match: after(1) }
    storeSave('p1', save)
    expect(loadSave('p1')).toEqual(save)
    expect(loadSave('p2')).toEqual(emptySave())
  })
  it('drops a match that makes no sense but keeps the wins', () => {
    const save = { ...emptySave(), stats: { ...emptySave().stats, easy: { played: 3, won: 2, bestThrows: 14 } } }
    const good = after(0)
    const { me } = good.boards
    const bad = [
      { ...good, level: 'hard' },
      { ...good, boards: { ...good.boards, me: { ...me, marks: [] } } },
      { ...good, boards: { ...good.boards, me: { ...me, pieces: me.pieces.slice(1) } } },
      { ...good, boards: { ...good.boards, me: { ...me, marks: me.marks.map(() => 'splash') } } },
      { ...good, boards: { ...good.boards, me: { ...me, marks: me.marks.map(() => 'hit') } } },
      { ...good, boards: { ...good.boards, me: after(3).boards.them } },
      { ...good, status: 'won' },
      'nonsense',
    ]
    for (const match of bad) expect(splashSaveSchema.parse({ ...save, match })).toEqual({ ...save, match: null })
  })
  it('counts a finished match once and forgets it', () => {
    const won = after(3)
    expect(won.status).toBe('won')
    const next = withResult({ ...emptySave(), match: won }, won)
    expect(next.match).toBeNull()
    expect(next.stats.easy).toEqual({ played: 1, won: 1, bestThrows: won.throws.me })
    const lost = withResult(next, { ...after(1), status: 'lost' })
    expect(lost.stats.easy).toEqual({ played: 2, won: 1, bestThrows: won.throws.me })
    expect(totalWins(lost)).toBe(1)
  })
  it('gives stars for friends found, and more for winning', () => {
    expect(starsFor({ ...after(1), status: 'lost' })).toBe(10)
    expect(starsFor(after(3))).toBe(55)
  })
})

it('stays with the opponent just played, also when another card was looked at', () => {
  expect(withResult({ ...emptySave(), level: 'expert' }, { ...newMatch('easy', 1), status: 'won' }).level).toBe('easy')
})
