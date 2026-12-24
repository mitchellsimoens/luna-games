import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { PackInput } from '../content/schema'
import { loadPack } from '../content/validate'
import type { World } from '../core/types'
import { createWorld } from '../systems/setup'
import { testPackInput } from '../systems/testPack'
import { UpgradesPanel } from './panels'

const step = (id: string, requires: string[]): NonNullable<PackInput['upgrades']>[number] => ({
  id, label: id, description: 'One more step.', icon: '🪜', costs: [10], quiet: true,
  requires: { upgrades: requires }, effects: [{ kind: 'stat', stat: 'arrivals', add: 1 }],
})

function shop(levels: World['levels']) {
  const input = testPackInput()
  const pack = loadPack({ ...input, upgrades: [...input.upgrades!, step('one', []), step('two', ['one']), step('three', ['two'])] })
  render(<UpgradesPanel world={{ ...createWorld(pack, 1), levels }} pack={pack} onBuy={() => {}} />)
  return ['one', 'two', 'three'].filter((id) => screen.queryByText(id))
}

describe('quiet upgrades in the shop', () => {
  it('show only the next one of a chain', () => {
    expect(shop({})).toEqual(['one'])
  })
  it('leave once bought, and the next takes its place', () => {
    expect(shop({ one: 1 })).toEqual(['two'])
  })
})
