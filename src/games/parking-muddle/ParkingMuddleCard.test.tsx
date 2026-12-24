import { fireEvent, render, screen } from '@testing-library/react'
import { resetStorageStateForTests } from '../../platform/storage/kv'
import type { Profile } from '../../platform/storage/profileRepo'
import { newRound } from './engine/round'
import { ParkingMuddleCard } from './ParkingMuddleCard'
import { emptySave, storeSave, withRound } from './save'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }
beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('invites a new player, and starts the game', () => {
  const onPlay = vi.fn()
  render(<ParkingMuddleCard profile={luna} onPlay={onPlay} />)
  expect(screen.getByText('Help the cat drive out.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Play Parking Muddle' }))
  expect(onPlay).toHaveBeenCalled()
})
it('says which puzzle is waiting, or else how many are solved', () => {
  storeSave('p1', withRound(emptySave(), newRound('hard', 6)!))
  const { unmount } = render(<ParkingMuddleCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('Puzzle 7 on Hard is waiting!')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Continue Parking Muddle' })).toBeInTheDocument()
  unmount()
  storeSave('p1', { ...emptySave(), stars: { easy: [3, 0, 1], medium: [2], hard: [], expert: [] } })
  render(<ParkingMuddleCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('You solved 3 puzzles!')).toBeInTheDocument()
})
