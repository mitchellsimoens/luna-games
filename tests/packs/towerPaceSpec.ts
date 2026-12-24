import { describe, expect, it } from 'vitest'
import { towerPace } from './towerPace'

/**
 * How hectic the hotel is with this many floors, everything on them bought. `fullness` is the least
 * share of rooms in use, in percent, and `atLeast` how many points more somebody loses who stands still.
 */
export function describeTowerPace(floors: number, { fullness = 70, atLeast = 5 } = {}): void {
  describe(`a hotel of ${floors} floors`, () => {
    it('is full and hectic, and needs her', () => {
      const { calm, rush, idle, rooms, bells } = towerPace(floors)
      expect(calm, 'lost when calm, working').toBeLessThanOrEqual(10)
      expect(rush, 'lost in a rush, working').toBeLessThanOrEqual(15)
      expect(idle - rush, 'standing still loses this many points more').toBeGreaterThanOrEqual(atLeast)
      expect(idle, 'lost in a rush, standing still').toBeLessThanOrEqual(30)
      expect(rooms, 'rooms in use or being cleaned').toBeGreaterThanOrEqual(fullness)
      // She must have time for everything else: rooms, money, decorating.
      expect(bells, 'her time spent answering bells').toBeLessThanOrEqual(45)
    }, 600_000)
  })
}
