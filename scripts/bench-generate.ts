import { generatePuzzle } from '../src/games/hide-seek/engine/generate';
import type { Difficulty } from '../src/games/hide-seek/engine/types';

const COUNT = 50;
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

const percentile = (sorted: number[], p: number): number =>
  sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];

for (const d of DIFFICULTIES) {
  const times: number[] = [];
  const nullTimes: number[] = [];
  let ok = 0;
  for (let seed = 1; seed <= COUNT; seed++) {
    const t0 = performance.now();
    const found = generatePuzzle(d, seed) !== null;
    const elapsed = performance.now() - t0;
    if (found) {
      ok++;
      times.push(elapsed);
    } else {
      nullTimes.push(elapsed);
    }
  }
  times.sort((a, b) => a - b);
  const p95 = percentile(times, 0.95);
  const nullAvg = nullTimes.length ? nullTimes.reduce((s, x) => s + x, 0) / nullTimes.length : 0;
  process.stdout.write(
    `${d.padEnd(7)} success ${ok}/${COUNT} (${((ok / COUNT) * 100).toFixed(0)}%)  ` +
      `p50 ${percentile(times, 0.5).toFixed(1)}ms  p95 ${p95.toFixed(1)}ms` +
      (nullTimes.length ? `  (null runs: ${nullTimes.length}, avg ${nullAvg.toFixed(0)}ms)` : '') +
      (p95 > 1000 && (d === 'hard' || d === 'expert') ? '  WARNING: p95 > 1000ms' : '') +
      '\n',
  );
}
