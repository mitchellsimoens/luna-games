import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { loadPack } from '../content/validate'
import { tileCentre } from '../core/grid'
import type { Tile, World } from '../core/types'
import { levelPackInput } from '../systems/levelPack'
import { createSim } from '../systems/sim'
import { openTask } from '../systems/tasks'
import { testPackInput } from '../systems/testPack'
import { LevelChip, LiftControls, LiftDoors, whereText } from './Lifts'

const pack = loadPack(levelPackInput())

function world(at: Tile, change?: (w: World) => void): World {
  const w = structuredClone(createSim(pack, 1).snapshot())
  w.zones = ['upper', 'top']
  w.actors[0].pos = tileCentre(at)
  change?.(w)
  return w
}
const job = (w: World, facilityId: string) =>
  void openTask({ world: w }, { key: facilityId, defId: 'greet', facilityId })

describe('the level chip', () => {
  it('names the level she is on, and counts jobs waiting elsewhere', () => {
    const busy = (w: World) => {
      job(w, 'front')
      job(w, 'bay2')
      job(w, 'bay3')
    }
    render(<LevelChip world={world({ x: 5, y: 5 }, busy)} pack={pack} />)
    expect(screen.getByText('Floor 1')).toBeInTheDocument()
    expect(screen.getByText('2 jobs on other floors')).toBeInTheDocument()
  })

  it('is not there for a business with one level', () => {
    const flat = loadPack(testPackInput())
    const { container } = render(<LevelChip world={createSim(flat, 1).snapshot()} pack={flat} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('says where a job is', () => {
    expect(whereText(pack, 'bay3')).toBe(' · Floor 3')
    expect(whereText(loadPack(testPackInput()), 'bay1')).toBe('')
  })
})

describe('the lift buttons', () => {
  const show = (at: Tile, change?: (w: World) => void, ready = true) => {
    const send = vi.fn()
    render(<LiftControls world={world(at, change)} pack={pack} send={send} ready={ready} />)
    return { send, user: userEvent.setup() }
  }
  const buttons = () => screen.queryAllByRole('button').map((b) => b.textContent)

  it('offers every other level while she stands on a stop, the lowest first', async () => {
    const { send, user } = show({ x: 15, y: 4 })
    expect(buttons()).toEqual(['Floor 1', 'Floor 3'])
    await user.click(screen.getByRole('button', { name: 'Go to Floor 3' }))
    expect(send).toHaveBeenCalledWith({ type: 'ride', liftId: 'car', level: 2 })
  })

  it('shows nothing away from a stop, or while something is in the way', () => {
    show({ x: 5, y: 5 })
    show({ x: 8, y: 4 }, undefined, false)
    expect(buttons()).toEqual([])
  })

  it.each([
    [{ key: '3' }, 2],
    [{ key: '1' }, 0],
    [{ key: 'PageUp' }, 2],
    [{ key: 'PageDown' }, 0],
  ])('rides with the keyboard: %o', (event, level) => {
    const { send } = show({ x: 15, y: 4 })
    fireEvent.keyDown(window, event)
    expect(send).toHaveBeenCalledWith({ type: 'ride', liftId: 'car', level })
  })

  it('leaves the arrow keys to steering', () => {
    const { send } = show({ x: 15, y: 4 })
    fireEvent.keyDown(window, { key: 'ArrowUp', code: 'ArrowUp' })
    fireEvent.keyDown(window, { key: '7' })
    expect(send).not.toHaveBeenCalled()
  })
})

describe('the lift doors', () => {
  const shut = (change?: (w: World) => void) => {
    const { container, unmount } = render(<LiftDoors world={world({ x: 8, y: 4 }, change)} pack={pack} />)
    const state = container.firstElementChild?.getAttribute('data-shut')
    unmount()
    return state
  }

  it('shut while she rides', () => {
    expect(shut()).toBe('false')
    expect(shut((w) => void (w.counters['lift.player'] = 20))).toBe('true')
  })
})
