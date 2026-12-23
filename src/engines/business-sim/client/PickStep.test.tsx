import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import type { SceneKit } from '../render/kit'
import { createSim } from '../systems/sim'
import { planPackInput } from '../systems/testPlanPack'
import { BusinessGame } from './BusinessGame'
import { fakeView, frames, memoryStore } from './testHelpers'

beforeEach(() => {
  frames()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function open(input: PackInput = planPackInput()) {
  const pack = loadPack(input)
  const memory = memoryStore({ ...createSim(pack, 1).snapshot(), wallet: 100 })
  render(
    <BusinessGame pack={pack} scene={{} as SceneKit} store={memory.store} lockName="g" seed={1} onExit={vi.fn()} onGoal={vi.fn()} createView={() => fakeView()} />,
  )
  await waitFor(() => expect(screen.queryByText('Opening the doors…')).toBeNull())
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: /Upgrades/ }))
  const sheet = within(screen.getByRole('dialog', { name: /Upgrades/ }))
  const saved = () => memory.data.main as World
  return { user, sheet, saved }
}
const coins = () => document.querySelector('.biz-coins')!.textContent
const floorTwo = { name: 'Buy Floor 2 for 40 credits' }
const shapes = () => within(screen.getByRole('group', { name: 'Pick a shape' })).getAllByRole('radio')

describe('picking a shape and a style', () => {
  it('opens a step, and takes no coins yet', async () => {
    const { user, sheet } = await open()
    await user.click(sheet.getByRole('button', floorTwo))
    expect(shapes()).toHaveLength(3)
    ;['Open', 'Two halves', 'Cosy corner'].forEach((name, i) => expect(shapes()[i]).toHaveAccessibleName(name))
    expect(shapes()[0]).toBeChecked()
    expect(shapes()[0]).toHaveFocus()
    const styles = within(screen.getByRole('group', { name: 'Pick a style' }))
    expect(styles.getByRole('radio', { name: 'Plain' })).toBeChecked()
    expect(coins()).toContain('100')
  })

  it('buys what was picked', async () => {
    const { user, sheet, saved } = await open()
    await user.click(sheet.getByRole('button', floorTwo))
    await user.click(screen.getByRole('radio', { name: 'Cosy corner' }))
    await user.click(screen.getByRole('radio', { name: 'Sunny' }))
    await user.click(sheet.getByRole('button', floorTwo))
    expect(coins()).toContain('60')
    await waitFor(() => expect(saved().counters).toMatchObject({ 'plan.upper': 2, 'style.loft.floor': 1, 'style.loft.walls': 1 }))
    expect(screen.queryByRole('group', { name: 'Pick a shape' })).toBeNull()
    expect(sheet.getByText('✓ Yours')).toBeInTheDocument()
  })

  it('works with the keyboard', async () => {
    const { user, sheet, saved } = await open()
    sheet.getByRole('button', floorTwo).focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{ArrowRight}')
    expect(shapes()[1]).toBeChecked()
    sheet.getByRole('button', floorTwo).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(saved().counters['plan.upper']).toBe(1))
  })

  it('goes back, or closes, without buying', async () => {
    const { user, sheet } = await open()
    await user.click(sheet.getByRole('button', floorTwo))
    await user.click(sheet.getByRole('button', { name: 'Back' }))
    expect(screen.queryByRole('group', { name: 'Pick a shape' })).toBeNull()
    expect(sheet.getByRole('button', floorTwo)).toHaveFocus()
    await user.click(sheet.getByRole('button', floorTwo))
    await user.click(sheet.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(coins()).toContain('100')
  })

  it('buys an upgrade with no choices at once, as before', async () => {
    const { user, sheet } = await open()
    await user.click(sheet.getByRole('button', { name: 'Buy Shoes for 30 credits' }))
    expect(screen.queryByRole('group')).toBeNull()
    expect(coins()).toContain('70')
  })

  it('asks only for a style where there is one shape', async () => {
    const input = planPackInput()
    input.map.sections![0].plans = []
    const { user, sheet } = await open(input)
    await user.click(sheet.getByRole('button', floorTwo))
    expect(screen.queryByRole('group', { name: 'Pick a shape' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Pick a style' })).toBeInTheDocument()
  })
})
