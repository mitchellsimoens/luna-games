import { generatePuzzle } from '../src/games/hide-seek/engine/generate';
import type { Difficulty } from '../src/games/hide-seek/engine/types';

const COUNT = 50;
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

const percentile = (sorted: number[], p: number): number =>
  sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];

for (const d of DIFFICULTIES) {
  const times: number[] = [];
  let ok = 0;
  for (let seed = 1; seed <= COUNT; seed++) {
    const t0 = performance.now();
    if (generatePuzzle(d, seed)) ok++;
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  process.stdout.write(
    `${d.padEnd(7)} success ${ok}/${COUNT} (${((ok / COUNT) * 100).toFixed(0)}%)  ` +
      `p50 ${percentile(times, 0.5).toFixed(1)}ms  p95 ${percentile(times, 0.95).toFixed(1)}ms\n`,
  );
}
