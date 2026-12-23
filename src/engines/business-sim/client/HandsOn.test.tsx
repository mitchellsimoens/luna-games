import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import type { SceneKit } from '../render/kit'
import { orderPackInput } from '../systems/orderPack'
import { kit, openTaskOf, type Kit } from '../systems/testKit'
import { BusinessGame, type BusinessGameProps } from './BusinessGame'
import type { CloseUpProps, CloseUps } from './closeUp'
import { HandsOn } from './HandsOn'
import { fakeView, frames, memoryStore } from './testHelpers'

const pack = loadPack(orderPackInput())
const BENCH = { x: 8, y: 2 }
const job = (w: World) => openTaskOf(w, 'assemble')!

function FakeCloseUp({ wants, items, onDone, onLater }: CloseUpProps) {
  const label = (id: string) => items.find((i) => i.id === id)?.label
  return (
    <>
      <p>{Object.entries(wants).map(([id, n]) => `${n} ${label(id)}`).join()}</p>
      <button type="button" onClick={onDone}>Done</button>
      <button type="button" onClick={onLater}>Not now</button>
    </>
  )
}
const closeUps: CloseUps = { assemble: FakeCloseUp }

/** An order is waiting and the player stands beside it. */
function beside(): Kit {
  const k = kit(orderPackInput())
  k.put('player', { x: 3, y: 5 })
  k.run(600, (w) => !!job(w))
  k.put('player', BENCH)
  return k
}

/** The player is at the job, part way through. */
function working(ticks = 1): World {
  const k = beside()
  k.sim.enqueue({ type: 'goToTask', taskId: job(k.world()).id })
  k.run(ticks)
  return k.world()
}

let raf: ReturnType<typeof frames>
beforeEach(() => {
  raf = frames()
})
afterEach(() => vi.unstubAllGlobals())
const play = (count: number) => act(() => raf.run(count, 50))

async function open(saved: World, over: Partial<BusinessGameProps> = {}) {
  const memory = memoryStore(saved)
  render(
    <BusinessGame
      pack={pack} scene={{} as SceneKit} store={memory.store} lockName="h" seed={1}
      onExit={vi.fn()} onGoal={vi.fn()} createView={fakeView} closeUps={closeUps} {...over}
    />,
  )
  await act(async () => {})
  const saveNow = () => {
    act(() => void window.dispatchEvent(new Event('pagehide')))
    return memory.data.main as World
  }
  return { saveNow, user: userEvent.setup() }
}
const startButton = () => screen.queryByRole('button', { name: 'Assemble' })
const layer = () => screen.queryByRole('dialog', { name: 'Assemble (Bench)' })
const inert = (selector: string) => document.querySelector(selector)!.hasAttribute('inert')

describe('the button for a hands-on job', () => {
  it('shows beside the job, and opens the close-up with the order', async () => {
    const world = beside().world()
    const { user } = await open(world)
    expect(layer()).toBeNull()
    await user.click(startButton()!)
    play(8)
    expect(layer()).toHaveAttribute('aria-modal', 'true')
    expect(layer()).toHaveTextContent(`${world.counters[`want.${job(world).visitId}.gadget`]} Gadget`)
    expect(startButton()).toBeNull()
  })

  it('is not there when the player is elsewhere', async () => {
    const k = beside()
    k.put('player', { x: 3, y: 5 })
    await open(k.world())
    expect(startButton()).toBeNull()
  })

  it.each(['{Enter}', 'e'])('starts on %s when nothing else is focused', async (key) => {
    const { user } = await open(beside().world())
    await user.keyboard(key)
    play(8)
    expect(layer()).not.toBeNull()
  })

  it('leaves the keys alone when something else is focused', async () => {
    const { user } = await open(beside().world())
    screen.getByRole('button', { name: 'Back to games' }).focus()
    await user.keyboard('e')
    play(8)
    expect(layer()).toBeNull()
  })

  it('does not listen while a panel is open', async () => {
    const { user } = await open(beside().world())
    await user.click(screen.getByRole('button', { name: 'Pause' }))
    expect(startButton()).toBeNull()
    act(() => (document.activeElement as HTMLElement).blur())
    await user.keyboard('e')
    await user.keyboard('{Escape}')
    play(8)
    expect(layer()).toBeNull()
  })

  it('finishes the job after its time when the game has no close-up for it', async () => {
    const { user, saveNow } = await open(beside().world(), { closeUps: undefined })
    await user.click(startButton()!)
    play(8)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Assemble' })).toBeDisabled()
    // A frame at a time, so the screen redraws between them as it does in a browser.
    for (let i = 0; i < 50; i++) play(1)
    expect(saveNow().counters['task.assemble']).toBe(1)
  })
})

describe('the close-up', () => {
  it('is there again after a reload', async () => {
    await open(working())
    expect(layer()).not.toBeNull()
    expect(layer()).toContainElement(document.activeElement as HTMLElement)
  })

  it('keeps the game running behind it, without steering it', async () => {
    const world = working()
    const { user, saveNow } = await open(world)
    expect(inert('.biz-top')).toBe(true)
    expect(inert('.biz-dock')).toBe(true)
    await user.keyboard('{ArrowDown>}')
    play(40)
    await user.keyboard('{/ArrowDown}')
    const after = saveNow()
    expect(after.tick).toBeGreaterThan(world.tick + 30)
    expect(after.actors[0].pos).toEqual(world.actors[0].pos)
    expect(layer()).not.toBeNull()
  })

  it('finishes the job when done, and gives the screen back', async () => {
    const { user, saveNow } = await open(working())
    await user.click(screen.getByRole('button', { name: 'Done' }))
    play(8)
    expect(layer()).toBeNull()
    expect(inert('.biz-dock')).toBe(false)
    expect(saveNow().counters['task.assemble']).toBe(1)
  })

  it.each(['the button', 'Escape'])('leaves the job for later with %s, without pausing', async (how) => {
    const { user, saveNow } = await open(working())
    if (how === 'Escape') await user.keyboard('{Escape}')
    else await user.click(screen.getByRole('button', { name: 'Not now' }))
    play(8)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(job(saveNow())).toMatchObject({ ownerId: null, active: false })
    expect(startButton()).not.toBeNull()
  })

  it('returns focus to where it was', () => {
    const idle = beside().world()
    const shown = (world: World) => (
      <>
        <button type="button">Elsewhere</button>
        <HandsOn world={world} pack={pack} closeUps={closeUps} send={vi.fn()} ready blocked={false} />
      </>
    )
    const { rerender } = render(shown(idle))
    screen.getByRole('button', { name: 'Elsewhere' }).focus()
    rerender(shown(working()))
    expect(layer()).toHaveFocus()
    rerender(shown(idle))
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
  })
})

describe('a slow frame', () => {
  const shown = (world: World, send: () => void, with_?: CloseUps) => (
    <StrictMode>
      <HandsOn world={world} pack={pack} closeUps={with_} send={send} ready blocked={false} />
    </StrictMode>
  )

  it('sends one finish however often the close-up says it is done', () => {
    const send = vi.fn()
    render(shown(working(), send, closeUps))
    const done = screen.getByRole('button', { name: 'Done' })
    fireEvent.click(done)
    fireEvent.click(done)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(send.mock.calls).toEqual([[{ type: 'finishTask', taskId: expect.any(String) }]])
  })

  it('sends one finish when there is no close-up, however often the screen redraws', () => {
    const send = vi.fn()
    const world = working(40)
    const { rerender } = render(shown(world, send))
    rerender(shown({ ...world, tick: world.tick + 1 }, send))
    rerender(shown(structuredClone(world), send))
    expect(send).toHaveBeenCalledTimes(1)
  })
})
