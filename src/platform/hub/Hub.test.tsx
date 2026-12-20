import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Hub } from './Hub'
import { createGameSaveRepo } from '../storage/gameSaveRepo'
import { resetStorageStateForTests } from '../storage/kv'
import type { Profile } from '../storage/profileRepo'
import { hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION, emptySave } from '../../games/hide-seek/game/save'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 10 }
const saves = createGameSaveRepo('hide-seek', hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION)

function renderHub(overrides: Partial<Parameters<typeof Hub>[0]> = {}) {
  const props = {
    profile: luna,
    onSwitchProfile: vi.fn(),
    onEditProfile: vi.fn(),
    onThemeChange: vi.fn(),
    onPlay: vi.fn(),
    ...overrides,
  }
  render(<Hub {...props} />)
  return props
}

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

describe('Hub', () => {
  it('greets the player and shows the Hide & Seek card for a fresh profile', () => {
    renderHub()
    expect(screen.getByText('Hi, Luna!')).toBeInTheDocument()
    expect(screen.getByText('Hide & Seek Cats')).toBeInTheDocument()
    expect(screen.getByText(/^Level 1 /)).toBeInTheDocument()
    expect(screen.getByText(/Dog next at/)).toHaveTextContent(/level 3/)
    for (const d of ['Easy', 'Medium', 'Hard', 'Expert']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${d}`) })).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: /^Expert/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^Easy/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Play Easy' })).toBeInTheDocument()
    expect(screen.getByText(/More games/i)).toBeInTheDocument()
    expect(screen.getByText(/coming later/i)).toBeInTheDocument()
  })

  it('reflects saved progress: level, next unlock and expert unlocked after 5 hard wins', () => {
    const base = emptySave()
    saves.save(luna.id, {
      ...base,
      xp: 1500,
      stats: { ...base.stats, hard: { played: 5, won: 5, bestScore: 900 } },
    })
    renderHub()
    expect(screen.getByRole('button', { name: /^Expert/ })).toBeEnabled()
    expect(screen.getByText(/^Level 3 /)).toBeInTheDocument()
  })

  it('plays the chosen difficulty', async () => {
    const props = renderHub()
    await userEvent.click(screen.getByRole('button', { name: /^Medium/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Play Medium' }))
    expect(props.onPlay).toHaveBeenCalledWith('hide-seek', { difficulty: 'medium' })
  })

  it('does not select a locked difficulty', async () => {
    renderHub()
    await userEvent.click(screen.getByRole('button', { name: /^Expert/ }))
    expect(screen.getByRole('button', { name: 'Play Easy' })).toBeInTheDocument()
  })

  it('switches profile and changes theme from settings', async () => {
    const props = renderHub()
    await userEvent.click(screen.getByRole('button', { name: /switch profile/i }))
    expect(props.onSwitchProfile).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /settings/i }))
    await userEvent.click(screen.getByRole('radio', { name: /candy/i }))
    expect(props.onThemeChange).toHaveBeenCalledWith('candy')
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    expect(props.onEditProfile).toHaveBeenCalled()
  })

  it('offers Add to Home Screen in settings only when a handler is given', async () => {
    const onAddToHomeScreen = vi.fn()
    renderHub({ onAddToHomeScreen })
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add to Home Screen' }))
    expect(onAddToHomeScreen).toHaveBeenCalledTimes(1)
  })

  it('hides Add to Home Screen when there is no handler (already installed)', async () => {
    renderHub()
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.queryByRole('button', { name: 'Add to Home Screen' })).not.toBeInTheDocument()
  })
})
