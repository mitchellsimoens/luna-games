import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import { createWorld } from '../systems/setup'
import { cashPackInput } from '../systems/testCashPack'
import { testPackInput } from '../systems/testPack'
import { PurseChip } from './PurseChip'

const pack = loadPack(cashPackInput())
const carrying = (purse: number) => ({ ...createWorld(pack, 1), counters: { purse } })

describe('the purse chip', () => {
  it('shows what is carried, and says where to take it', () => {
    render(<PurseChip world={carrying(45)} pack={pack} />)
    expect(screen.getByText('+45')).toBeInTheDocument()
    expect(screen.getByText('You carry 45 credits. Take them to: Front.')).toBeInTheDocument()
  })
  it('is not there with an empty purse, or in a business without cash', () => {
    const { container, rerender } = render(<PurseChip world={carrying(0)} pack={pack} />)
    expect(container).toBeEmptyDOMElement()
    const plain = loadPack(testPackInput())
    rerender(<PurseChip world={createWorld(plain, 1)} pack={plain} />)
    expect(container).toBeEmptyDOMElement()
  })
})
