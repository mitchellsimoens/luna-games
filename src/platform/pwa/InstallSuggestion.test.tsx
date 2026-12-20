import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InstallSuggestion } from './InstallSuggestion'
import { notifyWin } from './winSignal'
import { resetStorageStateForTests } from '../storage/kv'

function setStandalone(on: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: on }))
}

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
  setStandalone(false)
})
afterEach(() => vi.unstubAllGlobals())

describe('InstallSuggestion (first-win)', () => {
  it('shows nothing before a win', () => {
    render(<InstallSuggestion trigger="first-win" />)
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })

  it('appears after a win, with the starts-fresh explanation', () => {
    render(<InstallSuggestion trigger="first-win" />)
    act(() => notifyWin())
    const tip = screen.getByRole('region', { name: /home screen/i })
    expect(tip).toHaveTextContent(/starts fresh/i)
    expect(tip).toHaveTextContent(/share/i)
  })

  it('stays hidden when already running from the Home Screen', () => {
    setStandalone(true)
    render(<InstallSuggestion trigger="first-win" />)
    act(() => notifyWin())
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })

  it('dismissing hides it and remembers, so it does not come back', async () => {
    const { unmount } = render(<InstallSuggestion trigger="first-win" />)
    act(() => notifyWin())
    await userEvent.click(screen.getByRole('button', { name: /not now|close|got it/i }))
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
    unmount()

    render(<InstallSuggestion trigger="first-win" />)
    act(() => notifyWin())
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })

  it('can be opened on demand from settings even after dismissal', async () => {
    const onClose = vi.fn()
    const { rerender } = render(<InstallSuggestion trigger="first-win" />)
    act(() => notifyWin())
    await userEvent.click(screen.getByRole('button', { name: /not now|close|got it/i }))
    rerender(<InstallSuggestion trigger="first-win" forceOpen onClose={onClose} />)
    expect(screen.getByRole('region', { name: /home screen/i })).toHaveTextContent(/starts fresh/i)
    await userEvent.click(screen.getByRole('button', { name: /not now|close|got it/i }))
    expect(onClose).toHaveBeenCalled()
  })

  it('does not force-open when standalone', () => {
    setStandalone(true)
    render(<InstallSuggestion trigger="first-win" forceOpen />)
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })
})
