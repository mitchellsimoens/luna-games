import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HideSeekCard } from './HideSeekCard'
import { createGameSaveRepo } from '../../platform/storage/gameSaveRepo'
import { resetStorageStateForTests } from '../../platform/storage/kv'
import type { Profile } from '../../platform/storage/profileRepo'
import { generatePuzzle } from './engine/generate'
import { newGame } from './game/reducer'
import { emptySave, hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION, type HideSeekSave } from './game/save'

const luna: Profile = { id: 'p1', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 0 }
const saves = createGameSaveRepo('hide-seek', hideSeekSaveSchema, HIDE_SEEK_SAVE_VERSION)

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

const withSave = (patch: Partial<HideSeekSave>) => saves.save(luna.id, { ...emptySave(), ...patch })

describe('"Who\'s hiding?" picker', () => {
  it('lists unlocked animals and dims locked ones with their unlock level', () => {
    withSave({ unlockedAnimals: ['cat', 'dog'] })
    render(<HideSeekCard profile={luna} onPlay={vi.fn()} />)
    const group = screen.getByRole('group', { name: /who.s hiding/i })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Cat/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /^Dog/ })).toBeEnabled()
    const bunny = screen.getByRole('button', { name: /^Bunny/ })
    expect(bunny).toBeDisabled()
    expect(bunny).toHaveTextContent(/level 5/i)
  })

  it('saves the chosen animal, keeping the rest of the save', async () => {
    const before = { ...emptySave(), xp: 1000, level: 3, unlockedAnimals: ['cat', 'dog'] as HideSeekSave['unlockedAnimals'] }
    saves.save(luna.id, before)
    render(<HideSeekCard profile={luna} onPlay={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /^Dog/ }))
    expect(screen.getByRole('button', { name: /^Dog/ })).toHaveAttribute('aria-pressed', 'true')
    expect(saves.load(luna.id)).toEqual({ ...before, activeAnimal: 'dog' })
  })

  it('loads the latest save before writing, so a newer in-progress puzzle is not lost', async () => {
    withSave({ unlockedAnimals: ['cat', 'dog'] })
    render(<HideSeekCard profile={luna} onPlay={vi.fn()} />)
    const puzzle = generatePuzzle('easy', 1234, { maxAttempts: 1000, deadlineMs: 2500 })!
    withSave({ unlockedAnimals: ['cat', 'dog'], inProgress: { state: newGame(puzzle, 1) } })
    await userEvent.click(screen.getByRole('button', { name: /^Dog/ }))
    const stored = saves.load(luna.id)!
    expect(stored.activeAnimal).toBe('dog')
    expect(stored.inProgress).not.toBeNull()
  })
})

describe('continuing a puzzle', () => {
  it('defaults to the in-progress difficulty and labels the button Continue', async () => {
    const puzzle = generatePuzzle('medium', 77, { maxAttempts: 1000, deadlineMs: 4000 })
    if (!puzzle) throw new Error('no medium puzzle')
    withSave({ inProgress: { state: newGame(puzzle, 1) } })
    const onPlay = vi.fn()
    render(<HideSeekCard profile={luna} onPlay={onPlay} />)
    expect(screen.getByRole('button', { name: /^Medium/ })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Continue Medium' }))
    expect(onPlay).toHaveBeenCalledWith({ difficulty: 'medium' })
    // Choosing another difficulty goes back to "Play".
    await userEvent.click(screen.getByRole('button', { name: /^Easy/ }))
    expect(screen.getByRole('button', { name: 'Play Easy' })).toBeInTheDocument()
  })

  it('says Play when nothing is in progress', () => {
    render(<HideSeekCard profile={luna} onPlay={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Play Easy' })).toBeInTheDocument()
  })
})

describe('How to play from the hub', () => {
  it('opens with the rules for the animal that is hiding, and closes', async () => {
    withSave({ unlockedAnimals: ['cat', 'dog'], activeAnimal: 'dog' })
    render(<HideSeekCard profile={luna} onPlay={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'How to play' }))
    expect(screen.getByRole('dialog', { name: 'How to play' })).toHaveTextContent('Every color hides exactly one dog.')
    await userEvent.click(screen.getByRole('button', { name: 'Got it!' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
