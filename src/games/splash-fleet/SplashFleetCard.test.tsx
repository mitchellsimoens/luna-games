import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resetStorageStateForTests } from '../../platform/storage/kv'
import type { Profile } from '../../platform/storage/profileRepo'
import { newMatch } from './engine/match'
import { emptySave, storeSave } from './save'
import { SplashFleetCard } from './SplashFleetCard'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

it('invites a new player', async () => {
  const onPlay = vi.fn()
  render(<SplashFleetCard profile={luna} onPlay={onPlay} />)
  await userEvent.click(screen.getByRole('button', { name: 'Play Splash Fleet' }))
  expect(onPlay).toHaveBeenCalledTimes(1)
})

it('says who is waiting in a match that is not finished', () => {
  storeSave(luna.id, { ...emptySave(), match: newMatch('medium', 1) })
  render(<SplashFleetCard profile={luna} onPlay={vi.fn()} />)
  expect(screen.getByText('Waddles is waiting for you!')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Continue Splash Fleet' })).toBeInTheDocument()
})

it('counts wins', () => {
  const save = emptySave()
  storeSave(luna.id, { ...save, stats: { ...save.stats, easy: { played: 2, won: 1, bestThrows: 12 } } })
  render(<SplashFleetCard profile={luna} onPlay={vi.fn()} />)
  expect(screen.getByText('1 win so far')).toBeInTheDocument()
})
