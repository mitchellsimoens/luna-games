import { expect, test } from '@playwright/test'
import { run, wealthy } from '../packs/run'
import { placePlayer } from '../packs/standAside'
import { harborHouseInput } from '../../src/games/harbor-house/pack/pack'
import type { World } from '../../src/engines/business-sim/headless'
import { hotel, openGame, openSaved, savedUntil, storageFor } from './business'
import { pickProfile } from './helpers'

/** The garden, the pool and the front drive, on every project. Each job is done by standing beside it. */

test.beforeEach(() => test.setTimeout(120_000))

const OUTSIDE_HELPERS = ['gardener', 'poolHelper', 'valet']
const count = (w: World, c: string) => w.counters[c] ?? 0
const workOf = (id: string) => hotel.pack.facilities.find((f) => f.id === id)!.work

/** A hotel with everything outside but its helpers, stopped at the moment `job` is waiting. */
function hotelWaitingFor(job: string): World {
  const p = wealthy(harborHouseInput)
  const buy = hotel.plan.filter((id) => !OUTSIDE_HELPERS.includes(id))
  // A garden is planted within minutes, so that job is looked for as soon as there is a garden.
  const built = run({ p, ticks: 1200, buy, until: (w) => job === 'plantFlowers' && w.zones.includes('garden') })
  // Nobody does the outside jobs while the player stands still.
  const world = run({ p, from: built, ticks: 12_000, works: false, until: (w) => w.tasks.some((t) => t.defId === job && !t.ownerId) })
  const task = world.tasks.find((t) => t.defId === job)
  expect(task, `a job "${job}" in the prepared save`).toBeDefined()
  return placePlayer(world, workOf(task!.facilityId))
}

for (const [job, name] of [['plantFlowers', 'plants a flower bed'], ['skimPool', 'skims the pool'], ['parkCar', 'parks a car']] as const)
  test(`she ${name} by standing beside it, and a reload keeps it`, async ({ page }, info) => {
    const world = hotelWaitingFor(job)
    const before = count(world, `task.${job}`)
    await openSaved(page, hotel, storageFor(hotel, world))
    await savedUntil(page, hotel, name, (w) => count(w, `task.${job}`) > before, 40_000)
    await page.screenshot({ path: info.outputPath(`${job}.png`) })
    await page.reload()
    await pickProfile(page, 'Luna')
    await openGame(page, hotel, 'Continue')
    const after = await savedUntil(page, hotel, 'the job is still done', (w) => count(w, `task.${job}`) > before, 20_000)
    expect(after.zones).toEqual(world.zones)
  })
