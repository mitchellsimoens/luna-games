import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { testPackInput } from '../systems/testPack'
import { RushBanner } from './RushBanner'
import { worldAt } from './testHelpers'
import { toastFor } from './words'

const pack = loadPack({
  ...testPackInput(),
  rush: { label: 'Big surge', icon: '⚡', everyTicks: 1000, warnTicks: 300, lastTicks: 600, arrivals: 100, tipPercent: 30 },
})
const world = (tick: number): World => ({ ...worldAt(0), tick, counters: { 'rush.at': 1000 } })
const banner = (tick: number) => <RushBanner world={world(tick)} pack={pack} />

describe('RushBanner', () => {
  it('shows nothing while calm', () => {
    render(banner(100))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.queryByText(/Big surge/)).toBeNull()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('shows nothing at all for a pack without rushes', () => {
    const { container } = render(<RushBanner world={world(900)} pack={loadPack(testPackInput())} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('counts down in seconds, announcing only that it is coming', () => {
    const { rerender } = render(banner(760))
    expect(screen.getByText('Big surge in 12 seconds!')).toBeInTheDocument()
    const announced = screen.getByRole('status').textContent
    expect(announced).toBe('Big surge is coming soon!')
    rerender(banner(980))
    expect(screen.getByText('Big surge in 1 second!')).toBeInTheDocument()
    expect(screen.getByRole('status').textContent).toBe(announced)
  })

  it('runs a bar down while on', () => {
    const { rerender } = render(banner(1000))
    const bar = screen.getByRole('progressbar', { name: 'Big surge time left' })
    expect(bar).toHaveAttribute('value', '600')
    expect(bar).toHaveAttribute('max', '600')
    expect(screen.getByRole('status')).toHaveTextContent('Big surge is here!')
    rerender(banner(1300))
    expect(bar).toHaveAttribute('value', '300')
  })
})

describe('the news at the end of a rush', () => {
  it('praises a clean one, and only tells of the end', () => {
    expect(toastFor({ type: 'rush', phase: 'over', clean: true }, pack)).toEqual({ icon: '⭐', text: 'You did it! Everybody was happy.' })
    expect(toastFor({ type: 'rush', phase: 'over', clean: false }, pack)).toEqual({ icon: '💨', text: 'Phew! The rush is over.' })
    expect(toastFor({ type: 'rush', phase: 'soon', clean: false }, pack)).toBeNull()
    expect(toastFor({ type: 'rush', phase: 'on', clean: false }, pack)).toBeNull()
  })
})
