import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import type { Move } from '../../src/games/parking-muddle/engine/lot'
import { go, newRound, recordOf, type Round, type RoundRecord } from '../../src/games/parking-muddle/engine/round'
import { solve } from '../../src/games/parking-muddle/engine/solve'
import { CORNERS, middleOf, ROOF, TILT } from '../../src/games/parking-muddle/scene/layout'
import { frame, project } from '../../src/platform/three/camera'
import { CHROMIUM_ONLY_REASON, onlyChromium, pickProfile, seedStorage } from './helpers'

/** Parking Muddle: driving with a finger, a mouse and the keyboard, and getting out. */

// Without a graphics card every frame is drawn by the processor, so 3D pages are slow here.
test.beforeEach(() => test.setTimeout(120_000))

const THEMES = ['cozy', 'candy', 'night'] as const
const KEY = 'luna.v1.game.parking-muddle.luna'

/** `SHOTS_DIR=…` keeps the pictures for somebody to look at. */
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env.SHOTS_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: dir ? join(dir, `${info.project.name}-${name}.png`) : info.outputPath(`${name}.png`) })
}

const wrap = (data: unknown) => JSON.stringify({ schemaVersion: 1, data })
const start = newRound('easy', 0)!
const way = solve(start.lot)!
const almost = way.slice(0, -1).reduce((r, m) => go(r, m)!, start)
const last = way.at(-1)!

async function open(page: Page, round: Round | null, theme: (typeof THEMES)[number] = 'cozy'): Promise<void> {
  await seedStorage(page, {
    'luna.v1.profiles': wrap([{ id: 'luna', name: 'Luna', avatar: 'cat', theme, createdAt: 1, totalScore: 0 }]),
    [KEY]: wrap({ level: 'easy', stars: { easy: [0, 2], medium: [], hard: [], expert: [] }, round: round && recordOf(round) }),
  })
  await page.goto('/')
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: /Parking Muddle/ }).click()
}
const saved = (page: Page): Promise<RoundRecord | null> => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.round, KEY)
const moves = async (page: Page) => (await saved(page))?.moves

/** From a car, `off` squares along its way, to the screen: by the same sums the camera uses. */
async function lens(page: Page) {
  await page.waitForTimeout(1500) // The cars pop in first.
  const box = (await page.locator('.game-opening').boundingBox())!
  const aspect = box.width / box.height
  const camera = frame(CORNERS, aspect, TILT)
  return ({ lot }: Round, car: number, off = 0) => {
    const { x, z } = middleOf(lot[car], off)
    const [u, v] = project([x, ROOF, z], camera, aspect, TILT)
    return { x: box.x + ((u + 1) / 2) * box.width, y: box.y + ((1 - v) / 2) * box.height }
  }
}

test('plays with the keyboard, keeps the round over a reload, and gets out', async ({ page }, info) => {
  await open(page, almost)
  await expect(page.getByText('2 moves.')).toBeVisible()
  await page.reload()
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Continue Parking Muddle' }).click()
  await page.locator(`[data-car="${last.car}"]`).focus()
  const key = almost.lot[last.car].across ? 'ArrowRight' : last.by > 0 ? 'ArrowDown' : 'ArrowUp'
  for (let i = 0; i < Math.abs(last.by); i++) await page.keyboard.press(key)
  await expect(page.getByText('Beep beep! The cat is out!')).toBeVisible()
  expect(await saved(page)).toBeNull()
  const dialog = page.getByRole('dialog', { name: 'The cat is out!' })
  await expect(dialog.getByRole('img', { name: '3 of 3 stars' })).toBeVisible()
  await shot(page, info, 'dialog')
  await dialog.getByRole('button', { name: 'All puzzles' }).click()
  await expect(page.getByRole('button', { name: 'Puzzle 1, 3 stars' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.getByText('You solved 2 puzzles!')).toBeVisible()
})

test.describe('on the 3D lot', () => {
  test.beforeEach(() => test.skip(!onlyChromium(test.info()), CHROMIUM_ONLY_REASON))

  for (const theme of THEMES)
    test(`gets out with a mouse, ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      await open(page, almost, theme)
      const at = await lens(page)
      const [from, to] = [at(almost, last.car), at(almost, last.car, last.by)]
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(to.x, to.y, { steps: 5 })
      await page.waitForTimeout(300)
      await shot(page, info, `drag-${theme}`)
      await page.mouse.up()
      await expect(page.getByText('Beep beep! The cat is out!')).toBeVisible()
      await page.waitForTimeout(1200)
      await shot(page, info, `out-${theme}`)
    })

  for (const [name, width, height] of [['phone', 375, 667], ['phone on its side', 740, 360], ['tablet', 768, 1024]] as const)
    test(`drives with a finger, on a ${name}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height })
      await open(page, start)
      const at = await lens(page)
      const cdp = await page.context().newCDPSession(page)
      // touchEnd names the finger that lifts; without one, all of them do.
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...touchPoints: { x: number; y: number; id: number }[]) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      const { car, by }: Move = way[0]
      const finger = (off: number, id = 1) => ({ ...at(start, car, off), id })

      // Taken away by the system in the middle: the car goes back, and the lot still listens.
      await touch('touchStart', finger(0))
      await touch('touchMove', finger(by))
      await touch('touchCancel')
      await page.waitForTimeout(200)
      expect(await moves(page)).toEqual([])

      // A tap picks a car, and brings its arrows, also when the finger wobbles.
      await touch('touchStart', finger(0))
      await touch('touchMove', finger(by > 0 ? 0.35 : -0.35))
      await touch('touchEnd')
      await expect(page.getByRole('button', { name: /^Drive the/ })).toHaveCount(2)

      // Far too far: it stops at the wall or the next car. Another finger comes and goes on the way.
      await touch('touchStart', finger(0))
      await touch('touchMove', finger(by / 2))
      await touch('touchStart', finger(by / 2), { x: 5, y: height / 2, id: 2 })
      await touch('touchEnd', { x: 5, y: height / 2, id: 2 })
      expect(await moves(page)).toEqual([])
      await touch('touchMove', finger(Math.sign(by) * 5))
      await expect(page.getByText('Bump! Something is in the way.')).toBeVisible()
      await shot(page, info, `finger-${width}`)
      await touch('touchEnd')
      await expect.poll(async () => (await moves(page))?.length).toBe(1)
      const [done] = (await moves(page))!
      expect(done.car).toBe(car)
      expect(go(start, done)).not.toBeNull()
      expect(go(start, { car, by: done.by + Math.sign(by) })).toBeNull()

      // Undo with the car still in hand: it is let go, and nothing drives again.
      await touch('touchStart', finger(done.by))
      await touch('touchMove', finger(done.by - Math.sign(by)))
      await page.getByRole('button', { name: 'Undo' }).evaluate((b: HTMLButtonElement) => b.click())
      await expect(page.getByText('One move back.')).toBeVisible()
      await touch('touchMove', finger(done.by))
      await touch('touchEnd')
      await page.waitForTimeout(200)
      expect(await moves(page)).toEqual([])
    })
})

for (const [i, [width, height]] of ([[320, 568], [375, 667], [740, 360], [768, 1024], [1440, 900]] as const).entries())
  test(`everything fits at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await open(page, null, THEMES[i % 3])
    await expect(page.getByRole('heading', { name: 'Parking Muddle' })).toBeVisible()
    await page.waitForTimeout(700)
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await wide()).toBeLessThanOrEqual(0)
    await shot(page, info, `fit-start-${width}`)
    // The last puzzle can be reached, and is not under the big button.
    await page.getByRole('radio', { name: /^Expert/ }).click()
    await page.getByRole('button', { name: /^Puzzle 30,/ }).click()
    await page.waitForTimeout(1200)
    await page.locator('[data-car="1"]').focus()
    await expect(page.getByRole('button', { name: /^Drive the/ })).toHaveCount(2)
    expect(await wide()).toBeLessThanOrEqual(0)
    for (const name of ['Undo', 'Hint', 'Start over']) await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    await shot(page, info, `fit-play-${width}`)
    await page.getByRole('button', { name: 'How to play' }).click()
    await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 })
    const ok = page.getByRole('button', { name: 'Got it!' })
    await ok.scrollIntoViewIfNeeded()
    await expect(ok).toBeInViewport({ ratio: 1 })
  })

test('stays still for players who ask for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, almost)
  await page.getByRole('button', { name: 'Hint' }).click()
  await expect(page.getByText(/^Try the/)).toBeVisible()
  const canvas = page.locator('.game-canvas canvas')
  if ((await canvas.count()) === 0) return // No WebGL in this browser: the flat lot never moves.
  await page.waitForTimeout(800)
  const first = await canvas.screenshot()
  await page.waitForTimeout(600)
  expect((await canvas.screenshot()).equals(first)).toBe(true)
})
