import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { resetStorageStateForTests } from '../../../platform/storage/kv'
import { createProfileRepo, type Profile } from '../../../platform/storage/profileRepo'
import type { LevelId } from '../content/puzzles'
import { reach, type Move } from '../engine/lot'
import { go, newRound, recordOf, replay } from '../engine/round'
import { solve } from '../engine/solve'
import { emptySave, loadSave, storeSave } from '../save'
import ParkingMuddleScreen from './ParkingMuddleScreen'

// jsdom has no WebGL, so these play on the flat lot: the same screen a device without 3D gets.

let luna: Profile
let mia: Profile

function open() {
  const props = { profile: luna, options: null, onExit: vi.fn(), onScore: vi.fn() }
  const view = render(<StrictMode><ParkingMuddleScreen {...props} /></StrictMode>)
  return { ...props, ...view }
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const says = (text: string | RegExp) => expect(screen.getByRole('status')).toHaveTextContent(text)
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const saved = () => loadSave(luna.id)
const lotNow = () => replay(saved().round!)!.lot
const car = (index: number) => within(screen.getByRole('group', { name: 'Parking lot' })).getAllByRole('button')[index]
function press({ car: index, by }: Move) {
  const { across } = lotNow()[index]
  const key = across ? (by > 0 ? 'ArrowRight' : 'ArrowLeft') : by > 0 ? 'ArrowDown' : 'ArrowUp'
  for (let i = 0; i < Math.abs(by); i++) fireEvent.keyDown(car(index), { key })
}
/** Everything done but the last move, which is returned. */
function almost(level: LevelId = 'easy', puzzle = 0, hinted = false): Move {
  const start = newRound(level, puzzle)!
  const way = solve(start.lot)!
  const round = way.slice(0, -1).reduce((r, m) => go(r, m)!, start)
  storeSave(luna.id, { ...emptySave(), level, round: { ...recordOf(round), hinted } })
  return way.at(-1)!
}

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
  vi.useFakeTimers()
  const repo = createProfileRepo()
  luna = repo.create({ name: 'Luna', avatar: 'cat', theme: 'cozy' })
  mia = repo.create({ name: 'Mia', avatar: 'dog', theme: 'candy' })
})
afterEach(() => vi.useRealTimers())

it('shows every puzzle with its stars, offers the next one, and who has the most', () => {
  storeSave(luna.id, { ...emptySave(), stars: { ...emptySave().stars, easy: [3, 1] } })
  storeSave(mia.id, { ...emptySave(), stars: { ...emptySave().stars, hard: [3, 3] } })
  open()
  expect(screen.getAllByRole('button', { name: /^Puzzle/ })).toHaveLength(30)
  expect(button('Puzzle 1, 3 stars')).toBeInTheDocument()
  expect(button('Puzzle 2, 1 star')).toBeInTheDocument()
  expect(button('Play puzzle 3')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: /^Hard/ }))
  expect(within(screen.getByRole('region', { name: 'Stars on Hard' })).getByText('Mia')).toBeInTheDocument()
  expect(saved().level).toBe('hard')
})

it('drives with the arrow keys, bumps, takes moves back and starts over', () => {
  open()
  click('Play puzzle 1')
  says('Help the cat drive out!')
  const [first] = solve(lotNow())!
  press({ car: first.car, by: Math.sign(first.by) })
  expect(saved().round?.moves).toHaveLength(1)
  for (let i = 0; i < 6; i++) press({ car: first.car, by: Math.sign(first.by) })
  says('Bump! Something is in the way.')
  expect(saved().round?.moves).toHaveLength(1)
  click('Undo')
  says('One move back.')
  expect(saved().round?.moves).toEqual([])
  press(first)
  click('Start over')
  says('Everybody is back in place.')
  expect(saved().round?.moves).toEqual([])
  expect(button('Undo')).toHaveAttribute('aria-disabled', 'true')
})

it('drives with the buttons for a car that is picked', () => {
  open()
  click('Play puzzle 1')
  const [{ car: index, by }] = solve(lotNow())!
  const room = reach(lotNow(), index)
  fireEvent.click(car(index))
  const drives = screen.getAllByRole('button', { name: /^Drive the/ })
  expect(drives.map((b) => b.getAttribute('aria-disabled') === 'true')).toEqual([room.back === 0, room.forward === 0])
  fireEvent.click(drives[by > 0 ? 1 : 0])
  expect(saved().round?.moves).toEqual([{ car: index, by: Math.sign(by) }])
})

it('leads all the way out with hints alone, and keeps the third star', () => {
  const { onScore } = open()
  click('Play puzzle 1')
  for (let i = 0; i < 3; i++) {
    click('Hint')
    says(/^Try the/)
    press(solve(lotNow())![0])
  }
  says('Beep beep! The cat is out!')
  wait(3000)
  expect(screen.getByText(/Without a hint you can get three stars/)).toBeInTheDocument()
  expect(saved()).toMatchObject({ round: null, stars: { easy: [2] } })
  expect(onScore).toHaveBeenCalledExactlyOnceWith(10)
})

it('does not give the third star back when you start over after a hint', () => {
  open()
  click('Play puzzle 1')
  click('Hint')
  press(solve(lotNow())![0])
  click('Start over')
  expect(saved().round).toMatchObject({ moves: [], hinted: true })
})

it('ends, pays once, and goes on to the next puzzle', () => {
  const last = almost()
  const { onScore } = open()
  press(last)
  expect(onScore).toHaveBeenCalledExactlyOnceWith(15)
  expect(screen.queryByRole('dialog')).toBeNull()
  wait(3000)
  const dialog = within(screen.getByRole('dialog', { name: 'The cat is out!' }))
  expect(dialog.getByRole('img', { name: '3 of 3 stars' })).toBeInTheDocument()
  expect(dialog.getByText('3 moves. Nobody can do it in fewer!')).toBeInTheDocument()
  click('Puzzle 2')
  expect(saved().round).toMatchObject({ level: 'easy', puzzle: 1, moves: [] })
})

it('plays the same puzzle again without paying for the same stars', () => {
  const last = almost()
  const { onScore } = open()
  press(last)
  wait(3000)
  click('Again')
  expect(saved().round).toMatchObject({ puzzle: 0, moves: [] })
  for (const move of solve(lotNow())!) press(move)
  wait(3000)
  expect(onScore).toHaveBeenCalledOnce()
  expect(screen.getByRole('dialog')).not.toHaveTextContent('+')
})

it('keeps the end waiting while the rules are open', () => {
  const last = almost()
  open()
  press(last)
  click('How to play')
  wait(3000)
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  click('Got it!')
  expect(screen.getByRole('dialog', { name: 'The cat is out!' })).toBeInTheDocument()
})

it('goes on with a waiting puzzle when it is picked again, hint and all', () => {
  almost('easy', 0, true)
  open()
  const before = saved().round
  click('Back')
  expect(screen.getByText('Puzzle 1 is waiting. Another one ends it.')).toBeInTheDocument()
  click(/^Puzzle 1,/)
  expect(saved().round).toEqual(before)
  says('2 moves.')
  click('Back')
  click(/^Puzzle 3,/)
  expect(saved().round).toMatchObject({ puzzle: 2, moves: [] })
})

it('keeps a hint in sight while other cars are looked at', () => {
  open()
  click('Play puzzle 1')
  click('Hint')
  const { car: hinted } = solve(lotNow())![0]
  fireEvent.focus(car(hinted === 0 ? 1 : 0))
  says(/^Try the/)
  press(solve(lotNow())![0])
  expect(screen.getByRole('status')).not.toHaveTextContent(/^Try the/)
})

it('offers to continue, and says when another level ends the round', () => {
  almost('medium', 3)
  open()
  click('Back')
  expect(button('Continue puzzle 4')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: /^Expert/ }))
  expect(screen.getByText('This ends your puzzle on Medium.')).toBeInTheDocument()
})
