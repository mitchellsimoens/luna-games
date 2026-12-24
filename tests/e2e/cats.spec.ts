import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import type { MatchRecord } from '../../src/games/cat-stack/engine/match'
import { columnX, CORNERS, onTable, TILT } from '../../src/games/cat-stack/scene/layout'
import { frame, project } from '../../src/platform/three/camera'
import { CHROMIUM_ONLY_REASON, onlyChromium, pickProfile, seedStorage } from './helpers'

/** Cat Stack: dropping cats with a finger, a mouse and the keyboard, and the end of a match. */

// Without a graphics card every frame is drawn by the processor, so 3D pages are slow here.
test.beforeEach(() => test.setTimeout(120_000))

const THEMES = ['cozy', 'candy', 'night'] as const
const KEY = 'luna.v1.game.cat-stack.luna'

/** `SHOTS_DIR=…` keeps the pictures for somebody to look at. */
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env.SHOTS_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: dir ? join(dir, `${info.project.name}-${name}.png`) : info.outputPath(`${name}.png`) })
}

const wrap = (data: unknown) => JSON.stringify({ schemaVersion: 1, data })
const stats = (won: number) => ({ played: won * 2, won })
const saveWith = (won: number, match: MatchRecord | null) => ({
  level: 'easy', stats: { easy: stats(won), medium: stats(0), hard: stats(0), expert: stats(0) }, match,
})
const after = (...columns: number[]): MatchRecord => ({ level: 'easy', seed: 5, first: 'me', columns })

async function open(page: Page, match: MatchRecord | null, theme: (typeof THEMES)[number] = 'cozy'): Promise<void> {
  const player = (id: string, name: string, avatar: string) => ({ id, name, avatar, theme, createdAt: 1, totalScore: 0 })
  await seedStorage(page, {
    'luna.v1.profiles': wrap([player('luna', 'Luna', 'cat'), player('mia', 'Mia', 'dog')]),
    [KEY]: wrap(saveWith(0, match)),
    'luna.v1.game.cat-stack.mia': wrap(saveWith(2, null)),
  })
  await page.goto('/?seed=5')
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: /Cat Stack/ }).click()
}
const saved = (page: Page): Promise<MatchRecord | null> => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.match, KEY)
const columns = async (page: Page) => (await saved(page))?.columns

/** From the standing frame to the screen, by the same sums the camera uses. */
async function lens(page: Page) {
  await page.waitForTimeout(1500) // The cats pop in first.
  const box = (await page.locator('.game-opening').boundingBox())!
  const aspect = box.width / box.height
  const camera = frame(CORNERS, aspect, TILT)
  return (column: number, y = 1.5) => {
    const [u, v] = project(onTable([columnX(column), y, 0]), camera, aspect, TILT)
    return { x: box.x + ((u + 1) / 2) * box.width, y: box.y + ((1 - v) / 2) * box.height }
  }
}

test('plays with the keyboard, keeps the match over a reload, and ends on the leaderboard', async ({ page }, info) => {
  await open(page, after(0, 1, 0, 1, 0, 1))
  await expect(page.getByText('Pip picked B. You can make four!')).toBeVisible()
  await page.reload()
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Continue Cat Stack' }).click()
  await page.locator('[data-square="0"]').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Four in a row! You win!')).toBeVisible()
  expect(await saved(page)).toBeNull()
  const dialog = page.getByRole('dialog', { name: 'Four in a row!' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('listitem')).toHaveText([/Mia2/, /Luna1/])
  await shot(page, info, 'dialog')
  await dialog.getByRole('button', { name: 'Choose who to play' }).click()
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.getByText('You won 1 time!')).toBeVisible()
})

test.describe('on the 3D board', () => {
  test.beforeEach(() => test.skip(!onlyChromium(test.info()), CHROMIUM_ONLY_REASON))

  for (const theme of THEMES)
    test(`wins with a mouse, ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      await open(page, after(3, 3, 2, 2, 4, 1), theme)
      const at = await lens(page)
      const goal = at(5)
      await page.mouse.move(at(3).x, at(3).y)
      await page.mouse.move(goal.x, goal.y, { steps: 4 })
      await page.waitForTimeout(300)
      await shot(page, info, `aim-${theme}`)
      await page.mouse.down()
      await page.mouse.up()
      await expect(page.getByText('Four in a row! You win!')).toBeVisible()
      await page.waitForTimeout(2000)
      await shot(page, info, `win-${theme}`)
    })

  for (const [name, width, height] of [['phone', 375, 667], ['phone on its side', 740, 360], ['tablet', 768, 1024]] as const)
    test(`drops with a finger, on a ${name}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height })
      await open(page, after())
      const at = await lens(page)
      const cdp = await page.context().newCDPSession(page)
      // touchEnd names the finger that lifts; without one, all of them do.
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...touchPoints: { x: number; y: number; id: number }[]) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      const finger = (column: number, id = 1) => ({ ...at(column), id })

      // Taken away by the system: nothing drops, and the board still listens.
      await touch('touchStart', finger(2))
      await touch('touchCancel')
      await page.waitForTimeout(200)
      expect(await columns(page)).toEqual([])

      // Slides from one side to the other; another finger comes and goes on the way.
      await touch('touchStart', finger(0))
      await touch('touchMove', finger(3))
      await touch('touchStart', finger(3), finger(1, 2))
      await touch('touchEnd', finger(1, 2))
      expect(await columns(page)).toEqual([])
      await touch('touchMove', finger(6))
      await page.waitForTimeout(200)
      await shot(page, info, `finger-${width}`)
      await touch('touchEnd')
      await expect.poll(async () => (await columns(page))?.[0]).toBe(6)

      // Pip answers, and then the other edge.
      await expect.poll(async () => (await columns(page))?.length, { timeout: 10_000 }).toBe(2)
      await page.waitForTimeout(300)
      await touch('touchStart', finger(0))
      await touch('touchEnd')
      await expect.poll(async () => (await columns(page))?.[2]).toBe(0)
    })
})

for (const [i, [width, height]] of ([[320, 568], [375, 667], [740, 360], [768, 1024], [1440, 900]] as const).entries())
  test(`everything fits at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await open(page, null, THEMES[i % 3])
    await expect(page.getByRole('heading', { name: 'Cat Stack' })).toBeVisible()
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await page.waitForTimeout(700)
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await wide()).toBeLessThanOrEqual(0)
    await shot(page, info, `fit-start-${width}`)
    await page.getByRole('radio', { name: /^Expert/ }).click()
    await page.getByRole('button', { name: 'Play with Professor Hoot' }).click()
    await page.waitForTimeout(1500)
    expect(await wide()).toBeLessThanOrEqual(0)
    // The bubble keeps clear of the buttons.
    const [back, bubble, help] = await Promise.all(
      [page.getByRole('button', { name: 'Back' }), page.locator('.cs-bubble'), page.getByRole('button', { name: 'How to play' })].map(async (l) => (await l.boundingBox())!),
    )
    if (height > 480) {
      expect(bubble.x).toBeGreaterThan(back.x + back.width)
      expect(bubble.x + bubble.width).toBeLessThanOrEqual(help.x + 1)
    } else expect(bubble.y).toBeGreaterThanOrEqual(back.y + back.height - 1)
    await shot(page, info, `fit-play-${width}`)
    await page.getByRole('button', { name: 'How to play' }).click()
    await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 })
    const ok = page.getByRole('button', { name: 'Got it!' })
    await ok.scrollIntoViewIfNeeded()
    await expect(ok).toBeInViewport({ ratio: 1 })
  })

test('stays still for players who ask for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, after(3, 3, 2, 0))
  await expect(page.getByText(/Your turn!/)).toBeVisible()
  const canvas = page.locator('.game-canvas canvas')
  if ((await canvas.count()) === 0) return // No WebGL in this browser: the flat board never moves.
  await page.waitForTimeout(800)
  const first = await canvas.screenshot()
  await page.waitForTimeout(600)
  expect((await canvas.screenshot()).equals(first)).toBe(true)
})
