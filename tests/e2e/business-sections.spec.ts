import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { World } from '../../src/engines/business-sim/headless'
import { count } from '../packs/run'
import { placePlayer } from '../packs/standAside'
import { saveFile, type SavedGame } from '../saves/files'
import {
  buy, cafe, goWhenReady, hotel, look, lookUntil, openSaved, playerOf, playerTile, readSave, saveKey, savedUntil, storageFor, stride, walkTo, type Game,
} from './business'
import { busyCafe, busyHotel, cafeReadyForCars, hotelReadyToGrow, hotelWithHungryGuest, hotelWithSpareSheets, isEating } from './businessSaves'
import { onlyChromium } from './helpers'

/** Buildings that grow, on every project: a phone and a tablet in WebKit, and a desktop in Chromium. */

const open = (page: Page, game: Game, world: World) => openSaved(page, game, storageFor(game, world))
const paidBy = (w: World, visitId: string, reason: string) =>
  w.ledger.filter((e) => e.id.startsWith(`pay:${visitId}:`) && e.reason === reason)

const TEST_TIME = 120_000
test.beforeEach(() => test.setTimeout(TEST_TIME))

test('stopping at the hamper puts the extra sheets back', async ({ page }) => {
  await open(page, hotel, hotelWithSpareSheets())
  expect(playerOf(await look(page, hotel)).carry, 'before walking to the hamper').toEqual({ linen: 2 })
  // Starts before the walk so the message cannot come and go unseen. The walk may take as long as the test has.
  const told = expect(page.getByText('You put back: clean sheets')).toBeAttached({ timeout: TEST_TIME })
  await walkTo(page, hotel, hotel.pack.facilities.find((f) => f.id === 'hamper')!.work)
  await told
  const after = await look(page, hotel)
  expect(playerOf(after).carry).toEqual({})
  expect(count(after, 'putBack')).toBe(2)
})

test('the garden wing is a wall until it is bought, and then the player walks in', async ({ page }) => {
  await open(page, hotel, placePlayer(hotelReadyToGrow(), { x: 9, y: 6 }))
  await walkTo(page, hotel, { x: 11, y: 6 })
  await stride(page, 'x', 1, 1200)
  expect(playerTile(await look(page, hotel)), 'pushing against the wall').toEqual({ x: 12, y: 6 })
  await buy(page, 'Garden wing')
  const inside = await walkTo(page, hotel, { x: 14, y: 6 })
  expect(inside.zones).toEqual(['wing'])
  expect(playerTile(inside)).toEqual({ x: 14, y: 6 })
})

test('buys the garden wing, then does a job inside it', async ({ page }) => {
  const start = hotelReadyToGrow()
  await open(page, hotel, start)
  await page.getByRole('button', { name: /^Upgrades/ }).click()
  const build = page.getByRole('list', { name: 'Build' })
  await build.getByRole('button', { name: /^Buy Garden wing/ }).click()
  await expect(build.getByText('✓ Yours')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await goWhenReady(page, 'Go: Clean the room (Room 4)', 20_000)
  // The game saves itself every ten seconds. Pausing to look would only hold the player up.
  await expect(async () => {
    const save = await readSave(page, saveKey(hotel))
    expect(save.zones).toEqual(['wing'])
    expect(save.tasks.some((t) => t.facilityId === 'room4')).toBe(false)
    expect(save.counters['task.cleanRoom']).toBeGreaterThan(start.counters['task.cleanRoom'])
  }).toPass({ timeout: 40_000, intervals: [500] })
})

test('a hotel guest is served a meal in the restaurant', async ({ page }, testInfo) => {
  const { world, visitId, dish, table } = hotelWithHungryGuest()
  await open(page, hotel, world)
  await goWhenReady(page, `Go: Cook ${dish} (Stove)`, 10_000)
  await goWhenReady(page, `Go: Bring ${dish} (${table})`, 30_000)
  await lookUntil(page, hotel, 'the guest is eating', (w) => isEating(w, visitId), 30_000)
  await page.screenshot({ path: testInfo.outputPath('meal.png') })
  // The money stays on the table until she takes it, and is hers to spend once it is in the register.
  const held = (w: World) => (w.counters.purse ?? 0) + Object.entries(w.counters).reduce((n, [key, k]) => n + (key.startsWith('pile.') ? k : 0), 0)
  const eating = await readSave(page, saveKey(hotel))
  const paid = await savedUntil(page, hotel, 'the money for the meal is left', (w) => !isEating(w, visitId) && held(w) > held(eating), 40_000)
  expect(count(paid, 'visits.leftEarly')).toBe(count(world, 'visits.leftEarly'))
  // The player is still at the table, so they clear it without being told.
  await savedUntil(page, hotel, 'the table is cleared', (w) => count(w, 'task.clearTable') > count(world, 'task.clearTable'), 20_000)
  await savedUntil(page, hotel, 'the guest has gone home', (w) => !w.visits.some((v) => v.id === visitId), 40_000)
  const full = await savedUntil(page, hotel, 'the money is picked up', (w) => (w.counters.purse ?? 0) > 0, 20_000)
  await walkTo(page, hotel, hotel.pack.facilities.find((f) => f.id === 'register')!.work)
  const banked = await savedUntil(page, hotel, 'the purse is emptied into the register', (w) => !w.counters.purse, 20_000)
  expect(banked.wallet).toBeGreaterThanOrEqual(full.wallet + full.counters.purse)
})

test('the drive-thru is bought, and a car is served at the window and drives off', async ({ page }, testInfo) => {
  await open(page, cafe, cafeReadyForCars())
  await buy(page, 'Drive-thru')
  await walkTo(page, cafe, { x: 17, y: 3 })
  const car = (w: World) => w.visits.find((v) => v.archetype === 'driver' && v.slot?.facilityId === 'window')
  const served = car(await lookUntil(page, cafe, 'a car is at the window', (w) => car(w) !== undefined, 40_000))!
  await page.screenshot({ path: testInfo.outputPath('car.png') })
  const paid = await savedUntil(page, cafe, 'the driver has paid', (w) => paidBy(w, served.id, 'Drive-thru drink').length > 0, 60_000)
  expect(paidBy(paid, served.id, 'Drive-thru drink')).toHaveLength(1)
  const gone = await savedUntil(page, cafe, 'the car has driven off', (w) => !w.visits.some((v) => v.id === served.id), 30_000)
  expect(count(gone, 'visits.done.driver')).toBeGreaterThanOrEqual(1)
})

/** The section each recorded save can open next, what it must get first, and a tile inside it. */
const GROWN = [
  { game: hotel, first: [], label: 'Restaurant', section: 'restaurant', inside: { x: 10, y: 9 } },
  // The bakery: the dining room now takes too long to earn in a browser test.
  { game: cafe, first: [], label: 'Bakery', section: 'bakery', inside: { x: 8, y: 13 } },
]

for (const { game, first, label, section, inside } of GROWN)
  test(`${game.title}: a save from the live game opens with everything in it, and can grow`, async ({ page }) => {
    // A save may have to earn the last coins.
    test.setTimeout(TEST_TIME * 2)
    const { world: saved } = JSON.parse(readFileSync(saveFile(game.id, 't16800'), 'utf8')) as SavedGame
    await open(page, game, saved)
    const opened = await look(page, game)
    // Everything earned since is in the ledger, so what is left must be the coins that were saved.
    const since = opened.ledger.filter((e) => !saved.ledger.some((old) => old.id === e.id))
    expect(opened.wallet - since.reduce((n, e) => n + e.amount, 0)).toBe(saved.wallet)
    await expect(page.locator('.biz-coins')).toContainText(`${opened.wallet} coins`)
    expect(opened.levels).toEqual(saved.levels)
    expect(opened.zones).toEqual(saved.zones)
    expect(opened.goalsDone).toEqual(expect.arrayContaining(saved.goalsDone))
    for (const [counter, n] of Object.entries(saved.counters)) expect(count(opened, counter), counter).toBeGreaterThanOrEqual(n)
    for (const a of saved.actors.filter((x) => x.kind === 'worker')) expect(opened.actors).toContainEqual(expect.objectContaining({ id: a.id, role: a.role }))

    for (const helper of first) await buy(page, helper)
    const price = game.pack.upgrades.find((u) => u.label === label)!.costs[0]
    await savedUntil(page, game, `${price} coins`, (w) => w.wallet >= price, TEST_TIME)
    await buy(page, label)
    const now = await walkTo(page, game, inside)
    expect(now.zones).toEqual([...saved.zones, section])
    expect(playerTile(now)).toEqual(inside)
  })

/** Counts what the page really draws, shadows included, in every animation frame. */
async function countDrawCalls(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen = Object.assign(window, { drawCalls: 0 })
    const gl = WebGL2RenderingContext.prototype
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'] as const) {
      const real = gl[name] as (...args: unknown[]) => void
      Object.assign(gl, { [name](this: unknown, ...args: unknown[]) { seen.drawCalls++; real.apply(this, args) } })
    }
  })
}
const mostDrawCalls = (page: Page, frames: number) =>
  page.evaluate(async (n) => {
    const seen = window as unknown as { drawCalls: number }
    const nextFrame = () => new Promise((done) => requestAnimationFrame(done))
    await nextFrame()
    let most = 0
    for (let i = 0; i < n; i++) {
      seen.drawCalls = 0
      await nextFrame()
      most = Math.max(most, seen.drawCalls)
    }
    return most
  }, frames)

/** The full café is really on the screen, not a new one. One or two people may have left since. */
function expectBusy(now: World, saved: World): void {
  expect(now.tick).toBeGreaterThanOrEqual(saved.tick)
  expect(now.levels, 'everything is bought').toEqual(Object.fromEntries(cafe.pack.upgrades.map((u) => [u.id, u.costs.length])))
  expect([...now.zones].sort(), 'every section is open').toEqual(cafe.pack.map.sections.map((s) => s.id).sort())
  const cars = now.visits.filter((v) => v.archetype === 'driver').length
  expect(cars, 'cars').toBeGreaterThanOrEqual(3)
  expect(now.visits.length - cars, 'people').toBeGreaterThanOrEqual(10)
}

for (const [place, tile] of [['counter', { x: 6, y: 3 }], ['dining room', { x: 16, y: 8 }], ['drive-thru', { x: 17, y: 3 }]] as const)
  test(`the full café with everything open draws in under 200 calls, seen from the ${place}`, async ({ page }, testInfo) => {
    test.skip(!onlyChromium(testInfo), 'The number of draw calls does not depend on the browser; the widest view has the most.')
    await page.setViewportSize({ width: 1440, height: 900 })
    await countDrawCalls(page)
    const saved = busyCafe(tile)
    await open(page, cafe, saved)
    expectBusy(await look(page, cafe), saved)
    const most = await mostDrawCalls(page, 150)
    testInfo.annotations.push({ type: 'draw calls', description: String(most) })
    await page.screenshot({ path: testInfo.outputPath('busy.png') })
    expect(most, 'the counting works').toBeGreaterThan(30)
    expect(most).toBeLessThan(200)
  })

test('the full hotel with every bathroom and money everywhere draws in under 200 calls', async ({ page }, testInfo) => {
  test.skip(!onlyChromium(testInfo), 'The number of draw calls does not depend on the browser; the widest view has the most.')
  await page.setViewportSize({ width: 1440, height: 900 })
  await countDrawCalls(page)
  await open(page, hotel, busyHotel())
  const most = await mostDrawCalls(page, 150)
  testInfo.annotations.push({ type: 'draw calls', description: String(most) })
  await page.screenshot({ path: testInfo.outputPath('busy-hotel.png') })
  expect(most, 'the counting works').toBeGreaterThan(30)
  expect(most).toBeLessThan(200)
})

const OUTSIDE = [['the front garden and drive', { x: 4, y: 16 }], ['the pool', { x: 20, y: 17 }]] as const

for (const [where, tile] of OUTSIDE)
  test(`the full hotel with everything outside, seen from ${where}, draws in under 200 calls`, async ({ page }, testInfo) => {
    test.skip(!onlyChromium(testInfo), 'The number of draw calls does not depend on the browser; the widest view has the most.')
    await page.setViewportSize({ width: 1440, height: 900 })
    await countDrawCalls(page)
    const world = busyHotel()
    expect(world.zones, 'everything outside in the prepared save').toEqual(expect.arrayContaining(['garden', 'pool', 'entrance']))
    await open(page, hotel, placePlayer(world, tile))
    const most = await mostDrawCalls(page, 150)
    testInfo.annotations.push({ type: 'draw calls', description: String(most) })
    await page.screenshot({ path: testInfo.outputPath('outside.png') })
    expect(most, 'the counting works').toBeGreaterThan(30)
    expect(most).toBeLessThan(200)
  })
