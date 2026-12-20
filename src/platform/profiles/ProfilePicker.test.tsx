import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProfilePicker } from './ProfilePicker'
import type { Profile } from '../storage/profileRepo'

const luna: Profile = { id: 'a', name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1, totalScore: 1240 }
const maya: Profile = { id: 'b', name: 'Maya', avatar: 'dog', theme: 'candy', createdAt: 2, totalScore: 380 }

describe('ProfilePicker', () => {
  it('shows only the Add bubble when there are no profiles', () => {
    render(<ProfilePicker profiles={[]} onSelect={vi.fn()} onAdd={vi.fn()} />)
    expect(screen.getByRole('heading', { name: "Who's playing?" })).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: /add/i })).toBeInTheDocument()
    expect(screen.getByText('Saved only on this device')).toBeInTheDocument()
  })

  it('shows a bubble with name and score for each profile', async () => {
    const onSelect = vi.fn()
    render(<ProfilePicker profiles={[luna, maya]} onSelect={onSelect} onAdd={vi.fn()} />)
    expect(screen.getByRole('button', { name: /Luna/ })).toHaveTextContent('1,240')
    expect(screen.getByRole('button', { name: /Maya/ })).toHaveTextContent('380')
    expect(screen.getAllByRole('button')).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: /Maya/ }))
    expect(onSelect).toHaveBeenCalledWith(maya)
    expect(screen.getByText('Saved only on this device')).toBeInTheDocument()
  })

  it('calls onAdd from the Add bubble', async () => {
    const onAdd = vi.fn()
    render(<ProfilePicker profiles={[luna]} onSelect={vi.fn()} onAdd={onAdd} />)
    await userEvent.click(screen.getByRole('button', { name: /add/i }))
    expect(onAdd).toHaveBeenCalled()
  })

  it('renders names as plain text', () => {
    const sneaky = { ...luna, name: '<img src=x onerror=alert(1)>' }
    const { container } = render(<ProfilePicker profiles={[sneaky]} onSelect={vi.fn()} onAdd={vi.fn()} />)
    expect(container.querySelector('img')).toBeNull()
  })
})
