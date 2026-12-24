import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { newGame, spots, type Game } from '../../src/games/block-party/engine/game'
import { shapeOf } from '../../src/games/block-party/engine/shapes'
import { arrange, heldAt, middleOf, TILT, type Nook } from '../../src/games/block-party/scene/layout'
import { frame, project } from '../../src/platform/three/camera'
import { CHROMIUM_ONLY_REASON, onlyChromium, pickProfile, seedStorage } from './helpers'

/** Block Party: dragging, keyboard play, the end of a round and the leaderboard. */

// Without a graphics card every frame is drawn by the processor, so 3D pages are slow here.
test.beforeEach(() => test.setTimeout(120_000))

const THEMES = ['cozy', 'candy', 'night'] as const
const KEY = 'luna.v1.game.block-party.luna'

/** `SHOTS_DIR=…` keeps the pictures for somebody to look at. */
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env.SHOTS_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: dir ? join(dir, `${info.project.name}-${name}.png`) : info.outputPath(`${name}.png`) })
}

const wrap = (data: unknown) => JSON.stringify({ schemaVersion: 1, data })
const stats = (best: number) => ({ played: 1, best })
const saveWith = (best: number, game: Game | null) => ({
  level: 'easy', stats: { easy: stats(best), medium: stats(0), hard: stats(0), expert: stats(0) }, record: best, game,
})
/** 8×8; `#` is taken. */
const board = (...rows: string[]) => Array.from({ length: 64 }, (_, i) => (rows[Math.floor(i / 8)]?.[i % 8] === '#' ? 1 + (i % 9) : 0))
const round = (cells: number[], hand: Game['hand'], score = 0): Game => ({ ...newGame('easy', 5), cells, hand, score })

async function open(page: Page, game: Game | null, theme: (typeof THEMES)[number] = 'cozy', best = 0): Promise<void> {
  const player = (id: string, name: string, avatar: string) => ({ id, name, avatar, theme, createdAt: 1, totalScore: 0 })
  await seedStorage(page, {
    'luna.v1.profiles': wrap([player('luna', 'Luna', 'cat'), player('mia', 'Mia', 'dog')]),
    [KEY]: wrap(saveWith(best, game)),
    'luna.v1.game.block-party.mia': wrap(saveWith(45, null)),
  })
  await page.goto('/?seed=5')
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: /Block Party/ }).click()
}
const saved = (page: Page): Promise<Game | null> => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.game, KEY)

/** From the ground of the scene to the screen, by the same sums the camera uses. */
async function lens(page: Page, size = 8) {
  await page.waitForTimeout(1500) // The board fills up first.
  const box = (await page.locator('.game-opening').boundingBox())!
  const aspect = box.width / box.height
  const plan = arrange(size, aspect)
  const camera = frame(plan.corners, aspect, TILT)
  const pixel = ({ x, z }: Nook) => {
    const [u, v] = project([x, 0, z], camera, aspect, TILT)
    return { x: box.x + ((u + 1) / 2) * box.width, y: box.y + ((1 - v) / 2) * box.height }
  }
  return { plan, pixel }
}

test('plays with the keyboard, keeps the round over a reload, and ends on the leaderboard', async ({ page }, info) => {
  const checkers = Array.from({ length: 8 }, (_, i) => (i % 2 ? '#.#.#.#.' : '.#.#.#.#'))
  await open(page, round(board(...checkers), ['one-0', 'square-0', 'two-0'], 44))
  await expect(page.getByRole('img', { name: /Score 44/ })).toBeVisible()
  await page.reload()
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Continue Block Party' }).click()

  await page.getByRole('button', { name: /^single block/ }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-square="0"]')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter') // Taken.
  await expect(page.getByText('It does not fit there.')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(page.getByText('No more room!')).toBeVisible()
  await page.waitForTimeout(1100)
  await shot(page, info, 'over')
  const dialog = page.getByRole('dialog', { name: 'Your best score!' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('listitem')).toHaveText([/Luna45|Mia45/, /Luna45|Mia45/])
  await shot(page, info, 'dialog')
  expect(await saved(page)).toBeNull()
  await dialog.getByRole('button', { name: 'Choose a level' }).click()
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.getByText('Your best score is 45')).toBeVisible()
})

test.describe('dragging on the 3D board', () => {
  test.beforeEach(() => test.skip(!onlyChromium(test.info()), CHROMIUM_ONLY_REASON))
  const almost = board('.#######', '', '..##', '..##')

  for (const theme of THEMES)
    test(`with a mouse clears a line, ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      await open(page, round(almost, ['one-0', 'bigSquare-0', 'hook-0'], 40), theme)
      const { plan, pixel } = await lens(page)
      await shot(page, info, `play-${theme}`)
      const from = pixel(plan.nooks[0])
      const to = pixel(middleOf(shapeOf('one-0'), 0, 0, 8))
      // Let go beside the board: back it goes.
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(from.x + 30, from.y + 40, { steps: 4 })
      await page.mouse.up()
      expect((await saved(page))!.moves).toBe(0)
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(to.x + 8, to.y + 8, { steps: 6 })
      await page.waitForTimeout(400)
      await shot(page, info, `aim-${theme}`)
      await page.mouse.up()
      await page.waitForTimeout(350)
      await shot(page, info, `clear-${theme}`)
      await expect.poll(async () => (await saved(page))!.score).toBe(51)
      await expect(page.getByText('You passed Mia!')).toBeVisible()
    })

  for (const [name, width, height] of [['phone', 375, 667], ['phone on its side', 740, 360], ['tablet', 768, 1024]] as const)
    test(`with a finger reaches the corners, on a ${name}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height })
      await open(page, round(board(), ['hook-0', 'square-0', 'five-1']))
      const { plan, pixel } = await lens(page)
      const cdp = await page.context().newCDPSession(page)
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', at?: { x: number; y: number }) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] })
      /** Where a finger has to be for the block to float over a place. */
      const fingerFor = (id: string, x: number, y: number) => {
        const shape = shapeOf(id)
        const goal = middleOf(shape, x, y, 8)
        let z = -9
        while (z < plan.bottom && heldAt({ x: goal.x, z }, shape, plan, true).z < goal.z) z += 0.02
        return pixel({ x: goal.x, z })
      }
      const drag = async (slot: number, id: string, x: number, y: number, end: 'touchEnd' | 'touchCancel') => {
        const [from, to] = [pixel(plan.nooks[slot]), fingerFor(id, x, y)]
        await touch('touchStart', from)
        for (let i = 1; i <= 8; i++) await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 })
        await page.waitForTimeout(300)
        if (end === 'touchEnd') await shot(page, info, `finger-${width}-${slot}`)
        await touch(end)
      }
      // The system takes the finger away: nothing is placed, and the block can be dragged again.
      await drag(0, 'hook-0', 0, 0, 'touchCancel')
      await page.waitForTimeout(200)
      expect((await saved(page))!.moves).toBe(0)
      for (const [slot, id, x, y] of [[0, 'hook-0', 0, 0], [1, 'square-0', 6, 6], [2, 'five-1', 0, 3]] as const) {
        const before = (await saved(page))!
        expect(spots(before.cells, 8, shapeOf(id))).toContainEqual({ x, y })
        await drag(slot, id, x, y, 'touchEnd')
        await expect.poll(async () => (await saved(page))!.moves).toBe(before.moves + 1)
        const after = (await saved(page))!
        for (const [cx, cy] of shapeOf(id).cells) expect(after.cells[(y + cy) * 8 + x + cx]).not.toBe(0)
      }
      expect((await saved(page))!.deals).toBe(2)
    })

  test('keeps hold of a block while other fingers come and go, and never gets stuck', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await open(page, round(board(), ['one-0', 'square-0', null]))
    const { plan, pixel } = await lens(page)
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...touchPoints: { x: number; y: number; id: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const block = { ...pixel(plan.nooks[0]), id: 1 }
    const other = { ...pixel({ x: 3, z: -3 }), id: 2 }
    // Cancelled before it moved: the next touch must still work.
    await touch('touchStart', block)
    await touch('touchCancel')

    const half = { ...pixel({ x: -1, z: 3 }), id: 1 }
    const there = { ...pixel({ x: 0.5, z: 1.5 }), id: 1 }
    await touch('touchStart', block)
    await touch('touchMove', half)
    await touch('touchStart', half, other)
    await touch('touchMove', half, { ...other, x: other.x + 12 })
    await touch('touchEnd', other) // The one that lifts.
    expect((await saved(page))!.moves).toBe(0)
    await touch('touchMove', there)
    await page.waitForTimeout(200)
    await touch('touchEnd')
    await expect.poll(async () => (await saved(page))!.moves).toBe(1)
    expect((await saved(page))!.hand).toEqual([null, 'square-0', null])
  })

  test('places with two taps too', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await open(page, round(board(), ['one-0', 'square-0', null]))
    const { plan, pixel } = await lens(page)
    const [block, square] = [pixel(plan.nooks[1]), pixel(middleOf(shapeOf('one-0'), 3, 4, 8))]
    await page.mouse.click(block.x, block.y)
    await expect(page.getByText('Where does the square go?')).toBeVisible()
    await page.mouse.click(square.x, square.y)
    await expect.poll(async () => (await saved(page))!.cells[4 * 8 + 3]).not.toBe(0)
  })
})

for (const [i, [width, height]] of ([[320, 568], [375, 667], [740, 360], [768, 1024], [1440, 900]] as const).entries())
  test(`everything fits at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await open(page, null, THEMES[i % 3], 1234)
    // Not the loading screen, which always fits.
    await expect(page.getByRole('heading', { name: 'Block Party' })).toBeVisible()
    await expect(page.getByRole('listitem')).toHaveCount(2)
    await page.waitForTimeout(700)
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await wide()).toBeLessThanOrEqual(0)
    await shot(page, info, `fit-start-${width}`)
    await page.getByRole('radio', { name: /^Expert/ }).click()
    await page.getByRole('button', { name: 'Play Expert' }).click()
    await page.waitForTimeout(1500)
    expect(await wide()).toBeLessThanOrEqual(0)
    await shot(page, info, `fit-play-${width}`)
    await page.getByRole('button', { name: 'How to play' }).click()
    await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 })
    const ok = page.getByRole('button', { name: 'Got it!' })
    await ok.scrollIntoViewIfNeeded()
    await expect(ok).toBeInViewport({ ratio: 1 })
  })

test('a big score fits between the buttons', async ({ page }, info) => {
  for (const [width, height] of [[320, 568], [740, 360]] as const) {
    await page.setViewportSize({ width, height })
    if (width === 320) await open(page, round(board(), ['one-0', 'one-0', null], 12_538), 'candy', 12_538)
    await expect(page.locator('.bp-score strong')).toHaveText('12,538')
    await page.waitForTimeout(600)
    const [back, score, best, help] = await Promise.all(
      [page.getByRole('button', { name: 'Back' }), page.locator('.bp-score strong'), page.locator('.bp-best'), page.getByRole('button', { name: 'How to play' })].map(async (l) => (await l.boundingBox())!),
    )
    await shot(page, info, `big-score-${width}`)
    for (const text of [score, best]) {
      expect(text.x).toBeGreaterThanOrEqual(back.x + back.width - 1)
      expect(text.x + text.width).toBeLessThanOrEqual(help.x + 1)
    }
  }
})

test('stays still for players who ask for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, round(board('.#######'), ['one-0', 'one-0', null]))
  await page.getByRole('button', { name: /^single block/ }).first().focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await saved(page))!.score).toBe(11)
  await expect(page.getByText('All clean!')).toBeVisible()
  const canvas = page.locator('.game-canvas canvas')
  if ((await canvas.count()) === 0) return // No WebGL in this browser: the flat board never moves.
  await expect(page.locator('.bp-cheer')).toHaveCSS('opacity', '0')
  await page.waitForTimeout(300)
  const first = await canvas.screenshot()
  await page.waitForTimeout(600)
  expect((await canvas.screenshot()).equals(first)).toBe(true)
})
