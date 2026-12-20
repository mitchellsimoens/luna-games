import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { z } from 'zod'
import { StorageNotice } from './StorageNotice'
import { readVersioned, resetStorageStateForTests } from '../storage/kv'

beforeEach(() => {
  localStorage.clear()
  resetStorageStateForTests()
})

describe('StorageNotice', () => {
  it('shows nothing when storage is fine', () => {
    render(<StorageNotice />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('tells the player once when unreadable progress was set aside', async () => {
    render(<StorageNotice />)
    localStorage.setItem('k', 'garbage')
    act(() => {
      readVersioned('k', z.object({}), 1)
    })
    expect(screen.getByRole('status')).toHaveTextContent("Some saved progress couldn't be read, so we started fresh.")
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('a notice mounted later (another screen) still shows until it is dismissed', () => {
    localStorage.setItem('k', 'garbage')
    readVersioned('k', z.object({}), 1)
    render(<StorageNotice />)
    expect(screen.getByRole('status')).toHaveTextContent(/started fresh/)
  })
})
