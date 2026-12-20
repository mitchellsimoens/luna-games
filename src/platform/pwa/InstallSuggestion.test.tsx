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
    render(<InstallSuggestion />)
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })

  it('appears after a win, with the starts-fresh explanation', () => {
    render(<InstallSuggestion />)
    act(() => notifyWin())
    const tip = screen.getByRole('region', { name: /home screen/i })
    expect(tip).toHaveTextContent(/starts fresh/i)
    expect(tip).toHaveTextContent(/share/i)
  })

  it('stays hidden when already running from the Home Screen', () => {
    setStandalone(true)
    render(<InstallSuggestion />)
    act(() => notifyWin())
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })

  it('shown once ever: after closing, later wins (even next session) do not bring it back', async () => {
    const { unmount } = render(<InstallSuggestion />)
    act(() => notifyWin())
    await userEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
    unmount()

    render(<InstallSuggestion />)
    act(() => notifyWin())
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })

  it('is only used up when actually displayed, not when the win happens during play', async () => {
    const { unmount } = render(<InstallSuggestion suppressed />)
    act(() => notifyWin())
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
    unmount() // the app is closed before the player returns to the hub

    const second = render(<InstallSuggestion suppressed />)
    act(() => notifyWin())
    second.rerender(<InstallSuggestion suppressed={false} />) // back at the hub
    expect(screen.getByRole('region', { name: /home screen/i })).toBeInTheDocument()
    second.unmount()

    // Having been shown, it never comes back on its own.
    render(<InstallSuggestion />)
    act(() => notifyWin())
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })

  it('opening it from settings does not use up the after-a-win tip', () => {
    const { unmount } = render(<InstallSuggestion forceOpen />)
    unmount()
    render(<InstallSuggestion />)
    act(() => notifyWin())
    expect(screen.getByRole('region', { name: /home screen/i })).toBeInTheDocument()
  })

  it('can be opened on demand from settings even after dismissal', async () => {
    const onClose = vi.fn()
    const { rerender } = render(<InstallSuggestion />)
    act(() => notifyWin())
    await userEvent.click(screen.getByRole('button', { name: /close/i }))
    rerender(<InstallSuggestion forceOpen onClose={onClose} />)
    expect(screen.getByRole('region', { name: /home screen/i })).toHaveTextContent(/starts fresh/i)
    await userEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(onClose).toHaveBeenCalled()
  })

  it('does not force-open when standalone', () => {
    setStandalone(true)
    render(<InstallSuggestion forceOpen />)
    expect(screen.queryByRole('region', { name: /home screen/i })).not.toBeInTheDocument()
  })
})
