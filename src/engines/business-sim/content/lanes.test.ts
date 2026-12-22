import { describe, expect, it } from 'vitest'
import { distanceField, isWalkable } from '../core/grid'
import type { Tile } from '../core/types'
import { lanePackInput } from '../systems/testPack'
import { buildGrid } from './packGrid'
import type { PackInput } from './schema'
import { ownableSections } from './sectionChecks'
import { loadPack, PackError } from './validate'

const at = (x: number, y: number): Tile => ({ x, y })
const pack = loadPack(lanePackInput())

function problems(change: (p: PackInput) => void): string {
  const input = lanePackInput()
  change(input)
  try {
    loadPack(input)
  } catch (e) {
    if (e instanceof PackError) return e.problems.join('\n')
    throw e
  }
  return ''
}
const side = (p: PackInput) => p.map.sections!.find((s) => s.id === 'side')!
const facility = (p: PackInput, id: string) => p.facilities.find((f) => f.id === id)!
const rider = (p: PackInput) => p.archetypes.find((a) => a.id === 'rider')!
const stayer = (p: PackInput) => p.archetypes.find((a) => a.id === 'stayer')!
const lineOf = (p: PackInput) => p.queues.find((q) => q.id === 'lane')!

describe('the lane surface', () => {
  it('is never floor, and floor is never lane', () => {
    const [floor, lane] = (['floor', 'lane'] as const).map((s) => buildGrid(pack, ['side'], s))
    expect(isWalkable(floor, 4, 11)).toBe(false)
    expect(isWalkable(lane, 4, 11)).toBe(true)
    expect(isWalkable(lane, 5, 7)).toBe(false) // an open door
    expect(floor.walkable.some((w, i) => w && lane.walkable[i])).toBe(false)
  })
  it('is there only once its section is open, and nothing opened later takes any away', () => {
    expect(buildGrid(pack, ['annex'], 'lane').walkable).not.toContain(true)
    const sets = ownableSections(pack).filter((s) => s.includes('side'))
    expect(sets).toHaveLength(2)
    for (const open of sets)
      expect(distanceField(buildGrid(pack, open, 'lane'), at(0, 11)).filter((d) => d >= 0)).toHaveLength(12)
  })
})

describe('checks on lanes', () => {
  const cases: Array<[string, (p: PackInput) => void, RegExp]> = [
    ['a start off the lane', (p) => void (rider(p).lane!.start = at(1, 8)), /start of "rider" at 1,8 cannot be reached along the lane/],
    ['an end off the lane', (p) => void (rider(p).lane!.end = at(8, 8)), /end of "rider" at 8,8 cannot be reached along the lane/],
    ['a place in line off the lane', (p) => void (lineOf(p).slots[1] = at(4, 9)), /queue "lane" spot at 4,9 cannot be reached along the lane/],
    ['a service place off the lane', (p) => void (facility(p, 'window').slots = [at(7, 9)]), /facility "window" customer spot at 7,9 cannot be reached along the lane/],
    ['a gap in the lane', (p) => void (side(p).rows[4] = '~~~ ~~~~~~~~'), /queue "lane" spot at 4,11 cannot be reached along the lane/],
    ['something solid on the lane', (p) => void (side(p).decor = [{ prop: 'box', at: at(7, 4) }]), /"window" customer spot at 8,11 cannot be reached along the lane/],
    ['a work spot on the lane', (p) => void (facility(p, 'window').work = at(8, 11)), /"window" work spot at 8,11 cannot be reached from the entrance/],
    ['a lane beside floor', (p) => void (side(p).rows[3] = '########.#'), /a lane touches the floor at 8,10/],
    ['a lane beside the floor of another section', (p) => {
      side(p).rows[0] = '##########~'
      p.map.sections![0].rows[4] = '#.##'
    }, /sections "annex" and "side" touch at 10,/],
    [
      'a door beside the lane',
      (p) => void side(p).doors!.push({ id: 'low', tiles: [at(3, 3)] }),
      /door "low" of "side" opens onto the lane at 3,10/,
    ],
    ['a line whose members would give up in the lane', (p) => void delete (rider(p).stages[0] as { patient?: boolean }).patient, /"rider" .*must be patient/],
    ['a customer in two lines', (p) => void rider(p).stages.splice(1, 0, { id: 'again', kind: 'queue', queue: 'lane', patient: true }), /"rider" .*one line/],
    ['places too close together', (p) => void (lineOf(p).slots[0] = at(5, 11)), /5,11 and 4,11 .*too close/],
    ['an end behind the window', (p) => void Object.assign(rider(p).lane!, { end: at(1, 11) }), /"rider" would drive over .* twice/],
    ['a line drawn front to back', (p) => void lineOf(p).slots.reverse(), /"rider" would drive over .* twice/],
    [
      'two service places in one lane',
      (p) => {
        side(p).rows[4] = '~'.repeat(14)
        rider(p).lane!.end = at(13, 11)
        facility(p, 'window').slots!.push(at(10, 11))
      },
      /"rider" would drive through the place at 8,11/,
    ],
    ['a line shared with people on foot', (p) => void Object.assign(stayer(p).stages[0], { queue: 'lane' }), /queue "lane" is used by "rider" on the lane and "stayer" on foot/],
    ['a place shared with people on foot', (p) => void Object.assign(stayer(p).stages[1], { tag: 'window' }), /facility "window" is used by "rider" on the lane and "stayer" on foot/],
    ['an unknown section', (p) => void (rider(p).section = 'moon'), /customer "rider" waits for unknown section "moon"/],
    ['a pause after the window has been left', (p) => void rider(p).stages.push({ id: 'dawdle', kind: 'wait', ticks: 20 }), /"rider" .*"dawdle" .*after leaving its place/],
    [
      'a pause after the window that only some reach, past a choice',
      (p) => void rider(p).stages.push(
        { id: 'more', kind: 'choose', options: [{ weight: 1, goto: 'bye' }, { weight: 1, goto: 'again' }] },
        { id: 'again', kind: 'reserve', tag: 'window' },
        { id: 'bye', kind: 'leave' },
      ),
      /"rider" .*"again" .*after leaving its place/,
    ],
    ['a lane whose customers may come before it is open', (p) => void delete rider(p).section, /cannot be reached along the lane|no facility is sure to offer/],
  ]
  it.each(cases)('refuses %s', (_name, change, message) => {
    expect(problems(change)).toMatch(message)
  })

  it('accepts paying and scoring after the window has been left', () => {
    const quick = (p: PackInput) =>
      void rider(p).stages.push({ id: 'tip', kind: 'settle', amount: 1, reason: 'Tip' }, { id: 'rate', kind: 'score' }, { id: 'bye', kind: 'leave' })
    expect(problems(quick)).toBe('')
  })
  it('accepts a lane that turns corners, with grass on both sides', () => {
    const bend = (p: PackInput) => {
      side(p).rows.splice(4, 1, '~~~~~~~~~~~~', '           ~', '        ~~~~')
      rider(p).lane!.end = at(8, 13)
    }
    expect(problems(bend)).toBe('')
  })
  it('refuses a ring where the short way to the line passes the window', () => {
    const ring = (p: PackInput) => {
      side(p).rows.splice(4, 1, ...['~~~~~~~~~~~~', '~          ~', '~~~~~~~~~~~~'])
      Object.assign(rider(p).lane!, { start: at(11, 11), end: at(10, 11) })
      lineOf(p).slots = [at(4, 11), at(1, 11), at(1, 13)]
    }
    expect(problems(ring)).toMatch(/"rider" would drive/)
  })
})

describe('checks on places', () => {
  it('refuses reserving a second place while the first may still be held', () => {
    const second = (p: PackInput) => void stayer(p).stages.splice(4, 0, { id: 'also', kind: 'reserve', tag: 'bay' })
    expect(problems(second)).toMatch(/"also" reserves "bay" while a place may still be held/)
  })
  it('refuses it when only one way there still holds a place', () => {
    const some = (p: PackInput) => {
      const { stages } = stayer(p)
      const done = stages.findIndex((s) => s.id === 'done')
      stages.splice(done, 0, { id: 'maybe', kind: 'choose', options: [{ weight: 1, goto: 'done' }, { weight: 1, goto: 'pickBooth', whileFree: 'booth' }] })
    }
    expect(problems(some)).toMatch(/"pickBooth" reserves "booth" while a place may still be held/)
  })
  it('accepts a second place once the first has been left', () => {
    expect(problems(() => {})).toBe('')
  })
})

describe('checks on optional stops', () => {
  const more = (p: PackInput) => stayer(p).stages.find((s) => s.id === 'more') as { options: Array<Record<string, unknown>> }
  const cases: Array<[string, (p: PackInput) => void, RegExp]> = [
    ['no way past the stop', (p) => void more(p).options.pop(), /"more" needs one option that is always available/],
    ['a stop nowhere offers', (p) => void (more(p).options[0].whileFree = 'moon'), /"more" waits for a free "moon", which no facility offers/],
    ['the stop without the gate', (p) => void delete more(p).options[0].whileFree, /"pickBooth" reserves "booth", which no facility is sure to offer/],
    [
      'work at the stop that is sold apart from it',
      (p) => {
        facility(p, 'bench').unlocked = false
        p.upgrades!.find((u) => u.id === 'shoes')!.effects.push({ kind: 'unlockFacility', facility: 'bench' })
      },
      /"boothMake" happens at "bench", which no facility is sure to offer/,
    ],
    [
      'customers of a section whose window is sold later',
      (p) => {
        p.upgrades!.find((u) => u.id === 'side')!.effects.pop()
        p.upgrades!.push({ id: 'window', label: 'W', description: 'W', icon: 'W', costs: [1], requires: { upgrades: ['side'] }, effects: [{ kind: 'unlockFacility', facility: 'window' }] })
      },
      /"book" reserves "window", which no facility is sure to offer/,
    ],
  ]
  it.each(cases)('refuses %s', (_name, change, message) => {
    expect(problems(change)).toMatch(message)
  })
  it('lets a goal count the customers who left the stop early', () => {
    expect(problems((p) => void p.goals!.push({ id: 'g', label: 'g', counter: 'visits.leftEarly', target: 1 }))).toBe('')
  })
})
