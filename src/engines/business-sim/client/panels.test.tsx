import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { createWorld } from '../systems/setup'
import { cashPackInput } from '../systems/testCashPack'
import { TeamPanel } from './panels'

describe('the team panel', () => {
  it('counts money taken to the till as earned, the same as money paid at once', () => {
    const pack = loadPack(cashPackInput())
    const entry = (id: string, amount: number) => ({ id, tick: 0, amount, reason: 'x' })
    const ledger = [entry('bank12', 30), entry('pay:v1:pay', 5), entry('goal:one', 100), entry('buy:x:1', -20)]
    render(<TeamPanel world={{ ...createWorld(pack, 1), ledger }} pack={pack} />)
    expect(screen.getByText('Earned last minute').nextElementSibling).toHaveTextContent('35')
  })
})
