import { describe, expect, it } from 'vitest'
import { towerPace } from './towerPace'

interface Wanted {
  /** Whether a full house must lose more than a calm time. */
  harderInARush: boolean
}

/** How hectic the hotel is with this many floors, everything on them bought. */
export function describeTowerPace(floors: number, { harderInARush }: Wanted): void {
  describe(`a hotel of ${floors} floors`, () => {
    it('is full and hectic, and needs her', () => {
      const { calm, rush, idle, rooms } = towerPace(floors)
      expect(calm, 'lost when calm, working').toBeGreaterThanOrEqual(1)
      expect(calm, 'lost when calm, working').toBeLessThanOrEqual(10)
      expect(rush, 'lost in a rush, working').toBeLessThanOrEqual(15)
      if (harderInARush) expect(rush, 'a rush is harder').toBeGreaterThan(calm)
      expect(idle - rush, 'standing still loses this many points more').toBeGreaterThanOrEqual(5)
      expect(idle, 'lost in a rush, standing still').toBeLessThanOrEqual(30)
      expect(rooms, 'rooms in use or being cleaned').toBeGreaterThanOrEqual(70)
    }, 600_000)
  })
}
