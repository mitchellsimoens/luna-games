import { expect, test, type Page, type TestInfo } from '@playwright/test'
import sharp from 'sharp'
import {
  CHROMIUM_ONLY_REASON,
  EASY_SEED,
  createProfile,
  onlyChromium,
  playDifficulty,
  puzzleFor,
  seedStorage,
  solve,
} from './helpers'

const WIDTHS = [320, 375, 768, 1024, 1440] as const
const THEMES = ['cozy', 'candy', 'night'] as const
const NOW = 1_800_000_000_000
const MAX_CONTENT = 1024

const profiles = JSON.stringify({
  schemaVersion: 1,
  data: THEMES.map((theme, i) => ({
    id: `fixture-${theme}`,
    name: ['Luna', 'Mia', 'Kai'][i],
    avatar: ['cat', 'dog', 'bunny'][i],
    theme,
    createdAt: NOW + i,
    totalScore: [1250, 480, 0][i],
  })),
})
const NAMES: Record<(typeof THEMES)[number], string> = { cozy: 'Luna', candy: 'Mia', night: 'Kai' }

async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { scroll, inner } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }))
  expect(scroll, 'page is wider than the viewport').toBeLessThanOrEqual(inner)
}

/** Content is at most 1024px wide and sits in the middle of the viewport. */
async function expectCentredContent(page: Page, width: number): Promise<void> {
  const box = await page.locator('.shell').first().boundingBox()
  if (!box) throw new Error('no .shell on screen')
  expect(box.width).toBeLessThanOrEqual(MAX_CONTENT)
  if (width > MAX_CONTENT) {
    expect(Math.abs(box.x - (width - (box.x + box.width)))).toBeLessThanOrEqual(1)
    expect(box.x).toBeGreaterThan(0)
  }
}

const shoot = (testInfo: TestInfo) => onlyChromium(testInfo)

for (const width of WIDTHS) {
  for (const theme of THEMES) {
    test(`layout at ${width}px, ${theme}`, async ({ page }, testInfo) => {
      const height = width >= 1024 ? 900 : 800
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await seedStorage(page, { 'luna.v1.profiles': profiles })
      await page.goto(`/?seed=${EASY_SEED}`)

      await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible()
      await settle(page)
      await expectNoHorizontalOverflow(page)
      await expectCentredContent(page, width)
      if (theme === 'cozy' && shoot(testInfo)) {
        await expect(page).toHaveScreenshot(`profiles-${width}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 })
      }

      await page.getByRole('button', { name: new RegExp(NAMES[theme]) }).click()
      await expect(page.getByRole('heading', { name: `Hi, ${NAMES[theme]}!` })).toBeVisible()
      await settle(page)
      await expectNoHorizontalOverflow(page)
      await expectCentredContent(page, width)
      if (shoot(testInfo)) {
        await expect(page).toHaveScreenshot(`hub-${theme}-${width}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 })
      }

      await playDifficulty(page, 'Easy')
      await settle(page)
      await expectNoHorizontalOverflow(page)
      await expectCentredContent(page, width)
      if (shoot(testInfo)) {
        await expect(page).toHaveScreenshot(`game-${theme}-${width}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 })
      }
    })
  }
}

test.describe.configure({ retries: 1 }) // WebGL start-up under SwiftShader is timing-sensitive on a busy machine

test('win celebration paints real 3D pixels (WebGL via SwiftShader)', async ({ page }, testInfo) => {
  test.skip(!onlyChromium(testInfo), CHROMIUM_ONLY_REASON)
  const puzzle = puzzleFor('easy', EASY_SEED)
  await page.setViewportSize({ width: 768, height: 900 })
  await page.goto(`/?seed=${EASY_SEED}`)
  await createProfile(page, 'Luna')
  await playDifficulty(page, 'Easy')
  // The 3D moment lasts 2.5s and then unmounts, so start watching for it before the winning tap.
  const canvas = page.locator('.celebration-canvas canvas')
  const appeared = canvas.waitFor({ state: 'visible', timeout: 20_000 })
  await solve(page, puzzle)
  await expect(page.getByRole('heading', { name: 'You found them all!' })).toBeVisible()
  await appeared
  await page.waitForTimeout(500) // let the animals hop and the confetti fall

  const shot = await page.screenshot({ path: testInfo.outputPath('win-celebration.png') })
  const png = await canvas.screenshot({ path: testInfo.outputPath('win-celebration-canvas.png') })
  await testInfo.attach('win-celebration', { body: shot, contentType: 'image/png' })

  // A blank canvas is one flat colour; real 3D has colour variation and many distinct pixels.
  const { channels } = await sharp(png).stats()
  const spread = Math.max(...channels.slice(0, 3).map((c) => c.stdev))
  expect(spread, 'canvas looks flat/blank').toBeGreaterThan(3)
  const { data } = await sharp(png).raw().toBuffer({ resolveWithObject: true })
  const seen = new Set<number>()
  for (let i = 0; i + 3 < data.length; i += 4) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
  expect(seen.size, 'canvas has too few distinct colours').toBeGreaterThan(20)
})
