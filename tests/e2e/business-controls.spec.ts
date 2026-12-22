import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { SIZES, hotel, openGame, openSaved, playing, readSave, saveKey, savedGame } from './business'
import { CHROMIUM_ONLY_REASON, createProfile, pickProfile, seedStorage } from './helpers'

test.describe('controls and lifecycle', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', CHROMIUM_ONLY_REASON)

  test('dragging and arrow keys both walk the player', async ({ page }) => {
    await page.setViewportSize(SIZES.phone)
    // A new game starts in the open corridor, with space on both sides.
    await seedStorage(page, { 'luna.v1.profiles': savedGame(hotel)['luna.v1.profiles'] })
    await page.goto('/?seed=7')
    await pickProfile(page, 'Luna')
    await openGame(page, hotel, 'Play')
    const spot = async () => {
      await page.getByRole('button', { name: 'Pause' }).click()
      const save = await readSave(page, saveKey(hotel))
      await page.getByRole('button', { name: 'Close' }).click()
      return save.actors.find((a) => a.kind === 'player')!.pos
    }
    const start = await spot()
    await page.mouse.move(195, 420)
    await page.mouse.down()
    await page.mouse.move(255, 420, { steps: 5 })
    await page.waitForTimeout(700)
    await page.mouse.up()
    const dragged = await spot()
    expect(dragged.x).toBeGreaterThan(start.x + 400)
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(700)
    await page.keyboard.up('ArrowLeft')
    const keyed = await spot()
    expect(keyed.x).toBeLessThan(dragged.x - 400)
    expect(await spot()).toEqual(keyed)
  })

  test('tapping outside a panel over the Back button only closes the panel', async ({ browser }) => {
    const context = await browser.newContext({ viewport: SIZES.phone, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
    const page = await context.newPage()
    await openSaved(page, hotel)
    const back = (await page.getByRole('button', { name: 'Back to games' }).boundingBox())!
    await page.getByRole('button', { name: /^Team/ }).tap()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.touchscreen.tap(back.x + back.width / 2, back.y + back.height / 2)
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(playing(page)).toBeVisible()
    await context.close()
  })

  test('the card shows a new game straight after leaving it', async ({ page }) => {
    await page.goto('/?seed=7')
    await createProfile(page, 'Luna')
    await openGame(page, hotel, 'Play')
    await page.getByRole('button', { name: 'Back to games' }).click()
    await expect(page.getByRole('button', { name: 'Continue Harbor House' })).toBeVisible()
  })

  test('T14 only one tab plays at a time', async ({ page, context }) => {
    await openSaved(page, hotel)
    const second = await context.newPage()
    await second.goto('/')
    await pickProfile(second, 'Luna')
    await second.getByRole('button', { name: 'Continue Harbor House' }).click()
    await expect(second.getByText(/in another tab/)).toBeVisible()
    await second.getByRole('button', { name: 'Play here' }).click()
    await expect(playing(second)).toBeVisible()
    await expect(page.getByText(/in another tab/)).toBeVisible()
  })

  test('T18 loads and plays with no network', async ({ page, context }) => {
    await seedStorage(page, savedGame(hotel))
    const outside: string[] = []
    page.on('request', (r) => {
      if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) outside.push(r.url())
    })
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await context.setOffline(true)
    await page.reload()
    await pickProfile(page, 'Luna')
    await openGame(page, hotel, 'Continue')
    await page.getByRole('button', { name: /^Upgrades/ }).click()
    await page.getByRole('button', { name: /^Buy Room 3/ }).click()
    await expect(page.getByText('You got: Room 3')).toBeAttached()
    expect(outside).toEqual([])
    await context.setOffline(false)
  })

  test('T27 when saving is refused, it says so, keeps playing and still offers a save file', async ({ page }) => {
    await seedStorage(page, savedGame(hotel))
    await page.goto('/')
    await pickProfile(page, 'Luna')
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await openGame(page, hotel, 'Continue')
    await page.getByRole('button', { name: /^Upgrades/ }).click()
    await page.getByRole('button', { name: /^Buy Room 3/ }).click()
    await expect(page.getByText(/Can't save right now/)).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(playing(page)).toBeVisible()
    await page.getByText('Save files').click()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Save a copy to a file' }).click()
    const saved = JSON.parse(await readFile(await (await download).path(), 'utf8'))
    expect(saved.world.levels).toMatchObject({ room3: 1 })
  })

  for (const [width, height] of [[320, 568], [844, 390], [768, 1024], [1440, 900]]) {
    test(`everything fits at ${width}x${height}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height })
      await openSaved(page, hotel)
      for (const name of [/^Jobs/, /^Upgrades/, /^Team/, /^Pause$/, /^Back to games$/]) {
        const box = (await page.getByRole('button', { name }).boundingBox())!
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        expect(box.y + box.height).toBeLessThanOrEqual(height)
      }
      await page.screenshot({ path: testInfo.outputPath(`play-${width}.png`) })
      await page.getByRole('button', { name: /^Upgrades/ }).click()
      await expect(page.getByRole('button', { name: 'Close' })).toBeInViewport()
      await page.screenshot({ path: testInfo.outputPath(`upgrades-${width}.png`) })
    })
  }
})
