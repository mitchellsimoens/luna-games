import { expect, type Locator, type Page, type TestInfo } from '@playwright/test'
import { generatePuzzle } from '../../src/games/hide-seek/engine/generate'
import type { Difficulty, Puzzle } from '../../src/games/hide-seek/engine/types'

/** Same options the web worker uses, so Node and the browser build the identical puzzle. */
const WORKER_OPTIONS = { maxAttempts: 1000, deadlineMs: 2500 } as const

export const EASY_SEED = 1234

export function puzzleFor(difficulty: Difficulty, seed: number): Puzzle {
  const puzzle = generatePuzzle(difficulty, seed, WORKER_OPTIONS)
  if (!puzzle) throw new Error(`seed ${seed} did not produce a ${difficulty} puzzle`)
  return puzzle
}

/** First seed (from `from`) that the worker would generate rather than fall back on. */
export function findSeed(difficulty: Difficulty, from = 1): number {
  for (let seed = from; seed < from + 200; seed++) {
    if (generatePuzzle(difficulty, seed, WORKER_OPTIONS)) return seed
  }
  throw new Error(`no ${difficulty} seed found`)
}

export const solutionCells = (p: Puzzle): number[] => p.solution.map((col, row) => row * p.n + col)

/** A cell in `row` that is not the animal's spot. */
export const wrongCellInRow = (p: Puzzle, row: number): number => row * p.n + ((p.solution[row] + 1) % p.n)

export const cellAt = (page: Page, index: number): Locator => page.locator(`[data-cell="${index}"]`)

async function centre(page: Page, index: number): Promise<{ x: number; y: number }> {
  const cell = cellAt(page, index)
  await cell.scrollIntoViewIfNeeded()
  const box = await cell.boundingBox()
  if (!box) throw new Error(`cell ${index} has no box`)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

export async function tapCell(page: Page, index: number): Promise<void> {
  const { x, y } = await centre(page, index)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  // A single tap's X appears once the 320ms double-tap window has passed.
  await page.waitForTimeout(400)
}

/** Two pointer taps on one cell back to back, well inside the 320ms window. */
export async function doubleTapCell(page: Page, index: number): Promise<void> {
  const { x, y } = await centre(page, index)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.up()
  await page.mouse.down()
  await page.mouse.up()
}

/** Press on the first cell, glide over the rest, and (unless `hold`) lift. */
export async function dragAcross(page: Page, indices: number[], hold = false): Promise<void> {
  const [first, ...rest] = indices
  const start = await centre(page, first)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  for (const index of rest) {
    const p = await centre(page, index)
    await page.mouse.move(p.x, p.y, { steps: 4 })
  }
  if (!hold) await page.mouse.up()
}

export const markOf = (page: Page, index: number): Promise<string | null> =>
  cellAt(page, index).getAttribute('data-mark')

export async function boardMarks(page: Page): Promise<string[]> {
  return page.locator('[data-cell]').evaluateAll((els) => els.map((e) => e.getAttribute('data-mark') ?? ''))
}

export async function boardRegions(page: Page): Promise<string[]> {
  return page.locator('[data-cell]').evaluateAll((els) => els.map((e) => e.getAttribute('data-region') ?? ''))
}

export const heartsLabel = (page: Page): Locator => page.getByRole('img', { name: /hearts left/ })
export const scoreLabel = (page: Page): Locator => page.getByRole('img', { name: /^Score \d+/ })

export async function createProfile(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Add' }).click()
  await page.getByLabel('Name').fill(name)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: `Hi, ${name}!` })).toBeVisible()
}

/** After a reload there is no current player: pick them from the "Who's playing?" screen. */
export async function pickProfile(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(name) }).click()
  await expect(page.getByRole('heading', { name: `Hi, ${name}!` })).toBeVisible()
}

export async function playDifficulty(page: Page, label: 'Easy' | 'Medium' | 'Hard' | 'Expert'): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${label}`) }).click({ timeout: 10_000 })
  await page.getByRole('button', { name: new RegExp(`(Play|Continue) ${label}`) }).click({ timeout: 10_000 })
  await expect(page.getByRole('group', { name: 'Puzzle board' })).toBeVisible({ timeout: 15_000 })
}

/** Double-tap every solution cell in order; the last one wins. */
export async function solve(page: Page, puzzle: Puzzle): Promise<void> {
  for (const cell of solutionCells(puzzle)) await doubleTapCell(page, cell)
}

export function onlyChromium(testInfo: TestInfo): boolean {
  return testInfo.project.name === 'chromium-desktop'
}

export const CHROMIUM_ONLY_REASON =
  'Service workers and WebGL are unreliable in Playwright WebKit; this spec runs on chromium-desktop only.'

const NOW = 1_800_000_000_000

/** A saved player with Expert already unlocked (5 Hard wins), seeded before the app starts. */
export function expertFixture(name = 'Luna'): { profiles: string; save: string; profileId: string } {
  const profileId = 'fixture-luna'
  const profiles = JSON.stringify({
    schemaVersion: 1,
    data: [{ id: profileId, name, avatar: 'cat', theme: 'cozy', createdAt: NOW, totalScore: 0 }],
  })
  const stat = (won: number) => ({ played: won, won, bestScore: 0 })
  const save = JSON.stringify({
    schemaVersion: 1,
    data: {
      xp: 0,
      level: 1,
      unlockedAnimals: ['cat'],
      activeAnimal: 'cat',
      stats: { easy: stat(0), medium: stat(0), hard: stat(5), expert: stat(0) },
      inProgress: null,
    },
  })
  return { profiles, save, profileId }
}

/** Seed localStorage once (not again after reloads) before any page script runs. */
export async function seedStorage(page: Page, entries: Record<string, string>): Promise<void> {
  await page.addInitScript((data: Record<string, string>) => {
    if (sessionStorage.getItem('e2e-seeded')) return
    sessionStorage.setItem('e2e-seeded', '1')
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value)
  }, entries)
}
