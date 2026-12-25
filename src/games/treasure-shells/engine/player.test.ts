import { LEVEL_IDS, LEVELS, type LevelId } from './levels'
import { playRound, type Player } from './player'
import { starsOf } from './round'

const SHARP: Player = { memory: 0.97, eyes: 0.9 }
const CHILD: Player = { memory: 0.85, eyes: 0.5 }
const SLEEPY: Player = { memory: 0.6, eyes: 0.3 }
const rounds = (level: LevelId, player: Player) => Array.from({ length: 300 }, (_, seed) => playRound(level, seed, player))
const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / numbers.length
const share = (level: LevelId, player: Player, stars: number) => mean(rounds(level, player).map((r) => (starsOf(r) >= stars ? 1 : 0)))

it('gets harder from level to level', () => {
  const turns = LEVEL_IDS.map((id) => mean(rounds(id, CHILD).map((r) => r.turns)))
  for (let i = 1; i < turns.length; i++) expect(turns[i]).toBeGreaterThan(turns[i - 1] * 1.2)
})
it.each(LEVEL_IDS)('rewards a good memory on %s: three stars often for the sharp, sometimes for a child, two in reach of the sleepy', (level) => {
  expect(share(level, SHARP, 3)).toBeGreaterThan(0.75)
  expect(share(level, CHILD, 3)).toBeGreaterThan(0.1)
  expect(share(level, CHILD, 3)).toBeLessThan(share(level, SHARP, 3) - 0.15)
  expect(share(level, CHILD, 2)).toBeGreaterThan(0.9)
  expect(share(level, SLEEPY, 3)).toBeLessThan(0.3)
})
it('makes it worth to watch the crab', () => {
  for (const level of ['hard', 'expert'] as const) {
    const blind = mean(rounds(level, { memory: 1, eyes: 0 }).map((r) => r.turns))
    expect(blind).toBeGreaterThan(mean(rounds(level, { memory: 1, eyes: 1 }).map((r) => r.turns)) * 1.08)
  }
  expect(LEVELS.expert.patience).toBeLessThan(LEVELS.easy.patience)
})
