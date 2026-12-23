import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkInvariants, createSim, nextCommands, parseWorld, type Pack } from '../../src/engines/business-sim/headless'
import { SAVE_NAMES, saveFile, type SavedGame } from './files'

/** Ten minutes of play. */
const PLAY_TICKS = 12_000

/** Every recorded save must still load, keep its place in each visit, and play on. */
export function describeSaves(pack: Pack): void {
  describe(`${pack.id} saves recorded from the live game`, () => {
    it.each(SAVE_NAMES)('%s still loads and plays on', (name) => {
      const saved = JSON.parse(readFileSync(saveFile(pack.id, name), 'utf8')) as SavedGame
      const world = parseWorld(saved.world, pack)
      expect(world.wallet).toBe(saved.world.wallet)
      // Places in the save stay as they were, and everything built since is still for sale.
      const known = saved.world.facilities.length
      expect(world.facilities.slice(0, known)).toEqual(saved.world.facilities)
      for (const f of world.facilities.slice(known)) expect(f.unlocked, f.id).toBe(pack.facilities.find((d) => d.id === f.id)!.unlocked)
      // Stages may only be added after the ones a save already counts through.
      for (const [id, stages] of Object.entries(saved.stages)) {
        const now = pack.archetypes.find((a) => a.id === id)!.stages
        expect(now.slice(0, stages.length).map((s) => s.id)).toEqual(stages)
      }

      const sim = createSim(pack, world.seed, world)
      for (let i = 0; i < PLAY_TICKS; i++) {
        for (const c of nextCommands(sim.snapshot(), pack, { shoppingList: [], works: true })) sim.enqueue(c)
        sim.step()
        const broken = checkInvariants(sim.snapshot(), pack)
        // Asserting only on failure keeps thousands of ticks quick.
        if (broken.length > 0) expect(broken, `tick ${sim.snapshot().tick}`).toEqual([])
      }
      const still = new Set(sim.snapshot().visits.map((v) => v.id))
      expect(saved.world.visits.filter((v) => still.has(v.id))).toEqual([])
    }, 30_000)
  })
}
