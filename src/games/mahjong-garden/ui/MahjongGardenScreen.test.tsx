import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { resetStorageStateForTests } from '../../../platform/storage/kv'
import { createProfileRepo, type Profile } from '../../../platform/storage/profileRepo'
import { TILE_SETS } from '../content/tiles'
import { freeTiles } from '../engine/board'
import { isDone, newRound, pairsOf, play, pointsOf, recordOf, replay, SHUFFLE, undo, type Round } from '../engine/round'
import { almost, wayToClear } from '../engine/testing'
import { emptySave, loadSave, storeSave } from '../save'
import MahjongGardenScreen from './MahjongGardenScreen'

// jsdom has no WebGL, so these play on the flat board: the same screen a device without 3D gets.

const SEED = 21
let luna: Profile
let mia: Profile

function open() {
  const props = { profile: luna, options: null, onExit: vi.fn(), onScore: vi.fn() }
  const view = render(<StrictMode><MahjongGardenScreen {...props} /></StrictMode>)
  return { ...props, ...view }
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const button = (tile: number) => document.querySelector<HTMLElement>(`[data-tile="${tile}"]`)
const tap = (...tiles: number[]) => tiles.forEach((tile) => fireEvent.click(button(tile)!))
const says = (text: string | RegExp) => expect(screen.getByRole('status')).toHaveTextContent(text)
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const saved = () => loadSave(luna.id)
const now = () => replay(saved().round!)!
const given = (round: Round) => storeSave(luna.id, { ...emptySave(), level: round.level, round: recordOf(round) })
const start = newRound('easy', SEED)
const nameOf = (tile: number) => TILE_SETS.critters.pictures[start.kinds[tile]].name

/** Taken without thinking until no pair is left. `helps`: whether shuffling would do any good. */
function stuck(helps: boolean): Round {
  for (let seed = 0; seed < 400; seed++) {
    let round = newRound('easy', seed)
    for (let pairs = pairsOf(round); pairs.length > 0; pairs = pairsOf(round)) round = play(round, pairs.at(-1)!)!
    if (!isDone(round) && (play(round, SHUFFLE) !== null) === helps) return round
  }
  throw new Error('Never stuck')
}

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

it('shows the levels, the tiles, and who has the most points', () => {
  storeSave(mia.id, { ...emptySave(), stats: { ...emptySave().stats, hard: { cleared: 2, best: 640 } } })
  open()
  fireEvent.click(screen.getByRole('radio', { name: /^Hard/ }))
  expect(within(screen.getByRole('region', { name: 'Best on Hard' })).getByText('Mia')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: 'Toys' }))
  expect(saved()).toMatchObject({ level: 'hard', set: 'toys' })
})

it('takes a pair, tile by tile', () => {
  open()
  click(/Play Easy/)
  says(`${start.board.name}! Find two tiles that are the same.`)
  const [a, b] = pairsOf(start)[0]
  tap(a)
  says(`Now find the same again: ${nameOf(a)}.`)
  expect(button(a)).toHaveAttribute('aria-pressed', 'true')
  tap(a)
  expect(button(a)).toHaveAttribute('aria-pressed', 'false')
  tap(a, b)
  expect(saved().round!.moves).toEqual([[a, b]])
  expect(button(a)).toBeNull()
  click(/Undo/)
  expect(saved().round).toMatchObject({ moves: [], undone: 1 })
  expect(button(a)).not.toBeNull()
})

it('explains why a tile stays, and keeps the newer of two that differ', () => {
  given(start)
  open()
  const buried = start.board.above.findIndex((over) => over.length > 0)
  tap(buried)
  says(/That tile is stuck/)
  const free = freeTiles(start.board, start.there)
  const [a, b] = [free[0], free.find((t) => start.kinds[t] !== start.kinds[free[0]])!]
  tap(a, b)
  says(`Not the same. Now look for this one: ${nameOf(b)}.`)
  expect(button(a)).toHaveAttribute('aria-pressed', 'false')
  expect(button(b)).toHaveAttribute('aria-pressed', 'true')
})

it('pays the butterfly’s wish, and more for the next', () => {
  given(start)
  open()
  for (const extra of [10, 20]) {
    expect(screen.getByRole('img', { name: new RegExp(`^The butterfly sits on a tile with .*: ${extra} more points$`) })).toBeInTheDocument()
    const round = now()
    tap(...pairsOf(round).find(([a]) => round.kinds[a] === round.kinds[round.wish!])!)
  }
  says('2 wishes in a row!')
  expect(screen.getByRole('img', { name: '50 points' })).toBeInTheDocument()
})

it('clears the garden by its own hints, charging each once', () => {
  given(almost('easy', SEED, 3))
  const { onScore } = open()
  for (const hints of [1, 2, 3]) {
    click(/Hint/)
    says(/^Here is a good pair/)
    click(/Hint/)
    expect(saved().round!.hints).toBe(hints)
    const pair = [...document.querySelectorAll<HTMLElement>('[aria-pressed="true"]')]
    expect(pair).toHaveLength(2)
    pair.forEach((tile) => fireEvent.click(tile))
  }
  says('The whole garden is in bloom!')
  expect(onScore).toHaveBeenCalledExactlyOnceWith(10)
  expect(saved()).toMatchObject({ round: null, stats: { easy: { cleared: 1 } } })
})

it('does not charge again for a hint after going back', () => {
  given(start)
  open()
  click(/Hint/)
  tap(...wayToClear(start)[0])
  click(/Undo/)
  click(/Hint/)
  expect(saved().round!.hints).toBe(1)
})

it('says so when a hint cannot promise a way to the end', () => {
  const round = undo(stuck(false))!
  given(round)
  open()
  click(/Hint/)
  says(/It may not be enough to clear them all/)
})

it('does not charge again for a hint after a reload', () => {
  given(start)
  const { unmount } = open()
  click(/Hint/)
  unmount()
  open()
  click(/Hint/)
  expect(saved().round!.hints).toBe(1)
})

it('takes a double tap on Shuffle for one tap', () => {
  given(stuck(true))
  open()
  click(/Shuffle/)
  click(/Hint/)
  expect(now()).toMatchObject({ shuffles: 1, hints: 0 })
  wait(700)
  click(/Hint/)
  expect(saved().round!.hints).toBe(1)
})

it('reaches every free tile with the right arrow', () => {
  given(start)
  open()
  const free = freeTiles(start.board, start.there)
  const top = free.toSorted((a, b) => start.board.places[a].z - start.board.places[b].z || start.board.places[a].x - start.board.places[b].x)
  act(() => button(top[0])!.focus())
  const visited = top.map(() => {
    const tile = Number((document.activeElement as HTMLElement).dataset.tile)
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    return tile
  })
  expect(visited).toEqual(top)
})

it('offers to shuffle when no pair is left', () => {
  given(stuck(true))
  open()
  says('No pairs left. Shuffle the tiles, or undo.')
  expect(screen.queryByRole('button', { name: /Hint/ })).toBeNull()
  click(/Shuffle/)
  says('All mixed up. There are pairs again!')
  expect(pairsOf(now()).length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: /Hint/ })).toBeInTheDocument()
})
it('says so when shuffling cannot help, and charges nothing', () => {
  const round = stuck(false)
  given(round)
  open()
  click(/Shuffle/)
  says('Shuffling cannot help here. Undo a few moves.')
  expect(saved().round!.moves).toEqual(round.moves)
})

it('ends, pays once, and starts anew on the same level', () => {
  const near = almost('easy', SEED, 1)
  given(near)
  const { onScore } = open()
  const [a, b] = wayToClear(near)[0]
  const [one, two] = [button(a)!, button(b)!]
  act(() => [one, two, two, one].forEach((tile) => tile.click()))
  expect(onScore).toHaveBeenCalledExactlyOnceWith(15)
  expect(screen.queryByRole('dialog')).toBeNull()
  wait(4500)
  const dialog = within(screen.getByRole('dialog', { name: 'Your garden blooms!' }))
  expect(dialog.getByRole('img', { name: '3 of 3 stars' })).toBeInTheDocument()
  expect(dialog.getByText(new RegExp(`^${pointsOf(play(near, [a, b])!)} points`))).toBeInTheDocument()
  click('Play again')
  expect(saved().round).toMatchObject({ level: 'easy', moves: [] })
})

it('moves with the arrows between free tiles, and stays in the garden when one is taken', () => {
  given(start)
  open()
  const garden = screen.getByRole('group', { name: 'Tiles you can take' })
  const first = garden.querySelector<HTMLElement>('[tabindex="0"]')!
  act(() => first.focus())
  const visited = new Set([first.dataset.tile])
  for (const key of ['ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
    fireEvent.keyDown(document.activeElement!, { key })
    const tile = Number((document.activeElement as HTMLElement).dataset.tile)
    expect(freeTiles(start.board, start.there)).toContain(tile)
    visited.add(String(tile))
  }
  expect(visited.size).toBeGreaterThan(2)
  for (const tile of wayToClear(start)[0]) {
    act(() => button(tile)!.focus())
    tap(tile)
  }
  expect(garden.contains(document.activeElement)).toBe(true)
})

it('offers to continue, and says when another level ends the round', () => {
  given(almost('medium', 2, 12))
  open()
  click('Back')
  expect(screen.getByRole('button', { name: /Continue/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: /^Expert/ }))
  expect(screen.getByText('This ends your game on Medium.')).toBeInTheDocument()
})
