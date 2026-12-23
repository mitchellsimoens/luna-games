import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import type { SceneKit } from '../render/kit'
import { createSim } from '../systems/sim'
import { testPackInput } from '../systems/testPack'
import { BusinessGame } from './BusinessGame'
import { GameController } from './controller'
import { fakeLocks, fakeView, frames, memoryStore } from './testHelpers'
import { toastFor } from './words'

let raf: ReturnType<typeof frames>
beforeEach(() => {
  raf = frames()
})
afterEach(() => vi.unstubAllGlobals())

const pack = loadPack({
  ...testPackInput(),
  endlessGoals: [{ id: 'walk', label: 'Walk {n} steps', counter: 'moved', target: 4, most: 9, reward: 5 }],
})
/** Every handmade goal done, and an endless one `have` steps along. */
function savedWorld(have: number): World {
  const world = structuredClone(createSim(pack, 1).snapshot())
  world.goalsDone = pack.goals.map((g) => g.id)
  world.counters = { moved: have, 'endless.goal': 1 }
  return world
}

describe('endless goals on screen', () => {
  it('says which goal was done and what it paid', () => {
    expect(toastFor({ type: 'extraGoalDone', label: 'Walk 4 steps', reward: 5 }, pack)).toEqual({
      icon: '🌟', text: 'Goal done: Walk 4 steps +5 credits',
    })
  })

  it('saves and refreshes at once, and gives no hub points', async () => {
    const memory = memoryStore(savedWorld(4))
    const controller = new GameController({
      pack, store: memory.store, lockName: 'g', seed: 1, createView: fakeView, locks: fakeLocks(),
    })
    const onGoal = vi.fn()
    controller.setOnGoal(onGoal)
    await controller.start(document.createElement('canvas'))
    raf.run(2, 50)
    expect(controller.getState().world.counters['endless.round']).toBe(1)
    expect((memory.data.main as World).counters['endless.round']).toBe(1)
    expect(controller.getState().toasts.map((t) => t.icon)).toEqual(['🌟'])
    expect(onGoal).not.toHaveBeenCalled()
    controller.stop()
  })

  it('shows the goal with its own icon and progress', async () => {
    render(
      <BusinessGame pack={pack} scene={{} as SceneKit} store={memoryStore(savedWorld(1)).store} lockName="g" seed={1}
        onExit={vi.fn()} onGoal={vi.fn()} createView={fakeView} />,
    )
    await waitFor(() => expect(screen.queryByText('Opening the doors…')).toBeNull())
    act(() => raf.run(2, 50))
    expect(screen.getByText('Walk 4 steps')).toHaveTextContent('🌟')
    expect(screen.getByText('1 of 4')).toBeInTheDocument()
  })
})
