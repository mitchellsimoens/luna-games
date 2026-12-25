import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { resetStorageStateForTests } from '../../../platform/storage/kv'
import { createProfileRepo, type Profile } from '../../../platform/storage/profileRepo'
import { DEALS } from '../content/deals'
import { cardName } from '../content/decks'
import { newRound, pointsOf, recordOf, replay, type Round } from '../engine/round'
import { COLUMNS, HOME, STOCK, TURN, WASTE, type Column, type Move } from '../engine/table'
import { almost, playAll, wayToWin } from '../engine/testing'
import { emptySave, loadSave, storeSave } from '../save'
import { FINISH_MS } from './useRound'
import PawSolitaireScreen from './PawSolitaireScreen'
import { news, pileName } from './talk'

// jsdom has no WebGL, so these play with the flat cards: the same screen a device without 3D gets.

let luna: Profile
let mia: Profile

function open() {
  const props = { profile: luna, options: null, onExit: vi.fn(), onScore: vi.fn() }
  const view = render(<StrictMode><PawSolitaireScreen {...props} /></StrictMode>)
  return { ...props, ...view }
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const says = (text: string | RegExp) => expect(screen.getByRole('status')).toHaveTextContent(text)
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const saved = () => loadSave(luna.id)
const now = () => replay(saved().round!)!
const given = (round: Round) => storeSave(luna.id, { ...emptySave(), level: round.level, round: recordOf(round) })
/** Presses the card a move starts with. */
function tap([from, , count]: Move) {
  const place = from < COLUMNS ? now().table.columns[from].cards.length - count : 0
  fireEvent.click(document.querySelector(`[data-spot="${from}.${place}"]`)!)
}

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
  vi.useFakeTimers()
  window.history.replaceState(null, '', '/?seed=3')
  const repo = createProfileRepo()
  luna = repo.create({ name: 'Luna', avatar: 'cat', theme: 'cozy' })
  mia = repo.create({ name: 'Mia', avatar: 'dog', theme: 'candy' })
})
afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

it('shows the levels, the decks, and who has the most points', () => {
  storeSave(mia.id, { ...emptySave(), stats: { ...emptySave().stats, hard: { won: 2, best: 640 } } })
  open()
  fireEvent.click(screen.getByRole('radio', { name: /^Hard/ }))
  expect(within(screen.getByRole('region', { name: 'Best on Hard' })).getByText('Mia')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: 'Space' }))
  expect(saved()).toMatchObject({ level: 'hard', deck: 'space' })
  expect(within(screen.getByRole('radiogroup', { name: 'Which cards?' })).getAllByRole('radio', { checked: true })).toHaveLength(1)
})

it('starts a deal that can be won, with the pictures of the chosen deck', () => {
  storeSave(luna.id, { ...emptySave(), level: 'medium', deck: 'sea' })
  open()
  click(/Play Medium/)
  expect(saved().round).toMatchObject({ level: 'medium', deal: DEALS.medium[3], moves: [] })
  expect(screen.getByRole('group', { name: 'Column 7, 6 face down' })).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Cards' }).textContent).toMatch(/🐳|🐙|🐢|🐠/u)
  says('Tap a card, or drag it.')
})

it('turns the pack, says the card, and takes it back', () => {
  given(newRound('medium', DEALS.medium[0]))
  open()
  const top = now().table.stock.at(-1)!
  click(/^Pack, 24 cards/)
  says(new RegExp(cardName(top), 'i'))
  expect(screen.getByRole('button', { name: `Turned: ${cardName(top)}` })).toBeInTheDocument()
  click(/Undo/)
  says('One step back.')
  expect(saved().round).toMatchObject({ moves: [], undone: 1 })
  expect(screen.getByRole('img', { name: '1 move, good for 3 stars' })).toBeInTheDocument()
  click(/Undo/)
  expect(saved().round).toMatchObject({ undone: 1 })
})

it('follows its own hints to the end, card by card', () => {
  given(almost('hard', DEALS.hard[0], 14))
  const { onScore } = open()
  for (let i = 0; i < 80 && saved().round; i++) {
    const hint = screen.queryByRole('button', { name: /Hint/ })
    if (!hint) break
    const before = saved().round!
    fireEvent.click(hint)
    expect(saved().round!.hints).toBe(before.hints + 1)
    // Asking again shows the same hint, and costs nothing.
    fireEvent.click(hint)
    expect(saved().round!.hints).toBe(before.hints + 1)
    expect(document.querySelector('[data-lit]')).not.toBeNull()
    const [move] = wayToWin(now())
    tap(move)
    expect(saved().round?.moves.length ?? 99).toBe(before.moves.length + 1)
  }
  if (saved().round) click(/All home/)
  for (let i = 0; i < 60; i++) wait(FINISH_MS)
  expect(saved().round).toBeNull()
  expect(onScore).toHaveBeenCalledOnce()
})

it('says when it sees no way to win, for free', () => {
  // On the last way through the pack, and nothing was played.
  let round = newRound('expert', DEALS.expert[0])
  round = playAll(round, Array<Move>(8 * 3 + 2).fill(TURN))
  given(round)
  open()
  expect(screen.getByRole('img', { name: 'Through the pack: 3 of 3' })).toBeInTheDocument()
  click(/^Pack is empty$/)
  says('You cannot go through the pack again.')
  click(/Hint/)
  says(/Undo/)
  expect(saved().round!.hints).toBe(0)
})

it('brings everybody home by itself, waits behind the rules, pays once, and starts anew', () => {
  const near = almost('easy', DEALS.easy[0], 8)
  given(near)
  const { onScore } = open()
  click(/All home/)
  wait(FINISH_MS)
  click('How to play')
  const left = saved().round!.moves.length
  wait(5000)
  expect(saved().round!.moves).toHaveLength(left)
  click('Got it!')
  for (let i = 0; i < 40; i++) wait(FINISH_MS)
  says('Every card is home!')
  expect(onScore).toHaveBeenCalledExactlyOnceWith(30)
  expect(saved()).toMatchObject({ round: null, stats: { easy: { won: 1 } } })
  wait(3000)
  const dialog = within(screen.getByRole('dialog', { name: 'Everybody is home!' }))
  expect(dialog.getByRole('img', { name: '3 of 3 stars' })).toBeInTheDocument()
  expect(dialog.getByText('Luna')).toBeInTheDocument()
  click('Play again')
  expect(saved().round).toMatchObject({ level: 'easy', moves: [] })
})

it('keeps the keyboard on the pile when its card has gone', () => {
  given(newRound('easy', DEALS.easy[0]))
  open()
  const pack = document.querySelector<HTMLElement>(`[data-spot="${STOCK}.0"]`)!
  pack.focus()
  const cards = screen.getByRole('group', { name: 'Cards' })
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
  expect(document.activeElement).toHaveAttribute('data-spot', `${WASTE}.0`)
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
  expect(document.activeElement).toHaveAttribute('data-spot', `${HOME}.0`)
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
  expect(document.activeElement).toHaveAttribute('data-spot', '3.3')
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
  expect(document.activeElement).toHaveAttribute('data-spot', '3.2')
  // Play from the columns only; after each move something in the cards still has the focus.
  let round = now()
  for (const move of wayToWin(round).slice(0, 30)) {
    const [from, , count] = move
    const place = from < COLUMNS ? now().table.columns[from].cards.length - count : 0
    const button = document.querySelector<HTMLElement>(`[data-spot="${from}.${place}"]`)!
    act(() => button.focus())
    fireEvent.click(button)
    expect(cards.contains(document.activeElement)).toBe(true)
    round = now()
  }
  expect(round.moves).toHaveLength(30)
})

it('keeps a paid hint when a tap goes nowhere, and does not charge twice for one place', () => {
  given(newRound('easy', DEALS.easy[0]))
  open()
  click(/Hint/)
  fireEvent.click(document.querySelector('[data-spot="6.0"]')!)
  says('The cards on top of it have to go first.')
  expect(document.querySelector('[data-lit]')).not.toBeNull()
  click(/Hint/)
  expect(saved().round!.hints).toBe(1)
  tap(wayToWin(now())[0])
  expect(document.querySelector('[data-lit]')).toBeNull()
  click(/Undo/)
  click(/Hint/)
  expect(saved().round!.hints).toBe(1)
})

it('explains why a card stays', () => {
  const round = newRound('easy', DEALS.easy[0])
  given(round)
  open()
  // The deepest card of the last column has six on top of it.
  fireEvent.click(document.querySelector('[data-spot="6.0"]')!)
  says('The cards on top of it have to go first.')
  expect(saved().round!.moves).toEqual([])
})

it('offers to continue, and says when another level ends the round', () => {
  given(almost('medium', DEALS.medium[0], 60))
  open()
  click('Back')
  expect(screen.getByRole('button', { name: /Continue/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('radio', { name: /^Expert/ }))
  expect(screen.getByText('This ends your game on Medium.')).toBeInTheDocument()
})

describe('the line under the cards', () => {
  const column = (cards: number[] = [], down = 0): Column => ({ cards, down })
  const base = newRound('medium', 1)
  const columns = (...some: Column[]) => Array.from({ length: COLUMNS }, (_, i) => some[i] ?? column())
  const after = (move: Move, table: Partial<Round['table']>): Round => ({ ...base, moves: [move], table: { ...base.table, home: [0, 0, 0, 0], waste: [], ...table } })
  it.each([
    ['Every card is home!', { ...base, table: { ...base.table, home: [13, 13, 13, 13] } }],
    ['All the spades are home!', after([0, HOME, 1], { home: [13, 0, 0, 0] })],
    ['Ace of hearts is home!', after([0, HOME + 1, 1], { home: [0, 1, 0, 0], columns: columns() })],
    ['An empty place! Only a king may go there.', after([0, 1, 1], { columns: columns(column(), column([18, 4])) })],
    ['5 of spades moved to column 2.', after([2, 1, 1], { columns: columns(column(), column([18, 4]), column([1])) })],
    ['The pack starts again.', after(TURN, {})],
  ] as [string, Round][])('says "%s"', (text, round) => expect(news(round, null, null, false)).toBe(text))
  it('tells a pack that is used up from one that may not start again', () => {
    expect(news(after(TURN, {}), 'empty', null, false)).toBe('The pack is all used up.')
    expect(news(after(TURN, { waste: [3] }), 'empty', null, false)).toBe('You cannot go through the pack again.')
  })
  it('names every pile', () => expect([3, HOME + 1, WASTE, STOCK].map(pileName)).toEqual(['column 4', 'the hearts home', 'the turned cards', 'the pack']))
  it('gives a quick win more points than a slow one', () => expect(pointsOf(playAll(almost('easy', DEALS.easy[0], 2), wayToWin(almost('easy', DEALS.easy[0], 2))))).toBeGreaterThan(520))
})
