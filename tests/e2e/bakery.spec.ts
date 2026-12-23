import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import type { World } from '../../src/engines/business-sim/headless'
import { count } from '../packs/run'
import { buy, cafe, openGame, openSaved, savedBeforeBakery, savedUntil, storageFor, walkTo } from './business'
import { cafeInRush, cafeWithBoxOrder } from './businessSaves'
import { pickProfile } from './helpers'

/** The bakery: bought, a box ordered, iced, packed and paid, on every project. */

test.beforeEach(() => test.setTimeout(180_000))

const open = (page: Page, world: World) => openSaved(page, cafe, storageFor(cafe, world))

/** `SHOTS_DIR=…` keeps the pictures for somebody to look at. */
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env.SHOTS_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: dir ? join(dir, `${info.project.name}-${name}.png`) : info.outputPath(`${name}.png`) })
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Ice the treats' })

async function iceAndPack(page: Page, info: TestInfo): Promise<void> {
  await page.getByRole('button', { name: 'Smile for me' }).click()
  await shot(page, info, 'closeup-ice')
  const same = page.getByRole('button', { name: 'Same on all' })
  await same.click()
  await page.getByRole('button', { name: 'Box them!' }).click()
  const order = await page.getByRole('list', { name: 'The order' }).locator('li').allInnerTexts()
  await shot(page, info, 'closeup-box')
  for (const line of order) {
    const [n, word] = line.split(/\s+/).filter(Boolean)
    const kind = word.replace(/s$/, '')
    for (let i = 1; i <= Number(n); i++)
      await page.getByRole('button', { name: new RegExp(`^${kind} ${i},.*Put it in the box`, 'i') }).click()
  }
}

const paidForBox = (w: World) => w.ledger.filter((e) => e.reason === 'Box of treats')

test('buys the bakery from the shop and walks into it', async ({ page }, info) => {
  await open(page, savedBeforeBakery())
  await buy(page, 'Bakery')
  const inside = await walkTo(page, cafe, { x: 8, y: 13 })
  expect(inside.zones).toEqual(['bakery'])
  await page.waitForTimeout(2000) // The camera settles.
  await shot(page, info, 'bakery')
})

test('takes a box order with the button, ices it, packs it and is paid', async ({ page }, info) => {
  const world = cafeWithBoxOrder()
  await open(page, world)
  await shot(page, info, 'bakery-order')
  await page.getByRole('button', { name: 'Pack a box' }).click()
  await expect(dialog(page)).toBeVisible()
  await shot(page, info, 'closeup')
  await iceAndPack(page, info)
  const paid = await savedUntil(page, cafe, 'the box is paid for', (w) => paidForBox(w).length > paidForBox(world).length, 40_000)
  expect(count(paid, 'task.packBox')).toBe(count(world, 'task.packBox') + 1)
})

test('starts the job from the keyboard, and keeps the close-up across a reload', async ({ page }, info) => {
  const world = cafeWithBoxOrder()
  await open(page, world)
  await expect(page.getByRole('button', { name: 'Pack a box' })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toBeVisible()
  // Pausing saves; leaving the page does too.
  await page.reload()
  await pickProfile(page, 'Luna')
  await openGame(page, cafe, 'Continue')
  await expect(dialog(page)).toBeVisible()
  await iceAndPack(page, info)
  await savedUntil(page, cafe, 'the box is paid for', (w) => paidForBox(w).length > paidForBox(world).length, 40_000)
})

test('shows the rush with its banner', async ({ page }, info) => {
  await open(page, cafeInRush())
  await expect(page.getByText(/Morning rush/).first()).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(15_000) // Time for the crowd to come in.
  await shot(page, info, 'rush')
})
