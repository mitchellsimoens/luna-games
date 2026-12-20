import { expect, test } from '@playwright/test'

test('first visit shows the brand and the profile picker', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText("Luna's Games", { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: "Who's playing?" })).toBeVisible()
})
