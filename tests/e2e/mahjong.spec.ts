import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { SET_IDS } from '../../src/games/mahjong-garden/content/tiles'
import { isDone, newRound, pairsOf, play, recordOf, replay, SHUFFLE, type Round, type RoundRecord } from '../../src/games/mahjong-garden/engine/round'
import { almost, wayToClear } from '../../src/games/mahjong-garden/engine/testing'
import { cornersOf, spotOf, TILE, TILT } from '../../src/games/mahjong-garden/scene/layout'
import { frame, project } from '../../src/platform/three/camera'
import { CHROMIUM_ONLY_REASON, onlyChromium, pickProfile, seedStorage } from './helpers'

/** Mahjong Garden: taking tiles with a finger, a mouse and the keyboard, and the end of a round. */

// Without a graphics card every frame is drawn by the processor, so 3D pages are slow here.
test.beforeEach(() => test.setTimeout(120_000))

const THEMES = ['cozy', 'candy', 'night'] as const
const KEY = 'luna.v1.game.mahjong-garden.luna'

/** `SHOTS_DIR=…` keeps the pictures for somebody to look at. */
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env.SHOTS_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: dir ? join(dir, `${info.project.name}-${name}.png`) : info.outputPath(`${name}.png`) })
}

const wrap = (data: unknown) => JSON.stringify({ schemaVersion: 1, data })
const none = { cleared: 0, best: 0 }

async function open(page: Page, round: Round | null, theme: (typeof THEMES)[number] = 'cozy', set: (typeof SET_IDS)[number] = 'critters'): Promise<void> {
  await seedStorage(page, {
    'luna.v1.profiles': wrap([{ id: 'luna', name: 'Luna', avatar: 'cat', theme, createdAt: 1, totalScore: 0 }]),
    [KEY]: wrap({ level: round?.level ?? 'easy', set, stats: { easy: none, medium: none, hard: none, expert: none }, round: round && recordOf(round) }),
  })
  await page.goto('/?seed=5')
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: /Mahjong Garden/ }).click()
}
const saved = (page: Page): Promise<RoundRecord | null> => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.round, KEY)
const moves = async (page: Page) => (await saved(page))?.moves

/** From a tile to the screen, by the same sums the camera uses. */
async function lens(page: Page, { board }: Round) {
  await page.waitForTimeout(2800) // The pile is built first.
  const box = (await page.locator('.game-opening').boundingBox())!
  const aspect = box.width / box.height
  const camera = frame(cornersOf(board), aspect, TILT)
  return (tile: number) => {
    const { x, y, z } = spotOf(board.places[tile])
    const [u, v] = project([x, y + TILE.height, z], camera, aspect, TILT)
    return { x: box.x + ((u + 1) / 2) * box.width, y: box.y + ((1 - v) / 2) * box.height }
  }
}

/** Taken without thinking until no pair is left. */
function stuck(): Round {
  for (let seed = 0; ; seed++) {
    let round = newRound('easy', seed)
    for (let pairs = pairsOf(round); pairs.length > 0; pairs = pairsOf(round)) round = play(round, pairs.at(-1)!)!
    if (!isDone(round) && play(round, SHUFFLE)) return round
  }
}

test('plays with the keyboard, keeps the round over a reload, and ends on the leaderboard', async ({ page }, info) => {
  const round = almost('easy', 9, 2)
  await open(page, round)
  const way = wayToClear(round)
  const take = async (tiles: readonly number[]) => {
    for (const tile of tiles) {
      await page.locator(`[data-tile="${tile}"]`).focus()
      await page.keyboard.press('Enter')
    }
  }
  await take(way[0])
  await expect.poll(async () => (await moves(page))?.length).toBe(round.moves.length + 1)
  await page.reload()
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Continue Mahjong Garden' }).click()
  await take(way[1].slice(0, 1))
  await shot(page, info, 'focus')
  await take(way[1].slice(1))
  await expect(page.getByText('The whole garden is in bloom!')).toBeVisible()
  expect(await saved(page)).toBeNull()
  await page.waitForTimeout(1900)
  await shot(page, info, 'bloom')
  const dialog = page.getByRole('dialog', { name: 'Your garden blooms!' })
  await expect(dialog.getByRole('img', { name: '3 of 3 stars' })).toBeVisible({ timeout: 30_000 })
  await shot(page, info, 'dialog')
  await dialog.getByRole('button', { name: 'Choose a level' }).click()
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.getByText('You made 1 garden bloom!')).toBeVisible()
})

test('shuffles when no pair is left', async ({ page }, info) => {
  const round = stuck()
  await open(page, round)
  await expect(page.getByText('No pairs left. Shuffle the tiles, or undo.')).toBeVisible()
  await page.waitForTimeout(1500)
  // The button wiggles for as long as it is needed, so do not wait for it to hold still.
  await page.getByRole('button', { name: 'Shuffle' }).click({ force: true })
  await page.waitForTimeout(350)
  await shot(page, info, 'shuffle')
  await expect(page.getByText('All mixed up. There are pairs again!')).toBeVisible()
  expect(await moves(page)).toHaveLength(round.moves.length + 1)
})

test.describe('in the 3D garden', () => {
  test.beforeEach(() => test.skip(!onlyChromium(test.info()), CHROMIUM_ONLY_REASON))

  for (const [i, set] of SET_IDS.entries())
    test(`takes tiles with a mouse, hints and goes back, ${set}`, async ({ page }, info) => {
      await page.setViewportSize(i % 2 ? { width: 1024, height: 768 } : { width: 768, height: 1024 })
      const round = newRound((['easy', 'medium', 'hard', 'expert'] as const)[i], i)
      await open(page, round, THEMES[i % 3], set)
      const at = await lens(page, round)
      const click = async (tile: number) => page.mouse.click(at(tile).x, at(tile).y)
      await shot(page, info, `pile-${set}`)
      // Something is on it: it stays.
      const topped = round.board.places.findIndex((_, tile) => round.board.above[tile].length === 0 && round.board.left[tile].length > 0 && round.board.right[tile].length > 0)
      await click(topped)
      await expect(page.getByText(/That tile is stuck/)).toBeVisible()
      const pairs = pairsOf(round)
      const [a, b] = pairs[0]
      await click(a)
      await expect(page.getByText(/^Now find the same again/)).toBeVisible()
      await page.waitForTimeout(400)
      await shot(page, info, `chosen-${set}`)
      await click(b)
      await expect.poll(() => moves(page)).toEqual([[a, b]])
      await page.waitForTimeout(250)
      await shot(page, info, `meet-${set}`)
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect.poll(() => moves(page)).toEqual([])
      await page.getByRole('button', { name: 'Hint' }).click()
      await page.waitForTimeout(500)
      await shot(page, info, `hint-${set}`)
      expect((await saved(page))?.hints).toBe(1)
    })

  for (const [name, width, height] of [['phone', 375, 667], ['phone on its side', 740, 360], ['tablet', 768, 1024]] as const)
    test(`takes tiles with a finger, on a ${name}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height })
      const round = newRound('expert', 3)
      await open(page, round, 'candy', 'treats')
      const at = await lens(page, round)
      const cdp = await page.context().newCDPSession(page)
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...touchPoints: { x: number; y: number; id: number }[]) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      const finger = (tile: number, off = 0) => ({ x: at(tile).x + off, y: at(tile).y, id: 1 })
      const pressed = page.locator('[aria-pressed="true"]')
      const [a, b] = pairsOf(round)[0]

      // Taken away by the system: nothing is chosen, and the garden still listens.
      await touch('touchStart', finger(a))
      await touch('touchCancel')
      // A finger that slides to another tile changed its mind.
      await touch('touchStart', finger(a))
      await touch('touchMove', finger(b))
      await touch('touchEnd')
      await page.waitForTimeout(300)
      await expect(pressed).toHaveCount(0)

      // A thumb rests on a tile; the other hand plays.
      const thumb = { ...finger(b), id: 2 }
      await touch('touchStart', thumb)
      await touch('touchStart', thumb, finger(a))
      await touch('touchEnd', finger(a)) // Only this one lifts.
      await expect(pressed).toHaveCount(1)
      await touch('touchEnd', thumb)
      await page.waitForTimeout(300)
      expect(await moves(page)).toEqual([])
      await touch('touchStart', finger(a))
      await touch('touchEnd')
      await expect(pressed).toHaveCount(0)

      // A wobble is still a tap.
      await touch('touchStart', finger(a))
      await touch('touchMove', finger(a, 4))
      await touch('touchEnd')
      await expect(pressed).toHaveCount(1)
      await touch('touchStart', finger(b))
      await touch('touchEnd')
      await expect.poll(() => moves(page)).toEqual([[a, b]])
      expect(replay((await saved(page))!)!.there[a]).toBe(false)
      await shot(page, info, `finger-${width}`)
    })
})

for (const [i, [width, height]] of ([[320, 568], [375, 667], [740, 360], [768, 1024], [1440, 900]] as const).entries())
  test(`everything fits at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await open(page, null, THEMES[i % 3], SET_IDS[i % 4])
    await expect(page.getByRole('heading', { name: 'Mahjong Garden' })).toBeVisible()
    await page.waitForTimeout(700)
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await wide()).toBeLessThanOrEqual(0)
    await shot(page, info, `fit-start-${width}`)
    await page.getByRole('radio', { name: /^Expert/ }).click()
    await page.getByRole('button', { name: 'Play Expert' }).click()
    await page.waitForTimeout(2500)
    expect(await wide()).toBeLessThanOrEqual(0)
    for (const name of ['Undo', 'Hint']) await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    // The score keeps clear of the buttons beside it.
    const [back, score, help] = await Promise.all(
      [page.getByRole('button', { name: 'Back' }), page.locator('.mg-score'), page.getByRole('button', { name: 'How to play' })].map(async (l) => (await l.boundingBox())!),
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

test('stays still for players who ask for less motion', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const round = almost('medium', 2, 14)
  await open(page, round, 'night', 'garden')
  await expect(page.getByRole('button', { name: 'Hint' })).toBeVisible()
  const canvas = page.locator('.game-canvas canvas')
  test.skip((await canvas.count()) === 0, 'No WebGL in this browser: the flat tiles never move')
  await page.waitForTimeout(1200)
  const first = await canvas.screenshot()
  await page.waitForTimeout(600)
  expect((await canvas.screenshot()).equals(first)).toBe(true)
  // Taking a pair shows at once what grew, and then nothing moves.
  for (const tile of wayToClear(round)[0]) await page.locator(`[data-tile="${tile}"]`).evaluate((b: HTMLButtonElement) => b.click())
  await expect.poll(async () => (await moves(page))?.length).toBe(round.moves.length + 1)
  await page.waitForTimeout(800)
  const after = await canvas.screenshot()
  expect(after.equals(first)).toBe(false)
  await page.waitForTimeout(500)
  expect((await canvas.screenshot()).equals(after)).toBe(true)
  await shot(page, info, 'calm')
})
