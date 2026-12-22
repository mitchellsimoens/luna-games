import { Group, Scene } from 'three'
import { describe, expect, it } from 'vitest'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { play } from '../systems/testKit'
import { testPackInput, widgetPackInput } from '../systems/testPack'
import { FacilityLayer } from './facilities'
import { Growth } from './growth'
import { IconSet } from './icons'
import type { SceneKit } from './kit'

/** The customer who orders a widget, and uses it for a while before paying. */
function lingering() {
  const input = widgetPackInput()
  const { stages } = input.archetypes[0]
  const pay = stages.findIndex((s) => s.id === 'pay')
  input.archetypes[0].stages = [...stages.slice(0, pay), { id: 'use', kind: 'wait', ticks: 100 }, ...stages.slice(pay)]
  return loadPack(input)
}

/** Draws every tick of a session, and lists what each stage of a visit had in front of it at bay 1. */
function seenAt(pack: ReturnType<typeof loadPack>, ticks: number) {
  let last: readonly string[] = []
  const props = { box: () => ({ object: new Group(), update: (state: { id: string }, served: readonly string[]) => void (state.id === 'bay1' && (last = served)) }) }
  const layer = new FacilityLayer(new Scene(), pack, { props } as unknown as SceneKit, new IconSet())
  const growth = new Growth(pack, false)
  const seen = new Map<string, Set<string>>()
  const note = (w: World) => {
    growth.update(w.zones, 0)
    layer.draw(w, 0.05, growth)
    const visit = w.visits.find((v) => v.slot?.facilityId === 'bay1')
    const stage = visit ? pack.archetypes[0].stages[visit.stage].id : 'nobody'
    seen.set(stage, (seen.get(stage) ?? new Set()).add(last.join()))
  }
  play(pack, { ticks, onTick: note })
  return Object.fromEntries([...seen].map(([stage, items]) => [stage, [...items]]))
}

describe('what a customer has been brought', () => {
  it('is in front of them from when it arrives until they are done with it, and at no other time', () => {
    const seen = seenAt(lingering(), 3000)
    expect(seen.use).toEqual(['widget'])
    expect(seen).toMatchObject({ nobody: [''], go: [''], make: [''], bring: [''] })
  })
  it('is nothing for somebody who stays without being brought anything', () => {
    const seen = seenAt(loadPack(testPackInput()), 2000)
    expect(seen.stay).toEqual([''])
  })
})
