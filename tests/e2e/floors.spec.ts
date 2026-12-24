import { expect, test, type Page } from '@playwright/test'
import { run, wealthy } from '../packs/run'
import { placePlayer } from '../packs/standAside'
import { floorOrder } from '../../src/games/harbor-house/pack/floorShop'
import { harborHouseInput } from '../../src/games/harbor-house/pack/pack'
import type { World } from '../../src/engines/business-sim/headless'
import { hotel, look, openGame, openSaved, storageFor } from './business'
import { pickProfile } from './helpers'

/** The hotel's upper floors, on every project: pick one, ride up, find it again after a reload. */

test.beforeEach(() => test.setTimeout(120_000))

const ELEVATOR = { x: 4, y: 5 }
const TWO_WINGS = 2
const chip = (page: Page) => page.locator('.biz-level-chip')

/** A hotel played for real, with these upgrades. The player stands at the elevator, where no job is on offer. */
function hotelWith(floors: number, ticks: number): World {
  const rich = wealthy(harborHouseInput)
  const p = { ...rich, currency: { ...rich.currency, initial: 900_000 } }
  const more = Array.from({ length: floors - 1 }, (_, i) => floorOrder(i + 2)).flat()
  return { ...placePlayer(run({ p, ticks, buy: [...hotel.plan, ...more] }), ELEVATOR), wallet: 5000 }
}

async function ride(page: Page, floor: string): Promise<void> {
  await page.getByRole('button', { name: `Go to ${floor}` }).click()
  await expect(chip(page)).toContainText(floor, { timeout: 15_000 })
}

test('a new floor gets the shape and style she picks, and she can ride up, reload there and ride down', async ({ page }, info) => {
  await openSaved(page, hotel, storageFor(hotel, hotelWith(1, 2400)))
  await expect(chip(page)).toContainText('Floor 1')
  await page.getByRole('button', { name: /^Upgrades/ }).click()
  await page.getByRole('button', { name: /Floor 2/ }).click()
  await page.getByRole('radio', { name: 'Two wings' }).check()
  await page.getByRole('radio', { name: 'Seaside' }).check()
  await page.screenshot({ path: info.outputPath('pick.png') })
  await page.getByRole('button', { name: /^Buy Floor 2 for/ }).click()
  const close = page.getByRole('button', { name: 'Close' })
  if (await close.isVisible()) await close.click()

  await ride(page, 'Floor 2')
  await page.screenshot({ path: info.outputPath('upstairs.png') })
  const world = await look(page, hotel)
  expect(world.zones).toContain('floor2')
  expect(world.counters['plan.floor2']).toBe(TWO_WINGS)
  expect(world.wallet).toBeLessThan(5000)

  await page.reload()
  await pickProfile(page, 'Luna')
  await openGame(page, hotel, 'Continue')
  await expect(chip(page)).toContainText('Floor 2')
  await page.getByRole('button', { name: /Decorate/ }).click()
  await expect(page.getByRole('dialog', { name: /Decorate/ }).getByText(/^Room 20\d$/)).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await ride(page, 'Floor 1')
})

test('a hotel of ten floors opens, and the elevator goes to the top', async ({ page }, info) => {
  await openSaved(page, hotel, storageFor(hotel, hotelWith(10, 6000)))
  await ride(page, 'Floor 10')
  await page.screenshot({ path: info.outputPath('top.png') })
  expect((await look(page, hotel)).zones.filter((z) => z.startsWith('floor'))).toHaveLength(9)
})
