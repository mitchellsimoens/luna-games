import { expect, test } from '@playwright/test'
import {
  EASY_SEED,
  boardMarks,
  cellAt,
  createProfile,
  doubleTapCell,
  dragAcross,
  heartsLabel,
  markOf,
  pickProfile,
  playDifficulty,
  puzzleFor,
  scoreLabel,
  solutionCells,
  tapCell,
  wrongCellInRow,
} from './helpers'

test('reloading mid-puzzle restores marks, found animals, red X, lives and score', async ({ page }) => {
  const puzzle = puzzleFor('easy', EASY_SEED)
  const found = solutionCells(puzzle)[0]
  const xs = [wrongCellInRow(puzzle, 2), wrongCellInRow(puzzle, 3), wrongCellInRow(puzzle, 4)]
  const red = wrongCellInRow(puzzle, 5)

  await page.goto(`/?seed=${EASY_SEED}`)
  await createProfile(page, 'Luna')
  await playDifficulty(page, 'Easy')

  for (const cell of xs) await tapCell(page, cell)
  await doubleTapCell(page, found)
  await doubleTapCell(page, red)
  await expect(cellAt(page, found)).toHaveAttribute('data-mark', 'found')
  await expect(cellAt(page, red)).toHaveAttribute('data-mark', 'red')
  await expect(heartsLabel(page)).toHaveAttribute('aria-label', '4 of 5 hearts left')

  const marks = await boardMarks(page)
  const hearts = await heartsLabel(page).getAttribute('aria-label')
  const score = await scoreLabel(page).getAttribute('aria-label')
  expect(marks.filter((m) => m === 'x')).toHaveLength(3)
  expect(score).not.toBe('Score 0')

  await page.reload()
  await pickProfile(page, 'Luna')
  await playDifficulty(page, 'Easy')

  expect(await boardMarks(page)).toEqual(marks)
  await expect(heartsLabel(page)).toHaveAttribute('aria-label', hearts!)
  await expect(scoreLabel(page)).toHaveAttribute('aria-label', score!)
  await expect(page.getByRole('button', { name: /^Hint, 3 left/ })).toBeVisible()
})

test('a drag still in progress at reload is dropped, not saved', async ({ page }) => {
  const puzzle = puzzleFor('easy', EASY_SEED)
  const row = 3
  const cells = [0, 1, 2].map((c) => row * puzzle.n + c).filter((i) => puzzle.solution[row] !== i % puzzle.n)
  await page.goto(`/?seed=${EASY_SEED}`)
  await createProfile(page, 'Luna')
  await playDifficulty(page, 'Easy')

  await dragAcross(page, cells, true) // finger still down
  await page.reload()
  await pickProfile(page, 'Luna')
  await playDifficulty(page, 'Easy')

  // Only the first touch (a plain toggle) could ever have been saved; the painted rest is gone.
  for (const cell of cells.slice(1)) expect(await markOf(page, cell)).toBe('empty')
  expect((await boardMarks(page)).filter((m) => m === 'x').length).toBeLessThanOrEqual(1)
})
