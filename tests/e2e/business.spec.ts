import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { GAMES, SIZES, openGame, openSaved, playing, readSave, saveKey } from './business'
import { CHROMIUM_ONLY_REASON, createProfile, pickProfile } from './helpers'

/** One look is a screenshot drawn in software: under a second on a quiet computer, over four on a busy one. */
const LOOKS = { timeout: 30_000 }

async function coloursOn(page: Page): Promise<number> {
  const { data, info } = await sharp(await page.locator('.biz-canvas').screenshot()).raw().toBuffer({ resolveWithObject: true })
  const seen = new Set<number>()
  for (let i = 0; i < data.length; i += info.channels) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
  return seen.size
}

/** Does the first available job from the Jobs list. */
async function doNextJob(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Jobs/ }).click()
  const go = page.locator('.biz-panel .biz-button:enabled').first()
  if (await go.isVisible()) await go.click()
  else await page.getByRole('button', { name: 'Close' }).click()
}

for (const game of GAMES) {
  test.describe(game.title, () => {
    test.skip(({ browserName }) => browserName !== 'chromium', CHROMIUM_ONLY_REASON)

    for (const [name, size] of Object.entries(SIZES)) {
      test(`${name}: a new player serves the first customer and is paid`, async ({ page }) => {
        test.setTimeout(120_000)
        await page.setViewportSize(size)
        await page.goto('/?seed=7')
        await createProfile(page, 'Luna')
        await openGame(page, game, 'Play')
        await expect(page.locator('.biz-coins')).toContainText(`${game.pack.currency.initial} coins`)
        await expect(async () => {
          await doNextJob(page)
          await expect(page.getByText(`Goal done: ${game.pack.goals[0].label}`)).toBeVisible({ timeout: 2500 })
        }).toPass({ timeout: 100_000 })
        await page.getByRole('button', { name: 'Back to games' }).click()
        // The goal is worth 50 points on the profile, and the card shows progress.
        await expect(page.getByRole('button', { name: `Continue ${game.title}` })).toBeVisible()
        await expect(page.getByText(/1 goals? done/)).toBeVisible()
        await page.getByRole('button', { name: 'Switch profile' }).click()
        await expect(page.getByRole('button', { name: /Luna/ })).toContainText('50')
      })

      test(`${name}: hiring a helper survives a reload in the middle of visits`, async ({ page }) => {
        await page.setViewportSize(size)
        await openSaved(page, game)
        await page.getByRole('button', { name: /^Upgrades/ }).click()
        await page.getByRole('button', { name: new RegExp(`^Buy ${game.helper}`) }).click()
        const before = await readSave(page, saveKey(game))
        expect(before.visits.length).toBeGreaterThan(0)
        await page.reload()
        await pickProfile(page, 'Luna')
        await openGame(page, game, 'Continue')
        // Opening does not save; pausing does. Play has to have moved on from the loaded game.
        await expect(async () => {
          await page.getByRole('button', { name: 'Pause' }).click()
          await page.getByRole('button', { name: 'Close' }).click()
          expect((await readSave(page, saveKey(game))).tick).toBeGreaterThan(before.tick)
        }).toPass({ timeout: 10_000 })
        const after = await readSave(page, saveKey(game))
        expect(after.seed).toBe(before.seed)
        expect(after.visits.map((v) => v.id)).toContain(before.visits.at(-1)!.id)
        expect(after.levels).toEqual(before.levels)
        const ids = after.ledger.map((e) => e.id)
        expect(new Set(ids).size).toBe(ids.length)
        expect(ids.filter((id) => id.startsWith('buy:'))).toHaveLength(1)
        await page.getByRole('button', { name: 'Team' }).click()
        await expect(page.getByText(game.helperName, { exact: true })).toBeVisible()
      })
    }

    test('draws a real 3D scene', async ({ page }) => {
      test.setTimeout(90_000)
      await page.setViewportSize(SIZES.desktop)
      await openSaved(page, game)
      // Only the canvas: the buttons over it have plenty of colours of their own.
      await page.addStyleTag({ content: '.biz-game > :not(canvas), .biz-cover, .game-notice { visibility: hidden !important }' })
      await expect.poll(() => coloursOn(page), LOOKS).toBeGreaterThan(1000)
      // The same measurement must notice a missing picture, and the game must recover from it.
      await page.evaluate(() => {
        const gl = document.querySelector<HTMLCanvasElement>('.biz-canvas')!.getContext('webgl2')!
        const lose = gl.getExtension('WEBGL_lose_context')!
        Object.assign(window, { restorePicture: () => lose.restoreContext() })
        lose.loseContext()
      })
      await expect(page.locator('.biz-cover')).toContainText('Getting the picture back')
      // Not zero: Chrome draws a tiny broken-picture icon.
      await expect.poll(() => coloursOn(page), LOOKS).toBeLessThan(100)
      await page.evaluate(() => (window as unknown as { restorePicture(): void }).restorePicture())
      await expect(page.locator('.biz-cover')).toBeHidden({ timeout: 20_000 })
      await expect.poll(() => coloursOn(page), LOOKS).toBeGreaterThan(1000)
    })
  })
}

test('in every browser the game either plays or explains why it cannot', async ({ page }) => {
  await page.goto('/?seed=7')
  await createProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Play Harbor House' }).click()
  await expect(playing(page).or(page.getByText(/can’t show 3D/))).toBeVisible({ timeout: 20_000 })
  test.info().annotations.push({ type: 'phase', description: (await page.locator('.biz').getAttribute('data-phase')) ?? '' })
  await page.getByRole('button', { name: 'Back to games' }).last().click()
  await expect(page.getByRole('heading', { name: 'Hi, Luna!' })).toBeVisible()
})
