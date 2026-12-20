import { expect, test } from '@playwright/test'
import {
  CHROMIUM_ONLY_REASON,
  EASY_SEED,
  boardMarks,
  createProfile,
  playDifficulty,
  puzzleFor,
  solve,
  tapCell,
  wrongCellInRow,
} from './helpers'
import { startDeployment } from './staticServer'

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', CHROMIUM_ONLY_REASON)
})

test('after one visit the app loads offline and a puzzle can be won', async ({ page, context }) => {
  const puzzle = puzzleFor('easy', EASY_SEED)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))

  await context.setOffline(true)
  await page.goto(`/?seed=${EASY_SEED}`) // a full reload with no network
  await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible()

  await createProfile(page, 'Luna')
  await playDifficulty(page, 'Easy')
  await solve(page, puzzle)
  await expect(page.getByRole('heading', { name: 'You found them all!' })).toBeVisible()
  await context.setOffline(false)
})

test('a new deploy waits while a puzzle is being played and applies on the next launch', async ({ page }) => {
  test.setTimeout(60_000)
  const deployment = await startDeployment()
  const puzzle = puzzleFor('easy', EASY_SEED)
  try {
    await page.goto(`${deployment.url}/?seed=${EASY_SEED}`)
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    // A worker only holds back its successor once it controls a page, so take the second visit.
    await page.reload()
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
    await expect(page.locator('meta[name="build"]')).toHaveAttribute('content', 'A')

    await createProfile(page, 'Luna')
    await playDifficulty(page, 'Easy')
    const cell = wrongCellInRow(puzzle, 2)
    await tapCell(page, cell)
    const marks = await boardMarks(page)

    const navigations: string[] = []
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) navigations.push(frame.url())
    })

    // Deploy build B; the browser notices the changed sw.js and installs it in the background.
    deployment.deployNext()
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      await reg?.update()
    })
    await page.waitForFunction(
      async () => (await navigator.serviceWorker.getRegistration())?.waiting != null,
      undefined,
      { timeout: 15_000 },
    )

    // It is waiting, and the player was never interrupted: no navigation, same board, still A.
    await page.waitForTimeout(1500)
    expect(navigations).toEqual([])
    expect(await boardMarks(page)).toEqual(marks)
    await expect(page.locator('meta[name="build"]')).toHaveAttribute('content', 'A')

    // The next launch (a fresh page load) applies it before anything renders. If the swap is slower
    // than the launch's 1.5s patience (a busy machine), that launch renders A and the one after gets B.
    let build: string | null = null
    for (let launch = 0; launch < 3 && build !== 'B'; launch++) {
      await page.goto(`${deployment.url}/?seed=${EASY_SEED}`)
      await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible()
      build = await page.locator('meta[name="build"]').getAttribute('content')
    }
    expect(build).toBe('B')
    await expect(page.getByRole('heading', { name: "Who's playing?" })).toBeVisible()

    // And the puzzle in progress is still there.
    await page.getByRole('button', { name: /Luna/ }).click()
    await playDifficulty(page, 'Easy')
    expect(await boardMarks(page)).toEqual(marks)
  } finally {
    await deployment.close()
  }
})
