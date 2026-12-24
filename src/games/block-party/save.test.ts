import { resetStorageStateForTests } from '../../platform/storage/kv'
import { newGame } from './engine/game'
import { emptySave, loadSave, starsFor, storeSave, withGame } from './save'

const KEY = 'luna.v1.game.block-party.p1'
beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

const reloadWith = (change: (data: ReturnType<typeof emptySave>) => unknown) => {
  const stored = JSON.parse(localStorage.getItem(KEY)!)
  localStorage.setItem(KEY, JSON.stringify({ ...stored, data: change(stored.data) }))
  resetStorageStateForTests()
  return loadSave('p1')
}

describe('the save', () => {
  const game = { ...newGame('hard', 5), score: 40 }

  it('comes back as it was', () => {
    const save = withGame({ ...emptySave(), level: 'hard' }, game)
    storeSave('p1', save)
    resetStorageStateForTests()
    expect(loadSave('p1')).toEqual(save)
    expect(save.stats.hard).toEqual({ played: 0, best: 40 })
  })

  it('counts a best score at once and never lowers it', () => {
    const save = withGame(withGame(emptySave(), { ...game, score: 90 }), game)
    expect(save.stats.hard.best).toBe(90)
    expect(save.stats.easy.best).toBe(0)
  })

  it('lets go of a finished round and counts it', () => {
    const save = withGame(emptySave(), { ...game, status: 'over' })
    expect(save.game).toBeNull()
    expect(save.stats.hard).toEqual({ played: 1, best: 40 })
  })

  it.each([
    ['too few squares', { cells: [0, 0] }],
    ['a full line', { cells: game.cells.map((c, i) => (i < 8 ? 1 : c)) }],
    ['an unknown block', { hand: ['dragon', null, null] }],
    ['nothing left to place', { hand: [null, null, null] }],
    ['a colour that does not exist', { cells: game.cells.map((c, i) => (i === 0 ? 99 : c)) }],
    ['a round that is over', { status: 'over' }],
  ])('drops a round with %s, but keeps the best scores', (_, damage) => {
    storeSave('p1', withGame(emptySave(), game))
    const save = reloadWith((data) => ({ ...data, game: { ...game, ...damage } }))
    expect(save.game).toBeNull()
    expect(save.stats.hard.best).toBe(40)
  })

  it('pays a star for every ten points, up to a limit', () => {
    expect([0, 9, 10, 255, 99_999].map((score) => starsFor({ ...game, score }))).toEqual([0, 0, 1, 25, 150])
  })
})

it('stays at the level just played, also when another card was looked at', () => {
  expect(withGame({ ...emptySave(), level: 'expert' }, { ...newGame('easy', 1), status: 'over' }).level).toBe('easy')
})
