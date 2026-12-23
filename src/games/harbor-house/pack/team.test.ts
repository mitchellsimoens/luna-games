// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { count, run, wealthy } from '../../../../tests/packs/run'
import { standAside } from '../../../../tests/packs/standAside'
import { saveFile, type SavedGame } from '../../../../tests/saves/files'
import { parseWorld, soak, TICKS_PER_SECOND, type World } from '../../../engines/business-sim/headless'
import { harborHouseInput, loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const MINUTE = 60 * TICKS_PER_SECOND

describe('enough helpers', () => {
  it('a second room helper can be hired, also in a save that already has one', () => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, 't7200'), 'utf8')) as SavedGame
    expect(world.levels.attendant).toBe(1)
    const helpers = (w: World) => w.actors.filter((a) => a.role === 'attendant').length
    const from = parseWorld({ ...world, wallet: 5000 }, pack)
    expect(helpers(from)).toBe(1)
    expect(helpers(run({ p: pack, from, ticks: 5, buy: ['attendant'] }))).toBe(2)
  })

  it('two room helpers share the cleaning, even in a small hotel', () => {
    const cleaned: Record<string, number> = {}
    run({
      p: wealthy(harborHouseInput), ticks: 10 * MINUTE, buy: ['room3', 'attendant', 'attendant'],
      onTick: (_, before, events) => {
        for (const e of events) {
          if (e.type !== 'taskDone' || e.defId !== 'cleanRoom') continue
          const owner = before.actors.find((a) => a.taskId === e.taskId)
          if (owner?.role === 'attendant') cleaned[owner.id] = (cleaned[owner.id] ?? 0) + 1
        }
      },
    })
    const [least, most] = Object.values(cleaned).sort((a, b) => a - b)
    expect(least).toBeGreaterThan(5)
    expect(most).toBeLessThanOrEqual(least * 1.5)
  })

  it('with everything open and everyone hired, fewer than 30% of guests are lost while the player stands still', () => {
    const p = wealthy(harborHouseInput)
    let [lost, done] = [0, 0]
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const start = soak(p, { seed, ticks: 10 * MINUTE, policy: { shoppingList: samplePlan, works: true } })
      expect(start.counters.bought).toBe(samplePlan.length)
      const end = run({ p, from: standAside(p, start), seed, ticks: 10 * MINUTE, works: false })
      lost += count(end, 'visits.lost') - count(start, 'visits.lost')
      done += count(end, 'visits.done') - count(start, 'visits.done')
    }
    expect(done).toBeGreaterThan(300)
    // The room helpers are slow on purpose: without the player, a full hotel falls behind.
    expect(lost / (lost + done)).toBeLessThan(0.3)
  }, 60_000)
})
