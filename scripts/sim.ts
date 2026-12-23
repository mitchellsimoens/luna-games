/**
 * Runs a business without a browser and prints how it went.
 *   npm run sim -- harbor-house --seeds 100 --minutes 15 [--idle] [--json]
 *   --pace <seconds>   the player starts a new job at most this often
 *   --order sample | sectionsFirst | sectionsReversed | sectionsLast   which way to go through the shop
 */
import { parseArgs } from 'node:util'
import { soak, TICKS_PER_SECOND } from '../src/engines/business-sim/headless'
import * as cafe from '../src/games/corner-cafe/pack/pack'
import * as hotel from '../src/games/harbor-house/pack/pack'
import { inOrder, ORDERS, type Order } from './orders'
import { rushTally } from './rushTally'

const GAMES = {
  'harbor-house': { load: hotel.loadHarborHouse, plan: hotel.samplePlan },
  'corner-cafe': { load: cafe.loadCornerCafe, plan: cafe.samplePlan },
}

const { values, positionals } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: {
    seeds: { type: 'string', default: '20' },
    minutes: { type: 'string', default: '15' },
    idle: { type: 'boolean', default: false },
    pace: { type: 'string' },
    order: { type: 'string', default: 'sample' },
    json: { type: 'boolean', default: false },
  },
})

const game = GAMES[positionals[0] as keyof typeof GAMES]
const seeds = Number(values.seeds)
const minutes = Number(values.minutes)
const order = values.order as Order
const paceTicks = values.pace === undefined ? undefined : Math.round(Number(values.pace) * TICKS_PER_SECOND)
if (!game || !(seeds > 0) || !(minutes > 0) || !ORDERS.includes(order) || (paceTicks !== undefined && !(paceTicks > 0))) {
  console.error(`Usage: npm run sim -- <${Object.keys(GAMES).join('|')}> [--seeds n] [--minutes n] [--order ${ORDERS.join('|')}] [--pace seconds] [--idle] [--json]`)
  process.exit(1)
}

const pack = game.load()
const shoppingList = inOrder(pack, game.plan, order)

function run(seed: number) {
  const at: Record<string, number> = {}
  let longestLine = 0
  const tally = rushTally(pack)
  const end = soak(pack, {
    seed,
    ticks: minutes * 60 * TICKS_PER_SECOND,
    policy: { shoppingList, works: !values.idle, paceTicks },
    onTick(world, events) {
      tally.tick(world)
      const mark = (key: string) => (at[key] ??= Math.round(world.tick / TICKS_PER_SECOND))
      longestLine = Math.max(longestLine, ...Object.values(world.queues).map((q) => q.length))
      for (const e of events) {
        if (e.type === 'taskDone') mark('firstTask')
        if (e.type === 'goalDone') mark(`goal:${e.goalId}`)
        if (e.type !== 'bought') continue
        mark('firstUpgrade')
        mark(`buy:${e.upgradeId}:${e.level}`)
        if (pack.upgrades.find((u) => u.id === e.upgradeId)!.effects.some((x) => x.kind === 'hire')) mark('firstHire')
      }
    },
  })
  const { counters: c, wallet } = end
  const [done, lost] = [c['visits.done'] ?? 0, c['visits.lost'] ?? 0]
  const lostPercent = Math.round((1000 * lost) / Math.max(1, done + lost)) / 10
  return { ...at, done, happy: c['visits.happy'] ?? 0, lost, lostPercent, earned: c.earned ?? 0, wallet, longestLine, ...tally.result() }
}

const runs: Array<Record<string, number>> = Array.from({ length: seeds }, (_, i) => run(i + 1))
const keys = [...new Set(runs.flatMap((r) => Object.keys(r)))]
const summary = Object.fromEntries(
  keys.map((key) => {
    const sorted = runs.map((r) => r[key]).filter((n) => n !== undefined).sort((a, b) => a - b)
    const pick = (q: number) => sorted[Math.floor((sorted.length - 1) * q)]
    return [key, { median: pick(0.5), p10: pick(0.1), p90: pick(0.9), runs: sorted.length }]
  }),
)
if (values.json) console.log(JSON.stringify(summary, null, 2))
else console.table(summary)
