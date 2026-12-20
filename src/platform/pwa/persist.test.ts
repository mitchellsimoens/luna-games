import { requestPersist } from './persist'

afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage')
})

function setStorage(value: unknown) {
  Object.defineProperty(navigator, 'storage', { value, configurable: true })
}

describe('requestPersist', () => {
  it('returns the browser answer', async () => {
    const persist = vi.fn().mockResolvedValue(true)
    setStorage({ persist })
    await expect(requestPersist()).resolves.toBe(true)
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('tolerates navigator.storage being undefined', async () => {
    setStorage(undefined)
    await expect(requestPersist()).resolves.toBe(false)
  })

  it('tolerates persist being missing', async () => {
    setStorage({})
    await expect(requestPersist()).resolves.toBe(false)
  })

  it('resolves false when persist rejects', async () => {
    setStorage({ persist: vi.fn().mockRejectedValue(new Error('no')) })
    await expect(requestPersist()).resolves.toBe(false)
  })
})
