import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { DEALS } from '../../src/games/paw-solitaire/content/deals'
import { DECK_IDS } from '../../src/games/paw-solitaire/content/decks'
import { LEVELS } from '../../src/games/paw-solitaire/engine/levels'
import { newRound, recordOf, replay, type Round, type RoundRecord } from '../../src/games/paw-solitaire/engine/round'
import { COLUMNS, lifted, STOCK, targets, WASTE, type Move } from '../../src/games/paw-solitaire/engine/table'
import { almost, playAll, wayToWin } from '../../src/games/paw-solitaire/engine/testing'
import { arrange, CARD, cornersOf, goalOf, placesOf, TILT, type Nook } from '../../src/games/paw-solitaire/scene/layout'
import { frame, project } from '../../src/platform/three/camera'
import { CHROMIUM_ONLY_REASON, onlyChromium, pickProfile, seedStorage } from './helpers'

/** Paw Solitaire: cards moved with a finger, a mouse and the keyboard, and the end of a round. */

// Without a graphics card every frame is drawn by the processor, so 3D pages are slow here.
test.beforeEach(() => test.setTimeout(120_000))

const THEMES = ['cozy', 'candy', 'night'] as const
const KEY = 'luna.v1.game.paw-solitaire.luna'

/** `SHOTS_DIR=…` keeps the pictures for somebody to look at. */
async function shot(page: Page, info: TestInfo, name: string): Promise<void> {
  const dir = process.env.SHOTS_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: dir ? join(dir, `${info.project.name}-${name}.png`) : info.outputPath(`${name}.png`) })
}

const wrap = (data: unknown) => JSON.stringify({ schemaVersion: 1, data })
const none = { won: 0, best: 0 }

async function open(page: Page, round: Round | null, theme: (typeof THEMES)[number] = 'cozy', deck: (typeof DECK_IDS)[number] = 'paws'): Promise<void> {
  await seedStorage(page, {
    'luna.v1.profiles': wrap([{ id: 'luna', name: 'Luna', avatar: 'cat', theme, createdAt: 1, totalScore: 0 }]),
    [KEY]: wrap({ level: round?.level ?? 'easy', deck, stats: { easy: none, medium: none, hard: none, expert: none }, round: round && recordOf(round) }),
  })
  await page.goto('/?seed=5')
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: /Paw Solitaire/ }).click()
}
const saved = (page: Page): Promise<RoundRecord | null> => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).data.round, KEY)
const moves = async (page: Page) => (await saved(page))?.moves

/** From the table to the screen, by the same sums the camera uses. */
async function lens(page: Page, round: Round) {
  await page.waitForTimeout(2500) // The cards are dealt first.
  const box = (await page.locator('.game-opening').boundingBox())!
  const aspect = box.width / box.height
  const plan = arrange(aspect)
  const camera = frame(cornersOf(plan), aspect, TILT)
  const { table } = round
  const places = placesOf(table, plan, LEVELS[round.level].turn)
  const at = ({ x, z }: Nook) => {
    const [u, v] = project([x, CARD.thick, z], camera, aspect, TILT)
    return { x: box.x + ((u + 1) / 2) * box.width, y: box.y + ((1 - v) / 2) * box.height }
  }
  return {
    /** The top strip of the first card that moves, where a covered card can be seen too. */
    from: ([pile, , count]: Move) => {
      if (pile === STOCK) return at(plan.piles[STOCK])
      const place = places[lifted(table, pile, count)![0]]
      return at({ x: place.x, z: place.z - 0.5 })
    },
    to: ([, pile]: Move) => {
      const goal = goalOf(table, plan, places, pile)
      return at({ x: goal.x + 0.2, z: goal.z - 0.3 })
    },
  }
}

/** A round where the next move of the way to win takes a card to a column. */
function beforeAColumnMove(level: 'easy' | 'medium'): { round: Round; move: Move } {
  const start = newRound(level, DEALS[level][5])
  const way = wayToWin(start)
  const i = way.findIndex(([from, to, count], n) => n > 4 && from < COLUMNS && to < COLUMNS && count > 1)
  return { round: playAll(start, way.slice(0, i)), move: way[i] }
}

test('plays with the keyboard, keeps the round over a reload, and ends on the leaderboard', async ({ page }, info) => {
  const round = almost('easy', DEALS.easy[0], 6)
  await open(page, round)
  const [first, ...rest] = wayToWin(round)
  const press = async ([from, , count]: Move, now: Round) => {
    const place = from < COLUMNS ? now.table.columns[from].cards.length - count : 0
    await page.locator(`[data-spot="${from}.${place}"]`).focus()
    await page.keyboard.press('Enter')
  }
  await press(first, round)
  await expect.poll(async () => (await moves(page))?.length).toBe(round.moves.length + 1)
  await shot(page, info, 'focus')
  await page.reload()
  await pickProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Continue Paw Solitaire' }).click()
  expect(rest.length).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'All home!' }).click()
  await expect(page.getByText('Every card is home!')).toBeVisible()
  expect(await saved(page)).toBeNull()
  await page.waitForTimeout(1900)
  await shot(page, info, 'leap')
  const dialog = page.getByRole('dialog', { name: 'Everybody is home!' })
  await expect(dialog.getByRole('img', { name: '3 of 3 stars' })).toBeVisible({ timeout: 30_000 })
  await shot(page, info, 'dialog')
  await dialog.getByRole('button', { name: 'Choose a level' }).click()
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.getByText('You brought everybody home 1 time!')).toBeVisible()
})

test.describe('on the 3D table', () => {
  test.beforeEach(() => test.skip(!onlyChromium(test.info()), CHROMIUM_ONLY_REASON))

  for (const [i, deck] of DECK_IDS.entries())
    test(`drags with a mouse, shows where a card fits, and takes it back, ${deck}`, async ({ page }, info) => {
      await page.setViewportSize(i % 2 ? { width: 1024, height: 768 } : { width: 768, height: 1024 })
      const { round, move } = beforeAColumnMove('medium')
      await open(page, round, THEMES[i % 3], deck)
      const at = await lens(page, round)
      const [from, to] = [at.from(move), at.to(move)]
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      // Let go where nothing takes it: it goes back.
      await page.mouse.move(from.x + 30, from.y + 30, { steps: 4 })
      await page.mouse.move(5, 500, { steps: 6 })
      await page.waitForTimeout(400)
      await shot(page, info, `drag-${deck}`)
      await page.mouse.up()
      await page.waitForTimeout(400)
      expect(await moves(page)).toHaveLength(round.moves.length)

      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(to.x, to.y, { steps: 8 })
      await page.waitForTimeout(400)
      await shot(page, info, `fits-${deck}`)
      await page.mouse.up()
      await expect.poll(async () => (await moves(page))?.at(-1)).toEqual([...move])
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect.poll(async () => (await moves(page))?.length).toBe(round.moves.length)
      await page.getByRole('button', { name: 'Hint' }).click()
      await page.waitForTimeout(500)
      await shot(page, info, `hint-${deck}`)
      expect((await saved(page))?.hints).toBe(1)
    })

  test('lets go of a held card when the table changes, and survives a card leaving the keyboard', async ({ page }) => {
    // The one turned card, and a place for it.
    const start = newRound('easy', DEALS.easy[5])
    const way = wayToWin(start)
    const i = way.findIndex(([from], n) => from === WASTE && way[n - 1]?.[0] === STOCK && playAll(start, way.slice(0, n)).table.waste.length === 1)
    const round = playAll(start, way.slice(0, i))
    await open(page, round)
    const at = await lens(page, round)
    const [from, to] = [at.from(way[i]), at.to(way[i])]
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 })
    await page.getByRole('button', { name: 'Undo' }).evaluate((b: HTMLButtonElement) => b.click())
    await expect.poll(async () => (await moves(page))?.length).toBe(i - 1)
    await page.mouse.move(to.x, to.y, { steps: 4 })
    await page.mouse.up()
    await page.waitForTimeout(300)
    expect(await moves(page)).toHaveLength(i - 1)

    // Turn it again, and play it from the keyboard: its pile is empty then.
    await page.locator(`[data-spot="${STOCK}.0"]`).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect.poll(async () => (await moves(page))?.at(-1)?.[0]).toBe(WASTE)
    await page.waitForTimeout(500)
    await expect(page.locator('.game-canvas canvas')).toBeVisible()
  })

  for (const [name, width, height] of [['phone', 375, 667], ['phone on its side', 740, 360], ['tablet', 768, 1024]] as const)
    test(`taps and drags with a finger, on a ${name}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height })
      const { round, move } = beforeAColumnMove('easy')
      await open(page, round)
      const at = await lens(page, round)
      const cdp = await page.context().newCDPSession(page)
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...touchPoints: { x: number; y: number; id: number }[]) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      const [from, to] = [{ ...at.from(move), id: 1 }, { ...at.to(move), id: 1 }]
      const count = async () => (await moves(page))!.length
      const start = round.moves.length

      // Taken away by the system in the middle of a drag: the cards go back, and the table still listens.
      await touch('touchStart', from)
      await touch('touchMove', to)
      await touch('touchCancel')
      await page.waitForTimeout(300)
      expect(await count()).toBe(start)

      // A wobble is still a tap: the pack turns.
      const pack = { ...at.from([STOCK, 0, 0]), id: 1 }
      if (round.table.stock.length + round.table.waste.length > 0) {
        await touch('touchStart', pack)
        await touch('touchMove', { ...pack, x: pack.x + 4 })
        await touch('touchEnd')
        await expect.poll(count).toBe(start + 1)
      }
      const before = await count()
      await touch('touchStart', from)
      await touch('touchMove', { ...from, x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })
      await touch('touchMove', to)
      await page.waitForTimeout(300)
      await shot(page, info, `finger-${width}`)
      await touch('touchEnd')
      await expect.poll(async () => (await moves(page))?.at(-1)).toEqual([...move])
      expect(await count()).toBe(before + 1)

      // A tap sends a card on its way.
      const now = replay((await saved(page))!)!
      const [next] = now.table.columns.flatMap(({ cards }, pile) =>
        cards.flatMap((_, i): Move[] => targets(now.table, pile, i + 1).slice(0, 1).map((to) => [pile, to, i + 1])),
      )
      const finger = { ...(await lens(page, now)).from(next), id: 1 }
      await touch('touchStart', finger)
      await touch('touchEnd')
      await expect.poll(async () => (await moves(page))?.at(-1)).toEqual([...next])
    })
})

for (const [i, [width, height]] of ([[320, 568], [375, 667], [740, 360], [768, 1024], [1440, 900]] as const).entries())
  test(`everything fits at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await open(page, null, THEMES[i % 3], DECK_IDS[i % 4])
    await expect(page.getByRole('heading', { name: 'Paw Solitaire' })).toBeVisible()
    await page.waitForTimeout(700)
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await wide()).toBeLessThanOrEqual(0)
    await shot(page, info, `fit-start-${width}`)
    await page.getByRole('radio', { name: /^Expert/ }).click()
    await page.getByRole('button', { name: 'Play Expert' }).click()
    await page.waitForTimeout(2000)
    expect(await wide()).toBeLessThanOrEqual(0)
    for (const name of ['Undo', 'Hint']) await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    // The score keeps clear of the buttons beside it.
    const [back, score, help] = await Promise.all(
      [page.getByRole('button', { name: 'Back' }), page.locator('.ps-score'), page.getByRole('button', { name: 'How to play' })].map(async (l) => (await l.boundingBox())!),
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
  const { round } = beforeAColumnMove('medium')
  await open(page, round, 'night', 'space')
  await expect(page.getByRole('button', { name: 'Hint' })).toBeVisible()
  const canvas = page.locator('.game-canvas canvas')
  test.skip((await canvas.count()) === 0, 'No WebGL in this browser: the flat cards never move')
  await page.waitForTimeout(1200)
  const first = await canvas.screenshot()
  await page.waitForTimeout(600)
  expect((await canvas.screenshot()).equals(first)).toBe(true)
  // The hint is a light that stays, not a hop.
  await page.getByRole('button', { name: 'Hint' }).click()
  await page.waitForTimeout(500)
  const hinted = await canvas.screenshot()
  expect(hinted.equals(first)).toBe(false)
  await page.waitForTimeout(500)
  expect((await canvas.screenshot()).equals(hinted)).toBe(true)
  await shot(page, info, 'calm-hint')
})
