import { expect, test, type Page } from '@playwright/test'
import { cafe, GAMES, hotel, look, openGame, openSaved, readSave, savedGame, saveKey, type Game } from './business'
import { pickProfile } from './helpers'

/** Decorating in both games, on every project: choose, buy, be refused, and find it all again after a reload. */

test.beforeEach(() => test.setTimeout(90_000))

const sheet = (page: Page) => page.getByRole('dialog', { name: /Decorate/ })
const swatch = (page: Page, name: string | RegExp) => sheet(page).getByRole('button', { name })

/** A place, one free thing and one with a price, by the words on the screen and the numbers in the save. */
const CHOICES = {
  [hotel.id]: { place: 'Room 1', key: 'room1', part: 'bed', tab: 'Bed', free: 'Cloud bed', freeIndex: 3, fancy: 'Race car', fancyIndex: 2, cost: 200 },
  [cafe.id]: { place: 'Café', key: 'cafe', part: 'tables', tab: 'Tables', free: 'Picnic', freeIndex: 1, fancy: 'Booth', fancyIndex: 4, cost: 150 },
}

async function openSheet(page: Page, place: string): Promise<void> {
  await page.getByRole('button', { name: /Decorate/ }).click()
  await expect(sheet(page)).toBeVisible()
  for (let i = 0; i < 12 && !(await sheet(page).getByText(place, { exact: true }).isVisible()); i++)
    await sheet(page).getByRole('button', { name: 'Next place' }).click()
  await expect(sheet(page).getByText(place, { exact: true })).toBeVisible()
}

const saved = (page: Page, game: Game) => readSave(page, saveKey(game))

for (const game of GAMES)
  test(`${game.title}: things are chosen and bought once, and are still there after a reload`, async ({ page }, info) => {
    const c = CHOICES[game.id]
    await openSaved(page, game, savedGame(game))
    await openSheet(page, c.place)
    await sheet(page).getByRole('tab', { name: c.tab }).click()
    await swatch(page, c.free).click()
    await expect(swatch(page, `${c.free}, chosen`)).toBeVisible()
    await swatch(page, new RegExp(`^${c.fancy}, ${c.cost} `)).click()
    await expect(swatch(page, `${c.fancy}, chosen`)).toBeVisible()
    // Going back to it later costs nothing.
    await swatch(page, c.free).click()
    await swatch(page, c.fancy).click()
    await expect(swatch(page, `${c.fancy}, chosen`)).toBeVisible()
    await page.screenshot({ path: info.outputPath(`${game.id}.png`) })
    await sheet(page).getByRole('button', { name: 'Close' }).click()
    const world = await look(page, game)
    expect(world.counters[`style.${c.key}.${c.part}`]).toBe(c.fancyIndex)
    const spent = world.ledger.filter((e) => e.amount === -c.cost)
    expect(spent, 'paid for once').toHaveLength(1)

    await page.reload()
    await pickProfile(page, 'Luna')
    await openGame(page, game, 'Continue')
    await openSheet(page, c.place)
    await sheet(page).getByRole('tab', { name: c.tab }).click()
    await expect(swatch(page, `${c.fancy}, chosen`)).toBeVisible()
    expect((await saved(page, game)).counters[`style.${c.key}.${c.part}`]).toBe(c.fancyIndex)
  })

test('a prize for a goal says which goal, and takes no coins', async ({ page }) => {
  await openSaved(page, hotel, savedGame(hotel))
  await openSheet(page, 'Room 1')
  await swatch(page, 'Pirate ship, locked').click()
  await expect(sheet(page).getByText('Finish this goal: Decorate 5 times')).toBeVisible()
  await sheet(page).getByRole('button', { name: 'Close' }).click()
  const world = await look(page, hotel)
  expect(world.counters['style.room1.bed']).toBeUndefined()
  expect(world.ledger.filter((e) => e.amount < 0)).toHaveLength(0)
})
