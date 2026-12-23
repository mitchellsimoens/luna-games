import type { Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import type { PropModel } from '../../../engines/business-sim'
import { loadCornerCafe } from '../pack/pack'
import { sceneKit } from './kit'

type Slot = 'free' | 'inUse' | 'blocked'
type Option = { id: string; colors: readonly string[] }

const { parts } = loadCornerCafe().decorating!
const optionsOf = (id: string): Option[] => parts.find((p) => p.id === id)!.options

const painted = (prop: string, option: Option | undefined, w: number, h: number): PropModel =>
  sceneKit.props[prop]({ w, h }, option && { option: option.id, colors: option.colors })

const show = (model: PropModel, slots: Slot[] = ['free'], items: string[] = [], stock: Record<string, number> = {}): void =>
  model.update?.({ id: 'prop', unlocked: true, slots, stock }, items)

/** The corners of every triangle drawn right now. */
function drawn({ object }: PropModel): { x: number; y: number; z: number; key: string }[] {
  const { geometry } = object as Mesh
  const { position, color } = geometry.attributes
  const index = geometry.index!
  const count = Math.min(index.count, geometry.drawRange.count)
  return Array.from({ length: count }, (_, i) => {
    const v = index.getX(i)
    const [x, y, z] = [position.getX(v), position.getY(v), position.getZ(v)]
    return { x, y, z, key: [x, y, z, color.getX(v), color.getY(v), color.getZ(v)].map((n) => n.toFixed(3)).join() }
  })
}

const picture = (model: PropModel): string => drawn(model).map((v) => v.key).join('|')
const topAt = (model: PropModel, inside: (v: { x: number; z: number }) => boolean): number =>
  Math.max(...drawn(model).filter(inside).map((v) => v.y))

describe.each([
  { part: 'tables', prop: 'table', w: 1, h: 1, tall: 1.3 },
  { part: 'counter', prop: 'counter', w: 2, h: 1, tall: 1.05 },
  { part: 'counter', prop: 'shelf', w: 3, h: 1, tall: 0.95 },
  { part: 'rug', prop: 'rug', w: 3, h: 3, tall: 0.05 },
  { part: 'display', prop: 'bakeryCounter', w: 2, h: 1, tall: 1.5 },
])('the looks of a $prop', ({ part, prop, w, h, tall }) => {
  const options = optionsOf(part)
  const stock = { coffee: 4, cocoa: 4 }
  const made = (option: Option | undefined) => {
    const model = painted(prop, option, w, h)
    show(model, ['free'], [], stock)
    return model
  }

  it('draws each choice differently, as one mesh', () => {
    const models = options.map(made)
    expect(new Set(models.map(picture)).size).toBe(options.length)
    for (const { object } of models) {
      expect((object as Mesh).isMesh).toBe(true)
      expect(object.children).toEqual([])
    }
  })

  it('keeps the look of today when nothing is chosen', () => {
    expect(picture(made(options[0]))).toBe(picture(made(undefined)))
  })

  it.each(options.slice(1))('takes the colours chosen for $id', (option) => {
    expect(picture(made({ ...option, colors: ['#123456', '#654321'] }))).not.toBe(picture(made(option)))
  })

  it.each(options)('keeps $id about its own size', (option) => {
    for (const v of drawn(made(option))) {
      expect(Math.abs(v.x)).toBeLessThan(prop === 'table' ? 1.4 : w / 2 + 0.06)
      expect(Math.abs(v.z)).toBeLessThan(prop === 'table' ? 0.6 : h / 2)
      expect(v.y).toBeLessThan(tall)
    }
  })
})

describe.each(optionsOf('tables'))('the $id table', (option) => {
  const table = painted('table', option, 1, 1)
  const shown = (slots: Slot[], items: string[] = []) => {
    show(table, slots, items)
    return picture(table)
  }

  it('tells clean, occupied and used apart, and can be clean again', () => {
    const clean = shown(['free'])
    // Somebody waiting for their drink still has the vase, as ever.
    const states = [clean, shown(['blocked']), shown(['inUse'], ['coffee']), shown(['inUse'], ['cocoa'])]
    expect(new Set(states).size).toBe(states.length)
    expect(shown(['free'])).toBe(clean)
  })

  it('has a flat top where the cup goes, at the same height as ever', () => {
    show(table, ['free'])
    // Around the middle, where the vase does not reach.
    const off = (v: { x: number; z: number }) => Math.hypot(v.x, v.z)
    expect(topAt(table, (v) => off(v) > 0.12 && off(v) < 0.7)).toBeCloseTo(0.57, 2)
  })

  it('keeps both seats low enough to sit on', () => {
    show(table, ['inUse'])
    for (const side of [-1, 1]) expect(topAt(table, (v) => Math.abs(v.x - side * 0.98) < 0.1 && Math.abs(v.z) < 0.1)).toBeLessThan(0.37)
  })
})

describe.each(optionsOf('counter'))('the $id shelf', (option) => {
  it('still shows the drinks waiting on it', () => {
    const shelf = painted('shelf', option, 3, 1)
    const count = (stock: Record<string, number>) => {
      show(shelf, ['free'], [], stock)
      return drawn(shelf).length
    }
    expect(count({ coffee: 4 })).toBeGreaterThan(count({ coffee: 1 }))
    expect(count({ cocoa: 2 })).toBeGreaterThan(count({}))
  })
})
