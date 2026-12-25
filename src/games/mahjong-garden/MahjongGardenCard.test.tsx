import { fireEvent, render, screen } from '@testing-library/react'
import { resetStorageStateForTests } from '../../platform/storage/kv'
import type { Profile } from '../../platform/storage/profileRepo'
import { newRound } from './engine/round'
import { MahjongGardenCard } from './MahjongGardenCard'
import { emptySave, storeSave, withRound } from './save'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }
beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('invites a new player, and starts the game', () => {
  const onPlay = vi.fn()
  render(<MahjongGardenCard profile={luna} onPlay={onPlay} />)
  expect(screen.getByText('Match the tiles, and flowers grow.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Play Mahjong Garden' }))
  expect(onPlay).toHaveBeenCalled()
})
it('says which round is waiting, or else how many gardens bloom', () => {
  storeSave('p1', withRound(emptySave(), newRound('hard', 1)))
  const { unmount } = render(<MahjongGardenCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('Your tiles on Hard are waiting!')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Continue Mahjong Garden' })).toBeInTheDocument()
  unmount()
  storeSave('p1', { ...emptySave(), stats: { ...emptySave().stats, easy: { cleared: 1, best: 5 } } })
  render(<MahjongGardenCard profile={luna} onPlay={() => {}} />)
  expect(screen.getByText('You made 1 garden bloom!')).toBeInTheDocument()
})
