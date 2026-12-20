import { render, screen } from '@testing-library/react'
import { LeaveDialog } from './LeaveDialog'

describe('LeaveDialog', () => {
  it('says plainly that the old puzzle will be gone, without a/an slips', () => {
    render(<LeaveDialog current="Hard" requested="Easy" onKeep={vi.fn()} onLeave={vi.fn()} />)
    expect(screen.getByText('Start a new Easy puzzle? Your Hard puzzle will be gone.')).toBeInTheDocument()
  })

  it('reads fine for vowel-initial difficulties too', () => {
    render(<LeaveDialog current="Easy" requested="Expert" onKeep={vi.fn()} onLeave={vi.fn()} />)
    expect(screen.getByText('Start a new Expert puzzle? Your Easy puzzle will be gone.')).toBeInTheDocument()
  })
})
