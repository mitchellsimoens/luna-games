/**
 * Finds the deals of Paw Solitaire: `npm run gen:deals`. Every one can be won: the solver found a way.
 * A scripted player that plays like a person then sorts them: how often it wins decides the level.
 * Each level is found by a process of its own, all at the same time.
 */
import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { LEVEL_IDS, LEVELS, type LevelId } from '../src/games/paw-solitaire/engine/levels'
import { playThrough } from '../src/games/paw-solitaire/engine/player'
import { solve } from '../src/games/paw-solitaire/engine/solve'
import { deal } from '../src/games/paw-solitaire/engine/table'
import { createRng } from '../src/platform/play/rng'

const [WANTED, PLAYS, SLIPS, SEARCH] = [250, 12, 0.15, 4000]
/** The least and the most of its plays that the scripted player wins. */
const WINS: Readonly<Record<LevelId, readonly [number, number]>> = { easy: [10, 12], medium: [5, 10], hard: [2, 6], expert: [0, 12] }

function dealsFor(id: LevelId): number[] {
  const level = LEVELS[id]
  const [least, most] = WINS[id]
  const found: number[] = []
  for (let number = 1; found.length < WANTED; number++) {
    const table = deal(number, level)
    if (!solve(table, level, SEARCH)) continue
    const wins = Array.from({ length: PLAYS }, (_, i) => playThrough(table, level, createRng(i * 977 + number), SLIPS)).filter((p) => p.won).length
    if (wins >= least && wins <= most) found.push(number)
  }
  return found
}

const asked = LEVEL_IDS.find((id) => id === process.argv[2])
if (asked) process.stdout.write(JSON.stringify(dealsFor(asked)))
else {
  const run = promisify(execFile)
  const lists = await Promise.all(
    LEVEL_IDS.map(async (id) => {
      const { stdout } = await run(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), id])
      return [id, JSON.parse(stdout)] as const
    }),
  )
  writeFileSync(new URL('../src/games/paw-solitaire/content/deals.json', import.meta.url), `${JSON.stringify(Object.fromEntries(lists))}\n`)
}
