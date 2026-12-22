// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { distanceField, tileIndex } from '../core/grid'
import { randomInt } from '../core/rng'
import type { Tile } from '../core/types'
import { testPackInput } from '../systems/testPack'
import { buildGrid } from './packGrid'
import { packSchema, type Pack, type PackInput, type UpgradeDef } from './schema'
import { unreachable } from './sectionChecks'
import { plansOf, tilesOf } from './sections'

const PITCH = 4
const SECTIONS = ['a', 'b', 'c', 'd', 'e']
const PACKS = 150

/**
 * Main and five sections in a 3 x 2 block of small squares, with random inner walls, random doors and a
 * random chain of upgrades. Two upgrades always have their say: `pair` opens two sections at once, and
 * `counted` is held back only by a counter.
 */
function randomPack(seed: number): Pack {
  const rng = { rng: seed }
  const chance = (percent: number) => randomInt(rng, 100) < percent
  // Half are laid out kindly, or no pack would ever pass.
  const kind = chance(50)
  const spot = (): Tile => {
    const [col, row] = kind ? [0, 0] : [randomInt(rng, 3), randomInt(rng, 2)]
    return { x: col * PITCH + 1 + randomInt(rng, 3), y: row * PITCH + 1 + randomInt(rng, 3) }
  }
  const across = [0, 1, 2, 3].map(() => kind || chance(80))
  const down = [0, 1, 2].map(() => kind || chance(80))
  const plan = (i: number) => {
    const [col, row] = [i % 3, Math.floor(i / 3)]
    const inside = () => (!kind && chance(12) ? '#' : '.')
    const rows = ['#####', ...[1, 2, 3].map(() => `#${inside()}${inside()}${inside()}#`), '#####']
    const doors = [
      { id: 'east', at: { x: PITCH, y: 2 }, there: col < 2 && across[row * 2 + col] },
      { id: 'west', at: { x: 0, y: 2 }, there: col > 0 && across[row * 2 + col - 1] },
      { id: 'south', at: { x: 2, y: PITCH }, there: row === 0 && down[col] },
      { id: 'north', at: { x: 2, y: 0 }, there: row === 1 && down[col] },
    ].filter((d) => d.there)
    return { rows, doors: doors.map((d) => ({ id: d.id, tiles: [d.at] })), at: { x: col * PITCH, y: row * PITCH } }
  }
  const base = testPackInput()
  const facility = (id: string, unlocked: boolean): PackInput['facilities'][number] => ({
    id, label: id, icon: 'F', prop: 'box', solid: false, at: spot(), work: spot(), slots: [spot()], unlocked,
  })
  const upgrade = (id: string, effects: UpgradeDef['effects'], earlier: string[], counters = {}) => ({
    id, label: id, description: id, icon: 'U', costs: [1],
    requires: { upgrades: earlier.filter(() => chance(kind ? 80 : 30)), counters }, effects,
  })
  const zone = (z: string) => ({ kind: 'openZone' as const, zone: z })
  const { rows, doors } = plan(0)
  return packSchema.parse({
    ...base,
    map: {
      rows: ['#####', '#...#', ...rows.slice(2)],
      doors,
      sections: SECTIONS.map((id, i) => ({ id, label: id, icon: 'S', ...plan(i + 1) })),
      entrance: { x: 1, y: 1 },
      exit: { x: 2, y: 1 },
    },
    player: { ...base.player, start: { x: 3, y: 1 } },
    queues: [{ id: 'line', label: 'Line', slots: [{ x: 1, y: 1 }] }],
    facilities: [facility('front', true), facility('later', false)],
    upgrades: [
      upgrade('pair', [zone('a'), zone('b')], []),
      upgrade('counted', [zone('c')], [], { 'visits.done': 3 }),
      upgrade('stuff', [{ kind: 'unlockFacility', facility: 'later' }], ['pair', 'counted']),
      upgrade('again', [zone('b'), zone('d')], ['counted', 'stuff']),
      upgrade('help', [{ kind: 'hire', role: 'helper', at: spot() }], ['pair', 'counted', 'stuff', 'again']),
      upgrade('last', [zone('e')], ['pair', 'counted', 'stuff', 'again', 'help']),
    ],
  })
}

/** The same question answered the slow way: everything anyone could own, one full search each. */
function bruteForce(pack: Pack): string[] {
  const bad = new Set<string>()
  const all = pack.upgrades
  for (let mask = 0; mask < 2 ** all.length; mask++) {
    const owned = all.filter((_u, i) => mask & (1 << i))
    if (!owned.every((u) => u.requires.upgrades.every((r) => owned.some((o) => o.id === r)))) continue
    const effects = owned.flatMap((u) => u.effects)
    const open = effects.flatMap((e) => (e.kind === 'openZone' ? [e.zone] : []))
    const unlocked = effects.flatMap((e) => (e.kind === 'unlockFacility' ? [e.facility] : []))
    const grid = buildGrid(pack, open)
    const field = distanceField(grid, pack.map.entrance)
    const check = (name: string, tiles: Tile[]) => {
      if (!tiles.some((t) => field[tileIndex(grid, t)] >= 0)) bad.add(name)
    }
    for (const f of pack.facilities.filter((x) => x.unlocked || unlocked.includes(x.id)))
      [f.work, ...f.slots].forEach((t, i) => check(`facility "${f.id}" ${i === 0 ? 'work' : 'customer'} spot at ${t.x},${t.y}`, [t]))
    for (const e of effects) if (e.kind === 'hire') check(`the "${e.role}" starting spot at ${e.at.x},${e.at.y}`, [e.at])
    for (const p of plansOf(pack).filter((x) => open.includes(x.id)))
      check(`the floor of section "${p.id}"`, tilesOf(p).filter((t) => t.char !== '#'))
  }
  return [...bad].sort()
}

describe('the reachability check', () => {
  it(`agrees with trying every set of upgrades, on ${PACKS} random packs`, () => {
    const seen = { fine: 0, refused: 0, sections: 0 }
    for (let seed = 1; seed <= PACKS; seed++) {
      const pack = randomPack(seed)
      const expected = bruteForce(pack)
      const found = [...new Set(unreachable(pack).map((p) => p.replace(/ cannot be reached.*/, '')))].sort()
      expect(found, `seed ${seed}`).toEqual(expected)
      if (expected.length === 0) seen.fine++
      else seen.refused++
      if (expected.some((p) => p.includes('section'))) seen.sections++
    }
    // Both answers have to come up, or the comparison proves little.
    expect(Math.min(seen.fine, seen.refused, seen.sections)).toBeGreaterThan(0)
  })
})
