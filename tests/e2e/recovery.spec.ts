import { expect, test } from '@playwright/test'
import { CHROMIUM_ONLY_REASON, createProfile, onlyChromium } from './helpers'

test.beforeEach(({}, testInfo) => {
  test.skip(!onlyChromium(testInfo), CHROMIUM_ONLY_REASON)
})

test('a game chunk that fails to load shows a recovery screen, never a white screen', async ({ page }) => {
  await page.route('**/GameScreen-*.js', (route) => route.abort())
  await page.goto('/')
  await createProfile(page, 'Luna')

  await page.getByRole('button', { name: /Play Easy/ }).click()
  await expect(page.getByRole('alert')).toContainText('Couldn’t open the game')
  await expect(page.getByRole('button', { name: 'Tap to try again' })).toBeVisible()

  // The way back works too, and the hub is intact.
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.getByRole('heading', { name: 'Hi, Luna!' })).toBeVisible()

  // Trying again reloads; with the network healthy the app comes back (nothing was lost).
  await page.getByRole('button', { name: /Play Easy/ }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute('**/GameScreen-*.js')
  await page.getByRole('button', { name: 'Tap to try again' }).click()
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible()
})
