import { expect, test } from '@playwright/test'
import {
  EASY_SEED,
  boardRegions,
  cellAt,
  createProfile,
  doubleTapCell,
  dragAcross,
  expertFixture,
  findSeed,
  heartsLabel,
  markOf,
  playDifficulty,
  puzzleFor,
  seedStorage,
  solve,
  solutionCells,
  tapCell,
  wrongCellInRow,
} from './helpers'

test('full flow: profile, drag-mark, wrong guess, win, score banked', async ({ page }) => {
  const puzzle = puzzleFor('easy', EASY_SEED)
  await page.goto(`/?seed=${EASY_SEED}`)
  await page.getByRole('heading', { name: "Who's playing?" }).waitFor()
  await createProfile(page, 'Luna')
  await playDifficulty(page, 'Easy')

  // Drag-mark the non-solution cells of the top row.
  const topRow = [0, 1, 2, 3, 4, 5].filter((i) => i !== solutionCells(puzzle)[0])
  const contiguous = topRow.filter((i) => i > solutionCells(puzzle)[0])
  await dragAcross(page, contiguous)
  for (const i of contiguous) expect(await markOf(page, i)).toBe('x')

  // A single tap toggles a black X on and off; Undo brings it back.
  const tapped = wrongCellInRow(puzzle, 2)
  await tapCell(page, tapped)
  expect(await markOf(page, tapped)).toBe('x')
  await tapCell(page, tapped)
  expect(await markOf(page, tapped)).toBe('empty')
  await page.getByRole('button', { name: /undo/i }).click()
  expect(await markOf(page, tapped)).toBe('x')
  await page.getByRole('button', { name: /undo/i }).click()

  // A single tap on an animal's tile is just an X (no heart lost); double-tapping that X finds the animal.
  const hidden = solutionCells(puzzle)[3]
  await tapCell(page, hidden)
  expect(await markOf(page, hidden)).toBe('x')
  await expect(heartsLabel(page)).toHaveAttribute('aria-label', '5 of 5 hearts left')
  await doubleTapCell(page, hidden)
  await expect(cellAt(page, hidden)).toHaveAttribute('data-mark', 'found')

  // Double-tap a wrong cell: red X, one heart gone.
  await expect(heartsLabel(page)).toHaveAttribute('aria-label', '5 of 5 hearts left')
  const wrong = wrongCellInRow(puzzle, 1)
  await doubleTapCell(page, wrong)
  await expect(cellAt(page, wrong)).toHaveAttribute('data-mark', 'red')
  await expect(heartsLabel(page)).toHaveAttribute('aria-label', '4 of 5 hearts left')

  // Find every animal.
  await solve(page, puzzle)
  await expect(page.getByRole('heading', { name: 'You found them all!' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to games' }).last().click()
  await expect(page.getByRole('heading', { name: 'Hi, Luna!' })).toBeVisible()

  // The score was banked on the profile.
  await page.getByRole('button', { name: 'Switch profile' }).click()
  const bubble = page.getByRole('button', { name: /Luna/ })
  const text = (await bubble.innerText()).replace(/,/g, '')
  const banked = Number(/⭐\s*(\d+)/.exec(text)?.[1])
  expect(banked).toBeGreaterThan(0)
})

test('losing: two wrong guesses on Expert end the puzzle and a new puzzle looks different', async ({ page }) => {
  const seed = findSeed('expert')
  const puzzle = puzzleFor('expert', seed)
  const fixture = expertFixture()
  await seedStorage(page, {
    'luna.v1.profiles': fixture.profiles,
    [`luna.v1.game.hide-seek.${fixture.profileId}`]: fixture.save,
  })
  await page.goto(`/?seed=${seed}`)
  await page.getByRole('button', { name: /Luna/ }).click()
  await playDifficulty(page, 'Expert')
  const before = await boardRegions(page)
  expect(before).toHaveLength(100)

  await expect(heartsLabel(page)).toHaveAttribute('aria-label', '2 of 2 hearts left')
  await doubleTapCell(page, wrongCellInRow(puzzle, 0))
  await expect(heartsLabel(page)).toHaveAttribute('aria-label', '1 of 2 hearts left')
  await doubleTapCell(page, wrongCellInRow(puzzle, 1))

  await expect(page.getByRole('heading', { name: 'Out of hearts!' })).toBeVisible()
  await page.getByRole('button', { name: 'New puzzle' }).click()
  await expect(page.getByRole('heading', { name: 'Out of hearts!' })).toBeHidden()
  await expect(heartsLabel(page)).toHaveAttribute('aria-label', '2 of 2 hearts left', { timeout: 15_000 })
  const after = await boardRegions(page)
  expect(after).toHaveLength(100)
  expect(after).not.toEqual(before)
})
