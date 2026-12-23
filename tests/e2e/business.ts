import { expect, type Page } from '@playwright/test'
import { buildGrid, distanceField, nextTile, sameTile, soak, TILE, type Pack, type Tile, type World } from '../../src/engines/business-sim/headless'
import { loadCornerCafe, samplePlan as cafePlan } from '../../src/games/corner-cafe/pack/pack'
import { loadHarborHouse, samplePlan as hotelPlan } from '../../src/games/harbor-house/pack/pack'
import { pickProfile, seedStorage } from './helpers'

export interface Game {
  id: string
  title: string
  pack: Pack
  plan: string[]
  helper: string
  helperName: string
}
export const GAMES: readonly [Game, Game] = [
  { id: 'harbor-house', title: 'Harbor House', pack: loadHarborHouse(), plan: hotelPlan, helper: 'Hire a room helper', helperName: 'Room helper' },
  { id: 'corner-cafe', title: 'Corner Café', pack: loadCornerCafe(), plan: cafePlan, helper: 'Hire a barista', helperName: 'Barista' },
]
export const [hotel, cafe] = GAMES
export const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } }
const PROFILE = 'fixture-luna'

export const playing = (page: Page) => page.locator('.biz[data-phase="playing"]')
export const saveKey = (game: Game) => `luna.v1.game.${game.id}.${PROFILE}`

export async function readSave(page: Page, key: string): Promise<World> {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).data, key)
}

/** A save made by really playing for a minute, with money to spend. */
export function savedGame(game: Game): Record<string, string> {
  const world = soak(game.pack, { seed: 3, ticks: 1200, policy: { shoppingList: [], works: true } })
  return storageFor(game, { ...world, wallet: 500 })
}

export function storageFor(game: Game, data: World): Record<string, string> {
  return {
    'luna.v1.profiles': JSON.stringify({
      schemaVersion: 1,
      data: [{ id: PROFILE, name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1_800_000_000_000, totalScore: 0 }],
    }),
    [saveKey(game)]: JSON.stringify({ schemaVersion: 1, data }),
  }
}

export async function openGame(page: Page, game: Game, verb: 'Play' | 'Continue'): Promise<void> {
  await page.getByRole('button', { name: `${verb} ${game.title}` }).click()
  await expect(playing(page)).toBeVisible({ timeout: 20_000 })
}

export async function openSaved(page: Page, game: Game, entries = savedGame(game)): Promise<void> {
  await seedStorage(page, entries)
  await page.goto('/')
  await pickProfile(page, 'Luna')
  await openGame(page, game, 'Continue')
}

/** Presses a job's Go button once it is there. The list pauses the game, so it is closed between looks. */
export async function goWhenReady(page: Page, name: string, timeout: number): Promise<void> {
  await expect(async () => {
    await page.getByRole('button', { name: /^Jobs/ }).click()
    const go = page.getByRole('button', { name })
    // The whole list is there as soon as the panel is.
    await expect(page.getByRole('dialog', { name: /Jobs/ })).toBeVisible()
    const ready = (await go.count()) > 0 && (await go.isEnabled())
    await (ready ? go : page.getByRole('button', { name: 'Close' })).click()
    expect(ready).toBe(true)
  }).toPass({ timeout, intervals: [1000] })
}

/** The game as it is this moment. Pausing saves it. */
export async function look(page: Page, game: Game): Promise<World> {
  await page.getByRole('button', { name: 'Pause' }).click()
  const world = await readSave(page, saveKey(game))
  await page.getByRole('button', { name: 'Close' }).click()
  return world
}

/** Waits for something that lasts. The game saves itself every ten seconds, so this never holds it up. */
export async function savedUntil(page: Page, game: Game, what: string, ready: (w: World) => boolean, timeout: number): Promise<World> {
  let world = await readSave(page, saveKey(game))
  await expect(async () => {
    world = await readSave(page, saveKey(game))
    expect(ready(world), what).toBe(true)
  }).toPass({ timeout, intervals: [500] })
  return world
}

/** Waits for something that may be over in seconds, by looking again and again. Each look pauses the game. */
export async function lookUntil(page: Page, game: Game, what: string, ready: (w: World) => boolean, timeout: number): Promise<World> {
  let world = await look(page, game)
  await expect(async () => {
    world = await look(page, game)
    expect(ready(world), what).toBe(true)
  }).toPass({ timeout, intervals: [500] })
  return world
}

export const playerOf = (w: World) => w.actors.find((a) => a.kind === 'player')!
export const playerTile = (w: World): Tile => {
  const { x, y } = playerOf(w).pos
  return { x: Math.floor(x / TILE), y: Math.floor(y / TILE) }
}

const FULL_TILT_PX = 60

/** Walks one way for a moment: with a drag on a touch screen, and an arrow key anywhere else. */
export async function stride(page: Page, axis: 'x' | 'y', way: 1 | -1, ms: number): Promise<void> {
  // Not maxTouchPoints: that is 0 in Playwright's WebKit, even as an iPhone.
  const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
  if (!touch) {
    const key = axis === 'x' ? (way > 0 ? 'ArrowRight' : 'ArrowLeft') : way > 0 ? 'ArrowDown' : 'ArrowUp'
    return page.keyboard.press(key, { delay: ms })
  }
  const { width, height } = page.viewportSize()!
  const [x, y] = [width / 2, height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + (axis === 'x' ? way * FULL_TILT_PX : 0), y + (axis === 'y' ? way * FULL_TILT_PX : 0), { steps: 3 })
  await page.waitForTimeout(ms) // How long the finger stays down.
  await page.mouse.up()
}

/** A little over the fastest walk, so each stride falls short of the target and the next one closes in. */
const TILES_PER_SECOND = 4.5
/** Any further from the middle of a tile, and the player's side would catch on a wall when they turn. */
const CLOSE_ENOUGH = 0.2

/** Walks in a straight line from where the player was last seen to the middle of a tile, looking where the player is after every stride. */
async function walkLine(page: Page, game: Game, from: World, axis: 'x' | 'y', tile: number): Promise<World> {
  const gapIn = (w: World) => tile + 0.5 - playerOf(w).pos[axis] / TILE
  let world = from
  await expect(async () => {
    const gap = gapIn(world)
    if (Math.abs(gap) > CLOSE_ENOUGH) {
      await stride(page, axis, gap > 0 ? 1 : -1, Math.max(30, (Math.abs(gap) / TILES_PER_SECOND) * 1000))
      world = await look(page, game)
    }
    expect(Math.abs(gapIn(world)), `tiles still to go to ${axis} ${tile}`).toBeLessThanOrEqual(CLOSE_ENOUGH)
  }).toPass({ timeout: 30_000, intervals: [0] })
  return world
}

/** Where to turn on the shortest way to a tile, around the furniture. The tile itself comes last. */
function turns(game: Game, world: World, to: Tile): Tile[] {
  const grid = buildGrid(game.pack, world.zones)
  const field = distanceField(grid, to)
  const path = [playerTile(world)]
  while (!sameTile(path.at(-1)!, to)) {
    const next = nextTile(grid, field, path.at(-1)!)
    if (!next) throw new Error(`no way from ${JSON.stringify(path[0])} to ${JSON.stringify(to)}`)
    path.push(next)
  }
  return path.filter((_, i) => {
    const [before, after] = [path[i - 1], path[i + 1]]
    return !after || !before || (before.x !== after.x && before.y !== after.y)
  })
}

/** Steers the player to a tile by hand, straight line by straight line. */
export async function walkTo(page: Page, game: Game, to: Tile): Promise<World> {
  let world = await look(page, game)
  for (const { x, y } of turns(game, world, to)) {
    world = await walkLine(page, game, world, 'x', x)
    world = await walkLine(page, game, world, 'y', y)
  }
  return world
}

/** Buys something in the real Upgrades panel. */
export async function buy(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: /^Upgrades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^Buy ${label} for`) }).click()
  await expect(page.getByText(`You got: ${label}`)).toBeAttached()
  await page.getByRole('button', { name: 'Close' }).click()
}

/** The café a few minutes in, with money for the bakery and no bakery yet. */
export function savedBeforeBakery(): World {
  const world = soak(cafe.pack, { seed: 3, ticks: 1200, policy: { shoppingList: [], works: true } })
  expect(world.levels.bakery, 'no bakery yet in the prepared save').toBeUndefined()
  return { ...world, wallet: 200 }
}
