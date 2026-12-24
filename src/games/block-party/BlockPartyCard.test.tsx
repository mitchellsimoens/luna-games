import { fireEvent, render, screen } from '@testing-library/react'
import { resetStorageStateForTests } from '../../platform/storage/kv'
import type { Profile } from '../../platform/storage/profileRepo'
import { BlockPartyCard } from './BlockPartyCard'
import { newGame } from './engine/game'
import { emptySave, storeSave, withGame } from './save'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }
beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('invites a new player, and starts the game', () => {
  const onPlay = vi.fn()
  render(<BlockPartyCard profile={luna} onPlay={onPlay} />)
  expect(screen.getByText(/fit the blocks/i)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Play Block Party' }))
  expect(onPlay).toHaveBeenCalled()
})
it('shows a waiting round, or else the best score', () => {
  const game = { ...newGame('medium', 1), score: 1234 }
  storeSave('p1', withGame(emptySave(), game))
  const { unmount } = render(<BlockPartyCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('1,234 points so far on Medium')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Continue Block Party' })).toBeInTheDocument()
  unmount()
  storeSave('p1', withGame(emptySave(), { ...game, status: 'over' }))
  render(<BlockPartyCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('Your best score is 1,234')).toBeInTheDocument()
})
