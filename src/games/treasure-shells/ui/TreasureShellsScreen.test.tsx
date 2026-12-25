import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { resetStorageStateForTests } from '../../../platform/storage/kv'
import { createProfileRepo, type Profile } from '../../../platform/storage/profileRepo'
import { TREASURES } from '../content/treasures'
import { LEVELS } from '../engine/levels'
import { newRound, recordOf, replay, shellAt, type Round } from '../engine/round'
import { annoy, finish, missIn, pairIn } from '../engine/testing'
import { emptySave, loadSave, storeSave } from '../save'
import TreasureShellsScreen from './TreasureShellsScreen'

// jsdom has no WebGL, so these play on the flat board: the same screen a device without 3D gets.

const SEED = 21
let luna: Profile
let mia: Profile

function open() {
  const props = { profile: luna, options: null, onExit: vi.fn(), onScore: vi.fn() }
  const view = render(<StrictMode><TreasureShellsScreen {...props} /></StrictMode>)
  return { ...props, ...view }
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const shells = () => within(screen.getByRole('group', { name: 'Shells' })).getAllByRole('button')
const tap = (...squares: number[]) => squares.forEach((s) => fireEvent.click(shells()[s]))
const closed = () => shells().filter((b) => b.getAttribute('aria-label')!.endsWith('closed shell')).length
const says = (text: string | RegExp) => expect(screen.getByRole('status')).toHaveTextContent(text)
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const saved = () => loadSave(luna.id)
const now = () => replay(saved().round!)!
const given = (round: Round) => storeSave(luna.id, { ...emptySave(), level: round.level, round: recordOf(round) })
const start = newRound('easy', SEED)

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

it('shows the levels, and who has the most points', () => {
  storeSave(mia.id, { ...emptySave(), stats: { ...emptySave().stats, hard: { finished: 2, best: 140 } } })
  open()
  expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
    expect.stringContaining('12 shells'), expect.stringContaining('16 shells'), expect.stringContaining('20 shells'), expect.stringContaining('30 shells'),
  ])
  fireEvent.click(screen.getByRole('radio', { name: /^Hard/ }))
  expect(within(screen.getByRole('region', { name: 'Best on Hard' })).getByText('Mia')).toBeInTheDocument()
})

it('keeps a pair open, and closes two that differ after a look', () => {
  open()
  click(/Play Easy/)
  expect(closed()).toBe(12)
  tap(...pairIn(start))
  says('A pair!')
  wait(5000)
  expect(closed()).toBe(10)
  const miss = missIn(now())
  tap(miss[0])
  says(new RegExp(TREASURES[start.treasure[shellAt(start, miss[0])]].name, 'i'))
  tap(miss[1])
  says(/Not a pair/)
  expect(closed()).toBe(8)
  wait(1500)
  expect(closed()).toBe(10)
})

it('does not make a quick player wait after a miss', () => {
  open()
  click(/Play Easy/)
  const miss = missIn(start)
  tap(...miss)
  const third = start.at.find((s) => !miss.includes(s))!
  tap(third)
  expect(closed()).toBe(11)
  expect(saved().round?.picks).toEqual([...miss, third])
})

it('shows the crab at work, and takes no taps until it is done', () => {
  const before = annoy(start, LEVELS.easy.patience)
  given(before)
  open()
  expect(screen.getByRole('img', { name: 'The crab comes after 1 more miss' })).toBeInTheDocument()
  tap(...missIn(before))
  says(/Not a pair/)
  const picks = saved().round!.picks.length
  tap(0, 1, 2)
  wait(1500)
  says(/^The crab swapped two shells! [A-D]\d and [A-D]\d\.$/)
  expect(shells().filter((b) => b.dataset.lit)).toHaveLength(2)
  tap(0, 1, 2)
  expect(saved().round!.picks).toHaveLength(picks)
  wait(2500)
  expect(shells().filter((b) => b.dataset.lit)).toHaveLength(0)
  // What the player sees now is where the shells really are.
  const after = now()
  tap(after.swap!.from[0])
  expect(shells()[after.swap!.from[0]]).toHaveAccessibleName(new RegExp(TREASURES[after.treasure[after.swap!.shells[1]]].name))
})

const lit = () => shells().filter((b) => b.dataset.lit).length

it('shows the crab again when the round was left in the middle of its visit', () => {
  const before = annoy(start, LEVELS.easy.patience)
  given(before)
  open()
  tap(...missIn(before))
  click('Back')
  wait(5000)
  click(/Continue/)
  says(/The crab swapped two shells! [A-D]\d and [A-D]\d/)
  expect(lit()).toBe(2)
  tap(missIn(now())[0])
  expect(closed()).toBe(12)
  wait(2500)
  expect(lit()).toBe(0)
  tap(missIn(now())[0])
  expect(closed()).toBe(11)
})

it('lets the crab wait while the rules cover the shells', () => {
  const before = annoy(start, LEVELS.easy.patience)
  given(before)
  open()
  tap(...missIn(before))
  click('How to play')
  wait(8000)
  click('Got it!')
  says(/Not a pair/)
  wait(1500)
  expect(lit()).toBe(2)
  click('How to play')
  wait(8000)
  click('Got it!')
  wait(2000)
  expect(lit()).toBe(2)
})

it('does not waste a peek on another app', () => {
  open()
  click(/Play Easy/)
  click(/Peek/)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  wait(9000)
  expect(closed()).toBe(12)
  hidden.mockRestore()
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  wait(2000)
  expect(closed()).toBe(0)
  expect(screen.getByRole('status')).toHaveTextContent(new RegExp(`A1 ${TREASURES[start.treasure[0]].name}, B1`))
  wait(1000)
  expect(closed()).toBe(12)
})

it('counts two taps before the next picture, and never pays twice', () => {
  given(finish(start, 2))
  const { onScore } = open()
  const [one, two] = pairIn(now())
  act(() => {
    for (const square of [one, two, two, one]) shells()[square].click()
  })
  expect(onScore).toHaveBeenCalledOnce()
  expect(saved().stats.easy.finished).toBe(1)
})

it('peeks once, for a star and 20 points', () => {
  given(finish(start, 6))
  open()
  const points = now().points
  click(/Peek/)
  says('Quick, look!')
  expect(closed()).toBe(0)
  tap(pairIn(now())[0])
  expect(saved().round).toMatchObject({ peeked: true, picks: finish(start, 6).picks })
  wait(3000)
  expect(closed()).toBe(6)
  expect(screen.getByRole('img', { name: `${points - 20} points` })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /good for 2 stars/ })).toBeInTheDocument()
  click(/Peek/)
  expect(closed()).toBe(6)
})

it('ends, pays once, and starts anew on the same level', () => {
  given(finish(start, 2))
  const { onScore } = open()
  tap(...pairIn(now()))
  says('You found all the treasure!')
  expect(onScore).toHaveBeenCalledExactlyOnceWith(15)
  expect(saved()).toMatchObject({ round: null, stats: { easy: { finished: 1, best: finish(start).points } } })
  expect(screen.queryByRole('dialog')).toBeNull()
  wait(3000)
  const dialog = within(screen.getByRole('dialog', { name: 'All the treasure!' }))
  expect(dialog.getByRole('img', { name: '3 of 3 stars' })).toBeInTheDocument()
  expect(dialog.getByText('Luna')).toBeInTheDocument()
  click('Play again')
  expect(saved().round).toMatchObject({ level: 'easy', picks: [] })
})

it('keeps the end waiting while the rules are open', () => {
  given(finish(start, 2))
  open()
  tap(...pairIn(now()))
  click('How to play')
  wait(3000)
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  click('Got it!')
  expect(screen.getByRole('dialog', { name: 'All the treasure!' })).toBeInTheDocument()
})

it('offers to continue, and says when another level ends the round', () => {
  given(finish(newRound('medium', 3), 6))
  open()
  click('Back')
  expect(screen.getByRole('button', { name: /Continue/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: /^Expert/ }))
  expect(screen.getByText('This ends your game on Medium.')).toBeInTheDocument()
})
