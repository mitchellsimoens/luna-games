/**
 * Records saves from the game as it is now, so later changes can be checked against them.
 *   npx tsx scripts/record-saves.ts
 * The files are never recorded again: a save made by newer code proves nothing about older ones.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { soak, type Pack, type World } from '../src/engines/business-sim/headless'
import * as cafe from '../src/games/corner-cafe/pack/pack'
import * as hotel from '../src/games/harbor-house/pack/pack'
import { SAVE_NAMES, saveFile, SAVES_DIR, type SavedGame } from '../tests/saves/files'

const GAMES = [
  { pack: hotel.loadHarborHouse(), plan: hotel.samplePlan },
  { pack: cafe.loadCornerCafe(), plan: cafe.samplePlan },
]

const TIMED = { t300: 300, t2400: 2400, t7200: 7200, t16800: 16800 } as const
const BUSY = { seed: 2, ticks: 4000, everyTicks: 60 }
const MID_VISIT_AFTER = 6000

/** A customer's job is being done while the player has something in hand. */
function isMidVisit(world: World, pack: Pack): boolean {
  const player = world.actors.find((a) => a.kind === 'player')!
  if (!Object.values(player.carry).some((n) => n > 0)) return false
  return world.visits.some((v) => {
    const stage = pack.archetypes.find((a) => a.id === v.archetype)!.stages[v.stage]
    return v.status === 'active' && stage?.kind === 'task' && world.tasks.some((t) => t.id === v.taskId && t.active)
  })
}

function record(pack: Pack, plan: readonly string[]): Map<string, World> {
  const worlds = new Map<string, World>()
  const policy = { shoppingList: plan, works: true }
  soak(pack, {
    seed: 1,
    ticks: TIMED.t16800,
    policy,
    onTick(world) {
      for (const [name, tick] of Object.entries(TIMED)) if (world.tick === tick) worlds.set(name, world)
      if (!worlds.has('mid-visit') && world.tick > MID_VISIT_AFTER && isMidVisit(world, pack)) worlds.set('mid-visit', world)
    },
  })
  const busy = { ...pack, arrivals: { ...pack.arrivals, everyTicks: BUSY.everyTicks } }
  worlds.set('busy', soak(busy, { seed: BUSY.seed, ticks: BUSY.ticks, policy }))
  return worlds
}

const existing = GAMES.flatMap(({ pack }) => SAVE_NAMES.map((name) => saveFile(pack.id, name))).filter((f) => existsSync(f))
if (existing.length > 0) {
  console.error(`Refusing to overwrite recorded saves:\n${existing.map((f) => f.pathname).join('\n')}`)
  process.exit(1)
}

// Record everything before writing, so a failure leaves no half-made set behind.
const files = GAMES.flatMap(({ pack, plan }) => {
  const worlds = record(pack, plan)
  const stages = Object.fromEntries(pack.archetypes.map((a) => [a.id, a.stages.map((s) => s.id)]))
  return SAVE_NAMES.map((name) => {
    const world = worlds.get(name)
    if (!world) throw new Error(`${pack.id}: no moment found for "${name}"`)
    const saved: SavedGame = { stages, world }
    return { file: saveFile(pack.id, name), text: `${JSON.stringify(saved)}\n` }
  })
})
mkdirSync(SAVES_DIR, { recursive: true })
for (const { file, text } of files) writeFileSync(file, text, { flag: 'wx' })
console.log(`Recorded ${files.length} saves in ${SAVES_DIR.pathname}`)
