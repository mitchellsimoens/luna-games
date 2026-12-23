import { expect } from '@playwright/test'
import { neededFor } from '../../scripts/orders'
import { count, run } from '../packs/run'
import { placePlayer } from '../packs/standAside'
import { soak, TICKS_PER_SECOND, type Tile, type World } from '../../src/engines/business-sim/headless'
import { cafe, hotel } from './business'

/**
 * Saves made by really playing, for browser tests that start late in the game. Any change to a game shifts
 * them a little, so each one checks that it holds what its test needs, and says so if it does not.
 */

const MINUTE = 60 * TICKS_PER_SECOND

/** A hotel that can afford the wing. Room 4 already needs cleaning, so there is work the moment it opens. */
export function hotelReadyToGrow(): World {
  const world = soak(hotel.pack, { seed: 3, ticks: 4800, policy: { shoppingList: ['room3'], works: true } })
  // Any change to the game shifts this number a little. Say so here, not as a missing Buy button.
  const needed = hotel.pack.upgrades.find((u) => u.id === 'wing')!.requires.counters['visits.happy']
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

/** The player in the hall with sheets nobody needs, two steps from the hamper. */
export function hotelWithSpareSheets(): World {
  const played = soak(hotel.pack, { seed: 3, ticks: 4800, policy: { shoppingList: ['room3', 'attendant'], works: true } })
  expect(count(played, 'hired'), 'a room helper in the prepared save, so the player keeps the sheets').toBe(1)
  expect(count(played, 'putBack'), 'sheets put back before the test').toBe(0)
  const world = placePlayer(played, { x: 11, y: 6 })
  return { ...world, actors: world.actors.map((a) => (a.kind === 'player' ? { ...a, carry: { linen: 2 } } : a)) }
}

const stageOf = (w: World, visitId: string) => {
  const v = w.visits.find((x) => x.id === visitId)
  return v && hotel.pack.archetypes.find((a) => a.id === v.archetype)!.stages[v.stage]
}
export const isEating = (w: World, visitId: string) => stageOf(w, visitId)?.kind === 'wait'

/** A guest has just sat down in the restaurant. There is no cook and no waiter, so the meal is up to the player. */
export function hotelWithHungryGuest() {
  const order = (w: World) => w.tasks.find((t) => t.defId.startsWith('cook-') && !t.ownerId)
  const start = soak(hotel.pack, { seed: 3, ticks: 4800, policy: { shoppingList: ['room3', 'attendant'], works: true } })
  const first = neededFor(hotel.pack, 'restaurant').filter((id) => !start.levels[id])
  const world = run({
    p: hotel.pack, from: { ...start, wallet: 2000 }, ticks: 10 * MINUTE, buy: [...first, 'restaurant'], until: (w) => order(w) !== undefined,
  })
  expect(world.zones, 'open sections in the prepared save').toEqual(['restaurant'])
  const task = order(world)
  expect(task, 'a meal to cook in the prepared save').toBeDefined()
  const visit = world.visits.find((v) => v.id === task!.visitId)!
  expect(visit.patience / visit.maxPatience, 'patience of the hungry guest in the prepared save').toBeGreaterThan(0.95)
  const table = hotel.pack.facilities.find((f) => f.id === visit.slot!.facilityId)!
  return { world: placePlayer(world, { x: 9, y: 9 }), visitId: visit.id, dish: task!.defId.slice('cook-'.length), table: table.label }
}

/** One of each helper and enough money for the drive-thru, which is not open yet. */
export function cafeReadyForCars(): World {
  const played = soak(cafe.pack, { seed: 3, ticks: 12 * MINUTE, policy: { shoppingList: ['shoes', 'barista', 'cashier', 'server'], works: true } })
  expect(count(played, 'hired'), 'helpers in the prepared save').toBe(3)
  // At the kitchen's right wall, where the doorway will be.
  return { ...placePlayer(played, { x: 11, y: 3 }), wallet: 900 }
}

/** Everything bought, a full café and a line of cars. The player stands on `tile`. */
export function busyCafe(tile: Tile): World {
  const cars = (w: World) => w.visits.filter((v) => v.archetype === 'driver').length
  const full = (w: World) => w.visits.length - cars(w) >= 12 && cars(w) >= 4
  const start = soak(cafe.pack, { seed: 3, ticks: 35 * MINUTE, policy: { shoppingList: cafe.plan, works: true } })
  expect(start.counters.bought, 'upgrades in the prepared save').toBe(cafe.plan.length)
  // A rush: people and cars come much faster than in the real game, and the player does nothing.
  const rush = {
    ...cafe.pack,
    arrivals: { ...cafe.pack.arrivals, everyTicks: 60 },
    archetypes: cafe.pack.archetypes.map((a) => (a.arrivals ? { ...a, arrivals: { ...a.arrivals, everyTicks: 400 } } : a)),
  }
  const world = run({ p: rush, from: placePlayer(start, tile), ticks: 20 * MINUTE, works: false, until: full })
  expect(full(world), 'a full café and a line of cars in the prepared save').toBe(true)
  return world
}

/** Everything bought, a crowd in the house and money left all over it, because the player does nothing. */
export function busyHotel(): World {
  const start = soak(hotel.pack, { seed: 3, ticks: 32 * MINUTE, policy: { shoppingList: hotel.plan, works: true } })
  expect(start.counters.bought, 'upgrades in the prepared save').toBe(hotel.plan.length)
  const piles = (w: World) => Object.keys(w.counters).filter((k) => k.startsWith('pile.') && w.counters[k] > 0).length
  const full = (w: World) => w.visits.length >= 14 && piles(w) >= 6
  const crowd = { ...hotel.pack, arrivals: { ...hotel.pack.arrivals, everyTicks: 80 } }
  const world = run({ p: crowd, from: start, ticks: 20 * MINUTE, works: false, until: full })
  expect(full(world), 'a full hotel with money everywhere in the prepared save').toBe(true)
  return world
}

/** The bakery open, a box customer at the counter and the player at the table, not yet started. */
export function cafeWithBoxOrder(): World {
  const waiting = (w: World) => w.tasks.some((t) => t.defId === 'packBox')
  const world = run({
    p: cafe.pack, from: { ...soak(cafe.pack, { seed: 3, ticks: 1200, policy: { shoppingList: [], works: true } }), wallet: 500 },
    ticks: 5 * MINUTE, buy: ['bakery'], until: waiting,
  })
  expect(waiting(world), 'a box order in the prepared save').toBe(true)
  return placePlayer(world, cafe.pack.facilities.find((f) => f.id === 'bakeTable')!.work)
}

/** Everything bought, as a rush begins, with the player in the café. */
export function cafeInRush(): World {
  const hired = soak(cafe.pack, { seed: 3, ticks: 30 * MINUTE, policy: { shoppingList: cafe.plan, works: true } })
  expect(hired.counters.bought, 'upgrades in the prepared save').toBe(cafe.plan.length)
  return { ...placePlayer(hired, { x: 8, y: 8 }), counters: { ...hired.counters, 'rush.at': hired.tick + 100 } }
}
