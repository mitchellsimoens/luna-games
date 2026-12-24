import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { newMatch, type LevelId, type Match } from '../../src/games/splash-fleet/engine/match'
import { cellsOf } from '../../src/games/splash-fleet/engine/shapes'
import { arrange, corners } from '../../src/games/splash-fleet/scene/layout'
import { cellCentre, frame, project } from '../../src/platform/three/camera'
import { squareName } from '../../src/games/splash-fleet/ui/squares'
import { CHROMIUM_ONLY_REASON, createProfile, onlyChromium, pickProfile } from './helpers'

/** Splash Fleet: choosing, hiding, throwing with a finger and with the keyboard, and winning. */

const SEED = 21

// Without a graphics card every frame is drawn by the processor, so 3D pages are slow here.
test.beforeEach(() => test.setTimeout(120_000))
const SAVE = 'luna.v1.game.splash-fleet.'

/** `SHOTS_DIR=…` keeps the pictures for somebody to look at. */
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env.SHOTS_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: dir ? join(dir, `${info.project.name}-${name}.png`) : info.outputPath(`${name}.png`) })
}

const savedMatch = (page: Page): Promise<Match | null> =>
  page.evaluate((prefix) => {
    const key = Object.keys(localStorage).find((k) => k.startsWith(prefix))
    return key ? JSON.parse(localStorage.getItem(key)!).data.match : null
  }, SAVE)

async function open(page: Page): Promise<void> {
  await page.goto(`/?seed=${SEED}`)
  await createProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Play Splash Fleet' }).click()
  await expect(page.getByRole('heading', { name: 'Splash Fleet' })).toBeVisible()
}

async function begin(page: Page, opponent = 'Pip'): Promise<void> {
  await page.getByRole('radio', { name: new RegExp(opponent) }).click()
  await page.getByRole('button', { name: `Play with ${opponent}` }).click()
  await expect(page.getByRole('button', { name: 'Ready!' })).toBeVisible()
}

/** Where a square of a board is on the screen, by the same sums the camera uses. */
async function pixel(page: Page, level: LevelId, side: 'mine' | 'theirs', cell: number): Promise<{ x: number; y: number }> {
  const size = newMatch(level, SEED).boards.me.size
  const box = (await page.locator('.game-opening').boundingBox())!
  const aspect = box.width / box.height
  const places = arrange(size, aspect, side === 'mine')
  const camera = frame(corners(places, size, side === 'mine'), aspect)
  const [cx, cz] = cellCentre(cell, size)
  const place = places[side]
  const [x, y] = project([place.x + cx * place.scale, 0, place.z + cz * place.scale], camera, aspect)
  return { x: box.x + ((x + 1) / 2) * box.width, y: box.y + ((1 - y) / 2) * box.height }
}

const theirCells = (level: LevelId) => {
  const { them } = newMatch(level, SEED).boards
  return them.pieces.map((p) => cellsOf(p, them.size)!)
}

async function throwWithKeys(page: Page, cell: number, size = 6): Promise<void> {
  const before = (await savedMatch(page))?.throws.them ?? 0
  const square = page.getByRole('button', { name: new RegExp(`^${squareName(cell, size)},`) })
  await expect(page.locator('.sf-play')).toHaveAttribute('data-turn', 'me')
  await expect(page.getByRole('status').filter({ hasText: /your turn/i })).toBeVisible()
  await square.focus()
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await savedMatch(page))?.throws.them ?? before + 1, { timeout: 10_000 }).toBe(before + 1)
}

test('plays from choosing to winning, and keeps the match over a reload', async ({ page }, info) => {
  await open(page)
  await page.getByRole('radio', { name: /Candy Kingdom/ }).click()
  await shot(page, info, 'start')
  await begin(page)
  await page.waitForTimeout(1200)
  await shot(page, info, 'hide')
  await page.getByRole('button', { name: 'Ready!' }).click()

  const cells = theirCells('easy')
  await throwWithKeys(page, cells[0][0])
  await page.reload()
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Continue Splash Fleet' }).click()
  await expect(page.getByRole('button', { name: `${squareName(cells[0][0], 6)}, somebody is here` })).toBeAttached()

  for (const cell of cells.flat().slice(1)) await throwWithKeys(page, cell)
  await expect(page.getByRole('status').filter({ hasText: 'You found everybody!' })).toBeVisible()
  await page.waitForTimeout(900)
  await shot(page, info, 'party')
  await expect(page.getByRole('dialog', { name: 'You found everybody!' })).toBeVisible()
  await shot(page, info, 'won')
  await page.getByRole('button', { name: 'Choose who to play' }).click()
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.getByText('1 win so far')).toBeVisible()
})

test.describe('with a finger on the 3D board', () => {
  test.beforeEach(() => test.skip(!onlyChromium(test.info()), CHROMIUM_ONLY_REASON))

  for (const [name, width, height] of [['phone', 375, 667], ['desktop', 1280, 800], ['phone on its side', 740, 360]] as const) {
    test(`throws where you tap, on a ${name}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height })
      await open(page)
      await begin(page, 'Rusty')
      await page.getByRole('button', { name: 'Ready!' }).click()
      await page.waitForTimeout(2500) // The boards glide to their places.
      // The far corners are where a wrong camera would show first.
      const cell = theirCells('hard')[4][3]
      for (const target of [0, 80, cell]) {
        const at = await pixel(page, 'hard', 'theirs', target)
        await page.mouse.move(at.x, at.y)
        await page.waitForTimeout(150)
        await page.mouse.down()
        await page.mouse.up()
        if (target === cell) {
          await page.waitForTimeout(350)
          await shot(page, info, `throw-${width}`)
        }
        await expect.poll(async () => (await savedMatch(page))!.boards.them.marks[target], { timeout: 10_000 }).not.toBe('unknown')
        await expect(page.getByRole('status').filter({ hasText: /your turn/i })).toBeVisible({ timeout: 10_000 })
      }
      expect((await savedMatch(page))!.throws.me).toBe(3)
      await shot(page, info, `after-${width}`)
    })
  }

  test('never gets stuck when the system takes a finger away', async ({ page }) => {
    await open(page)
    await begin(page)
    await page.waitForTimeout(2000)
    const three = (await savedMatch(page))!.boards.me.pieces.find((p) => p.id === 'three')!
    const at = await pixel(page, 'easy', 'mine', cellsOf(three, 6)![0])
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchEnd' | 'touchCancel', ...touchPoints: { x: number; y: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', at)
    await touch('touchCancel')
    await page.waitForTimeout(200)
    expect((await savedMatch(page))!.boards.me.pieces.find((p) => p.id === 'three')!.turn).toBe(three.turn)
    await touch('touchStart', at)
    await touch('touchEnd')
    await expect.poll(async () => (await savedMatch(page))!.boards.me.pieces.find((p) => p.id === 'three')!.turn).not.toBe(three.turn)
  })

  test('drags a friend somewhere else, and turns it with a tap', async ({ page }, info) => {
    await open(page)
    await begin(page)
    await page.waitForTimeout(2000)
    const before = (await savedMatch(page))!.boards.me
    const three = before.pieces.find((p) => p.id === 'three')!
    const cells = cellsOf(three, 6)!
    const others = new Set(before.pieces.filter((p) => p !== three).flatMap((p) => cellsOf(p, 6)!))
    const from = await pixel(page, 'easy', 'mine', cells[0])
    // Onto another friend: refused.
    const wrong = await pixel(page, 'easy', 'mine', [...others][0])
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(wrong.x, wrong.y, { steps: 6 })
    await page.waitForTimeout(300)
    await shot(page, info, 'drag-wrong')
    await page.mouse.up()
    expect((await savedMatch(page))!.boards.me.pieces).toEqual(before.pieces)
    // A tap turns it (or the nearest place it fits turned).
    await page.mouse.click(from.x, from.y)
    await expect.poll(async () => (await savedMatch(page))!.boards.me.pieces.find((p) => p.id === 'three')!.turn).not.toBe(three.turn)
  })
})

for (const [width, height] of [[320, 568], [375, 667], [740, 360], [768, 1024], [1440, 900]] as const)
  test(`everything fits at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await open(page)
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await wide()).toBeLessThanOrEqual(0)
    await shot(page, info, `fit-start-${width}`)
    await begin(page, 'Professor Hoot')
    await page.getByRole('button', { name: 'Ready!' }).click()
    await page.waitForTimeout(1500)
    expect(await wide()).toBeLessThanOrEqual(0)
    const stage = (await page.locator('.sf-stage').boundingBox())!
    expect(stage.height).toBeGreaterThan(height * 0.4)
    for (const name of ['Back', 'How to play', /Big Splash/]) {
      const box = (await page.getByRole('button', { name }).boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(box.y + box.height).toBeLessThanOrEqual(height)
    }
    await shot(page, info, `fit-play-${width}`)
    await page.getByRole('button', { name: 'How to play' }).click()
    const ok = page.getByRole('button', { name: 'Got it!' })
    await ok.scrollIntoViewIfNeeded()
    await expect(ok).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 })
  })

test('stays still for players who ask for less motion', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await begin(page)
  await page.getByRole('button', { name: 'Ready!' }).click()
  await throwWithKeys(page, theirCells('easy')[0][0])
  await shot(page, info, 'calm')
  const canvas = page.locator('.game-canvas canvas')
  if ((await canvas.count()) === 0) return // No WebGL in this browser: the flat board never moves.
  await page.waitForTimeout(400)
  const first = await canvas.screenshot()
  await page.waitForTimeout(600)
  expect((await canvas.screenshot()).equals(first)).toBe(true)
})
