import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { squareName } from '../../../platform/play/SquareGrid'
import { resetStorageStateForTests } from '../../../platform/storage/kv'
import { createProfileRepo, type Profile } from '../../../platform/storage/profileRepo'
import { newGame, spots, type Game } from '../engine/game'
import { shapeOf } from '../engine/shapes'
import { emptySave, loadSave, storeSave, withNewGame, type BlockSave } from '../save'
import BlockPartyScreen from './BlockPartyScreen'

// jsdom has no WebGL, so these play on the flat board: the same screen a device without 3D gets.

const SEED = 21
let luna: Profile
let mia: Profile

function open() {
  const props = { profile: luna, options: null, onExit: vi.fn(), onScore: vi.fn() }
  const view = render(<StrictMode><BlockPartyScreen {...props} /></StrictMode>)
  return { ...props, ...view }
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const square = (cell: number) =>
  within(screen.getByRole('group', { name: 'Board' })).getByRole('button', { name: new RegExp(`^${squareName(cell, 8)},`) })
const hand = () => within(screen.getByRole('group', { name: 'Your blocks' })).queryAllByRole('button')
const saved = () => loadSave(luna.id)

/** 8×8; `#` is taken. */
const board = (...rows: string[]) => Array.from({ length: 64 }, (_, i) => (rows[Math.floor(i / 8)]?.[i % 8] === '#' ? 3 : 0))
const given = (change: Partial<Game>, best = 0): BlockSave => {
  const empty = emptySave()
  const save = withNewGame({ ...empty, stats: { ...empty.stats, easy: { played: 1, best } } }, { ...newGame('easy', SEED), ...change })
  storeSave(luna.id, save)
  return save
}
const checkers = Array.from({ length: 8 }, (_, i) => (i % 2 ? '#.#.#.#.' : '.#.#.#.#'))

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
  vi.useFakeTimers()
  window.history.replaceState(null, '', `/?seed=${SEED}`)
  const repo = createProfileRepo()
  luna = repo.create({ name: 'Luna', avatar: 'cat', theme: 'cozy' })
  mia = repo.create({ name: 'Mia', avatar: 'dog', theme: 'candy' })
})
afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

describe('starting', () => {
  it('names every difficulty, remembers the choice and shows who is best at it', () => {
    const save = emptySave()
    storeSave(mia.id, { ...save, stats: { ...save.stats, hard: { played: 1, best: 77 } } })
    open()
    expect(within(screen.getByRole('radiogroup', { name: 'How hard?' })).getAllByRole('radio').map((r) => r.textContent)).toEqual([
      expect.stringMatching(/^Easy/), expect.stringMatching(/^Medium/), expect.stringMatching(/^Hard/), expect.stringMatching(/^Expert.*7×7/),
    ])
    expect(screen.getByText(/nobody yet/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /^Hard/ }))
    expect(screen.getByRole('listitem')).toHaveTextContent(/Mia77/)
    click(/Play Hard/)
    expect(saved()).toMatchObject({ level: 'hard', game: { level: 'hard', seed: SEED } })
  })
})

describe('playing', () => {
  it('places a picked block on the tapped square, and saves it', () => {
    open()
    click(/Play Easy/)
    const { cells, hand: blocks } = saved().game!
    const at = spots(cells, 8, shapeOf(blocks[0]!))[0]
    const [dx, dy] = shapeOf(blocks[0]!).cells[0]
    fireEvent.click(hand()[0])
    expect(hand()[0]).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(square((at.y + dy) * 8 + at.x + dx))
    expect(saved().game).toMatchObject({ moves: 1, score: shapeOf(blocks[0]!).cells.length })
    expect(hand()).toHaveLength(2)
  })

  it('says so when a block does not fit there, and changes nothing', () => {
    given({ cells: board('########'.replace('#', '.')), hand: ['one-0', 'two-0', null] })
    open()
    fireEvent.click(hand()[0])
    fireEvent.click(square(3))
    expect(screen.getByText('It does not fit there.')).toBeInTheDocument()
    expect(saved().game!.moves).toBe(0)
  })

  it('clears a line, cheers, and tells who was passed', () => {
    const save = emptySave()
    storeSave(mia.id, { ...save, stats: { ...save.stats, easy: { played: 1, best: 8 } } })
    given({ cells: board('.#######', '', '#'), hand: ['one-0', 'one-0', null] })
    open()
    fireEvent.click(hand()[0])
    fireEvent.click(square(0))
    expect(screen.getByText('Nice!')).toBeInTheDocument()
    expect(screen.getByText(/1 line cleared! 11 points/)).toBeInTheDocument()
    expect(screen.getByText(/You passed Mia!/)).toBeInTheDocument()
    expect(saved().stats.easy.best).toBe(11)
  })

  it('keeps the round when she leaves, and carries on after a reload', () => {
    given({ score: 33 })
    const first = open()
    click('Back')
    click(/Continue/)
    first.unmount()
    resetStorageStateForTests()
    open()
    expect(screen.getByRole('img', { name: /Score 33/ })).toBeInTheDocument()
  })
})

describe('the end', () => {
  // One tap away from having no room for the two blocks that are left.
  const last = (best: number) => given({ cells: board(...checkers), hand: ['one-0', 'square-0', 'two-0'], score: 40 }, best)
  const finish = () => {
    fireEvent.click(hand()[0])
    fireEvent.click(square(0))
  }

  it('pays once, celebrates a best score and shows the leaderboard', () => {
    last(20)
    const { onScore, unmount } = open()
    finish()
    expect(screen.getByText('No more room!')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => { vi.advanceTimersByTime(2500) })
    expect(screen.getByRole('dialog', { name: 'Your best score!' })).toHaveTextContent(/41.*Luna41/)
    expect(onScore).toHaveBeenCalledTimes(1)
    expect(onScore).toHaveBeenCalledWith(4)
    unmount()
    const again = open()
    expect(again.onScore).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Block Party' })).toBeInTheDocument()
  })

  it('is gentle without a best score, and starts another round', () => {
    last(500)
    open()
    finish()
    act(() => { vi.advanceTimersByTime(2500) })
    expect(screen.getByRole('dialog', { name: 'No more room!' })).toBeInTheDocument()
    click('Play again')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(saved().game).toMatchObject({ moves: 0, score: 0 })
    expect(saved().stats.easy).toEqual({ played: 2, best: 500 })
  })
})

it('explains the rules and closes with Escape', () => {
  open()
  click('How to play')
  expect(screen.getByRole('dialog', { name: 'How to play' })).toBeInTheDocument()
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
})
