import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { LEVELS } from '../../src/games/treasure-shells/engine/levels'
import { newRound, recordOf, replay, type Round, type RoundRecord } from '../../src/games/treasure-shells/engine/round'
import { annoy, finish, missIn, pairIn } from '../../src/games/treasure-shells/engine/testing'
import { cornersOf, nookOf, TILT, TOUCH } from '../../src/games/treasure-shells/scene/layout'
import { frame, project } from '../../src/platform/three/camera'
import { CHROMIUM_ONLY_REASON, onlyChromium, pickProfile, seedStorage } from './helpers'

/** Treasure Shells: opening shells with a finger, a mouse and the keyboard, and the crab. */

// Without a graphics card every frame is drawn by the processor, so 3D pages are slow here.
test.beforeEach(() => test.setTimeout(120_000))

const THEMES = ['cozy', 'candy', 'night'] as const
const KEY = 'luna.v1.game.treasure-shells.luna'

/** `SHOTS_DIR=…` keeps the pictures for somebody to look at. */
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env.SHOTS_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: dir ? join(dir, `${info.project.name}-${name}.png`) : info.outputPath(`${name}.png`) })
}

const wrap = (data: unknown) => JSON.stringify({ schemaVersion: 1, data })
const none = { finished: 0, best: 0 }
const start = newRound('easy', 5)

async function open(page: Page, round: Round | null, theme: (typeof THEMES)[number] = 'cozy'): Promise<void> {
  await seedStorage(page, {
    'luna.v1.profiles': wrap([{ id: 'luna', name: 'Luna', avatar: 'cat', theme, createdAt: 1, totalScore: 0 }]),
    [KEY]: wrap({ level: 'easy', stats: { easy: none, medium: none, hard: none, expert: none }, round: round && recordOf(round) }),
  })
  await page.goto('/?seed=5')
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: /Treasure Shells/ }).click()
}
const saved = (page: Page): Promise<RoundRecord | null> => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.round, KEY)
const picks = async (page: Page) => (await saved(page))?.picks

/** From a square to the screen, by the same sums the camera uses. */
async function lens(page: Page, size = LEVELS.easy) {
  await page.waitForTimeout(1500) // The shells pop in first.
  const box = (await page.locator('.game-opening').boundingBox())!
  const aspect = box.width / box.height
  const camera = frame(cornersOf(size), aspect, TILT)
  return (square: number) => {
    const { x, z } = nookOf(square, size)
    const [u, v] = project([x, TOUCH, z], camera, aspect, TILT)
    return { x: box.x + ((u + 1) / 2) * box.width, y: box.y + ((1 - v) / 2) * box.height }
  }
}

test('plays with the keyboard, keeps the round over a reload, and ends on the leaderboard', async ({ page }, info) => {
  await open(page, finish(start, 4))
  await expect(page.getByRole('img', { name: 'The crab is asleep' })).toBeVisible()
  await page.reload()
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Continue Treasure Shells' }).click()
  for (const left of [4, 2]) {
    for (const square of pairIn(finish(start, left))) {
      await page.locator(`[data-square="${square}"]`).focus()
      await page.keyboard.press('Enter')
    }
  }
  await shot(page, info, 'focus')
  await expect(page.getByText('You found all the treasure!')).toBeVisible()
  expect(await saved(page)).toBeNull()
  const dialog = page.getByRole('dialog', { name: 'All the treasure!' })
  await expect(dialog.getByRole('img', { name: '3 of 3 stars' })).toBeVisible()
  await shot(page, info, 'dialog')
  await dialog.getByRole('button', { name: 'Choose a level' }).click()
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.getByText('You found all the treasure 1 time!')).toBeVisible()
})

test.describe('on the 3D beach', () => {
  test.beforeEach(() => test.skip(!onlyChromium(test.info()), CHROMIUM_ONLY_REASON))

  for (const theme of THEMES)
    test(`waits for the crab, and finds a shell where it went, ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      const before = annoy(start, LEVELS.easy.patience)
      await open(page, before, theme)
      const at = await lens(page)
      const click = async (square: number) => page.mouse.click(at(square).x, at(square).y)
      const miss = missIn(before)
      for (const square of miss) await click(square)
      await expect(page.getByText(/Not a pair/)).toBeVisible()
      await page.waitForTimeout(500)
      await shot(page, info, `miss-${theme}`)
      await expect(page.locator('[data-phase="crab"]')).toBeVisible()
      await click(miss[0])
      await page.waitForTimeout(700)
      await shot(page, info, `crab-${theme}`)
      // Left in the middle of the visit: it is shown again.
      await page.getByRole('button', { name: 'Back' }).click()
      await page.getByRole('button', { name: 'Continue' }).click()
      await page.waitForTimeout(2000)
      await expect(page.locator('[data-phase="crab"]')).toBeVisible()
      await shot(page, info, `again-${theme}`)
      await expect(page.locator('[data-phase="idle"]')).toBeVisible()
      expect(await picks(page)).toHaveLength(before.picks.length + 2)
      const after = replay((await saved(page))!)!
      await click(after.swap!.from[1])
      await expect.poll(async () => replay((await saved(page))!)?.open).toBe(after.swap!.shells[0])
      await page.waitForTimeout(500)
      await page.getByRole('button', { name: 'Peek' }).click()
      await page.waitForTimeout(700)
      await shot(page, info, `peek-${theme}`)
    })

  for (const [name, width, height] of [['phone', 375, 667], ['phone on its side', 740, 360], ['tablet', 768, 1024]] as const)
    test(`opens with a finger, on a ${name}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height })
      await open(page, start)
      const at = await lens(page)
      const cdp = await page.context().newCDPSession(page)
      // touchEnd names the finger that lifts; without one, all of them do.
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...touchPoints: { x: number; y: number; id: number }[]) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      const finger = (square: number, id = 1, off = 0) => ({ x: at(square).x + off, y: at(square).y, id })

      // Taken away by the system: nothing opens, and the beach still listens.
      await touch('touchStart', finger(0))
      await touch('touchCancel')
      await page.waitForTimeout(200)
      // A finger that slides to another shell changed its mind.
      await touch('touchStart', finger(0))
      await touch('touchMove', finger(6))
      await touch('touchEnd')
      await page.waitForTimeout(200)
      expect(await picks(page)).toEqual([])

      // A wobble is still a tap; the last shell and the first are in reach.
      await touch('touchStart', finger(11))
      await touch('touchMove', finger(11, 1, 6))
      await touch('touchEnd')
      await expect.poll(() => picks(page)).toEqual([11])
      await touch('touchStart', finger(0))
      await touch('touchEnd')
      await expect.poll(() => picks(page)).toEqual([11, 0])
      await shot(page, info, `finger-${width}`)
    })
})

for (const [i, [width, height]] of ([[320, 568], [375, 667], [740, 360], [768, 1024], [1440, 900]] as const).entries())
  test(`everything fits at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await open(page, null, THEMES[i % 3])
    await expect(page.getByRole('heading', { name: 'Treasure Shells' })).toBeVisible()
    await page.waitForTimeout(700)
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await wide()).toBeLessThanOrEqual(0)
    await shot(page, info, `fit-start-${width}`)
    await page.getByRole('radio', { name: /^Expert/ }).click()
    await page.getByRole('button', { name: 'Play Expert' }).click()
    await page.waitForTimeout(1500)
    expect(await wide()).toBeLessThanOrEqual(0)
    await expect(page.getByRole('button', { name: 'Peek' })).toBeInViewport({ ratio: 1 })
    // The score keeps clear of the buttons beside it.
    const [back, score, help] = await Promise.all(
      [page.getByRole('button', { name: 'Back' }), page.locator('.ts-score'), page.getByRole('button', { name: 'How to play' })].map(async (l) => (await l.boundingBox())!),
    )
    expect(score.x).toBeGreaterThanOrEqual(back.x + back.width - 1)
    expect(score.x + score.width).toBeLessThanOrEqual(help.x + 1)
    await shot(page, info, `fit-play-${width}`)
    await page.getByRole('button', { name: 'How to play' }).click()
    await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 })
    const ok = page.getByRole('button', { name: 'Got it!' })
    await ok.scrollIntoViewIfNeeded()
    await expect(ok).toBeInViewport({ ratio: 1 })
  })

test('stays still for players who ask for less motion, and still shows what the crab did', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const before = annoy(start, LEVELS.easy.patience)
  await open(page, before)
  await expect(page.getByRole('img', { name: 'The crab comes after 1 more miss' })).toBeVisible()
  const canvas = page.locator('.game-canvas canvas')
  test.skip((await canvas.count()) === 0, 'No WebGL in this browser: the flat board never moves')
  await page.waitForTimeout(800)
  const first = await canvas.screenshot()
  await page.waitForTimeout(600)
  expect((await canvas.screenshot()).equals(first)).toBe(true)

  for (const square of missIn(before)) await page.locator(`[data-square="${square}"]`).evaluate((b: HTMLButtonElement) => b.click())
  await expect(page.locator('[data-phase="crab"]')).toBeVisible()
  await page.waitForTimeout(300)
  await shot(page, info, 'calm-crab')
  // The shells are as they were, all closed; only the two rings are new, and they stay.
  await expect(page.locator('[data-phase="idle"]')).toBeVisible()
  await page.waitForTimeout(500)
  expect((await canvas.screenshot()).equals(first)).toBe(false)
  await shot(page, info, 'calm-after')
})
