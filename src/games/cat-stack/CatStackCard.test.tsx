import { fireEvent, render, screen } from '@testing-library/react'
import { resetStorageStateForTests } from '../../platform/storage/kv'
import type { Profile } from '../../platform/storage/profileRepo'
import { CatStackCard } from './CatStackCard'
import { newMatch, replay } from './engine/match'
import { emptySave, storeSave, withMatch } from './save'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }
beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('invites a new player, and starts the game', () => {
  const onPlay = vi.fn()
  render(<CatStackCard profile={luna} onPlay={onPlay} />)
  expect(screen.getByText('Get four cats in a row.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Play Cat Stack' }))
  expect(onPlay).toHaveBeenCalled()
})
it('says who is waiting, or else how often you won', () => {
  storeSave('p1', withMatch(emptySave(), newMatch('expert', 1, 'me')))
  const { unmount } = render(<CatStackCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('Professor Hoot is waiting for you!')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Continue Cat Stack' })).toBeInTheDocument()
  unmount()
  storeSave('p1', withMatch(emptySave(), replay({ level: 'easy', seed: 1, first: 'me', columns: [0, 1, 0, 1, 0, 1, 0] })!))
  render(<CatStackCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('You won 1 time!')).toBeInTheDocument()
})
