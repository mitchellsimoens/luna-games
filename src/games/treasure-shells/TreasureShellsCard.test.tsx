import { fireEvent, render, screen } from '@testing-library/react'
import { resetStorageStateForTests } from '../../platform/storage/kv'
import type { Profile } from '../../platform/storage/profileRepo'
import { newRound } from './engine/round'
import { finish } from './engine/testing'
import { emptySave, storeSave, withRound } from './save'
import { TreasureShellsCard } from './TreasureShellsCard'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }
beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('invites a new player, and starts the game', () => {
  const onPlay = vi.fn()
  render(<TreasureShellsCard profile={luna} onPlay={onPlay} />)
  expect(screen.getByText('Find the pairs. Mind the crab!')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Play Treasure Shells' }))
  expect(onPlay).toHaveBeenCalled()
})
it('says which round is waiting, or else how many are finished', () => {
  storeSave('p1', withRound(emptySave(), newRound('hard', 1)))
  const { unmount } = render(<TreasureShellsCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('Your shells on Hard are waiting!')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Continue Treasure Shells' })).toBeInTheDocument()
  unmount()
  storeSave('p1', withRound(emptySave(), finish(newRound('easy', 1))))
  render(<TreasureShellsCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('You found all the treasure 1 time!')).toBeInTheDocument()
})
