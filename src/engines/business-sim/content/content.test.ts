import { describe, expect, it } from 'vitest'
import { testPackInput, widgetPackInput } from '../systems/testPack'
import type { PackInput } from './schema'
import { loadPack, PackError } from './validate'

function problems(change: (p: PackInput) => void, base = testPackInput()): string {
  change(base)
  try {
    loadPack(base)
  } catch (e) {
    if (e instanceof PackError) return e.problems.join('\n')
    throw e
  }
  return ''
}

describe('loadPack', () => {
  it('accepts the test packs', () => {
    expect(loadPack(testPackInput()).id).toBe('test')
    expect(loadPack(widgetPackInput()).archetypes[0].id).toBe('orderer')
  })

  const cases: Array<[string, (p: PackInput) => void, RegExp]> = [
    ['a wrong shape', (p) => void ((p as { title: unknown }).title = 5), /title/],
    ['an unknown property', (p) => void ((p as unknown as Record<string, unknown>).script = 'x'), /script/i],
    ['a duplicate id', (p) => p.queues.push(p.queues[0]), /duplicate queue id "line"/],
    ['an unknown role', (p) => void (p.roles = []), /unknown role "helper"/],
    ['an unknown item', (p) => void (p.items = []), /unknown item/],
    ['taking back an unknown item', (p) => void (p.facilities[0].takesBack = ['gold']), /"front" takes back unknown item "gold"/],
    ['taking back an item that can run out', (p) => void (p.facilities[0].takesBack = ['widget']), /"front" takes back "widget", which has no endless supply/],
    ['taking back an item beside the shelf that hands it out', (p) => void (p.facilities.find((f) => f.id === 'bin')!.work = { x: 6, y: 5 }), /"bin" takes back "cloth" too close to "store"/],
    ['an unlock loop', (p) => void (p.upgrades![2].requires = { upgrades: ['bay2'] }), /requirements loop/],
    ['a facility nobody sells', (p) => void (p.upgrades = p.upgrades!.slice(0, 3)), /"bay2" can never be unlocked/],
    ['a zone that is never opened first', (p) => void (p.upgrades![3].requires = {}), /"bay2" work spot .* cannot be reached/],
    ['a sealed work spot', (p) => void (p.facilities[0].work = { x: 0, y: 0 }), /"front" work spot/],
    ['a spot off the map', (p) => void (p.map.exit = { x: 60, y: 60 }), /the exit/],
    ['a backward jump', (p) => void ((p.archetypes[0].stages[5] as { goto?: string }).goto = 'line'), /loop forever/],
    ['a jump to nowhere', (p) => void ((p.archetypes[0].stages[5] as { goto?: string }).goto = 'moon'), /unknown stage "moon"/],
    ['a journey with no queue', (p) => p.archetypes[0].stages.shift(), /must start by joining a queue/],
    ['a walk with nowhere reserved', (p) => p.archetypes[0].stages.splice(1, 1), /no reserved place/],
    [
      'a jump past the reservation',
      (p) => p.archetypes[0].stages.splice(1, 0, { id: 'pick', kind: 'choose', options: [{ weight: 1, goto: 'book' }, { weight: 1, goto: 'go' }] }),
      /"go" has no reserved place/,
    ],
    [
      'a walk after the place is given up',
      (p) => p.archetypes[0].stages.push({ id: 'back', kind: 'walk' }),
      /"back" has no reserved place/,
    ],
    ['an unknown counter', (p) => void (p.goals![0].counter = 'luck'), /unknown counter "luck"/],
    ['too many levels asked for', (p) => void (p.goals![0] = { id: 'g', label: 'g', counter: 'buy.shoes', target: 3 }), /more levels/],
    ['a job the player cannot do', (p) => void (p.player.skills = ['greet']), /player cannot do task/],
  ]
  it.each(cases)('T20 rejects %s with a clear message', (_name, change, message) => {
    expect(problems(change)).toMatch(message)
  })
})
