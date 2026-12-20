import { applyWaitingWorker, isUpdateWaiting, registerServiceWorker, resetPwaStateForTests } from './registerSW'

type Listener = () => void

function fakeWorker(state: string) {
  const listeners: Record<string, Listener[]> = {}
  return {
    state,
    postMessage: vi.fn(),
    addEventListener: (type: string, fn: Listener) => (listeners[type] ??= []).push(fn),
    emit: (type: string) => listeners[type]?.forEach((fn) => fn()),
  }
}

function fakeRegistration(waiting: ReturnType<typeof fakeWorker> | null = null) {
  const listeners: Record<string, Listener[]> = {}
  const reg = {
    waiting,
    installing: null as ReturnType<typeof fakeWorker> | null,
    addEventListener: (type: string, fn: Listener) => (listeners[type] ??= []).push(fn),
    emit: (type: string) => listeners[type]?.forEach((fn) => fn()),
  }
  return reg
}

function stubContainer(reg: ReturnType<typeof fakeRegistration> | undefined, controller: unknown = {}) {
  const listeners: Record<string, Listener[]> = {}
  const container = {
    controller,
    register: vi.fn().mockResolvedValue(reg),
    getRegistration: vi.fn().mockResolvedValue(reg),
    addEventListener: (type: string, fn: Listener) => (listeners[type] ??= []).push(fn),
    emit: (type: string) => listeners[type]?.forEach((fn) => fn()),
  }
  Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true })
  return container
}

const reload = vi.fn()

beforeEach(() => {
  resetPwaStateForTests()
  reload.mockClear()
  vi.stubGlobal('location', { ...window.location, reload })
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('registerServiceWorker', () => {
  it('does nothing when service workers are unsupported', async () => {
    await expect(registerServiceWorker()).resolves.toBeUndefined()
  })

  it('registers /sw.js', async () => {
    const container = stubContainer(fakeRegistration())
    await registerServiceWorker()
    expect(container.register).toHaveBeenCalledWith('/sw.js')
  })

  it('records a flag (and never reloads) when a new worker finishes installing', async () => {
    const reg = fakeRegistration()
    stubContainer(reg)
    await registerServiceWorker()
    const next = fakeWorker('installing')
    reg.installing = next
    reg.emit('updatefound')
    expect(isUpdateWaiting()).toBe(false)
    next.state = 'installed'
    next.emit('statechange')
    expect(isUpdateWaiting()).toBe(true)
    expect(reload).not.toHaveBeenCalled()
    expect(next.postMessage).not.toHaveBeenCalled()
  })

  it('does not flag the very first install (no controller yet)', async () => {
    const reg = fakeRegistration()
    stubContainer(reg, null)
    await registerServiceWorker()
    const first = fakeWorker('installing')
    reg.installing = first
    reg.emit('updatefound')
    first.state = 'installed'
    first.emit('statechange')
    expect(isUpdateWaiting()).toBe(false)
  })

  it('swallows registration failure', async () => {
    const container = stubContainer(undefined)
    container.register.mockRejectedValue(new Error('blocked'))
    await expect(registerServiceWorker()).resolves.toBeUndefined()
  })
})

describe('applyWaitingWorker (app launch)', () => {
  it('returns false when nothing is waiting', async () => {
    stubContainer(fakeRegistration())
    await expect(applyWaitingWorker()).resolves.toBe(false)
  })

  it('returns false without service worker support', async () => {
    await expect(applyWaitingWorker()).resolves.toBe(false)
  })

  it('activates the waiting worker and reloads once it takes control', async () => {
    const waiting = fakeWorker('installed')
    const container = stubContainer(fakeRegistration(waiting))
    await expect(applyWaitingWorker()).resolves.toBe(true)
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(reload).not.toHaveBeenCalled()
    container.emit('controllerchange')
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
