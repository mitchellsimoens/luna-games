import { buildGrid, distanceField, distanceSquared, TILE, tileCentre, tileIndex, type Pack, type Tile, type World } from '../../src/engines/business-sim/headless'

/** The same moment with the player standing on `tile`, doing nothing. They keep what they were carrying. */
export function placePlayer(world: World, tile: Tile): World {
  const me = world.actors.find((a) => a.kind === 'player')!
  // A ride they were on is over with them: they are somewhere else now.
  const counters = Object.fromEntries(Object.entries(world.counters).filter(([c]) => c !== `lift.${me.id}`))
  return {
    ...world,
    counters,
    actors: world.actors.map((a) =>
      a === me ? { ...a, pos: tileCentre(tile), dest: null, step: null, steer: { x: 0, y: 0 }, taskId: null } : a,
    ),
    tasks: world.tasks.map((t) =>
      t.ownerId === me.id ? { ...t, ownerId: null, active: false, progress: 0, sourceId: null, intoId: null } : t,
    ),
  }
}

/** Farther than the player can reach, with some to spare. */
const CLEAR_OF_WORK = 1.5 * TILE

/**
 * The same moment with the player out of everybody's way: away from every place where work is done,
 * and with their job given back. They keep what they were carrying. With no further commands they do
 * nothing at all, so whatever gets done, the helpers did.
 */
export function standAside(pack: Pack, world: World): World {
  const grid = buildGrid(pack, world.zones)
  const field = distanceField(grid, pack.map.entrance)
  const nearestWork = (t: Tile) => Math.min(...pack.facilities.map((f) => distanceSquared(tileCentre(t), tileCentre(f.work))))
  const tiles = Array.from({ length: grid.width * grid.height }, (_, i) => ({ x: i % grid.width, y: Math.floor(i / grid.width) }))
  const spot = tiles
    .filter((t) => field[tileIndex(grid, t)] >= 0)
    .reduce((best, t) => (nearestWork(t) > nearestWork(best) ? t : best))
  if (nearestWork(spot) < CLEAR_OF_WORK ** 2) throw new Error(`${pack.id} has nowhere to stand away from the work`)
  return placePlayer(world, spot)
}
