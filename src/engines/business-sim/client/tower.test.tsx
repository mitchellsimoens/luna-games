import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Pack } from '../content/schema'
import { loadPack } from '../content/validate'
import { tileCentre } from '../core/grid'
import type { Tile, World } from '../core/types'
import { createSim } from '../systems/sim'
import { towerPackInput } from '../systems/testTowerPack'
import { DecorateSheet } from './DecorateSheet'
import { nearestSpot, openSpots, tappedSpot } from './decorChoices'
import { LiftControls } from './Lifts'

const pack = loadPack(towerPackInput())

function world(at: Tile, of: Pack = pack): World {
  const w = structuredClone(createSim(of, 1).snapshot())
  w.zones = of.map.sections.map((s) => s.id)
  w.facilities.forEach((f) => (f.unlocked = true))
  w.actors[0].pos = tileCentre(at)
  return w
}

describe('choosing a spot with levels', () => {
  it('names the floor, and steps only through the places on it', async () => {
    const onSpot = vi.fn()
    render(<DecorateSheet world={world({ x: 15, y: 3 })} pack={pack} spotId="loft" onSpot={onSpot} send={vi.fn()} />)
    expect(screen.getByText('Floor 2')).toBeInTheDocument()
    // The only place up here, so there is nowhere to step to.
    expect(screen.getByRole('button', { name: 'Next place' })).toBeDisabled()
  })

  it('offers only the places on the floor she is on', async () => {
    const onSpot = vi.fn()
    render(<DecorateSheet world={world({ x: 9, y: 3 })} pack={pack} spotId="attic" onSpot={onSpot} send={vi.fn()} />)
    expect(screen.getByText('Floor 1')).toBeInTheDocument()
    expect(openSpots(world({ x: 9, y: 3 }), pack).map((s) => s.id)).toEqual(['nook'])
    expect(openSpots(world({ x: 23, y: 3 }), pack).map((s) => s.id)).toEqual(['attic'])
  })

  it('keeps the camera with the sheet when she changes floor with it open', () => {
    const onSpot = vi.fn()
    render(<DecorateSheet world={world({ x: 9, y: 3 })} pack={pack} spotId="attic" onSpot={onSpot} send={vi.fn()} />)
    expect(onSpot).toHaveBeenCalledWith('nook')
  })

  it('offers the nearest spot on her own level first', () => {
    expect(nearestSpot(world({ x: 9, y: 3 }), pack)!.id).toBe('nook')
    expect(nearestSpot(world({ x: 15, y: 3 }), pack)!.id).toBe('loft')
    expect(nearestSpot(world({ x: 23, y: 3 }), pack)!.id).toBe('attic')
  })

  it('finds tapped spots only on the level shown', () => {
    // Tiles of the floor below lie near the edge of the one above.
    const downstairs = world({ x: 8, y: 2 })
    expect(tappedSpot(downstairs, pack, { x: 5, y: 2 })!.id).toBe('nook')
    const edge = world({ x: 15, y: 2 })
    expect(tappedSpot(edge, pack, { x: 17, y: 2 })!.id).toBe('loft')
    // Upstairs drawn just below the ground floor: a tile she cannot see is within reach of a tap.
    const close = shifted()
    expect(tappedSpot(world({ x: 3, y: 6 }, close), close, { x: 3, y: 9 })).toBeUndefined()
  })
})

/** The middle level moved below the ground floor, everything on it with it, its walls part of the spot. */
function shifted(): Pack {
  const input = structuredClone(towerPackInput())
  const move = <T extends { x: number; y: number }>(t: T) => ({ x: t.x - 14, y: t.y + 9 })
  input.facilities
    .filter((f) => ['bay2', 'nook2'].includes(f.id))
    .forEach((f) => Object.assign(f, { at: move(f.at), work: move(f.work), slots: f.slots!.map(move) }))
  const loft = input.decorating!.spots[1]
  loft.area = { x: 2, y: 9, w: 3, h: 4 }
  loft.layouts = [loft.layouts![0]]
  input.map.sections![0].at = { x: 0, y: 9 }
  input.map.lifts![0].stops[1].tile = { x: 1, y: 13 }
  return loadPack(input)
}

/** A tower of ten or eleven floors, one little storey each. */
function tall(floors: number): Pack {
  const input = structuredClone(towerPackInput())
  const upper = Array.from({ length: floors - 1 }, (_, i) => i + 1)
  const storey = input.map.sections![0]
  input.map.sections = upper.map((level) => ({ ...storey, id: `s${level}`, level, at: { x: 14 + (level - 1) * 8, y: 0 } }))
  input.map.levels = [0, ...upper].map((level) => ({ level, label: `Floor ${level + 1}` }))
  input.map.lifts![0].stops = [
    { level: 0, tile: { x: 8, y: 4 }, section: 'main' },
    ...upper.map((level) => ({ level, tile: { x: 15 + (level - 1) * 8, y: 4 }, section: `s${level}` })),
  ]
  input.facilities = input.facilities.filter((f) => !['bay2', 'bay3', 'nook2', 'nook3'].includes(f.id))
  delete input.decorating
  input.upgrades = upper.map((level) => ({
    id: `s${level}`, label: 'S', description: 'S', icon: 'S', costs: [1],
    requires: { upgrades: level > 1 ? [`s${level - 1}`] : [] }, effects: [{ kind: 'openZone' as const, zone: `s${level}` }],
  }))
  input.goals = input.goals!.filter((g) => g.counter === 'visits.done')
  input.tips = []
  return loadPack(input)
}

describe('the lift buttons of a tall building', () => {
  const show = (floors: number) => {
    const of = tall(floors)
    render(<LiftControls world={world({ x: 8, y: 4 }, of)} pack={of} send={vi.fn()} ready />)
    return screen.getByRole('group', { name: 'Lift' })
  }

  it('are numbers, lowest first, each named in full, when there are more than four', () => {
    const group = show(11)
    expect(group).toHaveAttribute('data-compact', 'true')
    const buttons = screen.getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual(['2', '3', '4', '5', '6', '7', '8', '9', '10', '11'])
    expect(buttons[0]).toHaveAccessibleName('Go to Floor 2')
    expect(buttons[9]).toHaveAccessibleName('Go to Floor 11')
  })

  it('keep their names when there are four or fewer', () => {
    expect(show(5)).toHaveAttribute('data-compact', 'false')
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Floor 2', 'Floor 3', 'Floor 4', 'Floor 5'])
  })
})
