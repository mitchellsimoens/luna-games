// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { count, lostShare, run, wealthy } from '../../../../tests/packs/run'
import { standAside } from '../../../../tests/packs/standAside'
import { saveFile, type SavedGame } from '../../../../tests/saves/files'
import { parseWorld, soak, TICKS_PER_SECOND, type World } from '../../../engines/business-sim/headless'
import { cornerCafeInput, loadCornerCafe, samplePlan } from './pack'

const pack = loadCornerCafe()
const MINUTE = 60 * TICKS_PER_SECOND

describe('enough helpers', () => {
  it('a second barista and a second waitress can be hired, also in a save that already has one', () => {
    const { world } = JSON.parse(readFileSync(saveFile(pack.id, 't16800'), 'utf8')) as SavedGame
    const staff = (w: World) => ['barista', 'server'].map((role) => w.actors.filter((a) => a.role === role).length)
    const from = parseWorld({ ...world, wallet: 5000 }, pack)
    expect(staff(from)).toEqual([1, 1])
    expect(staff(run({ p: pack, from, ticks: 20, buy: ['barista', 'server'] }))).toEqual([2, 2])
  })

  it('with everything open and everyone hired, fewer than 25% of customers are lost while the player stands still', () => {
    const p = wealthy(cornerCafeInput)
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8]
    const start = seeds.map((seed) => {
      const w = soak(p, { seed, ticks: 5 * MINUTE, policy: { shoppingList: samplePlan, works: true } })
      expect(w.counters.bought).toBe(samplePlan.length)
      return standAside(p, w)
    })
    const end = start.map((from, i) => run({ p, from, seed: seeds[i], ticks: 10 * MINUTE, works: false }))
    end.forEach((w, i) => expect(count(w, 'visits.done.driver'), `seed ${seeds[i]}`).toBeGreaterThan(count(start[i], 'visits.done.driver')))
    // Busier on purpose: helpers alone no longer keep up, so the player is wanted.
    expect(lostShare(start, end)).toBeLessThan(0.25)
  }, 60_000)
})
