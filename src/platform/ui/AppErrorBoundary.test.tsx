import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppErrorBoundary } from './AppErrorBoundary'

function Boom(): never {
  throw new Error('chunk failed')
}

describe('AppErrorBoundary', () => {
  let reload: ReturnType<typeof vi.fn>
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders children when nothing fails', () => {
    render(<AppErrorBoundary><p>fine</p></AppErrorBoundary>)
    expect(screen.getByText('fine')).toBeInTheDocument()
  })

  it('shows a kid-friendly recovery screen instead of a blank page', async () => {
    render(<AppErrorBoundary><Boom /></AppErrorBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn’t open the game/i)
    expect(screen.queryByRole('button', { name: /back to games/i })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('offers a way back to the games when given one', async () => {
    const onBack = vi.fn()
    render(<AppErrorBoundary onBack={onBack}><Boom /></AppErrorBoundary>)
    await userEvent.click(screen.getByRole('button', { name: /back to games/i }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})
