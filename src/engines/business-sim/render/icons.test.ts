import type { SpriteMaterial } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IconSet } from './icons'

/** A page whose font arrives, or fails to, when the test says so. */
function fontsThat(loaded: boolean) {
  const { promise, resolve, reject } = Promise.withResolvers<FontFace[]>()
  const load = vi.fn(() => promise)
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load, check: () => loaded } })
  return { load, arrive: () => resolve([]), fail: () => reject(new Error('offline')) }
}
const settle = () => new Promise((done) => setTimeout(done))

describe('words on signs', () => {
  const written: string[] = []
  const wiped = vi.fn()
  const pen = new Proxy({} as Record<string, unknown>, {
    get: (own, key: string) => {
      if (key === 'fillText') return (text: string) => written.push(text)
      if (key === 'clearRect') return wiped
      if (key === 'measureText') return () => ({ width: 10 })
      return own[key] ?? (() => {})
    },
  })
  const noPen = HTMLCanvasElement.prototype.getContext
  const map = (s: { material: SpriteMaterial }) => s.material.map!

  beforeEach(() => {
    written.length = 0
    wiped.mockClear()
    HTMLCanvasElement.prototype.getContext = (() => pen) as unknown as typeof noPen
  })
  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = noPen
    Reflect.deleteProperty(document, 'fonts')
  })

  it('are drawn at once, and again on the same texture when the font arrives', async () => {
    const font = fontsThat(false)
    const icons = new IconSet()
    const sign = icons.board('A', 'Annex', 'c 40')
    const texture = map(sign)
    const { version } = texture
    expect(written).toEqual(['Annex', 'A c 40'])
    font.arrive()
    await settle()
    expect(written).toEqual(['Annex', 'A c 40', 'Annex', 'A c 40'])
    expect(wiped).toHaveBeenCalledOnce()
    expect(map(sign)).toBe(texture)
    expect(texture.version).toBe(version + 1)
    expect(icons.board('A', 'Annex', 'c 40').material).toBe(sign.material)
  })
  it('keep the spare font when theirs never loads', async () => {
    const font = fontsThat(false)
    const sign = new IconSet().board('A', 'Annex', 'c 40')
    const { version } = map(sign)
    font.fail()
    await settle()
    expect(written).toHaveLength(2)
    expect(map(sign).version).toBe(version)
  })
  it('are drawn once when the font is there already, or the browser cannot say', async () => {
    const font = fontsThat(true)
    new IconSet().board('A', 'Annex', 'c 40')
    Reflect.deleteProperty(document, 'fonts')
    new IconSet().board('A', 'Annex', 'c 40')
    font.arrive()
    await settle()
    expect(font.load).not.toHaveBeenCalled()
    expect(written).toHaveLength(4)
  })
  it('are left alone once the game is closed', async () => {
    const font = fontsThat(false)
    const icons = new IconSet()
    const texture = map(icons.board('A', 'Annex', 'c 40'))
    const { version } = texture
    icons.dispose()
    font.arrive()
    await settle()
    expect(written).toHaveLength(2)
    expect(texture.version).toBe(version)
  })
})
