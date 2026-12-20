import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { resetStorageStateForTests } from './platform/storage/kv'

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
  window.history.replaceState(null, '')
})

describe('App', () => {
  it('starts on Who\'s playing? with only the Add bubble', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: "Who's playing?" })).toBeInTheDocument()
    expect(screen.getByText("Luna's Games")).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('creates a profile, lands in its hub, and can switch back', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /add/i }))
    await userEvent.type(screen.getByLabelText(/name/i), 'Luna')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(await screen.findByText('Hi, Luna!')).toBeInTheDocument()
    expect(screen.getByText('Hide & Seek Cats')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /switch profile/i }))
    expect(screen.getByRole('button', { name: /Luna/ })).toHaveTextContent('0')
  })

  it('opens the game screen from the hub and returns on exit', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /add/i }))
    await userEvent.type(screen.getByLabelText(/name/i), 'Luna')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'Play Easy' }))
    expect(await screen.findByText('Coming soon')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /back/i }))
    expect(await screen.findByText('Hi, Luna!')).toBeInTheDocument()
  })
})
