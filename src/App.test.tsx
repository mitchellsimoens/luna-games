import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import * as persist from './platform/pwa/persist'
import { notifyWin } from './platform/pwa/winSignal'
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
    expect(await screen.findByRole('group', { name: 'Puzzle board' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /back/i }))
    expect(await screen.findByText('Hi, Luna!')).toBeInTheDocument()
  })

  it('requests persistent storage once, on the first profile only', async () => {
    const spy = vi.spyOn(persist, 'requestPersist').mockResolvedValue(true)
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /add/i }))
    await userEvent.type(screen.getByLabelText(/name/i), 'Luna')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    await screen.findByText('Hi, Luna!')
    expect(spy).toHaveBeenCalledTimes(1)

    await userEvent.click(screen.getByRole('button', { name: /switch profile/i }))
    await userEvent.click(screen.getByRole('button', { name: /add/i }))
    await userEvent.type(screen.getByLabelText(/name/i), 'Mia')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    await screen.findByText('Hi, Mia!')
    expect(spy).toHaveBeenCalledTimes(1)
    spy.mockRestore()
  })

  it('shows the install tip after a win and from settings, never before', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /add/i }))
    await userEvent.type(screen.getByLabelText(/name/i), 'Luna')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    await screen.findByText('Hi, Luna!')
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add to Home Screen' }))
    expect(screen.getByRole('region', { name: /home screen/i })).toHaveTextContent(/starts fresh/i)
    await userEvent.click(screen.getByRole('button', { name: /close/i }))

    // Opening it by hand is not "after the first win": the first real win still shows it, once.
    act(() => notifyWin())
    expect(screen.getByRole('region', { name: /home screen/i })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /close/i }))
    act(() => notifyWin())
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })

  it('keeps the install tip off the game screen until the player is back at the hub', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /add/i }))
    await userEvent.type(screen.getByLabelText(/name/i), 'Luna')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    await userEvent.click(await screen.findByRole('button', { name: 'Play Easy' }))
    await screen.findByRole('group', { name: 'Puzzle board' })

    act(() => notifyWin())
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /back/i }))
    await screen.findByText('Hi, Luna!')
    expect(screen.getByRole('region', { name: /home screen/i })).toBeInTheDocument()
  })
})
