import { describe, expect, it } from 'vitest'
import { distanceField, tileIndex } from '../core/grid'
import type { Tile } from '../core/types'
import { levelPackInput } from '../systems/levelPack'
import { levelAt, levelLabel, levelsOf, liftLinks } from './levels'
import { buildGrid } from './packGrid'
import type { PackInput } from './schema'
import { MAX_OWNABLE, ownableSections } from './sectionChecks'
import { loadPack, PackError } from './validate'

const at = (x: number, y: number): Tile => ({ x, y })
const pack = loadPack(levelPackInput())

function problems(change: (p: PackInput) => void): string {
  const input = levelPackInput()
  change(input)
  try {
    loadPack(input)
  } catch (e) {
    if (e instanceof PackError) return e.problems.join('\n')
    throw e
  }
  return ''
}
const stops = (p: PackInput) => p.map.lifts![0].stops

describe('levels', () => {
  it('knows the level of every tile and what each is called', () => {
    expect(levelAt(pack, at(3, 3))).toBe(0)
    expect(levelAt(pack, at(16, 3))).toBe(1)
    expect(levelAt(pack, at(24, 3))).toBe(2)
    expect(levelsOf(pack)).toEqual([0, 1, 2])
    expect(levelLabel(pack, 1)).toBe('Floor 2')
  })

  it('joins the stops of open sections only', () => {
    expect([...liftLinks(pack, []).keys()]).toEqual([])
    const grid = buildGrid(pack, ['upper'])
    expect(grid.links!.get(tileIndex(grid, at(8, 4)))).toEqual([tileIndex(grid, at(15, 4))])
  })

  it('reaches upstairs through the lift, for the cost of a few steps', () => {
    const closed = buildGrid(pack, [])
    expect(distanceField(closed, at(8, 4))[tileIndex(closed, at(15, 4))]).toBe(-1)
    const grid = buildGrid(pack, ['upper', 'top'])
    const field = distanceField(grid, at(23, 3))
    expect(field[tileIndex(grid, at(15, 4))]).toBe(10 + 60)
    expect(field[tileIndex(grid, at(8, 4))]).toBe(10 + 60)
  })

  it('counts only the sets of sections that can be owned', () => {
    expect(ownableSections(pack)).toEqual([[], ['upper'], ['upper', 'top']])
  })
})

describe('level checks', () => {
  const cases: Array<[string, (p: PackInput) => void, RegExp]> = [
    ['levels that share a tile', (p) => void (p.map.sections![0].at = at(9, 0)), /levels 0 and 1 share or touch tiles/],
    ['levels that touch', (p) => void (p.map.sections![0].at = at(10, 0)), /levels 0 and 1 share or touch tiles/],
    ['a level with no name', (p) => void p.map.levels!.pop(), /level 2 has no label/],
    ['a stop on the wrong level', (p) => void (stops(p)[1].level = 2), /lift "car" stop in "upper" says level 2/],
    ['a stop in an unknown section', (p) => void (stops(p)[1].section = 'moon'), /unknown section "moon"/],
    ['a stop outside its section', (p) => void (stops(p)[1].tile = at(23, 4)), /lift "car" stop at 23,4 is not floor of "upper"/],
    ['a stop under furniture', (p) => void (stops(p)[0].tile = at(3, 3)), /lift "car" stop at 3,3 cannot be reached/],
    ['two stops on one level', (p) => void stops(p).push({ level: 1, tile: at(17, 4), section: 'upper' }), /two stops on level 1/],
    ['two lifts with one id', (p) => void p.map.lifts!.push(p.map.lifts![0]), /duplicate lift id "car"/],
    ['a level nobody can reach', (p) => void stops(p).pop(), /section "top" has no door or lift/],
    [
      'a helper for a level there is not',
      (p) => void (p.upgrades![4].effects = [{ kind: 'hire', role: 'helper', at: at(6, 5), level: 7 }]),
      /upgrade "runner" hires for unknown level 7/,
    ],
  ]
  it.each(cases)('refuses %s', (_name, change, message) => {
    expect(problems(change)).toMatch(message)
  })
})

/** `count` sections over eleven levels. When `chained`, each is bought after the one before. */
function tall(count: number, chained: boolean): PackInput {
  const input = levelPackInput()
  const [floor] = input.map.sections!
  const ids = Array.from({ length: count }, (_, i) => `s${i}`)
  const wide = { ...floor, rows: ['#'.repeat(26), ...Array.from({ length: 12 }, () => `#${'.'.repeat(24)}#`), '#'.repeat(26)] }
  const home = (i: number) => ({ level: 1 + (i % 10), x: 14 + (i % 10) * 28, y: Math.floor(i / 10) * 20 })
  input.map.sections = ids.map((id, i) => ({ ...wide, id, level: home(i).level, at: { x: home(i).x, y: home(i).y } }))
  input.map.levels = Array.from({ length: 11 }, (_, level) => ({ level, label: `Floor ${level + 1}` }))
  input.map.lifts = ids.map((id, i) => ({
    id: `l${id}`, label: 'Lift',
    stops: [
      { level: 0, tile: at(1 + (i % 8), 5 + Math.floor(i / 8) % 2), section: 'main' },
      { level: home(i).level, tile: at(home(i).x + 2, home(i).y + 10), section: id },
    ],
  }))
  input.map.lifts.forEach((l, i) => (l.stops[0].tile = [at(4, 1), at(4, 2), at(6, 2), at(7, 2), at(4, 4), at(5, 4), at(6, 4), at(7, 4), at(4, 5), at(5, 5), at(6, 5), at(7, 5), at(4, 6), at(5, 6), at(6, 6), at(5, 2), at(1, 2), at(1, 3), at(2, 2), at(2, 3), at(8, 3), at(8, 4), at(8, 5), at(1, 5)][i]))
  const places = Array.from({ length: 80 }, (_, n) => {
    const s = home(n % count)
    const spot = Math.floor(n / count)
    return {
      id: `p${n}`, label: 'Place', icon: 'B', prop: 'box', tags: ['bay'], unlocked: false,
      at: at(s.x + 2 + spot * 3, s.y + 2), work: at(s.x + 2 + spot * 3, s.y + 3), slots: [at(s.x + 3 + spot * 3, s.y + 2)],
    }
  })
  input.facilities = [...input.facilities.filter((f) => !['bay2', 'bay3'].includes(f.id)), ...places]
  input.upgrades = [
    input.upgrades![0],
    ...ids.map((id, i) => ({
      id, label: id, description: id, icon: 'U', costs: [10],
      requires: { upgrades: chained && i > 0 ? [ids[i - 1]] : [] },
      effects: [
        { kind: 'openZone' as const, zone: id },
        ...places.filter((_, n) => n % count === i).map((b) => ({ kind: 'unlockFacility' as const, facility: b.id })),
      ],
    })),
  ]
  return input
}

// Only the test reads a clock: it measures how long loading takes.
// eslint-disable-next-line no-restricted-globals
const clock = () => performance.now()

describe('tall buildings', () => {
  it('loads 11 levels and 24 sections quickly', () => {
    const times = [0, 1, 2].map(() => {
      const input = tall(24, true)
      const start = clock()
      const loaded = loadPack(input)
      expect(levelsOf(loaded)).toHaveLength(11)
      return clock() - start
    })
    expect(Math.min(...times)).toBeLessThan(300)
  })

  it('refuses more combinations than it can check, without trying them all', () => {
    const start = clock()
    expect(() => loadPack(tall(24, false))).toThrow(new RegExp(`more than ${MAX_OWNABLE} combinations`))
    expect(clock() - start).toBeLessThan(2000)
  })
})
