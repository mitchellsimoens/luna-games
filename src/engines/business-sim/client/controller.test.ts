import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { World } from '../core/types'
import { GameController } from './controller'
import { fakeLocks, fakeView, frames, memoryStore, testPack, worldAt } from './testHelpers'

let raf: ReturnType<typeof frames>
let canvas: HTMLCanvasElement
let running: GameController[] = []

beforeEach(() => {
  raf = frames()
  canvas = document.createElement('canvas')
})
afterEach(() => {
  running.forEach((c) => c.stop())
  running = []
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function make(over: Partial<ConstructorParameters<typeof GameController>[0]> = {}, saved: unknown = null) {
  const memory = memoryStore(saved)
  const controller = new GameController({
    pack: testPack(), store: memory.store, lockName: 'game', seed: 1, createView: fakeView, locks: fakeLocks(), ...over,
  })
  running.push(controller)
  return { controller, data: memory.data }
}
const setHidden = (hidden: boolean) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(hidden ? 'hidden' : 'visible')
  document.dispatchEvent(new Event('visibilitychange'))
}
const key = (type: string, code: string) => window.dispatchEvent(new KeyboardEvent(type, { code }))
const steerOf = (c: GameController) => c.current().actors[0].steer

describe('GameController', () => {
  it('runs 20 ticks a second at any frame rate', async () => {
    for (const fps of [30, 60, 144]) {
      const { controller } = make()
      await controller.start(canvas)
      raf.run(1, 0)
      raf.run(fps * 2, 1000 / fps)
      expect(Math.abs(controller.current().tick - 40)).toBeLessThanOrEqual(1)
      controller.stop()
    }
  })
  it('skips time after a long stall instead of racing to catch up', async () => {
    const { controller } = make()
    await controller.start(canvas)
    raf.run(1, 0)
    raf.run(1, 60_000)
    expect(controller.current().tick).toBe(5)
  })
  it('T16 pauses and saves when hidden, and carries on when shown', async () => {
    const { controller, data } = make()
    await controller.start(canvas)
    raf.run(20, 50)
    setHidden(true)
    const tick = controller.current().tick
    expect((data.main as World).tick).toBe(tick)
    raf.run(50, 50)
    expect(controller.current().tick).toBe(tick)
    setHidden(false)
    raf.run(5, 50)
    expect(controller.current().tick).toBeGreaterThan(tick)
    expect(controller.current().tick).toBeLessThanOrEqual(tick + 5)
  })
  it('stays paused until every reason to pause has gone', async () => {
    const { controller } = make()
    await controller.start(canvas)
    controller.setPanelOpen(true)
    setHidden(true)
    setHidden(false)
    expect(controller.getState().paused).toBe(true)
    controller.setPanelOpen(false)
    expect(controller.getState().paused).toBe(false)
  })
  it('tells the view when a panel covers it, so nothing worth watching happens unseen', async () => {
    const view = fakeView()
    const { controller } = make({ createView: () => view })
    await controller.start(canvas)
    controller.setPanelOpen(true)
    raf.run(1, 50)
    expect(vi.mocked(view.draw).mock.lastCall?.[4]).toBe(true)
    controller.setPanelOpen(false)
    raf.run(1, 50)
    expect(vi.mocked(view.draw).mock.lastCall?.[4]).toBe(false)
  })
  it('T17 rebuilds the view after losing graphics, keeping the game', async () => {
    const createView = vi.fn(fakeView)
    const { controller } = make({ createView })
    await controller.start(canvas)
    raf.run(20, 50)
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
    const tick = controller.current().tick
    raf.run(20, 50)
    expect(controller.current().tick).toBe(tick)
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    expect(createView).toHaveBeenCalledTimes(2)
    raf.run(5, 50)
    expect(controller.current().tick).toBeGreaterThan(tick)
  })
  it('a picture rebuilt while the panel is open already has what was just bought', async () => {
    const views = [fakeView(), fakeView()]
    const createView = vi.fn(() => views[createView.mock.calls.length - 1])
    const { controller } = make({ createView })
    await controller.start(canvas)
    controller.setPanelOpen(true)
    controller.apply({ type: 'buy', upgradeId: 'annex', level: 0 })
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    const [before, now] = vi.mocked(views[1].draw).mock.calls[0]
    expect(before.zones).toEqual(['annex'])
    expect(now.zones).toEqual(['annex'])
  })
  it('says so when the device cannot draw 3D', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { controller } = make({ createView: () => { throw new Error('no webgl') } })
    await controller.start(canvas)
    expect(controller.getState().phase).toBe('noGraphics')
  })
  it('T25 stops the player on key up, on losing focus and when a panel opens', async () => {
    const { controller } = make()
    await controller.start(canvas)
    const stops: Array<() => void> = [
      () => key('keyup', 'ArrowRight'),
      () => window.dispatchEvent(new Event('blur')),
      () => controller.setPanelOpen(true),
    ]
    for (const stop of stops) {
      key('keydown', 'ArrowRight')
      raf.run(3, 50)
      expect(steerOf(controller)).toEqual({ x: 1000, y: 0 })
      stop()
      controller.setPanelOpen(false)
      raf.run(3, 50)
      expect(steerOf(controller)).toEqual({ x: 0, y: 0 })
      key('keyup', 'ArrowRight')
    }
  })
  it('steers by dragging and stops when the touch is cancelled', async () => {
    const { controller } = make()
    await controller.start(canvas)
    const touch = (type: string, x: number, y: number) =>
      canvas.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId: 7 }))
    touch('pointerdown', 100, 100)
    touch('pointermove', 103, 100)
    raf.run(2, 50)
    expect(steerOf(controller)).toEqual({ x: 0, y: 0 })
    touch('pointermove', 100, 300)
    raf.run(2, 50)
    expect(steerOf(controller)).toEqual({ x: 0, y: 1000 })
    expect(controller.getState().joystick).toMatchObject({ originX: 100, knobY: 48 })
    touch('pointercancel', 100, 300)
    raf.run(2, 50)
    expect(steerOf(controller)).toEqual({ x: 0, y: 0 })
    expect(controller.getState().joystick).toBeNull()
  })
  it('T13 saves a purchase at once, and reloading keeps it without charging again', async () => {
    const { controller, data } = make()
    await controller.start(canvas)
    controller.setPanelOpen(true)
    controller.apply({ type: 'buy', upgradeId: 'shoes', level: 0 })
    controller.apply({ type: 'buy', upgradeId: 'shoes', level: 0 })
    expect(data.main).toMatchObject({ wallet: 70, levels: { shoes: 1 } })
    const again = make({}, data.main).controller
    await again.start(document.createElement('canvas'))
    expect(again.current()).toMatchObject({ wallet: 70, levels: { shoes: 1 } })
  })
  it('T14 a second tab waits, then takes over without losing progress', async () => {
    const locks = fakeLocks()
    const memory = memoryStore()
    const first = make({ locks, store: memory.store }).controller
    const second = make({ locks, store: memory.store }).controller
    await first.start(canvas)
    raf.run(300, 50)
    await second.start(document.createElement('canvas'))
    expect(second.getState().phase).toBe('otherTab')
    second.playHere()
    await vi.waitFor(() => expect(second.getState().phase).toBe('playing'))
    await vi.waitFor(() => expect(first.getState().phase).toBe('otherTab'))
    expect(second.current().tick).toBeGreaterThanOrEqual(200)
    const saved = (memory.data.main as World).tick
    first.saveNow()
    expect((memory.data.main as World).tick).toBe(saved)
  })
  it('survives being started, stopped and started again at once, as React does in development', async () => {
    const { controller } = make()
    void controller.start(canvas)
    controller.stop()
    await controller.start(canvas)
    expect(controller.getState().phase).toBe('playing')
  })
  it('reports goals and can start over', async () => {
    const world = worldAt(1)
    const { controller } = make({}, { ...world, counters: { 'visits.done': 1 } })
    const onGoal = vi.fn()
    controller.setOnGoal(onGoal)
    await controller.start(canvas)
    raf.run(3, 50)
    expect(onGoal).toHaveBeenCalledExactlyOnceWith('first')
    controller.replaceWorld(null)
    expect(controller.current()).toMatchObject({ tick: 0, wallet: 100, goalsDone: [] })
  })
  it('does not claim to have kept a save when there was no space for it', async () => {
    const memory = memoryStore({ ...worldAt(50), wallet: -5 })
    const full = { setAside: () => false, setSpare: () => false }
    const { controller } = make({ store: { ...memory.store, ...full } })
    await controller.start(canvas)
    expect(controller.getState().toasts[0].text).toBe('We couldn’t open your old game, so here’s a new one.')
    controller.saveNow()
    expect(memory.data.main).toMatchObject({ wallet: -5 })
  })
  it.each([
    ['starting over', () => null],
    ['opening a file', () => worldAt(10, 5)],
  ])('%s sticks, even with an older save set aside', async (_name, next) => {
    const memory = memoryStore(worldAt(100), null, worldAt(60, 7))
    const { controller } = make({ store: memory.store })
    await controller.start(canvas)
    controller.replaceWorld(next())
    const seed = controller.current().seed
    controller.stop()
    const again = make({ store: memory.store }).controller
    await again.start(document.createElement('canvas'))
    expect(again.current().seed).toBe(seed)
    expect(again.current().tick).toBeLessThan(60)
  })
  it('leaves keys alone while a panel is open, and picks up a held key when it closes', async () => {
    const { controller } = make()
    await controller.start(canvas)
    controller.setPanelOpen(true)
    const press = () => {
      const e = new KeyboardEvent('keydown', { code: 'ArrowDown', cancelable: true })
      window.dispatchEvent(e)
      return e.defaultPrevented
    }
    expect(press()).toBe(false)
    controller.setPanelOpen(false)
    expect(press()).toBe(true) // the keyboard repeats a held key
    raf.run(3, 50)
    expect(steerOf(controller)).toEqual({ x: 0, y: 1000 })
  })
  it('a loaded file does not carry on walking by itself, and shows in the same scene', async () => {
    const view = fakeView()
    const { controller } = make({ createView: () => view })
    await controller.start(canvas)
    const walking = structuredClone(worldAt(30))
    walking.actors[0].steer = { x: 1000, y: 0 }
    controller.replaceWorld(walking)
    raf.run(5, 50)
    expect(steerOf(controller)).toEqual({ x: 0, y: 0 })
    expect(view.reset).toHaveBeenCalledOnce()
    expect(view.dispose).not.toHaveBeenCalled()
  })
  it('T15 keeps a save it cannot use, and tells the player', async () => {
    const old = { ...worldAt(50), wallet: -5 }
    const { controller, data } = make({}, old)
    await controller.start(canvas)
    expect(controller.getState().toasts[0].text).toMatch(/kept the old one safe/)
    controller.saveNow()
    expect(data.aside).toEqual(old)
  })
})
