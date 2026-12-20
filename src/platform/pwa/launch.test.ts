import { launch } from './launch'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function setup(apply: (canReload: () => boolean) => Promise<boolean>) {
  const render = vi.fn()
  const register = vi.fn().mockResolvedValue(undefined)
  const done = launch({ render, applyWaitingWorker: apply, registerServiceWorker: register })
  return { render, register, done }
}

describe('launch', () => {
  it('renders immediately when no worker is waiting', async () => {
    const { render, register, done } = setup(async () => false)
    await done
    expect(render).toHaveBeenCalledTimes(1)
    expect(register).toHaveBeenCalledTimes(1)
  })

  it('fast swap: reloads before anything renders', async () => {
    const reload = vi.fn()
    const order: string[] = []
    const render = vi.fn(() => order.push('render'))
    const done = launch({
      render,
      registerServiceWorker: vi.fn().mockResolvedValue(undefined),
      applyWaitingWorker: async (canReload) => {
        if (canReload()) {
          reload()
          order.push('reload')
        }
        return true
      },
    })
    await vi.advanceTimersByTimeAsync(10)
    expect(order).toEqual(['reload'])
    await vi.advanceTimersByTimeAsync(1500)
    await done
    expect(order).toEqual(['reload', 'render'])
  })

  it('slow swap: renders after the timeout and a late takeover does not reload', async () => {
    let canReloadLater: (() => boolean) | undefined
    const { render, done } = setup(async (canReload) => {
      canReloadLater = canReload
      return true
    })
    await vi.advanceTimersByTimeAsync(1499)
    expect(render).not.toHaveBeenCalled()
    expect(canReloadLater?.()).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    await done
    expect(render).toHaveBeenCalledTimes(1)
    expect(canReloadLater?.()).toBe(false) // controllerchange now would not reload
  })

  it('renders if applying never settles', async () => {
    const { render, done } = setup(() => new Promise<boolean>(() => undefined))
    await vi.advanceTimersByTimeAsync(1500)
    await done
    expect(render).toHaveBeenCalledTimes(1)
  })

  it('renders if applying throws', async () => {
    const { render, done } = setup(() => Promise.reject(new Error('x')))
    await done
    expect(render).toHaveBeenCalledTimes(1)
  })
})
