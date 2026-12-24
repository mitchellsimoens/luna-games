import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { resetStorageStateForTests } from '../../../platform/storage/kv'
import type { Profile } from '../../../platform/storage/profileRepo'
import { around, type Mark } from '../engine/board'
import { begin, newMatch } from '../engine/match'
import { cellsOf } from '../engine/shapes'
import { emptySave, loadSave, storeSave } from '../save'
import { squareName } from './squares'
import SplashFleetScreen from './SplashFleetScreen'

// jsdom has no WebGL, so these play on the flat board: the same screen a device without 3D gets.

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }
const SEED = 21

function open() {
  const props = { profile: luna, options: null, onExit: vi.fn(), onScore: vi.fn() }
  const view = render(<StrictMode><SplashFleetScreen {...props} /></StrictMode>)
  return { ...props, ...view }
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const theirBoard = () => screen.getByRole('group', { name: /^Pip’s/ })
const square = (cell: number) => within(theirBoard()).getByRole('button', { name: new RegExp(`^${squareName(cell, 6)},`) })
/** Lets the flight land, the opponent think, and its throw land. */
const round = () => { for (let i = 0; i < 12; i++) wait(500) }

const theirs = newMatch('easy', SEED).boards.them.pieces.map((p) => cellsOf(p, 6)!)

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
  vi.useFakeTimers()
  window.history.replaceState(null, '', `/?seed=${SEED}`)
})
afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

const startEasy = () => {
  click(/^Play with Pip/)
  click('Ready!')
}

describe('starting', () => {
  it('names the difficulty of every opponent', () => {
    open()
    const group = screen.getByRole('radiogroup', { name: /how hard/i })
    const names = within(group).getAllByRole('radio').map((r) => r.textContent)
    ;['Easy', 'Medium', 'Hard', 'Expert'].forEach((level, i) => expect(names[i]).toMatch(new RegExp(`^${level}`)))
  })

  it('picks a world and an opponent, and remembers both', () => {
    open()
    fireEvent.click(screen.getByRole('radio', { name: /Starry Space/ }))
    fireEvent.click(screen.getByRole('radio', { name: /Rusty/ }))
    click(/^Play with Rusty/)
    expect(loadSave('p1')).toMatchObject({ world: 'space', level: 'hard', match: { level: 'hard', status: 'placing' } })
  })

  it('mixes up, moves and turns friends before the start', () => {
    open()
    click(/^Play with Pip/)
    const fleet = () => loadSave('p1').match!.boards.me.pieces
    const before = fleet()
    click(/Mix up/)
    expect(fleet()).not.toEqual(before)
    const two = fleet()[0]
    const mine = screen.getByRole('group', { name: 'Your board' })
    const cell = (n: number) => within(mine).getByRole('button', { name: new RegExp(`^${squareName(n, 6)},`) })
    fireEvent.click(cell(cellsOf(two, 6)![0]))
    click(/Turn/)
    expect(fleet()[0].turn).not.toBe(two.turn)
  })
})

describe('hiding', () => {
  const fleet = () => loadSave('p1').match!.boards.me.pieces
  it('says who is picked, and when there is no room', () => {
    open()
    click(/^Play with Pip/)
    const [two, three] = fleet()
    const mine = screen.getByRole('group', { name: 'Your board' })
    const cell = (n: number) => within(mine).getByRole('button', { name: new RegExp(`^${squareName(n, 6)},`) })
    fireEvent.click(cell(cellsOf(two, 6)![0]))
    expect(screen.getByRole('status')).toHaveTextContent(/clownfish is ready/i)
    expect(cell(cellsOf(two, 6)![0])).toHaveAttribute('aria-pressed', 'true')
    // An empty square right beside the dolphin: too close.
    const taken = new Set(fleet().flatMap((p) => cellsOf(p, 6)!))
    const near = around(cellsOf(three, 6)![1], 6).find((c) => !taken.has(c))!
    const before = fleet()
    fireEvent.click(cell(near))
    expect(fleet()).toEqual(before)
    expect(screen.getByRole('status')).toHaveTextContent(/no room there/i)
  })

  it('always mixes to something new, also after coming back', () => {
    const first = open()
    click(/^Play with Pip/)
    click(/Mix up/)
    const before = fleet()
    first.unmount()
    open()
    click(/Mix up/)
    expect(fleet()).not.toEqual(before)
  })
})

describe('playing', () => {
  it('throws, then lets the opponent throw, and saves after each', () => {
    open()
    startEasy()
    fireEvent.click(square(theirs[0][0]))
    expect(loadSave('p1').match!.throws).toEqual({ me: 0, them: 0 })
    round()
    expect(loadSave('p1').match!.throws).toEqual({ me: 1, them: 1 })
    expect(square(theirs[0][0])).toHaveAccessibleName(/somebody is here/i)
    expect(screen.getByRole('status')).toHaveTextContent(/your turn/i)
  })

  it('ignores a second tap while the first is in the air, and a square it knows', () => {
    open()
    startEasy()
    fireEvent.click(square(theirs[0][0]))
    fireEvent.click(square(theirs[0][1]))
    round()
    fireEvent.click(square(theirs[0][0]))
    round()
    expect(loadSave('p1').match!.throws.me).toBe(1)
  })

  it('carries on after leaving, even when it was the opponent’s turn', () => {
    const first = open()
    startEasy()
    fireEvent.click(square(theirs[0][0]))
    wait(900)
    expect(loadSave('p1').match!.turn).toBe('them')
    first.unmount()
    open()
    round()
    expect(loadSave('p1').match!).toMatchObject({ turn: 'me', throws: { me: 1, them: 1 } })
  })

  it('wins: says so, pays once, and offers another game', () => {
    const { onScore } = open()
    startEasy()
    for (const cell of theirs.flat()) {
      fireEvent.click(square(cell))
      round()
    }
    expect(screen.getByRole('dialog', { name: /you found everybody/i })).toBeInTheDocument()
    expect(onScore).toHaveBeenCalledTimes(1)
    expect(onScore).toHaveBeenCalledWith(55)
    expect(loadSave('p1')).toMatchObject({ match: null, stats: { easy: { played: 1, won: 1, bestThrows: 8 } } })
    click('Play again')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ready!' })).toBeInTheDocument()
  })

  it('moves between squares with the arrow keys', () => {
    open()
    startEasy()
    square(0).focus()
    fireEvent.keyDown(square(0), { key: 'ArrowRight' })
    expect(square(1)).toHaveFocus()
    fireEvent.keyDown(square(1), { key: 'ArrowDown' })
    expect(square(7)).toHaveFocus()
    fireEvent.keyDown(square(7), { key: 'ArrowLeft' })
    fireEvent.keyDown(square(6), { key: 'ArrowLeft' })
    expect(square(6)).toHaveFocus()
  })
})

describe('from a match in full swing', () => {
  const begun = begin(newMatch('easy', SEED))
  const water = begun.boards.them.marks.flatMap((_, c) => (theirs.flat().includes(c) ? [] : [c]))

  it('uses a Big Splash once', () => {
    storeSave('p1', { ...emptySave(), match: { ...begun, gifts: { me: 1, them: 0 } } })
    open()
    click(/Big Splash/)
    fireEvent.click(square(14))
    round()
    const { gifts, boards, throws } = loadSave('p1').match!
    expect(gifts.me).toBe(0)
    expect(throws.me).toBe(1)
    for (const cell of [8, 13, 14, 15, 20]) expect(boards.them.marks[cell]).not.toBe('unknown')
    expect(screen.getByRole('button', { name: /Big Splash/ })).toBeDisabled()
  })

  it('loses kindly, and counts the game once', () => {
    // One square of hers is left to find, and it is the only one left to try.
    const mine = begun.boards.me
    const cells = mine.pieces.map((p) => cellsOf(p, 6)!)
    const last = cells[2][0]
    const marks = mine.marks.map((_, c) =>
      c === last ? 'unknown' : cells[2].includes(c) ? 'hit' : cells.flat().includes(c) ? 'found' : 'splash') as Mark[]
    storeSave('p1', { ...emptySave(), match: { ...begun, boards: { ...begun.boards, me: { ...mine, marks } } } })
    const { onScore } = open()
    fireEvent.click(square(water[0]))
    round()
    expect(screen.getByRole('dialog', { name: /Pip was faster/ })).toBeInTheDocument()
    expect(onScore).toHaveBeenCalledTimes(1)
    expect(onScore).toHaveBeenCalledWith(0)
    expect(loadSave('p1')).toMatchObject({ match: null, stats: { easy: { played: 1, won: 0 } } })
    click('Choose who to play')
    expect(screen.getByRole('button', { name: /^Play with Pip/ })).toBeInTheDocument()
  })
})

it('explains the rules', () => {
  open()
  click('How to play')
  expect(screen.getByRole('dialog', { name: 'How to play' })).toHaveTextContent(/never touch/i)
  click('Got it!')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
