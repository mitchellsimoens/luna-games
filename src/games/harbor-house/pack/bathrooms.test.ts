// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { count, run, wealthy } from '../../../../tests/packs/run'
import { SAVE_NAMES, saveFile, type SavedGame } from '../../../../tests/saves/files'
import { parseWorld, TICKS_PER_SECOND, type World } from '../../../engines/business-sim/headless'
import { harborHouseInput, loadHarborHouse, samplePlan } from './pack'

const pack = loadHarborHouse()
const MINUTE = 60 * TICKS_PER_SECOND
const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8]
const facility = (id: string) => pack.facilities.find((f) => f.id === id)!
const upgrade = (id: string) => pack.upgrades.find((u) => u.id === id)!
const opens = (id: string) => upgrade(id).effects.flatMap((e) => (e.kind === 'unlockFacility' ? [e.facility] : []))
const bathsOf = (w: World) => w.facilities.filter((f) => f.id.startsWith('bath'))

describe('bathrooms', () => {
  it('belong one to each room, beside it, and start unbought', () => {
    for (const n of NUMBERS) {
      const room = facility(`room${n}`)
      const bath = facility(`bath${n}`)
      expect(room.partner).toBe(bath.id)
      expect(bath).toMatchObject({ partnerTask: 'cleanBath', unlocked: false, size: { w: 1, h: 2 } })
      expect(Math.abs(bath.at.x - room.at.x), bath.id).toBe(2)
    }
  })

  it('are cleaned by the player or a room helper', () => {
    expect(pack.tasks.find((t) => t.id === 'cleanBath')!.skill).toBe(pack.tasks.find((t) => t.id === 'cleanRoom')!.skill)
  })

  it('are sold one part of the hotel at a time, after the first, once all its rooms are there', () => {
    expect([opens('bathMain'), opens('bathWing'), opens('bathEast')]).toEqual([
      ['bath1', 'bath2', 'bath3'], ['bath4', 'bath5'], ['bath6', 'bath7', 'bath8'],
    ])
    expect(upgrade('bathMain').requires.upgrades).toEqual(['room3'])
    expect(upgrade('bathWing').requires.upgrades).toEqual(['bathMain', 'wing', 'room5'])
    expect(upgrade('bathEast').requires.upgrades).toEqual(['bathMain', 'room7', 'room8'])
    const near = upgrade('wing').costs[0]
    expect(upgrade('bathMain').costs[0]).toBeGreaterThanOrEqual(near * 0.8)
    expect(upgrade('bathMain').costs[0]).toBeLessThanOrEqual(near * 1.3)
  })

  it('make a night cost more, and a nap too', () => {
    for (const a of pack.archetypes) {
      const stay = a.stages.find((s) => s.kind === 'settle' && s.id === 'pay')
      expect(stay, a.id).toMatchObject({ extra: { upgrade: 'bathMain' } })
    }
  })

  it('have goals: the first one, ten cleaned, and more for ever', () => {
    const at = pack.goals.findIndex((g) => g.counter === 'buy.bathMain')
    expect(pack.goals.slice(at, at + 2)).toMatchObject([
      { counter: 'buy.bathMain', target: 1 }, { counter: 'task.cleanBath', target: 10 },
    ])
    expect(pack.endlessGoals.find((g) => g.counter === 'task.cleanBath')!.needs).toEqual(['bathMain'])
    expect(samplePlan).toEqual(expect.arrayContaining(['bathMain', 'bathWing', 'bathEast']))
  })

  it('get used with the room, and are cleaned by the room helper too', () => {
    const p = wealthy(harborHouseInput)
    const w = run({ p, ticks: 8 * MINUTE, buy: ['room3', 'bathMain', 'attendant', 'host'] })
    expect(count(w, 'task.cleanBath')).toBeGreaterThan(5)
    expect(count(w, 'task.cleanBath')).toBeGreaterThanOrEqual(count(w, 'task.cleanRoom') - 6)
  })
})

describe('a hotel saved before there was money lying about or bathrooms', () => {
  it.each(SAVE_NAMES)('%s keeps its coins, rooms and helpers, and buys no bathroom by itself', (name) => {
    const saved = (JSON.parse(readFileSync(saveFile(pack.id, name), 'utf8')) as SavedGame).world
    const loaded = parseWorld(saved, pack)
    expect(loaded.wallet).toBe(saved.wallet)
    expect(loaded.levels).toEqual(saved.levels)
    expect(loaded.actors.filter((a) => a.kind === 'worker')).toHaveLength(saved.actors.filter((a) => a.kind === 'worker').length)
    expect(bathsOf(loaded).map((f) => f.unlocked)).toEqual(NUMBERS.map(() => false))

    const end = run({ p: pack, from: loaded, seed: loaded.seed, ticks: 10 * MINUTE })
    expect(bathsOf(end).filter((f) => f.unlocked)).toEqual([])
    expect(end.wallet).toBeGreaterThanOrEqual(saved.wallet)
    const stillHere = new Set(end.visits.map((v) => v.id))
    expect(saved.visits.filter((v) => stillHere.has(v.id))).toEqual([])
  }, 30_000)
})
