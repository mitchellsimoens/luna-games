import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generatePuzzle } from '../src/games/hide-seek/engine/generate';
import type { Difficulty, Puzzle } from '../src/games/hide-seek/engine/types';

const PER_DIFFICULTY = 30;
const FIRST_SEED = 1000;
const MAX_SEED_SPAN = 2000;
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];
const OUT_DIR = join(import.meta.dirname, '..', 'src/games/hide-seek/engine/fallback');

function collect(difficulty: Difficulty): Puzzle[] {
  const puzzles: Puzzle[] = [];
  for (let seed = FIRST_SEED; puzzles.length < PER_DIFFICULTY && seed < FIRST_SEED + MAX_SEED_SPAN; seed++) {
    const puzzle = generatePuzzle(difficulty, seed, { maxAttempts: 1000 });
    if (puzzle) puzzles.push(puzzle);
  }
  if (puzzles.length < PER_DIFFICULTY) {
    throw new Error(`Only generated ${puzzles.length}/${PER_DIFFICULTY} ${difficulty} puzzles`);
  }
  return puzzles;
}

mkdirSync(OUT_DIR, { recursive: true });
for (const d of DIFFICULTIES) {
  writeFileSync(join(OUT_DIR, `${d}.json`), JSON.stringify(collect(d)) + '\n');
  process.stdout.write(`wrote ${d}.json\n`);
}
