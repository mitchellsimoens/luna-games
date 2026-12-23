import { describe, expect, it } from 'vitest'
import { boxTray, copyDrawing, isPacked, missing, orderedTreats, smile, verdict, type Drawing } from './box'

const wants = { croissant: 3, donut: 1 }
const line: Drawing = [{ colour: '#f59ab5', points: [{ x: 1, y: 2 }] }]

describe('the order', () => {
  it('lists exactly the treats ordered', () => {
    expect(orderedTreats(wants).map((t) => t.key)).toEqual(['croissant-1', 'croissant-2', 'croissant-3', 'donut-1'])
  })
  it('adds one treat nobody asked for and one too many to the boxing tray', () => {
    const extras = boxTray(wants).filter((t) => !orderedTreats(wants).some((o) => o.key === t.key))
    expect(extras.map((t) => t.kind).sort()).toEqual(['croissant', 'muffin'])
    expect(new Set(boxTray(wants).map((t) => t.key)).size).toBe(6)
  })
  it('adds only one too many when every kind is ordered', () => {
    expect(boxTray({ croissant: 1, muffin: 1, donut: 1 })).toHaveLength(4)
  })
})

describe('the box', () => {
  it('knows what is still missing', () => {
    expect(missing(wants, ['croissant', 'donut'])).toEqual({ croissant: 2, donut: 0 })
    expect(isPacked(wants, ['croissant', 'donut'])).toBe(false)
    expect(isPacked(wants, ['croissant', 'donut', 'croissant', 'croissant'])).toBe(true)
  })
  it('says whether a treat fits', () => {
    expect(verdict(wants, [], 'croissant')).toBe('fits')
    expect(verdict(wants, [], 'muffin')).toBe('unwanted')
    expect(verdict(wants, ['donut'], 'donut')).toBe('full')
  })
})

describe('icing', () => {
  it('copies a drawing to the chosen treats without changing the originals', () => {
    const before = { 'donut-1': line }
    const after = copyDrawing(before, 'donut-1', ['croissant-1', 'croissant-2'])
    expect(after['croissant-2']).toEqual(line)
    expect(after['donut-1']).toBe(line)
    expect(before).toEqual({ 'donut-1': line })
  })
  it('draws a smile with two eyes and a mouth inside the treat', () => {
    for (const kind of ['croissant', 'muffin', 'donut']) {
      const strokes = smile(kind, '#fff', () => 0.5)
      expect(strokes.length).toBeGreaterThanOrEqual(3)
      for (const { x, y } of strokes.flatMap((s) => s.points)) {
        expect(x).toBeGreaterThan(5)
        expect(x).toBeLessThan(95)
        expect(y).toBeGreaterThan(10)
        expect(y).toBeLessThan(90)
      }
    }
  })
})
