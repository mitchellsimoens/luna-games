import { fireEvent, render, screen } from '@testing-library/react'
import { resetStorageStateForTests } from '../../platform/storage/kv'
import type { Profile } from '../../platform/storage/profileRepo'
import { DEALS } from './content/deals'
import { newRound } from './engine/round'
import { PawSolitaireCard } from './PawSolitaireCard'
import { emptySave, storeSave, withRound } from './save'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }
beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('invites a new player, and starts the game', () => {
  const onPlay = vi.fn()
  render(<PawSolitaireCard profile={luna} onPlay={onPlay} />)
  expect(screen.getByText('Bring all the cards home, ace to king.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Play Paw Solitaire' }))
  expect(onPlay).toHaveBeenCalled()
})
it('says which round is waiting, or else how many were won', () => {
  storeSave('p1', withRound(emptySave(), newRound('hard', DEALS.hard[0])))
  const { unmount } = render(<PawSolitaireCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('Your cards on Hard are waiting!')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Continue Paw Solitaire' })).toBeInTheDocument()
  unmount()
  storeSave('p1', { ...emptySave(), stats: { ...emptySave().stats, easy: { won: 1, best: 5 } } })
  render(<PawSolitaireCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('You brought everybody home 1 time!')).toBeInTheDocument()
})
