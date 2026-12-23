import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPack } from '../content/validate'
import type { SceneView } from '../render/view'
import type { SceneKit } from '../render/kit'
import { createSim } from '../systems/sim'
import { decorPackInput } from '../systems/testDecorPack'
import { BusinessGame, type BusinessGameProps } from './BusinessGame'
import { fakeView, frames, memoryStore, testPack } from './testHelpers'

let raf: ReturnType<typeof frames>
beforeEach(() => {
  raf = frames()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const pack = loadPack(decorPackInput())

async function open(over: Partial<BusinessGameProps> = {}, wallet = 100) {
  const saved = { ...createSim(over.pack ?? pack, 1).snapshot(), wallet }
  const memory = memoryStore(saved)
  const view = { ...fakeView(), focus: vi.fn<NonNullable<SceneView['focus']>>(), tileAt: vi.fn(() => ({ x: 5, y: 2 })) }
  const props: BusinessGameProps = {
    pack, scene: {} as SceneKit, store: memory.store, lockName: 'g', seed: 1,
    onExit: vi.fn(), onGoal: vi.fn(), createView: () => view, ...over,
  }
  render(<BusinessGame {...props} />)
  await waitFor(() => expect(screen.queryByText('Opening the doors…')).toBeNull())
  const user = userEvent.setup()
  const show = async () => {
    await user.click(screen.getByRole('button', { name: 'Decorate' }))
    return within(screen.getByRole('dialog', { name: /Decorate/ }))
  }
  return { ...memory, view, user, show }
}
const coins = () => document.querySelector('.biz-coins')!.textContent

describe('the Decorate button and sheet', () => {
  it('is not there without decorating', async () => {
    await open({ pack: testPack() })
    expect(screen.queryByRole('button', { name: 'Decorate' })).toBeNull()
  })

  it('opens on the first open spot, pauses, and looks at it', async () => {
    const { show, view, user } = await open()
    const sheet = await show()
    expect(sheet.getByText('Nook')).toBeInTheDocument()
    expect(view.focus).toHaveBeenLastCalledWith('nook', expect.objectContaining({ bottom: expect.any(Number) }))
    await user.click(sheet.getByRole('button', { name: 'Close' }))
    expect(view.focus).toHaveBeenLastCalledWith(null, expect.anything())
  })

  it('applies a swatch at once, and buys it only the first time', async () => {
    const { show, user } = await open()
    const sheet = await show()
    await user.click(sheet.getByRole('button', { name: 'Sea, 30 credits, earns 10% more' }))
    expect(coins()).toContain('70')
    expect(sheet.getByRole('button', { name: 'Sea, chosen, earns 10% more' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(sheet.getByRole('button', { name: 'Sand' }))
    await user.click(sheet.getByRole('button', { name: 'Sea, earns 10% more' }))
    expect(coins()).toContain('70')
    expect(sheet.getByRole('status')).toHaveTextContent('10% more credits from customers here')
  })

  it('says how much is missing for one that is too dear', async () => {
    const { show, user } = await open({}, 12)
    const sheet = await show()
    await user.click(sheet.getByRole('button', { name: 'Sea, 30 credits, earns 10% more' }))
    expect(sheet.getByRole('status')).toHaveTextContent('18 more credits needed')
    expect(sheet.getByRole('button', { name: 'Sea, 30 credits, earns 10% more' })).toHaveAttribute('data-wiggle', 'odd')
    expect(coins()).toContain('12')
  })

  it('names the goal a locked choice waits for', async () => {
    const { show, user } = await open()
    const sheet = await show()
    await user.click(sheet.getByRole('tab', { name: 'Walls' }))
    await user.click(sheet.getByRole('button', { name: 'Prize, locked' }))
    expect(sheet.getByRole('status')).toHaveTextContent('Finish this goal: Serve 1')
  })

  it('moves between tabs and picks with the keyboard alone', async () => {
    const { show, user } = await open()
    const sheet = await show()
    sheet.getByRole('tab', { name: 'Floor' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(sheet.getByRole('tab', { name: 'Walls' })).toHaveFocus()
    expect(sheet.getByRole('tab', { name: 'Walls' })).toHaveAttribute('aria-selected', 'true')
    sheet.getByRole('button', { name: 'Rose, 20 credits, earns 5% more' }).focus()
    await user.keyboard('{Enter}')
    expect(coins()).toContain('80')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('steps through the open spots with the arrows', async () => {
    const world = createSim(pack, 1).snapshot()
    world.facilities.find((f) => f.id === 'bay2')!.unlocked = true
    const saved = { ...world, zones: ['annex'], levels: { annex: 1, bay2: 1 } }
    const { show, user, view } = await open({ store: memoryStore(saved).store })
    const sheet = await show()
    await user.click(sheet.getByRole('button', { name: 'Next place' }))
    expect(sheet.getByText('Den')).toBeInTheDocument()
    expect(view.focus).toHaveBeenLastCalledWith('den', expect.anything())
    await user.click(sheet.getByRole('button', { name: 'Previous place' }))
    expect(sheet.getByText('Nook')).toBeInTheDocument()
  })

  it('moves the furniture from the plan pictures', async () => {
    const { show, user } = await open()
    const sheet = await show()
    await user.click(sheet.getByRole('tab', { name: 'Layout' }))
    expect(sheet.getByRole('button', { name: 'Usual' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(sheet.getByRole('button', { name: 'Swapped' }))
    expect(sheet.getByRole('button', { name: 'Swapped' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('promises to move the furniture later while somebody is using the place', async () => {
    const world = structuredClone(createSim(pack, 1).snapshot())
    world.facilities.find((f) => f.id === 'bay1')!.slots = ['blocked']
    world.tasks.push({
      id: 't9', key: 'slot:bay1:0', defId: 'reset', facilityId: 'bay1', slotIndex: 0, visitId: null, item: null, createdTick: 0,
      ownerId: null, active: false, leaseUntil: 0, progress: 0, sourceId: null, intoId: null, retryTick: 0,
    })
    const { show, user } = await open({ store: memoryStore({ ...world, nextId: 20 }).store })
    const sheet = await show()
    await user.click(sheet.getByRole('tab', { name: 'Layout' }))
    await user.click(sheet.getByRole('button', { name: 'Swapped' }))
    expect(sheet.getByRole('button', { name: 'Swapped, soon' })).toHaveAttribute('aria-pressed', 'true')
    expect(sheet.getByRole('status')).toHaveTextContent(/as soon as nobody is using this/)
    await user.click(sheet.getByRole('button', { name: 'Usual' }))
    expect(sheet.queryByText(/as soon as/)).toBeNull()
  })

  it('surprises with things already owned, spending nothing', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const { show, user } = await open()
    const sheet = await show()
    await user.click(sheet.getByRole('button', { name: /Surprise me/ }))
    expect(sheet.getByRole('button', { name: 'Sand, chosen' })).toBeInTheDocument()
    expect(coins()).toContain('100')
  })

  it('opens from a tap on the spot when the player is near, and not from a drag', async () => {
    const { view } = await open()
    const canvas = screen.getByRole('img')
    const pointer = (type: string, x: number) =>
      act(() => void canvas.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: 10 }), { pointerId: 1, pointerType: 'touch' })))
    pointer('pointerdown', 10)
    pointer('pointermove', 60)
    pointer('pointerup', 60)
    pointer('click', 60)
    expect(screen.queryByRole('dialog')).toBeNull()
    pointer('pointerdown', 10)
    pointer('pointerup', 10)
    pointer('click', 10)
    expect(view.tileAt).toHaveBeenCalledWith(10, 10)
    expect(screen.getByRole('dialog', { name: /Decorate/ })).toBeInTheDocument()
    raf.run(1, 50)
  })
})

describe('what the sheet leaves out', () => {
  it('promises no more money in a spot where nobody pays', async () => {
    const input = decorPackInput()
    const [nook, ...rest] = input.decorating!.spots
    // The bin has no customer spots, so nothing is ever paid from it.
    const quiet = { id: 'yard', label: 'Yard', icon: 'Y', area: { x: 1, y: 4, w: 2, h: 1 }, facilities: ['bin'], parts: ['floor'] }
    const pack = loadPack({ ...input, decorating: { ...input.decorating!, spots: [quiet, nook, ...rest] } })
    const { show } = await open({ pack })
    const sheet = await show()
    for (let i = 0; i < 3 && !sheet.queryByText('Yard'); i++) await userEvent.click(sheet.getByRole('button', { name: 'Next place' }))
    expect(sheet.getByText('Yard')).toBeInTheDocument()
    expect(sheet.getByRole('status')).toHaveTextContent('Make it just how you like it!')
    expect(document.querySelector('.biz-swatch-bonus')).toBeNull()
  })

  it('says to get furniture first when it is not there yet', async () => {
    const input = decorPackInput()
    const [nook, ...rest] = input.decorating!.spots
    const parts = [...input.decorating!.parts, {
      id: 'mat', label: 'Mat', paints: 'prop' as const, props: ['mat'],
      options: [{ id: 'plain', label: 'Plain', colors: ['#000000'] }, { id: 'red', label: 'Red', colors: ['#ff0000'] }],
    }]
    const extra = { id: 'extra', label: 'Extra', icon: 'E', prop: 'mat', at: { x: 4, y: 2 }, work: { x: 4, y: 2 }, solid: false, unlocked: false }
    const pack = loadPack({
      ...input, facilities: [...input.facilities, extra],
      upgrades: [...input.upgrades!, { id: 'buyExtra', label: 'Extra', description: 'One more.', icon: 'E', costs: [10], effects: [{ kind: 'unlockFacility' as const, facility: 'extra' }] }],
      decorating: { parts, spots: [{ ...nook, layouts: [], facilities: ['bay1', 'extra'], parts: ['mat'] }, ...rest] },
    })
    const { show } = await open({ pack })
    const sheet = await show()
    expect(sheet.getByText(/Upgrades first/)).toBeInTheDocument()
    expect(sheet.queryByRole('button', { name: 'Red' })).toBeNull()
  })
})
