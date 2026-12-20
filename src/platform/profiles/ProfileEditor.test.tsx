import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProfileEditor } from './ProfileEditor'
import type { Profile, ProfileRepo } from '../storage/profileRepo'

const existing: Profile = { id: 'a', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 5 }

function fakeRepo(list: Profile[] = []): ProfileRepo {
  const made: Profile = { id: 'new', name: 'x', avatar: 'cat', theme: 'cozy', createdAt: 3, totalScore: 0 }
  return {
    list: vi.fn(() => list),
    get: vi.fn(),
    create: vi.fn((input) => ({ ...made, ...input })),
    update: vi.fn((id, patch) => ({ ...existing, ...patch, id })),
    remove: vi.fn(),
  }
}

describe('ProfileEditor (new profile)', () => {
  it('shows a kid-friendly message for an empty name and does not save', async () => {
    const repo = fakeRepo()
    render(<ProfileEditor repo={repo} onDone={vi.fn()} onCancel={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/type a name/i)
    expect(repo.create).not.toHaveBeenCalled()
  })

  it('shows a message for a too-long name', async () => {
    const repo = fakeRepo()
    render(<ProfileEditor repo={repo} onDone={vi.fn()} onCancel={vi.fn()} />)
    await userEvent.type(screen.getByLabelText(/name/i), 'a'.repeat(21))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/20/)
    expect(repo.create).not.toHaveBeenCalled()
  })

  it('shows a message for a name someone already has', async () => {
    const repo = fakeRepo([existing])
    render(<ProfileEditor repo={repo} onDone={vi.fn()} onCancel={vi.fn()} />)
    await userEvent.type(screen.getByLabelText(/name/i), ' luna ')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/already/i)
  })

  it('offers only the starter animals (levels 1–5)', () => {
    render(<ProfileEditor repo={fakeRepo()} onDone={vi.fn()} onCancel={vi.fn()} />)
    const avatars = screen.getByRole('radiogroup', { name: /avatar/i })
    expect(avatars.querySelectorAll('[role="radio"]')).toHaveLength(3)
    expect(screen.queryByRole('radio', { name: /fox/i })).toBeNull()
  })

  it('creates with the trimmed name, chosen avatar and theme', async () => {
    const repo = fakeRepo()
    const onDone = vi.fn()
    render(<ProfileEditor repo={repo} onDone={onDone} onCancel={vi.fn()} />)
    await userEvent.type(screen.getByLabelText(/name/i), '  Ava  ')
    await userEvent.click(screen.getByRole('radio', { name: /bunny/i }))
    await userEvent.click(screen.getByRole('radio', { name: /night/i }))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(repo.create).toHaveBeenCalledWith({ name: 'Ava', avatar: 'bunny', theme: 'night' })
    expect(onDone).toHaveBeenCalled()
  })

  it('has no delete button for a new profile', () => {
    render(<ProfileEditor repo={fakeRepo()} onDone={vi.fn()} onCancel={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /delete/i })).toBeNull()
  })
})

describe('ProfileEditor (existing profile)', () => {
  it('updates instead of creating, allowing the unchanged own name', async () => {
    const repo = fakeRepo([existing])
    render(<ProfileEditor repo={repo} profile={existing} onDone={vi.fn()} onCancel={vi.fn()} />)
    expect(screen.getByLabelText(/name/i)).toHaveValue('Luna')
    await userEvent.click(screen.getByRole('radio', { name: /dog/i }))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(repo.update).toHaveBeenCalledWith('a', { name: 'Luna', avatar: 'dog', theme: 'cozy' })
    expect(repo.create).not.toHaveBeenCalled()
  })

  it('asks for confirmation before deleting', async () => {
    const repo = fakeRepo([existing])
    const onDone = vi.fn()
    render(<ProfileEditor repo={repo} profile={existing} onDone={onDone} onCancel={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /delete/i }))
    expect(repo.remove).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toHaveTextContent(/Luna/)
    await userEvent.click(screen.getByRole('button', { name: /keep/i }))
    expect(repo.remove).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /delete/i }))
    await userEvent.click(screen.getByRole('button', { name: /yes, delete/i }))
    expect(repo.remove).toHaveBeenCalledWith('a')
    expect(onDone).toHaveBeenCalled()
  })
})
