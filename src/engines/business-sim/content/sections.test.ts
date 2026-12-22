import { describe, expect, it } from 'vitest'
import { distanceField, isWalkable } from '../core/grid'
import type { Tile } from '../core/types'
import { threeSectionInput } from '../systems/testPack'
import { buildGrid } from './packGrid'
import { packSchema, type PackInput } from './schema'
import { closedDoors, doorsInto, mapSize, neighbours, openDoors, placedDecor, planTiles, sectionAt } from './sections'
import { ownableSections } from './sectionChecks'
import { loadPack, PackError } from './validate'

type Sections = NonNullable<PackInput['map']['sections']>
const at = (x: number, y: number): Tile => ({ x, y })
const pack = loadPack(threeSectionInput())
const canWalk = (open: string[], t: Tile) => isWalkable(buildGrid(pack, open), t.x, t.y)

describe('building sections', () => {
  it('merges the plans into world coordinates, sharing walls', () => {
    const tiles = planTiles(pack)
    const find = (x: number, y: number) => tiles.filter((t) => t.x === x && t.y === y)
    expect(find(10, 3)).toEqual([{ x: 10, y: 3, char: '.', sections: ['annex'] }])
    expect(find(4, 8)).toEqual([{ x: 4, y: 8, char: ':', sections: ['yard'] }])
    expect(find(9, 7)).toEqual([{ x: 9, y: 7, char: '#', sections: ['main', 'annex', 'yard'] }])
    expect(find(0, 9)).toEqual([])
    expect(mapSize(pack)).toEqual({ width: 13, height: 11 })
  })

  it('opens a door only when both sides are open', () => {
    expect(openDoors(pack, [])).toEqual([])
    expect(openDoors(pack, ['annex'])).toEqual([at(9, 4)])
    expect(openDoors(pack, ['yard'])).toEqual([at(5, 7), at(6, 7)])
    expect(openDoors(pack, ['yard', 'annex'])).toEqual([at(9, 4), at(5, 7), at(6, 7), at(9, 8)])
  })

  it('lists the doors an open section has that lead nowhere yet', () => {
    expect(closedDoors(pack, [])).toEqual([at(9, 4), at(5, 7), at(6, 7), at(0, 4)])
    expect(closedDoors(pack, ['annex'])).toEqual([at(5, 7), at(6, 7), at(0, 4), at(9, 8)])
    expect(closedDoors(pack, ['annex', 'yard'])).toEqual([at(0, 4)])
  })

  it('does not count one section twice when two of its doors share a tile', () => {
    const input = threeSectionInput()
    input.map.doors!.push({ id: 'again', tiles: [at(9, 4)] })
    const twice = packSchema.parse(input)
    expect(openDoors(twice, [])).toEqual([])
    expect(closedDoors(twice, [])).toContainEqual(at(9, 4))
  })

  it('makes doors and floor walkable only once they are open', () => {
    for (const t of [at(9, 4), at(10, 4)]) {
      expect(canWalk([], t)).toBe(false)
      expect(canWalk(['yard'], t)).toBe(false)
      expect(canWalk(['annex'], t)).toBe(true)
    }
    expect(canWalk(['annex'], at(9, 8))).toBe(false)
    expect(canWalk(['annex', 'yard'], at(9, 8))).toBe(true)
    expect(canWalk(['annex', 'yard'], at(0, 4))).toBe(false)
    expect(canWalk(['annex', 'yard'], at(9, 3))).toBe(false)
  })

  it('finds the doors that lead from the open building into a closed section', () => {
    expect(doorsInto(pack, 'yard', [])).toEqual([at(5, 7), at(6, 7)])
    expect(doorsInto(pack, 'yard', ['annex'])).toEqual([at(5, 7), at(6, 7), at(9, 8)])
    expect(doorsInto(pack, 'yard', ['yard'])).toEqual([])
    const apart = threeSectionInput()
    apart.map.doors!.splice(1, 1)
    expect(doorsInto(packSchema.parse(apart), 'yard', [])).toEqual([])
  })

  it('knows which sections join and where each tile belongs', () => {
    expect(neighbours(pack, 'main')).toEqual(['annex', 'yard'])
    expect(neighbours(pack, 'annex')).toEqual(['main', 'yard'])
    expect(sectionAt(pack, at(3, 3))).toBe('main')
    expect(sectionAt(pack, at(11, 3))).toBe('annex')
    expect(sectionAt(pack, at(5, 9))).toBe('yard')
    expect(sectionAt(pack, at(9, 4))).toBe('main')
    expect(sectionAt(pack, at(0, 10))).toBeNull()
  })

  it('places a section\'s decor inside it, solid as anywhere else', () => {
    const input = threeSectionInput()
    input.map.sections![1].decor = [{ prop: 'box', at: at(1, 2) }]
    const furnished = loadPack(input)
    expect(placedDecor(furnished)).toEqual([{ prop: 'box', at: at(4, 9), size: { w: 1, h: 1 }, solid: true, section: 'yard' }])
    expect(isWalkable(buildGrid(furnished, ['yard']), 4, 9)).toBe(false)
  })
})

function problems(change: (p: PackInput, sections: Sections) => void): string[] {
  const input = threeSectionInput()
  change(input, input.map.sections!)
  try {
    loadPack(input)
  } catch (e) {
    if (e instanceof PackError) return e.problems
    throw e
  }
  return []
}
/** A small section with no doors, well clear of the others. */
const extra = (id: string, y: number): Sections[number] => ({ id, label: id, icon: 'E', at: at(20, y), rows: ['###', '#.#', '###'] })

describe('combinations of sections', () => {
  const requiring = (needs: Record<string, string[]>) => {
    const input = threeSectionInput()
    for (const [id, upgrades] of Object.entries(needs)) input.upgrades!.find((u) => u.id === id)!.requires = { upgrades }
    return loadPack(input)
  }
  it('lists every set a player could own, smaller ones first', () => {
    expect(ownableSections(pack)).toEqual([[], ['annex'], ['yard'], ['annex', 'yard']])
    expect(ownableSections(requiring({ yard: ['annex'] }))).toEqual([[], ['annex'], ['annex', 'yard']])
    // The requirement counts even when it goes through an upgrade that opens nothing.
    expect(ownableSections(requiring({ annex: ['shoes'], shoes: ['yard'] }))).toEqual([[], ['yard'], ['annex', 'yard']])
  })

  /** The reachability check settles each spot once, which is only right while this holds. */
  it('never loses a reachable tile by opening one more section', () => {
    const sets = ownableSections(pack)
    const reached = sets.map((open) => distanceField(buildGrid(pack, open), pack.map.entrance).map((d) => d >= 0))
    sets.forEach((small, i) =>
      sets.forEach((large, j) => {
        if (!small.every((s) => large.includes(s))) return
        expect(reached[i].filter((r, tile) => r && !reached[j][tile])).toEqual([])
      }),
    )
    expect(reached[3].filter(Boolean).length).toBeGreaterThan(reached[1].filter(Boolean).length)
  })
})

describe('section checks', () => {
  const cases: Array<[string, (p: PackInput, s: Sections) => void, RegExp]> = [
    ['floor on another section\'s wall', (_p, s) => void (s[1].rows[0] = '##:####'), /"main" and "yard" overlap at 5,7/],
    ['a wall on another section\'s floor', (_p, s) => void (s[1].at = at(3, 6)), /"main" and "yard" overlap at 3,6/],
    [
      'floors that touch with no wall between',
      (_p, s) => {
        s[0].rows[7] = ' ..#'
        s[1].rows[2] = '#::::::'
      },
      /"annex" and "yard" touch at 9,9 with no wall between/,
    ],
    ['a door that is not in a wall', (p) => void (p.map.doors![0].tiles = [at(8, 4)]), /door "east" of "main" is not in a wall at 8,4/],
    ['a door in a corner', (p) => void (p.map.doors![0].tiles = [at(9, 0)]), /door "east" of "main" at 9,0 has no floor behind it/],
    ['a door in two pieces', (p) => void (p.map.doors![1].tiles = [at(3, 7), at(5, 7)]), /door "south" of "main" is in two pieces/],
    ['doors that only partly line up', (p) => void (p.map.doors![1].tiles = [at(5, 7)]), /door "south" of "main" and door "north" of "yard" only partly line up/],
    [
      'a tile used by two doors of one section',
      (p) => void p.map.doors!.push({ id: 'again', tiles: [at(9, 4)] }),
      /door "again" of "main" uses 9,4, which door "east" already has/,
    ],
    ['two doors with one id', (p) => void (p.map.doors![1].id = 'east'), /duplicate door id "east" in "main"/],
    ['two sections with one id', (_p, s) => void (s[1].id = 'annex'), /duplicate section id "annex"/],
    ['a section called main', (_p, s) => void (s[1].id = 'main'), /duplicate section id "main"/],
    ['an unknown map character', (_p, s) => void (s[1].rows[1] = '#aaaaa#'), /map\.sections\.1\.rows\.1/],
    ['a section nobody sells', (p) => void p.upgrades!.pop(), /section "yard" can never be opened/],
    ['a section with no door', (_p, s) => void (s[1].doors = []), /section "yard" has no door to "main" or to a section bought before it/],
    [
      'a section joined only to one that may not be bought yet',
      (p) => void p.map.doors!.splice(1, 1),
      /section "yard" has no door to "main" or to a section bought before it \(upgrade "yard"\)/,
    ],
    ['too many sections', (_p, s) => void s.push(...Array.from({ length: 7 }, (_, i) => extra(`e${i}`, i * 3))), /at most 8 extra sections/],
    ['an upgrade for an unknown section', (p) => void (p.upgrades![2].effects = [{ kind: 'openZone', zone: 'moon' }]), /opens unknown section "moon"/],
    [
      'something sold before its section',
      (p) => void (p.upgrades![3].requires = {}),
      /facility "bay2" is in section "annex", which may still be closed when upgrade "bay2" is bought/,
    ],
    [
      'something in use from the start in a closed section',
      (p) => void (p.facilities.find((f) => f.id === 'bay2')!.unlocked = true),
      /facility "bay2" is in section "annex", which is closed at the start/,
    ],
    ['a blocked entrance', (p) => void (p.map.entrance = at(3, 3)), /the entrance at 3,3 cannot be reached/],
  ]
  it.each(cases)('refuses %s', (_name, change, message) => {
    expect(problems(change).join('\n')).toMatch(message)
  })

  it('accepts a section reached through one that must be bought first', () => {
    const after = (p: PackInput) => {
      p.map.doors!.splice(1, 1)
      p.upgrades!.find((u) => u.id === 'yard')!.requires = { upgrades: ['shoes'] }
      p.upgrades!.find((u) => u.id === 'shoes')!.requires = { upgrades: ['annex'] }
    }
    expect(problems(after)).toEqual([])
  })

  it('refuses a spot blocked in only one combination, and names the combination', () => {
    // The lower half of the annex can only be entered from the yard, which may not be bought yet.
    const split = (p: PackInput, s: Sections) => {
      s[0].rows[4] = '####'
      p.facilities.find((f) => f.id === 'bay2')!.work = at(10, 7)
    }
    expect(problems(split)).toEqual([
      'facility "bay2" work spot at 10,7 cannot be reached from the entrance when the open sections are "annex"',
    ])
    const inOrder = (p: PackInput, s: Sections) => {
      split(p, s)
      p.upgrades!.find((u) => u.id === 'annex')!.requires = { upgrades: ['yard'] }
    }
    expect(problems(inOrder)).toEqual([])
  })

  it('refuses a section whose doorway is there but whose floor cannot be walked to', () => {
    // A solid box right behind the only door into the yard.
    const blocked = (_p: PackInput, s: Sections) => {
      s[0].doors!.pop()
      s[1].doors!.pop()
      s[1].decor = [{ prop: 'box', at: at(2, 1), size: { w: 2, h: 1 } }]
    }
    expect(problems(blocked)).toEqual([
      'the floor of section "yard" cannot be reached from the entrance when the open sections are "yard"',
    ])
    const beside = (p: PackInput, s: Sections) => {
      blocked(p, s)
      s[1].decor![0].size = { w: 1, h: 1 }
    }
    expect(problems(beside)).toEqual([])
  })

  it('checks where helpers start in every combination too', () => {
    const hireInYard = (p: PackInput) => void (p.upgrades![0].effects = [{ kind: 'hire', role: 'helper', at: at(5, 8) }])
    expect(problems(hireInYard)).toEqual([
      'the "helper" starting spot at 5,8 cannot be reached from the entrance when no extra section is open',
    ])
  })
})
