import { applyWaitingWorker, registerServiceWorker } from './registerSW'

type Listener = () => void

function fakeContainer(registration: unknown) {
  const listeners: Record<string, Listener[]> = {}
  const container = {
    register: vi.fn().mockResolvedValue(registration),
    getRegistration: vi.fn().mockResolvedValue(registration),
    addEventListener: (type: string, fn: Listener) => (listeners[type] ??= []).push(fn),
    emit: (type: string) => listeners[type]?.forEach((fn) => fn()),
  }
  Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true })
  return container
}

afterEach(() => Reflect.deleteProperty(navigator, 'serviceWorker'))

describe('registerServiceWorker', () => {
  it('does nothing when service workers are unsupported', async () => {
    await expect(registerServiceWorker()).resolves.toBeUndefined()
  })

  it('registers /sw.js', async () => {
    const container = fakeContainer({})
    await registerServiceWorker()
    expect(container.register).toHaveBeenCalledWith('/sw.js')
  })

  it('swallows registration failure', async () => {
    const container = fakeContainer(undefined)
    container.register.mockRejectedValue(new Error('blocked'))
    await expect(registerServiceWorker()).resolves.toBeUndefined()
  })
})

describe('applyWaitingWorker', () => {
  it('returns false without support or without a waiting worker', async () => {
    await expect(applyWaitingWorker(() => true)).resolves.toBe(false)
    fakeContainer({ waiting: null })
    await expect(applyWaitingWorker(() => true)).resolves.toBe(false)
  })

  it('activates the waiting worker and reloads when it takes control (if allowed)', async () => {
    const waiting = { postMessage: vi.fn() }
    const container = fakeContainer({ waiting })
    const reload = vi.fn()
    await expect(applyWaitingWorker(() => true, reload)).resolves.toBe(true)
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(reload).not.toHaveBeenCalled()
    container.emit('controllerchange')
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does not reload when canReload is false', async () => {
    const container = fakeContainer({ waiting: { postMessage: vi.fn() } })
    const reload = vi.fn()
    await applyWaitingWorker(() => false, reload)
    container.emit('controllerchange')
    expect(reload).not.toHaveBeenCalled()
  })
})
