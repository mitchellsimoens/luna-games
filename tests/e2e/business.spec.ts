import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { soak, type Pack, type World } from '../../src/engines/business-sim/headless'
import { loadCornerCafe, samplePlan as cafePlan } from '../../src/games/corner-cafe/pack/pack'
import { loadHarborHouse, samplePlan as hotelPlan } from '../../src/games/harbor-house/pack/pack'
import { CHROMIUM_ONLY_REASON, createProfile, pickProfile, seedStorage } from './helpers'

interface Game {
  id: string
  title: string
  pack: Pack
  plan: string[]
  helper: string
  helperName: string
}
const GAMES: Game[] = [
  { id: 'harbor-house', title: 'Harbor House', pack: loadHarborHouse(), plan: hotelPlan, helper: 'Hire a room helper', helperName: 'Room helper' },
  { id: 'corner-cafe', title: 'Corner Café', pack: loadCornerCafe(), plan: cafePlan, helper: 'Hire a barista', helperName: 'Barista' },
]
const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } }
const PROFILE = 'fixture-luna'

const playing = (page: Page) => page.locator('.biz[data-phase="playing"]')
const saveKey = (game: Game) => `luna.v1.game.${game.id}.${PROFILE}`

async function readSave(page: Page, key: string): Promise<World> {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).data, key)
}

/** A save made by really playing for a minute, with money to spend. */
function savedGame(game: Game): Record<string, string> {
  const world = soak(game.pack, { seed: 3, ticks: 1200, policy: { shoppingList: [], works: true } })
  return storageFor(game, { ...world, wallet: 500 })
}

/** A hotel that can afford the wing. Room 4 already needs cleaning, so there is work the moment it opens. */
function hotelReadyToGrow(game: Game): World {
  const world = soak(game.pack, { seed: 3, ticks: 4800, policy: { shoppingList: ['room3'], works: true } })
  // Any change to the game shifts this number a little. Say so here, not as a missing Buy button.
  const needed = game.pack.upgrades.find((u) => u.id === 'wing')!.requires.counters['visits.happy']
  expect(world.counters['visits.happy'], 'happy guests in the prepared save, for the wing').toBeGreaterThanOrEqual(needed + 2)
  return {
    ...world,
    wallet: 500,
    nextId: world.nextId + 1,
    facilities: world.facilities.map((f) => (f.id === 'room4' ? { ...f, slots: ['blocked'] } : f)),
    tasks: [
      ...world.tasks,
      {
        id: `t${world.nextId}`, key: 'slot:room4:0', defId: 'cleanRoom', facilityId: 'room4', slotIndex: 0, visitId: null,
        item: null, createdTick: world.tick, ownerId: null, active: false, leaseUntil: 0, progress: 0, sourceId: null,
        intoId: null, retryTick: 0,
      },
    ],
  }
}

function storageFor(game: Game, data: World): Record<string, string> {
  return {
    'luna.v1.profiles': JSON.stringify({
      schemaVersion: 1,
      data: [{ id: PROFILE, name: 'Luna', avatar: 'cat', theme: 'cozy', createdAt: 1_800_000_000_000, totalScore: 0 }],
    }),
    [saveKey(game)]: JSON.stringify({ schemaVersion: 1, data }),
  }
}

async function openGame(page: Page, game: Game, verb: 'Play' | 'Continue'): Promise<void> {
  await page.getByRole('button', { name: `${verb} ${game.title}` }).click()
  await expect(playing(page)).toBeVisible({ timeout: 20_000 })
}

async function openSaved(page: Page, game: Game, entries = savedGame(game)): Promise<void> {
  await seedStorage(page, entries)
  await page.goto('/')
  await pickProfile(page, 'Luna')
  await openGame(page, game, 'Continue')
}

async function coloursOn(page: Page): Promise<number> {
  const { data, info } = await sharp(await page.locator('.biz-canvas').screenshot()).raw().toBuffer({ resolveWithObject: true })
  const seen = new Set<number>()
  for (let i = 0; i < data.length; i += info.channels) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
  return seen.size
}

/** Does the first available job from the Jobs list. */
async function doNextJob(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Jobs/ }).click()
  const go = page.locator('.biz-panel .biz-button:enabled').first()
  if (await go.isVisible()) await go.click()
  else await page.getByRole('button', { name: 'Close' }).click()
}

/** Presses a job's Go button once it is there. The list pauses the game, so it is closed between looks. */
async function goWhenReady(page: Page, name: string, timeout: number): Promise<void> {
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

for (const game of GAMES) {
  test.describe(game.title, () => {
    test.skip(({ browserName }) => browserName !== 'chromium', CHROMIUM_ONLY_REASON)

    for (const [name, size] of Object.entries(SIZES)) {
      test(`${name}: a new player serves the first customer and is paid`, async ({ page }) => {
        test.setTimeout(120_000)
        await page.setViewportSize(size)
        await page.goto('/?seed=7')
        await createProfile(page, 'Luna')
        await openGame(page, game, 'Play')
        await expect(page.locator('.biz-coins')).toContainText(`${game.pack.currency.initial} coins`)
        await expect(async () => {
          await doNextJob(page)
          await expect(page.getByText(`Goal done: ${game.pack.goals[0].label}`)).toBeVisible({ timeout: 2500 })
        }).toPass({ timeout: 100_000 })
        await page.getByRole('button', { name: 'Back to games' }).click()
        // The goal is worth 50 points on the profile, and the card shows progress.
        await expect(page.getByRole('button', { name: `Continue ${game.title}` })).toBeVisible()
        await expect(page.getByText(/1 goals? done/)).toBeVisible()
        await page.getByRole('button', { name: 'Switch profile' }).click()
        await expect(page.getByRole('button', { name: /Luna/ })).toContainText('50')
      })

      test(`${name}: hiring a helper survives a reload in the middle of visits`, async ({ page }) => {
        await page.setViewportSize(size)
        await openSaved(page, game)
        await page.getByRole('button', { name: /^Upgrades/ }).click()
        await page.getByRole('button', { name: new RegExp(`^Buy ${game.helper}`) }).click()
        const before = await readSave(page, saveKey(game))
        expect(before.visits.length).toBeGreaterThan(0)
        await page.reload()
        await pickProfile(page, 'Luna')
        await openGame(page, game, 'Continue')
        // Opening does not save; pausing does. Play has to have moved on from the loaded game.
        await expect(async () => {
          await page.getByRole('button', { name: 'Pause' }).click()
          await page.getByRole('button', { name: 'Close' }).click()
          expect((await readSave(page, saveKey(game))).tick).toBeGreaterThan(before.tick)
        }).toPass({ timeout: 10_000 })
        const after = await readSave(page, saveKey(game))
        expect(after.seed).toBe(before.seed)
        expect(after.visits.map((v) => v.id)).toContain(before.visits.at(-1)!.id)
        expect(after.levels).toEqual(before.levels)
        const ids = after.ledger.map((e) => e.id)
        expect(new Set(ids).size).toBe(ids.length)
        expect(ids.filter((id) => id.startsWith('buy:'))).toHaveLength(1)
        await page.getByRole('button', { name: 'Team' }).click()
        await expect(page.getByText(game.helperName, { exact: true })).toBeVisible()
      })
    }

    test('draws a real 3D scene', async ({ page }) => {
      await page.setViewportSize(SIZES.desktop)
      await openSaved(page, game)
      // Only the canvas: the buttons over it have plenty of colours of their own.
      await page.addStyleTag({ content: '.biz-game > :not(canvas), .biz-cover, .game-notice { visibility: hidden !important }' })
      await expect.poll(() => coloursOn(page)).toBeGreaterThan(1000)
      // The same measurement must notice a missing picture, and the game must recover from it.
      await page.evaluate(() => {
        const gl = document.querySelector<HTMLCanvasElement>('.biz-canvas')!.getContext('webgl2')!
        const lose = gl.getExtension('WEBGL_lose_context')!
        Object.assign(window, { restorePicture: () => lose.restoreContext() })
        lose.loseContext()
      })
      await expect(page.locator('.biz-cover')).toContainText('Getting the picture back')
      // Not zero: Chrome draws a tiny broken-picture icon.
      await expect.poll(() => coloursOn(page)).toBeLessThan(100)
      await page.evaluate(() => (window as unknown as { restorePicture(): void }).restorePicture())
      await expect.poll(() => coloursOn(page)).toBeGreaterThan(1000)
    })
  })
}

test.describe('a building that grows', () => {
  const [hotel] = GAMES
  test.skip(({ browserName }) => browserName !== 'chromium', CHROMIUM_ONLY_REASON)

  for (const [name, size] of Object.entries(SIZES)) {
    test(`${name}: buys the garden wing, then does a job inside it`, async ({ page }) => {
      test.setTimeout(60_000)
      await page.setViewportSize(size)
      const start = hotelReadyToGrow(hotel)
      await openSaved(page, hotel, storageFor(hotel, start))
      await page.getByRole('button', { name: /^Upgrades/ }).click()
      const build = page.getByRole('list', { name: 'Build' })
      await build.getByRole('button', { name: /^Buy Garden wing/ }).click()
      await expect(build.getByText('✓ Yours')).toBeVisible()
      await page.getByRole('button', { name: 'Close' }).click()
      await goWhenReady(page, 'Go: Clean the room (Room 4)', 20_000)
      // The game saves itself every ten seconds. Pausing to look would only hold the player up.
      await expect(async () => {
        const save = await readSave(page, saveKey(hotel))
        expect(save.zones).toEqual(['wing'])
        expect(save.tasks.some((t) => t.facilityId === 'room4')).toBe(false)
        expect(save.counters['task.cleanRoom']).toBeGreaterThan(start.counters['task.cleanRoom'])
      }).toPass({ timeout: 40_000, intervals: [500] })
    })
  }
})

test.describe('controls and lifecycle', () => {
  const [hotel] = GAMES
  test.skip(({ browserName }) => browserName !== 'chromium', CHROMIUM_ONLY_REASON)

  test('dragging and arrow keys both walk the player', async ({ page }) => {
    await page.setViewportSize(SIZES.phone)
    // A new game starts in the open corridor, with space on both sides.
    await seedStorage(page, { 'luna.v1.profiles': savedGame(hotel)['luna.v1.profiles'] })
    await page.goto('/?seed=7')
    await pickProfile(page, 'Luna')
    await openGame(page, hotel, 'Play')
    const spot = async () => {
      await page.getByRole('button', { name: 'Pause' }).click()
      const save = await readSave(page, saveKey(hotel))
      await page.getByRole('button', { name: 'Close' }).click()
      return save.actors.find((a) => a.kind === 'player')!.pos
    }
    const start = await spot()
    await page.mouse.move(195, 420)
    await page.mouse.down()
    await page.mouse.move(255, 420, { steps: 5 })
    await page.waitForTimeout(700)
    await page.mouse.up()
    const dragged = await spot()
    expect(dragged.x).toBeGreaterThan(start.x + 400)
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(700)
    await page.keyboard.up('ArrowLeft')
    const keyed = await spot()
    expect(keyed.x).toBeLessThan(dragged.x - 400)
    expect(await spot()).toEqual(keyed)
  })

  test('tapping outside a panel over the Back button only closes the panel', async ({ browser }) => {
    const context = await browser.newContext({ viewport: SIZES.phone, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
    const page = await context.newPage()
    await openSaved(page, hotel)
    const back = (await page.getByRole('button', { name: 'Back to games' }).boundingBox())!
    await page.getByRole('button', { name: /^Team/ }).tap()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.touchscreen.tap(back.x + back.width / 2, back.y + back.height / 2)
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(playing(page)).toBeVisible()
    await context.close()
  })

  test('the card shows a new game straight after leaving it', async ({ page }) => {
    await page.goto('/?seed=7')
    await createProfile(page, 'Luna')
    await openGame(page, hotel, 'Play')
    await page.getByRole('button', { name: 'Back to games' }).click()
    await expect(page.getByRole('button', { name: 'Continue Harbor House' })).toBeVisible()
  })

  test('T14 only one tab plays at a time', async ({ page, context }) => {
    await openSaved(page, hotel)
    const second = await context.newPage()
    await second.goto('/')
    await pickProfile(second, 'Luna')
    await second.getByRole('button', { name: 'Continue Harbor House' }).click()
    await expect(second.getByText(/in another tab/)).toBeVisible()
    await second.getByRole('button', { name: 'Play here' }).click()
    await expect(playing(second)).toBeVisible()
    await expect(page.getByText(/in another tab/)).toBeVisible()
  })

  test('T18 loads and plays with no network', async ({ page, context }) => {
    await seedStorage(page, savedGame(hotel))
    const outside: string[] = []
    page.on('request', (r) => {
      if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) outside.push(r.url())
    })
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await context.setOffline(true)
    await page.reload()
    await pickProfile(page, 'Luna')
    await openGame(page, hotel, 'Continue')
    await page.getByRole('button', { name: /^Upgrades/ }).click()
    await page.getByRole('button', { name: /^Buy Room 3/ }).click()
    await expect(page.getByText('You got: Room 3')).toBeAttached()
    expect(outside).toEqual([])
    await context.setOffline(false)
  })

  test('T27 when saving is refused, it says so, keeps playing and still offers a save file', async ({ page }) => {
    await seedStorage(page, savedGame(hotel))
    await page.goto('/')
    await pickProfile(page, 'Luna')
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await openGame(page, hotel, 'Continue')
    await page.getByRole('button', { name: /^Upgrades/ }).click()
    await page.getByRole('button', { name: /^Buy Room 3/ }).click()
    await expect(page.getByText(/Can't save right now/)).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await page.getByRole('button', { name: 'Pause' }).click()
    await expect(playing(page)).toBeVisible()
    await page.getByText('Save files').click()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Save a copy to a file' }).click()
    const saved = JSON.parse(await readFile(await (await download).path(), 'utf8'))
    expect(saved.world.levels).toMatchObject({ room3: 1 })
  })

  for (const [width, height] of [[320, 568], [844, 390], [768, 1024], [1440, 900]]) {
    test(`everything fits at ${width}x${height}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height })
      await openSaved(page, hotel)
      for (const name of [/^Jobs/, /^Upgrades/, /^Team/, /^Pause$/, /^Back to games$/]) {
        const box = (await page.getByRole('button', { name }).boundingBox())!
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        expect(box.y + box.height).toBeLessThanOrEqual(height)
      }
      await page.screenshot({ path: testInfo.outputPath(`play-${width}.png`) })
      await page.getByRole('button', { name: /^Upgrades/ }).click()
      await expect(page.getByRole('button', { name: 'Close' })).toBeInViewport()
      await page.screenshot({ path: testInfo.outputPath(`upgrades-${width}.png`) })
    })
  }
})

test('in every browser the game either plays or explains why it cannot', async ({ page }) => {
  await page.goto('/?seed=7')
  await createProfile(page, 'Luna')
  await page.getByRole('button', { name: 'Play Harbor House' }).click()
  await expect(playing(page).or(page.getByText(/can’t show 3D/))).toBeVisible({ timeout: 20_000 })
  test.info().annotations.push({ type: 'phase', description: (await page.locator('.biz').getAttribute('data-phase')) ?? '' })
  await page.getByRole('button', { name: 'Back to games' }).last().click()
  await expect(page.getByRole('heading', { name: 'Hi, Luna!' })).toBeVisible()
})
