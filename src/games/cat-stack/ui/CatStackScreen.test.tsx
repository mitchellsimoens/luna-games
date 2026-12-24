import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { resetStorageStateForTests } from '../../../platform/storage/kv'
import { createProfileRepo, type Profile } from '../../../platform/storage/profileRepo'
import { chooseColumn } from '../engine/ai'
import { replay, type MatchRecord } from '../engine/match'
import { emptySave, loadSave, storeSave } from '../save'
import CatStackScreen from './CatStackScreen'

// jsdom has no WebGL, so these play on the flat board: the same screen a device without 3D gets.

const SEED = 21
let luna: Profile
let mia: Profile

function open() {
  const props = { profile: luna, options: null, onExit: vi.fn(), onScore: vi.fn() }
  const view = render(<StrictMode><CatStackScreen {...props} /></StrictMode>)
  return { ...props, ...view }
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const board = () => within(screen.getByRole('group', { name: 'Board' }))
const dropIn = (letter: string) => fireEvent.click(board().getByRole('button', { name: new RegExp(`^${letter}1,`) }))
const says = (text: string | RegExp) => expect(screen.getByRole('status')).toHaveTextContent(text)
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const saved = () => loadSave(luna.id)
const given = (columns: number[], change: Partial<MatchRecord> = {}) =>
  storeSave(luna.id, { ...emptySave(), match: { level: 'easy', seed: SEED, first: 'me', columns, ...change } })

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

it('names every opponent with their level, and shows who wins most against them', () => {
  const save = emptySave()
  storeSave(mia.id, { ...save, stats: { ...save.stats, hard: { played: 5, won: 3 } } })
  open()
  expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
    expect.stringMatching(/^Easy.*Pip/), expect.stringMatching(/^Medium.*Waddles/), expect.stringMatching(/^Hard.*Rusty/), expect.stringMatching(/^Expert.*Hoot/),
  ])
  fireEvent.click(screen.getByRole('radio', { name: /Rusty/ }))
  expect(within(screen.getByRole('region', { name: 'Wins against Rusty' })).getByText('Mia')).toBeInTheDocument()
  expect(saved().level).toBe('hard')
})

it('takes turns: your cat falls, then the opponent answers', () => {
  open()
  click(/Play with Pip/)
  says('You begin. Pick a column!')
  dropIn('D')
  expect(board().getByRole('button', { name: 'D6, your cat' })).toBeInTheDocument()
  says('Pip is thinking…')
  // Not your turn: nothing happens.
  dropIn('A')
  expect(saved().match?.columns).toEqual([3])
  const answer = chooseColumn(replay(saved().match!)!)
  wait(1500)
  expect(saved().match?.columns).toEqual([3, answer])
  says(/^Pip picked .*\. Your turn!$/)
})

it('says so when a column is full', () => {
  given([0, 0, 0, 0, 0, 0])
  open()
  dropIn('A')
  says('That column is full.')
  expect(saved().match?.columns).toHaveLength(6)
})

it('warns on Easy only', () => {
  given([6, 0, 6, 0, 1, 0])
  const { unmount } = open()
  says('Pip picked A. Careful, Pip has three!')
  unmount()
  given([6, 0, 6, 0, 1, 0], { level: 'hard' })
  open()
  says('Rusty picked A. Your turn!')
})

it('ends with the four, pays once, and lets the other one begin next time', () => {
  given([0, 1, 0, 1, 0, 1])
  const { onScore } = open()
  dropIn('A')
  says('Four in a row! You win!')
  expect(board().getAllByRole('button', { name: /one of the four/ })).toHaveLength(4)
  expect(saved()).toMatchObject({ match: null, stats: { easy: { played: 1, won: 1 } } })
  expect(screen.queryByRole('dialog')).toBeNull()
  wait(3000)
  const dialog = within(screen.getByRole('dialog', { name: 'Four in a row!' }))
  expect(dialog.getByText('Luna')).toBeInTheDocument()
  expect(onScore).toHaveBeenCalledExactlyOnceWith(25)
  fireEvent.click(dialog.getByRole('button', { name: 'Play again' }))
  expect(saved().match).toMatchObject({ first: 'them', columns: [] })
  wait(1500)
  expect(saved().match?.columns).toHaveLength(1)
})

it('goes on after a reload in the middle of the opponent’s turn', () => {
  given([3])
  open()
  says('Pip is thinking…')
  wait(1500)
  expect(saved().match?.columns).toHaveLength(2)
})

it('plays again with the same opponent, also after looking at another card', () => {
  given([0, 1, 0, 1, 0, 1])
  const first = open()
  click('Back')
  fireEvent.click(screen.getByRole('radio', { name: /Hoot/ }))
  first.unmount()
  open()
  dropIn('A')
  wait(3000)
  click('Play again')
  expect(saved().match?.level).toBe('easy')
})

it('keeps the end waiting while the rules are open', () => {
  given([0, 1, 0, 1, 0, 1])
  open()
  dropIn('A')
  click('How to play')
  wait(3000)
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  click('Got it!')
  expect(screen.getByRole('dialog', { name: 'Four in a row!' })).toBeInTheDocument()
})

it('does not answer after you leave, and offers to continue', () => {
  given([3])
  open()
  click('Back')
  wait(5000)
  expect(saved().match?.columns).toEqual([3])
  expect(screen.getByRole('button', { name: /Continue with Pip/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: /Hoot/ }))
  expect(screen.getByText('This ends your game with Pip.')).toBeInTheDocument()
})

it('is kind when the opponent wins', () => {
  // Three of Rusty's cats in A with room above, and Luna looks away.
  given([6, 0, 6, 0, 1, 0, 3], { level: 'expert' })
  const { onScore } = open()
  wait(1500)
  says('Four in a row for Professor Hoot.')
  wait(3000)
  expect(screen.getByRole('dialog', { name: 'So close!' })).toBeInTheDocument()
  expect(onScore).toHaveBeenCalledExactlyOnceWith(10)
})
