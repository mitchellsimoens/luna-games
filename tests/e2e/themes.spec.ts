import { expect, test } from '@playwright/test'
import { EASY_SEED, createProfile, playDifficulty } from './helpers'

const THEMES = [
  { id: 'cozy', label: 'Cozy' },
  { id: 'candy', label: 'Candy' },
  { id: 'night', label: 'Night' },
] as const

test('switching the profile theme changes data-theme and the region colours', async ({ page }) => {
  await page.goto(`/?seed=${EASY_SEED}`)
  await createProfile(page, 'Luna')
  const root = page.locator('.theme-root')
  await expect(root).toHaveAttribute('data-theme', 'cozy')

  const colours: string[] = []
  for (const theme of THEMES) {
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('radio', { name: new RegExp(theme.label) }).click()
    await expect(root).toHaveAttribute('data-theme', theme.id)
    await page.getByRole('button', { name: 'Settings' }).click() // close

    await playDifficulty(page, 'Easy')
    await expect(root).toHaveAttribute('data-theme', theme.id)
    const colour = await page
      .locator('[data-region="0"]')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    colours.push(colour)
    await page.getByRole('button', { name: 'Back to games' }).click()
    await expect(page.getByRole('heading', { name: 'Hi, Luna!' })).toBeVisible()
  }
  expect(new Set(colours).size).toBe(3)
})

test('the chosen theme is remembered after a reload', async ({ page }) => {
  await page.goto('/')
  await createProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('radio', { name: /Night/ }).click()
  await page.reload()
  await page.getByRole('button', { name: /Luna/ }).click()
  await expect(page.locator('.theme-root')).toHaveAttribute('data-theme', 'night')
})
